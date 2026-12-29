// الرفع إلى GitHub، والدمج مع ما رُفع من جهاز آخر، والتصدير والاستيراد. يُحمّل في وضع التعديل فقط.
import {num} from './util.js';
import {S,norm,now,clone,persist,edits,nextId,loadPending,touch,tx} from './store.js';
import {clean} from './names.js';
const D=()=>S.draft;
export const REPO={name:'marsia-3br',branch:'main',file:'data/issues.json'};
const API='https://api.github.com',K_TOKEN='marsia-gh-token',K_OWNER='marsia-gh-owner';
/** حساب GitHub: من رابط الموقع نفسه (الحساب.github.io)، وإلا مما كتبه صاحب الشقة في إعداد الحفظ */
export const owner={site:()=>/^([\w-]+)\.github\.io$/i.exec(location.hostname)?.[1]||'',get:()=>owner.site()||localStorage.getItem(K_OWNER)||'',ok:s=>/^[A-Za-z\d](?:[A-Za-z\d-]{0,38})$/.test(s),set:s=>localStorage.setItem(K_OWNER,s.trim())};

// ---------- الدمج الثلاثي: الأصل قبل التعديل، ونسختي، والمنشور الآن ----------
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),none=v=>v==null||v===''||Array.isArray(v)&&!v.length;
const LISTS=['photos','after_photos'],PLACE=['room','position','position_approx'];
export const LABEL={title:'العنوان',description:'الوصف',status:'الحالة',severity:'الأولوية',source:'المصدر',element:'العنصر',assignee:'المسؤول',due:'الموعد',position:'المكان'};
/** يدمج حقلًا حقلًا. الحقل الذي تغيّر عند طرف واحد يُؤخذ منه، وإن تغيّر عند الطرفين تبقى قيمة الأحدث وتُذكر في clash، والوصفان يُجمعان. الصور تُجمع دائمًا. */
export function merge3(b,m,t){const B=b||{},o={},clash=[],newer=(m.updated||'')>=(t.updated||'');
  const side=(vb,vm,vt)=>eq(vm,vt)||eq(vm,vb)?'t':eq(vt,vb)?'m':!b&&none(vm)?'t':!b&&none(vt)?'m':'';
  const place=x=>PLACE.map(k=>x[k]??null),p=side(b&&place(b),place(m),place(t));if(!p)clash.push({k:'position'});const from=(p||(newer?'m':'t'))==='m'?m:t;
  for(const k of new Set([...Object.keys(t),...Object.keys(m)])){if(k==='updated')continue;let v;
    if(PLACE.includes(k))v=from[k];
    else if(LISTS.includes(k)){const x=B[k]||[],y=m[k]||[],z=t[k]||[];v=eq(z,x)?y:[...z.filter(f=>!x.includes(f)||y.includes(f)),...y.filter(f=>!x.includes(f)&&!z.includes(f))]}
    else{const s=side(B[k],m[k],t[k]);if(s)v=(s==='m'?m:t)[k];
      else if(k==='description'){const[a,c]=newer?[m[k],t[k]]:[t[k],m[k]];v=a.includes(c)?a:c.includes(a)?c:a+'\n'+c}
      else{v=(newer?m:t)[k];if(LABEL[k])clash.push({k,kept:v,lost:(newer?t:m)[k]})}}
    if(v!==undefined)o[k]=v}
  if(o.photos?.length){delete o.needs_photo;if(o.photo_best&&!o.photos.includes(o.photo_best))o.photo_best=o.photos[0]}
  const bare=({updated,...x})=>x,same=(x,y)=>{const a=bare(x),c=bare(y);return[...new Set([...Object.keys(a),...Object.keys(c)])].every(k=>eq(a[k],c[k]))};
  o.updated=same(o,t)?t.updated:same(o,m)?m.updated:now();return{issue:o,clash}}
/** يطبّق المسودة على قائمة الملاحظات المنشورة الآن. لا يسأل، ولا تضيع إضافة من أي جهاز. */
function merge(remote){const d=D(),m=new Map(remote.map(i=>[i.id,i])),out={renamed:[],clash:[],kept:[],back:[]};
  const drop=id=>{delete d.mine[id];delete d.base[id];delete d.snap[id]};
  for(const[id,e]of Object.entries({...d.mine})){const r=m.get(id),b=d.base[id];
    if(b==null&&r&&r.uid!==e.issue.uid){ // رقم جديد أُخذ من جهاز آخر: نعطي ملاحظتنا رقمًا تاليًا
      const nid=nextId([...m.values(),...S.issues]),live=S.issues.find(i=>i.id===id&&i.uid===e.issue.uid);drop(id);e.issue.id=nid;if(live)live.id=nid;d.mine[nid]=e;d.base[nid]=d.snap[nid]=null;m.set(nid,e.issue);out.renamed.push([id,nid]);continue}
    if(e.saved){if(!r||r.updated!==e.issue.updated)drop(id);continue}
    if(!r){if(b!=null)out.back.push(id);m.set(id,e.issue);continue} // حُذفت من جهاز آخر وعُدّلت هنا: التعديل أولى من الحذف
    if(r.updated===b){m.set(id,e.issue);continue}
    const q=merge3(d.snap[id],e.issue,r);m.set(id,q.issue);if(q.clash.length)out.clash.push({id,l:q.clash})}
  for(const[id,g]of Object.entries({...d.gone})){const r=m.get(id);if(!r)continue;if(g.saved){delete d.gone[id];continue}
    if(r.updated!==d.base[id]){delete d.gone[id];delete d.base[id];delete d.snap[id];out.kept.push(id);continue}m.delete(id)}
  out.list=[...m.values()].map(norm).sort((a,b)=>num(a)-num(b));return out}

// ---------- GitHub ----------
// الرمز يُحفظ في متصفح صاحب الشقة فقط، ولا يُكتب في الملفات ولا يُرسل إلا إلى api.github.com
export const token={get:()=>localStorage.getItem(K_TOKEN)||'',set:t=>localStorage.setItem(K_TOKEN,t.trim()),clear:()=>localStorage.removeItem(K_TOKEN)};
/** again: خطأ عابر (انقطاع أو ضغط على الخادم)، يُعاد تلقائيًا */
export class GhError extends Error{constructor(s,m,again=false,wait=0){super(m);this.status=s;this.again=again;this.wait=wait}}
const MSG={401:'رمز GitHub غير صحيح أو انتهت صلاحيته. أنشئ رمزًا جديدًا من إعداد الحفظ.',403:'الرمز لا يملك صلاحية الكتابة. أنشئ رمزًا فيه Contents: Read and write لمستودع marsia-3br.',404:'الرمز لا يصل إلى مستودع marsia-3br. أنشئ رمزًا واختر فيه هذا المستودع.',409:'المستودع مشغول الآن. يُعاد الرفع تلقائيًا.',422:'رفض GitHub الطلب. أعد المحاولة بعد دقيقة.'};
async function gh(path,opt={}){let r;if(!owner.get())throw new GhError(404,'اكتب اسم حساب GitHub في إعداد الحفظ.');const url=`${API}/repos/${owner.get()}/${REPO.name}${path}`,stop=new AbortController(),tm=setTimeout(()=>stop.abort(),opt.body?9e4:3e4);
  try{r=await fetch(url,{method:opt.method||'GET',cache:'no-store',signal:stop.signal,headers:{Accept:opt.raw?'application/vnd.github.raw+json':'application/vnd.github+json',Authorization:'Bearer '+(opt.token||token.get()),'X-GitHub-Api-Version':'2022-11-28',...(opt.body?{'Content-Type':'application/json'}:{})},body:opt.body?JSON.stringify(opt.body):undefined});
    if(r.ok)return await r.json()}
  catch{throw new GhError(0,'لا يوجد اتصال بالإنترنت الآن.',true)}finally{clearTimeout(tm)}
  const s=r.status,after=+r.headers.get('retry-after')||0;if(s===429||(s===403&&(after||r.headers.get('x-ratelimit-remaining')==='0')))throw new GhError(s,'وصلت حد الطلبات في GitHub. يُعاد الرفع تلقائيًا بعد قليل.',true,(after||60)*1000);
  throw new GhError(s,MSG[s]||`GitHub لا يستجيب الآن (${s}). يُعاد الرفع تلقائيًا.`,s>=500||s===409)}
/** يجرّب القراءة ثم الكتابة فعلًا: ينشئ blob صغيرًا غير مرتبط بأي ملف، فلا يتغير شيء في المستودع */
export async function testToken(t){await gh('/git/ref/heads/'+REPO.branch,{token:t});await gh('/git/blobs',{token:t,method:'POST',body:{content:'اختبار الصلاحية',encoding:'utf-8'}})}
export const b64=buf=>{const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const sent=new Map(); // ما رُفع من الصور قبل انقطاع لا يُرفع مرة ثانية
const assign=(i,n)=>{for(const k of Object.keys(i))if(!(k in n))delete i[k];Object.assign(i,clone(n))};
/** الصور أولًا، ثم issues.json، في commit واحد */
export async function save(step=()=>{}){
  if(!token.get())throw new GhError(401,'أدخل رمز GitHub أولًا من إعداد الحفظ.');
  await loadPending();const blob=async(p,buf)=>{if(!sent.has(p))sent.set(p,(await gh('/git/blobs',{method:'POST',body:{content:b64(buf),encoding:'base64'}})).sha);return sent.get(p)},all={renamed:[],clash:[],kept:[],back:[]};
  for(let t=0;t<5;t++){
    step('');const head=(await gh('/git/ref/heads/'+REPO.branch)).object.sha,tree=(await gh('/git/commits/'+head)).tree.sha;
    let raw=[];try{raw=await gh(`/contents/${REPO.file}?ref=${head}`,{raw:true})}catch(e){if(e.status!==404)throw e}
    if(!Array.isArray(raw))throw new GhError(-1,'ملف الملاحظات المنشور غير مقروء، فلم يُرفع شيء.');
    const remote=raw.map(norm),mg=merge(clone(remote));all.renamed.push(...mg.renamed);for(const k of['clash','kept','back'])all[k]=[...all[k].filter(x=>!mg[k].some(y=>(y.id||y)===(x.id||x))),...mg[k]];
    const snap=clone(D()),refs=new Set(mg.list.flatMap(i=>[...i.photos,...i.after_photos])),have=new Set(remote.flatMap(i=>[...i.photos,...i.after_photos])),up=[...S.pending.keys()].filter(n=>refs.has(n)&&!have.has(n)),items=[];
    let k=0;for(const n of up){step(`صورة ${++k} من ${up.length}`);for(const[dir,part]of[['photos','full'],['thumbs','thumb']]){const p=`${dir}/${n}`;items.push({path:p,mode:'100644',type:'blob',sha:await blob(p,S.pending.get(n)[part])})}}
    const same=JSON.stringify(mg.list)===JSON.stringify(remote);if(!same)items.push({path:REPO.file,mode:'100644',type:'blob',content:JSON.stringify(mg.list,null,1)+'\n'});
    // القسم الخاص: يُقرأ آخر ملف مشفر، تُدمج الغرف، ثم يُكتب مشفرًا من جديد مع كل محاولة
    const ex=S.extra?.count()?await S.extra.build({step,b64,read:p=>gh(`/contents/${p}?ref=${head}`,{raw:true}),fail:m=>new GhError(-1,m),blob}):null;if(ex)items.push(...ex.items);
    const c=edits();let sha=head;
    if(items.length){ // لا شيء جديد إن وصل الرفع السابق وضاع رده فقط
      step('');let nt;try{nt=await gh('/git/trees',{method:'POST',body:{base_tree:tree,tree:items}})}catch(e){if((e.status===422||e.status===404)&&sent.size&&t<4){sent.clear();continue}throw e}
      const cm=await gh('/git/commits',{method:'POST',body:{message:c||!ex?`تحديث الملاحظات (${c})${up.length?`، صور: ${up.length}`:''}`:'تحديث ملف خاص',tree:nt.sha,parents:[head]}});sha=cm.sha;
      try{await gh('/git/refs/heads/'+REPO.branch,{method:'PATCH',body:{sha,force:false}})}catch(e){if((e.status===422||e.status===409)&&t<4){await new Promise(r=>setTimeout(r,200+Math.random()*600*t));continue}throw e}} // رُفع شيء من جهاز آخر في هذه اللحظة: نعيد القراءة والدمج
    // تبقى المسودة معلّمة "محفوظة" حتى يصل التحديث للموقع (دقيقة تقريبًا). ما عُدّل أثناء الرفع يبقى غير مرفوع، ويُبنى على النسخة المرفوعة.
    const d=D(),pub=S.remote,by=new Map(mg.list.map(i=>[i.id,i]));
    for(const[id,e]of Object.entries(d.mine)){const was=snap.mine[id],to=by.get(id);if(!was||!to)continue;
      if(was.issue.updated===e.issue.updated){e.issue=clone(to);e.saved=true;d.base[id]=pub.find(i=>i.id===id)?.updated??null;delete d.snap[id]}
      else{e.issue=merge3(was.issue,e.issue,to).issue;d.base[id]=to.updated;d.snap[id]=clone(to)}
      const live=S.issues.find(i=>i.id===id);if(live)assign(live,e.issue)}
    for(const[id,g]of Object.entries(d.gone))if(snap.gone[id])g.saved=true;
    // ملاحظات الأجهزة الأخرى تظهر الآن بدون انتظار النشر
    for(const r of mg.list){if(d.gone[r.id])continue;const l=S.issues.find(i=>i.id===r.id);if(!l)S.issues.push(clone(r));else if(!d.mine[r.id])assign(l,r)}
    for(const i of[...S.issues])if(!by.has(i.id)&&!d.mine[i.id])S.issues.splice(S.issues.indexOf(i),1);
    S.issues.sort((a,b)=>num(a)-num(b));S.remote=mg.list.map(clone);await ex?.done();persist();return{...all,count:c,lost:ex?.lost||[],photos:up.length,sha}}
  throw new GhError(409,MSG[409],true)}

// ---------- تصدير واستيراد ----------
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
