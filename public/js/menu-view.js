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

export function menuHero({ theme, shop, logo, chips, cover, items, photoOf }) {
  let art = '';
  if (cover) art = `<img class="qm-art ${theme.coverCut ? 'is-cut' : 'is-photo'}" src="${blobUrl('menu-cover', `${cover.length}:${cover.slice(-48)}`, cover)}" alt="">`;
  else {
    const i = lead([...items].sort((a, b) => Number(/آيس|ايس|بارد|مثلج|iced/i.test(b.name)) - Number(/آيس|ايس|بارد|مثلج|iced/i.test(a.name))), photoOf);
    if (i) art = photoOf(i) ? `<img class="qm-art is-round" src="${photoOf(i)}" alt="">` : `<img class="qm-art is-cut" src="${artCut(i)}" alt="">`;
  }
  return `<header class="qm-hero ${art ? '' : 'no-art'} ${cover && !theme.coverCut ? 'has-photo' : ''}">
    <div class="qm-top"><span class="qm-shop">${logo}<b>${esc(shop)}</b></span>${chips}</div>
    <h1>${esc(theme.title || 'شتحب تشرب اليوم؟')}</h1><p>${esc(theme.sub || 'اختار من المنيو والدفع عند الكاشير')}</p>${art}</header>`;
}

export const menuTabs = (cats, active) => `<nav class="qg-cats" aria-label="أقسام المنيو">${cats.map((c) => `<button class="${c.id === active ? 'on' : ''}" ${c.id === active ? 'aria-current="true"' : ''} data-action="qg-cat" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</nav>`;

function row(i, cat, layout, photoOf, countOf) {
  const out = i.variants.every((v) => v.soldOut);
  const prices = [...new Set(i.variants.filter((v) => !v.soldOut).map((v) => v.price))].sort((a, b) => a - b);
  const n = countOf(i);
  const sizes = i.variants.length > 1 ? i.variants.map((v) => v.name).filter(Boolean).join(' · ') : '';
  const sub = i.description || sizes;
  return `<button class="qg-card qm-item ${out ? 'out' : ''}" data-action="qg-open" data-id="${i.id}" ${out ? 'disabled' : ''} aria-label="${esc(i.name)}">
    ${media(i, photoOf(i), cat.name, 'qm-pic')}
    <span class="qm-text"><b>${esc(i.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>
    ${layout === 'list' ? '<i class="qm-dots" aria-hidden="true"></i>' : ''}
    <span class="qm-price">${out ? 'نفد' : `${prices.length > 1 ? '<small>من</small> ' : ''}${money(prices[0], { symbol: layout !== 'list' })}`}</span>
    ${out ? '' : `<span class="qm-add ${n ? 'has' : ''}">${n || icon('plus', 'sm')}</span>`}</button>`;
}

/** sections = [{ c, items }] */
export function menuSections({ theme, sections, photoOf, countOf = () => 0 }) {
  return sections.map(({ c, items }) => {
    const top = theme.layout === 'photos' ? null : lead(items, photoOf);
    const art = top ? (photoOf(top) ? `<img class="qm-band-art is-round" src="${photoOf(top)}" alt="">` : `<img class="qm-band-art" src="${artCut(top)}" alt="">`) : '';
    return `<section class="qg-sec" id="qg-sec-${c.id}" data-cat="${c.id}"><h2 class="qm-band ${art ? 'has-art' : ''}"><span>${esc(c.name)}</span>${art}</h2>
      <div class="qm-items l-${theme.layout}">${items.map((i) => row(i, c, theme.layout, photoOf, countOf)).join('')}</div></section>`;
  }).join('');
}
