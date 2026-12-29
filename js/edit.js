// وضع التعديل: الدخول، ومؤشر الرفع، والطابور. النموذج في form.js، والتصويب في aim.js، والرفع والدمج في sync.js.
// كلمة المرور تُخفي أدوات التعديل فقط، وليست حماية حقيقية: كود الصفحة عام. الحماية الفعلية هي رمز GitHub،
// فبدونه لا يقدر أحد أن يغيّر الموقع المنشور. أما القسم الخاص "لنا" فمشفر فعلًا بكلمة المرور (انظر ours.js).
import {$,el,num,today,toast,dialog,markOwner} from './util.js';
import {S,discard,unsaved,touch} from './store.js';
import {token,owner,save,exportData,importData,LABEL} from './sync.js';
import {settings as setup} from './token.js';
import * as Ours from './ours.js';
import {V,hit} from './scene.js';
import {U,openIssue,closePanel,refresh,roomName} from './ui.js';
import * as Form from './form.js';
import * as Aim from './aim.js';
export {cancelNew} from './form.js';
export const stopAim=()=>Aim.stop();
const K_ON='marsia-edit',K_Q='marsia-queue',fine=matchMedia('(pointer:fine)');
const css=new Promise(r=>{const l=el('link',{rel:'stylesheet',href:'edit.css'});l.onload=l.onerror=r;document.head.append(l)});

// ---------- الدخول والخروج ----------
export async function login(){if(V.edit)return;await css;for(let err='';;){const inp=el('input',{type:'password',className:'fld',autocomplete:'current-password','aria-label':'كلمة المرور'}),b=el('div',{},el('label',{},'كلمة المرور',inp),err?el('p',{className:'err',role:'alert',textContent:err}):el('p',{className:'sm',textContent:'يتذكرك هذا الجهاز حتى تضغط خروج.'}));setTimeout(()=>inp.focus(),50);
    const v=await dialog('وضع التعديل',b,[{t:'دخول',v:1,c:'pri',submit:true},{t:'إلغاء',v:0}]);if(!v)return;
    if(!crypto.subtle){err='هذا يعمل فقط على رابط https.';continue}
    let ok;try{ok=await Ours.unlock(inp.value)}catch(e){console.warn(e);err='تعذّر التحقق. تأكد من الاتصال ثم أعد المحاولة.';continue}
    if(ok){markOwner();localStorage.setItem(K_ON,'1');return on()}err='كلمة المرور غير صحيحة.'}}
export function on(){V.edit=true;V.onEdit(true);document.body.classList.add('editing');U.tools=Form.tools;V.onTap=(x,y)=>{if(fine.matches)place(x,y);else tapView()};
  V.onMoved=(i,h)=>{i.room=h.room;delete i.position_approx;if(i!==V.temp){touch(i);bar();refresh();openIssue(i)}toast('نُقلت العلامة.')};
  const b=el('button',{id:'bAdd',type:'button',onclick:()=>Form.add()});b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span></span>';$('stage').append(b);
  navigator.storage?.persist?.().catch(()=>{});bar();refresh();if(V.sel)openIssue(V.sel);else if(S.draft.temp){Form.resumeTemp();toast('رجعنا إلى ملاحظتك التي لم تكتمل.')}
  if(queued())sync(true)}
export async function off(){const n=unsaved();if(n){const v=await dialog('خروج؟',`عندك ${n} تغييرات لم تُرفع. تبقى على هذا الجهاز، وتجدها عند دخولك مرة أخرى.`,[{t:'خروج',v:1,c:'del'},{t:'إلغاء',v:0}]);if(!v)return}
  Aim.stop();V.edit=false;V.onEdit(false);await Ours.lock();V.temp=null;Form.leave();U.tools=null;localStorage.removeItem(K_ON);document.body.classList.remove('editing','kb');V.onTap=tapView;$('editbar').hidden=true;$('bAdd')?.remove();clearTimeout(timer);closePanel();refresh();toast('خرجت من وضع التعديل. الدخول القادم بكلمة المرور.')}
const tapView=()=>{if(V.sel)closePanel()};
/** الجهاز يتذكر الدخول بمفتاح غير قابل للاستخراج، لا بكلمة المرور نفسها */
export async function resume(){if(localStorage.getItem(K_ON)!=='1')return;await css;if(await Ours.resume())return on();localStorage.removeItem(K_ON);login()}
/** بالماوس فقط: الضغط على سطح يبدأ ملاحظة في مكانه */
async function place(x,y){if(V.temp&&!await Form.cancelNew())return;const h=hit(x,y);if(h)Form.start(h)}

// ---------- مؤشر الرفع أعلى الشاشة ----------
let busy='',fail=null,timer=0,tries=0,net=true;
const queued=()=>localStorage.getItem(K_Q)==='1',setQ=v=>v?localStorage.setItem(K_Q,'1'):localStorage.removeItem(K_Q);
function state(){const n=unsaved();if(busy)return['up',busy==='…'?'يُرفع الآن…':`يُرفع الآن… ${busy}`,''];
  if(!n)return['saved','محفوظ',''];if(queued())return['wait',net?`بلا اتصال. تُرفع عند عودته (${n})`:`يُعاد الرفع تلقائيًا (${n})`,'أعد الآن'];if(fail)return['fail',`لم تُرفع (${n})`,'أعد المحاولة'];
  if(S.full)return['fail',`الذاكرة ممتلئة، ارفع الآن (${n})`,'ارفع'];return['dirty',`تغييرات لم تُرفع (${n})`,'ارفع الآن']}
const paint=b=>{const[s,t,a]=state();b.dataset.s=s;b.disabled=s==='saved'||s==='up';b.replaceChildren(el('i',{'aria-hidden':'true'}),el('span',{textContent:t}),a?el('b',{textContent:a}):'');return b};
/** الزر نفسه داخل قسم "لنا" */
export const saveButton=()=>paint(el('button',{type:'button',className:'sync osave',onclick:()=>sync()}));
export function bar(){const b=$('editbar');if(!V.edit){b.hidden=true;return}b.hidden=false;let s=$('bSave');if(!s){s=el('button',{type:'button',id:'bSave',className:'sync',onclick:()=>sync()});b.replaceChildren(s)}b.setAttribute('role','status');paint(s);document.querySelectorAll('.osave').forEach(paint);
  const a=$('bAdd');if(a){a.lastElementChild.textContent=S.draft.temp?'أكمل المسودة':'ملاحظة';a.classList.toggle('dr',!!S.draft.temp)}}

// ---------- الرفع والطابور ----------
const later=ms=>{clearTimeout(timer);timer=setTimeout(()=>sync(true),ms)};
/** auto: محاولة تلقائية من الطابور، بلا نوافذ */
export async function sync(auto=false){if(busy||!V.edit)return;if(!unsaved()){setQ(false);bar();return}
  if(!token.get()||!owner.get()){if(auto)return;if(!await setup('متابعة الرفع'))return}
  busy='…';fail=null;clearTimeout(timer);setQ(true);bar(); // الطابور يبدأ قبل الرفع: إن أغلق الجهاز الصفحة يكمل عند فتحها
  try{const r=await save(t=>{busy=t||'…';bar()});busy='';tries=0;setQ(false);told(r)}
  catch(e){busy='';if(!e.status&&e.status!==0)console.error(e);
    if(e.again){tries++;net=!e.status;later(Math.max(e.wait||0,Math.min(6e4,4000*2**Math.min(tries,4))));if(!auto)toast(e.status?e.message:'لا يوجد اتصال. تغييراتك محفوظة هنا، وتُرفع تلقائيًا عند عودته.',false,5000)}
    else{setQ(false);fail=e.message||'خطأ غير متوقع.';bar();if(!auto){const key=[401,403,404].includes(e.status);if(await dialog('لم تُرفع التغييرات',fail+'\nتغييراتك محفوظة على هذا الجهاز.',key?[{t:'إعداد الحفظ',v:'s',c:'pri'},{t:'إغلاق',v:null}]:[{t:'حسنًا',v:null,c:'pri'}])==='s'&&await setup('متابعة الرفع'))return sync()}else toast('تعذّر الرفع: '+fail,true,6000)}}
  bar();refresh();if(V.sel&&V.sel!==V.temp&&!S.issues.includes(V.sel))closePanel();else if(V.sel&&document.querySelector('#panel.issue'))openIssue(V.sel)}
const name=id=>`الملاحظة ${num({id})}`;
function told(r){const l=[];for(const[a,c]of r.renamed)l.push(`${name(a)} صار رقمها ${num({id:c})}، لأن الرقم أُخذ من جهاز آخر.`);
  for(const c of r.clash)l.push(`${name(c.id)} عُدّلت من جهازين. بقيت القيمة الأحدث: ${c.l.map(x=>x.lost===undefined?LABEL[x.k]:`${LABEL[x.k]} "${x.kept||'فارغ'}" بدل "${x.lost||'فارغ'}"`).join('، ')}.`);
  for(const id of r.kept)l.push(`${name(id)} لم تُحذف، لأنها عُدّلت من جهاز آخر.`);for(const id of r.back)l.push(`${name(id)} حُذفت من جهاز آخر، ورجعت لأنك عدّلتها.`);if(r.lost.length)l.push(`ملاحظات ${r.lost.map(roomName).join('، ')} في "لنا" عُدّلت من جهاز آخر بعدك، فبقيت النسخة الأحدث.`);
  if(l.length)dialog('رُفعت التغييرات ودُمجت',l.join('\n'),[{t:'حسنًا',v:1,c:'pri'}]);else toast(r.count?'رُفعت. تظهر للمهندس خلال دقيقة تقريبًا.':'رُفع القسم الخاص مشفّرًا.')}
const nudge=()=>{if(V.edit&&queued()&&!busy){tries=0;sync(true)}};
addEventListener('online',nudge);document.addEventListener('visibilitychange',()=>{if(!document.hidden)nudge()});
export const settings=()=>setup();

// ---------- لوح المفاتيح: اللوحة تأخذ المساحة الظاهرة فوقه بالضبط ----------
const typing=()=>{const a=document.activeElement;return a?.matches('textarea,input:not([type=file]):not([type=range]):not([type=date])')?a:null};
function kb(){const v=window.visualViewport;if(!v||!V.edit)return;const a=typing(),on=!!a&&document.documentElement.clientHeight-v.height>120,st=document.documentElement.style;document.body.classList.toggle('kb',on);if(!on)return;st.setProperty('--vt',v.offsetTop+'px');st.setProperty('--vh',v.height+'px');
  const s=$('side');if(s.contains(a))requestAnimationFrame(()=>{const r=a.getBoundingClientRect(),p=s.getBoundingClientRect(),f=$('fFoot')?.offsetHeight||0,h=s.querySelector('.hd')?.offsetHeight||0,lo=p.bottom-f-10,hi=p.top+h+26;if(r.bottom>lo)s.scrollTop+=Math.min(r.bottom-lo,r.top-hi);else if(r.top<hi)s.scrollTop-=hi-r.top})}
if(window.visualViewport)for(const t of['resize','scroll'])window.visualViewport.addEventListener(t,kb);
document.addEventListener('focusin',()=>setTimeout(kb,60));document.addEventListener('focusout',()=>setTimeout(kb,60));

// ---------- تصدير واستيراد ----------
export function doExport(){const u=URL.createObjectURL(new Blob([JSON.stringify(exportData(),null,1)],{type:'application/json'}));el('a',{href:u,download:`marsia-issues-${today()}.json`}).click();setTimeout(()=>URL.revokeObjectURL(u),4000)}
export function doImport(){const f=el('input',{type:'file',accept:'.json,application/json',id:'imp',hidden:true});document.body.append(f);f.onchange=async()=>{try{const n=await importData(JSON.parse(await f.files[0].text()));bar();refresh();toast(n?`استُوردت ${n} ملاحظة. ارفعها لتُنشر.`:'لا يوجد في الملف شيء أحدث مما عندك.')}catch(e){toast(e instanceof SyntaxError?'الملف ليس JSON صحيحًا.':e.message,true)}f.remove()};f.click()}
export async function doDiscard(){if(await dialog('تجاهل التغييرات؟',`يُحذف ${unsaved()} تغيير لم يُرفع من هذا الجهاز، ولا يمكن استرجاعه.`,[{t:'تجاهل التغييرات',v:1,c:'del'},{t:'إلغاء',v:0}])){setQ(false);fail=null;V.temp=null;Form.leave();await discard();closePanel();bar();refresh()}}
