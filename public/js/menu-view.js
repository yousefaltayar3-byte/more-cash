// رسم منيو الزبون بثيم المقهى (2026-12-29): الواجهة، شريط الأقسام، والأصناف. مصدر واحد لصفحة الزبون (qr-guest.js)
// ولمعاينة «شكل المنيو» بالإدارة (menu-look.js)، فاللي يشوفه صاحب المقهى هو اللي يشوفه زبونه.
import { esc, money } from '../../shared/format.js';
import { itemEmoji } from './emoji.js';
import { icon } from './icons.js';
import { artCut } from './item-art.js';
import { blobUrl } from './blob-url.js';

/** صورة الصنف: مرفوعة = صورة كاملة، جاهزة = كوب بلا خلفية يركب على لون الثيم، وإلا إيموجي */
function media(item, photo, cat, cls) {
  if (photo) return `<img class="${cls} is-photo" src="${photo}" alt="" loading="lazy">`;
  const cut = artCut(item);
  return cut ? `<span class="${cls} is-cut"><img src="${cut}" alt="" loading="lazy"></span>` : `<span class="${cls} is-emoji" aria-hidden="true">${esc(itemEmoji(item, cat))}</span>`;
}

/** أول صنف صورته تصلح للواجهة: الكوب المقصوص أولاً لأنه يطلع من اللوحة */
function lead(items, photoOf) {
  return items.find((i) => !photoOf(i) && artCut(i)) ?? items.find((i) => photoOf(i)) ?? null;
}

/** مشاهد التصوير (public/img/scenes/<النوع>.webp، خلفية شفافة، الإيد داخلة من اليمين). النوع بلا مشهد ياخذ كوب مقصوص من أصنافه */
export const SCENES = [];
const KINDS = [
  [/شاي|جاي|كرك|\btea\b/i, 'tea', 'teacup', 'Tea & more'],
  [/عصير|عصائر|موهيتو|سموذي|منعش|juice/i, 'juice', 'juice', 'Fresh'],
  [/بارد|آيس|ايس|مثلج|iced?\b|cold/i, 'cold', 'iced', 'Iced coffee'],
  [/حلو|حلى|كيك|معجن|مخبوز|dessert|bak/i, 'sweet', 'cake', 'Sweets & bakery'],
  [/حار|ساخن|قهوة|إسبريسو|اسبريسو|hot|coffee/i, 'hot', 'cup', 'Hot coffee'],
];
export function kindOf(name = '') {
  const k = KINDS.find(([re]) => re.test(name));
  return k ? { key: k[1], icon: k[2], en: k[3] } : { key: null, icon: 'cup', en: '' };
}
// الاسم الإنكليزي بس لما الاسم العربي هو نفسه بالضبط: «لاتيه» لا «لاتيه بستاشيو»، حتى ما نكتب اسم غلط
const EN = [
  [/^كابت?شينو$|^كابوتشينو$/, 'Cappuccino'], [/^لاتيه$|^لاتي$/, 'Latte'], [/^[أا]مريكانو$/, 'Americano'], [/^[إا]سبريسو$/, 'Espresso'], [/^فلات وايت$/, 'Flat White'], [/^كورتادو$/, 'Cortado'], [/^موكا$/, 'Mocha'],
  [/^قهوة تركية$|^تركي$/, 'Turkish Coffee'], [/^سبانش لاتيه$/, 'Spanish Latte'], [/^ماكياتو$/, 'Macchiato'], [/^كراميل ماكياتو$/, 'Caramel Macchiato'], [/^V60$/i, ''],
  [/^[آاأ]يس لاتيه$/, 'Iced Latte'], [/^[آاأ]يس [أا]مريكانو$/, 'Iced Americano'], [/^[آاأ]يس موكا$/, 'Iced Mocha'], [/^[آاأ]يس سبانش( لاتيه)?$/, 'Iced Spanish Latte'], [/^كولد برو$/, 'Cold Brew'], [/^فرابتشينو كراميل$/, 'Caramel Frappe'], [/^فرابتشينو$/, 'Frappe'],
  [/^شاي( عراقي)?$/, 'Iraqi Tea'], [/^كرك$|^شاي كرك$/, 'Karak'], [/^شاي [أا]خضر$/, 'Green Tea'], [/^ماتشا( لاتيه)?$/, 'Matcha Latte'], [/^هوت شوكليت$|^شوكولاتة ساخنة$/, 'Hot Chocolate'],
  [/^موهيتو$/, 'Mojito'], [/^سموذي$/, 'Smoothie'], [/^ميلك شيك$/, 'Milkshake'], [/^ليمون( و)?نعناع$/, 'Lemon Mint'], [/^عصير برتقال$/, 'Orange Juice'], [/^ماء$|^مي$/, 'Water'],
  [/^كرواسون( زبدة)?$/, 'Croissant'], [/^تشيز ?كيك$/, 'Cheesecake'], [/^سان سباستيان$/, 'San Sebastian'], [/^براوني(ز)?$/, 'Brownie'], [/^كوكيز$/, 'Cookies'], [/^تيراميسو$/, 'Tiramisu'], [/^مافن$/, 'Muffin'],
];
const english = (name) => EN.find(([re]) => re.test(name.trim()))?.[1] ?? '';
const scene = (key) => (SCENES.includes(key) ? `img/scenes/${key}.webp` : null);

export function menuHero({ theme, shop, logo, chips, cover, items, photoOf, intro = false }) {
  let art = '';
  let kind = 'no-art';
  if (cover) { kind = theme.coverCut ? 'has-cut' : 'has-photo'; art = `<img class="qm-art ${theme.coverCut ? 'is-cut' : 'is-photo'}" src="${blobUrl('menu-cover', `${cover.length}:${cover.slice(-48)}`, cover)}" alt="">`; }
  else if (scene('hero')) { kind = 'has-scene'; art = `<img class="qm-art is-scene" src="${scene('hero')}" alt="">`; }
  else {
    const i = lead([...items].sort((a, b) => Number(/آيس|ايس|بارد|مثلج|iced/i.test(b.name)) - Number(/آيس|ايس|بارد|مثلج|iced/i.test(a.name))), photoOf);
    if (i) { kind = 'has-cut'; art = photoOf(i) ? `<img class="qm-art is-round" src="${photoOf(i)}" alt="">` : `<img class="qm-art is-cut" src="${artCut(i)}" alt="">`; }
  }
  return `<header class="qm-hero ${kind} ${intro ? 'is-intro' : ''}">
    <div class="qm-top"><span class="qm-shop">${logo}<b>${esc(shop)}</b></span>${chips}</div>
    <h1>${esc(theme.title || 'شتحب تشرب اليوم؟')}</h1><p>${esc(theme.sub || 'اختار من المنيو والدفع عند الكاشير')}</p>${art}</header>`;
}

export const menuTabs = (cats, active) => `<nav class="qg-cats" aria-label="أقسام المنيو">${cats.map((c) => `<button class="${c.id === active ? 'on' : ''}" ${c.id === active ? 'aria-current="true"' : ''} data-action="qg-cat" data-id="${c.id}">${icon(kindOf(c.name).icon)}<span>${esc(c.name)}</span></button>`).join('')}</nav>`;

function row(i, cat, layout, photoOf, countOf) {
  const out = i.variants.every((v) => v.soldOut);
  const prices = [...new Set(i.variants.filter((v) => !v.soldOut).map((v) => v.price))].sort((a, b) => a - b);
  const n = countOf(i);
  const sizes = i.variants.length > 1 ? i.variants.map((v) => v.name).filter(Boolean).join(' · ') : '';
  const en = english(i.name);
  const sub = i.description || sizes;
  return `<button class="qg-card qm-item ${out ? 'out' : ''}" data-action="qg-open" data-id="${i.id}" ${out ? 'disabled' : ''} aria-label="${esc(i.name)}">
    ${media(i, photoOf(i), cat.name, 'qm-pic')}
    <span class="qm-text"><b>${esc(i.name)}</b>${en ? `<i lang="en" dir="ltr">${en}</i>` : ''}${sub ? `<small>${esc(sub)}</small>` : ''}</span>
    ${layout === 'list' ? '<i class="qm-dots" aria-hidden="true"></i>' : ''}
    <span class="qm-price">${out ? 'نفد' : `${prices.length > 1 ? '<small>من</small> ' : ''}${money(prices[0], { symbol: layout !== 'list' })}`}</span>
    ${out ? '' : `<span class="qm-add ${n ? 'has' : ''}">${n || icon('plus', 'sm')}</span>`}</button>`;
}

/** sections = [{ c, items }] — لون لوحة القسم يتبدل بالدور حتى ما يصير المنيو نفس اللون كله */
export function menuSections({ theme, sections, photoOf, countOf = () => 0 }) {
  return sections.map(({ c, items }, n) => {
    const k = kindOf(c.name);
    const shot = scene(k.key);
    const top = shot ? null : lead(items, photoOf);
    const art = shot ? `<img class="qm-band-art is-scene" src="${shot}" alt="" loading="lazy">`
      : top ? (photoOf(top) ? `<img class="qm-band-art is-round" src="${photoOf(top)}" alt="">` : `<img class="qm-band-art" src="${artCut(top)}" alt="">`) : '';
    const steam = art && !top?.imageV && k.key === 'hot' && !shot ? '<i class="qm-steam" aria-hidden="true"></i>' : '';
    return `<section class="qg-sec" id="qg-sec-${c.id}" data-cat="${c.id}"><h2 class="qm-band b${n % 3} ${art ? 'has-art' : ''} ${shot ? 'has-scene' : ''}"><span>${k.en && !/[a-z]/i.test(c.name) ? `<small lang="en" dir="ltr">${k.en}</small>` : ''}${esc(c.name)}</span>${art}${steam}</h2>
      <div class="qm-items l-${theme.layout}">${items.map((i) => row(i, c, theme.layout, photoOf, countOf)).join('')}</div></section>`;
  }).join('');
}

/** هدية الترحيب (بس إذا المقهى مفعّل النقاط ومحدد نقاط ترحيب) */
export const giftStrip = (points, action = '') => (points > 0 ? `<div class="qm-gift">${icon('ticket')}<div><b>أول طلب عليه هدية</b><span>تنضاف لك ${points.toLocaleString('en-US')} نقطة</span></div>${action}</div>` : '');

export const menuFoot = ({ shop, logo, brand }) => `<footer class="qm-foot">${logo}<b>${esc(shop)}</b>
  <div><button data-action="qc-open">${icon('talk', 'sm')} كلّم الكاشير</button><button data-action="qf-open">${icon('star', 'sm')} رأيك بالمكان</button></div>
  <p>${brand} يعمل بـ مور كاش</p></footer>`;
