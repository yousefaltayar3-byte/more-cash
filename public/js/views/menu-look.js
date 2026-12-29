// «شكل المنيو» بالإدارة (طلب المالك 2026-12-29): صاحب المقهى يختار الثيم والألوان والخط والترتيب وصورة الواجهة،
// ويشوف منيو الزبون الحقيقي بأصنافه وهو يغيّر. الرسم نفسه مال صفحة الزبون (menu-view.js). الخادم: server/app/guest.js.
import { esc } from '../../../shared/format.js';
import { COLOR_KEYS, FONTS, LAYOUTS, PRESETS, contrast, isHex, luminance, mix, themeOf, themeStyle } from '../../../shared/menu-theme.js';
import { get, put } from '../api.js';
import { shopLogo } from '../brand.js';
import { icon } from '../icons.js';
import { imageSrc, resizeCover, syncImages } from '../images.js';
import { menuHero, menuSections, menuTabs } from '../menu-view.js';
import { busy, fail, on, render, state, toast } from '../ui.js';

const A = () => state.view.admin ?? (state.view.admin = {});

export async function loadLook() {
  if (A().look?.dirty) return; // تغييرات ما انحفظت تبقى عند الرجوع للقسم
  const [t, b] = await Promise.all([get('/api/admin/menu-theme'), state.catalog ? null : get('/api/pos/bootstrap')]);
  if (b) state.catalog = b.catalog;
  A().look = { ...t, dirty: false };
  syncImages(state.catalog?.items ?? []);
}

function preview(L) {
  const theme = themeOf(L);
  const items = (state.catalog?.items ?? []).map((i) => ({ ...i, variants: i.variants.map((v) => ({ ...v, soldOut: false })) }));
  const sections = (state.catalog?.categories ?? []).map((c) => ({ c, items: items.filter((i) => i.categoryId === c.id).slice(0, 6) })).filter((x) => x.items.length).slice(0, 4);
  const photoOf = (i) => (i.imageV ? imageSrc(i) : null);
  return `<div class="ml-phone" aria-label="معاينة منيو الزبون"><div class="ml-screen" data-keep-scroll="ml"><div inert class="qg qm" style="${themeStyle(theme)}">
    ${menuHero({ theme, shop: state.settings?.name ?? state.shop?.name ?? '', logo: shopLogo(state.settings?.logo?.src, 'qm-logo', ''), chips: `<span class="qg-where">${icon('table', 'sm')} طاولة 1</span>`, cover: L.cover, items, photoOf })}
    <div class="qg-sticky">${menuTabs(sections.map((x) => x.c), sections[0]?.c.id)}</div>
    <main class="qg-menu">${sections.length ? menuSections({ theme, sections, photoOf }) : '<p class="qg-empty">ضيف أصناف حتى تشوف منيوك هنا</p>'}</main></div></div></div>`;
}

export function lookPage() {
  const L = A().look;
  if (!L) return '<p class="muted">جارٍ التحميل…</p>';
  const weak = contrast(L.colors.ink, L.colors.paper) < 4.5;
  const pick = (k, cur, map, act) => `<div class="seg ml-seg" role="group" aria-label="${k}">${Object.entries(map).map(([id, t]) => `<button type="button" class="${cur === id ? 'on' : ''}" aria-pressed="${cur === id}" data-action="${act}" data-k="${id}">${Array.isArray(t) ? `<span style="font-family:${t[1].replace(/"/g, "'")}">${t[0]}</span>` : t}</button>`).join('')}</div>`;
  return `<div class="page-head"><h1>شكل المنيو</h1><span class="spacer"></span>
      ${L.dirty ? '<button class="btn" data-action="ml-undo">تراجع</button>' : ''}<button class="btn primary" data-action="ml-save" ${L.dirty && !state.busy ? '' : 'disabled'}>${icon('check', 'sm')} ${L.dirty ? 'احفظ وطلّعه للزبائن' : 'محفوظ'}</button></div>
    <div class="ml-grid"><div class="stack ml-side">
      <section class="card pad stack"><h2>الثيم</h2>
        <div class="ml-presets">${PRESETS.map((p) => `<button type="button" class="${L.preset === p.id ? 'on' : ''}" aria-pressed="${L.preset === p.id}" data-action="ml-preset" data-k="${p.id}"><span class="ml-sw" style="background:${p.colors.paper}"><i style="background:${p.colors.cover}"></i><u style="background:${p.colors.accent}"></u></span>${p.name}</button>`).join('')}</div></section>
      <section class="card pad stack"><h2>ألوان مشروعك</h2>
        ${state.settings?.logo?.src ? `<button type="button" class="btn" data-action="ml-from-logo">${icon('camera', 'sm')} خذ الألوان من شعاري</button>` : '<p class="muted small" style="margin:0">ارفع شعارك من <a href="#/admin/settings">الإعدادات</a> وناخذ ألوانه بضغطة.</p>'}
        <div class="ml-colors">${Object.entries(COLOR_KEYS).map(([k, t]) => `<div class="ml-color"><input type="color" id="ml-c-${k}" value="${L.colors[k]}" data-input="ml-color" data-change="ml-color-done" data-k="${k}" aria-label="${t}"><label for="ml-h-${k}">${t}</label><input type="text" id="ml-h-${k}" dir="ltr" maxlength="7" value="${L.colors[k]}" data-change="ml-hex" data-k="${k}"></div>`).join('')}</div>
        ${weak ? `<p class="small" style="margin:0;color:var(--warn)">${icon('alert', 'sm')} لون الكلام قريب من الخلفية، فغمّقناه بالمنيو حتى ينقرا.</p>` : ''}</section>
      <section class="card pad stack"><h2>ترتيب الأصناف</h2>${pick('ترتيب الأصناف', L.layout, LAYOUTS, 'ml-layout')}
        <h2>الخط</h2>${pick('الخط', L.font, FONTS, 'ml-font')}</section>
      <section class="card pad stack"><h2>الواجهة</h2>
        <label class="field"><span>العنوان</span><input id="ml-title" maxlength="40" value="${esc(L.title)}" placeholder="شتحب تشرب اليوم؟" data-input="ml-text" data-k="title"></label>
        <label class="field"><span>السطر الثاني</span><input id="ml-sub" maxlength="70" value="${esc(L.sub)}" placeholder="اختار من المنيو والدفع عند الكاشير" data-input="ml-text" data-k="sub"></label>
        <div class="row wrap"><label class="btn"><input type="file" accept="image/png,image/jpeg,image/webp" hidden data-change="ml-cover" id="ml-cover">${icon('camera', 'sm')} ${L.cover ? 'غيّر الصورة' : 'ارفع صورة الواجهة'}</label>
          ${L.cover ? `<button type="button" class="btn ghost danger" data-action="ml-cover-del">${icon('trash', 'sm')} حذف</button>` : ''}</div>
        <p class="muted small" style="margin:0">بلا صورة تطلع صورة من منيوك. صورة PNG بلا خلفية تطلع كأنها طالعة من اللوحة.</p></section>
    </div><div class="ml-view">${preview(L)}</div></div>`;
}

const touch = (patch) => { Object.assign(A().look, patch, { dirty: true }); render(); };

/** ألوان الشعار: أكثر لون بارز = الواجهة، ثاني لون مختلف = الأزرار، والخلفية والكلام مشتقات منها */
async function logoColors(src) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data;
  const bins = new Map();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 160) continue;
    const key = [d[i], d[i + 1], d[i + 2]].map((v) => v >> 5).join();
    const b = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; bins.set(key, b);
  }
  const list = [...bins.values()].map((b) => {
    const rgb = [b.r / b.n, b.g / b.n, b.b / b.n].map(Math.round);
    const hex = `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    return { hex, rgb, n: b.n, sat: Math.max(...rgb) - Math.min(...rgb), lum: luminance(hex) };
  });
  // الأبيض وقريبه خلفية الشعار، مو لون الهوية
  const real = list.filter((x) => x.lum < 0.82 && x.n >= 12).sort((a, b) => b.n * (1 + b.sat / 60) - a.n * (1 + a.sat / 60));
  if (!real.length) return null;
  const far = (a, b) => Math.hypot(...a.rgb.map((v, i) => v - b.rgb[i])) > 90;
  const main = real[0];
  const second = real.find((x) => far(x, main)) ?? null;
  return { cover: main.hex, paper: mix('#ffffff', main.hex, 0.06), ink: mix(main.hex, '#0c0c0c', 0.72), accent: second?.hex ?? mix(main.hex, '#0c0c0c', 0.45) };
}

on({
  'ml-preset': (el) => { const p = PRESETS.find((x) => x.id === el.dataset.k); touch({ preset: p.id, layout: p.layout, font: p.font, colors: { ...p.colors } }); },
  'ml-layout': (el) => touch({ layout: el.dataset.k }),
  'ml-font': (el) => touch({ font: el.dataset.k }),
  // أثناء السحب بمنتقي الألوان نبدّل المعاينة بس (إعادة الرسم تسكّر المنتقي)
  'ml-color': (el) => {
    const L = A().look;
    L.colors = { ...L.colors, [el.dataset.k]: el.value }; L.dirty = true;
    document.querySelector('.ml-screen .qm')?.setAttribute('style', themeStyle(L));
    const h = document.getElementById(`ml-h-${el.dataset.k}`); if (h) h.value = el.value;
  },
  'ml-color-done': () => render(),
  'ml-hex': (el) => {
    let v = String(el.value).trim(); if (v && v[0] !== '#') v = `#${v}`;
    if (!isHex(v)) { toast('اكتب اللون مثل #0b4a4a', 'bad'); render(); return; }
    touch({ colors: { ...A().look.colors, [el.dataset.k]: v.toLowerCase() } });
  },
  'ml-text': (el) => touch({ [el.dataset.k]: el.value }),
  'ml-from-logo': async () => {
    try {
      const c = await logoColors(state.settings.logo.src);
      if (!c) { toast('الشعار أبيض بس، ما بيه لون ناخذه', 'bad'); return; }
      touch({ colors: c }); toast('هاي ألوان شعارك', 'ok');
    } catch { toast('ما كدرنا نقرا الشعار', 'bad'); }
  },
  'ml-cover': async (el) => {
    const f = el.files?.[0];
    if (!f) return;
    try { const r = await resizeCover(f); touch({ cover: r.src, coverCut: r.cut, newCover: true }); } catch { toast('ما كدرنا نفتح الصورة. جرّب غيرها', 'bad'); }
  },
  'ml-cover-del': () => touch({ cover: null, coverCut: false, newCover: true }),
  'ml-undo': () => { A().look = null; render(); loadLook().then(render).catch(fail); },
  'ml-save': () => busy(async () => {
    const L = A().look;
    const { preset, layout, font, colors, title, sub, cover, coverCut, newCover } = L;
    const saved = await put('/api/admin/menu-theme', { preset, layout, font, colors, title: title.trim(), sub: sub.trim(), ...(newCover ? { cover, coverCut } : {}) });
    A().look = { ...saved, dirty: false };
    toast('انحفظ شكل المنيو. أي زبون يفتحه هسه يشوفه', 'ok');
  }),
});
