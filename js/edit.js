// وضع التعديل. كلمة المرور تُخفي أدوات التعديل عن المهندس فقط، وليست حماية حقيقية:
// كود الصفحة عام، ومن يعرف البرمجة يقدر يتجاوزها على جهازه هو. الحماية الفعلية هي رمز GitHub،
// فبدونه لا يقدر أحد أن يغيّر الموقع المنشور. أما القسم الخاص "لنا" فمشفر فعلًا بكلمة المرور (انظر ours.js).
import {$,el,ST,SEV,num,today,toast,dialog,shrink,markOwner} from './util.js';
import {S,src,touch,remove,discard,blank,addPhoto,exportData,importData,token,testToken,save,unsaved,owner,REPO} from './store.js';
import * as N from './names.js';
import * as Ours from './ours.js';
import {V,hit,redraw} from './scene.js';
import {U,put,X,openIssue,closePanel,openList,refresh,roomName,openBox,gallery} from './ui.js';
const K_ON='marsia-edit',K_BY='marsia-by';

export async function login(){if(V.edit)return;for(let err='';;){const inp=el('input',{type:'password',className:'fld',autocomplete:'current-password','aria-label':'كلمة المرور'}),b=el('div',{},el('label',{},'كلمة المرور',inp),err?el('p',{className:'err',role:'alert',textContent:err}):null);setTimeout(()=>inp.focus(),50);
    const v=await dialog('وضع التعديل',b,[{t:'دخول',v:1,c:'pri',submit:true},{t:'إلغاء',v:0}]);if(!v)return;
    if(!crypto.subtle){err='هذا يعمل فقط على رابط https.';continue}
    let ok;try{ok=await Ours.unlock(inp.value)}catch(e){console.warn(e);err='تعذّر التحقق. تأكد من الاتصال ثم أعد المحاولة.';continue}
    if(ok){markOwner();sessionStorage.setItem(K_ON,'1');return on()}err='كلمة المرور غير صحيحة.'}}
export function on(){V.edit=true;V.onEdit(true);document.body.classList.add('editing');U.form=form;V.onTap=place;V.onMoved=(i,h)=>{i.room=h.room;delete i.position_approx;if(i!==V.temp)commit(i);form(i);toast('نُقلت العلامة')};bar();V.sel?openIssue(V.sel):refresh()}
export function off(){V.edit=false;V.onEdit(false);Ours.lock();V.temp=null;U.form=null;sessionStorage.removeItem(K_ON);document.body.classList.remove('editing');V.onTap=tapView;$('editbar').hidden=true;closePanel();refresh()}
export const tapView=()=>{if(V.sel)closePanel()};
/** بعد إعادة التحميل: المفتاح محفوظ لهذه الجلسة. إن لم يوجد تُطلب كلمة المرور من جديد */
export async function resume(){if(sessionStorage.getItem(K_ON)!=='1')return;if(await Ours.resume())return on();sessionStorage.removeItem(K_ON);login()}

// ---------- شريط التعديل ----------
let busy=false;
const label=b=>{const n=unsaved();b.disabled=!!busy||!n;b.textContent=n?`حفظ على GitHub (${n})`:'كل شيء محفوظ';return b};
/** زر الحفظ نفسه داخل قسم "لنا" */
export const saveButton=()=>label(el('button',{type:'button',className:'btn sm pri osave',onclick:doSave}));
export function bar(){const b=$('editbar');if(!V.edit){b.hidden=true;return}b.hidden=false;document.querySelectorAll('.osave').forEach(label);
  b.replaceChildren(el('p',{textContent:busy||(S.full?'مساحة المتصفح ممتلئة. احفظ على GitHub الآن.':'اضغط على أي سطح لإضافة علامة')}),
    label(el('button',{type:'button',id:'bSave',className:'btn sm pri',onclick:doSave})))}
async function doSave(){if((!token.get()||!owner.get())&&!await settings())return;busy='جاري الحفظ';bar();
  try{const r=await save(t=>{busy=t;bar()});busy=false;if(r.cancelled)toast('أُلغي الحفظ. تعديلاتك باقية على هذا الجهاز.');else{let t=r.count?'حُفظت التعديلات. تظهر للمهندس خلال دقيقة تقريبًا.':'حُفظ القسم الخاص مشفّرًا.';if(r.lost.length)t+=` ملاحظات ${r.lost.map(roomName).join('، ')} عُدّلت من جهاز آخر بعدك، فبقيت النسخة الأحدث.`;if(r.renamed.length)t+=' '+r.renamed.map(([a,c])=>`الملاحظة ${num({id:a})} صار رقمها ${num({id:c})} لأن الرقم أُخذ من جهاز آخر.`).join(' ');toast(t,false,r.renamed.length||r.lost.length?9000:5000)}}
  catch(e){busy=false;console.warn(e);await dialog('لم تُحفظ التعديلات',(e.message||'خطأ غير متوقع.')+'\nتعديلاتك باقية على هذا الجهاز.',e.status===401||e.status===403||e.status===404?[{t:'إعدادات الحفظ',v:'s',c:'pri'},{t:'إغلاق',v:null}]:[{t:'حسنًا',v:null,c:'pri'}]).then(v=>v==='s'&&settings())}
  busy=false;bar();refresh();if(V.sel&&!S.issues.includes(V.sel))closePanel()}
export async function settings(){const inp=el('input',{type:'password',className:'fld',autocomplete:'off',spellcheck:false,dir:'ltr',placeholder:'github_pat_…',value:token.get(),'aria-label':'رمز GitHub'}),msg=el('p',{className:'msg',role:'status'});let good=false;
  const own=owner.site()?null:el('input',{className:'fld',autocomplete:'off',spellcheck:false,dir:'ltr',value:owner.get(),'aria-label':'حساب GitHub',name:'owner'}),keepOwner=()=>{if(!own)return true;const s=own.value.trim();if(!owner.ok(s)){msg.className='msg err';msg.textContent='اكتب اسم حساب GitHub كما يظهر في رابط المستودع.';return false}owner.set(s);return true};
  const test=async()=>{const t=inp.value.trim();if(!t){msg.className='msg err';msg.textContent='الصق الرمز أولًا.';return false}if(!keepOwner())return false;msg.className='msg';msg.textContent='جاري الاختبار';try{await testToken(t);token.set(t);good=true;msg.className='msg ok';msg.textContent='الرمز يعمل ويقدر يحفظ. تم حفظه على هذا الجهاز.';return true}catch(e){msg.className='msg err';msg.textContent=e.message;return false}};
  const body=el('div',{},el('p',{textContent:`لحفظ التعديلات في الموقع تحتاج رمزًا من GitHub لمستودع ${REPO.name} فقط، بصلاحية Contents: Read and write. الخطوات في ملف README.`}),el('p',{},el('a',{href:'https://github.com/settings/personal-access-tokens/new',target:'_blank',rel:'noopener noreferrer',textContent:'افتح صفحة إنشاء الرمز'})),own?el('label',{},'حساب GitHub صاحب المستودع',own):null,el('label',{},'الرمز (يبقى في هذا المتصفح فقط)',inp),msg,
    el('div',{className:'row'},el('button',{type:'button',className:'btn',textContent:'اختبار الاتصال',onclick:test}),el('button',{type:'button',className:'btn del',textContent:'نسيان الرمز',onclick:()=>{token.clear();inp.value='';good=false;msg.className='msg';msg.textContent='حُذف الرمز من هذا الجهاز.'}})));
  for(;;){const v=await dialog('إعدادات الحفظ على GitHub',body,[{t:'تم',v:1,c:'pri',submit:true},{t:'إغلاق',v:0}]);const has=()=>!!token.get()&&!!owner.get();if(!v)return has();if(good||!inp.value.trim())return has();if(inp.value.trim()===token.get()){if(keepOwner())return true;continue}if(await test())return true}}

// ---------- إضافة علامة ----------
async function place(x,y){if(V.temp&&!await cancelNew())return;const h=hit(x,y);if(!h)return;const i=blank(h.room,h.element,h.pos,N.source(localStorage.getItem(K_BY))||S.issues.at(-1)?.source.split('+')[0].trim()||'');V.temp=i;V.sel=i;form(i);redraw()}
export async function cancelNew(){const i=V.temp;if(i&&(i.title.trim()||i.description.trim()||i.photos.length)&&!await dialog('تجاهل العلامة الجديدة؟','لم تُضف بعد إلى القائمة.',[{t:'تجاهل',v:1,c:'del'},{t:'رجوع للنموذج',v:0}]))return false;V.temp=null;return true}
const commit=i=>{touch(i);bar();refresh()};

// ---------- الصور ----------
async function upload(i,key,files){let n=0;for(const f of files){try{const[a,b]=await shrink(f),name=`u_${i.uid||num(i)}_${Date.now().toString(36)}${Math.random().toString(36).slice(2,5)}.jpg`;await addPhoto(name,a,b);i[key].push(name);n++}catch(e){toast(e.message||'تعذّرت إضافة الصورة',true)}}
  if(n){if(key==='photos'&&i.photos.length)delete i.needs_photo;if(i!==V.temp)commit(i);if(V.sel===i)form(i);toast(n===1?'أُضيفت الصورة':`أُضيفت ${n} صور`)}}

// ---------- النموذج ----------
let all=false;
function form(i){const fresh=i===V.temp,upd=()=>{if(!fresh)commit(i)},y=$('side').scrollTop,same=form.last===i;form.last=i;
  const f=(t,k,e)=>{e.classList.add('fld');e.value=i[k]||'';e.name=k;e.addEventListener('input',()=>{i[k]=e.value;if(k==='source')localStorage.setItem(K_BY,e.value);upd()});return el('label',{},t,e)};
  const opt=o=>el('select',{},...o.map(([v,t])=>el('option',{value:v,textContent:t||v})));
  const quick=el('div',{className:'qs',role:'group','aria-label':'الحالة'},...ST.map(s=>el('button',{type:'button',className:s.c,'aria-pressed':String(i.status===s.v),textContent:s.v,onclick:e=>{i.status=s.v;[...quick.children].forEach(b=>b.setAttribute('aria-pressed',String(b===e.currentTarget)));upd();redraw()}})));
  const pics=(t,key,add)=>{const file=el('input',{type:'file',accept:'image/*',multiple:true,hidden:true,onchange:()=>upload(i,key,[...file.files])}),g=gallery(i);return el('section',{className:'ph','data-k':key},el('h3',{textContent:t}),el('div',{className:'pk'},...i[key].map((p,n)=>el('div',{},el('button',{type:'button','aria-label':'تكبير الصورة',onclick:()=>openBox(g,(key==='photos'?0:i.photos.length)+n)},el('img',{src:src(p,true),alt:''})),el('button',{type:'button',className:'rm','aria-label':'إزالة الصورة',textContent:'✕',onclick:()=>{i[key].splice(n,1);upd();form(i)}}))),el('button',{type:'button',className:'add',textContent:add,onclick:()=>file.click()})),file)};
  const pool=U.photos.filter(p=>(all||p.r===i.room)&&!i.photos.includes(p.f)),pick=el('details',{open:form.pick&&same},el('summary',{textContent:'اختر من صور الشقة'}),el('div',{className:'pk'},...pool.map(p=>el('button',{type:'button',title:p.t,'aria-label':p.t,onclick:()=>{i.photos.push(p.f);delete i.needs_photo;upd();form(i)}},el('img',{src:src(p.f,true),loading:'lazy',alt:''})))),el('button',{type:'button',className:'link',textContent:all?'صور الغرفة فقط':'كل صور الشقة',onclick:()=>{all=!all;form(i)}}));pick.addEventListener('toggle',()=>form.pick=pick.open);
  const srcs=N.SRC.map(s=>[s]),title=f('العنوان','title',el('input',{maxLength:140,required:true}));
  const rooms=opt([...Object.keys(V.L.rooms),'general'].map(k=>[k,roomName(k)])),rm=f('الغرفة','room',rooms);rooms.addEventListener('change',()=>form(i));
  const add=()=>{if(!i.title.trim()){toast('اكتب عنوان الملاحظة أولًا',true);title.querySelector('input').focus();return}V.temp=null;commit(i);toast(`أُضيفت الملاحظة ${num(i)}`);openIssue(i)};
  const head=el('div',{className:'hd'},el('h2',{textContent:fresh?'علامة جديدة':'تعديل الملاحظة '+num(i)}),fresh?el('button',{type:'button',className:'x','aria-label':'إلغاء',textContent:'✕',onclick:async()=>{if(await cancelNew())closePanel()}}):X());
  put('form',head,el('p',{className:'sub1',textContent:'اسحب العلامة على النموذج لتغيير مكانها.'}),quick,title,f('الوصف','description',el('textarea',{rows:3,maxLength:1500})),
    el('div',{className:'g2'},rm,f('العنصر','element',el('input',{maxLength:80})),f('الأولوية','severity',opt(SEV.map(s=>[s]))),f('المصدر','source',opt([['','غير محدد'],...srcs])),f('المسؤول','assignee',el('input',{maxLength:80})),f('تاريخ الاستحقاق','due',el('input',{type:'date'}))),
    pics('الصور','photos','إضافة صور'),pick,pics('صور بعد الإصلاح','after_photos','إضافة صورة بعد الإصلاح'),
    fresh?el('div',{className:'row stick'},el('button',{type:'button',className:'btn pri',textContent:'إضافة الملاحظة',onclick:add}),el('button',{type:'button',className:'btn',textContent:'إلغاء',onclick:async()=>{if(await cancelNew())closePanel()}}))
      :el('div',{className:'row'},el('button',{type:'button',className:'btn',textContent:'عرض كما يراها المهندس',onclick:()=>{const k=U.form;U.form=null;openIssue(i);U.form=k}}),el('button',{type:'button',className:'btn del',textContent:'حذف الملاحظة',onclick:async()=>{if(await dialog('حذف الملاحظة؟',`"${i.title}"\nتُحذف من الموقع بعد الحفظ على GitHub.`,[{t:'حذف',v:1,c:'del'},{t:'إلغاء',v:0}])){remove(i);bar();closePanel();refresh();toast('حُذفت الملاحظة')}}})));
  if(same)$('side').scrollTop=y}

// ---------- تصدير واستيراد ----------
export function doExport(){const u=URL.createObjectURL(new Blob([JSON.stringify(exportData(),null,1)],{type:'application/json'}));el('a',{href:u,download:`marsia-issues-${today()}.json`}).click();setTimeout(()=>URL.revokeObjectURL(u),4000)}
export function doImport(){const f=el('input',{type:'file',accept:'.json,application/json',id:'imp',hidden:true});document.body.append(f);f.onchange=async()=>{try{const n=await importData(JSON.parse(await f.files[0].text()));bar();refresh();toast(n?`استُوردت ${n} ملاحظة. احفظها على GitHub لتُنشر.`:'لا يوجد في الملف شيء أحدث مما عندك.')}catch(e){toast(e instanceof SyntaxError?'الملف ليس JSON صحيحًا.':e.message,true)}f.remove()};f.click()}
export async function doDiscard(){if(await dialog('تجاهل التعديلات؟',`سيُحذف ${unsaved()} تعديل لم يُحفظ على GitHub من هذا الجهاز، ولا يمكن استرجاعه.`,[{t:'تجاهل التعديلات',v:1,c:'del'},{t:'إلغاء',v:0}])){await discard();V.temp=null;closePanel();bar();refresh()}}
