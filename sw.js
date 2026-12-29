// ذاكرة الجهاز. السطران التاليان يكتبهما scripts/web/build_site.py من بصمة الملفات، فلا يحتاج الرقم تعديلًا يدويًا.
const V='marsia-c-b66b0eb3e6',M='marsia-m-187af6664b';
const SHELL=["./","style.css","edit.css","manifest.webmanifest","data/layout.json","data/photos.json","data/plan.webp","icons/icon-192.png","fonts/plex-ar-400.woff2","fonts/plex-ar-500.woff2","fonts/plex-ar-700.woff2","fonts/plex-la-400.woff2","fonts/plex-la-500.woff2","fonts/plex-la-700.woff2","js/aim.js","js/app.js","js/edit.js","js/form.js","js/gl.js","js/model.js","js/names.js","js/ours-ui.js","js/ours.js","js/scene.js","js/sprites.js","js/store.js","js/sun.js","js/sync.js","js/token.js","js/ui.js","js/util.js","lib/meshopt_decoder.module.js","lib/three.module.min.js","lib/loaders/GLTFLoader.js","lib/utils/BufferGeometryUtils.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting();
  else if(e.data?.keep)e.waitUntil(caches.open(M).then(async c=>{for(const u of e.data.keep){if(new URL(u).origin!==location.origin||await c.match(u))continue;const r=await fetch(u);if(r.status===200)await c.put(u,r)}}).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('marsia-')&&n!==V&&n!==M).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
const put=(e,name,key,r)=>{if(r.status===200){const c=r.clone();e.waitUntil(caches.open(name).then(k=>k.put(key,c)).catch(()=>{}))}return r};
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;const p=u.pathname;
  // الصور والنموذج والملفات المشفرة للصور: اسمها لا يتكرر بمحتوى آخر، فتُقرأ من الذاكرة أولًا
  if(/\/(photos|thumbs|data\/ours)\/|\/model-[md]-\w+\.glb$/.test(p))return e.respondWith(caches.open(M).then(c=>c.match(u.href)).then(c=>c||fetch(r).then(x=>put(e,M,u.href,x))));
  // الملاحظات: من الشبكة دائمًا، والذاكرة إن تأخرت أو انقطعت
  if(/\/data\/(issues\.json|ours\.enc)$/.test(p)){const net=fetch(new Request(r,{cache:'no-cache'})).then(x=>put(e,V,u.href,x)),old=()=>caches.open(V).then(c=>c.match(u.href)),wait=p.endsWith('.enc')?null:new Promise(k=>setTimeout(k,4000)).then(old).then(c=>c||net);
    return e.respondWith((wait?Promise.race([net,wait]):net).catch(async()=>await old()||Response.error()))}
  // الصفحة والكود والخطوط: من الذاكرة أولًا. النسخة الجديدة تصل مع sw.js جديد
  const key=r.mode==='navigate'?new URL('./',self.registration.scope).href:u.href;
  e.respondWith(caches.open(V).then(c=>c.match(key)).then(c=>c||fetch(r)).catch(()=>Response.error()))});
