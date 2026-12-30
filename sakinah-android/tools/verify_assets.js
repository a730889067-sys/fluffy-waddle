#!/usr/bin/env node
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const root = path.resolve(__dirname, "..");
const assets = path.join(root, "app", "src", "main", "assets");
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(assets, "data.js"), "utf8"), context);
const { SECTIONS, ADHKAR, APP_META } = context.window;

function fail(message) {
  console.error("SAKINAH VERIFY FAILED: " + message);
  process.exit(1);
}
if (!APP_META || !APP_META.title) fail("Missing app metadata");
if (!Array.isArray(SECTIONS) || SECTIONS.length !== 5) fail("Expected 5 content sections");
const names = context.window.ASMA_ALHUSNA;
if (!Array.isArray(names) || names.length !== 99 || new Set(names).size !== 99) fail("Expected 99 unique Asma names");
if (names[0] !== "الله" || names[1] !== "الرحمن" || names[2] !== "الرحيم" ||
    names[97] !== "الرشيد" || names[98] !== "الصبور") fail("Asma order does not match the selected well-known sequence");
if (!Array.isArray(ADHKAR) || ADHKAR.length !== 32) fail("Expected 21 morning/evening source entries plus 11 bedtime adhkar");
const sleepItems = ADHKAR.filter(x => x.section === "sleep");
if (sleepItems.length !== 11) fail("Expected 11 bedtime adhkar entries");
const sleepById = Object.fromEntries(sleepItems.map(x => [x.id, x]));
for (const id of ["night_kursi","night_ikhlas","night_falaq","night_nas",
                  "night_subhanallah","night_alhamdulillah","night_allahuakbar",
                  "night_bismika","night_aslamtu","night_wadaatu","night_qini"]) {
  if (!sleepById[id] || !sleepById[id].reference) fail("Missing bedtime dhikr or source: " + id);
}
if (sleepById.night_kursi.target !== 1 ||
    sleepById.night_ikhlas.target !== 3 || sleepById.night_falaq.target !== 3 || sleepById.night_nas.target !== 3 ||
    sleepById.night_subhanallah.target !== 33 || sleepById.night_alhamdulillah.target !== 33 ||
    sleepById.night_allahuakbar.target !== 34) fail("Bedtime adhkar counts do not match the requested Sunnah set");

const sectionIds = new Set(SECTIONS.map(x => x.id));
const itemIds = new Set();
for (const item of ADHKAR) {
  if (!item.id || itemIds.has(item.id)) fail("Missing or duplicate adhkar id: " + item.id);
  itemIds.add(item.id);
  if (!sectionIds.has(item.section)) fail("Unknown section on " + item.id);
  if (!item.title || !item.text || !item.text.trim()) fail("Missing title or text on " + item.id);
  if (!Number.isFinite(Number(item.target)) || Number(item.target) < 1) fail("Invalid target on " + item.id);
  if (item.sourceType !== "sleep_sunnah" &&
      (!Number.isInteger(Number(item.page)) || Number(item.page) < 2 || Number(item.page) > 8)) fail("Invalid source page on " + item.id);
  if (item.audio && (!Array.isArray(item.audio.ids) || !item.audio.ids.length ||
      !["ayah", "surah"].includes(item.audio.type))) fail("Invalid audio mapping on " + item.id);
}

for (const name of ["geometry.svg", "kaaba.svg", "mosque.svg", "nature.svg"]) {
  if (!fs.existsSync(path.join(assets, "wallpapers", name))) fail("Missing offline wallpaper: " + name);
}
for (const name of ["index.html", "styles.css", "app.js"]) {
  if (!fs.existsSync(path.join(assets, name))) fail("Missing app asset: " + name);
}

const appJs = fs.readFileSync(path.join(assets, "app.js"), "utf8");
const html = fs.readFileSync(path.join(assets, "index.html"), "utf8");
const manifest = fs.readFileSync(path.join(root, "app", "src", "main", "AndroidManifest.xml"), "utf8");
const prayerTimesJava = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "PrayerTimes.java"), "utf8");
for (const fn of ["renderHome", "renderAdhkar", "renderDetail", "renderTasbih", "renderStats",
                  "renderSettings", "renderAudio", "renderFocus", "syncPrayerReminders"]) {
  if (!appJs.includes("function " + fn + "(")) fail("Missing JS function: " + fn);
}
const mainJava = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "MainActivity.java"), "utf8");
for (const bridge of ["playAudioQueue", "setAudioVolume", "scheduleFocusTimer", "shareImage", "saveTextFile", "setImmersive"]) {
  if (!mainJava.includes(bridge)) fail("Missing native bridge: " + bridge);
}

const morning = ADHKAR.find(x => x.id === "morning");
const evening = ADHKAR.find(x => x.id === "evening");
if (!morning || !morning.text.startsWith("أصبحنا وأصبح الملك لله")) fail("Morning form is incomplete");
if (!evening || !evening.text.startsWith("أمسينا وأمسى الملك لله") || /…|\.\.\./.test(evening.text)) fail("Evening form must be complete and contain no ellipses");
if (!appJs.includes("periodProgress") || !appJs.includes("data-repeat-period")) fail("Missing separate morning/evening completion state");
if (!appJs.includes("function formatTime12") || !appJs.includes("function timePicker")) fail("Missing 12-hour time display");
if (!appJs.includes("function localizeVisibleDigits") || !appJs.includes("function parseLocalizedNumber")) fail("Missing Arabic digit rendering/input support");
if (appJs.includes("مرتبة حسب الملف")) fail("Unwanted source-ordering label remains");
if (!appJs.includes("namesOrderNote")) fail("Missing Asma order note");
if (!appJs.includes("window.SakinahNative.setPrayerAdhan")) fail("Missing local prayer alarm bridge");
if (!appJs.includes("data-nav=\"asma\"")) fail("Missing Asma home button");
if (appJs.includes("تواصل مع الدعم") || appJs.includes('data-action="whatsapp"')) fail("Obsolete WhatsApp support control remains");
if (!appJs.includes('data-action="read-dhikr"') || !mainJava.includes("isOfflineArabicSpeechReady")) fail("Missing offline adhkar speech control");
if (/audio\\.opendua\\.org|audio-license/i.test(appJs)) fail("Old streamed audio or license panel remains");
const speechJava = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "DhikrSpeech.java"), "utf8");
if (!speechJava.includes("isNetworkConnectionRequired") || !speechJava.includes("findOfflineArabicVoice")) fail("Adhkar speech must select an offline Arabic voice");
if (!appJs.includes("readerSessions") || !appJs.includes("persistReaderSession")) fail("Missing saved reader position");
if (!appJs.includes('data-action="skip-adhan"')) fail("Missing in-app Adhan skip control");
const audioService = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "DhikrAudioPlaybackService.java"), "utf8");
if (!audioService.includes("R.raw.salawat") || !audioService.includes("R.raw.tasbih")) fail("Missing bundled salawat/tasbih voice assets");
const audioCredits = fs.readFileSync(path.join(assets, "audio-credits.txt"), "utf8");
if (!audioCredits.includes("Recitation by Muhammad Jumah for OpenDua.") || !audioCredits.includes("CC BY 4.0") || !audioCredits.includes("https://opendua.org/licence/audio")) fail("Missing OpenDua audio attribution/licence notice");
const serviceJava = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "AdhanPlaybackService.java"), "utf8");
const stopReceiver = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "AdhanStopReceiver.java"), "utf8");
if (!serviceJava.includes("تخطي الأذان") || !stopReceiver.includes("stopService")) fail("Missing notification skip action");
if (!appJs.includes("syncPrayerReminders") || !appJs.includes("requestNotifications") || !appJs.includes('data-action="enable-notifications"')) fail("Missing prayer-time notification wiring");
if (!appJs.includes('view === "duas"') || !html.includes('data-nav="duas"') || !appJs.includes("function renderDuas(")) fail("Missing duas section and navigation");
if (!Array.isArray(context.window.DUAS) || context.window.DUAS.length < 6) fail("Missing verified dua collection");
if (!context.window.DUAS.some(x => x.id === "moon_sighting" && /٣٤٥١/.test(x.reference))) fail("Missing moon-sighting dua reference");
if (!context.window.DUAS.some(x => x.id === "after_dhikr" && /١٥٢٢/.test(x.reference))) fail("Missing authenticated after-prayer dua");
for (const dua of context.window.DUAS) if (!dua.title || !dua.text || !dua.reference) fail("Dua missing source/reference: " + (dua.id || "unknown"));
const prayerScheduler = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "PrayerAdhanScheduler.java"), "utf8");
if (!prayerScheduler.includes("scheduleNext(Context c,String id)") || prayerScheduler.includes("private static final int WINDOW_DAYS")) fail("Prayer scheduler must keep only the next alarm per prayer");
const intervalReceiver = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "IntervalReminderReceiver.java"), "utf8");
if (!intervalReceiver.includes("DhikrAudioPlaybackService")) fail("Missing bundled human voice playback service");

if (manifest.includes("\\n")) fail("AndroidManifest contains a literal escaped newline");
if (!prayerTimesJava.includes("hourAngle(-18.5") || !prayerTimesJava.includes("(maghribMinute + 90) % 1440")) fail("Android prayer calculation is not the shared Umm al-Qura configuration");
if (!appJs.includes("hourAngle(-18.5)") || !appJs.includes("(maghribMinutes + 90) % 1440")) fail("Displayed prayer times do not match the Android alarm calculation");
if (appJs.includes("hourAngle(-18.1)") || appJs.includes("sunset+7/60") || appJs.includes("noon+0.15")) fail("Obsolete inconsistent prayer offsets remain");
if (appJs.includes("حساب اليمن – طريقة صنعاء")) fail("Obsolete fixed-Sanaa prayer label remains");
const reminderReceiver = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "ReminderReceiver.java"), "utf8");
const adhanService = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "AdhanPlaybackService.java"), "utf8");
const dhikrService = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "DhikrAudioPlaybackService.java"), "utf8");
if (!reminderReceiver.includes("سكينة | الأذكار والصلاة") || !reminderReceiver.includes("تذكير بعد ١٠ دقائق") || !reminderReceiver.includes("إغلاق")) fail("Arabic reminder notification labels are missing");
if (!adhanService.includes("حان الآن موعد صلاة") || !adhanService.includes("تخطي الأذان")) fail("Arabic prayer notification text/action is missing");
if (!dhikrService.includes("صوت الذكر") || !dhikrService.includes("تذكير بذكر الله")) fail("Arabic voice reminder notification text is missing");


if (!appJs.includes('data-action="export-backup"') || !appJs.includes('data-action="import-backup"')) fail("Local backup controls are missing");
if (!appJs.includes("window.onBackupLoaded") || !appJs.includes("window.onBackupSaved")) fail("Local backup restore/save callbacks are missing");
const mainActivity = fs.readFileSync(path.join(root, "app", "src", "main", "java", "com", "sakinah", "app", "MainActivity.java"), "utf8");
if (!mainActivity.includes("@JavascriptInterface public void createBackup") || !mainActivity.includes("@JavascriptInterface public void openBackup")) fail("Native local backup file picker bridge is missing");
const gradle = fs.readFileSync(path.join(root, "app", "build.gradle"), "utf8");
if (!gradle.includes("applicationId 'com.sakinah.app.fresh'")) fail("Fresh side-by-side package identifier is missing");

console.log("SAKINAH VERIFY OK");
console.log("Sections: " + SECTIONS.length + " | Dhikr entries: " + ADHKAR.length + " | Bedtime entries: " + sleepItems.length + " | Offline wallpapers: 4");
