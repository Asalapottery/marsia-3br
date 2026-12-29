// البيانات: تحميل الملاحظات، المسودة المحلية، الصور المعلقة، والحفظ على GitHub
import {el,ST,retry,today,dialog,num} from './util.js';
import {clean} from './names.js';
export const REPO={name:'marsia-3br',branch:'main',file:'data/issues.json'};
const API='https://api.github.com', K_DRAFT='marsia-draft-v6', K_TOKEN='marsia-gh-token', K_OWNER='marsia-gh-owner';
/** حساب GitHub: من رابط الموقع نفسه (الحساب.github.io)، وإلا مما كتبه صاحب الشقة في إعدادات الحفظ */
export const owner={site:()=>/^([\w-]+)\.github\.io$/i.exec(location.hostname)?.[1]||'',get:()=>owner.site()||localStorage.getItem(K_OWNER)||'',ok:s=>/^[A-Za-z\d](?:[A-Za-z\d-]{0,38})$/.test(s),set:s=>localStorage.setItem(K_OWNER,s.trim())};
// site: الصور التي يعرضها الموقع المنشور فعلًا (غير remote، لأن الموقع يتأخر دقيقة بعد الحفظ)
const site=new Set();
export const S={issues:[],remote:[],draft:{base:{},mine:{},gone:{}},pending:new Map(),urls:new Map(),onchange:()=>{},extra:null}; // extra: القسم الخاص (ours.js) يُحفظ في نفس commit

const norm=i=>clean({element:'',description:'',severity:'متوسطة',status:ST[0].v,source:'',assignee:'',due:'',date:today(),updated:'',...i,photos:[...(i.photos||[])],after_photos:[...(i.after_photos||[])]});
const now=()=>new Date().toISOString();
export const clone=i=>JSON.parse(JSON.stringify(i));

// ---------- IndexedDB للصور التي لم تُرفع بعد ----------
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('marsia',1);r.onupgradeneeded=()=>r.result.createObjectStore('photos');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(m,f)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('photos',m),r=f(t.objectStore('photos'));t.oncomplete=()=>{d.close();ok(r&&r.result)};t.onerror=t.onabort=()=>{d.close();no(t.error)}})};
async function loadPending(){try{const k=await tx('readonly',s=>s.getAllKeys()),v=await tx('readonly',s=>s.getAll());k.forEach((n,i)=>S.pending.has(n)||S.pending.set(n,v[i]))}catch{}}
export async function addPhoto(name,full,thumb){const v={full:await full.arrayBuffer(),thumb:await thumb.arrayBuffer()};S.pending.set(name,v);await tx('readwrite',s=>s.put(v,name))}
async function dropPhoto(name){S.pending.delete(name);for(const k of['f:'+name,'t:'+name]){const u=S.urls.get(k);if(u){URL.revokeObjectURL(u);S.urls.delete(k)}}try{await tx('readwrite',s=>s.delete(name))}catch{}}
/** رابط الصورة: من الجهاز إن لم تُنشر بعد، وإلا من الموقع */
export function src(name,thumb=false){const p=S.pending.get(name);if(!p)return(thumb?'thumbs/':'photos/')+encodeURIComponent(name.startsWith('u_')?name:name.replace(/\.jpe?g$/i,'.webp')); // صور الفحص منشورة WebP، وما يُرفع من الداشبورد يبقى JPEG
 
  const k=(thumb?'t:':'f:')+name;if(!S.urls.has(k))S.urls.set(k,URL.createObjectURL(new Blob([thumb?p.thumb:p.full],{type:'image/jpeg'})));return S.urls.get(k)}

// ---------- المسودة ----------
const D=()=>S.draft;
const edits=()=>Object.values(D().mine).filter(m=>!m.saved).length+Object.values(D().gone).filter(g=>!g.saved).length;
export const unsaved=()=>edits()+(S.extra?.count()||0);
function persist(){const d=D();try{Object.keys(d.mine).length||Object.keys(d.gone).length?localStorage.setItem(K_DRAFT,JSON.stringify(d)):localStorage.removeItem(K_DRAFT);S.full=false}catch{S.full=true}S.onchange()}
/** يطبّق المسودة على نسخة الموقع. الموقع يتأخر دقيقة بعد الحفظ، فتبقى التعديلات المحفوظة ظاهرة حتى تصل. */
function compose(){const d=D(),m=new Map(S.remote.map(i=>[i.id,i]));
  for(const[id,e]of Object.entries(d.mine)){const r=m.get(id);
    if(r&&r.updated===e.issue.updated&&r.uid===e.issue.uid){delete d.mine[id];delete d.base[id];continue}
    if(e.saved&&r&&r.updated!==d.base[id]&&r.updated>e.issue.updated){delete d.mine[id];delete d.base[id];continue}
    m.set(id,e.issue)}
  for(const[id,g]of Object.entries(d.gone)){if(g.saved&&(!m.has(id)||m.get(id).updated>g.at)){delete d.gone[id];delete d.base[id]}else m.delete(id)}
  S.issues=[...m.values()].map(norm).sort((a,b)=>num(a)-num(b))}
async function sweep(){const used=new Set(S.issues.flatMap(i=>[...i.photos,...i.after_photos]).concat(Object.values(D().mine).flatMap(e=>[...e.issue.photos,...e.issue.after_photos])));
  for(const n of[...S.pending.keys()])if(!used.has(n)||site.has(n))await dropPhoto(n)}
export async function load(){
  S.remote=(await retry(()=>fetch('data/issues.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('issues.json');return r.json()}))).map(norm);
  try{const d=JSON.parse(localStorage.getItem(K_DRAFT));if(d&&d.mine){for(const e of Object.values(d.mine))e.issue=norm(e.issue);S.draft={base:d.base||{},mine:d.mine,gone:d.gone||{}}}}catch{}
  for(const i of S.remote)for(const n of[...i.photos,...i.after_photos])site.add(n);
  // بعض المتصفحات تعلّق IndexedDB أحيانًا: لا نوقف فتح الصفحة، وتُقرأ الصور عند توفرها
  await Promise.race([loadPending().then(()=>S.onchange()),new Promise(r=>setTimeout(r,4000))]);compose();persist();await sweep()}
const baseOf=id=>{const d=D();if(d.mine[id]?.saved)d.base[id]=d.mine[id].issue.updated;else if(!(id in d.base)){const r=S.remote.find(i=>i.id===id);d.base[id]=r?r.updated:null}};
export function touch(i){clean(i);i.updated=now();baseOf(i.id);D().mine[i.id]={issue:clone(i)};if(!S.issues.includes(i))S.issues.push(i);persist()}
export function remove(i){const d=D();S.issues.splice(S.issues.indexOf(i),1);const fresh=!S.remote.some(r=>r.id===i.id)&&!d.mine[i.id]?.saved;if(!fresh){baseOf(i.id);d.gone[i.id]={at:now()}}else delete d.base[i.id];delete d.mine[i.id];persist();sweep()}
export function discard(){S.extra?.discard();S.draft={base:{},mine:{},gone:{}};compose();persist();return sweep()}
export const nextId=(list=S.issues)=>'N'+String(Math.max(0,...list.map(num),...S.remote.map(num))+1).padStart(2,'0');
export const blank=(room,element,position,source)=>norm({id:nextId(),uid:Math.random().toString(36).slice(2,10),room,element,title:'',source,position});

// ---------- تصدير واستيراد ----------
const b64=buf=>{const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
export function exportData(){const photos={};for(const[n,p]of S.pending)photos[n]={full:b64(p.full),thumb:b64(p.thumb)};return{app:'marsia-3br',version:6,exported:now(),issues:S.issues.map(i=>clean(clone(i))),photos}}
const SAFE=/^[\w.-]+\.jpe?g$/i;
const isJpeg=b=>{const u=new Uint8Array(b);return u[0]===255&&u[1]===216&&u[2]===255};
export async function importData(o){const list=Array.isArray(o)?o:o&&o.issues;
  if(!Array.isArray(list)||!list.every(i=>i&&/^N\d+$/.test(i.id)&&typeof i.title==='string'&&Array.isArray(i.position)&&i.position.length===3&&i.position.every(Number.isFinite)))throw Error('الملف ليس ملف ملاحظات صحيحًا.');
  let n=0;const ok=a=>(Array.isArray(a)?a:[]).filter(p=>typeof p==='string'&&SAFE.test(p));
  for(const[k,p]of Object.entries(o.photos||{})){if(!SAFE.test(k))continue;const f=unb64(p.full),t=unb64(p.thumb);if(!isJpeg(f)||!isJpeg(t))continue;const v={full:f,thumb:t};S.pending.set(k,v);await tx('readwrite',s=>s.put(v,k))}
  for(const x of list){const i=norm({...x,photos:ok(x.photos),after_photos:ok(x.after_photos)});for(const k of['title','description','element','room','severity','status','source','assignee','due'])i[k]=String(i[k]??'');
    const c=S.issues.find(j=>j.id===i.id);if(c&&JSON.stringify(c)===JSON.stringify(i))continue;if(c&&c.updated>i.updated)continue;if(c)Object.assign(c,i);const t=c||i;delete D().gone[i.id];touch(t);n++}
  S.issues.sort((a,b)=>num(a)-num(b));persist();return n}

// ---------- GitHub ----------
// التوكن يُحفظ في متصفح صاحب الشقة فقط، ولا يُكتب في الملفات ولا يُرسل إلا إلى api.github.com
export const token={get:()=>localStorage.getItem(K_TOKEN)||'',set:t=>localStorage.setItem(K_TOKEN,t.trim()),clear:()=>localStorage.removeItem(K_TOKEN)};
class GhError extends Error{constructor(s,m){super(m);this.status=s}}
const MSG={401:'رمز GitHub غير صحيح أو انتهت صلاحيته. أنشئ رمزًا جديدًا والصقه في إعدادات الحفظ.',403:'الرمز لا يملك صلاحية الكتابة. فعّل Contents: Read and write لمستودع marsia-3br، ثم جرّب مرة أخرى.',404:'لم يُعثر على المستودع. تأكد أن الرمز مسموح له بمستودع marsia-3br.',409:'المستودع مشغول أو فارغ. انتظر دقيقة ثم أعد الحفظ.',422:'رفض GitHub الطلب. أعد المحاولة بعد دقيقة.'};
async function gh(path,opt={}){let r;if(!owner.get())throw new GhError(404,'اكتب اسم حساب GitHub في إعدادات الحفظ.');const url=`${API}/repos/${owner.get()}/${REPO.name}${path}`;
  try{r=await fetch(url,{method:opt.method||'GET',cache:'no-store',headers:{Accept:opt.raw?'application/vnd.github.raw+json':'application/vnd.github+json',Authorization:'Bearer '+(opt.token||token.get()),'X-GitHub-Api-Version':'2022-11-28',...(opt.body?{'Content-Type':'application/json'}:{})},body:opt.body?JSON.stringify(opt.body):undefined})}
  catch{throw new GhError(0,'لا يوجد اتصال بالإنترنت. تعديلاتك محفوظة على هذا الجهاز، وأعد الحفظ عند عودة الاتصال.')}
  if(!r.ok){let s=r.status;if(s===429||(s===403&&r.headers.get('x-ratelimit-remaining')==='0'))throw new GhError(s,'وصلت حد الطلبات في GitHub. انتظر قليلًا ثم أعد الحفظ.');throw new GhError(s,MSG[s]||`تعذّر الاتصال بـ GitHub (${s}). أعد المحاولة بعد قليل.`)}
  return r.json()}
/** يجرّب الكتابة فعلًا: ينشئ blob صغيرًا غير مرتبط بأي ملف، فلا يتغير شيء في المستودع */
export async function testToken(t){await gh('/git/ref/heads/'+REPO.branch,{token:t});await gh('/git/blobs',{token:t,method:'POST',body:{content:'اختبار الصلاحية',encoding:'utf-8'}})}
const short=i=>i?`${i.title}\nالحالة: ${i.status}، الأولوية: ${i.severity}`:'محذوفة';
async function resolve(id,mine,theirs){return dialog(`تعارض في الملاحظة ${num({id})}`,el('div',{},el('p',{textContent:'عُدّلت هذه الملاحظة من جهاز آخر بعد آخر تحديث عندك. أي نسخة تُحفظ؟'}),
    el('div',{className:'two'},...[['نسختي',mine],['النسخة المنشورة',theirs]].map(([t,i])=>el('div',{},el('b',{textContent:t}),...short(i).split('\n').map(x=>el('p',{textContent:x})),i?el('small',{textContent:i.description}):null)))),
  [{t:'احفظ نسختي',v:'mine',c:'pri'},{t:'أبقِ المنشورة',v:'theirs'},{t:'إلغاء الحفظ',v:null}])}
/** دمج حسب رقم الملاحظة. لا تُستبدل نسخة أحدث بصمت: عند التعارض يُسأل المستخدم. */
async function merge(remote){const d=D(),m=new Map(remote.map(i=>[i.id,i])),out={renamed:[]};
  for(const[id,e]of Object.entries({...d.mine})){const r=m.get(id),b=d.base[id];
    if(b==null&&r&&r.uid!==e.issue.uid){ // رقم جديد أُخذ من جهاز آخر: نعطي ملاحظتنا رقمًا تاليًا
      const nid=nextId([...m.values(),...S.issues]),live=S.issues.find(i=>i.id===id&&i.uid===e.issue.uid);delete d.mine[id];delete d.base[id];e.issue.id=nid;if(live)live.id=nid;d.mine[nid]=e;d.base[nid]=null;m.set(nid,e.issue);out.renamed.push([id,nid]);continue}
    if(e.saved){if(!r||r.updated!==e.issue.updated){delete d.mine[id];delete d.base[id]}continue}
    if((r?r.updated:null)!==(b??null)&&!(r&&r.updated===e.issue.updated)){const c=await resolve(id,e.issue,r);if(!c)return null;if(c==='theirs'){delete d.mine[id];delete d.base[id];continue}}
    m.set(id,e.issue)}
  for(const[id,g]of Object.entries({...d.gone})){const r=m.get(id);if(!r)continue;if(g.saved){delete d.gone[id];continue}
    if(r.updated!==d.base[id]){const c=await resolve(id,null,r);if(!c)return null;if(c==='theirs'){delete d.gone[id];delete d.base[id];continue}}m.delete(id)}
  out.list=[...m.values()].map(norm).sort((a,b)=>num(a)-num(b));return out}
export async function save(step=()=>{}){
  if(!token.get())throw new GhError(401,'أدخل رمز GitHub أولًا من إعدادات الحفظ.');
  await loadPending();const blobs=new Map();
  for(let t=0;t<4;t++){
    step('قراءة آخر نسخة منشورة');const head=(await gh('/git/ref/heads/'+REPO.branch)).object.sha,tree=(await gh('/git/commits/'+head)).tree.sha;
    let remote=[];try{remote=await gh(`/contents/${REPO.file}?ref=${head}`,{raw:true})}catch(e){if(e.status!==404)throw e}
    if(!Array.isArray(remote))throw new GhError(0,'ملف الملاحظات المنشور غير مقروء، فلم يُحفظ شيء.');
    remote=remote.map(norm);const mg=await merge(remote);if(!mg){persist();return{cancelled:true}}
    const snap=clone(D()),refs=new Set(mg.list.flatMap(i=>[...i.photos,...i.after_photos])),have=new Set(remote.flatMap(i=>[...i.photos,...i.after_photos])),up=[...S.pending.keys()].filter(n=>refs.has(n)&&!have.has(n)),items=[];
    let k=0;for(const n of up){step(`رفع الصور ${++k} من ${up.length}`);for(const[dir,part]of[['photos','full'],['thumbs','thumb']]){const p=`${dir}/${n}`;if(!blobs.has(p))blobs.set(p,(await gh('/git/blobs',{method:'POST',body:{content:b64(S.pending.get(n)[part]),encoding:'base64'}})).sha);items.push({path:p,mode:'100644',type:'blob',sha:blobs.get(p)})}}
    items.push({path:REPO.file,mode:'100644',type:'blob',content:JSON.stringify(mg.list,null,1)+'\n'});
    // القسم الخاص: يُقرأ آخر ملف مشفر، تُدمج الغرف، ثم يُكتب مشفرًا من جديد مع كل محاولة
    const ex=S.extra?.count()?await S.extra.build({step,b64,read:p=>gh(`/contents/${p}?ref=${head}`,{raw:true}),fail:m=>new GhError(0,m),
      blob:async(p,buf)=>{if(!blobs.has(p))blobs.set(p,(await gh('/git/blobs',{method:'POST',body:{content:b64(buf),encoding:'base64'}})).sha);return blobs.get(p)}}):null;if(ex)items.push(...ex.items);
    step('حفظ التعديلات');const nt=await gh('/git/trees',{method:'POST',body:{base_tree:tree,tree:items}});
    const c=edits(),cm=await gh('/git/commits',{method:'POST',body:{message:c||!ex?`تحديث الملاحظات (${c})${up.length?`، صور: ${up.length}`:''}`:'تحديث ملف خاص',tree:nt.sha,parents:[head]}});
    try{await gh('/git/refs/heads/'+REPO.branch,{method:'PATCH',body:{sha:cm.sha,force:false}})}catch(e){if((e.status===422||e.status===409)&&t<3)continue;throw e} // حُفظ شيء من جهاز آخر في هذه اللحظة: نعيد القراءة والدمج
    // تبقى المسودة معلّمة "محفوظة" حتى يصل التحديث للموقع. ما عُدّل أثناء الرفع يبقى غير محفوظ.
    const d=D(),pubBase=S.remote;for(const[id,e]of Object.entries(d.mine))if(snap.mine[id]&&snap.mine[id].issue.updated===e.issue.updated){e.saved=true;const p=pubBase.find(i=>i.id===id);d.base[id]=p?p.updated:null}else d.base[id]=snap.mine[id]?.issue.updated??d.base[id];
    for(const[id,g]of Object.entries(d.gone))if(snap.gone[id])g.saved=true;
    // ملاحظات الأجهزة الأخرى تظهر الآن بدون انتظار النشر
    for(const r of mg.list){const l=S.issues.find(i=>i.id===r.id);if(!l)S.issues.push(r);else if(!d.mine[r.id])Object.assign(l,r)}
    const ids=new Set(mg.list.map(i=>i.id));for(const i of[...S.issues])if(!ids.has(i.id)&&!d.mine[i.id])S.issues.splice(S.issues.indexOf(i),1);
    S.issues.sort((a,b)=>num(a)-num(b));S.remote=mg.list.map(clone);await ex?.done();persist();return{count:c,lost:ex?.lost||[],photos:up.length,renamed:mg.renamed,sha:cm.sha}}
  throw new GhError(409,MSG[409])}
