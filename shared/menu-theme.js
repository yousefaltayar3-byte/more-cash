// شكل منيو الزبون (طلب المالك 2026-12-29): كل مقهى يختار الثيم والألوان والخط والترتيب حسب هويته.
// يعمل بالخادم (التحقق) وبالمتصفح (المنيو والمعاينة). الألوان تمر بفحص تباين: مهما اختار صاحب المقهى يبقى الكلام مقروء.

export const LAYOUTS = Object.freeze({ list: 'قائمة', cards: 'بطاقات', photos: 'صور كبيرة' });
export const FONTS = Object.freeze({
  readex: ['واضح', '"Readex Pro"'], alexandria: ['عريض', '"Alexandria"'], plex: ['هادئ', '"IBM Plex Sans Arabic"'],
  kufi: ['كوفي', '"Reem Kufi"'], ruqaa: ['رقعة', '"Aref Ruqaa"'],
});
export const COLOR_KEYS = Object.freeze({ cover: 'لون الواجهة', paper: 'الخلفية', ink: 'الكلام', accent: 'الأزرار' });

export const PRESETS = Object.freeze([
  ['petrol', 'بترولي', 'list', 'readex', '#0b4a4a', '#f1f6f4', '#12302d', '#b4c83d'],
  ['clay', 'طين', 'list', 'alexandria', '#a8492f', '#f8f3f0', '#33190f', '#33190f'],
  ['espresso', 'إسبريسو', 'photos', 'readex', '#2b1b14', '#f5f2f0', '#2b1b14', '#c98a3a'],
  ['garden', 'جوزي وأخضر', 'cards', 'readex', '#1f3b2d', '#f3f5f1', '#1d2a22', '#8f5f38'],
  ['navy', 'كحلي', 'list', 'plex', '#1d2b4f', '#f3f5fa', '#18213b', '#e0a53c'],
  ['rose', 'وردي', 'cards', 'alexandria', '#e8b4ae', '#fdf7f6', '#4a1f2a', '#8e2f47'],
  ['mono', 'أبيض وأسود', 'list', 'alexandria', '#111111', '#ffffff', '#111111', '#111111'],
  ['night', 'ليلي', 'photos', 'kufi', '#0f0d0c', '#1b1715', '#f4ebe2', '#d7a35c'],
].map(([id, name, layout, font, cover, paper, ink, accent]) => Object.freeze({ id, name, layout, font, colors: Object.freeze({ cover, paper, ink, accent }) })));

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (c) => typeof c === 'string' && HEX.test(c);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const toHex = (a) => `#${a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
export function luminance(h) {
  const [r, g, b] = rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** اللون نفسه إن كان مقروءاً فوق bg، وإلا يُقرّب من الأسود أو الأبيض لحد ما يصير مقروء */
export function readable(c, bg, min = 4.5) {
  if (contrast(c, bg) >= min) return c;
  const to = contrast('#000000', bg) >= contrast('#ffffff', bg) ? '#000000' : '#ffffff';
  for (let t = 0.1; t < 1; t += 0.1) { const m = mix(c, to, t); if (contrast(m, bg) >= min) return m; }
  return to;
}
const onColor = (bg, ...prefer) => [...prefer, '#ffffff', '#111111'].find((c) => contrast(c, bg) >= 4.5) ?? '#111111';

/** الثيم المحفوظ كاملاً مع الافتراضي لأي ناقص */
export function themeOf(t) {
  const p = PRESETS.find((x) => x.id === t?.preset) ?? PRESETS[0];
  const colors = Object.fromEntries(Object.keys(COLOR_KEYS).map((k) => [k, isHex(t?.colors?.[k]) ? t.colors[k].toLowerCase() : p.colors[k]]));
  return { preset: p.id, layout: LAYOUTS[t?.layout] ? t.layout : p.layout, font: FONTS[t?.font] ? t.font : p.font, colors, title: t?.title || '', sub: t?.sub || '', coverV: t?.coverV ?? null, coverCut: !!t?.coverCut };
}

/** متغيرات CSS للمنيو. القيم كلها محسوبة من ألوان hex مفحوصة وخطوط من القائمة، فلا نص خارجي يدخل style */
export function themeStyle(t) {
  const th = themeOf(t);
  const { cover, paper } = th.colors;
  const dark = luminance(paper) < 0.18;
  const card = mix(paper, '#ffffff', dark ? 0.07 : 0.7);
  const ink = readable(th.colors.ink, paper, 7);
  const accent = th.colors.accent;
  const v = {
    cover, 'on-cover': onColor(cover, paper), 'cover-2': mix(cover, onColor(cover, paper), 0.14), paper, card, ink,
    soft: readable(mix(ink, paper, 0.38), paper), line: mix(paper, ink, 0.14), tint: mix(paper, cover, dark ? 0.35 : 0.12),
    accent, 'on-accent': onColor(accent, ink, paper), link: readable(accent, card),
  };
  // الزر لازم يبين فوق الخلفية: إذا لونه مثلها ياخذ إطار
  const ring = contrast(accent, paper) < 1.6 ? ink : accent;
  return `${Object.entries(v).map(([k, c]) => `--m-${k}:${c}`).join(';')};--m-ring:${ring};--font-display:${FONTS[th.font][1]},"IBM Plex Sans Arabic",sans-serif;color-scheme:${dark ? 'dark' : 'light'}`.replace(/"/g, "'");
}
