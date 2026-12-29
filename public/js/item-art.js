// صور الأصناف الافتراضية (2026-12، اختيار المالك): رسوم جاهزة على خلفية بترولية حسب اسم الصنف.
// الترتيب: صورة مرفوعة ← إيموجي اختاره المالك ← صورة افتراضية بالاسم ← إيموجي مُخمَّن.
// النسخة التجريبية تضعها في globalThis.MORECASH_ITEM_ART كـ data: (ملف واحد بلا مجلد img).

import { blobUrl } from './blob-url.js';

export const ART_KEYS = ['cappuccino', 'latte', 'americano', 'espresso', 'flatwhite', 'mocha', 'turkish', 'icedlatte',
  'icedamericano', 'coldbrew', 'frappe', 'tea', 'matcha', 'hotchoc', 'croissant', 'cheesecake', 'choccake', 'cookie', 'water'];

const ICED = '(?:آيس|ايس|أيس|مثلج|بارد|iced?\\b)';
// الأخص أولاً: «آيس لاتيه» قبل «لاتيه»، و«كيكة شوكولاتة» قبل «شوكولاتة»
const RULES = [
  [/ماتشا|matcha/i, 'matcha'],
  [/فراب|frapp/i, 'frappe'],
  [/كولد ?برو|cold ?brew/i, 'coldbrew'],
  [new RegExp(`${ICED}.*(?:لاتيه|لاتي|latte|موكا|mocha|كابت|كراميل|سبانش|spanish|حليب)`, 'i'), 'icedlatte'],
  [new RegExp(`${ICED}.*(?:أمريكانو|امريكانو|americano|قهوة|coffee)`, 'i'), 'icedamericano'],
  [/تشيز|cheese/i, 'cheesecake'],
  [/كيك|كيكة|براوني|cake|brownie/i, 'choccake'],
  [/كرواس|croiss/i, 'croissant'],
  [/كوكي|cookie/i, 'cookie'],
  [/هوت ?شوك|شوكولا(?:ت|تة)? ?(?:حار|ساخن)|كاكاو|hot ?choc|cocoa/i, 'hotchoc'],
  [/تركي|turkish/i, 'turkish'],
  [/شاي|استكان|كرك|\btea\b/i, 'tea'],
  [/موكا|mocha/i, 'mocha'],
  [/فلات|flat ?white|كورتادو|cortado/i, 'flatwhite'],
  [/كابت|كابوت|cappuc/i, 'cappuccino'],
  [/لاتيه|لاتي\b|latte|سبانش|spanish/i, 'latte'],
  [/أمريكانو|امريكانو|americano|قهوة فلتر|filter/i, 'americano'],
  [/إسبريسو|اسبريسو|اسپريسو|espresso|دوبيو|ريستريتو|ماكياتو|macchiato/i, 'espresso'],
  [/^\s*(?:ماء|مي|مياه|مياه معدنية)\s*$|water/i, 'water'],
];

export function artKey(name = '') {
  for (const [re, k] of RULES) if (re.test(name)) return k;
  return null;
}

export function artUrl(key) {
  if (!key) return null;
  const embedded = globalThis.MORECASH_ITEM_ART;
  if (embedded) return embedded[key] ? blobUrl(`art:${key}`, 1, embedded[key]) : null;
  return `img/items/${key}.webp`;
}

/** نفس الصورة بلا خلفية: تركب على أي لون بمنيو الزبون (public/img/cut) */
export function artCut(item) {
  const key = item?.emoji ? null : artKey(item?.name);
  if (!key) return null;
  const embedded = globalThis.MORECASH_ITEM_CUT;
  return embedded ? (embedded[key] ? blobUrl(`cut:${key}`, 1, embedded[key]) : null) : `img/cut/${key}.webp?v=2`; // غيّر الرقم مع أي قص جديد: الصور تنحفظ بالمتصفح يوم كامل
}

/** الصورة الافتراضية للصنف إن لم تكن له صورة ولا إيموجي مختار */
export const itemArt = (item) => (item?.emoji ? null : artUrl(artKey(item?.name)));
