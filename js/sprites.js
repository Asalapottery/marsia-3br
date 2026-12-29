// رسوم العلامات في صورة واحدة (atlas) يستخدمها العرضان: ثلاثي الأبعاد (نسخ مجمّعة برسمة واحدة) والمخطط 2D
export const CELL=96,N=8,UNIT=48; // خلية 96 بكسل = 48 وحدة على الشاشة عند الحجم الكامل
export const canvas=document.createElement('canvas');canvas.width=canvas.height=CELL*N;
export const at={ver:0};
const g=canvas.getContext('2d'),map=new Map(),COL={open:'#C4302B',prog:'#D9730D',done:'#23774A',closed:'#7A8582'};
/** رقم الخلية. تُرسم عند أول طلب فقط */
export function cell(c,text,group,sel){const k=[c,text,group,sel].join();if(map.has(k))return map.get(k);if(map.size===N*N){map.clear();g.clearRect(0,0,CELL*N,CELL*N)}
  const n=map.size;map.set(k,n);at.ver++;g.save();g.translate((n%N)*CELL+CELL/2,Math.floor(n/N)*CELL+CELL/2);g.scale(CELL/UNIT,CELL/UNIT);
  const shape=r=>{g.beginPath();group?g.roundRect?g.roundRect(-r,-r,2*r,2*r,11*r/17):g.rect(-r,-r,2*r,2*r):g.arc(0,0,r,0,7)},R=group?17:18;
  if(sel){shape(R+5.6);g.fillStyle='#C0663E';g.fill();shape(R+1.8);g.fillStyle='#fff';g.fill()}
  g.shadowColor='rgba(20,40,38,.5)';g.shadowBlur=sel?0:6;g.shadowOffsetY=sel?0:2;shape(R);g.fillStyle='#fff';g.fill();g.shadowColor='transparent';shape(R-2.2);g.fillStyle=COL[c];g.fill();
  g.fillStyle='#fff';g.font=`700 ${group?16:21}px Plex,sans-serif`;g.textAlign='center';g.textBaseline='alphabetic';const m=g.measureText(text);g.fillText(text,0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);g.restore();return n}
export const reset=()=>{map.clear();g.clearRect(0,0,CELL*N,CELL*N);at.ver++};
