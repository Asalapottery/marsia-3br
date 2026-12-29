// النواة بلا مكتبة 3D: المخطط العلوي، والحركة، والتصادم، والعلامات، واللمس.
// المخطط يظهر فورًا من صورة جاهزة (data/plan.webp). ملف gl.js ومكتبة three يُحمّلان بعده، وإن فشلا يبقى المخطط 2D كاملًا.
import {$,el,stOf,sevN,ST,retry} from './util.js';
import * as Sp from './sprites.js';
/** gl: idle لم يبدأ، loading، ready، off لا يعمل على هذا الجهاز */
export const V={mode:'plan',gl:'idle',frames:0,L:null,sel:null,list:()=>[],edit:false,onPick(){},onTap(){},onMoved(){},onMode(){},onEdit(){},on3d(){},onLost(){},outside(){},inset:0,aim:null}; // aim: وضع التصويب من edit.js، {tap, drawn, skip}
const stage=$('stage'),canvas=$('c'),calm=matchMedia('(prefers-reduced-motion: reduce)'),ctx=canvas.getContext('2d');
export const small=matchMedia('(pointer:coarse),(max-width:899px)').matches;
let G=null,want=null,W=1,H=1,ox=0,oy=0,dirty=true,anim=null,all,img=null;
export let BB;
export const P={x:0,y:0,s:40,rot:0},O={x:0,y:0,z:.6,th:.35,ph:.62,r:18},w={x:0,y:0,yaw:0,pitch:0};
export const view=()=>({W,H,inset:V.inset}),core=()=>G?.core(),info=()=>G?G.info():{calls:0,triangles:0};
const IMG='data/plan.webp',BG='#EEF1EF';

export async function init(){
  const pic=new Image();pic.decoding='async';pic.src=IMG;pic.decode().then(()=>{img=pic;redraw()}).catch(()=>{});
  V.L=await retry(()=>fetch('data/layout.json').then(r=>{if(!r.ok)throw Error('layout');return r.json()}));
  all=Object.values(V.L.rooms).flatMap(r=>r.rects);BB=[Math.min(...all.map(r=>r[0]))-.2,Math.min(...all.map(r=>r[1]))-.2,Math.max(...all.map(r=>r[2]))+.2,Math.max(...all.map(r=>r[3]))+.2];
  for(const[k,r]of Object.entries(V.L.rooms)){const e=el('span',{textContent:r.ar});lab[k]=e;$('labels').append(e)}
  new ResizeObserver(size).observe(stage);size();goRoom('entrance');orbitFit();document.fonts?.ready.then(()=>{Sp.reset();redraw()})}
export const roomAt=(x,y)=>{const f=e=>Object.keys(V.L.rooms).find(k=>V.L.rooms[k].rects.some(r=>x>=r[0]-e&&x<=r[2]+e&&y>=r[1]-e&&y<=r[3]+e));return f(0)||f(.13)};
function size(){const r=stage.getBoundingClientRect(),a=Math.max(1,r.width),b=Math.max(1,r.height),first=W===1,turn=(a>b)!==(W>H);ox=r.left;oy=r.top;W=a;H=b;G?.size();if(first||turn){fit();orbitFit()}else if(!V.inset||document.body.classList.contains('sunon'))settle();G?.lens();redraw()}
export function setInset(n){if(n===V.inset)return;V.inset=n;G?.lens();redraw()}
addEventListener('scroll',()=>{const r=stage.getBoundingClientRect();ox=r.left;oy=r.top});

// ---------- تحميل النموذج، وفقدان سياق WebGL ----------
/** جهاز ضعيف أو وضع توفير البيانات: لا نبدأ 3D تلقائيًا، ويبقى زره متاحًا */
export const weak=()=>/[?&]2d=1/.test(location.search)||navigator.connection?.saveData||navigator.deviceMemory<=2||navigator.hardwareConcurrency<=2;
export async function start3d(){if(V.gl==='ready'||V.gl==='loading')return;V.gl='loading';V.on3d('loading',0,!!want);
  try{const m=await import('./gl.js');G=await m.create({canvas:$('gl'),small,progress:p=>V.on3d('loading',p,!!want),lost});V.gl='ready';G.size();G.lens();G.show(false);canvas.width=canvas.height=1;V.on3d('ready');const f=want;want=null;f?.();redraw()}
  catch(e){console.warn('3D',e);G?.dispose();G=null;V.gl='off';want=null;V.on3d('off',e);redraw()}}
export const retry3d=()=>{fresh();V.gl='idle';losses.length=0;return start3d()};
const losses=[];const fresh=()=>{const o=$('gl'),n=o.cloneNode();o.replaceWith(n)};
function lost(){const m=V.mode==='fly'?'walk':V.mode,t=Date.now();while(losses[0]<t-6e4)losses.shift();losses.push(t);V.onLost();G?.dispose();G=null;anim=null;fresh();setPlan();
  if(losses.length>2){V.gl='off';want=null;V.on3d('off',Error('lost'))}else{V.gl='idle';want=m==='plan'?null:()=>setMode(m);setTimeout(start3d,300)}}

// ---------- المخطط ----------
const c2=()=>[Math.cos(P.rot),Math.sin(P.rot)];export const CY=()=>(H-V.inset)/2;
function w2s(x,y){const[c,s]=c2(),a=x-P.x,b=y-P.y;return[W/2+(a*c-b*s)*P.s,CY()-(a*s+b*c)*P.s]}
function s2w(X,Y){const[c,s]=c2(),a=(X-W/2)/P.s,b=-(Y-CY())/P.s;return[P.x+a*c+b*s,P.y-a*s+b*c]}
function box(b,pad=[Math.max(56,$('rooms').offsetHeight+4),26]){const vh=H-V.inset,rot=vh>W?Math.PI/2:0,q0=b[2]-b[0],h=b[3]-b[1],[a,c]=rot?[h,q0]:[q0,h],s=Math.max(8,Math.min((W-24)/a,(vh-pad[0]-pad[1])/c,190)),o=(pad[0]-pad[1])/2/s,q={x:(b[0]+b[2])/2,y:(b[1]+b[3])/2,s,rot:H>W?Math.PI/2:0};if(q.rot!==rot)q.s=Math.max(8,Math.min((W-24)/h,(vh-pad[0]-pad[1])/q0,190));q.rot?q.x+=o:q.y+=o;return q}
let P0,O0;
export function fit(b=BB){Object.assign(P,box(b));P0={...P};redraw()}
function zoomAt(X,Y,k){const a=s2w(X,Y);P.s=Math.max(14,Math.min(300,P.s*k));const b=s2w(X,Y);P.x+=a[0]-b[0];P.y+=a[1]-b[1];redraw()}

// ---------- المدار ----------
function orbitFit(){const port=W<H;O.x=(BB[0]+BB[2])/2;O.y=(BB[1]+BB[3])/2;O.z=.6;O.th=port?Math.PI/2-.25:.35;O.ph=port?.55:.68;const a0=BB[2]-BB[0],h=BB[3]-BB[1],[a,b]=port?[h,a0]:[a0,h],t=Math.tan((port?46:38)*Math.PI/360);O.r=Math.min(42,Math.max((a/2+.8)/(t*W/H),(b/2+1)*Math.max(Math.cos(O.ph),.6)/t*H/Math.max(80,H-V.inset))*(port?1.24:1.16));O0={...O};redraw()}
function orbZoom(k){O.r=Math.max(2,Math.min(45,O.r/k));redraw()}
function orbPan(dx,dy){const k=O.r*2*Math.tan((W<H-V.inset?46:38)*Math.PI/360)/H,c=Math.cos(O.th),s=Math.sin(O.th),a=-dx*k,b=-dy*k/Math.max(.45,Math.cos(O.ph));O.x+=a*c+b*s;O.y+=a*s-b*c;O.x=Math.max(BB[0],Math.min(BB[2],O.x));O.y=Math.max(BB[1],Math.min(BB[3],O.y));redraw()}

// ---------- التجوّل والتصادم ----------
const RAD=.2;
function free(p){for(let n=0;n<3;n++)for(const r of V.L.colliders){const cx=Math.max(r[0],Math.min(p[0],r[2])),cy=Math.max(r[1],Math.min(p[1],r[3])),dx=p[0]-cx,dy=p[1]-cy,d=Math.hypot(dx,dy);
  if(d>=RAD)continue;if(d>1e-6){p[0]=cx+dx/d*RAD;p[1]=cy+dy/d*RAD}else{const o=[p[0]-r[0],r[2]-p[0],p[1]-r[1],r[3]-p[1]],m=o.indexOf(Math.min(...o));if(m===0)p[0]=r[0]-RAD;else if(m===1)p[0]=r[2]+RAD;else if(m===2)p[1]=r[1]-RAD;else p[1]=r[3]+RAD}}
  return p}
const inside=(x,y)=>all.some(r=>x>r[0]-.13&&x<r[2]+.13&&y>r[1]-.13&&y<r[3]+.13);
export function step(dx,dy){const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.05));for(let i=0;i<n;i++){const p=free([w.x+dx/n,w.y+dy/n]);if(inside(...p)){w.x=p[0];w.y=p[1]}}redraw()}
export const pos=()=>[w.x,w.y,w.yaw,w.pitch];
function aim(q,x,y,z){const a=x-q[0],b=y-q[1];return[Math.atan2(-a,b),Math.atan2(z-V.L.eye,Math.max(.15,Math.hypot(a,b)))]}
function goRoom(k){const v=V.L.rooms[k].view;place([v[0],v[1]],[aim(v,v[2],v[3],V.L.eye)[0],-.08])}
function place(q,a){Object.assign(w,{x:q[0],y:q[1],yaw:a[0],pitch:a[1]});redraw()}
const cross=(a,b,r)=>{let t0=0,t1=1;for(const k of[0,1]){const d=b[k]-a[k];if(Math.abs(d)<1e-9){if(a[k]<r[k]||a[k]>r[k+2])return null}else{let u=(r[k]-a[k])/d,v=(r[k+2]-a[k])/d;if(u>v)[u,v]=[v,u];t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1)return null}}return[t0,t1]};
function sees(q,i){const d=Math.hypot(i.position[0]-q[0],i.position[1]-q[1]);if(d<.15)return true;const k=Math.max(0,1-.12/d),b=[q[0]+(i.position[0]-q[0])*k,q[1]+(i.position[1]-q[1])*k];return!V.L.colliders.some(r=>cross(q,b,r))}
/** هل يحجب جدار العلامة في المدار؟ يقارن ارتفاع الشعاع عند عبور الجدار */
function veiled(c,i){const a=[c.x,-c.z],p=i.position,b=[p[0]+(a[0]-p[0])*.01,p[1]+(a[1]-p[1])*.01];return V.L.colliders.some(r=>{const t=cross(a,b,r);if(!t||t[1]>.985)return false;return c.y+(p[2]-c.y)*t[1]<V.L.height})}
/** أفضل مكان وقوف قرب الملاحظة: يراها، وبمسافة معقولة */
function stand(i){const p=i.position,rk=V.L.rooms[i.room]?i.room:roomAt(p[0],p[1])||'living',v=V.L.rooms[rk].view,base=Math.atan2(v[1]-p[1],v[0]-p[0]);let best=null,bs=1e9;
  for(const d of[1.5,1.2,1.9,.9,.65])for(let k=0;k<16;k++){const t=base+(k%2?1:-1)*Math.ceil(k/2)*Math.PI/8,q=free([p[0]+Math.cos(t)*d,p[1]+Math.sin(t)*d]);if(!inside(...q)||!sees(q,i))continue;const e=Math.hypot(q[0]-p[0],q[1]-p[1]),sc=Math.abs(e-1.4)+Math.abs(Math.ceil(k/2))*.12+(roomAt(...q)===rk?0:.6)+(e<.5?1:0);if(sc<bs){bs=sc;best=q}}
  const q=best||[v[0],v[1]],a=aim(q,...p);a[1]=Math.max(-1.3,Math.min(1.3,a[1]));return{q,a}}

// ---------- الانتقالات ----------
const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
function run(ms,f,done){if(calm.matches||document.hidden){f(1);anim=null;done&&done();redraw();return}anim={t0:performance.now(),ms,f,done};redraw()}
const glide=(o,to,ms)=>{const a={...o};run(ms,t=>{const e=ease(t);for(const k in to)o[k]=a[k]+(to[k]-a[k])*e;redraw()})};
/** تطير الكاميرا إلى الملاحظة وتقف أمامها في وضع التجوّل. قبل اكتمال النموذج: المخطط، ثم الطيران عند جاهزيته */
export function flyTo(i,instant=false){if(!G){focus(i);if(V.gl!=='off'){want=()=>flyTo(i);start3d();V.on3d('wait')}else V.on3d('no');return}
  const s=stand(i),was=V.mode,a=G.snap(was);place(s.q,s.a);const b=G.snap('walk'),d=a.p.distanceTo(b.p);if(instant||d<.05&&was==='walk'){setMode('walk');return}
  const near=was==='walk'&&sees([a.p.x,-a.p.z],{position:[b.p.x,-b.p.z,1.6]}),lift=was==='walk'&&!near?3.2:0;V.mode='fly';$('labels').hidden=true;G.show(near);
  run(near?900:1700,t=>{const e=ease(t);G.tween(a,b,e,Math.sin(Math.PI*e)*lift);redraw()},()=>setMode('walk'))}
// ---------- التصويب: النقطة الثابتة وسط المساحة الظاهرة ----------
export const center=()=>[W/2+ox,CY()+oy];
/** لمسة أثناء التصويب: تنقل المكان الملموس تحت المؤشر، مع خطوة تقريب. تكفي يد واحدة */
export function aimAt(X,Y){const h=hit(X,Y);if(!h)return;const p=h.pos;
  if(V.mode==='plan'){const q=s2w(X-ox,Y-oy);glide(P,{x:q[0],y:q[1],s:Math.max(P.s,P.s<60?95:P.s<140?170:P.s)},320)}
  else if(V.mode==='orbit')glide(O,{x:p[0],y:p[1],z:p[2],r:Math.min(O.r,Math.max(2.4,O.r*.55))},420);
  else{const a=aim([w.x,w.y],...p);a[0]=w.yaw+Math.atan2(Math.sin(a[0]-w.yaw),Math.cos(a[0]-w.yaw));glide(w,{yaw:a[0],pitch:Math.max(-1.45,Math.min(1.45,a[1]))},320)}}
export function zoom(k){if(V.mode==='plan')glide(P,{s:Math.max(14,Math.min(300,P.s*k))},220);else if(V.mode==='orbit')glide(O,{r:Math.max(2,Math.min(45,O.r/k))},220)}
export const middle=k=>{const q=[...V.L.rooms[k].rects].sort((a,b)=>(b[2]-b[0])*(b[3]-b[1])-(a[2]-a[0])*(a[3]-a[1]))[0];return[(q[0]+q[2])/2,(q[1]+q[3])/2,.03].map(v=>Math.round(v*1000)/1000)};
/** هل النقطة داخل الغرفة أو على جدرانها؟ */
export const inRoom=(k,p)=>k==='general'||V.L.rooms[k].rects.some(r=>p[0]>=r[0]-.3&&p[0]<=r[2]+.3&&p[1]>=r[1]-.3&&p[1]<=r[3]+.3);
/** يضع الملاحظة وسط الشاشة في الوضع الحالي */
export function focus(i){const p=i.position;if(V.mode==='plan')glide(P,{x:p[0],y:p[1],s:Math.max(P.s,110)},450);else if(V.mode==='orbit')glide(O,{x:p[0],y:p[1],z:p[2],r:Math.min(O.r,7)},600);else flyTo(i)}
export function room(k){const q=V.L.rooms[k].rects,b=[Math.min(...q.map(t=>t[0]))-.3,Math.min(...q.map(t=>t[1]))-.3,Math.max(...q.map(t=>t[2]))+.3,Math.max(...q.map(t=>t[3]))+.3];
  if(V.mode==='walk'){goRoom(k);return}if(V.mode==='orbit'){glide(O,{x:(b[0]+b[2])/2,y:(b[1]+b[3])/2,z:.6,r:Math.max(5.5,Math.hypot(b[2]-b[0],b[3]-b[1])*1.55)},600);return}
  const z=box(b);P.rot=z.rot;glide(P,{x:z.x,y:z.y,s:z.s},450)}
function setPlan(){V.mode='plan';document.body.dataset.mode='plan';$('labels').hidden=false;V.onMode('plan');redraw()}
export function setMode(m){want=null;if(m!=='plan'&&!G){if(V.gl==='off'){V.on3d('no');return false}want=()=>setMode(m);start3d();V.on3d('wait');return false}
  anim=null;keys.clear();if(m==='plan')G?.show(false),setPlan();else{V.mode=m;G.show(m==='walk');document.body.dataset.mode=m;$('labels').hidden=true;V.onMode(m);redraw()}return true}
/** يعيد ضبط المخطط والمدار على المساحة المتاحة إن لم يحرّكهما المستخدم */
export function settle(){const same=(a,b)=>b&&Object.keys(b).every(k=>a[k]===b[k]);if(same(P,P0))fit();if(same(O,O0))orbitFit()}
export function home(){if(V.mode==='plan')fit();else if(V.mode==='orbit')orbitFit();else goRoom('entrance')}

// ---------- العلامات: تُحسب هنا، وتُرسم كلها برسمة واحدة ----------
const lab={},SZ=[36,30,25];let shown=[];
function layout(cam){const pts=[],m=V.mode==='fly'?'walk':V.mode;
  for(const i of V.list()){if(i===V.aim?.skip)continue;const chosen=i===V.sel;let X,Y,o=1,k=1;
    if(m==='plan')[X,Y]=w2s(i.position[0],i.position[1]);
    else{const q=G.project(i.position,cam);if(!q)continue;[X,Y]=q;const c=cam.position;
      if(m==='walk'){const me=[c.x,-c.z],d=Math.hypot(i.position[0]-me[0],i.position[1]-me[1]);if(!sees(me,i))continue;o=Math.max(0,Math.min(1,(6.2-d)/1.6));if(chosen)o=1;if(o<.05)continue;k=Math.max(.72,Math.min(1.15,1.25-d*.11))}
      else if(!chosen&&veiled(c,i))o=.38}
    if(X<-20||Y<-20||X>W+20||Y>H-V.inset+20)continue;pts.push({X,Y,o:V.aim?o*.4:o,k,is:[i]})}
  const g=[];
  if(m!=='walk'&&(m==='orbit'?O.r>6:P.s<175)){const near=m==='orbit'?30:32;for(const p of pts){const h=p.is[0]!==V.sel&&g.find(q=>!q.is.includes(V.sel)&&Math.hypot(q.X-p.X,q.Y-p.Y)<(q.is[0].room===p.is[0].room?near:25));if(h){const n=h.is.length;h.X=(h.X*n+p.X)/(n+1);h.Y=(h.Y*n+p.Y)/(n+1);h.o=Math.max(h.o,p.o);h.is.push(p.is[0])}else g.push(p)}}
  else for(const p of pts.sort((a,b)=>b.Y-a.Y)){for(let n=0;n<8&&g.some(q=>Math.hypot(q.X-p.X,q.Y-p.Y)<34);n++)p.Y-=30;g.push(p)}
  for(const p of g){const many=p.is.length>1;p.sel=p.is.includes(V.sel);p.z=(many?1:SZ[Math.min(...p.is.map(sevN))]/36)*p.k;p.c=Sp.cell(ST[p.is.reduce((a,i)=>Math.min(a,ST.indexOf(stOf(i))),9)].c,many?String(p.is.length):'!',many,p.sel)}
  g.sort((a,b)=>a.sel-b.sel);
  if(m==='plan')for(const[k,e]of Object.entries(lab)){const r=V.L.rooms[k].rects[0],[X,Y]=w2s((r[0]+r[2])/2,(r[1]+r[3])/2),q=(P.rot?r[3]-r[1]:r[2]-r[0])*P.s;e.hidden=q<e.textContent.length*6.4;e.style.transform=`translate(${X}px,${Y-(P.rot?r[2]-r[0]:r[3]-r[1])*P.s*.36}px) translate(-50%,-50%)`}
  return shown=g}
/** العلامات المعروضة الآن بإحداثيات الشاشة */
export const marks=()=>shown.map(p=>({x:p.X+ox,y:p.Y+oy,ids:p.is.map(i=>i.id),sel:p.sel,o:p.o}));
function markAt(x,y){x-=ox;y-=oy;let b=null,d=24;for(const p of shown){const e=Math.hypot(p.X-x,p.Y-y)-(p.sel?3:0);if(e<d){d=e;b=p}}return b}
/** المخطط بلا WebGL: صورة جاهزة، وفوقها العلامات */
function paint2d(g){const r=Math.min(devicePixelRatio||1,small?1.5:2),a=Math.round(W*r),b=Math.round(H*r);if(canvas.width!==a||canvas.height!==b){canvas.width=a;canvas.height=b}ctx.setTransform(r,0,0,r,0,0);ctx.fillStyle=BG;ctx.fillRect(0,0,W,H);
  if(img){const k=P.s*(BB[2]-BB[0])/img.naturalWidth,[c,s]=c2(),[X,Y]=w2s(BB[0],BB[3]);ctx.setTransform(r*c*k,-r*s*k,r*s*k,r*c*k,r*X,r*Y);ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0)}
  else{for(const q of all){const p=[[q[0],q[1]],[q[2],q[1]],[q[2],q[3]],[q[0],q[3]]].map(t=>w2s(...t));ctx.beginPath();p.forEach((t,n)=>n?ctx.lineTo(...t):ctx.moveTo(...t));ctx.closePath();ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#8FA09C';ctx.lineWidth=2;ctx.stroke()}}
  ctx.setTransform(r,0,0,r,0,0);for(const p of g){ctx.globalAlpha=p.o;const h=Sp.UNIT*p.z;ctx.drawImage(Sp.canvas,p.c%Sp.N*Sp.CELL,Math.floor(p.c/Sp.N)*Sp.CELL,Sp.CELL,Sp.CELL,p.X-h/2,p.Y-h/2,h,h)}ctx.globalAlpha=1}

function press(b){
  if(b.is.length>1){const x=b.is.map(i=>i.position[0]),y=b.is.map(i=>i.position[1]),bb=[Math.min(...x)-.5,Math.min(...y)-.5,Math.max(...x)+.5,Math.max(...y)+.5];
    if(V.mode==='orbit'){glide(O,{x:(bb[0]+bb[2])/2,y:(bb[1]+bb[3])/2,z:b.is.reduce((s,i)=>s+i.position[2],0)/b.is.length,r:Math.max(3.5,Math.min(5.9,O.r*.45))},500);return}
    const z=box(bb);if(z.s<=P.s*1.05||z.s>=165)z.s=Math.max(P.s,185);glide(P,{x:z.x,y:z.y,s:z.s},400)}
  else V.onPick(b.is[0])}

// ---------- الضغط على سطح ----------
const NAMES={Wall:'الجدار',Floor:'الأرضية',Ceiling:'السقف',Door:'الباب',DoorFrame:'إطار الباب',Window:'النافذة',WindowHandle:'مقبض النافذة',Skirting:'النعلة',Toilet:'المرحاض',Basin:'المغسلة',Vanity:'خزانة المغسلة',Counter:'رخام المغسلة',Drain:'الصفاية',ShowerDrain:'صفاية الدش',Shower:'الدش',ShowerGlass:'زجاج الدش',Shattaf:'الشطاف',Ledge:'الرف الرخامي',Mirror:'المرآة',Socket:'الفيش',Outlet:'الفيش',FCU:'مفتاح التكييف',DATA:'منفذ الشبكة',TV:'منفذ التلفزيون',Blank:'غطاء كهرباء',Switch:'مفتاح الإنارة',Lights:'الإنارة',Bulb:'اللمبة',SmokeDetector:'كاشف الدخان',ExhaustFan:'الشفاط',ACPoint:'نقطة التكييف',ElectricalPanel:'لوحة الكهرباء',MetalPlate:'غطاء معدني',Threshold:'العتبة',Sprinkler:'رشاش الحريق',SprinklerPipe:'ماسورة الرشاش',SinkPoints:'نقاط المجلى',DishwasherPoints:'نقاط غسالة الصحون',WasherPoints:'نقاط الغسالة',Paper:'حامل المناديل',Soap:'حامل الصابون',Cup:'حامل الكأس',Trim:'حافة البلاط',Untiled:'أرضية بلا بلاط',Tile:'بلاطة',Label:'الملصق',Logo:'الملصق',Brand:'الملصق'};
export function hit(X,Y){X-=ox;Y-=oy;let h;if(G)h=G.hit(X,Y);else{const[x,y]=s2w(X,Y),k=roomAt(x,y);h=k&&{p:[x,y,.03],name:(V.L.rooms[k].rects.some(r=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3])?'Floor_':'Wall_')+k}}if(!h)return null;
  // من الأعلى نرى قمة الجدار: العلامة توضع على وجهه من جهة أقرب غرفة، بارتفاع متوسط
  if(V.mode==='plan'&&/^(Wall|Door|DoorFrame|Window)(_|$)/.test(h.name)){if(/^Wall/.test(h.name)){let b=1e9,q;for(const r of all){const x=Math.max(r[0]+.02,Math.min(h.p[0],r[2]-.02)),y=Math.max(r[1]+.02,Math.min(h.p[1],r[3]-.02)),d=Math.hypot(x-h.p[0],y-h.p[1]);if(d<b){b=d;q=[x,y]}}if(b<.6)h.p=[...q,1.3]}else h.p=[h.p[0],h.p[1],1.2]}
  const p=h.p.map(v=>Math.round(v*1000)/1000),nm=h.name,t=/^(Floor|Tile)/.test(nm)&&V.L.tiles.find(t=>p[0]>=t.rect[0]&&p[0]<=t.rect[2]&&p[1]>=t.rect[1]&&p[1]<=t.rect[3]);
  return{pos:p,name:nm,room:roomAt(p[0],p[1])||'general',element:t?`بلاطة ${t.id}`:NAMES[nm.split('_')[0]]||''}}

// ---------- اللمس والماوس ----------
const pt=new Map();let stick=null,moved=0,pinch=0,mid=null,drag=null;const joy=[0,0],keys=new Set();
const stC=()=>{const r=$('stick').getBoundingClientRect();return r.width?[r.x+r.width/2,r.y+r.height/2]:null};
canvas.addEventListener('pointerdown',e=>{if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();try{canvas.setPointerCapture(e.pointerId)}catch{}if(anim&&V.mode!=='fly')anim=null;
  const c=V.mode==='walk'&&e.pointerType!=='mouse'&&stC();if(c&&!stick&&Math.hypot(e.clientX-c[0],e.clientY-c[1])<96){stick={id:e.pointerId,c};moved=99;joyMove(e);return}
  const b=V.edit&&!V.aim&&e.pointerType==='mouse'&&!pt.size&&!e.button&&V.sel&&markAt(e.clientX,e.clientY);if(b&&b.is.length===1&&b.is[0]===V.sel){drag={id:e.pointerId,i:V.sel,x:e.clientX,y:e.clientY,on:false};moved=0;return}
  pt.set(e.pointerId,[e.clientX,e.clientY,e.button===2||e.shiftKey]);if(pt.size===1)moved=0;pinch=0;mid=null});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
function joyMove(e){let x=(e.clientX-stick.c[0])/42,y=(e.clientY-stick.c[1])/42;const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}joy[0]=x;joy[1]=-y;$('stick').firstElementChild.style.transform=`translate(${x*32}px,${y*32}px)`;redraw()}
function dragMove(e){if(!drag.on&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8)return;drag.on=true;moved=99;document.body.classList.add('dragging');const h=hit(e.clientX,e.clientY);if(h){drag.i.position=h.pos;drag.h=h;redraw()}}
stage.addEventListener('pointermove',e=>{if(stick?.id===e.pointerId)return joyMove(e);if(drag?.id===e.pointerId)return dragMove(e);const p=pt.get(e.pointerId);if(!p){if(e.pointerType==='mouse'&&e.target===canvas&&!e.buttons)canvas.style.cursor=markAt(e.clientX,e.clientY)?'pointer':'';return}
  const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;moved+=Math.hypot(dx,dy);
  if(pt.size===2&&V.mode!=='walk'){moved=99;const[a,b]=[...pt.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),c=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pinch){V.mode==='plan'?zoomAt(c[0]-ox,c[1]-oy,d/pinch):orbZoom(d/pinch)}if(mid)V.mode==='plan'?pan(c[0]-mid[0],c[1]-mid[1]):orbPan(c[0]-mid[0],c[1]-mid[1]);pinch=d;mid=c}
  else if(V.mode==='walk'){w.yaw+=dx*.0048;w.pitch=Math.max(-1.45,Math.min(1.45,w.pitch+dy*.0042))}
  else if(V.mode==='plan')pan(dx,dy);
  else if(V.mode==='orbit'){if(p[2])orbPan(dx,dy);else{O.th-=dx*.0065;O.ph=Math.max(.02,Math.min(1.42,O.ph-dy*.0055))}}redraw()});
function pan(dx,dy){const a=s2w(0,0),b=s2w(dx,dy);P.x=Math.max(BB[0],Math.min(BB[2],P.x+a[0]-b[0]));P.y=Math.max(BB[1],Math.min(BB[3],P.y+a[1]-b[1]))}
function up(e){if(stick?.id===e.pointerId){stick=null;joy[0]=joy[1]=0;$('stick').firstElementChild.style.transform='';return}
  if(drag?.id===e.pointerId){const d=drag;drag=null;document.body.classList.remove('dragging');if(d.on&&d.h)V.onMoved(d.i,d.h);return}
  if(!pt.delete(e.pointerId))return;pinch=0;mid=null}
stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
// click وليس pointerup: وإلا تصل النقرة المتأخرة للوحة التي فُتحت تحت الإصبع
canvas.addEventListener('click',e=>{if(moved>=8||V.mode==='fly')return;if(V.aim)return V.aim.tap(e.clientX,e.clientY);const b=markAt(e.clientX,e.clientY);b?press(b):V.onTap(e.clientX,e.clientY)});
canvas.addEventListener('wheel',e=>{e.preventDefault();const k=Math.exp(-e.deltaY*.0016);if(V.mode==='plan')zoomAt(e.clientX-ox,e.clientY-oy,k);else if(V.mode==='orbit')orbZoom(k)},{passive:false});
// لا تكبير للصفحة نفسها بالقرص أو بضغطتين. القرص داخل النموذج والصور له معالجه الخاص
for(const t of['gesturestart','gesturechange','gestureend'])document.addEventListener(t,e=>e.preventDefault(),{passive:false});
document.addEventListener('touchmove',e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault()},{passive:false});
const typing=()=>/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)||document.querySelector('dialog[open]');
addEventListener('keydown',e=>{if(!typing()&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&V.mode==='walk'){if(/^(Key[WASD]|Arrow)/.test(e.code)){keys.add(e.code);redraw()}if(e.code==='ShiftLeft')keys.add(e.code)}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());

// ---------- الرسم عند الحاجة فقط: لا يُطلب إطار إلا بعد تغيير، أو أثناء حركة ----------
let raf=0,last=0,slow=0,cnt=0;
export function redraw(){dirty=true;if(!raf&&V.L)raf=requestAnimationFrame(frame)}
const K=(...c)=>c.some(x=>keys.has(x))?1:0,going=()=>V.mode==='walk'&&(joy[0]||joy[1]||K('KeyD','ArrowRight','KeyA','ArrowLeft','KeyW','ArrowUp','KeyS','ArrowDown'));
function frame(t){raf=0;const gap=t-last,dt=Math.min(.05,Math.max(0,gap/1000));last=t;const live=anim||going();
  if(anim){const a=anim,k=Math.min(1,Math.max(0,(t-a.t0)/a.ms));a.f(k);if(k>=1&&anim===a){anim=null;a.done&&a.done()}}
  if(going()){const x=joy[0]+K('KeyD','ArrowRight')-K('KeyA','ArrowLeft'),y=joy[1]+K('KeyW','ArrowUp')-K('KeyS','ArrowDown'),v=1.9*dt*(K('ShiftLeft')?1.8:1);step((x*Math.cos(w.yaw)-y*Math.sin(w.yaw))*v,(x*Math.sin(w.yaw)+y*Math.cos(w.yaw))*v)}
  // جهاز بطيء أثناء الحركة: نخفض الدقة مرة واحدة
  if(live&&G&&gap<250){slow+=gap;if(++cnt===40){if(slow/cnt>38)G.slower();slow=cnt=0}}
  if(dirty){dirty=false;V.frames++;const cam=G?.pose(V.mode)||null,g=layout(cam);G?G.draw(cam,g):paint2d(g);if(cam)V.onFrame?.(cam);V.aim?.drawn()}
  if(anim||going())redraw()}
