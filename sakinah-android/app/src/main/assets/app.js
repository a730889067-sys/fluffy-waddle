(function () {
  "use strict";
  var KEY = "sakinah_state_v1";
  var DEFAULTS = {
    counts: {}, daily: {}, dailyGoal: 100, theme: "navy", hijriOffset: 0,
    location: null, morningReminder: false, eveningReminder: false,
    morningTime: "07:00", eveningTime: "17:00", prayerNotifications: false,
    customAdhkar: [], targetOverrides: {}
  };
  function loadState() {
    try {
      var old = JSON.parse(localStorage.getItem(KEY) || "{}");
      var s = Object.assign({}, DEFAULTS, old);
      s.counts = s.counts && typeof s.counts === "object" ? s.counts : {};
      s.daily = s.daily && typeof s.daily === "object" ? s.daily : {};
      s.customAdhkar = Array.isArray(s.customAdhkar) ? s.customAdhkar : [];
      s.targetOverrides = s.targetOverrides && typeof s.targetOverrides === "object" ? s.targetOverrides : {};
      if (old.tasbih && !s.counts.tasbih) s.counts.tasbih = Number(old.tasbih) || 0;
      s.dailyGoal = Math.max(1, Number(s.dailyGoal) || 100);
      return s;
    } catch (e) { return Object.assign({}, DEFAULTS); }
  }
  var state = loadState();
  var view = "home", sectionId = null, addOpen = false;
  var readIds = [], readIndex = 0, readPart = 0, readTitle = "الأذكار", returnView = "adhkar";
  var selectedTasbih = "tasbih", toastTimer = null;

  var MORNING_IDS = ["kursi","muawwidhat","bismillah","asma","istidaa","tawakkul","afiyah","istighfar","morning","tasbih","tahlil","morning_protection","great_dhikr"];
  var EVENING_IDS = ["kursi","muawwidhat","bismillah","asma","istidaa","tawakkul","afiyah","istighfar","morning","tasbih","tahlil","satan","great_dhikr"];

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
  function dayKey(date) {
    var d = date || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
  }
  function target(item) { return Math.max(1, Number(state.targetOverrides[item.id]) || Number(item.target) || 1); }
  function count(item) { return Math.max(0, Number(state.counts[item.id]) || 0); }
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
      var adjusted = new Date(now.getFullYear(),now.getMonth(),now.getDate() + (Number(state.hijriOffset) || 0));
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
    var eq = 229.18 * (0.000075 + 0.001868*Math.cos(gamma) - 0.032077*Math.sin(gamma) - 0.014615*Math.cos(2*gamma) - 0.040849*Math.sin(2*gamma));
    var dec = 0.006918 - 0.399912*Math.cos(gamma) + 0.070257*Math.sin(gamma) - 0.006758*Math.cos(2*gamma) + 0.000907*Math.sin(2*gamma) - 0.002697*Math.cos(3*gamma) + 0.00148*Math.sin(3*gamma);
    var lat = loc.lat * Math.PI / 180, lon = loc.lon, tz = -date.getTimezoneOffset() / 60;
    var noon = 12 + tz - lon / 15 - eq / 60;
    function hourAngle(altitude) {
      var alt = altitude * Math.PI / 180;
      var c = (Math.sin(alt) - Math.sin(lat)*Math.sin(dec)) / (Math.cos(lat)*Math.cos(dec));
      c = Math.max(-1,Math.min(1,c));
      return Math.acos(c) * 180 / Math.PI / 15;
    }
    var sunrise = noon - hourAngle(-0.833);
    var sunset = noon + hourAngle(-0.833);
    var fajr = noon - hourAngle(-18);
    var isha = noon + hourAngle(-17);
    var diff = Math.abs(lat - dec);
    var asrAltitude = -Math.atan(1 / (1 + Math.tan(diff))) * 180 / Math.PI;
    return {fajr:fajr,sunrise:sunrise,dhuhr:noon+0.03,asr:noon+hourAngle(asrAltitude),maghrib:sunset,isha:isha};
  }
  function formatClock(hours) {
    hours = ((hours % 24) + 24) % 24;
    var h = Math.floor(hours), m = Math.round((hours-h)*60);
    if (m >= 60) { h = (h+1)%24; m = 0; }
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
    }).join("") + '</div><div class="location-line"><span>مواقيت محسوبة حسب موقع الهاتف</span><button type="button" class="quiet-button" data-action="locate">تحديث الموقع</button></div><div class="note">الأوقات حسابية تقريبية؛ قد تختلف دقائق عن تقويم المسجد المحلي.</div>';
  }

  function renderHome() {
    return '<section class="welcome"><span class="eyebrow">سكينة • وردك اليومي</span><div class="verse">أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ</div><div class="verse-ref">سورة الرعد: 28</div><p class="welcome-note">اقرأ ذكرك بهدوء، وأكمل العدد قبل الانتقال إلى الذكر التالي.</p></section>' +
      '<div class="period-grid">' +
      '<button class="period-card" type="button" data-period="morning"><span class="period-mark">☀</span><strong>أذكار الصباح</strong><small>التنبيه: ' + esc(state.morningTime) + '</small></button>' +
      '<button class="period-card" type="button" data-period="evening"><span class="period-mark">☾</span><strong>أذكار المساء</strong><small>التنبيه: ' + esc(state.eveningTime) + '</small></button></div>' +
      '<section class="panel"><h2 class="panel-title">مواقيت الصلاة</h2>' + prayerGrid() + '</section>' +
      '<div class="button-row"><button class="secondary-button" type="button" data-nav="adhkar">مكتبة الأذكار</button><button class="secondary-button" type="button" data-nav="tasbih">التسبيح والصلاة على النبي ﷺ</button></div>';
  }

  function sectionItems(id) {
    if (id === "custom") return state.customAdhkar || [];
    return (window.ADHKAR || []).filter(function (x) { return x.section === id; });
  }
  function renderRow(item,index) {
    var n = count(item), t = target(item);
    return '<button class="dhikr-row" type="button" data-item="' + esc(item.id) + '"><span class="row-index">' + String(index+1).padStart(2,"0") + '</span><span class="row-copy"><strong>' + esc(item.title) + '</strong><small>' + esc(item.time || "ذكر") + ' · ' + n + ' / ' + t + '</small></span><span class="row-arrow">‹</span></button>';
  }
  function renderAddForm() {
    if (!addOpen) return "";
    return '<form id="custom-form" class="form-panel"><h3 class="panel-title">إضافة ذكر جديد</h3>' +
      '<label for="custom-title">اسم الذكر</label><input id="custom-title" name="title" maxlength="70" required placeholder="اكتب اسم الذكر">' +
      '<label for="custom-text">نص الذكر</label><textarea id="custom-text" name="text" maxlength="5000" required placeholder="اكتب نص الذكر كاملًا"></textarea>' +
      '<label for="custom-target">العدد المطلوب</label><input id="custom-target" name="target" type="number" min="1" max="10000" value="1" required>' +
      '<label for="custom-kind">مكان العرض</label><select id="custom-kind" name="kind"><option value="adhkar">قائمة أذكاري</option><option value="tasbih">التسبيح والمسبحة</option></select>' +
      '<label for="custom-period">التوقيت</label><select id="custom-period" name="period"><option value="both">الصباح والمساء</option><option value="morning">الصباح فقط</option><option value="evening">المساء فقط</option><option value="any">دون وقت محدد</option></select>' +
      '<div class="button-row"><button class="primary-button" type="submit">حفظ الذكر</button><button class="quiet-button" type="button" data-action="close-add">إلغاء</button></div></form>';
  }
  function renderAdhkar() {
    var title = sectionId ? (sectionId === "custom" ? "أذكاري المضافة" : ((window.SECTIONS.find(function (x) { return x.id === sectionId; }) || {}).title || "الأذكار")) : "مكتبة الأذكار";
    var html = '<div class="page-heading"><h2>' + esc(title) + '</h2><button class="outline-button" type="button" data-action="toggle-add">+ إضافة ذكر</button></div>' + renderAddForm();
    if (!sectionId) {
      html += '<div class="section-grid">';
      (window.SECTIONS || []).forEach(function (s) {
        html += '<button class="section-card" type="button" data-section="' + esc(s.id) + '"><span>' + esc(s.icon || "۞") + '</span><strong>' + esc(s.title) + '</strong><small>' + sectionItems(s.id).length + ' أذكار</small></button>';
      });
      html += '<button class="section-card" type="button" data-section="custom"><span>＋</span><strong>أذكاري المضافة</strong><small>' + state.customAdhkar.length + ' أذكار</small></button></div>';
      html += '<div class="section-heading"><h2>كل الأذكار</h2><small>مرتبة حسب الملف الأصلي</small></div><div class="list-stack">' + (window.ADHKAR || []).map(renderRow).join("") + '</div>';
    } else {
      var items = sectionItems(sectionId);
      html += '<div class="button-row" style="margin-bottom:10px"><button class="quiet-button" type="button" data-action="all-sections">كل الأقسام</button><span class="subtle">' + items.length + ' ذكرًا</span></div>';
      html += items.length ? '<div class="list-stack">' + items.map(renderRow).join("") + '</div>' : '<div class="empty-note">لا توجد أذكار مضافة هنا بعد. اضغط «إضافة ذكر».</div>';
    }
    return html;
  }

  function getTextPages(text) {
    var paragraphs = String(text || "").split(/\n+/);
    var pages = [], current = "";
    paragraphs.forEach(function (paragraph) {
      var words = paragraph.trim().split(/\s+/).filter(Boolean);
      words.forEach(function (word) {
        if (!current) current = word;
        else if ((current + " " + word).length > 225) { pages.push(current); current = word; }
        else current += " " + word;
      });
      if (current && paragraph !== paragraphs[paragraphs.length-1]) { pages.push(current); current = ""; }
    });
    if (current) pages.push(current);
    return pages.length ? pages : [""];
  }
  function currentItem() { return itemById(readIds[readIndex]); }
  function fitReaderText() {
    var el = document.getElementById("reader-text");
    var box = document.querySelector(".reader-text-wrap");
    if (!el || !box) return;
    var size = 23;
    el.style.fontSize = size + "px";
    while ((el.scrollHeight > box.clientHeight + 1 || el.scrollWidth > box.clientWidth + 1) && size > 13) {
      size -= 1;
      el.style.fontSize = size + "px";
    }
  }
  function renderDetail() {
    var item = currentItem();
    if (!item) return renderAdhkar();
    var pages = getTextPages(item.text);
    if (readPart >= pages.length) readPart = 0;
    var n = count(item), t = target(item);
    var done = n >= t;
    var pct = Math.min(100,Math.round(n/t*100));
    var footer = '<div class="reader-footer"><strong>دعاء لأهل غزة:</strong> اللهم احفظ أهل غزة، وارحم شهداءهم، واشف جرحاهم، وفك كربهم، وأطعم جائعهم، وآمِن خائفهم، واجبر قلوبهم.<br><strong>' + esc(window.APP_META.closingNote || "لا تنسونا من خالص دعائكم") + '</strong></div>';
    var action = readPart < pages.length - 1 ? "reader-page-next" : "complete-read";
    var label = readPart < pages.length - 1 ? "متابعة النص" : "سجّلت الذكر";
    return '<section class="reader-card"><div class="reader-top"><strong>' + esc(item.title) + '</strong><small>' + esc(item.time || "ذكر") + '</small></div>' +
      '<div class="reader-meta"><span>' + esc(readTitle) + '</span><span>' + n + ' / ' + t + '</span></div><div class="reader-progress"><span style="width:' + pct + '%"></span></div>' +
      '<div class="reader-text-wrap"><div id="reader-text" class="reader-text">' + esc(pages[readPart]) + '</div></div>' +
      (pages.length > 1 ? '<div class="reader-part">الجزء ' + (readPart+1) + ' من ' + pages.length + '</div>' : '') +
      footer +
      '<div class="reader-controls"><button class="primary-button" type="button" data-action="' + action + '">' + label + '</button><button class="secondary-button" type="button" data-action="next-item" ' + (done ? "" : "disabled") + '>الذكر التالي</button></div></section>';
  }
  function openList(items,title,backTo) {
    readIds = items.map(function (x) { return typeof x === "string" ? x : x.id; });
    readIds = readIds.filter(function (id) { return !!itemById(id); });
    readIndex = 0;
    readPart = 0;
    readTitle = title || "الأذكار";
    returnView = backTo || "adhkar";
    view = "detail";
    addOpen = false;
    render();
  }
  function startPeriod(period) {
    var ids = period === "morning" ? MORNING_IDS : EVENING_IDS;
    var custom = state.customAdhkar.filter(function (x) { return x.period === period || x.period === "both"; }).map(function (x) { return x.id; });
    var list = ids.concat(custom).filter(function (id,index,a) { return a.indexOf(id) === index && itemById(id); });
    if (!list.length) { toast("لا توجد أذكار لهذا الورد"); return; }
    openList(list,period === "morning" ? "ورد الصباح" : "ورد المساء","home");
  }
  function completeRead() {
    var item = currentItem();
    if (!item) return;
    var pages = getTextPages(item.text);
    if (readPart < pages.length - 1) { readPart++; render(); return; }
    var n = count(item), t = target(item);
    if (n < t) {
      state.counts[item.id] = n + 1;
      var key = dayKey();
      state.daily[key] = (Number(state.daily[key]) || 0) + 1;
      save();
      if (state.counts[item.id] >= t) toast("اكتمل العدد. اضغط «الذكر التالي».");
      else toast("تم تسجيل العدد. أكمل الذكر.");
    } else toast("اكتمل العدد بالفعل.");
    readPart = 0;
    render();
  }
  function nextItem() {
    var item = currentItem();
    if (!item || count(item) < target(item)) return;
    if (readIndex < readIds.length - 1) {
      readIndex++;
      readPart = 0;
      render();
    } else {
      view = returnView;
      sectionId = null;
      render();
      toast("اكتمل هذا الورد");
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
      '<div class="counter-name">' + esc(item.text) + '</div><div class="counter-number">' + n + '</div><div class="goal-track"><span style="width:' + pct + '%"></span></div>' +
      '<div class="counter-sub">الهدف ' + t + ' · المتبقي ' + Math.max(0,t-n) + '</div><button class="counter-tap" type="button" data-action="tasbih-hit">اضغط للتسبيح</button>' +
      '<div class="button-row" style="margin-top:10px"><button class="quiet-button" type="button" data-action="tasbih-undo">تراجع</button><button class="quiet-button" type="button" data-action="tasbih-reset">تصفير هذا الذكر</button></div>' +
      '<div class="setting-line" style="margin-top:8px"><strong>تعديل الهدف</strong><input id="tasbih-target" type="number" min="1" max="10000" value="' + t + '" style="width:90px;border:1px solid var(--line);border-radius:9px;padding:7px;background:var(--bg);color:var(--ink);text-align:center"></div></section>' + footer;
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
  function renderStats() {
    var days = lastSevenDays();
    var today = Number(state.daily[dayKey()]) || 0;
    var goal = Math.max(1,Number(state.dailyGoal) || 100);
    var total = days.reduce(function (sum,x) { return sum+x.value; },0);
    var peak = Math.max(1, ...days.map(function (x) { return x.value; }));
    var bars = days.map(function (x) {
      var height = Math.max(3,Math.round(x.value/peak*100));
      return '<div class="activity-day"><b>' + x.value + '</b><div class="bar-rail"><span class="bar" style="height:' + height + '%"></span></div><small>' + new Intl.DateTimeFormat("ar-YE",{weekday:"short"}).format(x.date) + '</small></div>';
    }).join("");
    var pct = Math.min(100,Math.round(today/goal*100));
    return '<div class="page-heading"><h2>الإحصاءات</h2><span class="subtle">الهدف والنشاط الأسبوعي فقط</span></div>' +
      '<section class="panel"><div class="subtle">هدفك اليومي</div><div class="goal-number">' + today + ' <span class="subtle">/ ' + goal + '</span></div><div class="goal-track"><span style="width:' + pct + '%"></span></div>' +
      '<div class="setting-line"><strong>تعديل الهدف اليومي</strong><input id="daily-goal" type="number" min="1" max="10000" value="' + goal + '" style="width:90px;border:1px solid var(--line);border-radius:9px;padding:7px;background:var(--bg);color:var(--ink);text-align:center"></div></section>' +
      '<section class="panel"><h3 class="panel-title">نشاط آخر 7 أيام</h3><div class="activity-grid">' + bars + '</div><div class="location-line"><span>مجموع الأسبوع</span><strong>' + total + '</strong></div></section>';
  }

  function renderSettings() {
    var rows = prayerRows();
    var times = rows.length ? '<div class="prayer-grid">' + rows.map(function (r) { return '<div class="prayer-time"><small>' + r[0] + '</small><strong>' + formatClock(r[1]) + '</strong></div>'; }).join("") + '</div>' : '<div class="empty-note">لم يتم تحديد موقع الهاتف بعد.</div>';
    var offset = Number(state.hijriOffset) || 0;
    return '<div class="page-heading"><h2>الإعدادات</h2><span class="subtle">الخيارات الأساسية</span></div>' +
      '<section class="settings-panel"><h3>التاريخ</h3><div class="subtle">التاريخ الميلادي والهجري يتحدثان من الهاتف تلقائيًا.</div><div class="setting-line"><strong>تصحيح التاريخ الهجري</strong><select id="hijri-offset"><option value="-1" ' + (offset === -1 ? "selected" : "") + '>ناقص يوم</option><option value="0" ' + (offset === 0 ? "selected" : "") + '>دون تعديل</option><option value="1" ' + (offset === 1 ? "selected" : "") + '>زائد يوم</option></select></div></section>' +
      '<section class="settings-panel"><h3>مواقيت الصلاة والموقع</h3>' + times + '<div class="location-line"><span>تحديد تلقائي عبر GPS والشبكة</span><button class="outline-button" type="button" data-action="locate">تحديث الموقع</button></div>' +
      '<div class="setting-line"><div><strong>تنبيهات الصلوات الخمس</strong><small>تصل في المواعيد المحسوبة لموقعك</small></div><input id="prayer-alerts" type="checkbox" ' + (state.prayerNotifications ? "checked" : "") + '></div></section>' +
      '<section class="settings-panel"><h3>مواعيد أذكار الصباح والمساء</h3>' +
      '<div class="time-setting"><div><strong>تنبيه أذكار الصباح</strong><small>موعد يومي</small></div><input id="morning-time" type="time" value="' + esc(state.morningTime) + '"></div>' +
      '<div class="setting-line"><strong>تفعيل تنبيه الصباح</strong><input id="morning-enabled" type="checkbox" ' + (state.morningReminder ? "checked" : "") + '></div>' +
      '<div class="time-setting"><div><strong>تنبيه أذكار المساء</strong><small>موعد يومي</small></div><input id="evening-time" type="time" value="' + esc(state.eveningTime) + '"></div>' +
      '<div class="setting-line"><strong>تفعيل تنبيه المساء</strong><input id="evening-enabled" type="checkbox" ' + (state.eveningReminder ? "checked" : "") + '></div>' +
      '<button class="primary-button full-button" type="button" data-action="save-reminders">حفظ المواعيد</button></section>';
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
    else if (view === "detail") screen.innerHTML = renderDetail();
    else if (view === "tasbih") screen.innerHTML = renderTasbih();
    else if (view === "stats") screen.innerHTML = renderStats();
    else if (view === "settings") screen.innerHTML = renderSettings();
    else screen.innerHTML = renderHome();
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
      window.SakinahNative.scheduleDailyReminder("morning",Number(m[0]),Number(m[1]),"سكينة • أذكار الصباح","حان وقت ورد الصباح. ابدأ بذكر الله واطمئن قلبك.",true,true);
    } else window.SakinahNative.cancelReminder("morning");
    if (state.eveningReminder) {
      var e = String(state.eveningTime || "17:00").split(":");
      window.SakinahNative.scheduleDailyReminder("evening",Number(e[0]),Number(e[1]),"سكينة • أذكار المساء","حان وقت ورد المساء. لا تنسَ أذكارك.",true,true);
    } else window.SakinahNative.cancelReminder("evening");
  }
  function syncPrayerReminders() {
    if (!window.SakinahNative) return;
    var ids = ["fajr","dhuhr","asr","maghrib","isha"];
    var loc = getCoordinates();
    if (!state.prayerNotifications || !loc) {
      ids.forEach(function (id) { window.SakinahNative.cancelReminder("prayer-" + id); });
      return;
    }
    var p = prayerHours(new Date(),loc);
    var prayers = [["fajr","الفجر",p.fajr],["dhuhr","الظهر",p.dhuhr],["asr","العصر",p.asr],["maghrib","المغرب",p.maghrib],["isha","العشاء",p.isha]];
    prayers.forEach(function (r) {
      var hm = formatClock(r[2]).split(":");
      window.SakinahNative.scheduleDailyReminder("prayer-" + r[0],Number(hm[0]),Number(hm[1]),"سكينة • حان وقت صلاة " + r[1],"دخل وقت صلاة " + r[1] + ". جعلها الله صلاة طمأنينة وقرب.",true,true);
    });
  }
  function saveReminders() {
    var mt = document.getElementById("morning-time"), et = document.getElementById("evening-time");
    var me = document.getElementById("morning-enabled"), ee = document.getElementById("evening-enabled");
    if (mt) state.morningTime = mt.value || "07:00";
    if (et) state.eveningTime = et.value || "17:00";
    if (me) state.morningReminder = me.checked;
    if (ee) state.eveningReminder = ee.checked;
    save();
    if (state.morningReminder || state.eveningReminder || state.prayerNotifications) askNotifications();
    syncPeriodReminders();
    syncPrayerReminders();
    render();
    toast("تم حفظ مواعيد التنبيه");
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
    var period = event.target.closest("[data-period]");
    if (period) { startPeriod(period.getAttribute("data-period")); return; }
    var itemButton = event.target.closest("[data-item]");
    if (itemButton) {
      var item = itemById(itemButton.getAttribute("data-item"));
      if (!item) return;
      var items = sectionId ? sectionItems(sectionId) : (window.ADHKAR || []);
      openList(items,sectionId ? "أذكار القسم" : "كل الأذكار","adhkar");
      readIndex = Math.max(0,readIds.indexOf(item.id));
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
    if (action === "reader-page-next") { readPart++; render(); return; }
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
    if (el.id === "hijri-offset") { state.hijriOffset = Number(el.value) || 0; save(); updateDates(); toast("تم تحديث التاريخ الهجري"); return; }
    if (el.id === "prayer-alerts") {
      state.prayerNotifications = el.checked; save();
      if (el.checked) { askNotifications(); if (!getCoordinates()) locate(); }
      else syncPrayerReminders();
      if (el.checked && getCoordinates()) syncPrayerReminders();
      toast(el.checked ? "تم تفعيل تنبيهات الصلاة" : "تم إيقاف تنبيهات الصلاة");
      return;
    }
    if (el.id === "daily-goal") { state.dailyGoal = Math.max(1,Math.min(10000,Number(el.value)||100)); save(); render(); return; }
    if (el.id === "tasbih-target") {
      state.targetOverrides[selectedTasbih] = Math.max(1,Math.min(10000,Number(el.value)||1));
      save(); render(); return;
    }
  }
  function handleSubmit(event) {
    if (event.target.id !== "custom-form") return;
    event.preventDefault();
    var form = event.target;
    var title = form.elements.title.value.trim();
    var text = form.elements.text.value.trim();
    var amount = Math.max(1,Math.min(10000,Number(form.elements.target.value)||1));
    var kind = form.elements.kind.value, period = form.elements.period.value;
    if (!title || !text) { toast("اكتب اسم الذكر ونصه كاملًا"); return; }
    var id = "custom-" + Date.now();
    state.customAdhkar.push({id:id,title:title,text:text,target:amount,section:kind === "tasbih" ? "remembrance" : "custom",kind:kind,custom:true,period:period,time:"ذكر مضاف",reference:"ذكر أضافه المستخدم"});
    save(); addOpen = false;
    if (kind === "tasbih") { view = "tasbih"; selectedTasbih = id; }
    else { view = "adhkar"; sectionId = "custom"; }
    render(); toast("تمت إضافة الذكر وحفظه على الجهاز");
  }

  window.onNativeLocation = function (lat,lon) {
    state.location = {lat:Number(lat),lon:Number(lon)};
    save(); render();
    if (state.prayerNotifications) syncPrayerReminders();
    toast("تم تحديد موقعك تلقائيًا");
  };
  window.onNativeLocationError = function () { toast("تعذر تحديد الموقع. فعّل خدمة الموقع وإذن التطبيق ثم أعد المحاولة."); };
  window.onNativePermissionResult = function (granted) {
    if (!granted) toast("لم يتم السماح بالإشعارات. فعّلها من إعدادات الهاتف.");
    else { syncPeriodReminders(); syncPrayerReminders(); }
  };
  window.onReminderScheduled = function () {};
  window.onReminderError = function () { toast("تعذر ضبط التنبيه. تحقق من إعدادات الإشعارات."); };

  document.addEventListener("click",handleClick);
  document.addEventListener("change",handleChange);
  document.addEventListener("submit",handleSubmit);
  updateDates();
  applyTheme();
  render();
  setInterval(updateDates,60000);
  if (!getCoordinates() && window.SakinahNative && window.SakinahNative.requestLocation) {
    setTimeout(function () { window.SakinahNative.requestLocation(); },700);
  }
  if (state.morningReminder || state.eveningReminder) syncPeriodReminders();
  if (state.prayerNotifications && getCoordinates()) syncPrayerReminders();
  window.handleBack = function () {
    if (view === "detail") view = returnView;
    else if (view === "adhkar" && sectionId) sectionId = null;
    else view = "home";
    render();
  };
})();
