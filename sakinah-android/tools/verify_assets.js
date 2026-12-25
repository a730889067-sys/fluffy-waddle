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
if (!Array.isArray(ADHKAR) || ADHKAR.length !== 32) fail("Expected 21 morning/evening source entries plus 11 bedtime adhkar");
const sleepItems = ADHKAR.filter(x => x.section === "sleep");
if (sleepItems.length !== 11) fail("Expected 11 bedtime adhkar entries");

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
if (!appJs.includes("window.SakinahNative.setPrayerAdhan")) fail("Missing local prayer alarm bridge");
if (!appJs.includes("data-nav=\"asma\"")) fail("Missing Asma home button");
if (!appJs.includes("دعم التطبيق عبر واتساب")) fail("Missing WhatsApp support label");
console.log("SAKINAH VERIFY OK");
console.log("Sections: " + SECTIONS.length + " | Dhikr entries: " + ADHKAR.length + " | Bedtime entries: " + sleepItems.length + " | Offline wallpapers: 4");
