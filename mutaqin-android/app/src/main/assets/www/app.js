(()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch(_){return fallback}};
const store=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch(_){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let catalog={books:[],exams:[],questionBanks:[],bookQuestions:[],bookLessons:[],laws:[],lawTopics:[]};
let history=read('mutaqin-download-history',[]),sessions=read('mutaqin-focus-sessions',[]),distractions=read('mutaqin-distractions',[]),reviews=read('mutaqin-reviews',[]),reflections=read('mutaqin-reflections',[]);
let selectedPreset='25',timer=null,tickId=null,pendingReviewId=null,wakeLock=null,currentQuestion=null;
let planDraft=read('mutaqin-plan-draft',[]),studyPlan=read('mutaqin-study-plan',null);
let activePractice=null,memoryPlanProgress=read('mutaqin-memory-plan-progress',{}),practiceSubject='';
const memoryPlans=[
 {id:'retrieval',title:'خطة الاسترجاع النشط',evidence:'دليل قوي',description:'تسترجع المعلومات من الذاكرة قبل فتح الكتاب للتحقق منها.',steps:['اقرأ درسًا واحدًا بتركيز لمدة 15–20 دقيقة.','أغلق الكتاب واكتب من ذاكرتك أهم الأفكار والقوانين.','افتح الكتاب وصحح النواقص.','أجب عن أسئلة الدرس دون النظر إلى الحل.','أعد الاسترجاع بعد يوم ثم 3 أيام ثم 7 أيام.']},
 {id:'spacing',title:'خطة المراجعة المتباعدة',evidence:'دليل قوي',description:'توزع مراجعة الدرس على أيام بدل ضغطها في جلسة واحدة.',steps:['في يوم التعلم: استرجاع سريع بعد إنهاء الدرس.','بعد يوم واحد: أجب من الذاكرة عن أسئلة الدرس.','بعد 3 أيام: حل الأسئلة دون قراءة الملخص أولًا.','بعد 7 أيام: اختبر نفسك في الدرس كاملًا.','بعد 14 يومًا ثم 30 يومًا: راجع النقاط التي أخطأت فيها فقط.']},
 {id:'interleave',title:'خطة خلط المسائل',evidence:'دليل متوسط ومشروط',description:'مناسبة خصوصًا للرياضيات والفيزياء بعد فهم أساس كل نوع من المسائل.',steps:['تعلم طريقة حل النوع الأول من المسائل وتأكد أنك فهمتها.','راجع نوعًا ثانيًا من المسائل ثم نوعًا ثالثًا.','اخلط 3 أنواع من المسائل بدل حل نوع واحد طوال الجلسة.','قبل الحل، حدد بنفسك القانون أو الطريقة المناسبة.','راجع الإجابة وصحح سبب الخطأ، ثم أعد المسألة بعد يومين.']},
 {id:'self-explain',title:'خطة شرح الحل لنفسك',evidence:'دليل متوسط ومساعد',description:'تساعد على فهم خطوات الحل بدل حفظ النتيجة فقط.',steps:['اختر مثالًا محلولًا من الكتاب.','غطِّ خطوة الحل التالية وحاول توقعها.','اشرح بصوتك لماذا استُخدمت هذه الخطوة.','قارن شرحك بالكتاب وصحح أي فجوة.','أعد حل المثال دون النظر إليه في اليوم التالي.']}
];
if(!memoryPlanProgress||typeof memoryPlanProgress!=='object')memoryPlanProgress={};
if(!Array.isArray(planDraft))planDraft=[];
const presets={'25':{focus:25,rest:5,label:'25 / 5'},'45':{focus:45,rest:10,label:'45 / 10'},'50':{focus:50,rest:10,label:'50 / 10'},'flow':{focus:0,rest:5,label:'مرن'}};
function safeUrl(v){try{return new URL(v).protocol==='https:'}catch(_){return false}}
function openSource(url,title){
 if(!safeUrl(url))return;
 if(window.MutaqinAndroid&&MutaqinAndroid.openSource)MutaqinAndroid.openSource(url,title||'مصدر تعليمي');
 else window.open(url,'_blank','noopener');
}
function resourceCard(x,type){
 const url=String(x.url||'');if(!safeUrl(url))return '';
 const badge=x.edition||x.year||'ملف منشور',detail=x.questionCount?('نموذج '+(x.assessmentFormat||'اختبار')+' · '+x.questionCount+' سؤالًا'):(x.note||x.coverage||x.year||'افتح مصدر الملف'),source=x.assetSource||x.source||'مصدر تعليمي';
 const embedded=typeof x.assetPath==='string'&&x.assetPath.startsWith('www/library/')&&!x.assetPath.includes('..');
 const download=embedded
  ?'<button class="resource-action primary-action" data-open-bundled="'+esc(x.assetPath)+'" data-bundled-title="'+esc(x.title)+'">'+(type==='book'?'قراءة الكتاب دون إنترنت':'فتح النموذج داخل التطبيق')+'</button>'
  :x.downloadUrl&&safeUrl(x.downloadUrl)
   ?'<button class="resource-action primary-action" data-download-url="'+esc(x.downloadUrl)+'" data-download-title="'+esc(x.title)+'.pdf" data-download-referer="'+esc(x.downloadPage||url)+'">تنزيل PDF</button>'
   :'<button class="resource-action primary-action" data-open-source="'+esc(url)+'" data-source-title="'+esc(x.title)+'">تنزيل PDF من المصدر</button>';
 return '<article class="resource-card"><div class="resource-head"><div><b>'+esc(x.title)+'</b><span class="resource-sub">'+esc(x.subject||'')+'</span></div><span class="tag">'+esc(badge)+'</span></div><p>'+esc(detail)+'</p><div class="resource-foot"><small>'+esc(source)+'</small><div class="resource-actions">'+download+'<button class="resource-action" data-open-source="'+esc(url)+'" data-source-title="'+esc(x.title)+'">المصدر</button></div></div>'+(x.downloadSource?'<small class="source-note">'+esc(x.downloadSource)+'</small>':'')+'</article>';
}
function renderBooks(q=''){
 const items=catalog.books.filter(x=>(x.title+' '+x.subject+' '+x.edition).toLowerCase().includes(q.toLowerCase()));
 $('#bookList').innerHTML=items.map(x=>resourceCard(x,'book')).join('')||'<div class="empty">لم أجد كتابًا بهذا الاسم.</div>';
 $('#bookCount').textContent=items.length+' كتاب';$('#homeBookCount').textContent=catalog.books.length+' كتاب/مصدر';
}
function allQuestionFiles(){return [...(catalog.exams||[]),...(catalog.questionBanks||[])];}
function populateExamSubjects(){const s=$('#examSubject');if(!s)return;const v=s.value;const names=[...new Set(allQuestionFiles().map(x=>x.subject).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));s.innerHTML='<option value="">كل المواد</option>'+names.map(x=>'<option>'+esc(x)+'</option>').join('');if(names.includes(v))s.value=v}
function renderExams(q=''){
 const sub=$('#examSubject')?.value||'',items=allQuestionFiles().filter(x=>(!sub||x.subject===sub)&&(x.title+' '+x.subject+' '+(x.year||'')+' '+(x.source||'')).toLowerCase().includes(q.toLowerCase()));
 $('#examList').innerHTML=items.map(x=>resourceCard(x,'exam')).join('')||'<div class="empty">لا توجد ملفات مطابقة. جرّب مادة أخرى.</div>';
 $('#examCount').textContent=items.length+' ملف';$('#homeExamCount').textContent=allQuestionFiles().length+' ملفًا';
}
function formatBytes(n){if(!n||n<0)return 'الحجم غير معروف';if(n<1024)return n+' بايت';if(n<1048576)return (n/1024).toFixed(1)+' كيلوبايت';return (n/1048576).toFixed(1)+' ميجابايت'}
function getNativeDownloads(){try{if(window.MutaqinAndroid&&MutaqinAndroid.getDownloadsSnapshot)return JSON.parse(MutaqinAndroid.getDownloadsSnapshot()||'[]')}catch(_){}return []}
function renderDownloads(){
 const el=$('#downloadList');if(!el)return;const items=getNativeDownloads().slice().reverse();
 el.innerHTML=items.length?items.map(x=>{const failed=x.status===16,done=x.status===8,progress=x.progress||0;return '<article class="download-card"><div class="download-head"><b>'+esc(x.name)+'</b><span class="download-status '+(done?'done':failed?'failed':'active')+'">'+esc(x.statusText||'جارٍ التنزيل')+'</span></div><div class="download-meta">'+formatBytes(x.downloaded)+' من '+formatBytes(x.total)+'</div><div class="download-progress"><span style="width:'+(done?100:progress)+'%"></span></div><div class="download-meta">'+(done?'اكتمل الملف وحُفظ في Downloads/Mutaqin':failed?'تعذر إكمال الملف. أعد المحاولة من صفحة المصدر.':(x.total>0?progress+'%':'جارٍ الاتصال بالمصدر'))+'</div></article>'}).join(''):'<div class="empty">لا توجد تنزيلات بعد. افتح كتابًا واضغط «تنزيل PDF»، أو افتح المصدر واضغط ملف PDF داخله. ستظهر هنا حالة كل ملف.</div>';
}
function refreshDownloads(){renderDownloads()}
function switchTab(id){$$('.tab').forEach(x=>x.classList.toggle('active',x.dataset.tab===id));$$('.view').forEach(x=>x.classList.toggle('active',x.id===id));if(id==='downloads')renderDownloads();if(id==='settings')renderReminderSettings()}
window.showDownloadsTab=()=>switchTab('downloads');window.refreshDownloads=refreshDownloads;
$$('.tab').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
$$('[data-go]').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.go)));
$('#bookSearch')?.addEventListener('input',e=>renderBooks(e.target.value));
$('#examSearch')?.addEventListener('input',e=>renderExams(e.target.value));
$('#examSubject')?.addEventListener('change',()=>renderExams($('#examSearch').value));
$('#refreshDownloads')?.addEventListener('click',refreshDownloads);
const practiceSubjectSelect=$('#practiceSubject');
function updatePracticeSubjectCount(){
 const selected=practiceSubjectSelect?.value||'';
 const count=(catalog.bookQuestions||[]).filter(q=>!selected||q.subject===selected).length;
 const out=$('#practiceSubjectCount');if(out)out.textContent=count+' سؤال موثق متاح حاليًا';
}
practiceSubjectSelect?.addEventListener('change',()=>{
 practiceSubject=practiceSubjectSelect.value||'';
 activePractice=null;
 $('#practiceQuiz').innerHTML='<div class="empty">اختر نوع التدريب لعرض الأسئلة المتاحة لهذه المادة.</div>';
 updatePracticeSubjectCount();
});

document.addEventListener('click',e=>{
 const support=e.target.closest('[data-support-wa]');
 if(support){e.preventDefault();if(window.MutaqinAndroid?.openSupportWhatsApp)MutaqinAndroid.openSupportWhatsApp();else window.open(support.href,'_blank','noopener');return}
 const embedded=e.target.closest('[data-open-bundled]');
 if(embedded){
  e.preventDefault();
  const path=embedded.dataset.openBundled,title=embedded.dataset.bundledTitle||'ملف PDF';
  if(window.MutaqinAndroid&&MutaqinAndroid.openBundledPdf)MutaqinAndroid.openBundledPdf(path,title);
  else openSource('https://yemen-manhaj.com/',title);
  history.push({name:title,time:new Date().toLocaleString('ar-YE')});store('mutaqin-download-history',history);
  return;
 }
 const d=e.target.closest('[data-download-url]');
 if(d){e.preventDefault();const url=d.dataset.downloadUrl,title=d.dataset.downloadTitle,referer=d.dataset.downloadReferer||'';if(window.MutaqinAndroid&&MutaqinAndroid.startDownload){MutaqinAndroid.startDownload(url,title,referer);switchTab('downloads');setTimeout(refreshDownloads,500)}else openSource(url,title);return}
 const a=e.target.closest('[data-open-source]');
 if(a){e.preventDefault();history.push({name:a.dataset.sourceTitle,time:new Date().toLocaleString('ar-YE')});store('mutaqin-download-history',history);openSource(a.dataset.openSource,a.dataset.sourceTitle);return}
 const q=e.target.closest('[data-question-id]');if(q){showBookQuestion(q.dataset.questionId);return}
 const law=e.target.closest('[data-law-id]');if(law){const item=(catalog.laws||[]).find(x=>x.id===law.dataset.lawId);if(item)showLawDetail(item);return}
 const topic=e.target.closest('[data-law-topic]');if(topic){const item=(catalog.lawTopics||[]).find(x=>x.id===topic.dataset.lawTopic);if(item)openSource(item.bookUrl,'كتاب '+item.subject+' · '+item.topic);return}
 const choice=e.target.closest('[data-answer-index]');if(choice){selectBookAnswer(choice);return}
 const lesson=e.target.closest('[data-open-lesson]');if(lesson){const item=(catalog.bookLessons||[]).find(x=>x.id===lesson.dataset.openLesson);if(item)showLessonDetail(item);return}
 const link=e.target.closest('a[href^="https://"]');if(link&&!link.dataset.source&&!link.dataset.openSource){e.preventDefault();openSource(link.href,link.textContent.trim()||'مصدر تعليمي');}
});
function norm(s){return String(s||'').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/[ؤئ]/g,'ء').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim()}
function detectSubject(q){const n=norm(q),pairs=[['الأحياء',['احياء','خلية','وراثة','نبات','حيوان','الجهاز العصبي']],['الفيزياء',['فيزياء','حركة','كهرباء','مغناطيس','ضوء','كمية التحرك']],['الكيمياء',['كيمياء','ذرة','رابطة','تفاعل','العناصر الانتقالية']],['الرياضيات',['رياضيات','جبر','هندسة','تفاضل','تكامل','اعداد مركبة','احتمالات']],['اللغة العربية',['عربي','نحو','بلاغة','ادب']],['اللغة الإنجليزية',['انجليزي','english','grammar']],['التربية الإسلامية',['اسلامية','حديث','ايمان']],['القرآن الكريم',['قران','تجويد']]];for(const [s,terms] of pairs)if(terms.some(t=>n.includes(norm(t))))return s;return ''}
function renderBookQuestions(q=''){
 const sub=$('#questionSubject')?.value||detectSubject(q),tokens=norm(q).split(' ').filter(t=>t.length>1&&!['درس','الوحدة','الثالث','الثانوي','مادة'].includes(t));
 const items=(catalog.bookQuestions||[]).filter(x=>(!sub||x.subject===sub)&&(!tokens.length||tokens.some(t=>norm(x.lesson+' '+x.unit+' '+x.question).includes(t))));
 $('#bookQuestionList').innerHTML=items.length?items.map(x=>'<button class="question-card" data-question-id="'+esc(x.id)+'"><span class="question-subject">'+esc(x.subject)+' · '+esc(x.unit)+'</span><b>'+esc(x.question)+'</b><small>'+esc(x.lesson)+' · من '+esc(x.book)+'</small><em>افتح السؤال والشرح والدرس ←</em></button>').join(''):'<div class="empty">لا توجد أسئلة موثقة من نص الكتاب المطابق لهذا الدرس حتى الآن. لن أُنشئ أسئلة من خارج الكتاب.</div>';
}
function renderLessons(q=''){
 const sub=$('#questionSubject')?.value||detectSubject(q),tokens=norm(q).split(' ').filter(t=>t.length>1);
 const items=(catalog.bookLessons||[]).filter(x=>(!sub||x.subject===sub)&&(!tokens.length||tokens.some(t=>norm(x.lesson+' '+x.unit+' '+x.excerpt).includes(t))));
 $('#bookLessonList').innerHTML=items.length?items.map(x=>'<button class="lesson-card" data-open-lesson="'+esc(x.id)+'"><b>'+esc(x.lesson)+'</b><small>'+esc(x.subject)+' · '+esc(x.unit)+'</small></button>').join(''):'<div class="empty">لا يوجد درس مفهرس مطابق في النص المتاح.</div>';
}

function showBookQuestion(id){
 const q=(catalog.bookQuestions||[]).find(x=>x.id===id);if(!q)return;currentQuestion=q;
 $('#bookQuestionDetail').innerHTML='<article class="panel question-detail"><span class="tag">'+esc(q.subject)+' · '+esc(q.unit)+'</span><h2>'+esc(q.question)+'</h2><div class="answer-options">'+q.options.map((o,i)=>'<button class="answer-option" data-answer-index="'+i+'">'+String.fromCharCode(1571+i)+'. '+esc(o)+'</button>').join('')+'</div><div id="answerFeedback"></div><div class="source-reference"><b>موضعه في الكتاب</b><p>'+esc(q.book)+' · '+esc(q.unit)+' · '+esc(q.lesson)+'</p><p class="muted">'+(q.page?'صفحة '+esc(q.page):'رقم الصفحة لم يثبت في النص المفهرس؛ لم أضع رقمًا تخمينيًا.')+'</p><button class="resource-action" data-open-lesson="'+esc(q.lessonId)+'">فتح شرح الدرس في الكتاب</button></div></article>';
 $('#bookQuestionDetail').scrollIntoView({behavior:'smooth',block:'start'});
}
function selectBookAnswer(btn){
 if(!currentQuestion)return;const selected=Number(btn.dataset.answerIndex),correct=selected===currentQuestion.answer;
 $$('#bookQuestionDetail .answer-option').forEach((el,i)=>{el.disabled=true;el.classList.toggle('correct',i===currentQuestion.answer);el.classList.toggle('wrong',i===selected&&!correct)});
 $('#answerFeedback').innerHTML='<div class="answer-feedback '+(correct?'right':'wrong')+'"><b>'+(correct?'إجابة صحيحة':'الإجابة الصحيحة: '+esc(currentQuestion.options[currentQuestion.answer]))+'</b><p>'+esc(currentQuestion.explanation)+'</p><p class="book-excerpt">«'+esc(currentQuestion.sourceExcerpt)+'»</p><small>المصدر: '+esc(currentQuestion.book)+' · '+esc(currentQuestion.lesson)+'</small></div>';
}
function showLessonDetail(item){
 $('#bookQuestionDetail').innerHTML='<article class="panel question-detail"><span class="tag">'+esc(item.subject)+' · '+esc(item.unit)+'</span><h2>'+esc(item.lesson)+'</h2><p>'+esc(item.excerpt)+'</p><div class="source-reference"><b>المرجع</b><p>'+esc(item.book)+' · '+esc(item.unit)+'</p><p class="muted">'+(item.page?'صفحة '+esc(item.page):'لم يثبت رقم الصفحة من النسخة النصية المتاحة.')+'</p><button class="resource-action" data-open-source="'+esc(item.bookUrl)+'" data-source-title="'+esc(item.lesson)+'">فتح الكتاب داخل مُتقِن</button></div></article>';
 $('#bookQuestionDetail').scrollIntoView({behavior:'smooth',block:'start'});
}
function showLawDetail(item){
 $('#lawDetail').innerHTML='<article class="panel law-detail"><span class="tag">'+esc(item.subject)+' · '+esc(item.unit)+'</span><h2>'+esc(item.title)+'</h2><p class="law-statement">'+esc(item.statement)+'</p><div class="source-reference"><b>من الكتاب</b><p>'+esc(item.book)+' · '+esc(item.lesson)+'</p><p class="book-excerpt">«'+esc(item.sourceExcerpt)+'»</p><p class="muted">'+(item.page?'صفحة '+esc(item.page):'لم يثبت رقم الصفحة من النسخة النصية المتاحة.')+'</p><button class="resource-action" data-open-source="'+esc(item.bookUrl)+'" data-source-title="'+esc(item.lesson)+'">فتح موضع القانون في الكتاب</button></div></article>';
 $('#lawDetail').scrollIntoView({behavior:'smooth',block:'start'});
}
function renderLaws(){
 const sub=$('#lawSubject')?.value||'',laws=(catalog.laws||[]).filter(x=>!sub||x.subject===sub);
 $('#lawList').innerHTML=laws.length?laws.map(x=>'<button class="law-card" data-law-id="'+esc(x.id)+'"><b>'+esc(x.title)+'</b><small>'+esc(x.subject)+' · '+esc(x.unit)+'</small><em>عرض نص القانون من الكتاب ←</em></button>').join(''):'<div class="empty">لا توجد صيغة قانون موثقة في النص المستخرج لهذه المادة بعد. افتح فهرس الموضوعات أدناه للوصول إلى موضعها في الكتاب؛ لن أضيف معادلة من خارج المنهج.</div>';
 const topics=(catalog.lawTopics||[]).filter(x=>!sub||x.subject===sub);
 $('#lawTopics').innerHTML=topics.map(x=>'<button class="lesson-card" data-law-topic="'+esc(x.id)+'"><b>'+esc(x.topic)+'</b><small>'+esc(x.subject)+' · '+esc(x.unit)+'</small></button>').join('');
}

const falseBookStatements={
 'q-phy-1':'كمية التحرك الخطي للجسم تساوي اتجاه سرعة الجسم المتحرك.',
 'q-phy-2':'كمية تحرك أي جسم تكون كتلة الجسم.',
 'q-phy-3':'يكون اتجاه كمية التحرك باتجاه كتلة الجسم.',
 'q-phy-4':'كمية التحرك الكلية للأجسام المتصادمة قبل التصادم تكون أقل من كميتها الكلية بعد التصادم دائمًا.',
 'q-bio-1':'الإحساس في الكائنات وحيدة الخلية خاصية من خواص الأهداب.',
 'q-bio-2':'الأميبا تحس بالمؤثرات في الوسط الذي تعيش فيه عن طريق أهدابها.',
 'q-bio-3':'تتحرك الأميبا نحو الضوء الشديد وتنفر من الغذاء.',
 'q-bio-4':'تتصل أهداب البراميسيوم بحبيبات قاعدية مغمورة في الدم.',
 'q-bio-5':'التنظيم عن طريق الهرمونات يكون عادة أسرع من التنظيم عن طريق الأعصاب.',
 'q-chem-1':'باستثناء الحديد فهو شاذ في التوزيع الإلكتروني.'
};
function startPractice(mode){
 const questions=(catalog.bookQuestions||[]).filter(q=>!practiceSubject||q.subject===practiceSubject);
 if(!questions.length){$('#practiceQuiz').innerHTML='<div class="empty">لا توجد حتى الآن أسئلة تفاعلية موثقة من الكتاب لهذه المادة. يمكنك فتح بنك الأسئلة المنشور من صفحة النماذج.</div>';return}
 const items=mode==='tf'?questions.flatMap(q=>[
  {q,kind:'tf',statement:q.sourceExcerpt,answer:true},
  {q,kind:'tf',statement:falseBookStatements[q.id],answer:false}
 ]):questions.map(q=>({q,kind:'mcq'}));
 activePractice={mode,items,index:0,score:0,answered:false};
 renderPracticeQuestion();
}
function renderPracticeQuestion(){
 const out=$('#practiceQuiz');if(!out||!activePractice)return;
 const p=activePractice;
 if(p.index>=p.items.length){
  const percent=Math.round(p.score/p.items.length*100);
  out.innerHTML='<article class="panel"><span class="tag">انتهى التدريب</span><h2>نتيجتك: '+p.score+' من '+p.items.length+'</h2><p>'+percent+'% من الإجابات صحيحة.</p><button class="primary" data-practice-retry="'+p.mode+'">إعادة التدريب</button></article>';
  return;
 }
 const item=p.items[p.index],q=item.q;
 let answers='';
 if(p.mode==='mcq'){
  answers='<div class="answer-options">'+q.options.map((v,i)=>'<button class="answer-option" data-practice-choice="'+i+'">'+String.fromCharCode(1571+i)+'. '+esc(v)+'</button>').join('')+'</div>';
 }else{
  answers='<div class="answer-options"><button class="answer-option" data-practice-choice="true">صحيح ✓</button><button class="answer-option" data-practice-choice="false">خطأ ✕</button></div>';
 }
 out.innerHTML='<article class="panel question-detail"><div class="download-head"><span class="tag">'+esc(q.subject)+' · '+esc(q.unit)+'</span><span class="download-status">'+(p.index+1)+' / '+p.items.length+'</span></div><h2>'+(p.mode==='mcq'?esc(q.question):'صح أم خطأ: '+esc(item.statement))+'</h2>'+answers+'<div id="practiceFeedback"></div><div class="progress"><span style="width:'+Math.round(p.index/p.items.length*100)+'%"></span></div><small class="muted">الإجابات الصحيحة: '+p.score+'</small></article>';
}
function answerPractice(btn){
 if(!activePractice||activePractice.answered)return;
 const p=activePractice,item=p.items[p.index],q=item.q,selected=btn.dataset.practiceChoice;
 const correct=p.mode==='mcq'?Number(selected)===q.answer:selected===String(item.answer);
 if(correct)p.score++;
 p.answered=true;
 $$('#practiceQuiz .answer-option').forEach(b=>{
  b.disabled=true;
  if(p.mode==='mcq'){
   b.classList.toggle('correct',Number(b.dataset.practiceChoice)===q.answer);
   b.classList.toggle('wrong',b===btn&&!correct);
  }else{
   b.classList.toggle('correct',b.dataset.practiceChoice===String(item.answer));
   b.classList.toggle('wrong',b===btn&&!correct);
  }
 });
 const feedback=$('#practiceFeedback');
 const correctText=p.mode==='mcq'?q.options[q.answer]:(item.answer?'العبارة صحيحة كما ورد معناها في نص الكتاب.':'العبارة غير صحيحة؛ راجع النص الصحيح أدناه.');
 feedback.innerHTML='<div class="answer-feedback '+(correct?'right':'wrong')+'"><b>'+(correct?'إجابة صحيحة':'الإجابة الصحيحة: '+esc(correctText))+'</b><p>'+esc(q.explanation)+'</p><p class="book-excerpt">«'+esc(q.sourceExcerpt)+'»</p><small>المصدر: '+esc(q.book)+' · '+esc(q.lesson)+'</small><p><button class="resource-action" data-practice-open-lesson="'+esc(q.lessonId)+'">فتح الدرس المرتبط</button></p></div><button class="primary search-submit" data-practice-next>السؤال التالي</button>';
}
document.addEventListener('click',e=>{
 const mode=e.target.closest('[data-practice-mode]');if(mode){startPractice(mode.dataset.practiceMode);return}
 const retry=e.target.closest('[data-practice-retry]');if(retry){startPractice(retry.dataset.practiceRetry);return}
 const choice=e.target.closest('[data-practice-choice]');if(choice){answerPractice(choice);return}
 const next=e.target.closest('[data-practice-next]');if(next&&activePractice){activePractice.index++;activePractice.answered=false;renderPracticeQuestion();return}
 const open=e.target.closest('[data-practice-open-lesson]');
 if(open){const lesson=(catalog.bookLessons||[]).find(x=>x.id===open.dataset.practiceOpenLesson);if(lesson){switchTab('lessonSearch');showLessonDetail(lesson)}return}
});
const reminderDefaults={time:'19:00',task:'مذاكرة درس اليوم',enabled:false};
let studyReminder=read('mutaqin-study-reminder',reminderDefaults);
function renderReminderSettings(){
 const time=$('#reminderTime'),task=$('#reminderTask'),status=$('#reminderStatus');
 if(!time||!task||!status)return;
 if(document.activeElement!==time)time.value=studyReminder.time||'19:00';
 if(document.activeElement!==task)task.value=studyReminder.task||'';
 let native={notifications:true,exactAlarm:true};
 try{if(window.MutaqinAndroid?.getNotificationState)native=JSON.parse(MutaqinAndroid.getNotificationState())}catch(_){}
 status.textContent=(studyReminder.enabled?'التذكير محفوظ يوميًا عند '+studyReminder.time+'. ':'لا يوجد تذكير محفوظ. ')+
   (native.notifications?'الإشعارات مسموحة. ':'إشعارات الهاتف غير مفعّلة؛ اسمح بها من إعدادات أندرويد. ')+
   (native.exactAlarm?'':'قد يصل التذكير بتأخير إذا لم تسمح بالتنبيهات الدقيقة.');
}
$('#saveReminder')?.addEventListener('click',()=>{
 const time=$('#reminderTime')?.value||'',task=$('#reminderTask')?.value.trim()||'مذاكرة درس اليوم';
 if(!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(time)){ $('#reminderStatus').textContent='اختر وقتًا صحيحًا أولًا.';return;}
 studyReminder={time,task,enabled:true};store('mutaqin-study-reminder',studyReminder);
 if(window.MutaqinAndroid?.scheduleStudyReminder)MutaqinAndroid.scheduleStudyReminder(time,task);
 else $('#reminderStatus').textContent='ميزة الإشعار اليومي تعمل داخل تطبيق أندرويد.';
 renderReminderSettings();
});
$('#cancelReminder')?.addEventListener('click',()=>{
 studyReminder={...studyReminder,enabled:false};store('mutaqin-study-reminder',studyReminder);
 if(window.MutaqinAndroid?.cancelStudyReminder)MutaqinAndroid.cancelStudyReminder();
 renderReminderSettings();
});
$('#exactAlarmSettings')?.addEventListener('click',()=>{
 if(window.MutaqinAndroid?.openExactAlarmSettings)MutaqinAndroid.openExactAlarmSettings();
 else $('#reminderStatus').textContent='افتح إعدادات التطبيقات في أندرويد واسمح بالتنبيهات الدقيقة.';
});
function renderMemoryPlans(){
 const host=$('#memoryPlanList');if(!host)return;
 host.innerHTML=memoryPlans.map(plan=>{
  const checked=Array.isArray(memoryPlanProgress[plan.id])?memoryPlanProgress[plan.id]:[];
  const steps=plan.steps.map((step,i)=>'<label class="memory-plan-step"><input type="checkbox" data-memory-plan="'+plan.id+'" data-memory-step="'+i+'" '+(checked.includes(i)?'checked':'')+'><span>'+esc(step)+'</span></label>').join('');
  const completed=checked.length;
  return '<article class="resource-card memory-plan-card"><div class="resource-head"><div><b>'+esc(plan.title)+'</b><span class="resource-sub">'+esc(plan.description)+'</span></div><span class="tag">'+esc(plan.evidence)+'</span></div><div class="progress"><span style="width:'+Math.round(completed/plan.steps.length*100)+'%"></span></div><small class="muted">'+completed+' من '+plan.steps.length+' خطوات مكتملة</small><div class="memory-plan-steps">'+steps+'</div><button class="secondary" data-memory-plan-reset="'+plan.id+'">إعادة ضبط الخطة</button></article>';
 }).join('');
}
document.addEventListener('change',e=>{
 const box=e.target.closest('[data-memory-plan]');if(!box)return;
 const id=box.dataset.memoryPlan,index=Number(box.dataset.memoryStep);
 const values=Array.isArray(memoryPlanProgress[id])?memoryPlanProgress[id]:[];
 memoryPlanProgress[id]=box.checked?[...new Set([...values,index])]:values.filter(v=>v!==index);
 store('mutaqin-memory-plan-progress',memoryPlanProgress);renderMemoryPlans();
});
document.addEventListener('click',e=>{
 const reset=e.target.closest('[data-memory-plan-reset]');if(!reset)return;
 delete memoryPlanProgress[reset.dataset.memoryPlan];store('mutaqin-memory-plan-progress',memoryPlanProgress);renderMemoryPlans();
});
function showQuestionResults(){
 const q=$('#lessonQuery').value.trim(),chosen=$('#questionSubject').value,subject=chosen||detectSubject(q),out=$('#questionResults');
 if(!q&&!subject){out.innerHTML='<div class="empty">اكتب اسم الدرس أو اختر المادة أولًا.</div>';renderBookQuestions('');renderLessons('');return;}
 const tokens=norm(q).split(' ').filter(t=>t.length>1&&!['درس','الوحدة','الثالث','الثانوي','مادة'].includes(t));
 let pool=(catalog.questionBanks||[]).filter(x=>!subject||x.subject===subject||x.subject==='مواد أدبية وإسلامية');
 let ranked=pool.map(x=>{const hay=norm([x.title,x.subject,x.coverage,...(x.topics||[])].join(' '));return {...x,_hits:tokens.filter(t=>hay.includes(t)).length}}).filter(x=>!tokens.length||x._hits>0).sort((a,b)=>b._hits-a._hits);
 let results=ranked;if(!results.length&&subject)results=pool;if(!results.length&&subject)results=(catalog.exams||[]).filter(x=>x.subject===subject);
 const msg=ranked.length?'<div class="result-note good">ملفات منشورة مرتبطة باسم الدرس أو الموضوع.</div>':'<div class="result-note">هذه ملفات المادة الأقرب للدرس. الأسئلة التفاعلية الظاهرة أسفل البحث لا تُعرض إلا من نصوص الكتاب التي أمكن توثيقها.</div>';
 out.innerHTML=results.length?msg+results.map(x=>resourceCard(x,'exam')).join(''):'<div class="empty">لا توجد ملفات مفهرسة لهذه المادة.</div>';
 renderBookQuestions(q);renderLessons(q);
}
$('#findLessonQuestions')?.addEventListener('click',showQuestionResults);
$('#lessonQuery')?.addEventListener('keydown',e=>{if(e.key==='Enter')showQuestionResults()});
$('#lessonQuery')?.addEventListener('input',showQuestionResults);
$('#questionSubject')?.addEventListener('change',()=>showQuestionResults());
$('#lawSubject')?.addEventListener('change',renderLaws);
function applyCatalogData(d){
 if(!d||!Array.isArray(d.books)||!Array.isArray(d.exams))throw new Error('فهرس غير صالح');
 catalog=d;renderBooks();populateExamSubjects();renderExams();renderBookQuestions('');renderLessons('');renderLaws();
 $('#net').textContent=navigator.onLine?'متصل':'دون اتصال';
}
function loadCatalog(){
 try{
  if(window.MutaqinAndroid&&typeof MutaqinAndroid.getCatalogJson==='function'){
   const raw=MutaqinAndroid.getCatalogJson();
   if(raw){applyCatalogData(JSON.parse(raw));return}
  }
 }catch(e){console.warn('Native catalog unavailable',e)}
 fetch('catalog.json').then(r=>{if(!r.ok)throw new Error('catalog');return r.json()}).then(applyCatalogData).catch(()=>{$('#net').textContent='تعذر تحميل الفهرس';$('#bookList').innerHTML='<div class="empty">تعذر تحميل فهرس المحتوى. أعد فتح التطبيق أو تحقق من ملفات المحتوى المضمنة.</div>';$('#examList').innerHTML='<div class="empty">تعذر تحميل فهرس النماذج.</div>'});
}
loadCatalog();
window.addEventListener('online',()=>$('#net').textContent='متصل');window.addEventListener('offline',()=>$('#net').textContent='دون اتصال');
window.addEventListener('mutaqin-android-back',()=>{const active=$('.view.active');if(active&&active.id!=='home')switchTab('home')});
function renderPlanDraft(){
 const el=$('#planDraftList');if(!el)return;
 el.innerHTML=planDraft.length?planDraft.map((x,i)=>'<article class="resource-card"><div class="resource-head"><div><b>'+esc(x.lesson)+'</b><span class="resource-sub">'+esc(x.subject)+'</span></div><button class="secondary" data-remove-plan-draft="'+i+'">حذف</button></div></article>').join(''):'<div class="empty">لم تضف دروسًا بعد.</div>';
}
function renderStudyPlan(){
 const el=$('#studyPlanOutput');if(!el)return;
 if(!studyPlan||!Array.isArray(studyPlan.lessons)||!studyPlan.lessons.length){el.innerHTML='<div class="empty">أضف الدروس ثم أنشئ خطتك.</div>';return}
 const total=studyPlan.lessons.length,done=studyPlan.lessons.filter(x=>x.done).length;
 let out='<div class="panel"><b>إنجاز الخطة: '+done+' من '+total+' دروس</b><div class="progress"><span style="width:'+Math.round(done/total*100)+'%"></span></div></div>';
 const first=new Date(studyPlan.startDate+'T12:00:00');
 for(let day=1;day<=studyPlan.days;day++){
  const rows=studyPlan.lessons.filter(x=>x.day===day);if(!rows.length)continue;
  const date=new Date(first);date.setDate(date.getDate()+day-1);
  const dateText=date.toLocaleDateString('ar-YE',{weekday:'long',day:'numeric',month:'long'});
  out+='<article class="panel"><div class="section-title"><b>اليوم '+day+'</b><span class="tag">'+esc(dateText)+'</span></div><div class="resource-list">';
  out+=rows.map(x=>'<div class="task-plan-row"><div><b'+(x.done?' class="plan-done"':'')+'>'+esc(x.lesson)+'</b><small>'+esc(x.subject)+'</small></div><button class="secondary" data-plan-toggle="'+esc(x.id)+'">'+(x.done?'تم الإنجاز':'تحديد كمكتمل')+'</button></div>').join('');
  out+='</div></article>';
 }
 el.innerHTML=out;
}
function addPlanLesson(){
 const subject=$('#planSubject').value,lesson=$('#planLesson').value.trim(),status=$('#planStatus');
 if(!lesson){status.textContent='اكتب اسم الدرس أولًا.';$('#planLesson').focus();return}
 if(planDraft.some(x=>x.subject===subject&&norm(x.lesson)===norm(lesson))){status.textContent='هذا الدرس موجود في القائمة بالفعل.';return}
 planDraft.push({subject,lesson});store('mutaqin-plan-draft',planDraft);$('#planLesson').value='';status.textContent='أُضيف الدرس إلى قائمتك.';renderPlanDraft();
}
function createStudyPlan(){
 const status=$('#planStatus'),days=Math.max(1,Math.min(90,Number($('#planDays').value)||7));
 if(!planDraft.length){status.textContent='أضف درسًا واحدًا على الأقل قبل إنشاء الخطة.';return}
 studyPlan={startDate:todayKey(),days,lessons:planDraft.map((x,i)=>({id:String(Date.now())+'-'+i,subject:x.subject,lesson:x.lesson,day:Math.min(days,Math.floor(i*days/planDraft.length)+1),done:false}))};
 store('mutaqin-study-plan',studyPlan);planDraft=[];store('mutaqin-plan-draft',planDraft);$('#planDays').value=days;status.textContent='تم إنشاء جدولك وحفظه على هذا الجهاز.';renderPlanDraft();renderStudyPlan();
}
$('#addPlanLesson')?.addEventListener('click',addPlanLesson);
$('#planLesson')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addPlanLesson()}});
$('#generateStudyPlan')?.addEventListener('click',createStudyPlan);
document.addEventListener('click',e=>{
 const remove=e.target.closest('[data-remove-plan-draft]');
 if(remove){planDraft.splice(Number(remove.dataset.removePlanDraft),1);store('mutaqin-plan-draft',planDraft);renderPlanDraft();return}
 const toggle=e.target.closest('[data-plan-toggle]');
 if(toggle&&studyPlan){const item=studyPlan.lessons.find(x=>x.id===toggle.dataset.planToggle);if(item){item.done=!item.done;store('mutaqin-study-plan',studyPlan);renderStudyPlan()}}
});
function todayKey(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function datePlus(days){const d=new Date();d.setDate(d.getDate()+days);return d.toISOString().slice(0,10)}
function fmt(sec){sec=Math.max(0,Math.floor(sec));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
function ensureTimer(){if(!timer)timer={phase:'focus',running:false,mode:'25',duration:1500,remaining:1500,elapsed:0,startedAt:0,deadline:0};return timer}
function displayTimer(){const t=ensureTimer();let n=t.phase==='focus'&&t.mode==='flow'?(t.elapsed+(t.running?Math.floor((Date.now()-t.startedAt)/1000):0)):t.remaining;$('#timerDisplay').textContent=t.phase==='focus'&&t.mode==='flow'?fmt(n):fmt(t.remaining);$('#phaseLabel').textContent=t.phase==='focus'?'وقت التركيز':t.phase==='break'?'وقت الاستراحة':t.phase==='restFinished'?'انتهت الاستراحة':'اكتملت الجلسة';$('#startTimer').textContent=t.phase==='focus'&&t.running?'الجلسة تعمل':t.phase==='focus'&&t.elapsed>0?'متابعة التركيز':'ابدأ التركيز';$('#startTimer').disabled=t.running||t.phase==='break';$('#pauseTimer').disabled=!t.running;$('#endTimer').disabled=!t.running||t.phase!=='focus';$('#startBreak').hidden=t.phase!=='complete'&&t.phase!=='restFinished';$('#startBreak').textContent=t.phase==='restFinished'?'ابدأ جلسة جديدة':'ابدأ الاستراحة';}
function updateRing(){const t=ensureTimer();let pct=0;if(t.phase==='focus'&&t.mode==='flow')pct=(t.elapsed%3600)/36;else if(t.duration)pct=(1-(t.remaining/t.duration))*100;const deg=Math.max(0,Math.min(100,pct))*3.6;$('.timer-ring').style.setProperty('--timer-color',t.phase==='break'?'var(--rest)':'var(--focus)');$('.timer-ring').style.background='radial-gradient(circle at center,#fffefa 61%,transparent 63%),conic-gradient(var(--timer-color) '+deg+'deg,#dfe7e8 '+deg+'deg)'}
function redrawTimer(){displayTimer();updateRing()}
function startTick(){if(tickId)clearInterval(tickId);tickId=setInterval(()=>{const t=ensureTimer();if(!t.running)return;if(t.phase==='focus'&&t.mode==='flow'){redrawTimer();return}t.remaining=Math.max(0,Math.ceil((t.deadline-Date.now())/1000));if(t.remaining<=0){if(t.phase==='focus')finishFocus(true);else{t.running=false;t.phase='restFinished';$('#timerMessage').textContent='انتهت الاستراحة. ارجع إلى مهمة واحدة فقط.';redrawTimer();/* no vibration: keep the end of a break quiet */}}else redrawTimer()},250)}
function setPreset(p){if(timer&&timer.running)return;selectedPreset=p;$$('.preset').forEach(x=>x.classList.toggle('active',x.dataset.preset===p));const cfg=presets[p];timer={phase:'focus',running:false,mode:p,duration:cfg.focus*60,remaining:cfg.focus*60,elapsed:0,startedAt:0,deadline:0};$('#timerMessage').textContent=p==='flow'?'ابدأ عندما تكون مستعدًا، وأنهِ الجلسة عندما تحتاج إلى التوقف.':'ركز على مهمة واحدة حتى ينتهي الوقت، ثم خذ استراحة بعيدًا عن الشاشة.';redrawTimer()}
$$('.preset').forEach(b=>b.addEventListener('click',()=>setPreset(b.dataset.preset)));
async function acquireWakeLock(){try{if('wakeLock' in navigator)wakeLock=await navigator.wakeLock.request('screen')}catch(_){wakeLock=null}}
function releaseWakeLock(){try{if(wakeLock){wakeLock.release();wakeLock=null}}catch(_){}}
function startFocus(){const t=ensureTimer();if(t.running)return;if(t.phase!=='focus')setPreset(selectedPreset);if(!$('#taskInput').value.trim()){ $('#taskInput').focus();$('#timerMessage').textContent='اكتب المهمة أولًا، واجعلها محددة وقابلة للإنجاز.';return}if(t.elapsed===0&&t.mode!=='flow')t.remaining=t.duration;t.startedAt=Date.now();t.deadline=Date.now()+t.remaining*1000;t.running=true;$('#timerMessage').textContent='أحسنت. لا تنتقل إلى مهمة ثانية قبل إنهاء هذه الجلسة.';acquireWakeLock();startTick();redrawTimer()}
function pauseTimer(){const t=ensureTimer();if(!t.running)return;if(t.phase==='focus'&&t.mode==='flow')t.elapsed+=Math.floor((Date.now()-t.startedAt)/1000);else t.remaining=Math.max(0,Math.ceil((t.deadline-Date.now())/1000));t.running=false;releaseWakeLock();redrawTimer();$('#timerMessage').textContent='أوقفت المؤقت مؤقتًا. تابع عندما تصبح جاهزًا.'}
function finishFocus(auto){const t=ensureTimer();if(t.phase!=='focus')return;if(t.running){if(t.mode==='flow')t.elapsed+=Math.floor((Date.now()-t.startedAt)/1000);else t.remaining=Math.max(0,Math.ceil((t.deadline-Date.now())/1000));}t.running=false;releaseWakeLock();if(t.mode!=='flow'&&auto)t.remaining=0;let seconds=t.mode==='flow'?t.elapsed:t.duration-t.remaining;seconds=Math.max(0,seconds);if(seconds>=60){const row={task:$('#taskInput').value.trim(),seconds:seconds,date:todayKey(),at:Date.now()};sessions.push(row);store('mutaqin-focus-sessions',sessions);const topic=row.task;if(topic){const item={id:String(Date.now()),topic:topic,step:0,due:datePlus(1),created:todayKey(),notes:''};reviews.push(item);pendingReviewId=item.id;store('mutaqin-reviews',reviews)}}t.phase='complete';$('#reflectionPanel').hidden=false;$('#recallInput').value='';$('#reviewInput').value='';$('#timerMessage').textContent=seconds>=60?'اكتملت الجلسة. حاول الآن استرجاع ما تعلمته قبل فتح الكتاب.':'انتهت الجلسة. يمكنك بدء جلسة جديدة عندما تكون مستعدًا.';$('#reflectionPanel').scrollIntoView({behavior:'smooth',block:'start'});redrawTimer();renderStats();renderReviews();if(auto&&window.MutaqinAndroid?.playSoftChime)MutaqinAndroid.playSoftChime();}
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
renderStats();renderDistractions();renderReviews();renderPlanDraft();renderStudyPlan();renderMemoryPlans();updatePracticeSubjectCount();setPreset('25');redrawTimer();
setInterval(()=>{if(document.visibilityState==='visible'&&$('#downloads')?.classList.contains('active'))renderDownloads()},1500);
})();