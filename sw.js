// ذاكرة محلية بسيطة. غيّر الرقم عند تحديث الكود.
const V='marsia-v7.0',KEEP=/\/(photos|thumbs|fonts|icons|lib)\//;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('marsia-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
  const key=r.mode==='navigate'?new Request(u.origin+u.pathname):r;
  const net=async()=>{const x=await fetch(KEEP.test(u.pathname)?r:new Request(r,r.mode==='navigate'?{}:{cache:'no-cache'}));if(x.ok&&x.status===200){const c=x.clone();e.waitUntil(caches.open(V).then(k=>k.put(key,c)).catch(()=>{}))}return x};
  // الصور والخطوط والمكتبات: من الذاكرة أولًا. الملاحظات والنموذج والكود: من الشبكة دائمًا، والذاكرة عند انقطاعها فقط.
  e.respondWith(KEEP.test(u.pathname)?caches.match(key).then(c=>c||net()):net().catch(async()=>await caches.match(key)||Response.error()))});
