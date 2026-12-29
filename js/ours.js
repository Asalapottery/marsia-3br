// القسم الخاص "لنا": البيانات والتشفير.
// data/ours.enc ملف واحد مشفر AES-GCM 256، ومفتاحه مشتق من كلمة مرور التعديل بـ PBKDF2-SHA256 (600 ألف دورة وملح خاص). IV جديد مع كل كتابة.
// الصور ملفات منفصلة data/ours/<رقم عشوائي>.enc بنفس المفتاح (أول 12 بايت IV)، ولا تُحمّل إلا عند عرضها.
// اخترنا ملفًا مشفرًا داخل الموقع بدل مستودع خاص، ليعمل على الجوال بكلمة المرور وحدها بلا رمز ثانٍ.
// قوة الحماية من قوة كلمة المرور: الملف المشفر عام، ويمكن تجربة كلمات مرور عليه بلا اتصال.
// نجاح فتح الملف هو نفسه فحص كلمة المرور، فلا يُنشر لها hash منفصل.
import {fold} from './util.js';
import {S} from './store.js';
const FILE='data/ours.enc',DIR='data/ours/',K_SID='marsia-sid',AAD='marsia-ours',te=new TextEncoder();
export const O={key:null,data:null,draft:{},head:null};
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const rnd=n=>crypto.getRandomValues(new Uint8Array(n)),hex=u=>[...u].map(x=>x.toString(16).padStart(2,'0')).join('');

// ---------- التشفير ----------
async function derive(pw,h){const k=await crypto.subtle.importKey('raw',te.encode(fold(pw).trim()),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:un(h.salt),iterations:h.n},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
const seal=async(buf,aad,key=O.key)=>{const iv=rnd(12);return[iv,new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:te.encode(aad)},key,buf))]};
const open=(iv,ct,aad,key=O.key)=>crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:te.encode(aad)},key,ct);
const parse=async(h,key)=>{const d=JSON.parse(new TextDecoder().decode(await open(un(h.iv),un(h.ct),AAD,key)));d.furnishing??={rooms:{}};return d};
const pack=async(d,h)=>{const[iv,ct]=await seal(te.encode(JSON.stringify(d)),AAD);return JSON.stringify({v:1,kdf:h.kdf,n:h.n,salt:h.salt,iv:b64(iv),ct:b64(ct)})+'\n'};
const getHead=async()=>{const r=await fetch(FILE,{cache:'no-cache'});if(!r.ok)throw Error('ours');const h=await r.json();if(!h.salt||!h.ct)throw Error('ours');return h};

// ---------- IndexedDB: مفتاح الجلسة (غير قابل للاستخراج)، والمسودة والصور مشفرة ----------
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('marsia-ours',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(m,f)=>{const d=await db();return new Promise((ok,no)=>{let r;const t=d.transaction('kv',m);t.oncomplete=()=>{d.close();ok(r?.result)};t.onerror=t.onabort=()=>{d.close();no(t.error)};try{r=f(t.objectStore('kv'))}catch(e){d.close();no(e)}})};
// بعض المتصفحات تعلّق IndexedDB أحيانًا، فلا ننتظرها أكثر من 4 ثوانٍ
const soon=p=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('idb')),4000))]);
const put=(k,v)=>soon(tx('readwrite',s=>s.put(v,k))),get=k=>soon(tx('readonly',s=>s.get(k))),del=k=>soon(tx('readwrite',s=>s.delete(k))),keys=()=>soon(tx('readonly',s=>s.getAllKeys()));
const sid=()=>{let s=sessionStorage.getItem(K_SID);if(!s)sessionStorage.setItem(K_SID,s=hex(rnd(8)));return'key:'+s};
/** مفاتيح ألسنة أُغلقت بدون خروج تُحذف بعد 12 ساعة */
async function sweepKeys(){for(const k of await keys())if(k.startsWith('key:')){const v=await get(k);if(!v||Date.now()-v.t>432e5)await del(k)}}

// ---------- الدخول والخروج ----------
async function ready(){S.extra=hook;try{const d=await get('draft');O.draft=d?JSON.parse(new TextDecoder().decode(await open(d.iv,d.ct,'draft'))):{}}catch{O.draft={}}
  prune();sweepKeys().catch(()=>{});await sweepImgs().catch(()=>{});S.onchange()}
/** false: كلمة مرور خاطئة. خطأ: تعذّر الوصول للملف */
export async function unlock(pw){const h=await getHead(),key=await derive(pw,h);let d;try{d=await parse(h,key)}catch{return false}
  Object.assign(O,{key,data:d,head:h});try{await put(sid(),{k:key,t:Date.now()})}catch(e){console.warn('لم يُحفظ مفتاح الجلسة',e)}await ready();return true}
/** بعد إعادة التحميل. false: يلزم إدخال كلمة المرور من جديد */
export async function resume(){let v;try{v=await get(sid())}catch{}if(!v?.k||Date.now()-v.t>432e5)return false;O.key=v.k;
  try{await load()}catch(e){if(e.name==='OperationError'){await lock();return false}}await ready();return true}
/** ترجع البيانات، وتعيد المحاولة إن فشل التحميل وقت الدخول */
export async function load(){if(O.data)return O.data;const h=await getHead(),d=await parse(h,O.key);O.head=h;return O.data=d}
export async function lock(){for(const u of urls.values())u.then(URL.revokeObjectURL).catch(()=>{});urls.clear();Object.assign(O,{key:null,data:null,draft:{},head:null});S.extra=null;const k=sid();sessionStorage.removeItem(K_SID);try{await del(k)}catch{}}
export const sunModel=async()=>JSON.parse(JSON.stringify((await load()).sun.model));

// ---------- الصور المشفرة ----------
const urls=new Map();
export function image(id){if(!urls.has(id)){const p=(async()=>{let b=await get('img:'+id).catch(()=>null);if(!b){const r=await fetch(DIR+id+'.enc');if(!r.ok)throw Error('img');b=await r.arrayBuffer()}const u=new Uint8Array(b);return URL.createObjectURL(new Blob([await open(u.slice(0,12),u.slice(12),id)],{type:'image/jpeg'}))})();urls.set(id,p);p.catch(()=>urls.delete(id))}return urls.get(id)}
export async function addImage(blob){const id=hex(rnd(16)),[iv,ct]=await seal(await blob.arrayBuffer(),id),u=new Uint8Array(12+ct.length);u.set(iv);u.set(ct,12);await put('img:'+id,u.buffer);return id}
const refs=o=>new Set(Object.values(o||{}).flatMap(r=>r.images||[]));
async function sweepImgs(){const used=refs(O.draft);for(const k of await keys())if(k.startsWith('img:')&&!used.has(k.slice(4)))await del(k)}

// ---------- ملاحظات التأثيث: مسودة لكل غرفة ----------
const copy=o=>JSON.parse(JSON.stringify(o));
const prune=()=>{for(const[k,d]of Object.entries(O.draft)){const r=O.data?.furnishing.rooms[k];if(d.saved&&r&&r.updated>=d.updated)delete O.draft[k]}};
export const room=k=>({text:'',items:[],images:[],...copy(O.draft[k]||O.data?.furnishing.rooms[k]||{})});
export const filled=k=>{const r=O.draft[k]||O.data?.furnishing.rooms[k];return!!r&&!!(r.text||r.images?.length||r.items?.some(i=>i.n||i.w||i.d||i.h))};
let queue=Promise.resolve();
// تُحفظ المسودة مشفرة، والكتابات متتابعة حتى لا تسبق نسخة قديمة نسخة أحدث
function persist(){const t=JSON.stringify(O.draft),key=O.key;S.onchange();return queue=queue.catch(()=>{}).then(async()=>{const[iv,ct]=await seal(te.encode(t),'draft',key);await put('draft',{iv,ct})})}
export function touch(k,r){O.draft[k]={text:String(r.text??''),items:r.items.map(i=>({...i,n:String(i.n??'')})),images:[...r.images],updated:new Date().toISOString()};return persist()}

/** يناديه store.save مع كل محاولة. عند التعارض تبقى نسخة الغرفة الأحدث، ولا تُمس الغرف الأخرى. */
const hook={count:()=>Object.values(O.draft).filter(d=>!d.saved).length,
  discard(){for(const[k,d]of Object.entries(O.draft))if(!d.saved)delete O.draft[k];persist().then(sweepImgs).catch(()=>{})},
  async build({read,blob,fail,step}){let h=O.head,d;try{h=await read(FILE)}catch(e){if(e.status!==404)throw e}
    try{d=h===O.head&&O.data?copy(O.data):await parse(h,O.key)}catch{throw fail('تغيّرت كلمة المرور من جهاز آخر. اخرج من وضع التعديل وادخل من جديد. لم يُحفظ شيء.')}
    const F=d.furnishing.rooms,had=refs(F),sent={},lost=[],items=[];
    for(const[k,r]of Object.entries(copy(O.draft))){if(r.saved)continue;if(F[k]&&F[k].updated>r.updated){lost.push(k);sent[k]=r.updated;continue}sent[k]=r.updated;F[k]={...r,items:r.items.filter(i=>i.n||i.w||i.d||i.h)}}
    step('رفع القسم الخاص');for(const id of refs(F))if(!had.has(id)){const b=await get('img:'+id);if(b){const p=DIR+id+'.enc';items.push({path:p,mode:'100644',type:'blob',sha:await blob(p,b)})}}
    items.push({path:FILE,mode:'100644',type:'blob',content:await pack(d,h)});
    return{items,lost,async done(){if(!O.key)return;O.data=d;O.head=h;for(const[k,u]of Object.entries(sent))if(O.draft[k]?.updated===u){if(lost.includes(k))delete O.draft[k];else O.draft[k].saved=true}await persist().catch(()=>{})}}}};
