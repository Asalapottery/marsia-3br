// أدوات مشتركة وثوابت
export const $=id=>document.getElementById(id);
/** كمبيوتر أو تابلت عريض. الجوال بالعرض ارتفاعه قصير فيبقى بتصميم الجوال */
export const wide=matchMedia('(min-width:900px) and (min-height:500px)');
/** جوال بالعرض: اللوحة بجانب المخطط بدل أسفله */
export const land=matchMedia('(max-height:499px) and (orientation:landscape)');
const K_OWN='marsia-owner';export const isOwner=()=>localStorage.getItem(K_OWN)==='1',markOwner=()=>localStorage.setItem(K_OWN,'1');
export const el=(t,a={},...k)=>{const e=document.createElement(t);for(const[n,v]of Object.entries(a)){if(v==null)continue;n in e&&n!=='list'&&n!=='style'?e[n]=v:e.setAttribute(n,v)}e.append(...k.flat().filter(x=>x!=null&&x!==false));return e};
export const ST=[
  {v:'مفتوحة',c:'open'},
  {v:'قيد الإصلاح',c:'prog'},
  {v:'تم الإصلاح',c:'done'},
  {v:'مؤكدة ومغلقة',c:'closed'}];
export const stOf=i=>ST.find(s=>s.v===i.status)||ST[0];
export const isFixed=i=>i.status===ST[2].v||i.status===ST[3].v;
export const SEV=['عالية','متوسطة','منخفضة'];
export const sevN=i=>Math.max(0,SEV.indexOf(i.severity));
export const num=i=>+String(i.id).replace(/\D/g,'')||0;
export const hashOf=i=>'issue-'+num(i);
export const fmtDate=d=>{if(!d)return'';const t=new Date(d.length===10?d+'T12:00:00':d);return isNaN(t)?'':t.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn',{year:'numeric',month:'long',day:'numeric'})};
export const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
export const fold=s=>String(s||'').normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).toLowerCase();
export const retry=async(f,n=4)=>{for(let k=1;;k++)try{return await f()}catch(e){if(k>=n)throw e;await new Promise(r=>setTimeout(r,400*k*k))}};
let tt;
/** act: زر داخل الرسالة {t, f}، مثل "تراجع" */
export function toast(t,bad=false,ms=4200,act=null){const e=$('toast'),off=()=>{e.className='';e.querySelector('button')?.remove()};e.replaceChildren(el('span',{textContent:t}),act?el('button',{type:'button',textContent:act.t,onclick:()=>{clearTimeout(tt);off();act.f()}}):'');e.className=(bad?'bad on':'on')+(act?' act':'');clearTimeout(tt);tt=setTimeout(off,ms)}
/** نافذة حوار: ترجع قيمة الزر، أو null عند الإغلاق */
export function dialog(title,body,buttons,{wide}={}){return new Promise(res=>{
  const d=el('dialog',{className:'dlg'+(wide?' wide':'')}),done=v=>{d.close();d.remove();res(v)};
  const f=el('form',{method:'dialog'},el('h2',{textContent:title}),...(typeof body==='string'?body.split('\n').map(t=>el('p',{textContent:t})):[body]),
    el('div',{className:'row'},...buttons.map(b=>el('button',{type:b.submit?'submit':'button',className:'btn '+(b.c||''),textContent:b.t,onclick:e=>{e.preventDefault();done(b.v)}}))));
  d.append(f);d.addEventListener('cancel',e=>{e.preventDefault();done(null)});document.body.append(d);d.showModal();
  f.addEventListener('submit',e=>{e.preventDefault();const b=buttons.find(b=>b.submit);if(b)done(b.v)})})}
// ---------- الصور: تصغير في المتصفح. الرسم على canvas يسقط EXIF والموقع ----------
/** بعض المتصفحات (WebKit) تكتب كتلة EXIF فيها الأبعاد. نحذف كل كتل البيانات الوصفية من JPEG فلا يبقى إلا الصورة. */
async function bare(b){const u=new Uint8Array(await b.arrayBuffer()),out=[u.subarray(0,2)];let p=2;while(p+4<=u.length&&u[p]===255){const m=u[p+1];if(m===0xDA)break;const n=2+(u[p+2]<<8|u[p+3]);if(!((m>=0xE1&&m<=0xEF&&m!==0xE2&&m!==0xEE)||m===0xFE))out.push(u.subarray(p,p+n));p+=n}out.push(u.subarray(p));return new Blob(out,{type:'image/jpeg'})}
export async function shrink(file,big=1600){if(!/^image\/(?!svg)/.test(file.type)&&!/\.(heic|heif)$/i.test(file.name))throw Error('هذا الملف ليس صورة.');let bm;
  try{bm=await createImageBitmap(file,{imageOrientation:'from-image'})}catch{const u=URL.createObjectURL(file),im=new Image();im.src=u;try{await im.decode()}catch{URL.revokeObjectURL(u);throw Error('المتصفح لا يقدر يفتح هذه الصورة. احفظها بصيغة JPEG ثم أعد رفعها.')}bm=im;setTimeout(()=>URL.revokeObjectURL(u),2000)}
  const w=bm.width||bm.naturalWidth,h=bm.height||bm.naturalHeight,mk=(m,q)=>new Promise((ok,no)=>{const k=Math.min(1,m/Math.max(w,h)),c=el('canvas',{width:Math.max(1,Math.round(w*k)),height:Math.max(1,Math.round(h*k))}),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(bm,0,0,c.width,c.height);c.toBlob(b=>b?ok(bare(b)):no(Error('تعذّر تجهيز الصورة.')),'image/jpeg',q)});
  const r=[await mk(big,.82),await mk(400,.74)];bm.close?.();return r}
