// أصحاب الملاحظات. الأسماء الحقيقية تظهر للجميع.
export const SRC=['متعب','أصالة','متعب + أصالة'];
/** مسودة أو نسخة قديمة كُتب فيها "فاحص 1" و"فاحص 2" ترجع إلى الأسماء */
export const text=s=>String(s??'').replace(/فاحص 1 \+ 2(?!\d)/g,SRC[2]).replace(/فاحص 1(?!\d)/g,SRC[0]).replace(/فاحص 2(?!\d)/g,SRC[1]);
/** المصدر قيمة من ثلاث فقط، وغيرها يُترك فارغًا */
export function source(s){s=text(s);const a=/متعب/.test(s),b=/[أا]صال[ةه]/.test(s);return a&&b?SRC[2]:a?SRC[0]:b?SRC[1]:''}
const pic=f=>String(f).replace(/^a_(?=IMG_|[0-9A-F]{8}-)/,'f2_').replace(/^m_(?=IMG_)/,'f1_'); // أسماء ملفات من مسودة أو نسخة قديمة
export function clean(i){for(const[k,v]of Object.entries(i))if(typeof v==='string'&&k!=='source')i[k]=k==='photo_best'?pic(v):text(v);i.source=source(i.source);for(const k of['photos','after_photos'])if(Array.isArray(i[k]))i[k]=i[k].map(pic);return i}
