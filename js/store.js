// البيانات: تحميل الملاحظات، والمسودة المحلية، والصور المعلقة. الرفع والدمج في sync.js، ويُحمّل في وضع التعديل فقط
import {ST,retry,today,num} from './util.js';
import {clean} from './names.js';
const K_DRAFT='marsia-draft-v6';
// site: الصور التي يعرضها الموقع المنشور فعلًا (غير remote، لأن الموقع يتأخر دقيقة بعد الحفظ)
const site=new Set();
export const S={issues:[],remote:[],draft:{base:{},snap:{},mine:{},gone:{},temp:null},hold:[],pending:new Map(),urls:new Map(),onchange:()=>{},extra:null}; // extra: القسم الخاص (ours.js) يُحفظ في نفس commit

export const norm=i=>clean({element:'',description:'',severity:'متوسطة',status:ST[0].v,source:'',assignee:'',due:'',date:today(),updated:'',...i,photos:[...(i.photos||[])],after_photos:[...(i.after_photos||[])]});
export const now=()=>new Date().toISOString();
export const clone=i=>JSON.parse(JSON.stringify(i));

// ---------- IndexedDB للصور التي لم تُرفع بعد ----------
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('marsia',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
export const tx=async(m,f)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('photos',m),r=f(t.objectStore('photos'));t.oncomplete=()=>{d.close();ok(r&&r.result)};t.onerror=t.onabort=()=>{d.close();no(t.error)}})};
export async function loadPending(){try{const k=await tx('readonly',s=>s.getAllKeys()),v=await tx('readonly',s=>s.getAll());k.forEach((n,i)=>S.pending.has(n)||S.pending.set(n,v[i]))}catch{}}
export async function addPhoto(name,full,thumb){const v={full:await full.arrayBuffer(),thumb:await thumb.arrayBuffer()};S.pending.set(name,v);await tx('readwrite',s=>s.put(v,name))}
async function dropPhoto(name){S.pending.delete(name);for(const k of['f:'+name,'t:'+name]){const u=S.urls.get(k);if(u){URL.revokeObjectURL(u);S.urls.delete(k)}}try{await tx('readwrite',s=>s.delete(name))}catch{}}
/** رابط الصورة: من الجهاز إن لم تُنشر بعد، وإلا من الموقع */
export function src(name,thumb=false){const p=S.pending.get(name);if(!p)return(thumb?'thumbs/':'photos/')+encodeURIComponent(name.startsWith('u_')?name:name.replace(/\.jpe?g$/i,'.webp')); // صور الفحص منشورة WebP، وما يُرفع من الداشبورد يبقى JPEG
 
  const k=(thumb?'t:':'f:')+name;if(!S.urls.has(k))S.urls.set(k,URL.createObjectURL(new Blob([thumb?p.thumb:p.full],{type:'image/jpeg'})));return S.urls.get(k)}

// ---------- المسودة ----------
// mine: ما عُدّل، وgone: ما حُذف، وsnap: نسخة الملاحظة قبل تعديلها (أساس الدمج)، وtemp: ملاحظة جديدة لم تكتمل
const D=()=>S.draft;
export const edits=()=>Object.values(D().mine).filter(m=>!m.saved).length+Object.values(D().gone).filter(g=>!g.saved).length;
export const unsaved=()=>edits()+(S.extra?.count()||0);
export function persist(){const d=D();try{d.temp||Object.keys(d.mine).length||Object.keys(d.gone).length?localStorage.setItem(K_DRAFT,JSON.stringify(d)):localStorage.removeItem(K_DRAFT);S.full=false}catch{S.full=true}S.onchange()}
const forget=id=>{const d=D();delete d.mine[id];delete d.base[id];delete d.snap[id]};
/** يطبّق المسودة على نسخة الموقع. الموقع يتأخر دقيقة بعد الحفظ، فتبقى التعديلات المحفوظة ظاهرة حتى تصل. */
function compose(){const d=D(),m=new Map(S.remote.map(i=>[i.id,i]));
  for(const[id,e]of Object.entries(d.mine)){const r=m.get(id);
    if(r&&r.updated===e.issue.updated&&r.uid===e.issue.uid){forget(id);continue}
    if(e.saved&&r&&r.updated!==d.base[id]&&r.updated>e.issue.updated){forget(id);continue}
    m.set(id,e.issue)}
  for(const[id,g]of Object.entries(d.gone)){if(g.saved&&(!m.has(id)||m.get(id).updated>g.at)){delete d.gone[id];delete d.base[id];delete d.snap[id]}else m.delete(id)}
  S.issues=[...m.values()].map(norm).sort((a,b)=>num(a)-num(b))}
export async function sweep(){const used=new Set(S.issues.concat(D().temp?.issue||[]).flatMap(i=>[...i.photos,...i.after_photos]).concat(S.hold,Object.values(D().mine).flatMap(e=>[...e.issue.photos,...e.issue.after_photos])));
  for(const n of[...S.pending.keys()])if(!used.has(n)||site.has(n))await dropPhoto(n)}
export async function load(){
  S.remote=(await retry(()=>fetch('data/issues.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('issues.json');return r.json()}))).map(norm);
  try{const d=JSON.parse(localStorage.getItem(K_DRAFT));if(d&&d.mine){for(const e of Object.values(d.mine))e.issue=norm(e.issue);S.draft={base:d.base||{},snap:d.snap||{},mine:d.mine,gone:d.gone||{},temp:d.temp?.issue?{...d.temp,issue:norm(d.temp.issue)}:null}}}catch{}
  for(const i of S.remote)for(const n of[...i.photos,...i.after_photos])site.add(n);
  // بعض المتصفحات تعلّق IndexedDB أحيانًا: لا نوقف فتح الصفحة، وتُقرأ الصور عند توفرها
  await Promise.race([loadPending().then(()=>S.onchange()),new Promise(r=>setTimeout(r,4000))]);compose();persist();await sweep()}
const baseOf=id=>{const d=D(),m=d.mine[id],set=r=>{d.base[id]=r?r.updated:null;d.snap[id]=r?clone(r):null};if(m?.saved)set(m.issue);else if(!(id in d.base))set(S.remote.find(i=>i.id===id))};
export function touch(i){clean(i);i.updated=now();baseOf(i.id);D().mine[i.id]={issue:clone(i)};if(!S.issues.includes(i))S.issues.push(i);persist()}
/** يحذف، ويرجع دالة "تراجع". الصور المحلية تبقى حتى يُستدعى drop() */
export function remove(i){const d=D(),id=i.id,m=d.mine[id],had=id in d.base,old={m,b:d.base[id],s:d.snap[id]},at=S.issues.indexOf(i);S.hold=[...i.photos,...i.after_photos];S.issues.splice(at,1);
  const fresh=!S.remote.some(r=>r.id===id)&&!m?.saved;if(!fresh){baseOf(id);d.gone[id]={at:now()}}else{delete d.base[id];delete d.snap[id]}delete d.mine[id];persist();
  return{undo(){const sent=d.gone[id]?.saved;delete d.gone[id];S.issues.push(i);S.issues.sort((a,b)=>num(a)-num(b));
      if(sent){d.base[id]=d.snap[id]=null;touch(i)}else{if(m)d.mine[id]=m;else delete d.mine[id];if(had){d.base[id]=old.b;d.snap[id]=old.s}else{delete d.base[id];delete d.snap[id]}persist()}S.hold=[]},
    drop(){S.hold=[];return sweep()}}}
/** الملاحظة الجديدة قبل إضافتها: تُحفظ مع كل حرف، فتبقى إن أُغلق المتصفح */
export function setTemp(issue,step=0){D().temp=issue?{issue:clone(issue),step}:null;persist()}
export function discard(){S.extra?.discard();S.draft={base:{},snap:{},mine:{},gone:{},temp:null};compose();persist();return sweep()}
export const nextId=(list=S.issues)=>'N'+String(Math.max(0,...list.map(num),...S.remote.map(num))+1).padStart(2,'0');
export const blank=(room,element,position,source)=>norm({id:nextId(),uid:Math.random().toString(36).slice(2,10),room,element,title:'',source,position});
