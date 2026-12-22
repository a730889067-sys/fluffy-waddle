(function () {
  "use strict";
  var STORE_KEY = "sakinah_state_v1";
  var state = loadState();
  var view = "home";
  var selectedId = null;
  var selectedSection = null;
  var toastTimer = null;

  function loadState() {
    try {
      var v = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      return {
        counts: v.counts || {}, favorites: v.favorites || [], daily: v.daily || {},
        tasbih: v.tasbih || 0, tasbihTarget: v.tasbihTarget || 100,
        theme: v.theme || "navy", textScale: v.textScale || 1,
        morningReminder: v.morningReminder || false, eveningReminder: v.eveningReminder || false,
        morningTime: v.morningTime || "07:00", eveningTime: v.eveningTime || "17:00",
        lastRead: v.lastRead || null, city: v.city || "لم يُحدد بعد", location: v.location || null
      };
    } catch (e) { return {counts:{},favorites:[],daily:{},tasbih:0,tasbihTarget:100,theme:"navy",textScale:1,morningReminder:false,eveningReminder:false,morningTime:"07:00",eveningTime:"17:00",lastRead:null,city:"لم يُحدد بعد",location:null}; }
  }
  function saveState() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  function todayKey() { var d = new Date(); return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate(); }
  function addDaily(n) { var k=todayKey(); state.daily[k]=(state.daily[k]||0)+n; saveState(); }
  function itemById(id) { return window.ADHKAR.find(function (x) { return x.id===id; }); }
  function esc(s) { return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
  function toast(message) {
    var el=document.getElementById("toast"); el.textContent=message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer=setTimeout(function(){el.classList.remove("show");},2200);
  }
  function applyTheme() {
    document.body.classList.remove("theme-light","theme-sage","theme-sand");
    if(state.theme==="light") document.body.classList.add("theme-light");
    if(state.theme==="sage") document.body.classList.add("theme-sage");
    if(state.theme==="sand") document.body.classList.add("theme-sand");
    document.documentElement.style.setProperty("--text-scale",state.textScale);
  }
  function updateDates() {
    var now=new Date();
    document.getElementById("gregorian-date").textContent=new Intl.DateTimeFormat("ar-YE",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(now);
    var hijri="—";
    try {
      hijri=new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura",{day:"numeric",month:"long",year:"numeric"}).format(now);
    } catch(e) {
      try { hijri=new Intl.DateTimeFormat("ar-SA-u-ca-islamic",{day:"numeric",month:"long",year:"numeric"}).format(now); } catch(e2) { hijri="غير متاح في هذا الجهاز"; }
    }
    document.getElementById("hijri-date").textContent=hijri+" هـ";
  }
  function navActive(name) {
    document.querySelectorAll("[data-nav]").forEach(function(b){b.classList.toggle("active",b.getAttribute("data-nav")===name);});
  }
  function setView(next) { view=next; selectedId=null; selectedSection=null; render(); }
  function sectionCard(s) {
    return '<button class="section-card" data-section="'+s.id+'"><span class="symbol">'+s.icon+'</span><strong>'+esc(s.title)+'</strong><small>'+esc(s.subtitle)+'</small></button>';
  }
  function rowCard(x,i) {
    var count=state.counts[x.id]||0;
    return '<button class="adhkar-row" data-open="'+x.id+'"><span class="adhkar-index">'+String(i+1).padStart(2,"0")+'</span><span class="adhkar-info"><strong>'+esc(x.title)+'</strong><small>'+esc(x.time)+' · '+count+' قراءة محفوظة</small></span><span class="arrow">‹</span></button>';
  }
  function renderHome() {
    var today=state.daily[todayKey()]||0;
    var html='<section class="hero"><span class="eyebrow">مساحتك اليومية للذكر</span><h1>وَاذْكُرُوا اللَّهَ كَثِيرًا</h1><p>لحظات هادئة مع الأذكار والتحصين، واحفظ وردك وعددك لتعود إليه في أي وقت.</p><button class="primary-btn" data-nav="adhkar">ابدأ الأذكار ←</button></section>';
    html+='<div class="section-heading"><h2>أقسام الأذكار</h2><span>المحتوى من ملفك الأصلي</span></div><div class="grid-cards">'+window.SECTIONS.map(sectionCard).join("")+'</div>';
    html+='<div class="section-heading"><h2>إنجاز اليوم</h2><span>محفوظ على جهازك</span></div><div class="stat-grid"><div class="stat-card"><strong>'+today+'</strong><span>مرات الذكر اليوم</span></div><div class="stat-card"><strong>'+state.favorites.length+'</strong><span>الأذكار المفضلة</span></div></div>';
    if(state.lastRead){var last=itemById(state.lastRead);if(last) html+='<div class="section-heading"><h2>متابعة قراءتك</h2></div><button class="adhkar-row" data-open="'+last.id+'"><span class="adhkar-index">↻</span><span class="adhkar-info"><strong>'+esc(last.title)+'</strong><small>العودة إلى آخر ذكر فتحته</small></span><span class="arrow">‹</span></button>';}
    return html;
  }
  function renderAdhkar() {
    if(selectedSection){
      var section=window.SECTIONS.find(function(s){return s.id===selectedSection;});
      var arr=window.ADHKAR.filter(function(x){return x.section===selectedSection;});
      return '<div class="back-row"><button data-action="back">← رجوع</button><h2>'+esc(section.title)+'</h2></div><div class="list-stack">'+arr.map(function(x,i){return rowCard(x,i);}).join("")+'</div>';
    }
    return '<div class="section-heading"><h2>مكتبة الأذكار</h2><span>'+window.ADHKAR.length+' ذكرًا ودعاءً</span></div><div class="grid-cards">'+window.SECTIONS.map(sectionCard).join("")+'</div><div class="section-heading"><h2>كل الأذكار</h2><span>مرتبة حسب الملف</span></div><div class="list-stack">'+window.ADHKAR.map(rowCard).join("")+'</div>';
  }
  function countFor(id){return state.counts[id]||0;}
  function progressFor(x){var t=Math.max(1,Number(x.target)||1);return Math.min(100,Math.round(countFor(x.id)/t*100));}
  function renderDetail() {
    var x=itemById(selectedId); if(!x){view="adhkar";return renderAdhkar();}
    var count=countFor(x.id), target=Math.max(1,Number(x.target)||1), progress=progressFor(x);
    var fav=state.favorites.indexOf(x.id)>=0;
    var html='<div class="back-row"><button data-action="back">← رجوع</button><h2>قراءة الذكر</h2></div>';
    html+='<section class="detail-card"><div class="detail-top"><h1>'+esc(x.title)+'</h1><span class="pill">'+esc(x.time)+'</span></div>';
    html+='<div class="dhikr-text">'+esc(x.text)+'</div>';
    if(x.reference) html+='<div class="reference">'+esc(x.reference)+'</div>';
    if(x.explanation) html+='<div class="note"><strong>المعنى المختصر:</strong> '+esc(x.explanation)+'</div>';
    if(x.note) html+='<div class="note">'+esc(x.note)+'</div>';
    html+='<div class="counter-box"><div class="counter-number">'+count+'</div><div class="progress-track"><div class="progress-fill" style="width:'+progress+'%"></div></div><div class="counter-meta">الهدف: '+target+' · المتبقي: '+Math.max(0,target-count)+' · '+progress+'%</div>';
    html+='<button class="tap-count" data-action="increment" data-id="'+x.id+'">اضغط للتسبيح</button>';
    html+='<div class="actions-row"><button class="secondary-btn" data-action="undo" data-id="'+x.id+'">تراجع</button><button class="quiet-btn" data-action="reset" data-id="'+x.id+'">إعادة العد</button></div></div>';
    html+='<div class="actions-row"><button class="quiet-btn" data-action="favorite" data-id="'+x.id+'">'+(fav?"★ إزالة من المفضلة":"☆ أضف للمفضلة")+'</button><button class="quiet-btn" data-action="share" data-id="'+x.id+'">مشاركة الذكر</button><button class="quiet-btn" data-action="audio">الصوت</button></div></section>';
    return html;
  }
  function renderTasbih() {
    var n=state.tasbih,t=Math.max(1,state.tasbihTarget),pct=Math.min(100,Math.round(n/t*100));
    return '<div class="section-heading"><h2>المسبحة الإلكترونية</h2><span>يُحفظ العد تلقائيًا</span></div><section class="detail-card"><div class="detail-top"><h1>سُبْحَانَ اللَّهِ وَبِحَمْدِهِ</h1><span class="pill">مسبحتك</span></div><div class="counter-box"><div class="counter-number">'+n+'</div><div class="progress-track"><div class="progress-fill" style="width:'+pct+'%"></div></div><div class="counter-meta">الهدف '+t+' · المتبقي '+Math.max(0,t-n)+'</div><button class="tap-count" data-action="tasbih-increment">اضغط للتسبيح</button><div class="actions-row"><button class="secondary-btn" data-action="tasbih-undo">تراجع</button><button class="quiet-btn" data-action="tasbih-reset">تصفير</button></div><div class="setting-row"><strong>الهدف</strong><select id="tasbih-target"><option value="33" '+(t===33?"selected":"")+'>33</option><option value="100" '+(t===100?"selected":"")+'>100</option><option value="300" '+(t===300?"selected":"")+'>300</option><option value="1000" '+(t===1000?"selected":"")+'>1000</option></select></div></div></section>';
  }
  function renderStats() {
    var total=Object.keys(state.counts).reduce(function(sum,k){return sum+(state.counts[k]||0);},0);
    var today=state.daily[todayKey()]||0;
    var keys=Object.keys(state.daily).sort();
    var days=keys.filter(function(k){return state.daily[k]>0;}).length;
    var last7=keys.slice(-7).reduce(function(sum,k){return sum+state.daily[k];},0);
    var best=keys.reduce(function(m,k){return Math.max(m,state.daily[k]||0);},0);
    return '<div class="section-heading"><h2>إحصاءاتي</h2><span>كل البيانات محفوظة محليًا</span></div><div class="stat-grid"><div class="stat-card"><strong>'+total+'</strong><span>إجمالي عدادات الأذكار</span></div><div class="stat-card"><strong>'+today+'</strong><span>إنجاز اليوم</span></div><div class="stat-card"><strong>'+days+'</strong><span>أيام سجلت فيها ذكرًا</span></div><div class="stat-card"><strong>'+best+'</strong><span>أفضل إنجاز في يوم</span></div></div><div class="simple-panel" style="margin-top:12px"><h3>آخر سبعة أيام</h3><p>مجموع ما سُجل خلال آخر سبعة أيام محفوظة: <strong style="color:var(--gold-soft)">'+last7+'</strong> مرة.</p></div><div class="simple-panel"><h3>المفضلة</h3><p>'+state.favorites.length+' أذكار محفوظة في قائمة المفضلة.</p><button class="secondary-btn" style="margin-top:12px" data-action="show-favorites">فتح المفضلة</button></div>';
  }
  function renderFavorites() {
    var a=window.ADHKAR.filter(function(x){return state.favorites.indexOf(x.id)>=0;});
    return '<div class="back-row"><button data-action="back">← رجوع</button><h2>الأذكار المفضلة</h2></div>'+(a.length?'<div class="list-stack">'+a.map(rowCard).join("")+'</div>':'<div class="empty-state">لم تضف أي ذكر إلى المفضلة بعد.</div>');
  }
  function renderSettings() {
    return '<div class="section-heading"><h2>الإعدادات</h2><span>تخصيص سكينة</span></div><section class="simple-panel"><h3>المظهر</h3><div class="setting-row"><div><strong>ألوان التطبيق</strong><small>متناسقة مع الهوية الكحلية والذهبية</small></div><select id="theme-select"><option value="navy" '+(state.theme==="navy"?"selected":"")+'>كحلي وذهبي</option><option value="light" '+(state.theme==="light"?"selected":"")+'>فاتح وعاجي</option><option value="sage" '+(state.theme==="sage"?"selected":"")+'>أخضر هادئ</option><option value="sand" '+(state.theme==="sand"?"selected":"")+'>رملي</option></select></div><div class="setting-row"><div><strong>حجم خط الذكر</strong><small>التكبير مناسب للقراءة</small></div><input id="font-size" type="range" min="0.85" max="1.4" step="0.05" value="'+state.textScale+'"></div></section>';
  }
  function renderSettingsMore() {
    var html='<section class="simple-panel"><h3>التذكيرات اليومية</h3><div class="setting-row"><div><strong>تذكير الصباح</strong><small>إشعار محلي دون إنترنت</small></div><input id="morning-toggle" type="checkbox" '+(state.morningReminder?"checked":"")+'></div><div class="setting-row"><div><strong>وقت الصباح</strong></div><input id="morning-time" type="time" value="'+state.morningTime+'"></div><div class="setting-row"><div><strong>تذكير المساء</strong><small>إشعار محلي دون إنترنت</small></div><input id="evening-toggle" type="checkbox" '+(state.eveningReminder?"checked":"")+'></div><div class="setting-row"><div><strong>وقت المساء</strong></div><input id="evening-time" type="time" value="'+state.eveningTime+'"></div><button class="primary-btn" style="width:100%;margin-top:12px" data-action="save-reminders">حفظ مواعيد التذكير</button></section>';
    html+='<section class="simple-panel"><h3>الموقع</h3><div class="setting-row"><div><strong>المدينة / الموقع</strong><small id="location-label">'+esc(state.city)+'</small></div><button class="secondary-btn" data-action="location">تحديد GPS</button></div><p>إذن الموقع اختياري. عند رفضه يمكنك الاعتماد على اختيار المدينة يدويًا في إصدار لاحق.</p></section>';
    html+='<section class="simple-panel"><h3>النسخ الاحتياطي المحلي</h3><p>صدّر عداداتك ومفضلاتك وإعداداتك إلى ملف JSON على الهاتف، أو استعد نسخة سابقة.</p><div class="actions-row"><button class="secondary-btn" data-action="backup">إنشاء نسخة</button><button class="quiet-btn" data-action="restore">استعادة نسخة</button></div></section>';
    html+='<section class="simple-panel"><h3>الصوت والتلاوات</h3><p>لم تُضمّن تلاوات في هذه النسخة حتى يُتحقق من إذن إعادة توزيع التسجيل داخل التطبيق. لن يعمل زر صوت وهمي ولن تُستخدم تسجيلات بلا ترخيص واضح.</p></section>';
    html+='<section class="simple-panel"><h3>الخصوصية ومعلومات التطبيق</h3><p>لا يتطلب حسابًا، ولا يحتوي إعلانات، ولا يطلب اتصالًا بالإنترنت في الوظائف الأساسية. تُحفظ بياناتك داخل الهاتف.</p><p style="margin-top:8px">المحتوى: '+esc(window.APP_META.source)+'.</p></section>';
    return html;
  }
  function render() {
    applyTheme();
    var screen=document.getElementById("screen"),html="";
    if(view==="home"){navActive("home");html=renderHome();}
    else if(view==="adhkar"){navActive("adhkar");html=selectedId?renderDetail():renderAdhkar();}
    else if(view==="tasbih"){navActive("tasbih");html=renderTasbih();}
    else if(view==="stats"){navActive("stats");html=renderStats();}
    else if(view==="settings"){navActive("settings");html=renderSettings()+renderSettingsMore();}
    else if(view==="favorites"){navActive("stats");html=renderFavorites();}
    screen.innerHTML=html;
  }
  function openItem(id) { selectedId=id; selectedSection=null; state.lastRead=id; saveState(); view="adhkar"; render(); window.scrollTo(0,0); }
  function increment(id) {
    var x=itemById(id);if(!x)return;
    state.counts[id]=(state.counts[id]||0)+1;addDaily(1);saveState();
    if(window.SakinahNative && window.SakinahNative.vibrate) window.SakinahNative.vibrate(24);
    render();
    if(state.counts[id]===x.target) toast("أحسنت، أكملت العدد المحدد");
  }
  function resetCounter(id) {
    if(!confirm("هل تريد تصفير عداد هذا الذكر؟"))return;
    state.counts[id]=0;saveState();render();toast("تم تصفير العداد");
  }
  function onClick(e) {
    var nav=e.target.closest("[data-nav]");if(nav){setView(nav.dataset.nav);return;}
    var sec=e.target.closest("[data-section]");if(sec){selectedSection=sec.dataset.section;view="adhkar";render();return;}
    var op=e.target.closest("[data-open]");if(op){openItem(op.dataset.open);return;}
    var a=e.target.closest("[data-action]");if(!a)return;
    var action=a.dataset.action,id=a.dataset.id;
    if(action==="open-settings"){setView("settings");return;}
    if(action==="back"){if(selectedId){selectedId=null;}else if(selectedSection){selectedSection=null;view="adhkar";}else{view="home";}render();return;}
    if(action==="increment"){increment(id);return;}
    if(action==="undo"){state.counts[id]=Math.max(0,(state.counts[id]||0)-1);saveState();render();toast("تم التراجع");return;}
    if(action==="reset"){resetCounter(id);return;}
    if(action==="favorite"){var i=state.favorites.indexOf(id);if(i>=0)state.favorites.splice(i,1);else state.favorites.push(id);saveState();render();toast(i>=0?"أزيل من المفضلة":"أضيف إلى المفضلة");return;}
    if(action==="share"){var x=itemById(id);if(x&&window.SakinahNative)window.SakinahNative.shareText(x.title,x.title+"\n\n"+x.text);else toast("المشاركة غير متاحة هنا");return;}
    if(action==="audio"){toast("لا توجد تسجيلات بترخيص إعادة توزيع مؤكد في هذه النسخة");return;}
    if(action==="tasbih-increment"){state.tasbih++;addDaily(1);saveState();render();if(state.tasbih===state.tasbihTarget)toast("أكملت هدف المسبحة");return;}
    if(action==="tasbih-undo"){state.tasbih=Math.max(0,state.tasbih-1);saveState();render();return;}
    if(action==="tasbih-reset"){if(confirm("هل تريد تصفير المسبحة؟")){state.tasbih=0;saveState();render();}return;}
    if(action==="show-favorites"){view="favorites";render();return;}
    if(action==="save-reminders"){saveReminders();return;}
    if(action==="location"){if(window.SakinahNative)window.SakinahNative.requestLocation();else toast("تحديد الموقع متاح داخل التطبيق المثبت");return;}
    if(action==="backup"){if(window.SakinahNative)window.SakinahNative.createBackup(JSON.stringify({version:1,exportedAt:new Date().toISOString(),state:state}));else toast("النسخ المحلي متاح داخل APK");return;}
    if(action==="restore"){if(window.SakinahNative)window.SakinahNative.openBackup();else toast("الاستعادة متاحة داخل APK");return;}
  }
  function saveReminders() {
    var mt=document.getElementById("morning-time").value||"07:00";
    var et=document.getElementById("evening-time").value||"17:00";
    var m=document.getElementById("morning-toggle").checked,e=document.getElementById("evening-toggle").checked;
    state.morningTime=mt;state.eveningTime=et;state.morningReminder=m;state.eveningReminder=e;saveState();
    if(!window.SakinahNative){toast("تم حفظ الإعدادات");return;}
    window.SakinahNative.requestNotifications();
    if(m){var p=mt.split(":");window.SakinahNative.scheduleDailyReminder("morning",Number(p[0]),Number(p[1]),"سكينة – أذكار الصباح","حان وقت ورد الصباح. افتح سكينة وابدأ ذكرك.");}else window.SakinahNative.cancelReminder("morning");
    if(e){var q=et.split(":");window.SakinahNative.scheduleDailyReminder("evening",Number(q[0]),Number(q[1]),"سكينة – أذكار المساء","حان وقت ورد المساء. افتح سكينة وابدأ ذكرك.");}else window.SakinahNative.cancelReminder("evening");
    toast("تم حفظ مواعيد التذكير");
  }
  document.addEventListener("click",onClick);
  document.addEventListener("change",function(e){
    if(e.target.id==="theme-select"){state.theme=e.target.value;saveState();render();}
    if(e.target.id==="font-size"){state.textScale=Number(e.target.value);saveState();applyTheme();}
    if(e.target.id==="tasbih-target"){state.tasbihTarget=Number(e.target.value);saveState();render();}
  });
  window.onNativeLocation=function(lat,lon){
    state.location={lat:lat,lon:lon};state.city="تم تحديد الإحداثيات";saveState();
    var el=document.getElementById("location-label");if(el)el.textContent=state.city+" ("+Number(lat).toFixed(3)+", "+Number(lon).toFixed(3)+")";
    toast("تم تحديد موقع الهاتف");
  };
  window.onNativeLocationError=function(msg){toast(msg||"تعذر تحديد الموقع");};
  window.onNativePermissionResult=function(ok){if(!ok)toast("لم يُسمح بالإشعارات من إعدادات الهاتف");};
  window.onReminderScheduled=function(){};
  window.onReminderError=function(){toast("تعذر ضبط التذكير؛ تحقق من إعدادات الإشعارات");};
  window.onBackupSaved=function(){toast("تم حفظ النسخة الاحتياطية");};
  window.onBackupError=function(msg){toast(msg);};
  window.onBackupLoaded=function(raw){
    try{
      var data=JSON.parse(raw);if(!data.state)throw new Error("bad");
      if(!confirm("ستُستبدل البيانات الحالية ببيانات النسخة. هل تريد المتابعة؟"))return;
      state=data.state;saveState();render();toast("تمت استعادة النسخة");
    }catch(e){toast("ملف النسخة غير صالح");}
  };
  window.handleBack=function(){
    if(selectedId){selectedId=null;render();return;}
    if(selectedSection){selectedSection=null;render();return;}
    if(view!=="home"){view="home";render();return;}
  };
  updateDates();setInterval(updateDates,60000);render();
})();
