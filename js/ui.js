// الواجهة: العدادات، القائمة، لوحة الملاحظة، عارض الصور، التقرير
import {$,el,ST,SEV,stOf,sevN,isFixed,num,hashOf,fmtDate,fold,toast,wide,land} from './util.js';
import {S,src} from './store.js';
import {SRC} from './names.js';
import {V,setInset,redraw,flyTo,focus} from './scene.js';
export const F={q:'',room:'',st:'',sev:'',by:'',open:false};
export const U={tools:null,photos:[]}; // tools: أدوات التعديل داخل لوحة الملاحظة (form.js)
export const roomName=r=>r==='general'?'عام':V.L.rooms[r]?.ar||r;
const roomOrder=()=>[...Object.keys(V.L.rooms),'general'];
export const filtered=()=>{const q=fold(F.q).trim();return S.issues.filter(i=>(!F.room||i.room===F.room)&&(!F.st||i.status===F.st)&&(!F.sev||i.severity===F.sev)&&(!F.by||i.source.includes(F.by))&&(!q||fold([num(i),i.title,i.description,i.element,roomName(i.room),i.assignee].join(' ')).includes(q)))};
export const roomKeys=()=>[...Object.keys(V.L.rooms),'general'];
const active=()=>[F.q,F.room,F.st,F.sev,F.by].filter(Boolean).length;

// ---------- العدادات ----------
export function stats(){const n=v=>S.issues.filter(i=>i.status===v).length,fx=S.issues.filter(isFixed).length,all=S.issues.length,p=all?Math.round(fx/all*100):0;
  const b=(t,c,v,k)=>el('button',{type:'button',className:'stat '+c,'aria-pressed':String(F.st===v&&(v!==''||F.st==='')),onclick:()=>{F.st=v;openList()}},el('b',{textContent:k}),el('span',{textContent:t}));
  $('stats').replaceChildren(b('الإجمالي','all','',all),b('مفتوحة','open',ST[0].v,n(ST[0].v)),b('قيد الإصلاح','prog',ST[1].v,n(ST[1].v)),el('span',{className:'stat done',title:'تم الإصلاح أو أُغلقت'},el('b',{textContent:fx}),el('span',{textContent:'أُصلحت'})));
  $('bar').firstElementChild.style.width=p+'%';$('bar').setAttribute('aria-valuenow',p);$('pct').textContent=`أُنجز ${p}%`}

// ---------- اللوحة ----------
let view='';
function put(kind,...k){view=kind;$('panel').className=kind;$('panel').replaceChildren(...k.flat().filter(Boolean));document.body.classList.add('sheet');document.body.classList.remove('peek');$('side').scrollTop=$('panel').scrollTop=0;fitInset()}
export function fitInset(){if(V.aim){$('stage').style.setProperty('--aim',$('aim').offsetHeight+'px');setInset(Math.max(0,$('stage').getBoundingClientRect().bottom-$('aim').getBoundingClientRect().top));return}$('stage').style.setProperty('--sun',$('sunp').offsetHeight+'px');if(wide.matches||land.matches||!document.body.classList.contains('sheet')){const n=$('sunp');setInset(n.hidden||!n.offsetHeight?0:Math.max(0,$('stage').getBoundingClientRect().bottom-n.getBoundingClientRect().top));return}const s=$('stage').getBoundingClientRect(),p=$('side').getBoundingClientRect();setInset(Math.max(0,Math.min(s.height*.8,s.bottom-p.top)))}
const ro=new ResizeObserver(()=>V.L&&fitInset());ro.observe($('side'));ro.observe($('sunp'));wide.addEventListener('change',()=>{if(V.L){wide.matches&&!view&&openList();fitInset()}});land.addEventListener('change',()=>V.L&&fitInset());
// ---------- سحب اللوحة: ثلاثة ارتفاعات (صغير، نصف، كامل)، والسحب لأسفل الصغير يغلقها ----------
const snap=c=>{document.body.classList.toggle('tall',c==='tall');document.body.classList.toggle('peek',c==='peek')};
{const side=$('side');let d=null,eat=false;const flat=()=>wide.matches||land.matches,vh=()=>innerHeight;
  side.addEventListener('pointerdown',e=>{eat=false;if(flat()||e.button||!(e.target.id==='grip'||e.target.closest('.hd')&&!e.target.closest('button')))return;d={id:e.pointerId,y:e.clientY,h:side.offsetHeight,t:e.timeStamp,v:0,l:e.clientY,on:false}});
  side.addEventListener('pointermove',e=>{if(d?.id!==e.pointerId)return;const y=e.clientY-d.y;if(!d.on&&Math.abs(y)<6)return;if(!d.on)try{side.setPointerCapture(e.pointerId)}catch{}d.on=true;side.classList.add('drag');const dt=Math.max(1,e.timeStamp-d.t);d.v=d.v*.6+(e.clientY-d.l)/dt*.4;d.l=e.clientY;d.t=e.timeStamp;side.style.height=Math.max(60,Math.min(vh()*.94,d.h-y))+'px'});
  const end=e=>{if(d?.id!==e.pointerId)return;const q=d;d=null;if(!q.on)return;eat=true;setTimeout(()=>eat=false,80);side.classList.remove('drag');const v=e.timeStamp-q.t>80?0:Math.max(-.27,Math.min(.27,q.v*.22)),h=side.offsetHeight/vh()-v,S=[['peek',.3],['',.58],['tall',.92]];side.style.height='';if(h<(q.h<vh()*.4?.14:.05)&&!V.temp){closePanel();return}snap(S.reduce((a,b)=>Math.abs(b[1]-h)<Math.abs(a[1]-h)?b:a)[0]);fitInset()};
  side.addEventListener('pointerup',end);side.addEventListener('pointercancel',end);
  $('grip').onclick=()=>{if(eat)return;snap(document.body.classList.contains('tall')?'':'tall');fitInset()};
  // عند الكتابة تأخذ اللوحة الارتفاع الكامل، فلا يغطيها لوح المفاتيح
  side.addEventListener('focusin',e=>{if(!flat()&&matchMedia('(pointer:coarse)').matches&&e.target.matches('input:not([type=file]):not([type=range]),textarea')){snap('tall');fitInset()}})}
const setHash=h=>{const u=location.pathname+location.search+(h?'#'+h:'');if(location.hash!==(h?'#'+h:''))history.replaceState(null,'',u)};
export function closePanel(){V.sel=null;setHash('');if(wide.matches)return openList();view='';$('panel').className='';document.body.classList.remove('sheet','tall','peek');fitInset();redraw()}
const X=(t='إغلاق')=>el('button',{type:'button',className:'x','aria-label':t,textContent:'✕',onclick:closePanel});
export const refresh=()=>{stats();chips();redraw();if(view==='list')list()};

const thumbOf=i=>i.photos[0]||i.render;
const thumb=i=>{const t=thumbOf(i);return t?el('img',{src:src(t,true),loading:'lazy',decoding:'async',alt:'',onerror:e=>e.target.replaceWith(el('span',{className:'noimg'}))}):el('span',{className:'noimg'})};
export function openList(){V.sel=null;setHash('');list(true)}
function list(fresh){const sel=(k,label,opts)=>el('select',{'aria-label':label,className:'fld'+(F[k]?' on':''),onchange:e=>{F[k]=e.target.value;rows();stats();chips();redraw()}},el('option',{value:'',textContent:label}),...opts.map(([v,t])=>el('option',{value:v,textContent:t||v,selected:F[k]===v})));
  const box=el('div',{className:'rows'}),cnt=el('p',{className:'cnt',role:'status'}),clear=el('button',{type:'button',className:'link',textContent:'مسح الفلاتر',onclick:()=>{Object.assign(F,{q:'',room:'',st:'',sev:'',by:''});refresh();list()}});
  const rows=()=>{const l=filtered().sort((a,b)=>isFixed(a)-isFixed(b)||sevN(a)-sevN(b)||num(a)-num(b));cnt.textContent=active()?`${l.length} من ${S.issues.length} ملاحظة`:`${l.length} ملاحظة`;clear.hidden=!active();
    box.replaceChildren(...l.map(i=>el('button',{type:'button',className:'li','data-id':i.id,onclick:()=>openIssue(i,true)},thumb(i),el('span',{className:'tx'},el('b',{textContent:i.title||'بلا عنوان'}),el('small',{textContent:`${num(i)} · ${roomName(i.room)}${i.element?' · '+i.element:''}`}),el('span',{className:'tags'},tag(i),el('em',{className:'sv s'+sevN(i),textContent:i.severity}))))));
    if(!l.length)box.append(el('p',{className:'empty',textContent:'لا توجد ملاحظات تطابق البحث.'}))};
  const y=$('side').scrollTop;
  const flt=el('div',{className:'flt'},el('input',{type:'search',className:'fld',placeholder:'ابحث في الملاحظات','aria-label':'ابحث في الملاحظات',value:F.q,oninput:e=>{F.q=e.target.value;rows();redraw()}}),
    sel('room','كل الغرف',roomOrder().map(k=>[k,roomName(k)])),sel('st','كل الحالات',ST.map(s=>[s.v])),sel('sev','كل الأولويات',SEV.map(s=>[s,'أولوية '+s])),sel('by','كل المصادر',SRC.slice(0,2).map(s=>[s])));
  put('list',el('div',{className:'hd'},el('h2',{textContent:'الملاحظات'}),wide.matches?null:X()),flt,el('div',{className:'sub'},cnt,clear),box);rows();if(!fresh)$('side').scrollTop=y;redraw()}
const tag=i=>el('em',{className:'st '+stOf(i).c,textContent:i.status});

export const gallery=i=>[...i.photos.map(f=>({f,t:U.photos.find(p=>p.f===f)?.t||i.title,k:i.after_photos.length?'قبل الإصلاح':''})),...i.after_photos.map(f=>({f,t:'بعد الإصلاح',k:'بعد الإصلاح',after:true})),...(i.render?[{f:i.render,t:'رسم من النموذج، ليست صورة حقيقية',k:'رسم من النموذج، ليست صورة حقيقية'}]:[])];
export function strip(g){if(!g.length)return el('p',{className:'nopic',textContent:'لا توجد صورة لهذه الملاحظة بعد.'});
  const dots=el('div',{className:'dots','aria-hidden':'true'},...g.map((_,n)=>el('i',{className:n?'':'on'})));
  const s=el('div',{className:'pics'+(g.length===1?' one':'')},...g.map((p,n)=>el('button',{type:'button','aria-label':`تكبير الصورة ${n+1} من ${g.length}`,onclick:()=>openBox(g,n)},el('img',{src:src(p.f),style:`background-image:url("${src(p.f,true)}")`,loading:n?'lazy':'eager',decoding:'async',alt:p.t,onerror:e=>{const b=e.target.closest('button');const k=[...s.children].indexOf(b);dots.children[k]?.remove();b.remove();if(!s.children.length)s.replaceWith(el('p',{className:'nopic',textContent:'لا توجد صورة لهذه الملاحظة بعد.'}))}}),p.k?el('span',{className:p.after?'aft':'',textContent:p.k}):null)));
  s.addEventListener('scroll',()=>{const k=Math.round(Math.abs(s.scrollLeft)/(s.firstElementChild?.offsetWidth+8||1));[...dots.children].forEach((d,n)=>d.className=n===k?'on':'')},{passive:true});return el('div',{className:'gal'},s,g.length>1?dots:null)}
function compare(i){if(!i.photos.length||!i.after_photos.length)return null;const a=el('img',{src:src(i.after_photos[0]),alt:'بعد الإصلاح',className:'a'}),r=el('input',{type:'range',min:0,max:100,value:50,'aria-label':'مقارنة قبل وبعد الإصلاح'}),d=el('div',{className:'cmp',style:'--p:50%'},el('img',{src:src(i.photos[0]),alt:'قبل الإصلاح'}),a,el('u'),el('span',{className:'bf',textContent:'قبل'}),el('span',{className:'af',textContent:'بعد'}),r);r.oninput=()=>d.style.setProperty('--p',r.value+'%');return el('section',{},el('h3',{textContent:'قبل الإصلاح وبعده'}),d)}
export const link=i=>location.origin+location.pathname+'#'+hashOf(i);
async function share(i){const u=link(i),t=`ملاحظة ${num(i)}: ${i.title} (${roomName(i.room)})`;if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({title:t,text:t,url:u});return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(u);toast('نُسخ رابط الملاحظة')}catch{const x=el('input',{value:u});document.body.append(x);x.select();const ok=document.execCommand('copy');x.remove();toast(ok?'نُسخ رابط الملاحظة':'انسخ الرابط من شريط العنوان',!ok)}}
export function openIssue(i,move){V.sel=i;setHash(hashOf(i));
  const row=(a,b)=>b?[el('dt',{textContent:a}),el('dd',{},b)]:[],l=filtered(),n=l.indexOf(i),go=d=>openIssue(l[(n+d+l.length)%l.length],true),g=gallery(i);
  const note=[i.needs_review&&'ملاحظة من الصور لم يؤكدها المالك بعد.',i.position_approx&&'مكان العلامة تقريبي.',i.drawn_from_description&&'العيب مرسوم في النموذج من الوصف، ويحتاج صورة.'].filter(Boolean).join(' ');
  put('issue',el('div',{className:'hd'},el('div',{},wide.matches?el('button',{type:'button',className:'link',textContent:'كل الملاحظات',onclick:closePanel}):null,el('h2',{textContent:i.title})),X()),
    el('div',{className:'tags top'},el('span',{className:'no',textContent:'رقم '+num(i)}),tag(i),el('em',{className:'sv s'+sevN(i),textContent:'أولوية '+i.severity})),
    ...(U.tools?U.tools(i):[]),
    el('div',{className:'row'},el('button',{type:'button',className:'btn'+(U.tools?'':' pri'),textContent:'اذهب للموقع',onclick:()=>{if(!wide.matches&&!land.matches)snap('peek');flyTo(i)}}),el('button',{type:'button',className:'btn',textContent:'مشاركة الرابط',onclick:()=>share(i)})),
    strip(g),i.description?el('p',{className:'desc',textContent:i.description}):null,compare(i),
    el('dl',{},...row('الغرفة',roomName(i.room)),...row('العنصر',i.element),...row('المصدر',i.source),...row('التاريخ',fmtDate(i.date)),...row('المسؤول',i.assignee),...row('تاريخ الاستحقاق',fmtDate(i.due)),...row('آخر تحديث',i.updated&&i.updated.slice(0,10)!==i.date?fmtDate(i.updated):'')),
    note?el('p',{className:'note',textContent:note}):null,
    n>=0&&l.length>1?el('div',{className:'row nx'},el('button',{type:'button',className:'btn',textContent:'السابقة',onclick:()=>go(-1)}),el('button',{type:'button',className:'btn',textContent:'التالية',onclick:()=>go(1)})):null);
  $('panel').focus({preventScroll:true});if(move)focus(i);redraw()}
export {put,X};

// ---------- الغرف ----------
export function chips(pick){if(pick)chips.pick=pick;for(const n of[$('rooms'),$('jump')])n.replaceChildren(...Object.entries(V.L.rooms).map(([k,r])=>{const c=S.issues.filter(i=>i.room===k&&!isFixed(i)).length;return el('button',{type:'button',role:n.id==='jump'?'menuitem':null,'data-r':k,onclick:()=>chips.pick(k)},r.ar,c?el('small',{textContent:c,'aria-label':`${c} غير مُصلحة`}):null)}))}

// ---------- عارض الصور: قرصة للتكبير وسحب للتنقل ----------
const bx={l:[],n:0,s:1,x:0,y:0,p:new Map(),d:0,m:0,t:0},bi=$('box').querySelector('img');let back=null;
const bT=()=>bi.style.transform=`translate(${bx.x}px,${bx.y}px) scale(${bx.s})`;
function pic(n){bx.n=(n+bx.l.length)%bx.l.length;const p=bx.l[bx.n];bi.src=p.u||src(p.f);bi.alt=p.t;bx.s=1;bx.x=bx.y=0;bT();$('bxN').textContent=[bx.l.length>1?`${bx.n+1} / ${bx.l.length}`:'',p.k||p.t].filter(Boolean).join(' · ');$('bxPrev').hidden=$('bxNext').hidden=bx.l.length<2}
export function openBox(l,n){back=document.activeElement;bx.l=l;$('box').hidden=false;pic(n);$('bxClose').focus()}
const boxClose=()=>{$('box').hidden=true;bi.removeAttribute('src');back?.focus?.({preventScroll:true})};
$('bxClose').onclick=boxClose;$('bxPrev').onclick=()=>pic(bx.n-1);$('bxNext').onclick=()=>pic(bx.n+1);
const zb=(k,X,Y)=>{const o=bx.s;bx.s=Math.max(1,Math.min(7,o*k));k=bx.s/o;const a=X-innerWidth/2,b=Y-innerHeight/2;bx.x=a-(a-bx.x)*k;bx.y=b-(b-bx.y)*k;if(bx.s===1)bx.x=bx.y=0;bT()};
const area=$('box');area.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();try{area.setPointerCapture(e.pointerId)}catch{}bx.p.set(e.pointerId,[e.clientX,e.clientY]);bx.d=0;if(bx.p.size===1){bx.m=0;bx.v=0;const t=Date.now();if(t-bx.t<300){zb(bx.s>1?.01:2.6,e.clientX,e.clientY);bx.t=0}else bx.t=t}else bx.t=0});
area.addEventListener('pointermove',e=>{const p=bx.p.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;bx.m+=dx;
  if(bx.p.size===2){const[a,b]=[...bx.p.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(bx.d)zb(d/bx.d,(a[0]+b[0])/2,(a[1]+b[1])/2);bx.d=d;bx.m=0}else if(bx.s>1){bx.x+=dx;bx.y+=dy;bT()}else bi.style.transform=`translateX(${bx.m}px)`});
const bu=e=>{if(!bx.p.delete(e.pointerId))return;bx.d=0;if(!bx.p.size&&bx.s===1){if(Math.abs(bx.m)>55&&bx.l.length>1)pic(bx.n+(bx.m>0?1:-1));else bT()}};area.addEventListener('pointerup',bu);area.addEventListener('pointercancel',bu);
area.addEventListener('wheel',e=>{e.preventDefault();zb(Math.exp(-e.deltaY*.002),e.clientX,e.clientY)},{passive:false});
addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if(!$('box').hidden){if(e.key==='Escape')boxClose();else if(e.key==='ArrowLeft')pic(bx.n+1);else if(e.key==='ArrowRight')pic(bx.n-1);return}
  if(e.key==='Escape'){if(!$('report').hidden)closeReport();else if(document.body.classList.contains('sheet')&&!V.temp&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName))closePanel()}});

// ---------- التقرير المطبوع ----------
const closeReport=()=>{$('report').hidden=true;document.body.classList.remove('rep')};
export async function report(){const o=roomOrder(),l=[...S.issues].sort((a,b)=>sevN(a)-sevN(b)||o.indexOf(a.room)-o.indexOf(b.room)||num(a)-num(b)),imgs=[];
  const im=i=>{const t=isFixed(i)&&i.after_photos[0]||thumbOf(i);if(!t)return el('small',{textContent:'بلا صورة'});const e=el('img',{src:src(t,true),alt:''});e.addEventListener('error',()=>e.replaceWith(el('small',{textContent:'بلا صورة'})));imgs.push(e);return e};
  const line=i=>el('tr',{},el('td',{className:'n',textContent:num(i)}),el('td',{className:'p'},im(i)),
    el('td',{},el('b',{textContent:i.title}),el('p',{textContent:i.description}),i.assignee||i.due?el('small',{textContent:[i.assignee&&'المسؤول: '+i.assignee,i.due&&'الاستحقاق: '+fmtDate(i.due)].filter(Boolean).join('، ')}):null),
    el('td',{},roomName(i.room),i.element?el('small',{textContent:i.element}):null),el('td',{},tag(i),el('small',{textContent:i.source})));
  const groups=SEV.map((s,k)=>[s,l.filter(i=>sevN(i)===k)]).filter(g=>g[1].length);
  $('report').replaceChildren(el('div',{className:'rbar'},el('button',{type:'button',className:'btn pri',textContent:'طباعة أو حفظ PDF',onclick:()=>window.print()}),el('button',{type:'button',className:'btn',textContent:'رجوع',onclick:closeReport})),
    el('article',{},el('header',{},el('h1',{textContent:'تقرير ملاحظات الشقة'}),el('p',{},el('bdi',{textContent:'شقة مرسية 3BR'}),'، ',el('bdi',{textContent:fmtDate(new Date().toISOString())})),
      el('ul',{},...[['الإجمالي',l.length],...ST.map(s=>[s.v,l.filter(i=>i.status===s.v).length])].map(([t,n])=>el('li',{},el('b',{textContent:n}),t)))),
      ...groups.map(([s,r])=>el('table',{},el('caption',{textContent:`أولوية ${s} (${r.length})`}),el('thead',{},el('tr',{},...['رقم','الصورة','الملاحظة','المكان','الحالة'].map(t=>el('th',{scope:'col',textContent:t})))),el('tbody',{},...r.map(line))))));
  $('report').hidden=false;document.body.classList.add('rep');$('report').scrollTop=0;await Promise.all(imgs.map(e=>e.complete?0:new Promise(r=>{e.addEventListener('load',r);e.addEventListener('error',r)})));$('report').dataset.ready='1'}
