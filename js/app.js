// التشغيل وربط الأجزاء
import {$,el,num,toast} from './util.js';
import {S,load,unsaved} from './store.js';
import {V,init,setMode,room,home,flyTo,step,pos,redraw,P,O,info,hit} from './scene.js';
import {U,filtered,stats,chips,openList,openIssue,closePanel,report,fitInset,refresh} from './ui.js';
import * as E from './edit.js';

const params=new URLSearchParams(location.search);if(params.get('edit')==='1')E.markOwner();
const prog=(a,b)=>{beat=Date.now();const v=b?Math.min(99,Math.round(100*a/b)):null;if(v==null){$('pr').removeAttribute('value');$('prN').textContent=(a/1048576).toFixed(1)+' MB'}else{$('pr').value=v;$('prN').textContent=v+'%'}};
// إن توقف التحميل 20 ثانية بلا تقدم نعرض زر إعادة المحاولة بدل شاشة معلّقة
let beat=Date.now();const wd=setInterval(()=>{if(!$('load'))return clearInterval(wd);if(Date.now()-beat>20000&&!$('slow'))$('load').firstElementChild.append(el('p',{id:'slow',textContent:'التحميل بطيء أو توقف.'}),el('button',{type:'button',className:'btn',textContent:'إعادة المحاولة',onclick:()=>location.reload()}))},2000);
try{const[,ph]=await Promise.all([load(),fetch('data/photos.json').then(r=>r.json()).catch(()=>[]),init(prog)]);U.photos=ph}
catch(e){console.error(e);$('load').replaceChildren(el('div',{},el('p',{textContent:/WebGL/i.test(e.message)?'هذا المتصفح لا يدعم العرض ثلاثي الأبعاد. جرّب Safari أو Chrome محدّثًا.':'تعذّر تحميل الشقة. تأكد من الاتصال ثم أعد المحاولة.'}),el('button',{type:'button',className:'btn pri',textContent:'إعادة المحاولة',onclick:()=>location.reload()})));throw e}

// ---------- الأوضاع ----------
V.list=()=>{const l=filtered();if(V.sel&&V.sel!==V.temp&&!l.includes(V.sel))l.push(V.sel);if(V.temp)l.push(V.temp);return l};
V.onPick=async i=>{if(i===V.temp)return;if(V.temp&&!await E.cancelNew())return;openIssue(i)};V.onTap=E.tapView;
let ht;const hint=t=>{$('hint').textContent=t;$('hint').classList.add('on');clearTimeout(ht);ht=setTimeout(()=>$('hint').classList.remove('on'),4500)},fine=matchMedia('(pointer:fine)');
V.onMode=m=>{for(const b of $('modes').children)b.setAttribute('aria-pressed',String(b.dataset.m===m));if(m!==V.last){V.last=m;hint({plan:'قرّب بإصبعين، واضغط على العلامة',orbit:fine.matches?'اسحب للدوران، والعجلة للتقريب، والزر الأيمن للتحريك':'إصبع للدوران، وإصبعان للتقريب والتحريك',walk:fine.matches?'W A S D للمشي، واسحب بالماوس للنظر':'الدائرة للمشي، واسحب الشاشة للنظر'}[m])}};
for(const b of $('modes').children)b.onclick=()=>{if(matchMedia('(max-width:899px)').matches&&!V.temp&&document.body.classList.contains('sheet'))closePanel();setMode(b.dataset.m)};
$('bHome').onclick=home;$('bList').onclick=async()=>{if(V.temp&&!await E.cancelNew())return;document.body.classList.contains('sheet')&&!V.sel?closePanel():openList()};
chips(k=>{if(matchMedia('(max-width:899px)').matches&&!V.temp&&document.body.classList.contains('sheet'))closePanel();room(k)});

// ---------- وضع الشمس: يُحمّل عند الطلب ----------
$('bSun').onclick=async()=>{const b=$('bSun');if(b.disabled)return;b.disabled=true;try{const m=await import('./sun.js');b.disabled=false;await m.toggle();window.__app.sun=m}catch(e){console.error(e);toast('تعذّر تشغيل وضع الشمس. تأكد من الاتصال ثم أعد المحاولة.',true)}b.disabled=false};

// ---------- القائمة الإضافية ----------
const menu=$('menu');function hideMenu(){menu.hidden=true;$('bMenu').setAttribute('aria-expanded','false')}
$('bMenu').onclick=e=>{e.stopPropagation();if(!menu.hidden)return hideMenu();const it=(t,f)=>el('button',{type:'button',role:'menuitem',textContent:t,onclick:()=>{hideMenu();f()}});
  menu.replaceChildren(it('تقرير للطباعة (A4)',report),...(V.edit?[it('إعدادات الحفظ على GitHub',E.settings),it('تصدير نسخة JSON',E.doExport),it('استيراد نسخة JSON',E.doImport),...(unsaved()?[it('تجاهل التعديلات غير المحفوظة',E.doDiscard)]:[]),it('الخروج من وضع التعديل',E.off)]:E.isOwner()?[it('وضع التعديل',E.login)]:[]));menu.hidden=false;$('bMenu').setAttribute('aria-expanded','true');menu.firstElementChild.focus()};
addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&e.target!==$('bMenu'))hideMenu()});menu.addEventListener('keydown',e=>{const l=[...menu.children],n=l.indexOf(document.activeElement);if(e.key==='Escape'){e.stopPropagation();hideMenu();$('bMenu').focus()}if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();l[(n+(e.key==='ArrowDown'?1:-1)+l.length)%l.length].focus()}});
// مدخل صاحب الشقة: ضغطة مطوّلة على الاسم أعلى الصفحة، أو فتح الرابط مع ?edit=1
let lp;const br=$('brand');br.addEventListener('pointerdown',()=>{lp=setTimeout(()=>{E.markOwner();E.login()},1200)});for(const t of['pointerup','pointercancel','pointerleave'])br.addEventListener(t,()=>clearTimeout(lp));br.addEventListener('contextmenu',e=>e.preventDefault());

// ---------- التشغيل ----------
S.onchange=()=>{E.bar()};
const byHash=()=>{const m=/^#issue-(\d+)$/i.exec(location.hash);return m&&S.issues.find(i=>num(i)===+m[1])};
stats();setMode('plan');home();if(matchMedia('(min-width:900px)').matches)openListKeep();
function openListKeep(){const h=location.hash;openList();if(h)history.replaceState(null,'',location.pathname+location.search+h)}
const first=byHash();if(first){openIssue(first);fitInset();flyTo(first,true)}else if(/^#issue-/.test(location.hash))toast('هذه الملاحظة غير موجودة. ربما حُذفت.',true);
E.resume();if(params.get('edit')==='1'&&!V.edit)E.login();
if(unsaved()&&!V.edit)toast(`عندك ${unsaved()} تعديل لم يُحفظ على GitHub.`);
addEventListener('hashchange',()=>{const i=byHash();if(i&&i!==V.sel){if(!$('report').hidden){$('report').hidden=true;document.body.classList.remove('rep')}openIssue(i);flyTo(i)}else if(!i&&V.sel&&V.sel!==V.temp)closePanel()});
addEventListener('beforeunload',e=>{if(V.temp&&(V.temp.title||V.temp.photos.length))e.preventDefault()});
$('load').remove();
if('serviceWorker'in navigator&&(location.protocol==='https:'||params.get('sw')==='1'))navigator.serviceWorker.register('sw.js').catch(()=>{});
window.__app={V,S,P,O,setMode,openIssue,flyTo,step,pos,redraw,info,hit,refresh};
