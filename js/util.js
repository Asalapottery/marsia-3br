// أدوات مشتركة وثوابت
export const $=id=>document.getElementById(id);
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
export function toast(t,bad=false,ms=4200){const e=$('toast');e.textContent=t;e.className=bad?'bad on':'on';clearTimeout(tt);tt=setTimeout(()=>e.className='',ms)}
/** نافذة حوار: ترجع قيمة الزر، أو null عند الإغلاق */
export function dialog(title,body,buttons,{wide}={}){return new Promise(res=>{
  const d=el('dialog',{className:'dlg'+(wide?' wide':'')}),done=v=>{d.close();d.remove();res(v)};
  const f=el('form',{method:'dialog'},el('h2',{textContent:title}),...(typeof body==='string'?body.split('\n').map(t=>el('p',{textContent:t})):[body]),
    el('div',{className:'row'},...buttons.map(b=>el('button',{type:b.submit?'submit':'button',className:'btn '+(b.c||''),textContent:b.t,onclick:e=>{e.preventDefault();done(b.v)}}))));
  d.append(f);d.addEventListener('cancel',e=>{e.preventDefault();done(null)});document.body.append(d);d.showModal();
  f.addEventListener('submit',e=>{e.preventDefault();const b=buttons.find(b=>b.submit);if(b)done(b.v)})})}
