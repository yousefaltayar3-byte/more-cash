// «آراء الزبائن» بالإدارة (2026-12-29): تقييمات واقتراحات توصل من منيو الزبون. للمالك والمدير. الخادم: server/app/guest.js
import { esc } from '../../../shared/format.js';
import { get, post } from '../api.js';
import { icon } from '../icons.js';
import { busy, on, render, state } from '../ui.js';
import { TAGS } from './guest-talk.js';

const A = () => state.view.admin ?? (state.view.admin = {});
export async function loadFeedback() { A().feedback = await get('/api/admin/feedback'); }

const when = (d) => new Date(d).toLocaleString('ar-IQ', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const stars = (n) => `<span class="fb-stars" role="img" aria-label="${n} من 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'on' : ''}">${icon('star', 'sm')}</i>`).join('')}</span>`;
const wa = (p) => p.replace(/^\+/, '').replace(/^00/, '').replace(/^07/, '9647');

export function feedbackPage() {
  const x = A().feedback;
  if (!x) return '<p class="muted">جارٍ التحميل…</p>';
  const f = A().fbFilter ?? 'all';
  const { count, sum, dist } = x.summary;
  const list = x.list.filter((r) => (f === 'new' ? r.status === 'new' : f === 'low' ? r.rating <= 3 : true));
  const head = '<div class="page-head"><h1>آراء الزبائن</h1></div>';
  if (!x.list.length) return `${head}<section class="card pad"><div class="empty">${icon('star')}<p>بعد ما وصل رأي. الزبون يكتبه من زر «رأيك بالمكان» بمنيو الطاولة.</p></div></section>`;
  return `${head}<div class="fb-grid"><section class="card pad fb-sum">
      <span class="muted">آخر 30 يوم</span><b class="fb-avg num">${count ? (sum / count).toFixed(1) : '—'}</b>${count ? stars(Math.round(sum / count)) : ''}<span class="muted small">${count === 1 ? 'رأي واحد' : count === 2 ? 'رأيين' : `${count} ${count >= 3 && count <= 10 ? 'آراء' : 'رأي'}`}</span>
      <ul>${[5, 4, 3, 2, 1].map((n) => `<li><span class="num">${n}</span><span class="fb-bar"><i style="width:${count ? Math.round((dist[n - 1] / count) * 100) : 0}%"></i></span><b class="num">${dist[n - 1]}</b></li>`).join('')}</ul></section>
    <div class="stack"><div class="seg">${[['all', 'الكل'], ['new', `ما انقرت${x.waiting ? ` (${x.waiting})` : ''}`], ['low', '3 نجوم وأقل']].map(([k, t]) => `<button class="${f === k ? 'on' : ''}" data-action="fb-filter" data-k="${k}">${t}</button>`).join('')}</div>
      ${list.map((r) => `<article class="card pad fb-item ${r.status === 'new' ? 'is-new' : ''}"><header>${stars(r.rating)}<span class="muted small">${when(r.createdAt)}${r.tableName ? ` · ${esc(r.tableName)}` : ''}</span></header>
        ${r.text ? `<p>${esc(r.text)}</p>` : ''}${r.tags.length ? `<div class="row wrap">${r.tags.map((t) => `<span class="pill">${TAGS[t] ?? ''}</span>`).join('')}</div>` : ''}
        <footer class="row wrap"><span class="muted small">${r.name ? esc(r.name) : 'بلا اسم'}</span>${r.phone ? `<a class="btn sm" href="https://wa.me/${esc(wa(r.phone))}" target="_blank" rel="noopener">${icon('chat', 'sm')} رد بواتساب</a>` : ''}<span class="spacer"></span>
          <button class="btn sm ${r.status === 'new' ? '' : 'ghost'}" data-action="fb-done" data-id="${r.id}" data-done="${r.status === 'new' ? 1 : ''}">${r.status === 'new' ? `${icon('check', 'sm')} تم` : 'رجّعه جديد'}</button></footer></article>`).join('') || '<p class="muted">ماكو آراء بهذا الفلتر.</p>'}</div></div>`;
}

on({
  'fb-filter': (el) => { A().fbFilter = el.dataset.k; render(); },
  'fb-done': (el) => busy(async () => { await post(`/api/admin/feedback/${el.dataset.id}/done`, { done: !!el.dataset.done }); await loadFeedback(); }),
});
