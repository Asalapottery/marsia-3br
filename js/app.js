// التشغيل: المخطط والملاحظات أولًا، ثم يُحمّل النموذج ثلاثي الأبعاد في الخلفية. وضع التعديل يُحمّل لصاحب الشقة فقط.
import {$,el,num,toast,wide,land,isOwner,markOwner} from './util.js';
import {S,load,unsaved} from './store.js';
import {V,init,setMode,room,home,flyTo,step,pos,redraw,P,O,info,hit,marks,start3d,retry3d,weak} from './scene.js';
import {U,filtered,stats,chips,openList,openIssue,closePanel,report,fitInset,refresh} from './ui.js';
const params=new URLSearchParams(location.search);if(params.get('edit')==='1')markOwner();
let E=null;const edit=async()=>{try{return E||=await import('./edit.js')}catch(e){console.error(e);toast('تعذّر فتح وضع التعديل. تأكد من الاتصال ثم أعد المحاولة.',true);return null}};
const hideSheet=()=>{if(!wide.matches&&!V.temp&&document.body.classList.contains('sheet'))closePanel()};

// ---------- شارة تحميل النموذج، بنسبة حقيقية ----------
const m3=$('m3'),say=(t,p)=>{m3.hidden=!t;m3.firstElementChild.textContent=t;m3.lastElementChild.hidden=p==null;if(p!=null)m3.lastElementChild.value=p;fitInset()};let waiting=false,bad=null;
const tryBtn=()=>{m3.querySelector('button')?.remove();m3.append(el('button',{type:'button',className:'link',textContent:'إعادة المحاولة',onclick:()=>{m3.querySelector('button')?.remove();bad=null;retry3d()}}))};
V.on3d=(s,p)=>{if(s==='loading'){const n=Math.round(p*100);say((waiting?'يفتح العرض عند اكتمال التحميل ':'تحميل النموذج ')+n+'%',n)}
  else if(s==='wait'){waiting=true;if(V.gl==='loading')V.on3d('loading',m3.lastElementChild.value/100)}
  else if(s==='ready'){waiting=false;say('');if($('bSun'))$('bSun').disabled=false}
  else if(s==='off'){bad=p;console.warn(p);say('العرض ثلاثي الأبعاد لا يعمل الآن. المخطط والقائمة كاملان.');tryBtn();waiting=false;setTimeout(()=>{if(V.gl==='off')say('')},9000)}
  else if(s==='no'){say('العرض ثلاثي الأبعاد لا يعمل الآن. المخطط والقائمة كاملان.');tryBtn();setTimeout(()=>{if(V.gl==='off')say('')},9000)}};
V.onLost=()=>{sunM?.drop();toast('أوقف الجهاز العرض مؤقتًا، ويُعاد فتحه الآن.')};

// ---------- الأوضاع ----------
V.list=()=>{const l=filtered();if(V.sel&&V.sel!==V.temp&&!l.includes(V.sel))l.push(V.sel);if(V.temp)l.push(V.temp);return l};
V.onPick=async i=>{if(i===V.temp)return;if(V.temp&&!await E.cancelNew())return;openIssue(i)};V.onTap=()=>{if(V.sel)closePanel()};
let ht;const hint=t=>{$('hint').textContent=t;$('hint').classList.add('on');clearTimeout(ht);ht=setTimeout(()=>$('hint').classList.remove('on'),4500)},fine=matchMedia('(pointer:fine)');
V.onMode=m=>{hideJump();for(const b of $('modes').children)b.setAttribute('aria-pressed',String(b.dataset.m===m));if(m!==V.last){V.last=m;hint({plan:'قرّب بإصبعين، واضغط على العلامة',orbit:fine.matches?'اسحب للدوران، والعجلة للتقريب، والزر الأيمن للتحريك':'إصبع للدوران، وإصبعان للتقريب والتحريك',walk:fine.matches?'W A S D للمشي، واسحب بالماوس للنظر':'الدائرة اليسرى للمشي، واسحب يمين الشاشة للنظر'}[m])}};
for(const b of $('modes').children)b.onclick=()=>{hideSheet();setMode(b.dataset.m)};
$('bHome').onclick=home;$('bList').onclick=async()=>{if(V.temp&&!await E.cancelNew())return;document.body.classList.contains('sheet')&&!V.sel?closePanel():openList()};
const jump=$('jump');function hideJump(){jump.hidden=true;$('bJump').setAttribute('aria-expanded','false')}
$('bJump').onclick=()=>{jump.hidden=!jump.hidden;$('bJump').setAttribute('aria-expanded',String(!jump.hidden))};

// ---------- ما يخص وضع التعديل فقط: زر "لنا" ووضع الشمس. لا يُحمّل ملفاهما إلا عند الضغط ----------
let sunM=null,oursM=null;
async function sun(v){const b=$('bSun');if(!V.edit||b.disabled)return;if(V.gl!=='ready'){start3d();toast(V.gl==='off'?'وضع الشمس يحتاج العرض ثلاثي الأبعاد، وهو لا يعمل الآن.':'انتظر اكتمال النموذج، ثم اضغط الشمس.');return}b.disabled=true;try{const m=await import('./sun.js');if(!V.edit)return;await m.toggle(v);window.__app.sun=sunM=m}catch(e){console.error(e);toast('تعذّر تشغيل وضع الشمس. تأكد من الاتصال ثم أعد المحاولة.',true)}b.disabled=false}
async function ours(){try{oursM||=await import('./ours-ui.js');if(!V.edit)return;hideMenu();oursM.open({sun:()=>{hideSheet();sun(true)}})}catch(e){console.error(e);toast('تعذّر فتح القسم. تأكد من الاتصال ثم أعد المحاولة.',true)}}
V.onEdit=v=>{if(!v){oursM?.close();sunM?.forget();$('bSun')?.remove();$('bOurs')?.remove();return}if($('bOurs'))return;
  $('bMenu').before(el('button',{id:'bOurs',className:'btn sm',type:'button','aria-expanded':'false',textContent:'لنا',onclick:ours}));
  const b=el('button',{id:'bSun',type:'button','aria-pressed':'false',onclick:()=>sun()});b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg>الشمس';$('compass').before(b)};
$('top').addEventListener('click',e=>{if(!e.target.closest('#bOurs'))oursM?.close()},true);

// ---------- القائمة الإضافية ----------
const menu=$('menu');function hideMenu(){menu.hidden=true;$('bMenu').setAttribute('aria-expanded','false')}
$('bMenu').onclick=e=>{e.stopPropagation();if(!menu.hidden)return hideMenu();const it=(t,f)=>el('button',{type:'button',role:'menuitem',textContent:t,onclick:()=>{hideMenu();f()}});
  menu.replaceChildren(it('تقرير للطباعة (A4)',report),...(V.edit?[it('إعدادات الحفظ على GitHub',E.settings),it('تصدير نسخة JSON',E.doExport),it('استيراد نسخة JSON',E.doImport),...(unsaved()?[it('تجاهل التعديلات غير المحفوظة',E.doDiscard)]:[]),it('الخروج من وضع التعديل',E.off)]:isOwner()?[it('وضع التعديل',()=>edit().then(m=>m?.login()))]:[]));menu.hidden=false;$('bMenu').setAttribute('aria-expanded','true');menu.firstElementChild.focus()};
addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&e.target!==$('bMenu'))hideMenu();if(!jump.hidden&&!jump.contains(e.target)&&e.target!==$('bJump'))hideJump()});
menu.addEventListener('keydown',e=>{const l=[...menu.children],n=l.indexOf(document.activeElement);if(e.key==='Escape'){e.stopPropagation();hideMenu();$('bMenu').focus()}if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();l[(n+(e.key==='ArrowDown'?1:-1)+l.length)%l.length].focus()}});
// مدخل صاحب الشقة: ضغطة مطوّلة على الاسم أعلى الصفحة، أو فتح الرابط مع ?edit=1
let lp;const br=$('brand');br.addEventListener('pointerdown',()=>{lp=setTimeout(()=>{markOwner();edit().then(m=>m?.login())},1200)});for(const t of['pointerup','pointercancel','pointerleave'])br.addEventListener(t,()=>clearTimeout(lp));br.addEventListener('contextmenu',e=>e.preventDefault());

// ---------- التشغيل ----------
S.onchange=()=>E?.bar();
const byHash=()=>{const m=/^#issue-(\d+)$/i.exec(location.hash);return m&&S.issues.find(i=>num(i)===+m[1])};
window.__app={V,S,P,O,setMode,openIssue,flyTo,step,pos,redraw,info,hit,refresh,marks,start3d};
try{const notes=load();notes.catch(()=>{});await init();setMode('plan');home();await notes}
catch(e){console.error(e);$('load').replaceChildren(el('p',{textContent:'تعذّر تحميل الملاحظات. تأكد من الاتصال ثم أعد المحاولة.'}),el('button',{type:'button',className:'btn pri',textContent:'إعادة المحاولة',onclick:()=>location.reload()}));throw e}
stats();chips(k=>{hideJump();hideSheet();room(k)});home(); // بعد أن أخذت أزرار الغرف مكانها
if(wide.matches){const h=location.hash;openList();if(h)history.replaceState(null,'',location.pathname+location.search+h)}
const first=byHash();if(first){openIssue(first);fitInset();openIssue(first,true)}else if(/^#issue-/.test(location.hash))toast('هذه الملاحظة غير موجودة. ربما حُذفت.',true);
$('load').remove();redraw();document.body.dataset.ready='1';
fetch('data/photos.json').then(r=>r.json()).then(p=>{U.photos=p}).catch(()=>{});
// النموذج بعد أن تظهر الصفحة وتهدأ. الجهاز الضعيف أو توفير البيانات: عند الطلب فقط
const idle=f=>'requestIdleCallback'in window?requestIdleCallback(f,{timeout:2500}):setTimeout(f,600);
const later=()=>setTimeout(()=>idle(()=>start3d()),300);if(!weak())document.readyState==='complete'?later():addEventListener('load',later,{once:true});
if(isOwner()&&(sessionStorage.getItem('marsia-edit')==='1'||params.get('edit')==='1')){const m=await edit();await m?.resume();if(params.get('edit')==='1'&&!V.edit&&!document.querySelector('dialog[open]'))m?.login()}
if(unsaved()&&!V.edit)toast(`عندك ${unsaved()} تعديل لم يُحفظ على GitHub.`);
addEventListener('hashchange',()=>{const i=byHash();if(i&&i!==V.sel){if(!$('report').hidden){$('report').hidden=true;document.body.classList.remove('rep')}openIssue(i,true)}else if(!i&&V.sel&&V.sel!==V.temp)closePanel()});
addEventListener('beforeunload',e=>{if(V.temp&&(V.temp.title||V.temp.photos.length))e.preventDefault()});

// ---------- ذاكرة الجهاز: الفتح الثاني فوري. النسخة الجديدة تُفعّل عند الفتح التالي حتى لا تتبدل الملفات أثناء الاستخدام ----------
if('serviceWorker'in navigator&&(location.protocol==='https:'||params.get('sw')==='1')){const sw=navigator.serviceWorker;let touched=false;for(const t of['pointerdown','keydown'])addEventListener(t,()=>touched=true,{once:true,capture:true});
  const had=!!sw.controller;sw.addEventListener('controllerchange',()=>{if(had&&!touched&&!V.edit)location.reload()});
  sw.register('sw.js',{updateViaCache:'none'}).then(async r=>{const go=x=>{if(x&&!touched&&!V.edit)x.postMessage('skip')};go(r.waiting);r.addEventListener('updatefound',()=>{const x=r.installing;x?.addEventListener('statechange',()=>{if(x.state==='installed'&&sw.controller)go(x)})});
    // ما حُمّل قبل تفعيل الذاكرة (النموذج والصور) يُحفظ الآن
    const a=(await sw.ready).active,keep=()=>a.postMessage({keep:performance.getEntriesByType('resource').map(e=>e.name).filter(u=>/\/(photos|thumbs)\/|\/model-[md]-\w+\.glb$/.test(u))});const t=setInterval(()=>{if(V.gl==='ready'||V.gl==='off'){clearInterval(t);keep()}},1000)}).catch(()=>{})}
