// المشهد ثلاثي الأبعاد: ثلاثة أوضاع عرض، الحركة، التصادم، والعلامات
import * as T from '../lib/three.module.min.js';
import {GLTFLoader} from '../lib/loaders/GLTFLoader.js';
import {DRACOLoader} from '../lib/loaders/DRACOLoader.js';
import {$,el,stOf,sevN,ST,retry} from './util.js';
export const V={mode:'plan',L:null,sel:null,list:()=>[],edit:false,onPick(){},onTap(){},onMoved(){},onMode(){},inset:0};
const stage=$('stage'),canvas=$('c'),calm=matchMedia('(prefers-reduced-motion: reduce)');
let R,model,scene,lights,W=1,H=1,ox=0,oy=0,dirty=true,yaw=0,pitch=0,anim=null;
const walk=new T.PerspectiveCamera(72,1,.05,120),orb=new T.PerspectiveCamera(42,1,.1,120),plan=new T.OrthographicCamera(-1,1,1,-1,.1,60),fly=new T.PerspectiveCamera(60,1,.05,120);
walk.rotation.order='YXZ';
export const P={x:0,y:0,s:40,rot:0}, O={x:0,y:0,z:.6,th:.35,ph:.62,r:18};
const v3=p=>new T.Vector3(p[0],p[2],-p[1]);
export const redraw=()=>{dirty=true};
export const core=()=>({R,scene,model,lights});
const outs=[];V.outside=k=>{for(const m of outs)m.uniforms.k.value=k};
let all,BB;
// ما يظهر في التجوّل فقط: السقف وما عليه، والمنظر خارج النوافذ
const WALK_ONLY=/^(Ceiling|Lights|SmokeDetector|ExhaustFan|SprinklerPipe|Bulb|Sprinkler|View|Building|Ground|Exterior|Portal)(_|$)/;
const walkOnly=[];

export async function init(progress){
  R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  R.setPixelRatio(Math.min(devicePixelRatio,2));R.toneMapping=T.NoToneMapping;
  scene=new T.Scene();scene.background=new T.Color('#EEF1EF');
  const hs=new T.HemisphereLight('#ffffff','#dcd6cd',2.95);scene.add(hs);const d1=new T.DirectionalLight('#fff8ee',.62);d1.position.set(3,7,-5);const d2=new T.DirectionalLight('#eef3ff',.3);d2.position.set(-6,3,4);scene.add(d1,d2);lights=[hs,d1,d2];
  const loader=new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('lib/draco/'));
  const[l,g]=await Promise.all([retry(()=>fetch('data/layout.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('layout');return r.json()})),retry(()=>loader.loadAsync('data/apartment.glb',e=>progress(e.loaded,e.total)))]);
  V.L=l;model=g.scene;
  // انعكاسات خفيفة للكروم والمرايا والزجاج
  const es=new T.Scene();es.background=new T.Color('#b9b6b0');const b=(c,x,y,z,s)=>{const m=new T.Mesh(new T.BoxGeometry(...s),new T.MeshBasicMaterial({color:c}));m.position.set(x,y,z);es.add(m)};b('#ffffff',0,4,0,[7,.1,7]);b('#5c544b',0,-4,0,[9,.1,9]);b('#fdfdff',0,0,-5,[2,6,.1]);b('#3c3a38',5,0,0,[.1,3,1]);
  const env=new T.PMREMGenerator(R).fromScene(es,.02).texture;
  model.traverse(o=>{if(WALK_ONLY.test(o.name))walkOnly.push(o);
    if(o.isMesh){o.matrixAutoUpdate=false;const m=o.material;if(m.map)m.map.anisotropy=8;if(m.normalMap&&!m.transparent&&!isNormal(m.normalMap))m.normalMap=null;
      if(m.name==='Glass'){m.depthWrite=false;m.opacity=.22;m.envMap=env;m.envMapIntensity=.5}
      if(m.name==='Light')m.emissiveIntensity=1;if(m.name==='Gypsum'){m.emissive.set('#ffffff');m.emissiveIntensity=.2}
      if(/^(Chrome|Mirror|Steel|Ceramic|Black|Aluminium)$/.test(m.name)){m.envMap=env;m.envMapIntensity=m.name==='Mirror'?1:m.name==='Chrome'||m.name==='Steel'?.9:.25}}});
  model.updateMatrixWorld(true);outside(l.views);scene.add(model);
  all=Object.values(l.rooms).flatMap(r=>r.rects);BB=[Math.min(...all.map(r=>r[0]))-.2,Math.min(...all.map(r=>r[1]))-.2,Math.max(...all.map(r=>r[2]))+.2,Math.max(...all.map(r=>r[3]))+.2];
  for(const[k,r]of Object.entries(l.rooms)){const e=el('span',{textContent:r.ar});lab[k]=e;$('labels').append(e)}
  walk.position.y=l.eye;new ResizeObserver(size).observe(stage);size();goRoom('entrance');orbitFit();requestAnimationFrame(frame)}

/** خريطة normal الصحيحة يغلب عليها الأزرق. إن صُدّرت صورة لون مكانها ينقلب السطح ولا يستقبل الضوء، فنتجاهلها. */
const okN=new Map();function isNormal(t){if(!okN.has(t.source)){let ok=true;try{const c=el('canvas',{width:4,height:4}),x=c.getContext('2d');x.drawImage(t.image,0,0,4,4);const d=x.getImageData(0,0,4,4).data;let b=0;for(let i=2;i<64;i+=4)b+=d[i];ok=b/16>190}catch{}okN.set(t.source,ok)}return okN.get(t.source)}
/** المنظر خارج النوافذ: يُقرأ من الصورة حسب اتجاه النظر كأنه بعيد (نفس معادلة scene_extras.py). بدون layout.views تبقى الصورة العادية. */
function outside(views={}){const ref={};for(const[n,v]of Object.entries(views)){const o=model.getObjectByName('View_'+n);if(!o||!o.isMesh||!o.material.map)continue;const x=o.getWorldPosition(new T.Vector3()).x;ref[v.img]??=x;
  const map=o.material.map.clone();map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.needsUpdate=true;
  outs.push(o.material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{k:{value:1},map:{value:map},a:{value:new T.Vector4(v.u0,v.u1-v.u0,v.v0,v.v1-v.v0)},off:{value:(x-ref[v.img])/35}},
    vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:'uniform sampler2D map;uniform float k;uniform vec4 a;uniform float off;varying vec3 w;void main(){vec3 d=w-cameraPosition;float y=max(-d.z,.02);gl_FragColor=vec4(texture2D(map,vec2((d.x/y+off-a.x)/a.y,1.-(d.y/y-a.z)/a.w)).rgb*k,1.);\n#include <colorspace_fragment>\n}'}))}}
export const roomAt=(x,y)=>{const f=e=>Object.keys(V.L.rooms).find(k=>V.L.rooms[k].rects.some(r=>x>=r[0]-e&&x<=r[2]+e&&y>=r[1]-e&&y<=r[3]+e));return f(0)||f(.13)};
function size(){const r=stage.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height),first=W===1,turn=(w>h)!==(W>H);ox=r.left;oy=r.top;W=w;H=h;R.setSize(W,H,false);if(first||turn){fit();orbitFit()}else if(!V.inset||document.body.classList.contains('sunon'))settle();lens()}
function lens(){const s=V.inset,port=W<H-s;for(const[c,a,b]of[[walk,74,62],[orb,46,38],[fly,74,62]]){c.aspect=W/H;c.fov=port?a:b;s?c.setViewOffset(W,H,0,s/2,W,H):c.clearViewOffset();c.updateProjectionMatrix()}redraw()}
export function setInset(n){if(n===V.inset)return;V.inset=n;lens()}
addEventListener('scroll',()=>{const r=stage.getBoundingClientRect();ox=r.left;oy=r.top});

// ---------- المخطط ----------
const c2=()=>[Math.cos(P.rot),Math.sin(P.rot)],CY=()=>(H-V.inset)/2;
function w2s(x,y){const[c,s]=c2(),a=x-P.x,b=y-P.y;return[W/2+(a*c-b*s)*P.s,CY()-(a*s+b*c)*P.s]}
function s2w(X,Y){const[c,s]=c2(),a=(X-W/2)/P.s,b=-(Y-CY())/P.s;return[P.x+a*c+b*s,P.y-a*s+b*c]}
function box(b,pad=[Math.max(56,$('rooms').offsetHeight+4),26]){const rot=H>W?Math.PI/2:0,w=b[2]-b[0],h=b[3]-b[1],[a,c]=rot?[h,w]:[w,h],vh=H-V.inset,s=Math.min((W-24)/a,(vh-pad[0]-pad[1])/c,190),o=(pad[0]-pad[1])/2/s,q={x:(b[0]+b[2])/2,y:(b[1]+b[3])/2,s,rot};rot?q.x+=o:q.y+=o;return q}
let P0,O0;
export function fit(b=BB){Object.assign(P,box(b));P0={...P};redraw()}
function zoomAt(X,Y,k){const a=s2w(X,Y);P.s=Math.max(14,Math.min(300,P.s*k));const b=s2w(X,Y);P.x+=a[0]-b[0];P.y+=a[1]-b[1];redraw()}
function camPlan(){const c0=CY();plan.left=-W/2/P.s;plan.right=W/2/P.s;plan.top=c0/P.s;plan.bottom=-(H-c0)/P.s;const[c,s]=c2();plan.position.set(P.x,20,-P.y);plan.up.set(s,0,-c);plan.lookAt(P.x,0,-P.y);plan.updateProjectionMatrix()}

// ---------- المدار ----------
function orbitFit(){const port=W<H;O.x=(BB[0]+BB[2])/2;O.y=(BB[1]+BB[3])/2;O.z=.6;O.th=port?Math.PI/2-.25:.35;O.ph=port?.55:.68;const w=BB[2]-BB[0],h=BB[3]-BB[1],[a,b]=port?[h,w]:[w,h],t=Math.tan((port?46:38)*Math.PI/360);O.r=Math.min(42,Math.max((a/2+.8)/(t*W/H),(b/2+1)*Math.max(Math.cos(O.ph),.6)/t*H/(H-V.inset))*(port?1.24:1.16));O0={...O};redraw()}
function camOrb(){const s=Math.sin(O.ph),c=Math.cos(O.ph);orb.position.set(O.x+O.r*s*Math.sin(O.th),O.z+O.r*c,-O.y+O.r*s*Math.cos(O.th));orb.lookAt(O.x,O.z,-O.y)}
function orbZoom(k){O.r=Math.max(2,Math.min(45,O.r/k));redraw()}
function orbPan(dx,dy){const k=O.r*2*Math.tan(orb.fov*Math.PI/360)/H,c=Math.cos(O.th),s=Math.sin(O.th),a=-dx*k,b=-dy*k/Math.max(.45,Math.cos(O.ph));O.x+=a*c+b*s;O.y+=a*s-b*c;clampO();redraw()}
function clampO(){O.x=Math.max(BB[0],Math.min(BB[2],O.x));O.y=Math.max(BB[1],Math.min(BB[3],O.y))}

// ---------- التجوّل والتصادم ----------
const RAD=.2;
function free(p){for(let n=0;n<3;n++)for(const r of V.L.colliders){const cx=Math.max(r[0],Math.min(p[0],r[2])),cy=Math.max(r[1],Math.min(p[1],r[3])),dx=p[0]-cx,dy=p[1]-cy,d=Math.hypot(dx,dy);
  if(d>=RAD)continue;if(d>1e-6){p[0]=cx+dx/d*RAD;p[1]=cy+dy/d*RAD}else{const o=[p[0]-r[0],r[2]-p[0],p[1]-r[1],r[3]-p[1]],m=o.indexOf(Math.min(...o));if(m===0)p[0]=r[0]-RAD;else if(m===1)p[0]=r[2]+RAD;else if(m===2)p[1]=r[1]-RAD;else p[1]=r[3]+RAD}}
  return p}
const inside=(x,y)=>all.some(r=>x>r[0]-.13&&x<r[2]+.13&&y>r[1]-.13&&y<r[3]+.13);
export function step(dx,dy){const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.05));for(let i=0;i<n;i++){const p=free([walk.position.x+dx/n,-walk.position.z+dy/n]);if(inside(...p)){walk.position.x=p[0];walk.position.z=-p[1]}}redraw()}
export const pos=()=>[walk.position.x,-walk.position.z,yaw,pitch];
function aim(q,x,y,z){const a=x-q[0],b=y-q[1];return[Math.atan2(-a,b),Math.atan2(z-V.L.eye,Math.max(.15,Math.hypot(a,b)))]}
function goRoom(k){const v=V.L.rooms[k].view;place([v[0],v[1]],[aim(v,v[2],v[3],V.L.eye)[0],-.08])}
function place(q,a){walk.position.set(q[0],V.L.eye,-q[1]);[yaw,pitch]=a;redraw()}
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
function run(ms,f,done){if(calm.matches||document.hidden){f(1);done&&done();anim=null;redraw();return}anim={t0:performance.now(),ms,f,done};redraw()}
function camOf(m){if(m==='plan'){camPlan();const c=fly.clone(),h=(H/P.s/2)/Math.tan(fly.fov*Math.PI/360);c.position.set(P.x,Math.min(24,h),-P.y);c.up.copy(plan.up);c.lookAt(P.x,0,-P.y);return c}if(m==='orbit'){camOrb();return orb}walk.rotation.set(pitch,yaw,0);return walk}
/** تطير الكاميرا إلى الملاحظة وتقف أمامها في وضع التجوّل */
export function flyTo(i,instant=false){const s=stand(i),from=camOf(V.mode),p0=from.position.clone(),q0=from.quaternion.clone(),was=V.mode;place(s.q,s.a);walk.rotation.set(pitch,yaw,0);const p1=walk.position.clone(),q1=walk.quaternion.clone(),d=p0.distanceTo(p1);
  if(instant||d<.05&&was==='walk'){setMode('walk');return}
  const near=was==='walk'&&sees([p0.x,-p0.z],{position:[p1.x,-p1.z,1.6]}),lift=was==='walk'&&!near?3.2:0;V.mode='fly';show(near);
  run(near?900:1700,t=>{const e=ease(t);fly.position.lerpVectors(p0,p1,e);fly.position.y+=Math.sin(Math.PI*e)*lift;fly.quaternion.slerpQuaternions(q0,q1,e);redraw()},()=>setMode('walk'))}
/** يضع الملاحظة وسط الشاشة في الوضع الحالي */
export function focus(i){const p=i.position;if(V.mode==='plan'){const a={...P},s=Math.max(P.s,110);run(450,t=>{const e=ease(t);P.x=a.x+(p[0]-a.x)*e;P.y=a.y+(p[1]-a.y)*e;P.s=a.s+(s-a.s)*e;redraw()})}
  else if(V.mode==='orbit'){const a={...O},r=Math.min(O.r,7);run(600,t=>{const e=ease(t);O.x=a.x+(p[0]-a.x)*e;O.y=a.y+(p[1]-a.y)*e;O.z=a.z+(p[2]-a.z)*e;O.r=a.r+(r-a.r)*e;redraw()})}
  else flyTo(i)}
export function room(k){const q=V.L.rooms[k].rects,b=[Math.min(...q.map(t=>t[0]))-.3,Math.min(...q.map(t=>t[1]))-.3,Math.max(...q.map(t=>t[2]))+.3,Math.max(...q.map(t=>t[3]))+.3];
  if(V.mode==='walk'){goRoom(k);return}if(V.mode==='orbit'){const a={...O},c=[(b[0]+b[2])/2,(b[1]+b[3])/2],r=Math.max(5.5,Math.hypot(b[2]-b[0],b[3]-b[1])*1.55);run(600,t=>{const e=ease(t);O.x=a.x+(c[0]-a.x)*e;O.y=a.y+(c[1]-a.y)*e;O.z=a.z+(.6-a.z)*e;O.r=a.r+(r-a.r)*e;redraw()});return}
  const a={...P},z=box(b);run(450,t=>{const e=ease(t);for(const n of['x','y','s'])P[n]=a[n]+(z[n]-a[n])*e;P.rot=z.rot;redraw()})}
function show(w){for(const o of walkOnly)o.visible=w}
export function setMode(m){anim=null;V.mode=m;show(m==='walk');document.body.dataset.mode=m;$('labels').hidden=m!=='plan';V.onMode(m);redraw()}
/** يعيد ضبط المخطط والمدار على المساحة المتاحة إن لم يحرّكهما المستخدم */
export function settle(){const same=(a,b)=>b&&Object.keys(b).every(k=>a[k]===b[k]);if(same(P,P0))fit();if(same(O,O0))orbitFit()}
export function home(){if(V.mode==='plan')fit();else if(V.mode==='orbit')orbitFit();else goRoom('entrance')}

// ---------- العلامات ----------
const lab={},pool=[],SZ=[36,30,25];
function marks(cam){const pts=[],m=V.mode==='fly'?'walk':V.mode;
  for(const i of V.list()){const chosen=i===V.sel;let X,Y,o=1,k=1;
    if(m==='plan'){[X,Y]=w2s(i.position[0],i.position[1])}
    else{const q=v3(i.position).project(cam);if(q.z>1||q.z<-1)continue;X=(q.x+1)*W/2;Y=(1-q.y)*H/2;
      if(m==='walk'){const me=[cam.position.x,-cam.position.z],d=Math.hypot(i.position[0]-me[0],i.position[1]-me[1]);if(!sees(me,i))continue;o=Math.max(0,Math.min(1,(6.2-d)/1.6));if(chosen)o=1;if(o<.05)continue;k=Math.max(.72,Math.min(1.15,1.25-d*.11))}
      else if(!chosen&&veiled(cam.position,i))o=.38}
    if(X<-20||Y<-20||X>W+20||Y>H-V.inset+20)continue;pts.push({X,Y,o,k,is:[i]})}
  const g=[];
  if(m!=='walk'&&(m==='orbit'?O.r>6:P.s<175)){const near=m==='orbit'?30:32;for(const p of pts){const h=p.is[0]!==V.sel&&g.find(q=>!q.is.includes(V.sel)&&Math.hypot(q.X-p.X,q.Y-p.Y)<(q.is[0].room===p.is[0].room?near:25));if(h){const n=h.is.length;h.X=(h.X*n+p.X)/(n+1);h.Y=(h.Y*n+p.Y)/(n+1);h.o=Math.max(h.o,p.o);h.is.push(p.is[0])}else g.push(p)}}
  else for(const p of pts.sort((a,b)=>b.Y-a.Y)){for(let n=0;n<8&&g.some(q=>Math.hypot(q.X-p.X,q.Y-p.Y)<34);n++)p.Y-=30;g.push(p)}
  g.forEach((p,n)=>{let b=pool[n];if(!b){b=el('button',{type:'button'},el('i'));pool.push(b);$('marks').append(b);b.addEventListener('pointerdown',e=>grab(e,b));b.addEventListener('click',()=>press(b))}
    b.is=p.is;b.hidden=false;const many=p.is.length>1,w=p.is.reduce((a,i)=>Math.min(a,ST.indexOf(stOf(i))),9),sv=Math.min(...p.is.map(sevN)),z=many?34:SZ[sv];
    b.className='mk '+ST[w].c+(many?' grp':'')+(p.is.includes(V.sel)?' sel':'');b.style.setProperty('--z',z*p.k+'px');b.style.opacity=p.o;b.firstChild.textContent=many?p.is.length:'!';
    b.setAttribute('aria-label',many?`${p.is.length} ملاحظات متقاربة`:`${p.is[0].title}، ${p.is[0].status}`);b.style.transform=`translate(${p.X}px,${p.Y}px)`});
  for(let n=g.length;n<pool.length;n++)pool[n].hidden=true;
  if(m==='plan')for(const[k,e]of Object.entries(lab)){const r=V.L.rooms[k].rects[0],[X,Y]=w2s((r[0]+r[2])/2,(r[1]+r[3])/2),w=(P.rot?r[3]-r[1]:r[2]-r[0])*P.s;e.hidden=w<e.textContent.length*6.4;e.style.transform=`translate(${X}px,${Y-(P.rot?r[2]-r[0]:r[3]-r[1])*P.s*.36}px) translate(-50%,-50%)`}}
let drag=null,noClick=false;
function press(b){if(noClick){noClick=false;return}
  if(b.is.length>1){const x=b.is.map(i=>i.position[0]),y=b.is.map(i=>i.position[1]),bb=[Math.min(...x)-.5,Math.min(...y)-.5,Math.max(...x)+.5,Math.max(...y)+.5];
    if(V.mode==='orbit'){const a={...O},r=Math.max(3.5,Math.min(5.9,O.r*.45)),z=b.is.reduce((s,i)=>s+i.position[2],0)/b.is.length;run(500,t=>{const e=ease(t);O.x=a.x+((bb[0]+bb[2])/2-a.x)*e;O.y=a.y+((bb[1]+bb[3])/2-a.y)*e;O.z=a.z+(z-a.z)*e;O.r=a.r+(r-a.r)*e;redraw()});return}
    const a={...P},z=box(bb);if(z.s<=a.s*1.05||z.s>=165)z.s=Math.max(a.s,185);run(400,t=>{const e=ease(t);for(const n of['x','y','s'])P[n]=a[n]+(z[n]-a[n])*e;redraw()})}
  else V.onPick(b.is[0])}
function grab(e,b){if(e.button)return;if(!V.edit||b.is.length>1||b.is[0]!==V.sel){const x=e.clientX,y=e.clientY,id=e.pointerId;if(!pt.size)moved=8;pt.set(id,[x,y,false]);pinch=0;mid=null;const mv=e=>{if(e.pointerId!==id||Math.hypot(e.clientX-x,e.clientY-y)<8)return;noClick=true;try{canvas.setPointerCapture(id)}catch{}end(e)},end=e=>{if(e.pointerId!==id)return;removeEventListener('pointermove',mv,true);for(const t of['pointerup','pointercancel'])removeEventListener(t,end,true);if(noClick&&e.type!=='pointermove')setTimeout(()=>noClick=false,80)};addEventListener('pointermove',mv,true);for(const t of['pointerup','pointercancel'])addEventListener(t,end,true);return}
  const i=b.is[0],x=e.clientX,y=e.clientY;drag={on:false};try{b.setPointerCapture(e.pointerId)}catch{}
  const mv=e=>{if(!drag.on&&Math.hypot(e.clientX-x,e.clientY-y)<8)return;drag.on=true;document.body.classList.add('dragging');const h=hit(e.clientX,e.clientY);if(h){i.position=h.pos;drag.h=h;redraw()}},
  up=()=>{b.removeEventListener('pointermove',mv);b.removeEventListener('pointerup',up);b.removeEventListener('pointercancel',up);document.body.classList.remove('dragging');if(drag.on){noClick=true;setTimeout(()=>noClick=false,80);if(drag.h)V.onMoved(i,drag.h)}drag=null};
  b.addEventListener('pointermove',mv);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up)}

// ---------- الضغط على سطح ----------
const NAMES={Wall:'الجدار',Floor:'الأرضية',Ceiling:'السقف',Door:'الباب',DoorFrame:'إطار الباب',Window:'النافذة',WindowHandle:'مقبض النافذة',Skirting:'النعلة',Toilet:'المرحاض',Basin:'المغسلة',Vanity:'خزانة المغسلة',Counter:'رخام المغسلة',Drain:'الصفاية',ShowerDrain:'صفاية الدش',Shower:'الدش',ShowerGlass:'زجاج الدش',Shattaf:'الشطاف',Ledge:'الرف الرخامي',Mirror:'المرآة',Socket:'الفيش',Outlet:'الفيش',FCU:'مفتاح التكييف',DATA:'منفذ الشبكة',TV:'منفذ التلفزيون',Blank:'غطاء كهرباء',Switch:'مفتاح الإنارة',Lights:'الإنارة',Bulb:'اللمبة',SmokeDetector:'كاشف الدخان',ExhaustFan:'الشفاط',ACPoint:'نقطة التكييف',ElectricalPanel:'لوحة الكهرباء',MetalPlate:'غطاء معدني',Threshold:'العتبة',Sprinkler:'رشاش الحريق',SprinklerPipe:'ماسورة الرشاش',SinkPoints:'نقاط المجلى',DishwasherPoints:'نقاط غسالة الصحون',WasherPoints:'نقاط الغسالة',Paper:'حامل المناديل',Soap:'حامل الصابون',Cup:'حامل الكأس',Trim:'حافة البلاط',Untiled:'أرضية بلا بلاط',Tile:'بلاطة',Label:'الملصق',Logo:'الملصق',Brand:'الملصق'};
const ray=new T.Raycaster();
function top(o){while(o.parent&&o.parent!==model)o=o.parent;return o.name}
export function hit(X,Y){X-=ox;Y-=oy;const cam=V.mode==='plan'?(camPlan(),plan):camOf(V.mode);cam.updateMatrixWorld();ray.setFromCamera(new T.Vector2(X/W*2-1,1-Y/H*2),cam);
  const hs=ray.intersectObject(model,true).filter(h=>{for(let o=h.object;o;o=o.parent)if(!o.visible)return false;return!/^(View|Building|Ground)/.test(top(h.object))}),h=hs[0];if(!h)return null;
  const n=h.face?h.face.normal.clone().transformDirection(h.object.matrixWorld):new T.Vector3(0,1,0);if(n.dot(ray.ray.direction)>0)n.negate();
  const q=h.point.clone().addScaledVector(n,.03),r=v=>Math.round(v*1000)/1000,p=[r(q.x),r(-q.z),r(q.y)],name=(hs.find(x=>!/^(Defect|Lights)/.test(top(x.object)))||h),nm=top(h.object).startsWith('Defect')?top(name.object):top(h.object);
  const rm=roomAt(p[0],p[1])||'general',t=/^(Floor|Tile)/.test(nm)&&V.L.tiles.find(t=>p[0]>=t.rect[0]&&p[0]<=t.rect[2]&&p[1]>=t.rect[1]&&p[1]<=t.rect[3]);
  return{pos:p,name:nm,room:rm,element:t?`بلاطة ${t.id}`:NAMES[nm.split('_')[0]]||''}}

// ---------- اللمس والماوس ----------
const pt=new Map();let stick=null,moved=0,pinch=0,mid=null;const joy=[0,0],keys=new Set();
const stC=()=>{const r=$('stick').getBoundingClientRect();return r.width?[r.x+r.width/2,r.y+r.height/2]:null};
canvas.addEventListener('pointerdown',e=>{if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();try{canvas.setPointerCapture(e.pointerId)}catch{}if(anim&&V.mode!=='fly')anim=null;
  const c=V.mode==='walk'&&e.pointerType!=='mouse'&&stC();if(c&&!stick&&Math.hypot(e.clientX-c[0],e.clientY-c[1])<80){stick={id:e.pointerId,c};moved=99;joyMove(e);return}
  pt.set(e.pointerId,[e.clientX,e.clientY,e.button===2||e.shiftKey]);if(pt.size===1)moved=0;pinch=0;mid=null});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
function joyMove(e){let x=(e.clientX-stick.c[0])/42,y=(e.clientY-stick.c[1])/42;const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}joy[0]=x;joy[1]=-y;$('stick').firstElementChild.style.transform=`translate(${x*32}px,${y*32}px)`;redraw()}
stage.addEventListener('pointermove',e=>{if(stick?.id===e.pointerId)return joyMove(e);const p=pt.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;moved+=Math.hypot(dx,dy);
  if(pt.size===2&&V.mode!=='walk'){moved=99;const[a,b]=[...pt.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),c=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pinch){V.mode==='plan'?zoomAt(c[0]-ox,c[1]-oy,d/pinch):orbZoom(d/pinch)}if(mid)V.mode==='plan'?pan(c[0]-mid[0],c[1]-mid[1]):orbPan(c[0]-mid[0],c[1]-mid[1]);pinch=d;mid=c}
  else if(V.mode==='walk'){yaw+=dx*.0048;pitch=Math.max(-1.45,Math.min(1.45,pitch+dy*.0042))}
  else if(V.mode==='plan')pan(dx,dy);
  else if(V.mode==='orbit'){if(p[2])orbPan(dx,dy);else{O.th-=dx*.0065;O.ph=Math.max(.02,Math.min(1.42,O.ph-dy*.0055))}}redraw()});
function pan(dx,dy){const a=s2w(0,0),b=s2w(dx,dy);P.x=Math.max(BB[0],Math.min(BB[2],P.x+a[0]-b[0]));P.y=Math.max(BB[1],Math.min(BB[3],P.y+a[1]-b[1]))}
function up(e){if(stick?.id===e.pointerId){stick=null;joy[0]=joy[1]=0;$('stick').firstElementChild.style.transform='';return}
  if(!pt.delete(e.pointerId))return;pinch=0;mid=null;if(noClick)setTimeout(()=>noClick=false,80)}
stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
// click وليس pointerup: وإلا تصل النقرة المتأخرة للوحة التي فُتحت تحت الإصبع
canvas.addEventListener('click',e=>{if(moved<8&&V.mode!=='fly')V.onTap(e.clientX,e.clientY)});
canvas.addEventListener('wheel',e=>{e.preventDefault();const k=Math.exp(-e.deltaY*.0016);if(V.mode==='plan')zoomAt(e.clientX-ox,e.clientY-oy,k);else if(V.mode==='orbit')orbZoom(k)},{passive:false});
for(const t of['gesturestart','gesturechange'])document.addEventListener(t,e=>e.preventDefault());
const typing=()=>/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)||document.querySelector('dialog[open]');
addEventListener('keydown',e=>{if(!typing()&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&V.mode==='walk'){if(/^(Key[WASD]|Arrow)/.test(e.code)){keys.add(e.code);redraw()}if(e.code==='ShiftLeft')keys.add(e.code)}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());

let last=performance.now();
function frame(t){requestAnimationFrame(frame);const dt=Math.min(.05,(t-last)/1000);last=t;
  if(anim){const a=anim,k=Math.min(1,Math.max(0,(t-a.t0)/a.ms));a.f(k);if(k>=1&&anim===a){anim=null;a.done&&a.done()}}
  if(V.mode==='walk'){const k=(...c)=>c.some(x=>keys.has(x))?1:0,x=joy[0]+k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),y=joy[1]+k('KeyW','ArrowUp')-k('KeyS','ArrowDown');if(x||y){const v=1.9*dt*(k('ShiftLeft')?1.8:1);step((x*Math.cos(yaw)-y*Math.sin(yaw))*v,(x*Math.sin(yaw)+y*Math.cos(yaw))*v)}}
  if(!dirty)return;dirty=false;const cam=V.mode==='plan'?(camPlan(),plan):V.mode==='fly'?fly:camOf(V.mode);cam.updateMatrixWorld();R.render(scene,cam);V.onFrame&&V.onFrame(cam);marks(cam)}
export const info=()=>R.info.render;
