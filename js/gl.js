// العرض ثلاثي الأبعاد. يُحمّل بعد ظهور المخطط. النموذج من scripts/web/export_web.py: مدموج حسب الخامة، والإضاءة مخبوزة فيه.
// أسماء الأجزاء: النوع_الخامة_الفئة. الفئة w للتجوّل فقط (الأسقف)، وc يلقي ظلًا في وضع الشمس، وn لا.
import * as T from '../lib/three.module.min.js';
import {GLTFLoader} from '../lib/loaders/GLTFLoader.js';
import {MeshoptDecoder} from '../lib/meshopt_decoder.module.js';
import {MODEL} from './model.js';
import * as Sp from './sprites.js';
import {V,P,O,w,view,CY} from './scene.js';
const v3=p=>new T.Vector3(p[0],p[2],-p[1]);
/** تحميل بنسبة حقيقية من عدد البايتات */
async function pull(m,progress){for(let k=1;;k++)try{const r=await fetch(m.f);if(!r.ok)throw Error('model '+r.status);const s=r.body?.getReader();if(!s)return await r.arrayBuffer();const u=[];let n=0;for(;;){const{done,value}=await s.read();if(done)break;u.push(value);n+=value.length;progress(Math.min(.97,n/m.n))}
    if(n!==m.n)throw Error('model size');const o=new Uint8Array(n);let p=0;for(const c of u){o.set(c,p);p+=c.length}return o.buffer}catch(e){if(k>=4)throw e;await new Promise(r=>setTimeout(r,500*k*k))}}
export async function create({canvas,small,progress,lost}){
  const mem=navigator.deviceMemory||8,R=new T.WebGLRenderer({canvas,antialias:mem>=4,stencil:false,powerPreference:small?'default':'high-performance'});let dead=false;
  if(R.capabilities.maxTextureSize<4096){R.dispose();throw Error('WebGL ضعيف')}
  let ratio=Math.min(devicePixelRatio||1,small?1.5:2);R.setPixelRatio(ratio);R.toneMapping=T.NoToneMapping;R.info.autoReset=true;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!dead)lost()});
  const scene=new T.Scene();scene.background=new T.Color('#EEF1EF');
  const walk=new T.PerspectiveCamera(72,1,.05,120),orb=new T.PerspectiveCamera(42,1,.1,120),plan=new T.OrthographicCamera(-1,1,1,-1,.1,60),fly=new T.PerspectiveCamera(60,1,.05,120);walk.rotation.order='YXZ';
  await MeshoptDecoder.ready;const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await pull(MODEL[small?'m':'d'],progress),'');if(dead)throw Error('lost');
  const model=g.scene,names=model.userData.names,walkOnly=[],outs=[],meshes=[];
  // انعكاس بسيط للكروم والمرايا من مكعب صغير
  const es=new T.Scene();es.background=new T.Color('#b9b6b0');const b=(c,x,y,z,s)=>{const m=new T.Mesh(new T.BoxGeometry(...s),new T.MeshBasicMaterial({color:c}));m.position.set(x,y,z);es.add(m)};b('#ffffff',0,4,0,[7,.1,7]);b('#5c544b',0,-4,0,[9,.1,9]);b('#fdfdff',0,0,-5,[2,6,.1]);b('#3c3a38',5,0,0,[.1,3,1]);
  const cube=new T.WebGLCubeRenderTarget(64,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});new T.CubeCamera(.1,20,cube).update(R,es);
  const D=T.DoubleSide,GL={Glass:['#d5e2e6',.2],GlassFrost:['#e9eeee',.78],GlassFrostDark:['#7d8a8a',.8]},an=Math.min(small?4:8,R.capabilities.getMaxAnisotropy());
  const make=(o,k,n)=>{const m=o.material,map=m.map,c=o.geometry.hasAttribute('color');if(map){map.anisotropy=an}
    if(k==='L'){const l=m.aoMap;l.colorSpace=T.SRGBColorSpace;l.channel=1;return new T.MeshBasicMaterial({map,vertexColors:c,lightMap:l,lightMapIntensity:Math.PI*1.12,side:D})}
    if(k==='D')return new T.MeshBasicMaterial({map,vertexColors:c,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,side:D});
    if(k==='S')return new T.MeshBasicMaterial({vertexColors:c,envMap:cube.texture,combine:T.MixOperation,reflectivity:/Mirror/.test(n)?.92:.8,side:D});
    if(k==='G'){const[q,a]=GL[n.replace(/_[a-z]$/,'')]||GL.Glass;return new T.MeshBasicMaterial({color:q,transparent:true,opacity:a,depthWrite:false,side:D})}
    if(k==='E')return new T.MeshBasicMaterial({color:'#ffffff'});
    return new T.MeshBasicMaterial({map,vertexColors:c,side:D})};
  model.updateMatrixWorld(true);const ref={};
  model.traverse(o=>{if(!o.isMesh)return;o.matrixAutoUpdate=false;const[k,...r]=o.name.split('_'),n=r.join('_'),a=o.geometry.getAttribute('_id');meshes.push(o);
    if(a){const u=new Uint16Array(a.count);for(let i=0;i<a.count;i++)u[i]=Math.round(a.getX(i));o.userData.ids=u;o.geometry.deleteAttribute('_id')}
    if(k==='V'){walkOnly.push(o);const v=V.L.views[n.slice(5)],x=o.getWorldPosition(new T.Vector3()).x,map=o.material.map;ref[v.img]??=x;map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.needsUpdate=true;
      // المنظر خارج النوافذ: يُقرأ من الصورة حسب اتجاه النظر كأنه بعيد
      outs.push(o.material=new T.ShaderMaterial({side:D,uniforms:{k:{value:1},map:{value:map},a:{value:new T.Vector4(v.u0,v.u1-v.u0,v.v0,v.v1-v.v0)},off:{value:(x-ref[v.img])/35}},
        vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
        fragmentShader:'uniform sampler2D map;uniform float k;uniform vec4 a;uniform float off;varying vec3 w;void main(){vec3 d=w-cameraPosition;float y=max(-d.z,.02);gl_FragColor=vec4(texture2D(map,vec2((d.x/y+off-a.x)/a.y,1.-(d.y/y-a.z)/a.w)).rgb*k,1.);\n#include <colorspace_fragment>\n}'}));return}
    if(/_w$/.test(n))walkOnly.push(o);o.material=o.userData.base=make(o,k,n)});
  V.outside=k=>{for(const m of outs)m.uniforms.k.value=k};scene.add(model);
  // ---------- العلامات: مربعات منسوخة (instanced)، رسمة واحدة لكلها ----------
  const MAX=256,qg=new T.InstancedBufferGeometry();qg.setAttribute('position',new T.BufferAttribute(new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0]),3));qg.setIndex([0,1,2,0,2,3]);const A=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4),Al=new T.InstancedBufferAttribute(new Float32Array(MAX),1);A.setUsage(T.DynamicDrawUsage);Al.setUsage(T.DynamicDrawUsage);qg.setAttribute('a',A);qg.setAttribute('al',Al);
  const tex=new T.CanvasTexture(Sp.canvas);tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;let ver=-1;
  const mk=new T.Mesh(qg,new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{t:{value:tex},s:{value:new T.Vector2(1,1)}},
    vertexShader:`attribute vec4 a;attribute float al;uniform vec2 s;varying vec2 u;varying float o;void main(){vec2 p=a.xy+position.xy*vec2(1.,-1.)*a.z;gl_Position=vec4(p.x/s.x*2.-1.,1.-p.y/s.y*2.,0.,1.);float c=mod(a.w,${Sp.N}.),r=floor(a.w/${Sp.N}.);u=vec2((c+position.x+.5)/${Sp.N}.,1.-(r+.5-position.y)/${Sp.N}.);o=al;}`,
    fragmentShader:'uniform sampler2D t;varying vec2 u;varying float o;void main(){vec4 c=texture2D(t,u);gl_FragColor=vec4(c.rgb,c.a*o);}'}));mk.frustumCulled=false;mk.renderOrder=999;scene.add(mk);
  // ---------- الإضاءة الحية: لوضع الشمس فقط ----------
  let lights=null;const litMat=o=>{const m=o.userData.base,k=o.name[0];return o.userData.lit||=k==='G'?m:new T.MeshLambertMaterial({map:m.map,vertexColors:m.vertexColors,side:D,transparent:m.transparent,depthWrite:m.depthWrite,polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,polygonOffsetUnits:m.polygonOffsetUnits,color:'#fff',...(m.lightMap?{aoMap:m.lightMap,aoMapIntensity:.7}:{}),...(k==='S'?{envMap:m.envMap,combine:T.MixOperation,reflectivity:m.reflectivity*.8}:{})})};
  function lit(on){if(!lights){const h=new T.HemisphereLight('#ffffff','#dcd6cd',2.6),d1=new T.DirectionalLight('#fff8ee',0),d2=new T.DirectionalLight('#eef3ff',0);lights=[h,d1,d2]}on?scene.add(...lights):scene.remove(...lights);for(const o of meshes)if(o.userData.base)o.material=on?litMat(o):o.userData.base}
  const camPlan=()=>{const{W,H}=view(),c0=CY();plan.left=-W/2/P.s;plan.right=W/2/P.s;plan.top=c0/P.s;plan.bottom=-(H-c0)/P.s;const c=Math.cos(P.rot),s=Math.sin(P.rot);plan.position.set(P.x,20,-P.y);plan.up.set(s,0,-c);plan.lookAt(P.x,0,-P.y);plan.updateProjectionMatrix();return plan};
  const camOrb=()=>{const s=Math.sin(O.ph),c=Math.cos(O.ph);orb.position.set(O.x+O.r*s*Math.sin(O.th),O.z+O.r*c,-O.y+O.r*s*Math.cos(O.th));orb.lookAt(O.x,O.z,-O.y);return orb};
  const camWalk=()=>{walk.position.set(w.x,V.L.eye,-w.y);walk.rotation.set(w.pitch,w.yaw,0);return walk};
  const pose=m=>{const c=m==='plan'?camPlan():m==='orbit'?camOrb():m==='fly'?fly:camWalk();c.updateMatrixWorld();return c},ray=new T.Raycaster(),t3=new T.Vector3();
  const nameOf=h=>names[h.object.userData.ids?.[h.face.a]]||h.object.name;
  try{await R.compileAsync(scene,walk)}catch{}
  progress(1);
  return{pose,show(v){for(const o of walkOnly)o.visible=v},lit,core:()=>({R,scene,model,lights,lit,meshes}),
    info:()=>({calls:R.info.render.calls,triangles:R.info.render.triangles,textures:R.info.memory.textures,geometries:R.info.memory.geometries,programs:R.info.programs?.length,ratio}),
    size(){const{W,H}=view(),q=v=>(Math.floor(v*ratio)+.001)/ratio;R.setSize(q(W),q(H),false)},slower(){if(ratio>1){ratio=1;R.setPixelRatio(1);this.size()}},
    lens(){const{W,H,inset:s}=view(),port=W<H-s;for(const[c,a,b]of[[walk,74,62],[orb,46,38],[fly,74,62]]){c.aspect=W/H;c.fov=port?a:b;s?c.setViewOffset(W,H,0,s/2,W,H):c.clearViewOffset();c.updateProjectionMatrix()}},
    /** موضع نقطة على الشاشة، أو null خلف الكاميرا */
    project(p,cam){const{W,H}=view();t3.set(p[0],p[2],-p[1]).project(cam);return t3.z>1||t3.z<-1?null:[(t3.x+1)*W/2,(1-t3.y)*H/2]},
    snap(m){let c;if(m==='plan'){camPlan();const{H}=view();c=fly;c.position.set(P.x,Math.min(24,H/P.s/2/Math.tan(fly.fov*Math.PI/360)),-P.y);c.up.copy(plan.up);c.lookAt(P.x,0,-P.y)}else c=pose(m);return{p:c.position.clone(),q:c.quaternion.clone()}},
    tween(a,b,e,lift){fly.position.lerpVectors(a.p,b.p,e);fly.position.y+=lift;fly.quaternion.slerpQuaternions(a.q,b.q,e)},
    hit(X,Y){const{W,H}=view(),cam=pose(V.mode);ray.setFromCamera(new T.Vector2(X/W*2-1,1-Y/H*2),cam);const hs=ray.intersectObjects(meshes.filter(o=>o.visible&&o.name[0]!=='V'),false),h=hs[0];if(!h)return null;
      const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(n.dot(ray.ray.direction)>0)n.negate();const q=h.point.clone().addScaledVector(n,.03);let nm=nameOf(h);if(/^Defect/.test(nm))nm=nameOf(hs.find(x=>!/^(Defect|Lights)/.test(nameOf(x)))||h);return{p:[q.x,-q.z,q.y],name:nm}},
    draw(cam,g){const{W,H}=view(),n=Math.min(MAX,g.length);for(let i=0;i<n;i++){const p=g[i];A.setXYZW(i,p.X,p.Y,Sp.UNIT*p.z,p.c);Al.setX(i,p.o)}A.needsUpdate=Al.needsUpdate=true;qg.instanceCount=n;mk.visible=n>0&&!V.bare;mk.material.uniforms.s.value.set(W,H);if(ver!==Sp.at.ver){ver=Sp.at.ver;tex.needsUpdate=true}R.render(scene,cam)},
    dispose(){dead=true;try{scene.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.lightMap?.dispose();o.material.dispose()}});cube.dispose();tex.dispose();R.dispose()}catch{}}}}
