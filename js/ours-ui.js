// واجهة القسم الخاص "لنا": الخامات، والشمس، وملاحظات التأثيث. تُحمّل عند أول فتح في وضع التعديل.
import {$,el,toast,shrink} from './util.js';
import {V} from './scene.js';
import {roomName,openBox} from './ui.js';
import {O,load,image,addImage,room,touch,filled} from './ours.js';
import {saveButton} from './edit.js';
const TABS=[['mat','الخامات'],['sun','الشمس والتوصيات'],['fur','ملاحظات التأثيث']];
let box=null,tab='mat',at='living',back=null,io=null,startSun=()=>{};
export const isOpen=()=>!!box;
export function close(){if(!box)return;io?.disconnect();box.remove();box=null;$('bOurs')?.setAttribute('aria-expanded','false');back?.focus?.({preventScroll:true})}
export async function open(o={}){if(o.sun)startSun=o.sun;if(box)return close();back=document.activeElement;
  const body=el('div',{id:'oBody',role:'tabpanel',tabIndex:-1}),tl=el('div',{className:'otabs',role:'tablist','aria-label':'أقسام لنا'},...TABS.map(([k,t])=>el('button',{type:'button',role:'tab',id:'ot-'+k,'aria-controls':'oBody','data-t':k,textContent:t,onclick:()=>go(k)})));
  tl.addEventListener('keydown',e=>{const n=TABS.findIndex(t=>t[0]===tab),d={ArrowLeft:1,ArrowRight:-1}[e.key];if(!d)return;e.preventDefault();go(TABS[(n+d+TABS.length)%TABS.length][0]);tl.querySelector('[aria-selected=true]').focus()});
  box=el('section',{id:'ours','aria-label':'لنا'},el('div',{className:'otop'},el('div',{className:'ohd'},el('h2',{textContent:'لنا'}),el('p',{textContent:'خاص بكم، ولا يظهر في وضع المشاهدة.'}),saveButton(),el('button',{type:'button',className:'x','aria-label':'إغلاق',textContent:'✕',onclick:close})),tl),body);
  document.querySelector('main').append(box);$('bOurs')?.setAttribute('aria-expanded','true');box.querySelector('.x').focus({preventScroll:true});
  if(!O.data){body.replaceChildren(el('p',{className:'empty',textContent:'جاري الفتح'}));try{await load()}catch{if(box)body.replaceChildren(el('p',{className:'empty',textContent:'تعذّر فتح القسم. تأكد من الاتصال ثم افتحه مرة أخرى.'}));return}}
  if(box)go(tab)}
// Esc يغلق القسم، إلا إذا كانت فوقه صورة مكبّرة أو نافذة
addEventListener('keydown',e=>{if(e.key==='Escape'&&box&&$('box').hidden&&!document.querySelector('dialog[open]')){e.stopImmediatePropagation();close()}},true);
function go(k){tab=k;io?.disconnect();io=new IntersectionObserver(l=>{for(const e of l)if(e.isIntersecting){io.unobserve(e.target);fill(e.target)}},{root:$('oBody'),rootMargin:'300px'});
  for(const b of box.querySelectorAll('[role=tab]')){const s=b.dataset.t===k;b.setAttribute('aria-selected',String(s));b.tabIndex=s?0:-1}
  const b=$('oBody');b.setAttribute('aria-labelledby','ot-'+k);b.replaceChildren({mat:materials,sun,fur}[k]());b.scrollTop=0}

// ---------- الصور المشفرة: تُفك عند ظهورها ----------
async function fill(m){try{m.src=await image(m.dataset.id)}catch{m.replaceWith(el('span',{className:'nopic',textContent:'تعذّر فتح الصورة'}))}}
function pic(id,alt){const m=el('img',{alt,decoding:'async','data-id':id});io.observe(m);return m}
async function zoom(l,n){try{const u=await Promise.all(l.map(p=>image(p.id)));openBox(l.map((p,i)=>({u:u[i],t:p.t})),n)}catch{toast('تعذّر فتح الصورة. تأكد من الاتصال.',true)}}

// ---------- الخامات ----------
const chip=h=>h?el('i',{className:'sw',style:'background:'+h}):null,hexOf=h=>h?el('bdi',{className:'hx',textContent:h}):null;
function materials(){return el('div',{className:'mats'},...O.data.materials.map(m=>{
  const l=[m.photo&&{id:m.photo,t:m.name+'، صورة حقيقية',c:'صورة حقيقية'},m.render&&{id:m.render,t:m.name+'، من النموذج',c:'من النموذج'}].filter(Boolean),row=(a,...b)=>b.some(Boolean)?[el('dt',{textContent:a}),el('dd',{},...b)]:[],g=m.grout;
  return el('article',{className:'mat','data-k':m.key},l.length?el('div',{className:'mp'+(l.length===1?' one':'')},...l.map((p,n)=>el('button',{type:'button','aria-label':'تكبير: '+p.t,onclick:()=>zoom(l,n)},pic(p.id,p.t),el('span',{textContent:p.c})))):null,
    el('div',{className:'mh'},el('h3',{textContent:m.name}),el('em',{className:/^مقيس/.test(m.confidence)?'ok':'',textContent:m.confidence})),
    el('dl',{},...row('المكان',m.where),...row('المقاس',m.size),...row('اللون',chip(m.hex),m.color,hexOf(m.hex)),...row('أقرب RAL',m.ral),...row('اللمعة',m.finish),...(g?row('الترويبة',chip(g.hex),g.desc+(g.width?'، '+g.width:''),hexOf(g.hex)):[]),...row('ملاحظات',m.notes)))}))}

// ---------- الشمس ----------
const nf=n=>String(Math.round(n*10)/10),hrs=([a,b])=>nf(a)===nf(b)?nf(b):nf(a)+' إلى '+nf(b);
function sun(){const s=O.data.sun,S3=[['summer','الصيف'],['equinox','الاعتدال'],['winter','الشتاء']];
  return el('div',{className:'osun'},el('div',{className:'ogo'},el('p',{textContent:'شاهد الشمس والظلال على النموذج نفسه، بأي تاريخ وساعة.'}),el('button',{type:'button',className:'btn pri',id:'oSun',textContent:'تشغيل وضع الشمس',onclick:()=>{back=null;close();startSun()}})),
    el('h3',{textContent:'ساعات الشمس في اليوم وعمق وصولها'}),el('table',{},el('thead',{},el('tr',{},...['الغرفة',...S3.map(x=>x[1])].map(t=>el('th',{scope:'col',textContent:t})))),
      el('tbody',{},...s.rooms.map(r=>el('tr',{},el('th',{scope:'row',textContent:roomName(r.room)}),...S3.map(([k])=>el('td',{title:r[k].time||''},el('b',{textContent:hrs(r[k].hours)+' س'}),el('small',{textContent:'تصل '+r[k].reach.toFixed(1)+' م'}))))))),
    el('p',{className:'osm',textContent:'بلا شمس مباشرة: '+s.none.map(roomName).join('، ')+'.'}),...s.notes.map(t=>el('p',{className:'osm',textContent:t})),
    el('div',{className:'recs'},...s.recs.map(r=>el('section',{},el('h3',{textContent:r.title}),el('ul',{},...r.items.map(t=>el('li',{textContent:t})))))))}

// ---------- ملاحظات التأثيث ----------
const digits=s=>s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫،,]/g,'.').replace(/[^\d.]/g,'').replace(/(\..*)\./g,'$1').slice(0,6);
function fur(){const r=room(at),put=()=>touch(at,r).catch(()=>toast('تعذّر الحفظ في هذا المتصفح. احفظ على GitHub الآن.',true)).finally(marks);
  const chips=el('div',{className:'orm',role:'group','aria-label':'الغرفة'},...[...Object.keys(V.L.rooms),'general'].map(k=>el('button',{type:'button','data-r':k,'aria-pressed':String(k===at),textContent:roomName(k),onclick:()=>{const x=chips.scrollLeft;at=k;go('fur');box.querySelector('.orm').scrollLeft=x}})));
  const marks=()=>{for(const b of chips.children)b.classList.toggle('has',filled(b.dataset.r))};marks();
  const list=el('div',{className:'oit'}),pics=el('div',{className:'pk'});
  const line=i=>{const n=(k,t)=>el('label',{},t,el('input',{className:'fld',name:k,inputMode:'decimal',autocomplete:'off',value:i[k]||'',oninput:e=>{const v=digits(e.target.value);if(v!==e.target.value)e.target.value=v;i[k]=v;put()}}));
    const d=el('div',{className:'oi'},el('label',{},'القطعة',el('input',{className:'fld',name:'n',maxLength:80,value:i.n,placeholder:'مثال: كنبة',oninput:e=>{i.n=e.target.value;put()}})),n('w','العرض'),n('d','العمق'),n('h','الارتفاع'),el('button',{type:'button',className:'x','aria-label':'حذف القياس',textContent:'✕',onclick:()=>{r.items.splice(r.items.indexOf(i),1);d.remove();put()}}));return d};
  list.append(...r.items.map(line));
  const file=el('input',{type:'file',accept:'image/*',multiple:true,hidden:true,id:'oFile',onchange:async()=>{const fs=[...file.files];file.value='';let n=0;for(const f of fs)try{const[b]=await shrink(f,1280);r.images.push(await addImage(b));n++}catch(e){toast(e.message||'تعذّرت إضافة الصورة',true)}if(n){await put();if(box)draw();toast(n===1?'أُضيفت الصورة':`أُضيفت ${n} صور`)}}});
  const draw=()=>pics.replaceChildren(...r.images.map((id,n)=>el('div',{},el('button',{type:'button','aria-label':`تكبير الصورة ${n+1}`,onclick:()=>zoom(r.images.map(id=>({id,t:'صورة إلهام'})),n)},pic(id,'')),el('button',{type:'button',className:'rm','aria-label':'إزالة الصورة',textContent:'✕',onclick:()=>{r.images.splice(n,1);put();draw()}}))),el('button',{type:'button',className:'add',textContent:'إضافة صور',onclick:()=>file.click()}));draw();
  return el('div',{className:'ofur'},chips,el('label',{},'أفكار '+roomName(at),el('textarea',{className:'fld',rows:5,maxLength:4000,name:'text',value:r.text,placeholder:'أثاث، ألوان، أشياء نحتاجها',oninput:e=>{r.text=e.target.value;put()}})),
    el('h3',{textContent:'قياسات (سم)'}),list,el('button',{type:'button',className:'btn',id:'oAdd',textContent:'إضافة قياس',onclick:()=>{const i={n:'',w:'',d:'',h:''};r.items.push(i);const d=line(i);list.append(d);d.querySelector('input').focus()}}),
    el('h3',{textContent:'صور إلهام'}),pics,file)}
