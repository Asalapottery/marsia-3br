// شاشة "إعداد الحفظ": خطوات إنشاء رمز GitHub من الجوال، واختباره قبل حفظه.
import {el,dialog} from './util.js';
import {token,owner,testToken,REPO} from './sync.js';
// GitHub يقبل تعبئة الاسم والمدة والصلاحية من الرابط. اختيار المستودع يدوي.
const NEW='https://github.com/settings/personal-access-tokens/new?'+new URLSearchParams({name:'marsia-dashboard',description:'Apartment notes',expires_in:'90',contents:'write'});
const mock=(...k)=>el('div',{className:'mock',dir:'ltr','aria-hidden':'true'},...k),ln=(t,c='')=>el('div',{className:'ml '+c,textContent:t});
const step=(n,t,...k)=>el('li',{},el('i',{textContent:n}),el('div',{},el('p',{},t),...k));
/** true: يوجد رمز جاهز للحفظ. next: نص زر المتابعة */
export async function settings(next='تم'){
  const inp=el('input',{type:'password',className:'fld',autocomplete:'off',spellcheck:false,autocapitalize:'off',dir:'ltr',placeholder:'github_pat_…',value:token.get(),name:'token','aria-label':'رمز GitHub'}),msg=el('p',{className:'msg',role:'status'}),say=(t,c='')=>{msg.className='msg '+c;msg.textContent=t;return c!=='err'};
  let tested=!!token.get()&&!!owner.get();
  const own=owner.site()?null:el('input',{className:'fld',autocomplete:'off',autocapitalize:'off',spellcheck:false,dir:'ltr',value:owner.get(),'aria-label':'حساب GitHub',name:'owner'});
  const test=async()=>{const t=inp.value.replace(/\s/g,'');inp.value=t;tested=false;if(!t)return say('الصق الرمز أولًا.','err');if(own){const s=own.value.trim();if(!owner.ok(s))return say('اكتب اسم حساب GitHub كما يظهر في رابط المستودع.','err');owner.set(s)}
    tb.disabled=true;say('جاري الاختبار');try{await testToken(t);token.set(t);tested=true;say('الرمز يعمل ويقدر يحفظ. بقي على هذا الجهاز.','ok')}catch(e){say(e.status===0?'لا يوجد اتصال الآن. جرّب مرة أخرى.':e.message,'err')}tb.disabled=false;return tested};
  inp.addEventListener('input',()=>{tested=false;say('')});
  const tb=el('button',{type:'button',className:'btn pri big',textContent:'اختبار الرمز',onclick:test}),paste=navigator.clipboard?.readText?el('button',{type:'button',className:'btn',textContent:'لصق',onclick:async()=>{try{inp.value=(await navigator.clipboard.readText()).trim();tested=false;say(inp.value?'لُصق الرمز. اضغط اختبار الرمز.':'لا يوجد نص منسوخ.')}catch{inp.focus();say('اضغط مطوّلًا داخل الحقل ثم اختر لصق.')}}}):null;
  const acc=owner.get(),body=el('div',{className:'tok'},el('p',{textContent:'مرة واحدة لكل جهاز. الرمز يسمح لهذا الجهاز بحفظ الملاحظات في الموقع.'}),
    el('ol',{},
      step(1,'افتح صفحة GitHub'+(acc?` بحساب ${acc}`:' بحساب صاحب المستودع')+'. الاسم والمدة والصلاحية معبّأة.',el('a',{className:'btn big',href:NEW,target:'_blank',rel:'noopener noreferrer',textContent:'افتح صفحة الرمز'})),
      step(2,'في Repository access اختر الخيار الثالث، ثم اختر المستودع.',mock(ln('Repository access','mh'),ln('Public repositories','r'),ln('All repositories','r'),ln('Only select repositories','r on'),el('div',{className:'ms',textContent:'Select repositories ▾'}),ln(REPO.name,'ck'))),
      step(3,'في Permissions تأكد أن Contents عليها Read and write.',mock(ln('Permissions','mh'),el('div',{className:'mr'},el('span',{textContent:'Contents'}),el('b',{textContent:'Read and write ▾'})))),
      step(4,'اضغط Generate token، ثم انسخ الرمز. يظهر مرة واحدة فقط.',mock(el('span',{className:'mg',textContent:'Generate token'}),el('div',{className:'mr'},el('code',{textContent:'github_pat_11AB…'}),el('b',{textContent:'⧉ Copy'})))),
      step(5,'ارجع هنا والصقه واختبره.',own?el('label',{},'حساب GitHub صاحب المستودع',own):null,el('div',{className:'tp'},inp,paste),tb,msg)),
    el('p',{className:'sm',textContent:'الرسوم توضيحية، وشكل صفحة GitHub قد يختلف قليلًا. لا ترسل الرمز لأحد.'}),
    token.get()?el('button',{type:'button',className:'link',textContent:'نسيان الرمز على هذا الجهاز',onclick:e=>{token.clear();inp.value='';tested=false;say('حُذف الرمز من هذا الجهاز.');e.target.remove()}}):null);
  for(;;){const v=await dialog('إعداد الحفظ',body,[{t:next,v:1,c:'pri',submit:true},{t:'إغلاق',v:0}],{wide:true}),has=()=>!!token.get()&&!!owner.get();if(!v)return has();if(tested&&inp.value.trim()===token.get())return has();if(!inp.value.trim()){if(next==='تم')return has();say('الصق الرمز أولًا.','err');continue}if(await test())return true}}
