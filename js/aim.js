// مؤشر التصويب: ثابت وسط المساحة الظاهرة، والمخطط أو النموذج يتحرك تحته. يُستخدم للإضافة وللنقل.
import {$,el} from './util.js';
import {V,hit,center,aimAt,zoom,middle,focus,redraw} from './scene.js';
import {closePanel,fitInset,roomName} from './ui.js';
let end=null;
/** يرجع {pos,room,element,approx?} أو null عند الإلغاء. skip: علامة تُخفى أثناء نقلها */
export function aim({title,ok='تأكيد المكان',skip=null,roomOnly=true}){end?.(null);
  return new Promise(res=>{let h=null,t=0;document.body.classList.remove('tall','peek');$('toast').className='';closePanel();
    const cross=el('div',{id:'cross','aria-hidden':'true'});cross.innerHTML='<svg viewBox="0 0 96 96"><g class="o"><circle cx="48" cy="48" r="25"/><path d="M48 6v24M48 66v24M6 48h24M66 48h24"/></g><g class="i"><circle cx="48" cy="48" r="25"/><path d="M48 6v24M48 66v24M6 48h24M66 48h24"/></g><circle class="d" cx="48" cy="48" r="3.5"/></svg>';
    const where=el('b',{id:'aimAt',role:'status'}),yes=el('button',{type:'button',id:'aimOk',className:'btn pri big',textContent:ok,onclick:()=>{const q=hit(...center());if(q)done(q)}}),
      tip=el('p',{textContent:'حرّك المكان تحت المؤشر، أو اضغط عليه ليقترب.'}),x=el('button',{type:'button',className:'x','aria-label':'إلغاء',textContent:'✕',onclick:()=>done(null)});
    const zb=(k,t,l)=>el('button',{type:'button','aria-label':l,textContent:t,onclick:()=>zoom(k)}),zooms=el('div',{id:'zooms'},zb(1.6,'+','تقريب'),zb(1/1.6,'−','إبعاد'));
    const rooms=()=>{const now=h?.room,l=[...Object.keys(V.L.rooms),'general'].sort((a,b)=>(b===now)-(a===now));
      box.replaceChildren(el('div',{className:'ah'},el('div',{},el('b',{textContent:'اختر الغرفة'}),el('p',{textContent:'توضع العلامة وسط الغرفة، وتقدر تنقلها لاحقًا.'})),el('button',{type:'button',className:'x','aria-label':'رجوع للمؤشر',textContent:'✕',onclick:main})),
        el('div',{className:'rl'},...l.map(k=>el('button',{type:'button','data-r':k,className:k===now?'on':'',textContent:roomName(k),onclick:()=>done({pos:k==='general'?h?.pos||middle('corridor'):middle(k),room:k,element:'',approx:true})}))));fitInset()};
    const main=()=>{box.replaceChildren(el('div',{className:'ah'},el('div',{},where,tip),x),el('div',{className:'ab'},yes,roomOnly?el('button',{type:'button',id:'aimRoom',className:'btn',textContent:'الغرفة فقط',onclick:rooms}):null));fitInset();read()};
    const box=el('section',{id:'aim','aria-label':title}),ro=new ResizeObserver(()=>fitInset());
    const read=()=>{h=hit(...center());where.textContent=h?[roomName(h.room),h.element].filter(Boolean).join(' · '):'خارج الشقة';yes.disabled=!h};
    const place=()=>{const r=$('stage').getBoundingClientRect(),c=center();cross.style.transform=`translate(${c[0]-r.left}px,${c[1]-r.top}px)`};
    const key=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();done(null)}};
    const done=v=>{end=null;clearTimeout(t);ro.disconnect();removeEventListener('keydown',key,true);V.aim=null;document.body.classList.remove('aiming');for(const e of[cross,zooms,box])e.remove();fitInset();redraw();if(v&&v.room!=='general'&&!V.L.rooms[v.room])v.room='general';res(v)};
    end=done;$('stage').append(cross,zooms,box);document.body.classList.add('aiming');addEventListener('keydown',key,true);ro.observe(box);
    V.aim={skip,tap:aimAt,drawn(){place();clearTimeout(t);t=setTimeout(read,70)}};main();place();if(skip)focus(skip);redraw()})}
export const stop=()=>end?.(null);
