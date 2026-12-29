// صفحة الزبون: تشات ويّا الكاشير، ورأيه بالمكان (طلب المالك 2026-12-29). الخادم: server/app/guest.js
import { esc } from '../../../shared/format.js';
import { get, post, uid } from '../api.js';
import { icon } from '../icons.js';
import { busy, fail, on, render, toast } from '../ui.js';

let deps = null; // { G, guestId, me } من qr-guest.js (بلا استيراد دائري)
export function setGuestTalk(d) { deps = d; }
const G = () => deps.G();

const QUICK = ['ممكن ماي لو سمحت؟', 'الحساب لو سمحت', 'كلينكس لو سمحت', 'ممكن أحد يجي للطاولة؟'];
export const TAGS = { coffee: 'القهوة', service: 'الخدمة', place: 'الجلسة', clean: 'النظافة', price: 'الأسعار', wait: 'الانتظار' };
const RATE = ['', 'ما عجبني', 'مو بالمستوى', 'زين', 'حلو', 'يخبّل'];
const at = (d) => new Date(d).toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' });

const bubbles = (g) => (!g.chat ? '<p class="qc-empty">جارٍ التحميل…</p>' : g.chat.length
  ? g.chat.map((m) => `<div class="qc-msg ${m.from === 'guest' ? 'mine' : ''}"><p>${esc(m.text)}</p><small>${m.from === 'guest' ? '' : 'الكاشير · '}${at(m.at)}</small></div>`).join('')
  : '<p class="qc-empty">اكتب للكاشير شتحتاج، ويرد عليك هنا.</p>');

export function chatSheet(g) {
  return `<div class="qg-scrim" data-action="qc-close"></div><section class="qg-sheet qc" role="dialog" aria-label="كلّم الكاشير">
    <header><b>كلّم الكاشير</b><button class="qg-x" data-action="qc-close" aria-label="إغلاق">${icon('x', 'sm')}</button></header>
    <div class="qc-list" id="qc-list" data-keep-scroll="qc" aria-live="polite">${bubbles(g)}</div>
    <div class="qc-quick">${QUICK.map((t, i) => `<button data-action="qc-quick" data-i="${i}">${t}</button>`).join('')}</div>
    <form data-form="qc-send" class="qc-form"><input id="qc-text" name="text" maxlength="300" placeholder="اكتب رسالتك" aria-label="رسالتك" autocomplete="off" enterkeyhint="send" required>
      <button class="qc-go" type="submit" aria-label="إرسال">${icon('arrow', 'sm')}</button></form></section>`;
}

/** يحدّث الرسائل وحدها: إعادة رسم الصفحة تسكّر لوحة المفاتيح على الآيفون */
function paint(toEnd) {
  const el = document.getElementById('qc-list');
  if (!el) return;
  const stick = toEnd || el.scrollHeight - el.scrollTop - el.clientHeight < 60;
  el.innerHTML = bubbles(G());
  if (stick) el.scrollTop = el.scrollHeight;
}
export async function loadChat() {
  const g = G();
  const before = g.chat?.length;
  g.chat = (await get('/api/qr/chat', { t: g.token, g: deps.guestId() })).messages;
  paint(before !== g.chat.length);
}
async function send(text) {
  const g = G();
  const t = String(text ?? '').trim();
  if (!t || g.chatSending) return false;
  g.chatSending = true;
  // نفس الرسالة تنعاد بنفس المفتاح إذا النت قطع، فما توصل مرتين
  if (g.chatDraft?.text !== t) g.chatDraft = { text: t, id: uid() };
  try {
    const m = await post('/api/qr/chat', { t: g.token, guestId: deps.guestId(), clientId: g.chatDraft.id, text: t, name: deps.me().name || null });
    g.chatDraft = null;
    g.chat = [...(g.chat ?? []).filter((x) => x.id !== m.id), m];
    paint(true);
    return true;
  } catch (e) { fail(e); return false; } finally { g.chatSending = false; }
}

export function reviewPlaceSheet(g) {
  const r = g.review5;
  if (r.done) {
    return `<div class="qg-scrim" data-action="qf-close"></div><section class="qg-sheet qf" role="dialog" aria-label="شكراً"><header><b>وصل رأيك، شكراً</b><button class="qg-x" data-action="qf-close" aria-label="إغلاق">${icon('x', 'sm')}</button></header>
      <p>يقراه صاحب المكان مباشرة.</p><button class="qg-btn" data-action="qf-close">تمام</button></section>`;
  }
  const who = deps.me();
  return `<div class="qg-scrim" data-action="qf-close"></div><section class="qg-sheet qf" role="dialog" aria-label="رأيك بالمكان">
    <header><b>شلون جانت زيارتك؟</b><button class="qg-x" data-action="qf-close" aria-label="إغلاق">${icon('x', 'sm')}</button></header>
    <div class="qf-stars" role="radiogroup" aria-label="التقييم">${[1, 2, 3, 4, 5].map((n) => `<button role="radio" aria-checked="${r.rating === n}" aria-label="${n} من 5" class="${n <= r.rating ? 'on' : ''}" data-action="qf-rate" data-n="${n}">${icon('star')}</button>`).join('')}</div>
    <p class="qf-word">${RATE[r.rating] || 'اضغط على النجوم'}</p>
    ${r.rating ? `<h3>${r.rating >= 4 ? 'شنو أكثر شي عجبك؟' : 'شنو نحسّن؟'}</h3>
      <div class="qg-choices">${Object.entries(TAGS).map(([k, t]) => `<button class="${r.tags.includes(k) ? 'on' : ''}" aria-pressed="${r.tags.includes(k)}" data-action="qf-tag" data-k="${k}">${t}</button>`).join('')}</div>
      <form data-form="qf-send" class="qg-form"><textarea id="qf-text" name="text" rows="3" maxlength="500" placeholder="ملاحظتك أو اقتراحك (اختياري)" aria-label="ملاحظتك أو اقتراحك"></textarea>
        <input id="qf-name" name="name" maxlength="30" placeholder="اسمك (اختياري)" aria-label="اسمك" value="${esc(who.name)}">
        <input id="qf-phone" name="phone" maxlength="20" inputmode="tel" dir="ltr" placeholder="رقمك إذا تريد نرد عليك (اختياري)" aria-label="رقمك" value="">
        <button class="qg-btn" type="submit">أرسل رأيك</button></form>` : ''}</section>`;
}

on({
  'qc-open': () => { const g = G(); Object.assign(g, { chatOpen: true, chatUnread: 0, sheet: null, review: false, review5: null, welcome: null }); render(); loadChat().catch(fail); },
  'qc-close': () => { G().chatOpen = false; render(); },
  'qc-quick': (el) => { send(QUICK[Number(el.dataset.i)]); },
  'qc-send': async (form, _e, d) => { if (await send(d.text)) { const i = document.getElementById('qc-text'); if (i) { i.value = ''; i.focus(); } } },
  'qf-open': () => {
    const g = G();
    if (g.reviewed) { toast('وصلنا رأيك اليوم، شكراً', 'ok'); return; }
    Object.assign(g, { review5: { rating: 0, tags: [], clientId: uid() }, sheet: null, review: false, chatOpen: false, welcome: null }); render();
  },
  'qf-close': () => { G().review5 = null; render(); },
  'qf-rate': (el) => { G().review5.rating = Number(el.dataset.n); render(); },
  'qf-tag': (el) => { const r = G().review5; const k = el.dataset.k; r.tags = r.tags.includes(k) ? r.tags.filter((x) => x !== k) : [...r.tags, k]; render(); },
  'qf-send': (_f, _e, d) => busy(async () => {
    const g = G();
    const r = g.review5;
    await post('/api/qr/feedback', { t: g.token, guestId: deps.guestId(), clientId: r.clientId, rating: r.rating, tags: r.tags, text: d.text, name: d.name || null, phone: d.phone || null });
    g.reviewed = true; r.done = true;
  }),
});
