// نموذج الملاحظة: ثلاث خطوات في لوحة سفلية، وأدوات التعديل السريع داخل لوحة الملاحظة.
import {$,el,ST,SEV,num,toast,dialog,shrink,wide} from './util.js';
import {S,src,touch,remove,blank,addPhoto,setTemp,nextId,sweep,clone} from './store.js';
import * as N from './names.js';
import {V,middle,inRoom,redraw} from './scene.js';
import {U,put,openIssue,closePanel,refresh,roomName,roomKeys,openBox,gallery} from './ui.js';
import {aim} from './aim.js';
import {bar,sync} from './edit.js';
const K_BY='marsia-by',STEPS=['الصور','الوصف','التفاصيل'];
let F=null; // {i, step, loc}
const wait=new Map(); // صور قيد التجهيز لكل ملاحظة
const commit=i=>{touch(i);bar();refresh()},keep=i=>i===V.temp?setTemp(i,F?.step||0):commit(i),live=i=>i===V.temp||S.issues.includes(i);

// ---------- اقتراحات العنوان والعناصر ----------
const ELEMS=['البلاط','الأرضية','الجدار','السقف','الباب','النافذة','المغسلة','المرحاض','الشطاف','السيفون','الدش','الصفاية','المجلى','المرآة','الفيش','مفتاح الإنارة','الإنارة','التكييف','الشفاط','النعلة'];
const TIPS=[[/بلاط|أرضي|عتبة|ترويبة|نعلة/,['بلاط مكسور','فراغ بلا ترويبة','بلاط غير مستوٍ','بلاطة غير ثابتة','بقع لا تزول']],[/صفاي/,['لا يوجد ميول للصفاية','انسداد في الصرف','رائحة كريهة','الصفاية لا تُقفل']],[/مغسل|مرحاض|شطاف|سيفون|دش|مجلى|غسال/,['تسريب','ضغط الماء ضعيف','السيفون ضعيف','صدأ','غير مثبت','انسداد في الصرف']],
  [/باب/,['مقبض لا يعمل','الباب لا يُغلق بسهولة','خدوش أو ضربات','القفل لا يعمل']],[/نافذ|زجاج/,['مقبض لا يعمل','المطاط ناقص','طعجة في الإطار','النافذة لا تُغلق']],[/سقف/,['رطوبة','تقشر الدهان','شق في السقف']],[/جدار/,['رطوبة','تقشر الدهان','ثقب في الجدار','شق في الجدار','فراغ بلا ترويبة']],
  [/فيش|إنار|لمبة|كهرب|مفتاح|منفذ|تكييف|شفاط|كاشف/,['لا يعمل','غير مثبت','غير موجود','مكسور']]];
const COMMON=['بلاط مكسور','تسريب','مقبض لا يعمل','فراغ بلا ترويبة','رطوبة'],ALL=new Set([...COMMON,...TIPS.flatMap(t=>t[1])]);
const tips=e=>TIPS.find(t=>t[0].test(e))?.[1]||COMMON;

// ---------- الإضافة ----------
export async function add(){if(S.draft.temp&&!V.temp)return resumeTemp();if(V.temp)return open(V.temp,F?.step||0);const h=await aim({title:'مكان الملاحظة'});if(h)start(h)}
export function start(h){const i=blank(h.room,h.element,h.pos,N.source(localStorage.getItem(K_BY)));if(h.approx)i.position_approx=true;V.temp=i;setTemp(i,0);open(i,0)}
/** المسودة التي لم تكتمل، بعد إغلاق المتصفح أو "أكمل لاحقًا" */
export function resumeTemp(){const t=S.draft.temp;if(!t)return false;V.temp=t.issue;open(t.issue,t.step||0);return true}
/** true: لا مانع من ترك النموذج. المسودة تبقى محفوظة إلا إن حُذفت */
export async function cancelNew(){const i=V.temp;if(!i)return true;const full=i.title.trim()||i.description.trim()||i.photos.length||wait.get(i);
  const v=full?await dialog('ترك الملاحظة الجديدة؟','المسودة محفوظة على هذا الجهاز.',[{t:'أكملها لاحقًا',v:'later',c:'pri'},{t:'حذف المسودة',v:'drop',c:'del'},{t:'رجوع للنموذج',v:0}]):'drop';if(!v)return false;
  if(v==='drop'){setTemp(null);sweep()}V.temp=null;F=null;bar();return true}
const quit=async()=>{if(await cancelNew())closePanel()};
function finish(i){if(wait.get(i)){toast('انتظر لحظة حتى تجهز الصور.',true);return}if(!i.title.trim())return open(i,1,'title');if(!i.source)return open(i,2,'source');
  i.title=i.title.trim();i.id=nextId();V.temp=null;F=null;setTemp(null);touch(i);closePanel();bar();refresh();toast(`أُضيفت الملاحظة ${num(i)}`,false,6000,{t:'ارفع الآن',f:()=>sync()})}

// ---------- الصور ----------
let onPick=null;const picker=(id,cam)=>{let f=$(id);if(!f){f=el('input',{type:'file',id,accept:'image/*',hidden:true,multiple:!cam});if(cam)f.setAttribute('capture','environment');f.onchange=()=>{const l=[...f.files];f.value='';if(l.length)onPick?.(l)};document.body.append(f)}return f};
/** الحقلان ثابتان في الصفحة: Safari يفقد الصورة إن أُعيد رسم الحقل أثناء فتح الكاميرا */
const ask=(i,key,cam)=>{onPick=l=>take(i,key,l);picker(cam?'fCam':'fAlb',cam).click()};
async function take(i,key,files){wait.set(i,(wait.get(i)||0)+files.length);const show=()=>{if(F?.i===i&&F.step===0&&document.querySelector('#panel.form'))pics();else if(F==null&&V.sel===i&&live(i)&&i!==V.temp)openIssue(i)};show();
  for(const f of files){try{const[a,b]=await shrink(f),name=`u_${i.uid||num(i)}_${Date.now().toString(36)}${Math.random().toString(36).slice(2,5)}.jpg`;if(live(i)){await addPhoto(name,a,b);i[key].push(name);if(key==='photos')delete i.needs_photo;keep(i)}}catch(e){toast(e.message||'تعذّرت إضافة الصورة.',true)}
    const w=wait.get(i)-1;w>0?wait.set(i,w):wait.delete(i);show()}}
const IC={cam:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg>',alb:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 16l5-5 4 4 2-2 5 4"/><circle cx="15.5" cy="9" r="1.2"/></svg>',pin:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>'};
const ib=(ic,t,c,f)=>{const b=el('button',{type:'button',className:'btn ic '+c,onclick:f});b.innerHTML=IC[ic];b.append(t);return b};
function grid(i,key){const g=gallery(i),off=key==='photos'?0:i.photos.length;return i[key].map((p,n)=>el('div',{},el('button',{type:'button','aria-label':'تكبير الصورة',onclick:()=>openBox(g,off+n)},el('img',{src:src(p,true),alt:''})),el('button',{type:'button',className:'rm','aria-label':'إزالة الصورة',textContent:'✕',onclick:()=>{i[key].splice(n,1);keep(i);pics()}})))}
function pics(){const b=$('fBody');if(!b)return;const i=F.i,w=wait.get(i)||0,y=b.querySelector('details')?.open;
  const pool=U.photos.filter(p=>p.r===i.room&&!i.photos.includes(p.f));
  b.replaceChildren(...[el('div',{className:'cap'},ib('cam','التقط صورة','pri big',()=>ask(i,'photos',true)),ib('alb','من الألبوم','big',()=>ask(i,'photos',false))),
    i.photos.length||w?el('div',{className:'pk'},...grid(i,'photos'),...Array.from({length:w},()=>el('div',{className:'wt',role:'status','aria-label':'جاري تجهيز الصورة'}))):el('p',{className:'nopic',textContent:'الصورة تساعد المهندس، وتقدر تضيفها لاحقًا.'}),
    i!==V.temp?el('h3',{textContent:'بعد الإصلاح'}):null,i!==V.temp?el('div',{className:'cap'},ib('cam','التقط صورة','',()=>ask(i,'after_photos',true)),ib('alb','من الألبوم','',()=>ask(i,'after_photos',false))):null,i.after_photos.length?el('div',{className:'pk'},...grid(i,'after_photos')):null,
    pool.length?el('details',{open:!!y},el('summary',{textContent:`صور ${roomName(i.room)} الموجودة (${pool.length})`}),el('div',{className:'pk'},...pool.map(p=>el('button',{type:'button',title:p.t,'aria-label':p.t,onclick:()=>{i.photos.push(p.f);delete i.needs_photo;keep(i);pics()}},el('img',{src:src(p.f,true),loading:'lazy',alt:''}))))):null].filter(Boolean));foot()}

// ---------- الخطوات ----------
const seg=(name,label,opts,get,set,cls='')=>{const g=el('div',{className:'seg '+cls,role:'group','aria-label':label,'data-k':name},...opts.map(o=>el('button',{type:'button',className:o.c||'','aria-pressed':String(get()===o.v),textContent:o.t||o.v,onclick:e=>{set(o.v);[...g.children].forEach(b=>b.setAttribute('aria-pressed',String(b===e.currentTarget)))}})));return el('section',{},el('h3',{textContent:label}),g)};
const input=(i,k,t,e)=>{e.classList.add('fld');e.value=i[k]||'';e.name=k;e.addEventListener('input',()=>{i[k]=e.value;keep(i);if(k==='title')mark()});return el('label',{},t,e)};
const mark=()=>{const v=F.i.title.trim();for(const b of document.querySelectorAll('.tips button'))b.setAttribute('aria-pressed',String(b.textContent===v));if(v)$('fErr')?.remove()};
function text(){const i=F.i,ti=el('input',{maxLength:140,enterKeyHint:'next',autocomplete:'off',onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();de.focus()}}}),de=el('textarea',{rows:3,maxLength:1500,placeholder:'اختياري. تقدر تملي بالصوت من لوح المفاتيح.'});
  $('fBody').replaceChildren(input(i,'title','العنوان',ti),el('div',{className:'tips',role:'group','aria-label':'عناوين جاهزة'},...tips(i.element).map(t=>el('button',{type:'button',textContent:t,'aria-pressed':String(i.title.trim()===t),onclick:()=>{const v=i.title.trim();i.title=!v||ALL.has(v)?(v===t?'':t):v+'، '+t;ti.value=i.title;keep(i);mark()}}))),input(i,'description','الوصف',de));foot()}
function meta(){const i=F.i,set=k=>v=>{i[k]=v;keep(i);redraw()};
  $('fBody').replaceChildren(seg('severity','الأولوية',SEV.map((v,n)=>({v,c:'v'+n})),()=>i.severity,set('severity'),'c3'),seg('status','الحالة',ST,()=>i.status,set('status'),'qs'),
    seg('source','المصدر',N.SRC.map(v=>({v,t:v===N.SRC[2]?'الاثنان':v})),()=>i.source,v=>{localStorage.setItem(K_BY,v);set('source')(v);$('fErr')?.remove()},'c3'),
    el('details',{open:!!(i.assignee||i.due)},el('summary',{textContent:'المسؤول والموعد'}),input(i,'assignee','المسؤول',el('input',{maxLength:80,autocomplete:'off'})),input(i,'due','تاريخ الاستحقاق',el('input',{type:'date'}))));foot()}
function foot(){const i=F.i,fresh=i===V.temp,b=(t,c,f)=>el('button',{type:'button',className:'btn big '+c,textContent:t,onclick:f}),k=F.step;
  $('fFoot').replaceChildren(...(fresh?[k<2?b('التالي','pri',()=>open(i,k+1)):b('إضافة الملاحظة','pri',()=>finish(i)),k===1||k===0&&i.title.trim()?b('أضفها الآن','',()=>finish(i)):null]:[b('تم','pri',()=>{F=null;openIssue(i)})]).filter(Boolean))}
function locBox(){const i=F.i,box=$('fLoc');box.hidden=!F.loc;$('fPin').setAttribute('aria-expanded',String(!!F.loc));$('fPin').querySelector('span').textContent=[roomName(i.room),i.element].filter(Boolean).join(' · ')+(i.position_approx?' (تقريبي)':'');if(!F.loc)return;
  const l=[...new Set([i.element,...ELEMS].filter(Boolean))],opt=(v,t,s)=>el('option',{value:v,textContent:t,selected:s});
  const rm=el('select',{className:'fld',name:'room',onchange:()=>{i.room=rm.value;if(!inRoom(i.room,i.position)){i.position=middle(i.room);i.position_approx=true;toast('وُضعت العلامة وسط الغرفة.')}keep(i);redraw();locBox();if(F.step===0)pics()}},...roomKeys().map(k=>opt(k,roomName(k),k===i.room)));
  const es=el('select',{className:'fld',name:'element',onchange:()=>{if(es.value==='+'){const t=el('input',{className:'fld',name:'element',maxLength:80,value:'',placeholder:'اكتب العنصر',oninput:()=>{i.element=t.value;keep(i);$('fPin').querySelector('span').textContent=[roomName(i.room),i.element].filter(Boolean).join(' · ')}});es.replaceWith(t);t.focus();return}i.element=es.value;keep(i);locBox();if(F.step===1)text()}},opt('','غير محدد',!i.element),...l.map(e=>opt(e,e,e===i.element)),opt('+','عنصر آخر…'));
  box.replaceChildren(el('div',{className:'g2'},el('label',{},'الغرفة',rm),el('label',{},'العنصر',es)),el('button',{type:'button',className:'btn',textContent:'تحديد المكان بالمؤشر',onclick:()=>move(i)}))}
export function open(i,step=0,err=''){const fresh=i===V.temp;F={i,step,loc:false};V.sel=i;if(fresh)setTemp(i,step);
  const head=el('div',{className:'hd'},el('h2',{textContent:fresh?'ملاحظة جديدة':`تعديل الملاحظة ${num(i)}`}),el('button',{type:'button',className:'x','aria-label':fresh?'إغلاق النموذج':'إغلاق',textContent:'✕',onclick:()=>{if(fresh)quit();else{F=null;openIssue(i)}}}));
  const pin=el('button',{type:'button',id:'fPin','aria-expanded':'false',onclick:()=>{F.loc=!F.loc;locBox()}});pin.innerHTML=IC.pin;pin.append(el('span'),el('em',{textContent:'تغيير'}));
  put('form',head,pin,el('div',{id:'fLoc',hidden:true}),el('div',{id:'fTabs',role:'tablist','aria-label':'خطوات الملاحظة'},...STEPS.map((t,n)=>el('button',{type:'button',role:'tab','aria-selected':String(n===step),textContent:t,onclick:()=>open(i,n)}))),el('div',{id:'fBody'}),el('div',{id:'fFoot'}));
  if(!wide.matches)document.body.classList.add('tall');[pics,text,meta][step]();locBox();redraw();
  if(err==='title'){const t=$('fBody').querySelector('[name=title]');t.closest('label').after(el('p',{id:'fErr',className:'err',role:'alert',textContent:'اكتب عنوانًا، أو اختر من العناوين الجاهزة.'}));t.focus()}
  if(err==='source')$('fBody').querySelector('[data-k=source]').after(el('p',{id:'fErr',className:'err',role:'alert',textContent:'من صاحب الملاحظة؟ يُحفظ اختيارك للمرات القادمة.'}))}
/** يغلق حالة النموذج عند فتح شيء آخر */
export const leave=()=>{F=null};

// ---------- أدوات الملاحظة الموجودة ----------
export async function move(i){const step=F?.step??-1,back=()=>step<0?openIssue(i):open(i,step),fresh=i===V.temp,h=await aim({title:'نقل العلامة',ok:'ضع العلامة هنا',skip:i,roomOnly:fresh});if(!h)return back();
  const old=clone({position:i.position,room:i.room,position_approx:i.position_approx||false,element:i.element}),set=o=>{Object.assign(i,o);if(!i.position_approx)delete i.position_approx};
  set({position:h.pos,room:h.room,position_approx:!!h.approx,...(fresh||!i.element?{element:h.element}:{})});F=step<0?null:{i,step};keep(i);back();if(!fresh)toast('نُقلت العلامة.',false,5000,{t:'تراجع',f:()=>{set(old);keep(i);if(V.sel===i)openIssue(i,true);else redraw()}})}
async function del(i){if(!await dialog('حذف الملاحظة؟',`"${i.title}"\nتُحذف من الموقع بعد الرفع.`,[{t:'حذف',v:1,c:'del'},{t:'إلغاء',v:0}]))return;const r=remove(i);let undone=false;closePanel();bar();refresh();
  toast(`حُذفت الملاحظة ${num(i)}.`,false,5000,{t:'تراجع',f:()=>{undone=true;r.undo();bar();refresh();openIssue(i,true)}});setTimeout(()=>{if(!undone)r.drop()},5400)}
export function tools(i){F=null;const w=wait.get(i);const g=seg('status','الحالة',ST,()=>i.status,v=>{i.status=v;commit(i);openIssue(i)},'qs');
  return[el('div',{className:'tl'},g,el('div',{className:'cap'},ib('cam','صورة بعد الإصلاح','pri',()=>ask(i,'after_photos',true)),ib('alb','من الألبوم','',()=>ask(i,'after_photos',false))),w?el('p',{className:'nopic',role:'status',textContent:'جاري تجهيز الصورة'}):null,
    el('div',{className:'row t3'},el('button',{type:'button',className:'btn',textContent:'تعديل',onclick:()=>open(i,1)}),el('button',{type:'button',className:'btn',textContent:'نقل العلامة',onclick:()=>move(i)}),el('button',{type:'button',className:'btn del',textContent:'حذف',onclick:()=>del(i)})))]}
