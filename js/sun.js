// وضع الشمس: يعمل في وضع التعديل فقط، وبياناته من الملف المشفر (ours.js). يُحمّل عند أول تشغيل.
// الحساب (sunpos و vec و lit) منقول من scripts/sun_study.py. النتيجة تقدير حسب المخطط والعمارات المجاورة.
import * as T from '../lib/three.module.min.js';
import {$,el} from './util.js';
import {V,core,redraw,settle} from './scene.js';
import {fitInset,roomName} from './ui.js';
import {sunModel} from './ours.js';
const rad=Math.PI/180,mod=(a,b)=>((a%b)+b)%b;
let D,on=false,built=null,play=0,tick=0,saved=null;
export const X={date:null,min:0,now:true,az:0,el:0,rise:0,set:0,rooms:[],ms:0,n:0};

/** NOAA: سمت وارتفاع الشمس. d=[سنة، شهر، يوم]، m دقائق من منتصف الليل بتوقيت الرياض */
export function sunpos(d,m){const {lat,lon,tz}=D,s=Math.sin,c=Math.cos,u=(Date.UTC(d[0],d[1]-1,d[2])-Date.UTC(2000,0,1,12))/864e5+m/1440-tz/24,t=u/36525;
  const L=mod(280.46646+t*(36000.76983+t*.0003032),360),M=357.52911+t*(35999.05029-.0001537*t),e=.016708634-t*4.2037e-5;
  const C=s(M*rad)*(1.914602-t*.004817)+s(2*M*rad)*(.019993-.000101*t)+s(3*M*rad)*.000289,om=125.04-1934.136*t,lam=L+C-.00569-.00478*s(om*rad),ob=23.43929-.0130042*t+.00256*c(om*rad),dec=Math.asin(s(ob*rad)*s(lam*rad));
  const y=Math.tan(ob/2*rad)**2,eq=4/rad*(y*s(2*L*rad)-2*e*s(M*rad)+4*e*y*s(M*rad)*c(2*L*rad)-.5*y*y*s(4*L*rad)-1.25*e*e*s(2*M*rad));
  const ha=((m+eq+4*lon-60*tz)/4-180)*rad,la=lat*rad;let E=Math.asin(s(la)*s(dec)+c(la)*c(dec)*c(ha))/rad;const az=Math.atan2(s(ha),c(ha)*s(la)-Math.tan(dec)*c(la))/rad+180;
  if(E>-.6)E+=1.02/Math.tan((E+10.3/(E+5.11))*rad)/60*.93;return[mod(az,360),E]}
/** متجه نحو الشمس بمحاور النموذج (X، Y، Z للأعلى) */
export const vec=(az,E)=>{const a=(az-D.north)*rad,e=E*rad;return[Math.sin(a)*Math.cos(e),Math.cos(a)*Math.cos(e),Math.sin(e)]};
const HOR=-.833; // الشروق والغروب: حافة الشمس العليا عند الأفق
function riseSet(d){const f=(a,b,up)=>{for(let k=0;k<22;k++){const m=(a+b)/2;(sunpos(d,m)[1]>HOR)===up?b=m:a=m}return(a+b)/2};return[f(180,720,true),f(720,1260,false)]}

// ---------- أي نقطة على الأرض ترى الشمس عبر نافذة ----------
function blocked(p,s,box,t0,t1){for(const b of box){let lo=-Infinity,hi=Infinity;for(let k=0;k<3;k++){const q=Math.abs(s[k])<1e-9?1e-9:s[k],a=(b[k]-p[k])/q,c=(b[k+3]-p[k])/q;lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c))}if(hi>Math.max(lo,t0)&&lo<t1&&lo<hi)return true}return false}
export function lit(p,s){if(s[1]<=.01||s[2]<=0)return false;const site=D.site||=[...D.blocks,...D.own];
  for(const w of D.windows){const ti=(w.y-p[1])/s[1];if(ti<=0)continue;const at=y=>{const t=(y-p[1])/s[1];return[p[0]+t*s[0],p[1]+t*s[1],p[2]+t*s[2]]},a=at(w.y),g=at(w.y+.1),e=at(w.y+D.reveal),F=D.frame;
    if(!(a[0]>w.x0&&a[0]<w.x1&&a[2]<D.top&&g[0]>w.x0+F&&g[0]<w.x1-F&&D.panes.some(q=>g[2]>q[0]&&g[2]<q[1])&&e[0]>w.x0&&e[0]<w.x1&&e[2]<D.top))continue;
    if(!blocked(p,s,D.walls,1e-3,ti-.001)&&!blocked(e,s,site,1e-3,1e9))return true}
  return false}
let grid;function sunny(s){if(s[1]<=.01||s[2]<=0)return[];if(!grid){grid={};for(const[k,r]of Object.entries(V.L.rooms))grid[k]=r.rects.flatMap(q=>{const o=[];for(let x=q[0]+.05;x<q[2];x+=.1)for(let y=q[1]+.05;y<q[3];y+=.1)o.push([x,y,.001]);return o})}
  return Object.keys(grid).filter(k=>grid[k].some(p=>lit(p,s)))}

// ---------- المشهد ----------
/** كتل تُلقي ظلًا ولا تُرى: العمارات، وباقي عمارتنا حول الشقة وفوقها، وكاسرات النوافذ */
function boxes(){const o=D.blocks.map(b=>b.slice()),Z=3.02,R=D.reveal;for(const b of D.own)o.push([b[0],b[1],Z,b[3],b[4],b[5]]);
  o.push(...D.extra.map(b=>b.slice()));
  for(const w of D.windows)o.push([w.x0-.12,w.y,-.1,w.x0,w.y+R,D.top+.15],[w.x1,w.y,-.1,w.x1+.12,w.y+R,D.top+.15],[w.x0-.12,w.y,D.top,w.x1+.12,w.y+R,D.top+.15]);return o}
function build(){const g=new T.Group(),m=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide,shadowSide:T.DoubleSide}),bs=boxes();
  for(const b of bs){const q=new T.Mesh(new T.BoxGeometry(b[3]-b[0],b[5]-b[2],b[4]-b[1]),m);q.position.set((b[0]+b[3])/2,(b[2]+b[5])/2,-(b[1]+b[4])/2);q.castShadow=true;q.updateMatrixWorld();g.add(q)}
  const sun=new T.DirectionalLight('#fff',0);sun.castShadow=true;const z=2048;sun.shadow.mapSize.set(z,z);sun.shadow.normalBias=.012;
  // النموذج مدموج حسب الخامة: الفئة _c تلقي ظلًا (الجدران والأبواب والنوافذ والأدوات الصحية)، ومعها الزجاج المعتم
  const cast=[],recv=[];for(const o of core().meshes){if(!o.userData.base||/^E/.test(o.name))continue;const frost=/^G_GlassFrost/.test(o.name);if(frost||/_c$/.test(o.name)&&!o.material.transparent)cast.push(o);if(!/^G/.test(o.name))recv.push(o)}
  return{g,sun,cast,recv,bs}}
function lamp(){const{R,lights}=core(),b=built,E=X.el,s=vec(X.az,Math.max(E,.01)),S=new T.Vector3(s[0],s[2],-s[1]),k=Math.max(0,Math.min(1,E/12)),day=Math.max(0,Math.min(1,(E+6)/14)),[h,d1,d2]=lights;
  d1.intensity=d2.intensity=0;h.intensity=.75+1.25*day;h.color.set('#aebfe0').lerp(new T.Color('#ffffff'),day);h.groundColor.set('#8f94a3').lerp(new T.Color('#dcd6cd'),day);
  b.sun.intensity=E>0?2.5+6*k:0;b.sun.color.set('#ffb46b').lerp(new T.Color('#fff3dd'),Math.min(1,E/25+.1));V.outside(.12+.88*day);
  // الخريطة محصورة بحدود الشقة من جهة الشمس، والعمق يشمل أبعد عمارة تقع في طريقها
  const c=new T.Vector3(-5.3,1.5,-3),cam=b.sun.shadow.camera;b.sun.position.copy(c).addScaledVector(S,1);b.sun.target.position.copy(c);
  const M=new T.Matrix4().lookAt(b.sun.position,c,cam.up).setPosition(c).invert(),ext=q=>{const v=new T.Vector3(),o=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let n=0;n<8;n++){v.set(q[n&1?3:0],q[n&2?5:2],-q[n&4?4:1]).applyMatrix4(M);v.toArray().forEach((x,i)=>{o[i]=Math.min(o[i],x);o[i+3]=Math.max(o[i+3],x)})}return o};
  const a=ext([-13.95,-1.95,-.1,3.3,8.1,3.1]);let far=a[5];for(const q of b.bs){const e=ext(q);if(e[3]>a[0]&&e[0]<a[3]&&e[4]>a[1]&&e[1]<a[4])far=Math.max(far,e[5])}
  b.sun.position.copy(c).addScaledVector(S,far+1);Object.assign(cam,{left:a[0]-.1,right:a[3]+.1,bottom:a[1]-.1,top:a[4]+.1,near:.5,far:far+1.5-a[2]});cam.updateProjectionMatrix();b.sun.shadow.bias=-.008/(cam.far-cam.near);
  b.sun.updateMatrixWorld();b.sun.target.updateMatrixWorld();R.shadowMap.needsUpdate=true;redraw()}
function scene3(v){core().lit(v);const{R,scene,lights}=core();built||=build();const b=built;
  if(v){saved={l:lights.map(l=>[l.intensity,l.color.clone(),l.groundColor?.clone()])};R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.shadowMap.autoUpdate=false;scene.add(b.g,b.sun,b.sun.target)}
  else{lights.forEach((l,i)=>{const[a,c,g]=saved.l[i];l.intensity=a;l.color.copy(c);if(g)l.groundColor.copy(g)});V.outside(1);R.shadowMap.enabled=false;scene.remove(b.g,b.sun,b.sun.target);b.sun.shadow.dispose();b.sun.shadow.map=null}
  for(const o of b.cast)o.castShadow=v;for(const o of b.recv){o.receiveShadow=v;o.material.needsUpdate=true}redraw()}

// ---------- الواجهة ----------
const SEASON=[['الصيف','21 يونيو',6,21],['الاعتدال','21 سبتمبر',9,21],['الشتاء','21 ديسمبر',12,21]];
const riyadh=()=>{const t=new Date(Date.now()+D.tz*36e5);return[[t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate()],t.getUTCHours()*60+t.getUTCMinutes()]};
const hm=m=>{m=Math.round(m);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')},iso=d=>d[0]+'-'+d.slice(1).map(x=>String(x).padStart(2,'0')).join('-');
let ui;
function panel(){const p=$('sunp'),season=(t,a,mo,da)=>el('button',{type:'button','data-s':mo+'-'+da,onclick:()=>{const y=(X.date||riyadh()[0])[0];set([y,mo,da],null)}},t,el('small',{textContent:a}));
  ui={now:el('button',{type:'button',id:'sunNow',textContent:'الآن',onclick:()=>{stop();goNow()}}),date:el('input',{type:'date',id:'sunDate','aria-label':'تاريخ آخر',required:true,min:'2000-01-01',max:'2099-12-31',onchange:e=>{const v=e.target.value.split('-').map(Number);if(v.length===3&&v[0]>=2000&&v[0]<2100)set(v,null);else paint()}}),
    time:el('b',{id:'sunTime'}),info:el('span',{id:'sunInfo'}),rng:el('input',{type:'range',id:'sunHour','aria-label':'الساعة',step:1,oninput:e=>{stop();set(X.date,+e.target.value)}}),rise:el('span'),set:el('span'),rooms:el('p',{id:'sunRooms',role:'status'}),
    play:el('button',{type:'button',id:'sunPlay',className:'btn sm',onclick:()=>play?(stop(),paint()):start()})};
  p.replaceChildren(el('div',{className:'ss'},ui.now,...SEASON.map(s=>season(...s)),ui.date,el('button',{type:'button',className:'x','aria-label':'إيقاف وضع الشمس',textContent:'✕',onclick:()=>toggle(false)})),
    el('div',{className:'sh'},ui.play,el('div',{},ui.rng,el('div',{className:'sr'},ui.rise,ui.set))),el('div',{className:'si'},ui.time,ui.info),ui.rooms)}
function paint(){ui.now.setAttribute('aria-pressed',String(X.now));for(const b of $('sunp').querySelectorAll('[data-s]'))b.setAttribute('aria-pressed',String(!X.now&&b.dataset.s===X.date[1]+'-'+X.date[2]));ui.date.value=iso(X.date);
  Object.assign(ui.rng,{min:Math.ceil(X.rise),max:Math.floor(X.set)});ui.rng.value=X.min;ui.rng.setAttribute('aria-valuetext',hm(X.min));ui.rise.textContent='الشروق '+hm(X.rise);ui.set.textContent='الغروب '+hm(X.set);
  const up=X.el>HOR;ui.time.textContent=hm(X.min);ui.info.textContent=up?`ارتفاع الشمس ${Math.max(0,Math.round(X.el))}°`:'الشمس تحت الأفق';ui.play.textContent=play?'إيقاف':'تشغيل';ui.play.setAttribute('aria-label',play?'إيقاف حركة اليوم':'تشغيل حركة اليوم');
  const t=!up?'لا شمس الآن.':X.rooms.length?'الشمس على أرض: '+X.rooms.map(roomName).join('، '):'لا تصل شمس مباشرة إلى الأرضيات الآن.';if(!play&&ui.rooms.textContent!==t||play)ui.rooms.textContent=t;ui.rooms.setAttribute('aria-live',play?'off':'polite')}
function set(d,m,now=false){const dayChanged=!X.date||iso(d)!==iso(X.date);X.now=now;X.date=d;if(dayChanged)[X.rise,X.set]=riseSet(d);if(m==null){m=X.min;if(m<X.rise||m>X.set)m=600}X.min=m;[X.az,X.el]=sunpos(d,m);X.rooms=X.el>0?sunny(vec(X.az,X.el)):[];X.n++;lamp();paint()}
function goNow(){const[d,m]=riyadh();set(d,m,true)}
function stop(){if(play){cancelAnimationFrame(play);play=0}}
// اليوم كاملًا في 20 ثانية. الظل يُحدّث 20 مرة في الثانية كحد أقصى ليبقى الجوال سلسًا
function start(){if(X.min>=X.set-2||X.min<X.rise)set(X.date,Math.ceil(X.rise));let last=performance.now(),m=X.min;const f=t=>{play=requestAnimationFrame(f);if(t-last<50)return;m+=(X.set-X.rise)/20*Math.min(.2,(t-last)/1000);last=t;if(m>=X.set){stop();m=Math.floor(X.set)}set(X.date,m)};play=requestAnimationFrame(f);paint()}
/** البوصلة: الشمال والشمس بالنسبة لاتجاه الكاميرا */
function compass(cam){const e=cam.matrixWorld.elements,r=[e[0],e[2]],b=[e[8],e[10]],u=[e[4],e[6]],f=Math.hypot(...b)>.02?[-b[0],-b[1]]:u,ang=az=>{const a=(az-D.north)*rad,x=Math.sin(a),z=-Math.cos(a);return Math.atan2(x*r[0]+z*r[1],(x*f[0]+z*f[1])/Math.hypot(...f))/rad};
  X.north=ang(0);const c=$('compass');c.querySelector('.n').setAttribute('transform',`rotate(${X.north} 40 40)`);c.querySelector('text').setAttribute('transform',`rotate(${-X.north} 40 13)`);const s=c.querySelector('.s');s.setAttribute('transform',`rotate(${ang(X.az)} 40 40)`);s.style.opacity=X.el>HOR?1:0}
export async function toggle(v=!on){if(v===on)return;if(v){D||=await sunModel();if(on)return;if(!core()){const e=Error('3D');e.no3d=true;throw e}}
  on=v;stop();clearInterval(tick);if(v&&!ui)panel();$('sunp').hidden=!v;$('compass').toggleAttribute('hidden',!v);document.body.classList.toggle('sunon',v);$('bSun')?.setAttribute('aria-pressed',String(v));V.onFrame=v?compass:null;if(core())scene3(v);
  if(v){goNow();tick=setInterval(()=>{if(X.now&&!document.hidden)goNow()},30000)}fitInset();settle();if(!v)$('bSun')?.focus({preventScroll:true})}
/** فُقد سياق WebGL: نغلق اللوحة، والمشهد يُبنى من جديد عند التشغيل التالي */
export function drop(){built=null;if(!on)return;on=false;stop();clearInterval(tick);$('sunp').hidden=true;$('compass').toggleAttribute('hidden',true);document.body.classList.remove('sunon');$('bSun')?.setAttribute('aria-pressed','false');V.onFrame=null;fitInset()}
/** عند الخروج من وضع التعديل لا يبقى شيء من البيانات */
export function forget(){toggle(false);D=built=grid=ui=null;$('sunp').replaceChildren()}
/** للاختبار */
export const T_={X,set,data:()=>D,on:()=>on,built:()=>built,riseSet};
