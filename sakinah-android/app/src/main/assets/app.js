(function () {
  "use strict";
  var STORE_KEY = "sakinah_state_v1";
  var state = loadState();
  var view = "home";
  var currentAudioTrack = null;
  var audioWasPlaying = false;
  var selectedId = null;
  var selectedSection = null;
  var toastTimer = null;
  var audioIndex = 0;
  var audioRepeat = false;
  var readingQuiet = false;
  var immersive = false;
  var RECITERS = [
    {id:"ar.alafasy",name:"مشاري راشد العفاسي",kbps:128},
    {id:"ar.husary",name:"محمود خليل الحصري",kbps:128},
    {id:"ar.minshawi",name:"محمد صديق المنشاوي",kbps:128},
    {id:"ar.sudais",name:"عبدالرحمن السديس",kbps:192},
    {id:"ar.shuraim",name:"سعود الشريم",kbps:128},
    {id:"ar.abdulbasit",name:"عبد الباسط عبد الصمد",kbps:192},
    {id:"ar.ajamy",name:"أحمد بن علي العجمي",kbps:128},
    {id:"ar.hudhaify",name:"علي الحذيفي",kbps:128}
  ];

  function loadState() {
    try {
      var v = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      return {
        counts: v.counts || {}, favorites: v.favorites || [], daily: v.daily || {}, events: Array.isArray(v.events)?v.events:[],
        tasbih: v.tasbih || 0, tasbihTarget: v.tasbihTarget || 100, dailyGoal: v.dailyGoal || 100, weeklyGoal: v.weeklyGoal || 500,
        theme: v.theme || "navy", textScale: v.textScale || 1,
        wallpaper: v.wallpaper || "geometry", fontFamily: v.fontFamily || "naskh",
        lineSpacing: v.lineSpacing || 2.1, letterSpacing: v.letterSpacing || 0,
        oneHand: !!v.oneHand, reducedMotion: !!v.reducedMotion,
        vibrationEnabled: v.vibrationEnabled !== false, clickSoundEnabled: !!v.clickSoundEnabled,
        hijriOffset: Number(v.hijriOffset || 0), prayerMethod: v.prayerMethod || "mwl", asrFactor: Number(v.asrFactor || 1),
        morningReminder: v.morningReminder || false, eveningReminder: v.eveningReminder || false, remindersPaused: !!v.remindersPaused,
        morningTime: v.morningTime || "07:00", eveningTime: v.eveningTime || "17:00",
        reminderSound: v.reminderSound !== false, reminderVibration: v.reminderVibration !== false,
        prayerNotifications: !!v.prayerNotifications,
        quietEnabled: !!v.quietEnabled, quietStart: v.quietStart || "22:00", quietEnd: v.quietEnd || "07:00",
        welcomeSeen: !!v.welcomeSeen,
        sectionReminders: v.sectionReminders || {quran:true,protection:true,remembrance:true,rizq:true},
        focusMinutes: Number(v.focusMinutes || 25), focusEndAt: Number(v.focusEndAt || 0),
        focusRemainingMs: Number(v.focusRemainingMs || 0), focusRunning: !!v.focusRunning,
        lastRead: v.lastRead || null, recentReads: Array.isArray(v.recentReads)?v.recentReads:[], sectionOrder: Array.isArray(v.sectionOrder)?v.sectionOrder:["quran","protection","remembrance","rizq"], city: v.city || "لم يُحدد بعد", cityId: v.cityId || "", location: v.location || null, reciter: v.reciter || "ar.alafasy", audioVolume: Number(v.audioVolume == null ? 1 : v.audioVolume)
      };
    } catch (e) { return {counts:{},favorites:[],daily:{},tasbih:0,tasbihTarget:100,dailyGoal:100,weeklyGoal:500,theme:"navy",textScale:1,wallpaper:"geometry",fontFamily:"naskh",lineSpacing:2.1,letterSpacing:0,oneHand:false,reducedMotion:false,vibrationEnabled:true,clickSoundEnabled:false,hijriOffset:0,prayerMethod:"mwl",asrFactor:1,morningReminder:false,eveningReminder:false,morningTime:"07:00",eveningTime:"17:00",reminderSound:true,reminderVibration:true,prayerNotifications:false,remindersPaused:false,quietEnabled:false,quietStart:"22:00",quietEnd:"07:00",welcomeSeen:false,sectionReminders:{quran:true,protection:true,remembrance:true,rizq:true},focusMinutes:25,focusEndAt:0,focusRemainingMs:0,focusRunning:false,lastRead:null,recentReads:[],sectionOrder:["quran","protection","remembrance","rizq"],city:"لم يُحدد بعد",cityId:"",location:null,reciter:"ar.alafasy",audioVolume:1}; }
  }
  function saveState() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  function todayKey() { var d = new Date(); return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate(); }
  function addDaily(n, itemId) {
    var k=todayKey();
    state.daily[k]=(state.daily[k]||0)+n;
    state.events=state.events||[];
    state.events.push({day:k,item:itemId||"other",at:new Date().toISOString(),count:n});
    if(state.events.length>10000)state.events=state.events.slice(-10000);
    saveState();
  }
  function itemById(id) { return window.ADHKAR.find(function (x) { return x.id===id; }); }
  var CITIES = {
    sanaa:{name:"صنعاء",lat:15.3694,lon:44.1910},
    aden:{name:"عدن",lat:12.7855,lon:45.0187},
    taiz:{name:"تعز",lat:13.5795,lon:44.0209},
    ibb:{name:"إب",lat:13.9667,lon:44.1833},
    hodeidah:{name:"الحديدة",lat:14.7979,lon:42.9545},
    dhamar:{name:"ذمار",lat:14.5427,lon:44.4051},
    marib:{name:"مأرب",lat:15.4625,lon:45.3258},
    mukalla:{name:"المكلا",lat:14.5425,lon:49.1242},
    bayda:{name:"البيضاء",lat:13.9833,lon:45.5667},
    hajjah:{name:"حجة",lat:15.6943,lon:43.6058},
    saadah:{name:"صعدة",lat:16.9402,lon:43.7639},
    lahej:{name:"لحج",lat:13.0567,lon:44.8819},
    shabwah:{name:"عتق – شبوة",lat:14.5377,lon:46.8319},
    aljawf:{name:"الجوف",lat:16.0000,lon:45.0000},
    amran:{name:"عمران",lat:15.6594,lon:43.9439},
    dhalea:{name:"الضالع",lat:13.6957,lon:44.7314}
  };
  function getCoordinates(){
    if(state.location && isFinite(state.location.lat) && isFinite(state.location.lon)) return {lat:state.location.lat,lon:state.location.lon,name:state.city||"موقع الهاتف"};
    if(state.cityId && CITIES[state.cityId]) return {lat:CITIES[state.cityId].lat,lon:CITIES[state.cityId].lon,name:CITIES[state.cityId].name};
    return null;
  }
  function prayerHours(date,loc){
    var day=new Date(date.getFullYear(),date.getMonth(),date.getDate());
    var start=new Date(day.getFullYear(),0,0);
    var doy=Math.floor((day-start)/86400000);
    var gamma=2*Math.PI/365*(doy-1);
    var eq=229.18*(0.000075+0.001868*Math.cos(gamma)-0.032077*Math.sin(gamma)-0.014615*Math.cos(2*gamma)-0.040849*Math.sin(2*gamma));
    var dec=0.006918-0.399912*Math.cos(gamma)+0.070257*Math.sin(gamma)-0.006758*Math.cos(2*gamma)+0.000907*Math.sin(2*gamma)-0.002697*Math.cos(3*gamma)+0.00148*Math.sin(3*gamma);
    var lat=loc.lat*Math.PI/180, lon=loc.lon, tz=-date.getTimezoneOffset()/60;
    var noon=12+tz-lon/15-eq/60;
    function angleHour(altDeg){
      var alt=altDeg*Math.PI/180;
      var c=(Math.sin(alt)-Math.sin(lat)*Math.sin(dec))/(Math.cos(lat)*Math.cos(dec));
      c=Math.max(-1,Math.min(1,c));
      return Math.acos(c)*180/Math.PI/15;
    }
    var sunrise=noon-angleHour(-0.833);
    var sunset=noon+angleHour(-0.833);
    var prayerParams={mwl:{fajr:18,isha:17,ishaMinutes:0},egypt:{fajr:19.5,isha:17.5,ishaMinutes:0},karachi:{fajr:18,isha:18,ishaMinutes:0},ummalqura:{fajr:18.5,isha:0,ishaMinutes:90}};
    var params=prayerParams[state.prayerMethod]||prayerParams.mwl;
    var fajr=noon-angleHour(-params.fajr);
    var isha=params.ishaMinutes ? sunset+params.ishaMinutes/60 : noon+angleHour(-params.isha);
    var diff=Math.abs(lat-dec);
    var asrFactor=state.asrFactor===2?2:1;
    var asrAltitude=-Math.atan(1/(asrFactor+Math.tan(diff)))*180/Math.PI;
    var asr=noon+angleHour(asrAltitude);
    return {fajr:fajr,sunrise:sunrise,dhuhr:noon+0.03,asr:asr,maghrib:sunset,isha:isha};
  }
  function formatClock(hours){
    hours=((hours%24)+24)%24;
    var h=Math.floor(hours),m=Math.round((hours-h)*60);
    if(m===60){h=(h+1)%24;m=0;}
    return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0");
  }
  function prayerCard(){
    var loc=getCoordinates();
    if(!loc) return '<section class="simple-panel prayer-empty"><h3>مواقيت الصلاة</h3><p>حدد موقعك عبر GPS أو اختر مدينتك من الإعدادات لعرض مواقيت الصلاة الحسابية.</p><button class="secondary-btn" data-nav="settings" style="margin-top:11px">تحديد المدينة</button></section>';
    var p=prayerHours(new Date(),loc);
    var rows=[["الفجر",p.fajr],["الشروق",p.sunrise],["الظهر",p.dhuhr],["العصر",p.asr],["المغرب",p.maghrib],["العشاء",p.isha]];
    return '<section class="simple-panel prayer-panel"><div class="prayer-head"><h3>مواقيت الصلاة</h3><span>'+esc(loc.name)+'</span></div><div class="prayer-grid">'+rows.map(function(r){return '<div class="prayer-time"><small>'+r[0]+'</small><strong>'+formatClock(r[1])+'</strong></div>';}).join("")+'</div><p class="prayer-foot">حساب فلكي تقريبي محلي. راجع تقويم المسجد المحلي واضبط المدينة وطريقة الحساب عند الحاجة.</p></section>';
  }
  function nearestCity(lat,lon){
    var best="",distance=999999;
    Object.keys(CITIES).forEach(function(k){var c=CITIES[k];var d=Math.pow(c.lat-lat,2)+Math.pow(c.lon-lon,2);if(d<distance){distance=d;best=k;}});
    return best;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
  function toast(message) {
    var el=document.getElementById("toast"); el.textContent=message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer=setTimeout(function(){el.classList.remove("show");},2200);
  }
  function applyTheme() {
    document.body.classList.remove("theme-light","theme-sage","theme-sand","wallpaper-geometry","wallpaper-kaaba","wallpaper-mosque","wallpaper-nature","reader-sans","one-handed","reduce-motion","welcome-mode");
    var effectiveTheme=state.theme;
    if(effectiveTheme==="auto")effectiveTheme=window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"light":"navy";
    if(effectiveTheme==="light") document.body.classList.add("theme-light");
    if(effectiveTheme==="sage") document.body.classList.add("theme-sage");
    if(effectiveTheme==="sand") document.body.classList.add("theme-sand");
    document.body.classList.add("wallpaper-"+(state.wallpaper||"geometry"));
    if(state.fontFamily==="sans") document.body.classList.add("reader-sans");
    if(state.oneHand) document.body.classList.add("one-handed");
    if(state.reducedMotion) document.body.classList.add("reduce-motion");
    document.documentElement.style.setProperty("--text-scale",state.textScale);
    document.documentElement.style.setProperty("--reader-line",state.lineSpacing);
    document.documentElement.style.setProperty("--reader-letter",state.letterSpacing+"px");
  }
  function updateDates() {
    var now=new Date();
    document.getElementById("gregorian-date").textContent=new Intl.DateTimeFormat("ar-YE",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(now);
    var hijri="—";
    var hijriDate=new Date(now.getFullYear(),now.getMonth(),now.getDate()+state.hijriOffset);
    try {
      hijri=new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura",{day:"numeric",month:"long",year:"numeric"}).format(hijriDate);
    } catch(e) {
      try { hijri=new Intl.DateTimeFormat("ar-SA-u-ca-islamic",{day:"numeric",month:"long",year:"numeric"}).format(hijriDate); } catch(e2) { hijri="غير متاح في هذا الجهاز"; }
    }
    document.getElementById("hijri-date").textContent=hijri+" هـ";
  }
  function navActive(name) {
    document.querySelectorAll("[data-nav]").forEach(function(b){b.classList.toggle("active",b.getAttribute("data-nav")===name);});
  }
  function setView(next) {
    if(next!=="tasbih"&&immersive){immersive=false;if(window.SakinahNative)window.SakinahNative.setImmersive(false);}
    view=next;selectedId=null;selectedSection=null;render();
  }
  function orderedSections(){
    var map={};window.SECTIONS.forEach(function(x){map[x.id]=x;});
    var order=state.sectionOrder||["quran","protection","remembrance","rizq"];
    var out=order.map(function(id){return map[id];}).filter(Boolean);
    window.SECTIONS.forEach(function(x){if(out.indexOf(x)<0)out.push(x);});
    return out;
  }
  function moveSection(id,delta){
    var order=orderedSections().map(function(x){return x.id;});
    var i=order.indexOf(id),j=i+delta;
    if(i<0||j<0||j>=order.length)return;
    var t=order[i];order[i]=order[j];order[j]=t;
    state.sectionOrder=order;saveState();render();toast("تم تحديث ترتيب الأقسام");
  }
  function sectionCard(s) {
    return '<button class="section-card" data-section="'+s.id+'"><span class="symbol">'+s.icon+'</span><strong>'+esc(s.title)+'</strong><small>'+esc(s.subtitle)+'</small></button>';
  }
  function rowCard(x,i) {
    var count=state.counts[x.id]||0, target=Math.max(1,Number(x.target)||1), done=count>=target;
    return '<button class="adhkar-row '+(done?"is-complete":"")+'" data-open="'+x.id+'"><span class="adhkar-index">'+(done?"✓":String(i+1).padStart(2,"0"))+'</span><span class="adhkar-info"><strong>'+esc(x.title)+'</strong><small>'+esc(x.time)+' · '+count+' قراءة محفوظة</small></span><span class="arrow">‹</span></button>';
  }
  function renderHome() {
    var today=state.daily[todayKey()]||0;
    var html='<section class="hero"><span class="eyebrow">مساحتك اليومية للذكر</span><h1>'+esc(window.APP_META.openingVerse)+'</h1><p>'+esc(window.APP_META.openingReference)+' · لحظات هادئة مع الأذكار والتحصين، واحفظ وردك وعددك لتعود إليه في أي وقت.</p><button class="primary-btn" data-nav="adhkar">ابدأ الأذكار ←</button></section>';
    html+='<div class="section-heading"><h2>أقسام الأذكار</h2><span>المحتوى من ملفك الأصلي</span></div><div class="grid-cards">'+orderedSections().map(sectionCard).join("")+'</div>';
    html+=prayerCard();
    html+='<div class="section-heading"><h2>إنجاز اليوم</h2><span>محفوظ على جهازك</span></div><div class="stat-grid"><div class="stat-card"><strong>'+today+'</strong><span>مرات الذكر اليوم</span></div><div class="stat-card"><strong>'+state.favorites.length+'</strong><span>الأذكار المفضلة</span></div></div>';
    html+='<div class="section-heading"><h2>جلسة تركيز</h2><span>15–60 دقيقة</span></div><button class="adhkar-row" data-action="open-focus"><span class="adhkar-index">◷</span><span class="adhkar-info"><strong>ابدأ جلسة هادئة</strong><small>مؤقّت مع إشعار عند الانتهاء</small></span><span class="arrow">‹</span></button>';
    if(state.lastRead){var last=itemById(state.lastRead);if(last) html+='<div class="section-heading"><h2>متابعة قراءتك</h2><button class="quiet-btn" data-action="show-recent">كل الأذكار الأخيرة</button></div><button class="adhkar-row" data-open="'+last.id+'"><span class="adhkar-index">↻</span><span class="adhkar-info"><strong>'+esc(last.title)+'</strong><small>العودة إلى آخر ذكر فتحته</small></span><span class="arrow">‹</span></button>';}
    return html;
  }
  function renderAdhkar() {
    var section=selectedSection?window.SECTIONS.find(function(s){return s.id===selectedSection;}):null;
    var arr=selectedSection?window.ADHKAR.filter(function(x){return x.section===selectedSection;}):window.ADHKAR;
    var html="";
    if(section) html+='<div class="back-row"><button data-action="back">← رجوع</button><h2>'+esc(section.title)+'</h2></div>';
    else html+='<div class="section-heading"><h2>مكتبة الأذكار</h2><span>'+window.ADHKAR.length+' ذكرًا ودعاءً</span></div><div class="grid-cards">'+window.SECTIONS.map(sectionCard).join("")+'</div>';
    html+='<div class="section-heading"><h2>'+(section?"أذكار هذا القسم":"كل الأذكار")+'</h2><span>مرتبة حسب الملف</span></div>';
    html+='<input id="adhkar-search" class="search-input" type="search" placeholder="ابحث باسم الذكر أو بكلمة من نصه">';
    html+='<div id="adhkar-results" class="list-stack">'+arr.map(rowCard).join("")+'</div>';
    return html;
  }
  function countFor(id){return state.counts[id]||0;}
  function progressFor(x){var t=Math.max(1,Number(x.target)||1);return Math.min(100,Math.round(countFor(x.id)/t*100));}
  function renderDetail() {
    var x=itemById(selectedId); if(!x){view="adhkar";return renderAdhkar();}
    var count=countFor(x.id), target=Math.max(1,Number(x.target)||1), progress=progressFor(x);
    var fav=state.favorites.indexOf(x.id)>=0;
    var html='<div class="back-row"><button data-action="back">← رجوع</button><h2>قراءة الذكر</h2><button class="quiet-btn" data-action="reading-mode">'+(readingQuiet?"إنهاء القراءة الهادئة":"قراءة هادئة")+'</button></div>';
    html+='<section class="detail-card"><div class="detail-top"><h1>'+esc(x.title)+'</h1><span class="pill">'+esc(x.time)+'</span></div>';
    html+='<div class="dhikr-text">'+esc(x.text)+'</div>';
    if(x.reference) html+='<div class="reference">'+esc(x.reference)+'</div>';
    if(x.explanation) html+='<div class="note"><strong>الإيضاح المعرفي:</strong> '+esc(x.explanation)+'</div>';
    if(x.virtue) html+='<div class="note"><strong>الفضل والتحصين كما ورد في الملف:</strong> '+esc(x.virtue)+'</div>';
    if(x.note) html+='<div class="note"><strong>تنبيه التوثيق:</strong> '+esc(x.note)+'</div>';
    html+='<div class="counter-box"><div class="counter-number">'+count+'</div><div class="progress-track"><div class="progress-fill" style="width:'+progress+'%"></div></div><div class="counter-meta">الهدف: '+target+' · المتبقي: '+Math.max(0,target-count)+' · '+progress+'%</div>';
    html+='<button class="tap-count" data-action="increment" data-id="'+x.id+'">اضغط للتسبيح</button>';
    html+='<div class="actions-row"><button class="secondary-btn" data-action="undo" data-id="'+x.id+'">تراجع</button><button class="quiet-btn" data-action="reset" data-id="'+x.id+'">إعادة العد</button></div></div>';
    html+='<div class="actions-row"><button class="quiet-btn" data-action="favorite" data-id="'+x.id+'">'+(fav?"★ إزالة من المفضلة":"☆ أضف للمفضلة")+'</button><button class="quiet-btn" data-action="copy" data-id="'+x.id+'">نسخ النص</button><button class="quiet-btn" data-action="share" data-id="'+x.id+'">مشاركة</button><button class="quiet-btn" data-action="share-image" data-id="'+x.id+'">مشاركة صورة</button><button class="quiet-btn" data-action="audio">الصوت</button></div>';
    html+='<div class="actions-row"><button class="quiet-btn" data-action="previous">الذكر السابق</button><button class="quiet-btn" data-action="next">الذكر التالي</button></div></section>';
    return html;
  }
  function renderTasbih() {
    var n=state.tasbih,t=Math.max(1,state.tasbihTarget),pct=Math.min(100,Math.round(n/t*100));
    return '<div class="section-heading"><h2>المسبحة الإلكترونية</h2><span>يُحفظ العد تلقائيًا</span></div><section class="detail-card"><div class="detail-top"><h1>سُبْحَانَ اللَّهِ وَبِحَمْدِهِ</h1><span class="pill">مسبحتك</span></div><div class="counter-box"><div class="counter-number">'+n+'</div><div class="progress-track"><div class="progress-fill" style="width:'+pct+'%"></div></div><div class="counter-meta">الهدف '+t+' · المتبقي '+Math.max(0,t-n)+'</div><button class="tap-count" data-action="tasbih-increment">اضغط للتسبيح</button><div class="actions-row"><button class="secondary-btn" data-action="tasbih-undo">تراجع</button><button class="quiet-btn" data-action="tasbih-reset">تصفير</button><button class="quiet-btn" data-action="tasbih-fullscreen">'+(immersive?"إنهاء ملء الشاشة":"ملء الشاشة")+'</button></div><div class="setting-row"><strong>الهدف</strong><select id="tasbih-target"><option value="33" '+(t===33?"selected":"")+'>33</option><option value="100" '+(t===100?"selected":"")+'>100</option><option value="300" '+(t===300?"selected":"")+'>300</option><option value="1000" '+(t===1000?"selected":"")+'>1000</option></select></div></div></section>';
  }
  function getDateKey(date){return date.getFullYear()+"-"+(date.getMonth()+1)+"-"+date.getDate();}
  function lastNDays(n){
    var out=[],now=new Date();
    for(var i=n-1;i>=0;i--){var d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i);out.push({key:getDateKey(d),date:d,value:state.daily[getDateKey(d)]||0});}
    return out;
  }
  function currentStreak(){
    var days=lastNDays(370),count=0;
    for(var i=days.length-1;i>=0;i--){
      if(days[i].value>0)count++;
      else if(i===days.length-1 && count===0)continue;
      else break;
    }
    return count;
  }
  function formatBytes(n){
    if(!n)return "0 بايت";
    if(n<1024)return n+" بايت";
    if(n<1048576)return (n/1024).toFixed(1)+" كيلوبايت";
    return (n/1048576).toFixed(2)+" ميجابايت";
  }
  function monthlyCalendar(){
    var now=new Date(),year=now.getFullYear(),month=now.getMonth();
    var first=new Date(year,month,1),days=new Date(year,month+1,0).getDate();
    var offset=first.getDay(),html='<div class="month-grid">';
    ["ح","ن","ث","ر","خ","ج","س"].forEach(function(x){html+='<div class="month-weekday">'+x+'</div>';});
    for(var i=0;i<offset;i++)html+='<div class="month-empty"></div>';
    for(var day=1;day<=days;day++){
      var key=year+"-"+(month+1)+"-"+day,n=state.daily[key]||0;
      html+='<div class="month-day '+(n>0?"has-activity":"")+'"><b>'+day+'</b><small>'+(n||"")+'</small></div>';
    }
    return html+'</div>';
  }
  function renderStats() {
    var total=Object.keys(state.counts).reduce(function(sum,k){return sum+(state.counts[k]||0);},0)+(state.tasbih||0);
    var today=state.daily[todayKey()]||0;
    var days=Object.keys(state.daily).filter(function(k){return state.daily[k]>0;}).length;
    var seven=lastNDays(7),week=seven.reduce(function(sum,x){return sum+x.value;},0);
    var month=new Date(),monthTotal=Object.keys(state.daily).reduce(function(sum,k){var p=k.split("-");return sum+(Number(p[0])===month.getFullYear()&&Number(p[1])===month.getMonth()+1?(state.daily[k]||0):0);},0);
    var yearTotal=Object.keys(state.daily).reduce(function(sum,k){var p=k.split("-");return sum+(Number(p[0])===month.getFullYear()?(state.daily[k]||0):0);},0);
    var best=Object.keys(state.daily).reduce(function(m,k){return Math.max(m,state.daily[k]||0);},0);
    var activeDays=Object.keys(state.daily).filter(function(k){return state.daily[k]>0;}).map(function(k){var p=k.split("-");return Math.floor(Date.UTC(Number(p[0]),Number(p[1])-1,Number(p[2]))/86400000);}).sort(function(a,b){return a-b;});
    var bestStreak=0,streakRun=0,prevDay=null;
    activeDays.forEach(function(day){streakRun=prevDay!==null&&day-prevDay===1?streakRun+1:1;bestStreak=Math.max(bestStreak,streakRun);prevDay=day;});
    var average=days?Math.round(total/days):0;
    var prevDate=new Date(month.getFullYear(),month.getMonth()-1,1),prevMonthTotal=Object.keys(state.daily).reduce(function(sum,k){var p=k.split("-");return sum+(Number(p[0])===prevDate.getFullYear()&&Number(p[1])===prevDate.getMonth()+1?(state.daily[k]||0):0);},0);
    var monthDelta=monthTotal-prevMonthTotal;
    var monthCompare=(monthDelta>0?"+":"")+monthDelta;
    var streak=currentStreak(),dailyPct=Math.min(100,Math.round(today/Math.max(1,state.dailyGoal)*100)),weekPct=Math.min(100,Math.round(week/Math.max(1,state.weeklyGoal)*100));
    var maxBar=Math.max(1,Math.max.apply(null,seven.map(function(x){return x.value;})));
    var bars=seven.map(function(x){return '<div class="bar-day"><div class="bar-track"><div class="bar-fill" style="height:'+Math.max(2,Math.round(x.value/maxBar*100))+'%"></div></div><small>'+new Intl.DateTimeFormat("ar-YE",{weekday:"short"}).format(x.date)+'</small><b>'+x.value+'</b></div>';}).join("");
    var recent=(state.events||[]).slice(-8).reverse().map(function(ev){
      var item=ev.item==="tasbih"?{title:"المسبحة"}:itemById(ev.item);
      var time="";try{time=new Intl.DateTimeFormat("ar-YE",{hour:"2-digit",minute:"2-digit"}).format(new Date(ev.at));}catch(e){}
      return '<div class="setting-row"><div><strong>'+esc(item?item.title:"ذكر")+'</strong><small>'+esc(ev.day)+' · '+time+'</small></div><b class="event-count">+'+(ev.count||1)+'</b></div>';
    }).join("");
    return '<div class="section-heading"><h2>إحصاءاتي</h2><span>إحصاءات من جلساتك المسجلة</span></div>'+
      '<div class="stat-grid"><div class="stat-card"><strong>'+total+'</strong><span>إجمالي عدادات الأذكار</span></div><div class="stat-card"><strong>'+today+'</strong><span>إنجاز اليوم</span></div><div class="stat-card"><strong>'+streak+'</strong><span>أيام متتالية حاليًا</span></div><div class="stat-card"><strong>'+bestStreak+'</strong><span>أفضل سلسلة</span></div></div>'+
      '<section class="simple-panel" style="margin-top:12px"><h3>هدف اليوم</h3><div class="goal-line"><strong>'+today+' / '+state.dailyGoal+'</strong><span>'+dailyPct+'%</span></div><div class="progress-track"><div class="progress-fill" style="width:'+dailyPct+'%"></div></div><div class="setting-row"><strong>تعديل الهدف اليومي</strong><input id="daily-goal" type="number" min="1" max="10000" value="'+state.dailyGoal+'"></div>'+
      '<h3 style="margin-top:15px">هدف الأسبوع</h3><div class="goal-line"><strong>'+week+' / '+state.weeklyGoal+'</strong><span>'+weekPct+'%</span></div><div class="progress-track"><div class="progress-fill" style="width:'+weekPct+'%"></div></div><div class="setting-row"><strong>تعديل الهدف الأسبوعي</strong><input id="weekly-goal" type="number" min="1" max="50000" value="'+state.weeklyGoal+'"></div></section>'+
      '<section class="simple-panel"><h3>نشاط آخر 7 أيام</h3><div class="week-bars">'+bars+'</div></section>'+
      '<section class="simple-panel"><h3>تقويم '+new Intl.DateTimeFormat("ar-YE",{month:"long",year:"numeric"}).format(month)+'</h3>'+monthlyCalendar()+'</section>'+
      '<div class="stat-grid"><div class="stat-card"><strong>'+monthTotal+'</strong><span>إجمالي هذا الشهر</span></div><div class="stat-card"><strong>'+yearTotal+'</strong><span>إجمالي هذه السنة</span></div><div class="stat-card"><strong>'+average+'</strong><span>متوسط الذكر في اليوم</span></div><div class="stat-card"><strong>'+monthCompare+'</strong><span>فرق الشهر عن السابق ('+prevMonthTotal+')</span></div></div>'+
      '<section class="simple-panel" style="margin-top:12px"><h3>سجل الجلسات الأخيرة</h3>'+(recent||'<p>سيظهر سجل قراءاتك هنا.</p>')+'</section>'+
      '<div class="simple-panel"><h3>المفضلة</h3><p>'+state.favorites.length+' أذكار محفوظة في قائمة المفضلة.</p><button class="secondary-btn" style="margin-top:12px" data-action="show-favorites">فتح المفضلة</button><button class="quiet-btn" style="width:100%;margin-top:8px" data-action="export-report">تصدير سجل CSV</button></div>';
  }
  function renderRecent(){
    var ids=(state.recentReads||[]).filter(function(id,i,a){return a.indexOf(id)===i;});
    var arr=ids.map(itemById).filter(Boolean);
    return '<div class="back-row"><button data-action="back">← رجوع</button><h2>الأذكار الأخيرة</h2></div>'+
      (arr.length?'<div class="list-stack">'+arr.map(rowCard).join("")+'</div>':'<div class="empty-state">ستظهر هنا الأذكار التي تفتحها.</div>');
  }
  function renderFavorites() {
    var a=window.ADHKAR.filter(function(x){return state.favorites.indexOf(x.id)>=0;});
    return '<div class="back-row"><button data-action="back">← رجوع</button><h2>الأذكار المفضلة</h2></div>'+(a.length?'<div class="list-stack">'+a.map(rowCard).join("")+'</div>':'<div class="empty-state">لم تضف أي ذكر إلى المفضلة بعد.</div>');
  }
  function renderSettings() {
    var html='<div class="section-heading"><h2>الإعدادات</h2><span>تخصيص سكينة</span></div>';
    html+='<section class="simple-panel"><h3>ترتيب أقسام الأذكار</h3>'+orderedSections().map(function(x,i){return '<div class="setting-row"><div><strong>'+esc(x.title)+'</strong><small>الترتيب '+(i+1)+'</small></div><div class="reorder-actions"><button class="quiet-btn" data-action="section-up" data-id="'+x.id+'" '+(i===0?'disabled':'')+'>↑</button><button class="quiet-btn" data-action="section-down" data-id="'+x.id+'" '+(i===orderedSections().length-1?'disabled':'')+'>↓</button></div></div>';}).join("")+'</section>';
    html+='<section class="simple-panel"><h3>المظهر والقراءة</h3>';
    html+='<div class="setting-row"><div><strong>ألوان التطبيق</strong><small>هوية كحلية وذهبية مع خيارات مريحة</small></div><select id="theme-select"><option value="navy" '+(state.theme==="navy"?"selected":"")+'>كحلي وذهبي</option><option value="light" '+(state.theme==="light"?"selected":"")+'>فاتح وعاجي</option><option value="sage" '+(state.theme==="sage"?"selected":"")+'>أخضر هادئ</option><option value="sand" '+(state.theme==="sand"?"selected":"")+'>رملي</option><option value="auto" '+(state.theme==="auto"?"selected":"")+'>حسب مظهر الهاتف تلقائيًا</option></select></div>';
    html+='<div class="setting-row"><div><strong>خلفية الشاشة</strong><small>زخرفة هندسية أو ألوان هادئة</small></div><select id="wallpaper-select"><option value="geometry" '+(state.wallpaper==="geometry"?"selected":"")+'>هندسية إسلامية</option><option value="kaaba" '+(state.wallpaper==="kaaba"?"selected":"")+'>الكعبة</option><option value="mosque" '+(state.wallpaper==="mosque"?"selected":"")+'>المسجد</option><option value="nature" '+(state.wallpaper==="nature"?"selected":"")+'>طبيعة هادئة</option></select></div>';
    html+='<div class="setting-row"><div><strong>الخط العربي</strong></div><select id="font-family"><option value="naskh" '+(state.fontFamily==="naskh"?"selected":"")+'>نسخي</option><option value="sans" '+(state.fontFamily==="sans"?"selected":"")+'>واضح مبسط</option></select></div>';
    html+='<div class="setting-row"><div><strong>حجم خط الذكر</strong></div><input id="font-size" type="range" min="0.85" max="1.5" step="0.05" value="'+state.textScale+'"></div>';
    html+='<div class="setting-row"><div><strong>تباعد الأسطر</strong></div><input id="line-spacing" type="range" min="1.7" max="2.8" step="0.1" value="'+state.lineSpacing+'"></div>';
    html+='<div class="setting-row"><div><strong>تباعد الحروف</strong></div><input id="letter-spacing" type="range" min="0" max="2" step="0.25" value="'+state.letterSpacing+'"></div>';
    html+='<div class="setting-row"><div><strong>وضع الاستخدام بيد واحدة</strong><small>تقليل عرض مساحة القراءة وتركيز الأزرار</small></div><input id="one-hand" type="checkbox" '+(state.oneHand?"checked":"")+'></div>';
    html+='<div class="setting-row"><div><strong>تقليل الحركة</strong><small>للراحة والأجهزة الضعيفة</small></div><input id="reduced-motion" type="checkbox" '+(state.reducedMotion?"checked":"")+'></div></section>';
    html+='<section class="simple-panel"><h3>التاريخ الهجري ومواقيت الصلاة</h3><div class="setting-row"><div><strong>تصحيح التاريخ الهجري</strong><small>مقدار التصحيح عند اختلاف رؤية الهلال</small></div><select id="hijri-offset">'+[-2,-1,0,1,2].map(function(n){return '<option value="'+n+'" '+(state.hijriOffset===n?"selected":"")+'>'+ (n>0?"+":"")+n+' يوم</option>';}).join("")+'</select></div>';
    html+='<div class="setting-row"><div><strong>طريقة حساب الفجر والعشاء</strong></div><select id="prayer-method"><option value="mwl" '+(state.prayerMethod==="mwl"?"selected":"")+'>رابطة العالم الإسلامي</option><option value="egypt" '+(state.prayerMethod==="egypt"?"selected":"")+'>الهيئة المصرية</option><option value="karachi" '+(state.prayerMethod==="karachi"?"selected":"")+'>كراتشي</option><option value="ummalqura" '+(state.prayerMethod==="ummalqura"?"selected":"")+'>أم القرى</option></select></div>';
    html+='<div class="setting-row"><div><strong>حساب العصر</strong></div><select id="asr-factor"><option value="1" '+(state.asrFactor===1?"selected":"")+'>الشافعي / المالكي / الحنبلي</option><option value="2" '+(state.asrFactor===2?"selected":"")+'>الحنفي</option></select></div>';
    html+='<div class="setting-row"><div><strong>المدينة</strong><small id="location-label">'+esc(state.city)+'</small></div><select id="city-select"><option value="">اختر المدينة</option>'+Object.keys(CITIES).map(function(k){return '<option value="'+k+'" '+(state.cityId===k?"selected":"")+'>'+esc(CITIES[k].name)+'</option>';}).join("")+'</select></div>';
    html+='<div class="setting-row"><div><strong>تحديد تلقائي</strong><small>استخدم إحداثيات الهاتف بعد موافقتك</small></div><button class="secondary-btn" data-action="location">GPS</button></div><p>تُحسب المواقيت محليًا تقريبًا وفق طريقة الحساب المختارة. راجع تقويم المسجد المحلي عند الحاجة.</p></section>';
    html+='<section class="simple-panel"><h3>الإشعارات والتذكيرات</h3>';
    html+='<div class="setting-row"><div><strong>تذكير الصباح</strong><small>إشعار محلي دون إنترنت</small></div><input id="morning-toggle" type="checkbox" '+(state.morningReminder?"checked":"")+'></div><div class="setting-row"><div><strong>وقت الصباح</strong></div><input id="morning-time" type="time" value="'+state.morningTime+'"></div>';
    html+='<div class="setting-row"><div><strong>تذكير المساء</strong></div><input id="evening-toggle" type="checkbox" '+(state.eveningReminder?"checked":"")+'></div><div class="setting-row"><div><strong>وقت المساء</strong></div><input id="evening-time" type="time" value="'+state.eveningTime+'"></div>';
    html+='<div class="setting-row"><div><strong>صوت الإشعار</strong></div><input id="reminder-sound" type="checkbox" '+(state.reminderSound?"checked":"")+'></div><div class="setting-row"><div><strong>اهتزاز الإشعار</strong></div><input id="reminder-vibration" type="checkbox" '+(state.reminderVibration?"checked":"")+'></div>';
    html+='<div class="setting-row"><div><strong>إيقاف جميع التذكيرات مؤقتًا</strong><small>يحتفظ بالمواعيد ويوقفها حتى إعادة التفعيل</small></div><input id="reminders-paused" type="checkbox" '+(state.remindersPaused?"checked":"")+'></div>';
    html+='<div class="setting-row"><div><strong>تنبيه عند دخول أوقات الصلاة</strong><small>يُحسب حسب المدينة وطريقة الحساب المختارة</small></div><input id="prayer-notifications" type="checkbox" '+(state.prayerNotifications?"checked":"")+'></div>';
    html+='<div class="setting-row"><div><strong>عدم الإزعاج</strong><small>إخفاء تذكيرات سكينة ضمن الفترة</small></div><input id="quiet-toggle" type="checkbox" '+(state.quietEnabled?"checked":"")+'></div><div class="setting-row"><div><strong>من</strong></div><input id="quiet-start" type="time" value="'+state.quietStart+'"></div><div class="setting-row"><div><strong>إلى</strong></div><input id="quiet-end" type="time" value="'+state.quietEnd+'"></div>';
    html+='<div class="setting-heading">الأقسام التي تذكّرك بها الإشعارات</div>'+window.SECTIONS.map(function(x){return '<div class="setting-row"><strong>'+esc(x.title)+'</strong><input type="checkbox" id="section-reminder-'+x.id+'" '+(state.sectionReminders[x.id]!==false?"checked":"")+'></div>';}).join("");
    html+='<button class="primary-btn" style="width:100%;margin-top:12px" data-action="save-reminders">حفظ التذكيرات</button><button class="quiet-btn" style="width:100%;margin-top:8px" data-action="test-reminder">تجربة شكل الإشعار</button></section>';
    html+='<section class="simple-panel"><h3>الصوت والاهتزاز داخل التطبيق</h3><div class="setting-row"><div><strong>اهتزاز العدّاد</strong></div><input id="vibration-toggle" type="checkbox" '+(state.vibrationEnabled?"checked":"")+'></div><div class="setting-row"><div><strong>صوت خفيف عند العد</strong></div><input id="click-sound-toggle" type="checkbox" '+(state.clickSoundEnabled?"checked":"")+'></div><p>التحكم بالصوت والاهتزاز مستقل عن إعدادات إشعارات الهاتف.</p></section>';
    html+='<section class="simple-panel"><h3>النسخ الاحتياطي والتقارير</h3><p>نسخ محلي لعداداتك ومفضلاتك وإعداداتك. يمكنك أيضًا استخراج تقرير CSV.</p><div class="actions-row"><button class="secondary-btn" data-action="backup">إنشاء نسخة</button><button class="quiet-btn" data-action="restore">استعادة نسخة</button></div><button class="quiet-btn" style="width:100%;margin-top:8px" data-action="export-report">تصدير تقرير CSV</button></section>';
    html+='<section class="simple-panel"><h3>التلاوات</h3><p>تلاوات قرآنية من Al Quran Cloud / Islamic Network. التشغيل يستمر في الخلفية وتظهر أدوات التحكم في إشعار الوسائط.</p><button class="secondary-btn" style="margin-top:10px;width:100%" data-action="audio-manager">إدارة التلاوات المنزّلة</button></section>';
    html+='<section class="simple-panel"><h3>الخصوصية والبيانات</h3><p>لا حساب، لا إعلانات، ولا جمع بيانات تحليلية. البيانات تبقى على الهاتف. حذف البيانات لا يحذف ملف النسخ الاحتياطي الذي حفظته في مجلد آخر.</p><button class="danger-btn" style="width:100%;margin-top:10px" data-action="clear-data">حذف بيانات التطبيق</button></section>';
    html+='<section class="simple-panel"><h3>المساعدة والدعم</h3><p>أرسل ملاحظتك أو أبلغ عن خطأ في نص أو وظيفة.</p><button class="quiet-btn" style="width:100%;margin-top:10px" data-action="send-feedback">إرسال ملاحظة</button><p style="margin-top:10px">المصدر الأساسي للمحتوى: '+esc(window.APP_META.source)+'.</p></section>';
    return html;
  }
  function renderSettingsMore(){return "";}
  function currentReciter(){return RECITERS.find(function(r){return r.id===state.reciter;})||RECITERS[0];}
  function getAudioTracks(x){
    if(!x || !x.audio) return [];
    var rec=currentReciter();
    return x.audio.ids.map(function(n){
      var kind=x.audio.type==="surah"?"audio-surah":"audio";
      var url="https://cdn.islamic.network/quran/"+kind+"/"+rec.kbps+"/"+rec.id+"/"+n+".mp3";
      return {url:url,name:rec.id+"-"+x.audio.type+"-"+n+".mp3",label:x.audio.type==="surah"?"سورة رقم "+n:"آية صوتية رقم "+n};
    });
  }
  function renderAudio(){
    var x=itemById(selectedId);
    if(!x) return '<div class="empty-state">لم يتم اختيار ذكر.</div>';
    var html='<div class="back-row"><button data-action="audio-back">← رجوع</button><h2>تلاوة القرآن</h2></div>';
    if(!x.audio) return html+'<section class="simple-panel"><h3>لا يتوفر تسجيل قرآني مرتبط بهذا الدعاء</h3><p>هذا النص دعاء وليس آية قرآنية. لا نضع قراءة آلية أو تسجيلًا غير موثق بدلًا منه.</p></section>';
    var r=currentReciter(), tracks=getAudioTracks(x);
    html+='<section class="simple-panel"><h3>'+esc(x.title)+'</h3><p>اختر القارئ ثم استمع إلى الآيات المرتبطة بهذا القسم. المصدر: Al Quran Cloud / Islamic Network؛ والحقوق محفوظة للقارئ.</p>';
    html+='<div class="setting-row"><strong>القارئ</strong><select id="reciter-select">'+RECITERS.map(function(q){return '<option value="'+q.id+'" '+(q.id===r.id?"selected":"")+'>'+esc(q.name)+'</option>';}).join("")+'</select></div>';
    html+='<div class="audio-label" id="audio-current">'+esc(tracks[0].label)+' · '+esc(r.name)+'</div><div class="setting-row"><strong>مستوى الصوت</strong><input id="audio-volume" type="range" min="0" max="1" step="0.05" value="'+state.audioVolume+'"></div><div class="audio-controls"><button class="primary-btn" data-action="audio-play">▶ تشغيل التلاوة</button><button class="quiet-btn" data-action="audio-pause">إيقاف مؤقت</button><button class="quiet-btn" data-action="audio-stop">إيقاف</button></div>';
    html+='<div class="actions-row"><button class="secondary-btn" data-action="audio-previous">السابق</button><button class="secondary-btn" data-action="audio-next">التالي</button><button class="quiet-btn" data-action="audio-repeat">'+(audioRepeat?"إيقاف التكرار":"تكرار المقطع")+'</button><button class="quiet-btn" data-action="audio-download">تنزيل المقطع</button></div>';
    html+='<div class="note">يمكن تشغيل التلاوة عبر الإنترنت أو تنزيل المقطع للاستماع دون إنترنت داخل التطبيق. التنزيل اختياري ويُحفظ في مساحة التطبيق الخاصة. المصدر: Al Quran Cloud – Islamic Network.</div></section>';
    return html;
  }
  function startAudioPlaylist(){
    var x=itemById(selectedId);if(!x||!x.audio||!window.SakinahNative)return;
    var tracks=getAudioTracks(x),urls=[],titles=[];
    tracks.forEach(function(t){
      var local="";
      try{local=window.SakinahNative.getAudioPath(t.name)||"";}catch(e){}
      urls.push(local||t.url);titles.push(t.label);
    });
    if(!urls.length)return;
    window.SakinahNative.playAudioQueue(JSON.stringify(urls),JSON.stringify(titles),audioIndex,currentReciter().name);
    window.SakinahNative.setAudioVolume(state.audioVolume);
    audioWasPlaying=true;toast("بدأ تشغيل التلاوة");
  }
  function bindAudioPlayback(){
    var x=itemById(selectedId);
    if(!x || !x.audio) return;
    var tracks=getAudioTracks(x);
    if(audioIndex>=tracks.length) audioIndex=0;
    var t=tracks[audioIndex],local="";
    try{if(window.SakinahNative && window.SakinahNative.getAudioPath)local=window.SakinahNative.getAudioPath(t.name)||"";}catch(e){}
    currentAudioTrack={url:local||t.url,name:t.name,label:t.label,local:!!local};
    var label=document.getElementById("audio-current");
    if(label) label.textContent=t.label+" · "+currentReciter().name+(local?" · محفوظ على الجهاز":" · بث عبر الإنترنت");
  }
  function renderAudioManager(){
    var rec=currentReciter(),rows=[],total=0;
    window.ADHKAR.filter(function(x){return !!x.audio;}).forEach(function(x){
      getAudioTracks(x).forEach(function(t){
        var path="",size=0;
        try{if(window.SakinahNative){path=window.SakinahNative.getAudioPath(t.name)||"";size=Number(window.SakinahNative.getAudioSize(t.name)||0);}}catch(e){}
        if(path){total+=size;rows.push('<div class="adhkar-row"><span class="adhkar-index">♫</span><span class="adhkar-info"><strong>'+esc(x.title)+' – '+esc(t.label)+'</strong><small>'+esc(rec.name)+' · '+formatBytes(size)+'</small></span><button class="danger-btn" data-action="delete-audio" data-file="'+esc(t.name)+'">حذف</button></div>');}
      });
    });
    return '<div class="back-row"><button data-action="audio-manager-back">← رجوع</button><h2>مدير التلاوات</h2></div><section class="simple-panel"><h3>المساحة المستخدمة</h3><p>القارئ المختار: '+esc(rec.name)+' · الحجم المحفوظ: <strong style="color:var(--gold-soft)">'+formatBytes(total)+'</strong></p></section>'+
      (rows.length?'<div class="list-stack">'+rows.join("")+'</div>':'<div class="empty-state">لا توجد تلاوات منزّلة لهذا القارئ بعد. افتح آية أو سورة واضغط «تنزيل المقطع».</div>');
  }
  function renderWelcome(){
    return '<section class="welcome-screen"><div class="welcome-mark">س</div><span class="eyebrow">أهلًا بك في سكينة</span><h1>ذِكرٌ يطمئنّ به القلب</h1><p>مساحة هادئة لأذكارك اليومية، تحفظ قراءتك وأعدادك على هاتفك، وتعمل وظائفها الأساسية دون اتصال بالإنترنت.</p><div class="welcome-points"><div>۞ <span>الأذكار والتحصين من ملفك</span></div><div>◎ <span>مسبحة وعدّاد يحفظان تقدمك</span></div><div>♧ <span>خصوصيتك أولًا: دون حساب أو إعلانات</span></div></div><button class="primary-btn" data-action="welcome-start">ابدأ رحلتك مع سكينة</button><button class="quiet-btn" style="width:100%;margin-top:10px" data-action="welcome-settings">تخصيص التطبيق أولًا</button></section>';
  }
  function formatDuration(ms){
    var total=Math.max(0,Math.ceil(ms/1000)),m=Math.floor(total/60),sec=total%60;
    return String(m).padStart(2,"0")+":"+String(sec).padStart(2,"0");
  }
  function renderFocus(){
    var remaining=state.focusEndAt?Math.max(0,state.focusEndAt-Date.now()):(state.focusRemainingMs||state.focusMinutes*60000);
    var running=state.focusRunning&&state.focusEndAt>Date.now();
    return '<div class="back-row"><button data-action="back">← رجوع</button><h2>جلسة التركيز</h2></div>'+
      '<section class="detail-card focus-card"><span class="eyebrow">وقت هادئ للذكر والقراءة</span><div class="focus-clock" id="focus-countdown">'+formatDuration(remaining)+'</div>'+
      '<p class="focus-caption">'+(running?"جلسة التركيز جارية":"اختر مدة الجلسة ثم ابدأ")+'</p>'+
      '<div class="setting-row"><strong>مدة الجلسة</strong><select id="focus-minutes"><option value="15" '+(state.focusMinutes===15?"selected":"")+'>15 دقيقة</option><option value="25" '+(state.focusMinutes===25?"selected":"")+'>25 دقيقة</option><option value="45" '+(state.focusMinutes===45?"selected":"")+'>45 دقيقة</option><option value="60" '+(state.focusMinutes===60?"selected":"")+'>60 دقيقة</option></select></div>'+
      '<div class="actions-row">'+(running?'<button class="secondary-btn" data-action="focus-pause">إيقاف مؤقت</button>':'<button class="primary-btn" data-action="focus-start">'+(state.focusRemainingMs?"استئناف":"بدء الجلسة")+'</button>')+'<button class="quiet-btn" data-action="focus-stop">إنهاء</button></div>'+
      '<div class="note">سيظهر إشعار عند انتهاء الوقت حتى لو خرجت من التطبيق أو أغلقت الشاشة. هذا الوضع ينظم جلسة التركيز داخل سكينة، لكنه لا يستطيع إغلاق التطبيقات الأخرى أو منع إشعارات النظام.</div></section>';
  }
  function startFocus(){
    var remaining=state.focusRemainingMs>0?state.focusRemainingMs:state.focusMinutes*60000;
    state.focusEndAt=Date.now()+remaining;state.focusRemainingMs=remaining;state.focusRunning=true;saveState();
    if(window.SakinahNative)window.SakinahNative.scheduleFocusTimer(remaining);
    render();toast("بدأت جلسة التركيز");
  }
  function pauseFocus(){
    if(state.focusEndAt)state.focusRemainingMs=Math.max(0,state.focusEndAt-Date.now());
    state.focusEndAt=0;state.focusRunning=false;saveState();
    if(window.SakinahNative)window.SakinahNative.cancelFocusTimer();
    render();toast("تم إيقاف جلسة التركيز مؤقتًا");
  }
  function stopFocus(){
    state.focusEndAt=0;state.focusRemainingMs=0;state.focusRunning=false;saveState();
    if(window.SakinahNative)window.SakinahNative.cancelFocusTimer();
    render();toast("انتهت الجلسة");
  }
  function tickFocus(){
    if(!state.focusRunning||!state.focusEndAt)return;
    var left=Math.max(0,state.focusEndAt-Date.now());
    var el=document.getElementById("focus-countdown");
    if(el)el.textContent=formatDuration(left);
    if(left<=0){state.focusEndAt=0;state.focusRemainingMs=0;state.focusRunning=false;saveState();if(window.SakinahNative)window.SakinahNative.cancelFocusTimer();toast("انتهت جلسة التركيز");render();}
  }
  function shareDhikrImage(id){
    var x=itemById(id);if(!x)return;
    try{
      var canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1350;
      var ctx=canvas.getContext("2d");
      var bg=state.theme==="light"?"#F3EFE7":"#071225",fg=state.theme==="light"?"#1C2939":"#F4EAD8";
      ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1350);
      ctx.strokeStyle="#D7B36A";ctx.lineWidth=5;ctx.strokeRect(42,42,996,1266);
      ctx.strokeStyle="rgba(215,179,106,.35)";ctx.lineWidth=2;ctx.strokeRect(62,62,956,1226);
      ctx.fillStyle="#D7B36A";ctx.textAlign="center";ctx.direction="rtl";
      ctx.font="bold 46px serif";ctx.fillText("سكينة",540,150);
      ctx.font="bold 42px serif";ctx.fillStyle=fg;ctx.fillText(x.title,540,245);
      ctx.strokeStyle="#D7B36A";ctx.beginPath();ctx.moveTo(170,295);ctx.lineTo(910,295);ctx.stroke();
      ctx.textAlign="right";ctx.direction="rtl";ctx.fillStyle=fg;ctx.font="42px serif";
      var words=x.text.replace(/\n/g," \n ").split(/\s+/),lines=[],line="",maxWidth=820;
      words.forEach(function(w){if(w==="\n"){if(line)lines.push(line);line="";return;}var test=line?line+" "+w:w;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=w;}else line=test;});
      if(line)lines.push(line);
      var lineHeight=72,y=390;
      lines.forEach(function(l){if(y<1110){ctx.fillText(l,950,y);y+=lineHeight;}});
      ctx.textAlign="center";ctx.fillStyle="#D7B36A";ctx.font="26px sans-serif";
      ctx.fillText(x.reference||"ذكر من ملف التحصين الشامل والأذكار المباركة",540,1190);
      ctx.fillStyle=fg;ctx.font="26px serif";ctx.fillText("ذِكرٌ يطمئنّ به القلب",540,1245);
      window.SakinahNative.shareImage(canvas.toDataURL("image/png"),"sakinah-"+x.id+".png");
    }catch(e){toast("تعذر تجهيز صورة المشاركة");}
  }
  function render() {
    applyTheme();
    document.body.classList.toggle("welcome-mode",view==="welcome");
    document.body.classList.toggle("reading-quiet",readingQuiet&&view==="adhkar"&&!!selectedId);
    var screen=document.getElementById("screen"),html="";
    if(view==="welcome"){html=renderWelcome();}
    else if(view==="home"){navActive("home");html=renderHome();}
    else if(view==="adhkar"){navActive("adhkar");html=selectedId?renderDetail():renderAdhkar();}
    else if(view==="tasbih"){navActive("tasbih");html=renderTasbih();}
    else if(view==="focus"){navActive("home");html=renderFocus();}
    else if(view==="stats"){navActive("stats");html=renderStats();}
    else if(view==="settings"){navActive("settings");html=renderSettings()+renderSettingsMore();}
    else if(view==="favorites"){navActive("stats");html=renderFavorites();}
    else if(view==="recent"){navActive("adhkar");html=renderRecent();}
    else if(view==="audio"){navActive("adhkar");html=renderAudio();}
    else if(view==="audio-manager"){navActive("settings");html=renderAudioManager();}
    screen.innerHTML=html;
    if(view==="audio") bindAudioPlayback();
  }
  function openItem(id) {
    selectedId=id;selectedSection=null;state.lastRead=id;
    state.recentReads=state.recentReads||[];
    state.recentReads=[id].concat(state.recentReads.filter(function(x){return x!==id;})).slice(0,12);
    saveState();view="adhkar";render();window.scrollTo(0,0);
  }
  function moveItem(delta){
    var idx=window.ADHKAR.findIndex(function(x){return x.id===selectedId;});
    var next=window.ADHKAR[idx+delta];
    if(next){selectedId=next.id;state.lastRead=next.id;saveState();render();window.scrollTo(0,0);}
    else toast("وصلت إلى نهاية القائمة");
  }
  function increment(id) {
    var x=itemById(id);if(!x)return;
    state.counts[id]=(state.counts[id]||0)+1;addDaily(1,id);saveState();
    if(state.vibrationEnabled && window.SakinahNative && window.SakinahNative.vibrate) window.SakinahNative.vibrate(24);
    if(state.clickSoundEnabled && window.SakinahNative && window.SakinahNative.beep) window.SakinahNative.beep();
    render();
    if(state.counts[id]===x.target) {
      toast("أحسنت، أكملت العدد المحدد");
      if(window.SakinahNative)window.SakinahNative.postStatusNotification("أحسنت · سكينة","أكملت العدد المحدد من "+x.title);
    }
    var today=state.daily[todayKey()]||0;
    if(today===state.dailyGoal && window.SakinahNative)window.SakinahNative.postStatusNotification("اكتمل هدفك اليومي","أنجزت هدفك اليومي في سكينة. تقبّل الله منك.");
    var weekTotal=lastNDays(7).reduce(function(sum,x){return sum+x.value;},0);
    if(weekTotal===state.weeklyGoal&&window.SakinahNative)window.SakinahNative.postStatusNotification("اكتمل هدفك الأسبوعي","أنجزت هدفك الأسبوعي في سكينة. بارك الله في وقتك.");
  }
  function resetCounter(id) {
    if(!confirm("هل تريد تصفير عداد هذا الذكر وسجل جلساته؟"))return;
    state.counts[id]=0;
    var keep=[],events=state.events||[];
    events.forEach(function(ev){
      if(ev.item===id){
        state.daily[ev.day]=Math.max(0,(state.daily[ev.day]||0)-(ev.count||1));
      }else keep.push(ev);
    });
    state.events=keep;
    saveState();render();toast("تم تصفير العداد وسجله");
  }
  function onClick(e) {
    var nav=e.target.closest("[data-nav]");if(nav){setView(nav.dataset.nav);return;}
    var sec=e.target.closest("[data-section]");if(sec){selectedSection=sec.dataset.section;view="adhkar";render();return;}
    var op=e.target.closest("[data-open]");if(op){openItem(op.dataset.open);return;}
    var a=e.target.closest("[data-action]");if(!a)return;
    var action=a.dataset.action,id=a.dataset.id;
    if(action==="open-settings"){setView("settings");return;}
    if(action==="section-up"){moveSection(id,-1);return;}
    if(action==="section-down"){moveSection(id,1);return;}
    if(action==="reading-mode"){readingQuiet=!readingQuiet;render();return;}
    if(action==="open-focus"){view="focus";render();return;}
    if(action==="focus-start"){startFocus();return;}
    if(action==="focus-pause"){pauseFocus();return;}
    if(action==="focus-stop"){stopFocus();return;}
    if(action==="share-image"){shareDhikrImage(id);return;}
    if(action==="welcome-start"){state.welcomeSeen=true;saveState();setView("home");return;}
    if(action==="welcome-settings"){state.welcomeSeen=true;saveState();setView("settings");return;}
    if(action==="back"){if(selectedId){selectedId=null;}else if(selectedSection){selectedSection=null;view="adhkar";}else{view="home";}render();return;}
    if(action==="increment"){increment(id);return;}
    if(action==="undo"){
      state.counts[id]=Math.max(0,(state.counts[id]||0)-1);
      var events=state.events||[],idx=-1;
      for(var z=events.length-1;z>=0;z--){if(events[z].item===id && events[z].day===todayKey()){idx=z;break;}}
      if(idx>=0){var ev=events.splice(idx,1)[0];state.daily[ev.day]=Math.max(0,(state.daily[ev.day]||0)-(ev.count||1));}
      else {var k=todayKey();state.daily[k]=Math.max(0,(state.daily[k]||0)-1);}
      saveState();render();toast("تم التراجع");return;
    }
    if(action==="reset"){resetCounter(id);return;}
    if(action==="favorite"){var i=state.favorites.indexOf(id);if(i>=0)state.favorites.splice(i,1);else state.favorites.push(id);saveState();render();toast(i>=0?"أزيل من المفضلة":"أضيف إلى المفضلة");return;}
    if(action==="share"){var x=itemById(id);if(x&&window.SakinahNative)window.SakinahNative.shareText(x.title,x.title+"\n\n"+x.text);else toast("المشاركة غير متاحة هنا");return;}
    if(action==="copy"){var xCopy=itemById(id);if(xCopy&&window.SakinahNative)window.SakinahNative.copyText(xCopy.text);else toast("النسخ متاح داخل التطبيق");return;}
    if(action==="previous"){moveItem(-1);return;}
    if(action==="next"){moveItem(1);return;}
    if(action==="audio"){audioIndex=0;view="audio";render();return;}
    if(action==="audio-back"){if(window.SakinahNative)window.SakinahNative.stopAudio();view="adhkar";render();return;}
    if(action==="audio-play"){startAudioPlaylist();return;}
    if(action==="audio-pause"){if(window.SakinahNative)window.SakinahNative.pauseAudio();audioWasPlaying=false;toast("أُوقف التشغيل مؤقتًا");return;}
    if(action==="audio-stop"){if(window.SakinahNative)window.SakinahNative.stopAudio();audioWasPlaying=false;toast("تم إيقاف التلاوة");return;}
    if(action==="audio-manager"){view="audio-manager";render();return;}
    if(action==="audio-manager-back"){view="settings";render();return;}
    if(action==="delete-audio"){if(window.SakinahNative&&window.SakinahNative.deleteAudio){var ok=window.SakinahNative.deleteAudio(a.dataset.file);toast(ok?"تم حذف الملف الصوتي":"تعذر حذف الملف");render();}return;}
    if(action==="test-reminder"){if(window.SakinahNative)window.SakinahNative.postStatusNotification("سكينة · إشعار تجريبي","هذه معاينة لطريقة ظهور تذكيرات سكينة.");return;}
    if(action==="save-quiet"){saveQuietHours();return;}
    if(action==="export-report"){exportReport();return;}
    if(action==="clear-data"){clearAllData();return;}
    if(action==="send-feedback"){if(window.SakinahNative)window.SakinahNative.shareText("ملاحظات تطبيق سكينة","أريد الإبلاغ عن مشكلة أو اقتراح في تطبيق سكينة:\n");return;}
    if(action==="audio-next"){var tracks=getAudioTracks(itemById(selectedId));if(tracks.length){audioIndex=Math.min(tracks.length-1,audioIndex+1);if(audioWasPlaying&&window.SakinahNative)window.SakinahNative.skipAudioNext();render();}return;}
    if(action==="audio-previous"){var tracks=getAudioTracks(itemById(selectedId));if(tracks.length){audioIndex=Math.max(0,audioIndex-1);if(audioWasPlaying&&window.SakinahNative)window.SakinahNative.skipAudioPrevious();render();}return;}
    if(action==="audio-repeat"){audioRepeat=!audioRepeat;if(window.SakinahNative)window.SakinahNative.setAudioRepeat(audioRepeat);saveState();render();toast(audioRepeat?"تم تفعيل التكرار":"تم إيقاف التكرار");return;}
    if(action==="audio-download"){var xAudio=itemById(selectedId),tr=getAudioTracks(xAudio);if(tr.length&&window.SakinahNative&&window.SakinahNative.downloadAudio){window.SakinahNative.downloadAudio(tr[audioIndex].url,tr[audioIndex].name);toast("بدأ تنزيل التلاوة");}else toast("التنزيل متاح داخل التطبيق المثبت");return;}
    if(action==="tasbih-fullscreen"){immersive=!immersive;if(window.SakinahNative)window.SakinahNative.setImmersive(immersive);render();return;}
    if(action==="tasbih-increment"){state.tasbih++;addDaily(1,"tasbih");if(state.vibrationEnabled&&window.SakinahNative)window.SakinahNative.vibrate(18);if(state.clickSoundEnabled&&window.SakinahNative)window.SakinahNative.beep();saveState();render();if(state.tasbih===state.tasbihTarget){toast("أكملت هدف المسبحة");if(window.SakinahNative)window.SakinahNative.postStatusNotification("أحسنت · سكينة","أكملت هدف المسبحة.");}return;}
    if(action==="tasbih-undo"){
      state.tasbih=Math.max(0,state.tasbih-1);
      var events=state.events||[],idx=-1;
      for(var z=events.length-1;z>=0;z--){if(events[z].item==="tasbih" && events[z].day===todayKey()){idx=z;break;}}
      if(idx>=0){var ev=events.splice(idx,1)[0];state.daily[ev.day]=Math.max(0,(state.daily[ev.day]||0)-(ev.count||1));}
      else {var tk=todayKey();state.daily[tk]=Math.max(0,(state.daily[tk]||0)-1);}
      saveState();render();return;
    }
    if(action==="tasbih-reset"){
      if(confirm("هل تريد تصفير المسبحة وسجل جلساتها؟")){
        state.tasbih=0;
        var keep=[],events=state.events||[];
        events.forEach(function(ev){if(ev.item==="tasbih")state.daily[ev.day]=Math.max(0,(state.daily[ev.day]||0)-(ev.count||1));else keep.push(ev);});
        state.events=keep;saveState();render();
      }return;
    }
    if(action==="show-favorites"){view="favorites";render();return;}
    if(action==="show-recent"){view="recent";render();return;}
    if(action==="save-reminders"){saveReminders();return;}
    if(action==="location"){if(window.SakinahNative)window.SakinahNative.requestLocation();else toast("تحديد الموقع متاح داخل التطبيق المثبت");return;}
    if(action==="backup"){if(window.SakinahNative)window.SakinahNative.createBackup(JSON.stringify({version:1,exportedAt:new Date().toISOString(),state:state}));else toast("النسخ المحلي متاح داخل APK");return;}
    if(action==="restore"){if(window.SakinahNative)window.SakinahNative.openBackup();else toast("الاستعادة متاحة داخل APK");return;}
  }
  function selectedReminderSections(){
    return window.SECTIONS.filter(function(x){return state.sectionReminders[x.id]!==false;}).map(function(x){return x.title;}).join("، ");
  }
  function resumeReminderText(){
    var item=state.lastRead?itemById(state.lastRead):null;
    return item?" آخر ذكر توقفت عنده: "+item.title+".":"";
  }
  function saveReminders() {
    var mt=document.getElementById("morning-time").value||"07:00";
    var et=document.getElementById("evening-time").value||"17:00";
    var m=document.getElementById("morning-toggle").checked,e=document.getElementById("evening-toggle").checked;
    state.morningTime=mt;state.eveningTime=et;state.morningReminder=m;state.eveningReminder=e;
    state.reminderSound=document.getElementById("reminder-sound").checked;
    state.reminderVibration=document.getElementById("reminder-vibration").checked;
    state.remindersPaused=document.getElementById("reminders-paused").checked;
    saveState();
    if(!window.SakinahNative){toast("تم حفظ الإعدادات");return;}
    window.SakinahNative.requestNotifications();
    if(state.remindersPaused){
      ["morning","evening","prayer-fajr","prayer-dhuhr","prayer-asr","prayer-maghrib","prayer-isha"].forEach(function(id){window.SakinahNative.cancelReminder(id);});
      saveQuietHours();
      toast("تم إيقاف التذكيرات مؤقتًا");
      return;
    }
    var sections=selectedReminderSections()||"الأذكار التي تختارها من المكتبة";
    if(m){var p=mt.split(":");window.SakinahNative.scheduleDailyReminder("morning",Number(p[0]),Number(p[1]),"سكينة – أذكار الصباح","حان وقت ورد الصباح. أقسام وردك: "+sections+"."+resumeReminderText(),state.reminderSound,state.reminderVibration);}else window.SakinahNative.cancelReminder("morning");
    if(e){var q=et.split(":");window.SakinahNative.scheduleDailyReminder("evening",Number(q[0]),Number(q[1]),"سكينة – أذكار المساء","حان وقت ورد المساء. أقسام وردك: "+sections+"."+resumeReminderText(),state.reminderSound,state.reminderVibration);}else window.SakinahNative.cancelReminder("evening");
    syncPrayerReminders();
    saveQuietHours();
    toast("تم حفظ مواعيد التذكير");
  }
  function syncPrayerReminders(){
    if(!window.SakinahNative)return;
    var ids=["fajr","dhuhr","asr","maghrib","isha"];
    if(state.remindersPaused){ids.forEach(function(id){window.SakinahNative.cancelReminder("prayer-"+id);});return;}
    if(!state.prayerNotifications){ids.forEach(function(id){window.SakinahNative.cancelReminder("prayer-"+id);});return;}
    var loc=getCoordinates();
    if(!loc){toast("حدد المدينة أو الموقع أولًا لتفعيل تنبيهات الصلاة");return;}
    var p=prayerHours(new Date(),loc);
    var rows=[["fajr","الفجر",p.fajr],["dhuhr","الظهر",p.dhuhr],["asr","العصر",p.asr],["maghrib","المغرب",p.maghrib],["isha","العشاء",p.isha]];
    rows.forEach(function(row){
      var hm=formatClock(row[2]).split(":");
      window.SakinahNative.scheduleDailyReminder("prayer-"+row[0],Number(hm[0]),Number(hm[1]),
        "سكينة – حان وقت صلاة "+row[1],"دخل وقت صلاة "+row[1]+". حيّ على الصلاة.",
        state.reminderSound,state.reminderVibration);
    });
  }
  function saveQuietHours(){
    state.quietEnabled=document.getElementById("quiet-toggle").checked;
    state.quietStart=document.getElementById("quiet-start").value||"22:00";
    state.quietEnd=document.getElementById("quiet-end").value||"07:00";
    saveState();
    if(window.SakinahNative)window.SakinahNative.setQuietHours(state.quietEnabled,state.quietStart,state.quietEnd);
    toast(state.quietEnabled?"تم تفعيل عدم الإزعاج":"تم إيقاف عدم الإزعاج");
  }
  function exportReport(){
    var rows=["التاريخ,وقت الجلسة,الذكر,العدد"];
    (state.events||[]).forEach(function(ev){var item=ev.item==="tasbih"?"المسبحة":(itemById(ev.item)||{title:"ذكر"}).title;rows.push(ev.day+","+new Date(ev.at).toLocaleTimeString("ar-YE")+',"' + item.replace(/"/g,'""') + '",'+(ev.count||1));});
    rows.push("");
    rows.push("إجمالي حسب اليوم,العدد");
    Object.keys(state.daily).sort().forEach(function(k){rows.push(k+","+state.daily[k]);});
    rows.push("");
    rows.push("إجمالي حسب الذكر,العدد");
    window.ADHKAR.forEach(function(x){rows.push('"'+x.title.replace(/"/g,'""')+'",'+(state.counts[x.id]||0));});
    var csv="\uFEFF"+rows.join("\n");
    if(window.SakinahNative&&window.SakinahNative.saveTextFile)window.SakinahNative.saveTextFile("sakinah-report.csv","text/csv",csv);
    else toast("تصدير التقرير متاح داخل التطبيق المثبت");
  }
  function clearAllData(){
    if(!confirm("سيتم حذف العدادات والمفضلة والإحصاءات والإعدادات والتنزيلات الصوتية والتذكيرات المحلية. هل تريد المتابعة؟"))return;
    try{localStorage.removeItem(STORE_KEY);}catch(e){}
    state=loadState();
    if(window.SakinahNative&&window.SakinahNative.clearAudioFiles)window.SakinahNative.clearAudioFiles();
    if(window.SakinahNative&&window.SakinahNative.clearReminders)window.SakinahNative.clearReminders();
    if(window.SakinahNative&&window.SakinahNative.cancelFocusTimer)window.SakinahNative.cancelFocusTimer();
    view="welcome";selectedId=null;selectedSection=null;render();toast("تم حذف بيانات سكينة المحلية");
  }
  var swipeStartX=0,swipeStartY=0;
  document.addEventListener("touchstart",function(e){
    if(view==="adhkar"&&selectedId&&e.touches&&e.touches.length===1){
      swipeStartX=e.touches[0].clientX;swipeStartY=e.touches[0].clientY;
    }
  },{passive:true});
  document.addEventListener("touchend",function(e){
    if(view!=="adhkar"||!selectedId||!e.changedTouches||!e.changedTouches.length)return;
    var dx=e.changedTouches[0].clientX-swipeStartX,dy=e.changedTouches[0].clientY-swipeStartY;
    if(Math.abs(dx)>85&&Math.abs(dx)>Math.abs(dy)*1.4)moveItem(dx<0?1:-1);
  },{passive:true});
  document.addEventListener("click",onClick);
  document.addEventListener("input",function(e){
    if(e.target.id==="adhkar-search"){
      var q=e.target.value.trim().toLowerCase();
      var arr=selectedSection?window.ADHKAR.filter(function(x){return x.section===selectedSection;}):window.ADHKAR;
      var found=arr.filter(function(x){return x.title.toLowerCase().indexOf(q)>=0||x.text.toLowerCase().indexOf(q)>=0;});
      var list=document.getElementById("adhkar-results");
      if(list) list.innerHTML=found.length?found.map(rowCard).join(""):'<div class="empty-state">لا توجد نتائج مطابقة.</div>';
    }
  });
  document.addEventListener("change",function(e){
    if(e.target.id==="theme-select"){state.theme=e.target.value;saveState();render();}
    if(e.target.id==="wallpaper-select"){state.wallpaper=e.target.value;saveState();applyTheme();}
    if(e.target.id==="font-family"){state.fontFamily=e.target.value;saveState();applyTheme();}
    if(e.target.id==="line-spacing"){state.lineSpacing=Number(e.target.value);saveState();applyTheme();}
    if(e.target.id==="letter-spacing"){state.letterSpacing=Number(e.target.value);saveState();applyTheme();}
    if(e.target.id==="one-hand"){state.oneHand=e.target.checked;saveState();applyTheme();}
    if(e.target.id==="reduced-motion"){state.reducedMotion=e.target.checked;saveState();applyTheme();}
    if(e.target.id==="vibration-toggle"){state.vibrationEnabled=e.target.checked;saveState();}
    if(e.target.id==="click-sound-toggle"){state.clickSoundEnabled=e.target.checked;saveState();}
    if(e.target.id==="reminder-sound"){state.reminderSound=e.target.checked;saveState();}
    if(e.target.id==="reminder-vibration"){state.reminderVibration=e.target.checked;saveState();}
    if(e.target.id==="prayer-notifications"){state.prayerNotifications=e.target.checked;saveState();}
    if(e.target.id==="quiet-toggle"){state.quietEnabled=e.target.checked;saveState();}
    if(e.target.id.indexOf("section-reminder-")===0){var sid=e.target.id.replace("section-reminder-","");state.sectionReminders[sid]=e.target.checked;saveState();}
    if(e.target.id==="theme-select"){state.theme=e.target.value;saveState();render();}
    if(e.target.id==="reciter-select"){state.reciter=e.target.value;audioIndex=0;saveState();render();}
    if(e.target.id==="daily-goal"){state.dailyGoal=Math.max(1,Math.min(10000,Number(e.target.value)||1));saveState();render();}
    if(e.target.id==="weekly-goal"){state.weeklyGoal=Math.max(1,Math.min(50000,Number(e.target.value)||1));saveState();render();}
    if(e.target.id==="font-size"){state.textScale=Number(e.target.value);saveState();applyTheme();}
    if(e.target.id==="audio-volume"){state.audioVolume=Math.max(0,Math.min(1,Number(e.target.value)));saveState();if(window.SakinahNative)window.SakinahNative.setAudioVolume(state.audioVolume);}
    if(e.target.id==="tasbih-target"){state.tasbihTarget=Number(e.target.value);saveState();render();}
    if(e.target.id==="city-select"){state.cityId=e.target.value;state.location=null;state.city=e.target.value&&CITIES[e.target.value]?CITIES[e.target.value].name:"لم يُحدد بعد";saveState();render();if(state.prayerNotifications)syncPrayerReminders();}
    if(e.target.id==="hijri-offset"){state.hijriOffset=Number(e.target.value);saveState();updateDates();}
    if(e.target.id==="focus-minutes"){state.focusMinutes=Number(e.target.value);state.focusRemainingMs=state.focusMinutes*60000;state.focusEndAt=0;state.focusRunning=false;saveState();render();}
    if(e.target.id==="prayer-method"){state.prayerMethod=e.target.value;saveState();render();if(state.prayerNotifications)syncPrayerReminders();}
    if(e.target.id==="asr-factor"){state.asrFactor=Number(e.target.value);saveState();render();if(state.prayerNotifications)syncPrayerReminders();}
    if(e.target.id.indexOf("section-reminder-")===0){var sid=e.target.id.replace("section-reminder-","");state.sectionReminders[sid]=e.target.checked;saveState();}
  });
  window.onNativeLocation=function(lat,lon){
    state.location={lat:lat,lon:lon};var near=nearestCity(lat,lon);state.cityId=near;state.city="GPS · "+(CITIES[near]?CITIES[near].name:"موقعك الحالي");saveState();
    var el=document.getElementById("location-label");if(el)el.textContent=state.city+" ("+Number(lat).toFixed(3)+", "+Number(lon).toFixed(3)+")";
    render();if(state.prayerNotifications)syncPrayerReminders();toast("تم تحديد موقع الهاتف");
  };
  window.onNativeLocationError=function(msg){toast(msg||"تعذر تحديد الموقع");};
  window.onNativePermissionResult=function(ok){if(!ok)toast("لم يُسمح بالإشعارات من إعدادات الهاتف");};
  window.onReminderScheduled=function(){};
  window.onReminderError=function(){toast("تعذر ضبط التذكير؛ تحقق من إعدادات الإشعارات");};
  window.onBackupSaved=function(){toast("تم حفظ النسخة الاحتياطية");};
  window.onExportSaved=function(){toast("تم حفظ تقرير CSV");};
  window.onExportError=function(msg){toast(msg||"تعذر حفظ التقرير");};
  window.onShareImageError=function(msg){toast(msg||"تعذرت مشاركة الصورة");};
  window.onAudioPlaybackError=function(){toast("تعذر تشغيل التلاوة؛ تحقق من الاتصال أو ملف التنزيل");};
  window.onAudioDownloadStarted=function(){toast("بدأ تنزيل التلاوة؛ انتظر اكتمال التنزيل");};
  window.onAudioDownloadError=function(msg){toast(msg||"تعذر تنزيل التلاوة");};
  window.onTimerError=function(){toast("تعذر ضبط مؤقّت التركيز");};
  window.onBackupError=function(msg){toast(msg);};
  window.onBackupLoaded=function(raw){
    try{
      var data=JSON.parse(raw);if(!data.state)throw new Error("bad");
      if(!confirm("ستُستبدل البيانات الحالية ببيانات النسخة. هل تريد المتابعة؟"))return;
      state=data.state;state.events=state.events||[];state.recentReads=state.recentReads||[];state.sectionReminders=state.sectionReminders||{quran:true,protection:true,remembrance:true,rizq:true};saveState();render();toast("تمت استعادة النسخة");
    }catch(e){toast("ملف النسخة غير صالح");}
  };
  window.handleBack=function(){
    if(immersive){immersive=false;if(window.SakinahNative)window.SakinahNative.setImmersive(false);render();return;}
    if(view==="audio-manager"){view="settings";render();return;}
    if(view==="recent"){view="home";render();return;}
    if(view==="focus"){view="home";render();return;}
    if(view==="recent"){view="home";render();return;}
    if(view==="audio"){if(window.SakinahNative)window.SakinahNative.stopAudio();view="adhkar";render();return;}
    if(selectedId){selectedId=null;render();return;}
    if(selectedSection){selectedSection=null;render();return;}
    if(view==="welcome")return;
    if(view!=="home"){view="home";render();return;}
  };
  if(!state.welcomeSeen)view="welcome";
  if(window.SakinahNative){
    window.SakinahNative.setQuietHours(state.quietEnabled,state.quietStart,state.quietEnd);
    if(state.remindersPaused){
      ["morning","evening","prayer-fajr","prayer-dhuhr","prayer-asr","prayer-maghrib","prayer-isha"].forEach(function(id){window.SakinahNative.cancelReminder(id);});
    }else{
      var savedSections=selectedReminderSections()||"الأذكار اليومية";
      if(state.morningReminder){
        var sm=state.morningTime.split(":");
        window.SakinahNative.scheduleDailyReminder("morning",Number(sm[0]),Number(sm[1]),
          "سكينة – أذكار الصباح","حان وقت ورد الصباح. أقسام وردك: "+savedSections+"."+resumeReminderText(),state.reminderSound,state.reminderVibration);
      } else window.SakinahNative.cancelReminder("morning");
      if(state.eveningReminder){
        var se=state.eveningTime.split(":");
        window.SakinahNative.scheduleDailyReminder("evening",Number(se[0]),Number(se[1]),
          "سكينة – أذكار المساء","حان وقت ورد المساء. أقسام وردك: "+savedSections+"."+resumeReminderText(),state.reminderSound,state.reminderVibration);
      } else window.SakinahNative.cancelReminder("evening");
      if(state.prayerNotifications)syncPrayerReminders();
    }
  }
  updateDates();setInterval(updateDates,60000);setInterval(tickFocus,1000);render();
})();
