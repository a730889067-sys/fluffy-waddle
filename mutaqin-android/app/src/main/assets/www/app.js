(()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch(_){return fallback}};
const store=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch(_){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let catalog={books:[],exams:[],questionBanks:[]};
let history=read('mutaqin-download-history',[]),sessions=read('mutaqin-focus-sessions',[]),distractions=read('mutaqin-distractions',[]),reviews=read('mutaqin-reviews',[]),reflections=read('mutaqin-reflections',[]);
let selectedPreset='25',timer=null,tickId=null,pendingReviewId=null,wakeLock=null;
const presets={'25':{focus:25,rest:5,label:'25 / 5'},'45':{focus:45,rest:10,label:'45 / 10'},'50':{focus:50,rest:10,label:'50 / 10'},'flow':{focus:0,rest:5,label:'مرن'}};
function safeUrl(v){try{const u=new URL(v);return u.protocol==='https:'&&['t.me','e-learning-moe.edu.ye'].includes(u.hostname)}catch(_){return false}}
function resourceCard(x,type){
 const url=String(x.url||'');if(!safeUrl(url))return '';
 const badge=x.edition||x.year||'ملف منشور',detail=x.note||x.coverage||x.year||'افتح المصدر للحصول على ملف PDF';
 const action=type==='book'?'فتح الكتاب وتنزيله':'فتح ملف الأسئلة أو النموذج';
 return '<article class="resource-card"><div class="resource-head"><div><b>'+esc(x.title)+'</b><span class="resource-sub">'+esc(x.subject||'')+'</span></div><span class="tag">'+esc(badge)+'</span></div><p>'+esc(detail)+'</p><div class="resource-foot"><small>'+esc(x.source||'مصدر تعليمي منشور')+'</small><a class="resource-action" href="'+esc(url)+'" data-source="'+esc(x.title)+'">'+action+' ↗</a></div></article>';
}
function renderBooks(q=''){
 const items=catalog.books.filter(x=>(x.title+' '+x.subject+' '+x.edition).toLowerCase().includes(q.toLowerCase()));
 $('#bookList').innerHTML=items.map(x=>resourceCard(x,'book')).join('')||'<div class="empty">لم أجد كتابًا بهذا الاسم.</div>';
 $('#bookCount').textContent=items.length+' كتاب';$('#homeBookCount').textContent=catalog.books.length+' كتاب/مصدر';
}
function allQuestionFiles(){return [...(catalog.exams||[]),...(catalog.questionBanks||[])];}
function populateExamSubjects(){
 const s=$('#examSubject');if(!s)return;const v=s.value;
 const names=[...new Set(allQuestionFiles().map(x=>x.subject).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
 s.innerHTML='<option value="">كل المواد</option>'+names.map(x=>'<option>'+esc(x)+'</option>').join('');if(names.includes(v))s.value=v;
}
function renderExams(q=''){
 const sub=$('#examSubject')?.value||'';
 const items=allQuestionFiles().filter(x=>(!sub||x.subject===sub)&&(x.title+' '+x.subject+' '+(x.year||'')+' '+(x.source||'')).toLowerCase().includes(q.toLowerCase()));
 $('#examList').innerHTML=items.map(x=>resourceCard(x,'exam')).join('')||'<div class="empty">لا توجد ملفات مطابقة. جرّب مادة أخرى.</div>';
 $('#examCount').textContent=items.length+' ملف';$('#homeExamCount').textContent=items.length+' ملفًا متاحًا';
}
function renderDownloads(){const el=$('#downloadList');if(!el)return;el.innerHTML=history.length?history.slice().reverse().map(x=>'<article class="resource-card"><b>'+esc(x.name)+'</b><p>فتحت المصدر في '+esc(x.time)+'</p></article>').join(''):'<div class="empty">لم تفتح أي مصدر بعد.</div>'}
function switchTab(id){$$('.tab').forEach(x=>x.classList.toggle('active',x.dataset.tab===id));$$('.view').forEach(x=>x.classList.toggle('active',x.id===id));if(id==='downloads')renderDownloads()}
$$('.tab').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
$$('[data-go]').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.go)));
$('#bookSearch')?.addEventListener('input',e=>renderBooks(e.target.value));
$('#examSearch')?.addEventListener('input',e=>renderExams(e.target.value));
$('#examSubject')?.addEventListener('change',()=>renderExams($('#examSearch').value));
document.addEventListener('click',e=>{const a=e.target.closest('a[data-source]');if(a){history.push({name:a.dataset.source,time:new Date().toLocaleString('ar-YE')});store('mutaqin-download-history',history)}});
$('#clearDownloads')?.addEventListener('click',()=>{history=[];store('mutaqin-download-history',history);renderDownloads()});
function norm(s){return String(s||'').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/[ؤئ]/g,'ء').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim()}
function detectSubject(q){const n=norm(q),pairs=[['الأحياء',['احياء','خلية','وراثة','نبات','حيوان']],['الفيزياء',['فيزياء','حركة','كهرباء','مغناطيس','ضوء']],['الكيمياء',['كيمياء','ذرة','رابطة','تفاعل']],['الرياضيات',['رياضيات','جبر','هندسة','تفاضل','تكامل','اعداد مركبة','احتمالات']],['اللغة العربية',['عربي','نحو','بلاغة','ادب']],['اللغة الإنجليزية',['انجليزي','english','grammar']],['التربية الإسلامية',['اسلامية','حديث','ايمان']],['القرآن الكريم',['قران','تجويد']]];for(const [s,terms] of pairs)if(terms.some(t=>n.includes(norm(t))))return s;return ''}
function showQuestionResults(){
 const q=$('#lessonQuery').value.trim(),chosen=$('#questionSubject').value,subject=chosen||detectSubject(q),out=$('#questionResults');
 if(!q&&!subject){out.innerHTML='<div class="empty">اكتب اسم الدرس أو اختر المادة أولًا.</div>';return;}
 const tokens=norm(q).split(' ').filter(t=>t.length>1&&!['درس','الوحدة','الثالث','الثانوي','مادة'].includes(t));
 let pool=(catalog.questionBanks||[]).filter(x=>!subject||x.subject===subject||x.subject==='مواد أدبية وإسلامية');
 let ranked=pool.map(x=>{const hay=norm([x.title,x.subject,x.coverage,...(x.topics||[])].join(' '));return {...x,_hits:tokens.filter(t=>hay.includes(t)).length}}).filter(x=>!tokens.length||x._hits>0).sort((a,b)=>b._hits-a._hits);
 const exact=ranked.length>0&&tokens.length>0;
 let results=ranked;
 if(!results.length&&subject)results=pool;
 if(!results.length&&subject)results=(catalog.exams||[]).filter(x=>x.subject===subject);
 const msg=exact?'<div class="result-note good">وجدت ملفات منشورة تطابق كلمات من اسم الدرس أو موضوعه.</div>':'<div class="result-note">لم أجد ملفًا مفهرسًا باسم الدرس نفسه. هذه أقرب بنوك الأسئلة والنماذج المنشورة للمادة؛ افتح الملف وابحث داخله عن عنوان الدرس. لا توجد أسئلة مولّدة.</div>';
 out.innerHTML=results.length?msg+results.map(x=>resourceCard(x,'exam')).join(''):'<div class="empty">لا توجد ملفات مفهرسة لهذه المادة حتى الآن. افتح قسم النماذج لرؤية كل المصادر المتاحة.</div>';
}
$('#findLessonQuestions')?.addEventListener('click',showQuestionResults);
$('#lessonQuery')?.addEventListener('keydown',e=>{if(e.key==='Enter')showQuestionResults()});
$('#questionSubject')?.addEventListener('change',()=>{if($('#lessonQuery').value.trim())showQuestionResults()});
fetch('catalog.json').then(r=>{if(!r.ok)throw new Error('catalog');return r.json()}).then(d=>{catalog=d;renderBooks();populateExamSubjects();renderExams();$('#net').textContent=navigator.onLine?'متصل':'دون اتصال'}).catch(()=>{$('#net').textContent='تعذر تحميل الفهرس';$('#bookList').innerHTML='<div class="empty">تعذر تحميل فهرس المحتوى.</div>'});
window.addEventListener('online',()=>$('#net').textContent='متصل');window.addEventListener('offline',()=>$('#net').textContent='دون اتصال');
window.addEventListener('mutaqin-android-back',()=>{const active=$('.view.active');if(active&&active.id!=='home')switchTab('home')});
function todayKey(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function datePlus(days){const d=new Date();d.setDate(d.getDate()+days);return d.toISOString().slice(0,10)}
function fmt(sec){sec=Math.max(0,Math.floor(sec));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
function ensureTimer(){if(!timer)timer={phase:'focus',running:false,mode:'25',duration:1500,remaining:1500,elapsed:0,startedAt:0,deadline:0};return timer}
function displayTimer(){const t=ensureTimer();let n=t.phase==='focus'&&t.mode==='flow'?(t.elapsed+(t.running?Math.floor((Date.now()-t.startedAt)/1000):0)):t.remaining;$('#timerDisplay').textContent=t.phase==='focus'&&t.mode==='flow'?fmt(n):fmt(t.remaining);$('#phaseLabel').textContent=t.phase==='focus'?'وقت التركيز':t.phase==='break'?'وقت الاستراحة':t.phase==='restFinished'?'انتهت الاستراحة':'اكتملت الجلسة';$('#startTimer').textContent=t.phase==='focus'&&t.running?'الجلسة تعمل':t.phase==='focus'&&t.elapsed>0?'متابعة التركيز':'ابدأ التركيز';$('#startTimer').disabled=t.running||t.phase==='break';$('#pauseTimer').disabled=!t.running;$('#endTimer').disabled=!t.running||t.phase!=='focus';$('#startBreak').hidden=t.phase!=='complete'&&t.phase!=='restFinished';$('#startBreak').textContent=t.phase==='restFinished'?'ابدأ جلسة جديدة':'ابدأ الاستراحة';}
function updateRing(){const t=ensureTimer();let pct=0;if(t.phase==='focus'&&t.mode==='flow')pct=(t.elapsed%3600)/36;else if(t.duration)pct=(1-(t.remaining/t.duration))*100;const deg=Math.max(0,Math.min(100,pct))*3.6;$('.timer-ring').style.setProperty('--timer-color',t.phase==='break'?'var(--rest)':'var(--focus)');$('.timer-ring').style.background='radial-gradient(circle at center,#fffefa 61%,transparent 63%),conic-gradient(var(--timer-color) '+deg+'deg,#dfe7e8 '+deg+'deg)'}
function redrawTimer(){displayTimer();updateRing()}
function startTick(){if(tickId)clearInterval(tickId);tickId=setInterval(()=>{const t=ensureTimer();if(!t.running)return;if(t.phase==='focus'&&t.mode==='flow'){redrawTimer();return}t.remaining=Math.max(0,Math.ceil((t.deadline-Date.now())/1000));if(t.remaining<=0){if(t.phase==='focus')finishFocus(true);else{t.running=false;t.phase='restFinished';$('#timerMessage').textContent='انتهت الاستراحة. ارجع إلى مهمة واحدة فقط.';redrawTimer();if(navigator.vibrate)navigator.vibrate([120,60,120])}}else redrawTimer()},250)}
function setPreset(p){if(timer&&timer.running)return;selectedPreset=p;$$('.preset').forEach(x=>x.classList.toggle('active',x.dataset.preset===p));const cfg=presets[p];timer={phase:'focus',running:false,mode:p,duration:cfg.focus*60,remaining:cfg.focus*60,elapsed:0,startedAt:0,deadline:0};$('#timerMessage').textContent=p==='flow'?'ابدأ عندما تكون مستعدًا، وأنهِ الجلسة عندما تحتاج إلى التوقف.':'ركز على مهمة واحدة حتى ينتهي الوقت، ثم خذ استراحة بعيدًا عن الشاشة.';redrawTimer()}
$$('.preset').forEach(b=>b.addEventListener('click',()=>setPreset(b.dataset.preset)));
async function acquireWakeLock(){try{if('wakeLock' in navigator)wakeLock=await navigator.wakeLock.request('screen')}catch(_){wakeLock=null}}
function releaseWakeLock(){try{if(wakeLock){wakeLock.release();wakeLock=null}}catch(_){}}
function startFocus(){const t=ensureTimer();if(t.running)return;if(t.phase!=='focus')setPreset(selectedPreset);if(!$('#taskInput').value.trim()){ $('#taskInput').focus();$('#timerMessage').textContent='اكتب المهمة أولًا، واجعلها محددة وقابلة للإنجاز.';return}if(t.elapsed===0&&t.mode!=='flow')t.remaining=t.duration;t.startedAt=Date.now();t.deadline=Date.now()+t.remaining*1000;t.running=true;$('#timerMessage').textContent='أحسنت. لا تنتقل إلى مهمة ثانية قبل إنهاء هذه الجلسة.';acquireWakeLock();startTick();redrawTimer()}
function pauseTimer(){const t=ensureTimer();if(!t.running)return;if(t.phase==='focus'&&t.mode==='flow')t.elapsed+=Math.floor((Date.now()-t.startedAt)/1000);else t.remaining=Math.max(0,Math.ceil((t.deadline-Date.now())/1000));t.running=false;releaseWakeLock();redrawTimer();$('#timerMessage').textContent='أوقفت المؤقت مؤقتًا. تابع عندما تصبح جاهزًا.'}
function finishFocus(auto){const t=ensureTimer();if(t.phase!=='focus')return;if(t.running){if(t.mode==='flow')t.elapsed+=Math.floor((Date.now()-t.startedAt)/1000);else t.remaining=Math.max(0,Math.ceil((t.deadline-Date.now())/1000));}t.running=false;releaseWakeLock();if(t.mode!=='flow'&&auto)t.remaining=0;let seconds=t.mode==='flow'?t.elapsed:t.duration-t.remaining;seconds=Math.max(0,seconds);if(seconds>=60){const row={task:$('#taskInput').value.trim(),seconds:seconds,date:todayKey(),at:Date.now()};sessions.push(row);store('mutaqin-focus-sessions',sessions);const topic=row.task;if(topic){const item={id:String(Date.now()),topic:topic,step:0,due:datePlus(1),created:todayKey(),notes:''};reviews.push(item);pendingReviewId=item.id;store('mutaqin-reviews',reviews)}}t.phase='complete';$('#reflectionPanel').hidden=false;$('#recallInput').value='';$('#reviewInput').value='';$('#timerMessage').textContent=seconds>=60?'اكتملت الجلسة. حاول الآن استرجاع ما تعلمته قبل فتح الكتاب.':'انتهت الجلسة. يمكنك بدء جلسة جديدة عندما تكون مستعدًا.';$('#reflectionPanel').scrollIntoView({behavior:'smooth',block:'start'});redrawTimer();renderStats();renderReviews();if(navigator.vibrate)navigator.vibrate([120,80,180])}
function startBreak(){const t=ensureTimer();if(t.running)return;if(t.phase==='restFinished'||t.phase==='complete'){if(t.phase==='restFinished'){setPreset(selectedPreset);$('#timerMessage').textContent='جلسة جديدة جاهزة. حدد مهمتك التالية.';return}t.phase='break';t.mode='break';t.duration=(presets[selectedPreset].rest||5)*60;t.remaining=t.duration;t.elapsed=0;t.deadline=Date.now()+t.remaining*1000;t.running=true;startTick();redrawTimer();$('#timerMessage').textContent='استراحة قصيرة: تحرك واشرب ماء، وحاول عدم فتح مواقع التواصل.';return}if(t.phase==='break')return}
$('#startTimer').addEventListener('click',startFocus);$('#pauseTimer').addEventListener('click',pauseTimer);$('#endTimer').addEventListener('click',()=>finishFocus(false));$('#startBreak').addEventListener('click',startBreak);
$('#saveReflection').addEventListener('click',()=>{const data={task:$('#taskInput').value.trim(),recall:$('#recallInput').value.trim(),next:$('#reviewInput').value.trim(),at:Date.now()};reflections.push(data);store('mutaqin-reflections',reflections);const r=reviews.find(x=>x.id===pendingReviewId);if(r){r.notes=data.next||data.recall;store('mutaqin-reviews',reviews)}$('#reflectionPanel').hidden=true;$('#timerMessage').textContent='حُفظت ملاحظتك. موعد مراجعة الموضوع يظهر في القائمة أدناه.';renderReviews()});
$('#skipReflection').addEventListener('click',()=>{$('#reflectionPanel').hidden=true});
function renderStats(){const key=todayKey(),today=sessions.filter(x=>x.date===key),sec=today.reduce((a,x)=>a+x.seconds,0),mins=Math.floor(sec/60),goal=Math.max(15,Number($('#dailyGoal').value)||120);$('#todayMinutes').textContent=mins;$('#todaySessions').textContent=today.length;$('#totalSessions').textContent=sessions.length;$('#goalProgress').style.width=Math.min(100,mins/goal*100)+'%';$('#goalCaption').textContent=mins>=goal?'أكملت هدف اليوم. ممتاز، حافظ على الراحة والنوم.':'باقي '+Math.max(0,goal-mins)+' دقيقة للوصول إلى هدفك اليومي.';$('#dailyGoal').value=goal}
$('#dailyGoal').addEventListener('change',()=>{renderStats();store('mutaqin-daily-goal',Number($('#dailyGoal').value))});
function renderDistractions(){const el=$('#distractionList');el.innerHTML=distractions.length?distractions.map((x,i)=>'<li><span>'+esc(x)+'</span><button data-remove-distraction="'+i+'">تم</button></li>').join(''):'<li class="muted">لا توجد مشتتات مسجلة.</li>'}
$('#addDistraction').addEventListener('click',()=>{const v=$('#distractionInput').value.trim();if(!v)return;distractions.push(v);store('mutaqin-distractions',distractions);$('#distractionInput').value='';renderDistractions()});
$('#distractionInput').addEventListener('keydown',e=>{if(e.key==='Enter')$('#addDistraction').click()});
$('#distractionList').addEventListener('click',e=>{const b=e.target.closest('[data-remove-distraction]');if(!b)return;distractions.splice(Number(b.dataset.removeDistraction),1);store('mutaqin-distractions',distractions);renderDistractions()});
function renderReviews(){const el=$('#reviewList');const today=todayKey();el.innerHTML=reviews.length?reviews.slice().sort((a,b)=>a.due.localeCompare(b.due)).map(x=>{const due=x.due<=today;return '<div class="review-row"><div><b>'+esc(x.topic)+'</b><small>'+(due?'مستحق للمراجعة الآن':'موعد المراجعة: '+esc(x.due))+' · المرحلة '+(x.step+1)+'/5</small></div><button class="review-action" data-review="'+esc(x.id)+'" '+(due?'':'disabled')+'>تمت المراجعة</button></div>'}).join(''):'<div class="empty">أضف موضوعًا أو أكمل جلسة تركيز ليظهر موعد المراجعة هنا.</div>'}
$('#addReview').addEventListener('click',()=>{const v=$('#reviewTopic').value.trim();if(!v)return;reviews.push({id:String(Date.now()),topic:v,step:0,due:datePlus(1),created:todayKey(),notes:''});store('mutaqin-reviews',reviews);$('#reviewTopic').value='';renderReviews()});
$('#reviewTopic').addEventListener('keydown',e=>{if(e.key==='Enter')$('#addReview').click()});
$('#reviewList').addEventListener('click',e=>{const b=e.target.closest('[data-review]');if(!b)return;const r=reviews.find(x=>x.id===b.dataset.review);if(!r||r.due>todayKey())return;r.step++;const intervals=[1,3,7,14,30];if(r.step>=intervals.length){reviews=reviews.filter(x=>x.id!==r.id)}else r.due=datePlus(intervals[r.step]);store('mutaqin-reviews',reviews);renderReviews()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&ensureTimer().running)redrawTimer()});
const savedGoal=read('mutaqin-daily-goal',120);$('#dailyGoal').value=savedGoal;
renderStats();renderDistractions();renderReviews();setPreset('25');redrawTimer();
})();