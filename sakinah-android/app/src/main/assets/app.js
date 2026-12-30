(function () {
  "use strict";
  var KEY = "sakinah_state_v1";
  var DEFAULTS = {
    counts: {}, daily: {}, dailyGoal: 100, theme: "navy",
    location: null, morningReminder: false, eveningReminder: false,
    morningTime: "07:00", eveningTime: "17:00", adhanEnabled: true,
    customAdhkar: [], targetOverrides: {}, periodProgress: {}, readerSessions: {},
    dhikrReminderEnabled: false, dhikrReminderMinutes: 10, dhikrReminderType: "mixed",
    dhikrReminderSound: true, dhikrReminderVibration: true
  };
  function loadState() {
    try {
      var old = JSON.parse(localStorage.getItem(KEY) || "{}");
      var s = Object.assign({}, DEFAULTS, old);
      s.counts = s.counts && typeof s.counts === "object" ? s.counts : {};
      s.daily = s.daily && typeof s.daily === "object" ? s.daily : {};
      s.customAdhkar = Array.isArray(s.customAdhkar) ? s.customAdhkar : [];
      s.targetOverrides = s.targetOverrides && typeof s.targetOverrides === "object" ? s.targetOverrides : {};
      s.periodProgress = s.periodProgress && typeof s.periodProgress === "object" ? s.periodProgress : {};
      s.readerSessions = s.readerSessions && typeof s.readerSessions === "object" ? s.readerSessions : {};
      if (old.tasbih && !s.counts.tasbih) s.counts.tasbih = Number(old.tasbih) || 0;
      s.dailyGoal = Math.max(1, Number(s.dailyGoal) || 100);
      s.adhanEnabled = typeof s.adhanEnabled === "boolean" ? s.adhanEnabled : true;
      s.dhikrReminderEnabled = !!s.dhikrReminderEnabled;
      s.dhikrReminderMinutes = [10,15,20,30,60].indexOf(Number(s.dhikrReminderMinutes)) >= 0 ? Number(s.dhikrReminderMinutes) : 10;
      s.dhikrReminderType = ["tasbih","salawat","mixed"].indexOf(s.dhikrReminderType) >= 0 ? s.dhikrReminderType : "mixed";
      s.dhikrReminderSound = typeof s.dhikrReminderSound === "boolean" ? s.dhikrReminderSound : true;
      s.dhikrReminderVibration = typeof s.dhikrReminderVibration === "boolean" ? s.dhikrReminderVibration : true;
      return s;
    } catch (e) { return Object.assign({}, DEFAULTS); }
  }
  var state = loadState();
  var view = "home", sectionId = null, addOpen = false;
  var readIds = [], readIndex = 0, readingPeriod = null, readTitle = "الأذكار", returnView = "adhkar";
  var selectedTasbih = "tasbih", toastTimer = null, readingSessionKey = null;

  var MORNING_IDS = ["kursi","muawwidhat","bismillah","asma","istidaa","tawakkul","afiyah","istighfar","morning","tasbih","tahlil","morning_protection","great_dhikr"];
  var EVENING_IDS = ["kursi","muawwidhat","bismillah","asma","istidaa","tawakkul","afiyah","istighfar","evening","tasbih","tahlil","satan","great_dhikr"];
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast("تعذر حفظ البيانات على هذا الجهاز"); }
  }
  function allItems() { return (window.ADHKAR || []).concat(state.customAdhkar || []); }
  function itemById(id) {
    var a = allItems();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }
  function formatNumber(value, minimumDigits) {
    return new Intl.NumberFormat("ar-YE", {minimumIntegerDigits: minimumDigits || 1, maximumFractionDigits: 0}).format(Number(value) || 0);
  }
  function parseLocalizedNumber(value) {
    var latin = String(value == null ? "" : value)
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
      .replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); })
      .replace(/[^0-9.\-]/g, "");
    var parsed = Number(latin);
    return isFinite(parsed) ? parsed : 0;
  }
  function localizeVisibleDigits(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var nodes = [], node;
    while ((node = walker.nextNode())) nodes.push(node);
    nodes.forEach(function (n) {
      n.nodeValue = n.nodeValue.replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; });
    });
  }
  function dayKey(date) {
    var d = date || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
  }
  function persistReaderSession() {
    if (!readingSessionKey || view !== "detail" || !readIds.length) return;
    if (!state.readerSessions || typeof state.readerSessions !== "object") state.readerSessions = {};
    state.readerSessions[readingSessionKey] = {
      ids: readIds.slice(),
      index: readIndex,
      date: readingPeriod ? dayKey() : null
    };
    save();
  }
  function target(item) { return Math.max(1, Number(state.targetOverrides[item.id]) || Number(item.target) || 1); }
  function count(item) { return Math.max(0, Number(state.counts[item.id]) || 0); }
  function getPeriodProgress(period) {
    if (!period) return null;
    var today = dayKey();
    var progress = state.periodProgress[period];
    if (!progress || progress.date !== today) {
      progress = {date:today,counts:{},completed:false};
      state.periodProgress[period] = progress;
      save();
    }
    if (!progress.counts || typeof progress.counts !== "object") progress.counts = {};
    return progress;
  }
  function readingCount(item) {
    if (readingPeriod) {
      var progress = getPeriodProgress(readingPeriod);
      return Math.max(0, Number(progress.counts[item.id]) || 0);
    }
    return count(item);
  }
  function periodCompleted(period) {
    var progress = getPeriodProgress(period);
    return !!(progress && progress.completed);
  }
  function toast(message) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2300);
  }
  function applyTheme() {
    var dark = state.theme !== "ivory";
    document.body.setAttribute("data-theme", dark ? "navy" : "ivory");
    var icon = document.getElementById("theme-icon");
    if (icon) icon.textContent = dark ? "☾" : "☀";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#071225" : "#f6f1e7");
    if (window.SakinahNative && window.SakinahNative.setSystemBars) {
      window.SakinahNative.setSystemBars(dark ? "#071225" : "#f6f1e7", !dark);
    }
  }
  function updateDates() {
    var now = new Date();
    var g = document.getElementById("gregorian-date");
    var h = document.getElementById("hijri-date");
    if (g) g.textContent = new Intl.DateTimeFormat("ar-YE", {weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(now);
    if (h) {
      var adjusted = new Date(now.getFullYear(),now.getMonth(),now.getDate());
      try { h.textContent = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura",{day:"numeric",month:"long",year:"numeric"}).format(adjusted) + " هـ"; }
      catch (e) {
        try { h.textContent = new Intl.DateTimeFormat("ar-SA-u-ca-islamic",{day:"numeric",month:"long",year:"numeric"}).format(adjusted) + " هـ"; }
        catch (e2) { h.textContent = "التاريخ الهجري غير متاح"; }
      }
    }
  }

  function getCoordinates() {
    if (!state.location) return null;
    var lat = Number(state.location.lat), lon = Number(state.location.lon);
    return isFinite(lat) && isFinite(lon) ? {lat:lat,lon:lon} : null;
  }
  function prayerHours(date, loc) {
    var day = new Date(date.getFullYear(),date.getMonth(),date.getDate());
    var start = new Date(day.getFullYear(),0,0);
    var doy = Math.floor((day - start) / 86400000);
    var gamma = 2 * Math.PI / 365 * (doy - 1);
    var eq = 229.18 * (0.000075 + 0.001868*Math.cos(gamma) - 0.032077*Math.sin(gamma)
      - 0.014615*Math.cos(2*gamma) - 0.040849*Math.sin(2*gamma));
    var dec = 0.006918 - 0.399912*Math.cos(gamma) + 0.070257*Math.sin(gamma)
      - 0.006758*Math.cos(2*gamma) + 0.000907*Math.sin(2*gamma)
      - 0.002697*Math.cos(3*gamma) + 0.00148*Math.sin(3*gamma);
    var lat = loc.lat * Math.PI / 180;
    var tz = -date.getTimezoneOffset() / 60;
    var noon = 12 + tz - loc.lon / 15 - eq / 60;
    function hourAngle(altitude) {
      var alt = altitude * Math.PI / 180;
      var denominator = Math.cos(lat) * Math.cos(dec);
      if (Math.abs(denominator) < 1e-12) return 0;
      var cosine = (Math.sin(alt) - Math.sin(lat)*Math.sin(dec)) / denominator;
      cosine = Math.max(-1,Math.min(1,cosine));
      return Math.acos(cosine) * 180 / Math.PI / 15;
    }
    function ceilMinute(hours) {
      var normalized = ((hours % 24) + 24) % 24;
      return Math.ceil(normalized * 60 - 1e-8);
    }
    var sunrise = noon - hourAngle(-0.833);
    var sunset = noon + hourAngle(-0.833);
    var fajr = noon - hourAngle(-18.5);
    var diff = Math.abs(lat - dec);
    var asrAltitude = Math.atan(1 / (1 + Math.tan(diff))) * 180 / Math.PI;
    var asr = noon + hourAngle(asrAltitude);
    var maghribMinutes = (ceilMinute(sunset) + 1) % 1440;
    var ishaMinutes = (maghribMinutes + 90) % 1440;
    return {fajr:fajr,sunrise:sunrise,dhuhr:noon,asr:asr,
      maghrib:maghribMinutes/60,isha:ishaMinutes/60};
  }
  function format24Clock(hours) {
    hours = ((hours % 24) + 24) % 24;
    var h = Math.floor(hours), m = Math.ceil((hours-h)*60 - 1e-8);
    if (m >= 60) { h = (h+1)%24; m = 0; }
    return String(h).padStart(2,"0") + ":" + String(m).padStart(2,"0");
  }
  function formatTime12(hour, minute) {
    var h = Number(hour) || 0, m = Number(minute) || 0;
    var shown = h % 12 || 12;
    var digits = new Intl.NumberFormat("ar-YE");
    return digits.format(shown) + ":" + digits.format(m).padStart(2,"0") + " " + (h < 12 ? "ص" : "م");
  }
  function formatStoredTime(value) {
    var parts = String(value || "07:00").split(":");
    return formatTime12(Number(parts[0]) || 0, Number(parts[1]) || 0);
  }
  function formatClock(hours) {
    var value = format24Clock(hours).split(":");
    return formatTime12(Number(value[0]), Number(value[1]));
  }
  function timePicker(prefix, title, value) {
    var parts = String(value || "07:00").split(":");
    var hour24 = Number(parts[0]) || 0, minute = Number(parts[1]) || 0;
    var hour12 = hour24 % 12 || 12, period = hour24 < 12 ? "am" : "pm";
    var hours = "";
    for (var h = 1; h <= 12; h++) hours += '<option value="' + h + '" ' + (h === hour12 ? "selected" : "") + '>' + new Intl.NumberFormat("ar-YE").format(h) + '</option>';
    var minutes = "";
    for (var m = 0; m < 60; m++) minutes += '<option value="' + m + '" ' + (m === minute ? "selected" : "") + '>' + new Intl.NumberFormat("ar-YE",{minimumIntegerDigits:2}).format(m) + '</option>';
    return '<div class="time-setting"><div><strong>' + title + '</strong><small>الوقت: ' + formatStoredTime(value) + '</small></div>' +
      '<div class="time-picker-row"><select id="' + prefix + '-hour" aria-label="الساعة">' + hours + '</select>' +
      '<span>:</span><select id="' + prefix + '-minute" aria-label="الدقيقة">' + minutes + '</select>' +
      '<select id="' + prefix + '-period" aria-label="صباحًا أو مساءً"><option value="am" ' + (period === "am" ? "selected" : "") + '>ص</option><option value="pm" ' + (period === "pm" ? "selected" : "") + '>م</option></select></div></div>';
  }
  function readTimePicker(prefix) {
    var h = Number(document.getElementById(prefix + "-hour").value);
    var m = Number(document.getElementById(prefix + "-minute").value);
    var period = document.getElementById(prefix + "-period").value;
    if (period === "pm" && h < 12) h += 12;
    if (period === "am" && h === 12) h = 0;
    return String(h).padStart(2,"0") + ":" + String(m).padStart(2,"0");
  }
  function prayerRows() {
    var loc = getCoordinates();
    if (!loc) return [];
    var p = prayerHours(new Date(),loc);
    return [["الفجر",p.fajr,"fajr"],["الشروق",p.sunrise,"sunrise"],["الظهر",p.dhuhr,"dhuhr"],["العصر",p.asr,"asr"],["المغرب",p.maghrib,"maghrib"],["العشاء",p.isha,"isha"]];
  }
  function prayerGrid() {
    var rows = prayerRows();
    if (!rows.length) return '<div class="empty-note">يحدد التطبيق موقعك تلقائيًا عند السماح بإذن الموقع.</div><button class="outline-button full-button" type="button" data-action="locate">تحديد موقعي تلقائيًا</button>';
    return '<div class="prayer-grid">' + rows.map(function (r) {
      return '<div class="prayer-time"><small>' + r[0] + '</small><strong>' + formatClock(r[1]) + '</strong></div>';
    }).join("") + '</div><div class="location-line"><span>مواقيت محسوبة حسب موقع الهاتف · أم القرى</span><button type="button" class="quiet-button" data-action="locate">تحديث الموقع</button></div>';
  }

  function renderPeriodCard(period, title, mark, time) {
    var done = periodCompleted(period);
    return '<section class="period-card"><div class="period-card-heading"><span class="period-mark">' + mark + '</span><div><strong>' + title + '</strong><small>' +
      (done ? 'تم إكمال ورد ' + title.replace('أذكار ','') + ' اليوم' : 'موعد الورد: ' + formatStoredTime(time)) +
      '</small></div></div>' +
      (done
        ? '<button class="quiet-button full-button" type="button" data-repeat-period="' + period + '">إعادة الورد</button>'
        : '<button class="secondary-button full-button" type="button" data-period="' + period + '">بدء الورد</button>') +
      '</section>';
  }
  function designerCredit() {
    return '<div class="designer-credit"><span class="designer-credit-mark" aria-hidden="true">۞</span>' +
      '<span class="designer-credit-copy"><small>تصميم التطبيق</small><strong>عمر مختار المنصوب</strong></span>' +
      '<span class="designer-credit-label">المصمم</span></div>';
  }

  function renderDuas() {
    var groups = {};
    (window.DUAS || []).forEach(function (item) {
      var key = item.category || "أدعية";
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    });
    var html = '<div class="page-heading"><h2>الأدعية</h2></div><p class="duas-intro">أدعية وأذكار ثابتة، مع بيان المصدر ودرجة الرواية عند الحاجة.</p>';
    Object.keys(groups).forEach(function (group) {
      html += '<section class="duas-group"><h3>' + esc(group) + '</h3>';
      groups[group].forEach(function (item) {
        html += '<article class="dua-card"><strong>' + esc(item.title) + '</strong>' +
          (item.count ? '<small class="dua-count">' + esc(item.count) + '</small>' : '') +
          '<p>' + esc(item.text).replace(/\n/g,"<br>") + '</p>' +
          '<small class="dua-source">' + esc(item.reference || "") + '</small>' +
          (item.note ? '<small class="dua-note">' + esc(item.note) + '</small>' : '') +
          '</article>';
      });
      html += '</section>';
    });
    return html;
  }

  function renderHome() {
    return '<section class="welcome"><span class="eyebrow">سكينة</span><div class="verse">يَا أَيُّهَا الَّذِينَ آمَنُوا اذْكُرُوا اللَّهَ ذِكْرًا كَثِيرًا</div><div class="verse-ref">سورة الأحزاب: ٤١</div></section>' +
      '<div class="home-actions">' +
      '<button class="home-action" type="button" data-nav="adhkar"><span class="home-action-mark">۞</span><strong>الأذكار</strong><small>الصباح والمساء والنوم</small></button>' +
      '<button class="home-action" type="button" data-nav="asma"><span class="home-action-mark">ﷲ</span><strong>أسماء الله الحسنى</strong><small>٩٩ اسمًا</small></button>' +
      '</div><section class="panel"><h2 class="panel-title">مواقيت الصلاة</h2>' + prayerGrid() + '</section>' + designerCredit();
  }

  function sectionItems(id) {
    if (id === "custom") return (state.customAdhkar || []).filter(function (x) { return x.kind !== "tasbih"; });
    return (window.ADHKAR || []).filter(function (x) { return x.section === id; });
  }
  function renderRow(item,index) {
    var n = count(item), t = target(item);
    return '<button class="dhikr-row" type="button" data-item="' + esc(item.id) + '"><span class="row-index">' + formatNumber(index+1,2) + '</span><span class="row-copy"><strong>' + esc(item.title) + '</strong><small>' + esc(item.time || "ذكر") + ' · ' + formatNumber(n) + ' / ' + formatNumber(t) + '</small></span><span class="row-arrow">‹</span></button>';
  }
  function renderAddForm() {
    if (!addOpen) return "";
    return '<form id="custom-form" class="form-panel"><h3 class="panel-title">إضافة ذكر جديد</h3>' +
      '<label for="custom-title">اسم الذكر</label><input id="custom-title" name="title" maxlength="70" required placeholder="اكتب اسم الذكر">' +
      '<label for="custom-text">نص الذكر</label><textarea id="custom-text" name="text" maxlength="5000" required placeholder="اكتب نص الذكر كاملًا"></textarea>' +
      '<label for="custom-target">العدد المطلوب</label><input id="custom-target" name="target" type="text" inputmode="numeric" pattern="[0-9٠-٩۰-۹]+" value="١" required>' +
      '<input id="custom-kind" name="kind" type="hidden" value="' + (view === "tasbih" ? "tasbih" : "adhkar") + '" />' +
      '<label for="custom-period">التوقيت</label><select id="custom-period" name="period"><option value="both">الصباح والمساء</option><option value="morning">الصباح فقط</option><option value="evening">المساء فقط</option><option value="any">دون وقت محدد</option></select>' +
      '<div class="button-row"><button class="primary-button" type="submit">حفظ الذكر</button><button class="quiet-button" type="button" data-action="close-add">إلغاء</button></div></form>';
  }
  function renderAdhkar() {
    var title = sectionId ? (sectionId === "custom" ? "أذكاري المضافة" : ((window.SECTIONS.find(function (x) { return x.id === sectionId; }) || {}).title || "الأذكار")) : "الأذكار";
    var html = '<div class="page-heading"><h2>' + esc(title) + '</h2><button class="outline-button" type="button" data-action="toggle-add">+ إضافة ذكر</button></div>' + renderAddForm();
    if (!sectionId) {
      html += '<div class="section-grid">' +
        '<button class="section-card" type="button" data-period="morning"><span>☀</span><strong>أذكار الصباح</strong><small>ورد الصباح</small></button>' +
        '<button class="section-card" type="button" data-period="evening"><span>☾</span><strong>أذكار المساء</strong><small>ورد المساء</small></button>' +
        '<button class="section-card" type="button" data-section="sleep"><span>☽</span><strong>أذكار النوم</strong><small>' + formatNumber(sectionItems("sleep").length) + ' أذكار</small></button>';
      (window.SECTIONS || []).filter(function (s) { return ["quran","protection","rizq"].indexOf(s.id) >= 0; }).forEach(function (s) {
        html += '<button class="section-card" type="button" data-section="' + esc(s.id) + '"><span>' + esc(s.icon || "۞") + '</span><strong>' + esc(s.title) + '</strong><small>' + formatNumber(sectionItems(s.id).length) + ' أذكار</small></button>';
      });
      if ((state.customAdhkar || []).some(function (x) { return x.kind !== "tasbih"; })) {
        html += '<button class="section-card" type="button" data-section="custom"><span>＋</span><strong>أذكاري المضافة</strong><small>' + formatNumber(sectionItems("custom").length) + ' أذكار</small></button>';
      }
      html += '</div>';
    } else {
      var items = sectionItems(sectionId);
      html += '<div class="button-row" style="margin-bottom:10px"><button class="quiet-button" type="button" data-action="all-sections">كل الأقسام</button><span class="subtle">' + formatNumber(items.length) + ' ذكرًا</span></div>';
      html += items.length ? '<div class="list-stack">' + items.map(renderRow).join("") + '</div>' : '<div class="empty-note">لا توجد أذكار مضافة هنا بعد. اضغط «إضافة ذكر».</div>';
    }
    return html;
  }

  function currentItem() { return itemById(readIds[readIndex]); }
  function currentItemText(item) {
    if (!item) return "";
    if (item.id === "morning") return item.text || "";
    if (item.id === "evening") return item.text || "";
    return item.text || "";
  }
  function fitReaderText() {
    var el = document.getElementById("reader-text");
    if (el) {
      el.style.fontSize = "";
      el.style.lineHeight = "";
    }
  }
  function renderAudioControls(item) {
    if (!window.SakinahNative || !window.SakinahNative.isOfflineArabicSpeechReady ||
        !window.SakinahNative.isOfflineArabicSpeechReady()) return "";
    return '<button class="primary-button full-button" type="button" data-action="read-dhikr" data-dhikr-id="' +
      esc(item.id) + '">◖ اقرأ هذا الذكر بصوت</button>' +
      '<small class="audio-credit-note">قراءة مباشرة دون إنترنت عند توفر صوت عربي غير متصل في الهاتف.</small>';
  }
  function renderDetail() {
    var item = currentItem();
    if (!item) return renderAdhkar();
    var text = currentItemText(item);
    var displayTitle = item.id === "morning" ? "أصبحنا وأصبح الملك لله"
      : (item.id === "evening" ? "أمسينا وأمسى الملك لله" : item.title);
    var n = readingCount(item), t = target(item);
    var done = n >= t;
    var pct = Math.min(100,Math.round(n/t*100));
    var finalItem = readIndex === readIds.length - 1;
    var nextLabel = finalItem && readingPeriod ? "إنهاء الورد" : "الذكر التالي";
    var footer = '<div class="reader-footer"><strong>دعاء لأهل غزة:</strong> اللهم احفظ أهل غزة، وارحم شهداءهم، واشف جرحاهم، وفك كربهم، وأطعم جائعهم، وآمِن خائفهم، واجبر قلوبهم.<br><strong>' + esc(window.APP_META.closingNote || "لا تنسونا من خالص دعائكم") + '</strong></div>';
    return '<section class="reader-card"><div class="reader-top"><strong>' + esc(displayTitle) + '</strong><small>' + esc(item.time || "ذكر") + '</small></div>' +
      '<div class="reader-meta"><span>' + esc(readTitle) + '</span><span>' + formatNumber(n) + ' / ' + formatNumber(t) + '</span></div><div class="reader-progress"><span style="width:' + pct + '%"></span></div>' +
      '<div class="reader-text-wrap"><div id="reader-text" class="reader-text">' + esc(text) + '</div></div>' +
      renderAudioControls(item) +
      footer +
      '<div class="reader-controls"><button class="primary-button" type="button" data-action="complete-read">سجّلت الذكر</button><button class="secondary-button" type="button" data-action="next-item" ' + (done ? "" : "disabled") + '>' + nextLabel + '</button></div></section>';
  }
  function openList(items,title,backTo,period) {
    readIds = items.map(function (x) { return typeof x === "string" ? x : x.id; });
    readIds = readIds.filter(function (id) { return !!itemById(id); });
    readingPeriod = period || null;
    readTitle = title || "الأذكار";
    returnView = backTo || "adhkar";
    readingSessionKey = readingPeriod ? ("period:" + readingPeriod) :
      (sectionId ? ("section:" + sectionId) : "list:all");
    var saved = state.readerSessions && state.readerSessions[readingSessionKey];
    var sameList = saved && Array.isArray(saved.ids) && saved.ids.join("\u001f") === readIds.join("\u001f");
    var sameDay = !readingPeriod || (saved && saved.date === dayKey());
    readIndex = sameList && sameDay && Number.isInteger(Number(saved.index)) &&
      Number(saved.index) >= 0 && Number(saved.index) < readIds.length ? Number(saved.index) : 0;
    if (!sameList || !sameDay) {
      if (state.readerSessions) delete state.readerSessions[readingSessionKey];
    }
    view = "detail";
    addOpen = false;
    persistReaderSession();
    render();
  }
  function startPeriod(period, repeat) {
    if (!repeat && periodCompleted(period)) {
      toast("اكتمل هذا الورد اليوم. اضغط «إعادة الورد» لقراءته من جديد.");
      return;
    }
    if (repeat) {
      state.periodProgress[period] = {date:dayKey(),counts:{},completed:false};
      if (state.readerSessions) delete state.readerSessions["period:" + period];
      save();
    }
    var ids = period === "morning" ? MORNING_IDS : EVENING_IDS;
    var custom = state.customAdhkar.filter(function (x) { return x.period === period || x.period === "both"; }).map(function (x) { return x.id; });
    var list = ids.concat(custom).filter(function (id,index,a) { return a.indexOf(id) === index && itemById(id); });
    if (!list.length) { toast("لا توجد أذكار لهذا الورد"); return; }
    openList(list,period === "morning" ? "ورد الصباح" : "ورد المساء","home",period);
  }
  function completeRead() {
    var item = currentItem();
    if (!item) return;
    var n = readingCount(item), t = target(item);
    if (n < t) {
      if (readingPeriod) {
        var progress = getPeriodProgress(readingPeriod);
        progress.counts[item.id] = n + 1;
      }
      state.counts[item.id] = count(item) + 1;
      var key = dayKey();
      state.daily[key] = (Number(state.daily[key]) || 0) + 1;
      save();
      if (n + 1 >= t) toast("اكتمل العدد. اضغط «الذكر التالي».");
      else toast("تم تسجيل العدد. أكمل الذكر.");
    } else toast("اكتمل العدد بالفعل.");
    persistReaderSession();
    render();
  }
  function nextItem() {
    var item = currentItem();
    if (!item || readingCount(item) < target(item)) return;
    if (readIndex < readIds.length - 1) {
      readIndex++;
      persistReaderSession();
      render();
    } else {
      if (readingPeriod) {
        var progress = getPeriodProgress(readingPeriod);
        progress.completed = true;
        save();
      }
      var completedPeriod = readingPeriod;
      if (readingSessionKey && state.readerSessions) {
        delete state.readerSessions[readingSessionKey];
        save();
      }
      readingSessionKey = null;
      view = returnView;
      sectionId = completedPeriod === "sleep" ? "sleep" : null;
      readingPeriod = null;
      render();
      toast(completedPeriod === "morning" ? "تم إكمال أذكار الصباح" :
            completedPeriod === "evening" ? "تم إكمال أذكار المساء" :
            completedPeriod === "sleep" ? "اكتمل ورد النوم" : "اكتمل هذا الورد");
    }
  }

  function tasbihItems() {
    return allItems().filter(function (x) { return x.section === "remembrance" || x.kind === "tasbih"; });
  }
  function renderTasbih() {
    var items = tasbihItems();
    if (!items.length) return '<div class="empty-note">لا توجد تسبيحات. أضف تسبيحتك من الزر أعلاه.</div>';
    if (!itemById(selectedTasbih) || items.every(function (x) { return x.id !== selectedTasbih; })) selectedTasbih = items[0].id;
    var item = itemById(selectedTasbih), n = count(item), t = target(item);
    var pct = Math.min(100,Math.round(n/t*100));
    var choices = items.map(function (x) { return '<button type="button" data-action="tasbih-select" data-id="' + esc(x.id) + '" class="' + (x.id === selectedTasbih ? "selected" : "") + '">' + esc(x.title) + '</button>'; }).join("");
    var footer = '<div class="gaza-note"><strong>دعاء لأهل غزة</strong>اللهم احفظ أهل غزة، وارحم شهداءهم، واشف جرحاهم، وفك كربهم، وأطعم جائعهم، وآمِن خائفهم، واجبر قلوبهم.<br><strong>' + esc(window.APP_META.closingNote || "لا تنسونا من خالص دعائكم") + '</strong></div>';
    return '<div class="page-heading"><h2>التسبيح والصلاة على النبي ﷺ</h2><button class="outline-button" type="button" data-action="toggle-add">+ إضافة تسبيحة</button></div>' +
      renderAddForm() + '<div class="tasbih-choices">' + choices + '</div><section class="panel counter-panel"><div class="subtle">' + esc(item.title) + '</div>' +
      '<div class="counter-name">' + esc(item.text) + '</div><div class="counter-number">' + formatNumber(n) + '</div><div class="goal-track"><span style="width:' + pct + '%"></span></div>' +
      '<div class="counter-sub">الهدف ' + formatNumber(t) + ' · المتبقي ' + formatNumber(Math.max(0,t-n)) + '</div><button class="counter-tap" type="button" data-action="tasbih-hit">اضغط للتسبيح</button>' +
      '<div class="button-row" style="margin-top:10px"><button class="quiet-button" type="button" data-action="tasbih-undo">تراجع</button><button class="quiet-button" type="button" data-action="tasbih-reset">تصفير هذا الذكر</button></div>' +
      '<div class="setting-line" style="margin-top:8px"><strong>تعديل الهدف</strong><input id="tasbih-target" type="text" inputmode="numeric" pattern="[0-9٠-٩۰-۹]+" value="' + formatNumber(t) + '" style="width:90px;border:1px solid var(--line);border-radius:9px;padding:7px;background:var(--bg);color:var(--ink);text-align:center"></div></section>' + footer;
  }

  function lastSevenDays() {
    var out = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date();
      d.setDate(d.getDate() - i);
      out.push({date:d,key:dayKey(d),value:Number(state.daily[dayKey(d)]) || 0});
    }
    return out;
  }
  function renderNames() {
    var names = window.ASMA_ALHUSNA || [];
    return '<div class="page-heading"><h2>أسماء الله الحسنى</h2><span class="subtle">٩٩ اسمًا</span></div>' +
      '<p class="names-note">' + esc(window.APP_META.namesOrderNote || "التسلسل المعروض هو الأشهر تداولًا، وليس ترتيبًا لازمًا.") + '</p>' +
      '<div class="names-grid">' + names.map(function (name,index) {
        return '<div class="name-card"><span>' + formatNumber(index+1,2) + '</span><strong>' + esc(name) + '</strong></div>';
      }).join("") + '</div>';
  }

  function renderStats() {
    var days = lastSevenDays();
    var today = Number(state.daily[dayKey()]) || 0;
    var goal = Math.max(1,Number(state.dailyGoal) || 100);
    var total = days.reduce(function (sum,x) { return sum+x.value; },0);
    var peak = Math.max(1, ...days.map(function (x) { return x.value; }));
    var bars = days.map(function (x) {
      var height = Math.max(3,Math.round(x.value/peak*100));
      return '<div class="activity-day"><b>' + formatNumber(x.value) + '</b><div class="bar-rail"><span class="bar" style="height:' + height + '%"></span></div><small>' + new Intl.DateTimeFormat("ar-YE",{weekday:"short"}).format(x.date) + '</small></div>';
    }).join("");
    var pct = Math.min(100,Math.round(today/goal*100));
    return '<div class="page-heading"><h2>الإحصاءات</h2><span class="subtle">الهدف والنشاط الأسبوعي فقط</span></div>' +
      '<section class="panel"><div class="subtle">هدفك اليومي</div><div class="goal-number">' + formatNumber(today) + ' <span class="subtle">/ ' + formatNumber(goal) + '</span></div><div class="goal-track"><span style="width:' + pct + '%"></span></div>' +
      '<div class="setting-line"><strong>تعديل الهدف اليومي</strong><input id="daily-goal" type="text" inputmode="numeric" pattern="[0-9٠-٩۰-۹]+" value="' + formatNumber(goal) + '" style="width:90px;border:1px solid var(--line);border-radius:9px;padding:7px;background:var(--bg);color:var(--ink);text-align:center"></div></section>' +
      '<section class="panel"><h3 class="panel-title">نشاط آخر 7 أيام</h3><div class="activity-grid">' + bars + '</div><div class="location-line"><span>مجموع الأسبوع</span><strong>' + formatNumber(total) + '</strong></div></section>';
  }

  function renderSettings() {
    var rows = prayerRows();
    var times = rows.length ? '<div class="prayer-grid">' + rows.map(function (r) { return '<div class="prayer-time"><small>' + r[0] + '</small><strong>' + formatClock(r[1]) + '</strong></div>'; }).join("") + '</div>' : '<div class="empty-note">لم يتم تحديد موقع الهاتف بعد.</div>';
    var exact = window.SakinahNative && window.SakinahNative.canScheduleExactPrayerAlarms && window.SakinahNative.canScheduleExactPrayerAlarms();
    var intervalChoices = [10,15,20,30,60].map(function (n) {
      return '<option value="' + n + '" ' + (Number(state.dhikrReminderMinutes) === n ? "selected" : "") + '>كل ' + formatNumber(n) + ' دقائق</option>';
    }).join("");
    var reminderTypeChoices = '<option value="tasbih" ' + (state.dhikrReminderType === "tasbih" ? "selected" : "") + '>التسبيح</option>' +
      '<option value="salawat" ' + (state.dhikrReminderType === "salawat" ? "selected" : "") + '>الصلاة على النبي ﷺ</option>' +
      '<option value="mixed" ' + (state.dhikrReminderType === "mixed" ? "selected" : "") + '>التبديل بينهما</option>';
    return '<div class="page-heading"><h2>الإعدادات</h2></div>' +
      '<section class="settings-panel"><h3>مواقيت الصلاة والأذان</h3>' + times +
      '<div class="location-line"><span>طريقة الحساب: أم القرى · حسب إحداثيات الهاتف</span><button class="outline-button" type="button" data-action="locate">تحديث الموقع</button></div>' +
      '<div class="setting-line"><div><strong>الأذان والتنبيه للصلوات الخمس</strong><small>إشعار عند دخول الوقت، مع زر لتخطي صوت الأذان</small></div><input id="adhan-enabled" type="checkbox" ' + (state.adhanEnabled ? "checked" : "") + '></div>' +
      '<div class="setting-line"><div><strong>صوت المؤذن</strong><small>مشاري العفاسي · مدمج داخل التطبيق ويعمل دون إنترنت</small></div></div>' +
      '<button class="outline-button full-button" type="button" data-action="enable-notifications">السماح بإشعارات الصلاة</button>' +
      '<button class="secondary-button full-button" style="margin-top:8px" type="button" data-action="test-adhan">تجربة الأذان</button>' +
      '<button class="quiet-button full-button" style="margin-top:8px" type="button" data-action="skip-adhan">تخطي / إيقاف الأذان الحالي</button>' +
      (!exact ? '<button class="outline-button full-button" style="margin-top:9px" type="button" data-action="exact-alarms">السماح بالتنبيهات الدقيقة</button>' : '') +
      '</section>' +
      '<section class="settings-panel"><h3>مواعيد أذكار الصباح والمساء</h3>' +
      timePicker("morning","تنبيه أذكار الصباح",state.morningTime) +
      '<div class="setting-line"><strong>تفعيل تنبيه الصباح</strong><input id="morning-enabled" type="checkbox" ' + (state.morningReminder ? "checked" : "") + '></div>' +
      timePicker("evening","تنبيه أذكار المساء",state.eveningTime) +
      '<div class="setting-line"><strong>تفعيل تنبيه المساء</strong><input id="evening-enabled" type="checkbox" ' + (state.eveningReminder ? "checked" : "") + '></div>' +
      '<button class="primary-button full-button" type="button" data-action="save-reminders">حفظ المواعيد</button></section>' +
      '<section class="settings-panel"><h3>تذكير التسبيح والصلاة على النبي ﷺ</h3>' +
      '<div class="setting-line"><div><strong>تفعيل التذكير الدوري</strong><small>يظهر لك تذكير متكرر حتى توقفه</small></div><input id="dhikr-reminder-enabled" type="checkbox" ' + (state.dhikrReminderEnabled ? "checked" : "") + '></div>' +
      '<div class="setting-line"><strong>مدة التذكير</strong><select id="dhikr-reminder-minutes">' + intervalChoices + '</select></div>' +
      '<div class="setting-line"><strong>نوع الذكر</strong><select id="dhikr-reminder-type">' + reminderTypeChoices + '</select></div>' +
      '<div class="setting-line"><div><strong>الاهتزاز</strong></div><input id="dhikr-reminder-vibration" type="checkbox" ' + (state.dhikrReminderVibration ? "checked" : "") + '></div>' +
      '<small class="audio-credit-note">التسجيل بصوت القارئ محمد جمعة لصالح OpenDua، بترخيص المشاع الإبداعي (CC BY 4.0). <a href="https://opendua.org/licence/audio" target="_blank" rel="noopener">تفاصيل الترخيص</a>. التسجيل مضمّن ويعمل دون إنترنت.</small></section>' +
      '<section class="settings-panel"><h3>النسخ الاحتياطي المحلي</h3><p class="note">احفظ تقدم الأذكار والعدادات والإعدادات في ملف على هاتفك، ثم استعده عند الحاجة.</p>' +
      '<button class="outline-button full-button" type="button" data-action="export-backup">حفظ نسخة احتياطية</button>' +
      '<button class="secondary-button full-button" style="margin-top:8px" type="button" data-action="import-backup">استعادة نسخة احتياطية</button></section>' +
      '<div class="note">يضبط التطبيق موعد التنبيه القادم ويجدّد الجدولة تلقائيًا. قد يؤثر توفير البطارية أو منع التنبيهات الدقيقة في وقت وصول الإشعار؛ اسمح لسكينة بالتنبيهات الدقيقة وشغّلها دون تقييد البطارية.</div>' + designerCredit();
  }

  function renderAudio() { return ""; }
  function renderFocus() { return ""; }

  function render() {
    applyTheme();
    var reader = view === "detail";
    document.body.classList.toggle("reader-mode",reader);
    var back = document.getElementById("header-back");
    var date = document.getElementById("date-strip");
    var nav = document.getElementById("bottom-nav");
    if (back) back.hidden = view === "home";
    if (date) date.hidden = reader;
    if (nav) nav.hidden = reader;
    var screen = document.getElementById("screen");
    if (view === "home") screen.innerHTML = renderHome();
    else if (view === "adhkar") screen.innerHTML = renderAdhkar();
    else if (view === "asma") screen.innerHTML = renderNames();
    else if (view === "detail") screen.innerHTML = renderDetail();
    else if (view === "tasbih") screen.innerHTML = renderTasbih();
    else if (view === "stats") screen.innerHTML = renderStats();
    else if (view === "duas") screen.innerHTML = renderDuas();
    else if (view === "settings") screen.innerHTML = renderSettings();
    else screen.innerHTML = renderHome();
    localizeVisibleDigits(screen);
    document.querySelectorAll("[data-nav]").forEach(function (b) { b.classList.toggle("active",b.getAttribute("data-nav") === view); });
    if (reader) requestAnimationFrame(fitReaderText);
  }

  function locate() {
    if (!window.SakinahNative || !window.SakinahNative.requestLocation) {
      toast("تحديد الموقع التلقائي متاح داخل تطبيق أندرويد.");
      return;
    }
    toast("جارٍ تحديد موقعك من الهاتف...");
    window.SakinahNative.requestLocation();
  }
  function askNotifications() {
    if (window.SakinahNative && window.SakinahNative.requestNotifications) window.SakinahNative.requestNotifications();
  }
  function syncPeriodReminders() {
    if (!window.SakinahNative) return;
    if (state.morningReminder) {
      var m = String(state.morningTime || "07:00").split(":");
      window.SakinahNative.scheduleDailyReminder("morning",Number(m[0]),Number(m[1]),"موعد أذكار الصباح","حان الآن موعد أذكار الصباح (" + formatStoredTime(state.morningTime) + "). اضغط لفتح الورد.",true,true);
    } else window.SakinahNative.cancelReminder("morning");
    if (state.eveningReminder) {
      var e = String(state.eveningTime || "17:00").split(":");
      window.SakinahNative.scheduleDailyReminder("evening",Number(e[0]),Number(e[1]),"موعد أذكار المساء","حان الآن موعد أذكار المساء (" + formatStoredTime(state.eveningTime) + "). اضغط لفتح الورد.",true,true);
    } else window.SakinahNative.cancelReminder("evening");
  }
  function syncDhikrIntervalReminder() {
    if (!window.SakinahNative) return;
    if (state.dhikrReminderEnabled && window.SakinahNative.scheduleDhikrIntervalReminder) {
      window.SakinahNative.scheduleDhikrIntervalReminder(Number(state.dhikrReminderMinutes) || 10,
        state.dhikrReminderType || "mixed", false, !!state.dhikrReminderVibration);
    } else if (window.SakinahNative.cancelDhikrIntervalReminder) {
      window.SakinahNative.cancelDhikrIntervalReminder();
    }
  }
  function syncPrayerReminders() {
    if (!window.SakinahNative || !window.SakinahNative.setPrayerAdhan) return;
    var loc = getCoordinates();
    if (!state.adhanEnabled || !loc) {
      window.SakinahNative.setPrayerAdhan(false,0,0);
      return;
    }
    window.SakinahNative.setPrayerAdhan(true,loc.lat,loc.lon);
  }
  function saveReminders() {
    var me = document.getElementById("morning-enabled"), ee = document.getElementById("evening-enabled");
    state.morningTime = readTimePicker("morning");
    state.eveningTime = readTimePicker("evening");
    if (me) state.morningReminder = me.checked;
    if (ee) state.eveningReminder = ee.checked;
    save();
    if (state.morningReminder || state.eveningReminder) askNotifications();
    syncPeriodReminders();
    render();
    toast("تم حفظ مواعيد التنبيه");
  }
  function saveDhikrIntervalReminder() {
    var enabled = document.getElementById("dhikr-reminder-enabled");
    var minutes = document.getElementById("dhikr-reminder-minutes");
    var type = document.getElementById("dhikr-reminder-type");
    var vibration = document.getElementById("dhikr-reminder-vibration");
    state.dhikrReminderEnabled = !!(enabled && enabled.checked);
    state.dhikrReminderMinutes = [10,15,20,30,60].indexOf(Number(minutes && minutes.value)) >= 0 ? Number(minutes.value) : 10;
    state.dhikrReminderType = ["tasbih","salawat","mixed"].indexOf(type && type.value) >= 0 ? type.value : "mixed";
    state.dhikrReminderSound = false;
    state.dhikrReminderVibration = !!(vibration && vibration.checked);
    save();
    if (state.dhikrReminderEnabled) askNotifications();
    syncDhikrIntervalReminder();
    render();
    toast(state.dhikrReminderEnabled ? "تم تفعيل التذكير الدوري" : "تم إيقاف التذكير الدوري");
  }
  function recordTasbih(delta) {
    var item = itemById(selectedTasbih);
    if (!item) return;
    var n = count(item);
    if (delta > 0 && n >= target(item)) { toast("اكتمل الهدف. عدّل العدد أو صفّره للبدء من جديد."); return; }
    state.counts[item.id] = Math.max(0,n+delta);
    if (delta > 0) {
      var key = dayKey();
      state.daily[key] = (Number(state.daily[key]) || 0) + 1;
    }
    save();
    render();
  }

  function handleClick(event) {
    var nav = event.target.closest("[data-nav]");
    if (nav) { view = nav.getAttribute("data-nav"); sectionId = null; addOpen = false; render(); return; }
    var section = event.target.closest("[data-section]");
    if (section) { sectionId = section.getAttribute("data-section"); view = "adhkar"; addOpen = false; render(); return; }
    var repeatPeriod = event.target.closest("[data-repeat-period]");
    if (repeatPeriod) { startPeriod(repeatPeriod.getAttribute("data-repeat-period"),true); return; }
    var period = event.target.closest("[data-period]");
    if (period) { startPeriod(period.getAttribute("data-period"),false); return; }
    var itemButton = event.target.closest("[data-item]");
    if (itemButton) {
      var item = itemById(itemButton.getAttribute("data-item"));
      if (!item) return;
      var items = sectionId ? sectionItems(sectionId) : (window.ADHKAR || []);
      openList(items,sectionId ? "أذكار القسم" : "كل الأذكار","adhkar",sectionId === "sleep" ? "sleep" : null);
      readIndex = Math.max(0,readIds.indexOf(item.id));
       persistReaderSession();
      render();
      return;
    }
    var button = event.target.closest("[data-action]");
    if (!button) return;
    var action = button.getAttribute("data-action");
    if (action === "toggle-theme") { state.theme = state.theme === "ivory" ? "navy" : "ivory"; save(); render(); return; }
    if (action === "open-settings") { view = "settings"; render(); return; }
    if (action === "back") {
      if (view === "detail") { view = returnView; sectionId = null; }
      else if (view === "adhkar" && sectionId) sectionId = null;
      else view = "home";
      addOpen = false; render(); return;
    }
    if (action === "all-sections") { sectionId = null; render(); return; }
    if (action === "toggle-add") { addOpen = !addOpen; render(); return; }
    if (action === "close-add") { addOpen = false; render(); return; }
    if (action === "locate") { locate(); return; }
    if (action === "enable-notifications") { askNotifications(); return; }
    if (action === "test-adhan") { if (window.SakinahNative && window.SakinahNative.playAdhanTest) window.SakinahNative.playAdhanTest(); return; }
     if (action === "skip-adhan") { if (window.SakinahNative && window.SakinahNative.skipAdhan) window.SakinahNative.skipAdhan(); else toast("إيقاف الأذان متاح داخل تطبيق أندرويد."); return; }
    if (action === "exact-alarms") { if (window.SakinahNative && window.SakinahNative.requestExactPrayerAlarmPermission) window.SakinahNative.requestExactPrayerAlarmPermission(); return; }
    if (action === "export-backup") {
      if (!window.SakinahNative || !window.SakinahNative.createBackup) {
        toast("ميزة النسخ الاحتياطي غير متاحة في هذا الإصدار من أندرويد.");
        return;
      }
      var backup = {format:"sakinah-backup",schema:1,createdAt:new Date().toISOString(),state:state};
      window.SakinahNative.createBackup(JSON.stringify(backup));
      return;
    }
    if (action === "import-backup") {
      if (!window.SakinahNative || !window.SakinahNative.openBackup) {
        toast("ميزة استعادة النسخة غير متاحة في هذا الإصدار من أندرويد.");
        return;
      }
      if (window.confirm("ستُستبدل البيانات الحالية بالبيانات الموجودة في ملف النسخة الاحتياطية. هل تريد المتابعة؟")) {
        window.SakinahNative.openBackup();
      }
      return;
    }
    if (action === "save-dhikr-reminder") { saveDhikrIntervalReminder(); return; }
    if (action === "read-dhikr") {
      var readingItem = itemById(button.getAttribute("data-dhikr-id"));
      if (!readingItem || !window.SakinahNative || !window.SakinahNative.speakDhikr) {
        toast("الصوت العربي غير جاهز. فعّل صوتًا عربيًا بلا إنترنت في الهاتف.");
        return;
      }
      window.SakinahNative.speakDhikr(readingItem.text);
      return;
    }
    if (action === "complete-read") { completeRead(); return; }
    if (action === "next-item") { nextItem(); return; }
    if (action === "tasbih-select") { selectedTasbih = button.getAttribute("data-id"); render(); return; }
    if (action === "tasbih-hit") { recordTasbih(1); return; }
    if (action === "tasbih-undo") { recordTasbih(-1); return; }
    if (action === "tasbih-reset") {
      if (window.confirm("تصفير عداد هذا الذكر؟")) { state.counts[selectedTasbih] = 0; save(); render(); }
      return;
    }
    if (action === "save-reminders") { saveReminders(); return; }
  }

  function handleChange(event) {
    var el = event.target;
    if (["dhikr-reminder-enabled","dhikr-reminder-minutes","dhikr-reminder-type","dhikr-reminder-vibration"].indexOf(el.id) >= 0) {
      saveDhikrIntervalReminder();
      return;
    }
    if (el.id === "adhan-enabled") {
      state.adhanEnabled = el.checked; save();
      if (el.checked) { askNotifications(); if (!getCoordinates()) locate(); }
      if (el.checked && window.SakinahNative && window.SakinahNative.canScheduleExactPrayerAlarms && !window.SakinahNative.canScheduleExactPrayerAlarms()) window.SakinahNative.requestExactPrayerAlarmPermission();
      syncPrayerReminders();
      toast(el.checked ? "تم تفعيل الأذان" : "تم إيقاف الأذان");
      return;
    }
    if (el.id === "daily-goal") { state.dailyGoal = Math.max(1,Math.min(10000,parseLocalizedNumber(el.value)||100)); save(); render(); return; }
    if (el.id === "tasbih-target") {
      state.targetOverrides[selectedTasbih] = Math.max(1,Math.min(10000,parseLocalizedNumber(el.value)||1));
      save(); render(); return;
    }
  }
  function handleSubmit(event) {
    if (event.target.id !== "custom-form") return;
    event.preventDefault();
    var form = event.target;
    var title = form.elements.title.value.trim();
    var text = form.elements.text.value.trim();
    var amount = Math.max(1,Math.min(10000,parseLocalizedNumber(form.elements.target.value)||1));
    var kind = form.elements.kind.value, period = form.elements.period.value;
    if (!title || !text) { toast("اكتب اسم الذكر ونصه كاملًا"); return; }
    var id = "custom-" + Date.now();
    state.customAdhkar.push({id:id,title:title,text:text,target:amount,section:kind === "tasbih" ? "remembrance" : "custom",kind:kind,custom:true,period:period,time:"ذكر مضاف",reference:"ذكر أضافه المستخدم"});
    save(); addOpen = false;
    if (kind === "tasbih") { view = "tasbih"; selectedTasbih = id; }
    else { view = "adhkar"; sectionId = "custom"; }
    render(); toast("تمت إضافة الذكر وحفظه على الجهاز");
  }

  window.onSpeechEngineReady = function () {
    if (view === "detail") render();
  };
  window.onSpeechUnavailable = function () {
    toast("لا يوجد صوت عربي غير متصل جاهز. فعّل بيانات صوت عربية من إعدادات تحويل النص إلى كلام.");
  };
  window.onNativeLocation = function (lat,lon) {
    state.location = {lat:Number(lat),lon:Number(lon)};
    save(); render();
    syncPrayerReminders();
    toast("تم تحديد موقعك تلقائيًا");
  };
  window.onNativeLocationError = function () { toast("تعذر تحديد الموقع. فعّل خدمة الموقع وإذن التطبيق ثم أعد المحاولة."); };
  window.onNativePermissionResult = function (granted) {
    if (!granted) toast("لم يتم السماح بالإشعارات. فعّلها من إعدادات الهاتف.");
    else {
      syncPeriodReminders();
      syncDhikrIntervalReminder();
      if ((state.adhanEnabled || state.dhikrReminderEnabled) && window.SakinahNative && window.SakinahNative.canScheduleExactPrayerAlarms &&
          !window.SakinahNative.canScheduleExactPrayerAlarms() && window.SakinahNative.requestExactPrayerAlarmPermission) {
        window.SakinahNative.requestExactPrayerAlarmPermission();
      }
    }
  };
  window.onReminderScheduled = function () {};
  window.onReminderError = function () { toast("تعذر ضبط التنبيه. تحقق من إعدادات الإشعارات."); };
  window.onBackupSaved = function () {
    toast("تم حفظ النسخة الاحتياطية على الهاتف");
  };
  window.onBackupError = function () {
    toast("تعذر قراءة ملف النسخة الاحتياطية أو حفظه");
  };
  window.onBackupLoaded = function (raw) {
    try {
      var parsed = JSON.parse(raw);
      var restored = parsed && parsed.format === "sakinah-backup" ? parsed.state :
        (parsed && parsed.state && typeof parsed.state === "object" ? parsed.state : parsed);
      if (!restored || typeof restored !== "object" || Array.isArray(restored) ||
          !restored.counts || typeof restored.counts !== "object" ||
          !restored.daily || typeof restored.daily !== "object") {
        throw new Error("invalid backup structure");
      }
      localStorage.setItem(KEY, JSON.stringify(restored));
      state = loadState();
      save();
      syncPeriodReminders();
      syncDhikrIntervalReminder();
      syncPrayerReminders();
      render();
      toast("تمت استعادة بيانات سكينة بنجاح");
    } catch (e) {
      toast("ملف النسخة الاحتياطية غير صالح أو تالف");
    }
  };

  document.addEventListener("click",handleClick);
  document.addEventListener("change",handleChange);
  document.addEventListener("submit",handleSubmit);
  updateDates();
  applyTheme();
  render();
  setInterval(updateDates,60000);
  if (window.SakinahNative && window.SakinahNative.requestLocation &&
      (state.adhanEnabled || !getCoordinates())) {
    setTimeout(function () { window.SakinahNative.requestLocation(); },700);
  }
  if (state.morningReminder || state.eveningReminder) syncPeriodReminders();
  if (state.adhanEnabled && getCoordinates()) syncPrayerReminders();
  window.handleBack = function () {
    if (view === "detail") view = returnView;
    else if (view === "adhkar" && sectionId) sectionId = null;
    else view = "home";
    render();
  };
})();
