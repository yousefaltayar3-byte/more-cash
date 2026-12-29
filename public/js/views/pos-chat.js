// رسائل الزبائن عند الكاشير (2026-12-29): زر بأعلى نافذة الطلب، ونافذة بالمحادثات والردود الجاهزة. الخادم: server/app/guest.js
import { esc, time } from '../../../shared/format.js';
import { get, post, uid } from '../api.js';
import { icon } from '../icons.js';
import { busy, can, fail, modalFrame, on, openModal, render, state, toast } from '../ui.js';

const QUICK = ['تمام، هسه يوصلك', 'دقيقتين ويجهز', 'تفضل يم الكاشير', 'نعتذر، خلص اليوم'];
const unread = () => (state.chats ?? []).reduce((a, c) => a + c.unread, 0);
const tz = () => state.settings?.tzOffsetMin ?? 180;

export function chatButton() {
  const n = unread();
  return `<button class="icon-btn pc-btn ${n ? 'has' : ''}" data-action="pc-open" title="رسائل الزبائن" aria-label="رسائل الزبائن${n ? `، ${n} جديدة` : ''}">${icon('talk', 'sm')}${n ? `<b class="num">${n}</b>` : ''}</button>`;
}

export async function loadChats() {
  if (!state.settings?.features?.qr || !can('pos.sell') || state.online === false) { state.chats = []; return; }
  const before = state.chats && new Map(state.chats.map((c) => [c.id, c.unread]));
  state.chats = await get('/api/pos/chats');
  const m = state.modal;
  if (m?.type === 'guest-chats' && m.id) { await openThread(m.id, true); return; }
  const fresh = state.chats.filter((c) => c.unread > (before?.get(c.id) ?? 0));
  if (fresh.length) toast(`رسالة من ${fresh[0].tableName || 'زبون'}: ${fresh[0].lastText.slice(0, 60)}`, 'ok');
}

const bubbles = (th) => th.messages.map((x) => `<div class="qc-msg ${x.from === 'cashier' ? 'mine' : ''}"><p>${esc(x.text)}</p><small>${x.by ? `${esc(x.by)} · ` : ''}${time(x.at, tz())}</small></div>`).join('');

let fast = null;
async function openThread(id, quiet) {
  const th = await get(`/api/pos/chats/${id}`);
  const m = state.modal;
  if (m?.type !== 'guest-chats' || m.id !== id) return;
  const grew = m.thread?.messages.length !== th.messages.length || m.thread?.id !== id;
  m.thread = th;
  const c = state.chats?.find((x) => x.id === id); if (c) c.unread = 0;
  if (quiet && !grew) return;
  render();
  requestAnimationFrame(() => { const el = document.getElementById('pc-list'); if (el) el.scrollTop = el.scrollHeight; });
}

export const chatModals = {
  'guest-chats'(s) {
    const m = s.modal;
    const list = s.chats ?? [];
    const th = m.thread?.id === m.id ? m.thread : null;
    const side = list.length ? list.map((c) => `<button class="${c.id === m.id ? 'on' : ''}" data-action="pc-pick" data-id="${c.id}"><span><b>${esc(c.tableName || 'زبون')}</b>${c.guestName ? ` ${esc(c.guestName)}` : ''}</span><small>${time(c.lastAt, tz())}</small><em>${c.lastFrom === 'cashier' ? 'أنت: ' : ''}${esc(c.lastText)}</em>${c.unread ? `<i class="num">${c.unread}</i>` : ''}</button>`).join('') : '';
    const body = !list.length ? `<div class="empty">${icon('talk')}<p>ماكو رسائل اليوم. الزبون يكتبلك من زر «كلّم الكاشير» بمنيو الطاولة.</p></div>`
      : `<div class="pc ${m.id ? 'has-open' : ''}"><div class="pc-side" data-keep-scroll="pc-side">${side}</div>
        <div class="pc-main">${!m.id ? `<div class="empty">${icon('talk')}<p>اختار محادثة</p></div>` : !th ? '<p class="muted">جارٍ التحميل…</p>' : `
          <div class="pc-head"><button class="icon-btn pc-back" data-action="pc-pick" data-id="" aria-label="رجوع للمحادثات">${icon('arrow', 'sm')}</button><b>${esc(th.tableName || 'زبون')}${th.guestName ? ` · ${esc(th.guestName)}` : ''}</b><span class="spacer"></span><button class="btn sm ghost danger" data-action="pc-block">${m.confirmBlock ? 'اضغط مرة ثانية للحظر' : 'حظر'}</button></div>
          <div class="qc-list" id="pc-list" data-keep-scroll="pc">${bubbles(th)}</div>
          <div class="qc-quick">${QUICK.map((t, i) => `<button data-action="pc-quick" data-i="${i}">${t}</button>`).join('')}</div>
          <form data-form="pc-send" class="qc-form"><input id="pc-text" name="text" maxlength="300" placeholder="اكتب ردك" aria-label="ردك" autocomplete="off" required><button class="btn primary" type="submit">إرسال</button></form>`}</div></div>`;
    return modalFrame({ title: 'رسائل الزبائن', cls: 'wide', body });
  },
};

async function send(text) {
  const m = state.modal;
  const t = String(text ?? '').trim();
  if (!t || !m?.id || m.sending) return;
  m.sending = true;
  if (m.draft?.text !== t) m.draft = { text: t, id: uid() };
  try {
    await post(`/api/pos/chats/${m.id}`, { clientId: m.draft.id, text: t });
    m.draft = null;
    const i = document.getElementById('pc-text'); if (i?.value.trim() === t) i.value = '';
    await openThread(m.id);
  } catch (e) { fail(e); } finally { m.sending = false; }
}

on({
  'pc-open': async () => {
    openModal({ type: 'guest-chats', id: null });
    clearInterval(fast);
    // والنافذة مفتوحة نسأل أسرع: الزبون ينتظر الرد
    fast = setInterval(() => { if (state.modal?.type !== 'guest-chats') { clearInterval(fast); return; } loadChats().then(render).catch(() => {}); }, 4000);
    try {
      await loadChats();
      const first = state.chats.find((c) => c.unread);
      if (first && state.modal?.type === 'guest-chats') { state.modal.id = first.id; await openThread(first.id); }
      render();
    } catch (e) { fail(e); }
  },
  'pc-pick': (el) => { const m = state.modal; m.id = el.dataset.id || null; m.thread = null; m.confirmBlock = false; render(); if (m.id) openThread(m.id).catch(fail); },
  'pc-quick': (el) => { send(QUICK[Number(el.dataset.i)]); },
  'pc-send': (_f, _e, d) => { send(d.text); },
  'pc-block': () => busy(async () => {
    const m = state.modal;
    if (!m.confirmBlock) { m.confirmBlock = true; return; }
    await post(`/api/pos/chats/${m.id}/block`, {});
    Object.assign(m, { id: null, thread: null, confirmBlock: false });
    toast('انحظر الزبون: ما يكدر يراسل ولا يطلب من جهازه', 'ok');
    await loadChats();
  }),
});
