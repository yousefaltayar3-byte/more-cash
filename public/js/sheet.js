// القائمة اللي تنفتح من جوّه (الموقع وصفحة الحجز والبرنامج على التلفون): <dialog> واحد خارج #app،
// فلا يضيع مع إعادة رسم الشاشة، والمتصفح نفسه يحبس التركيز ويرجّعه للزر عند الإغلاق.
// تنسد بزر ✕، واللمس برّاها، والسحب لجوّه، وEscape، وزر الرجوع بالتلفون.
import { esc } from '../../shared/format.js';
import { icon } from './icons.js';

let now = null;
const quiet = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** صف بالقائمة: href لصفحة، أو action/attrs لفعل */
export const sheetRow = ({ label, ic = '', href = '', attrs = '', on = false, extra = '' }) => {
  const inner = `${ic ? icon(ic) : ''}<span>${label}</span>${extra}`;
  return href ? `<a href="${href}" ${on ? 'aria-current="page"' : ''} ${attrs}>${inner}</a>` : `<button type="button" ${on ? 'aria-current="true"' : ''} ${attrs}>${inner}</button>`;
};

/** يفتح القائمة. pick(el): يُستدعى بعد الإغلاق لأي زر داخلها (الروابط تنتقل وحدها) */
export function openSheet({ title, html, pick }) {
  if (now) return;
  const d = document.createElement('dialog');
  d.className = 'sheet';
  d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="sheet-in"><header class="sheet-head"><b>${esc(title)}</b><button type="button" class="sheet-x" aria-label="إغلاق القائمة">${icon('x')}</button></header><div class="sheet-body">${html}</div></div>`;
  document.body.append(d);
  const box = d.firstChild; const head = box.firstChild;
  let after = null; let gone = false;

  const finish = () => {
    if (gone) return;
    gone = true; now = null;
    removeEventListener('popstate', onPop);
    removeEventListener('hashchange', finish);
    d.close(); // قبل الإزالة: يرجّع التركيز للزر اللي فتحها
    d.remove();
    after?.();
  };
  const onPop = () => finish();
  // خطوة بسجل المتصفح حتى زر الرجوع يسد القائمة بدل ما يطلع من الصفحة
  history.pushState({ sheet: 1 }, '');
  addEventListener('popstate', onPop);
  addEventListener('hashchange', finish);
  const close = (then = null) => {
    if (gone || d.classList.contains('out')) return;
    after = then;
    d.classList.add('out');
    setTimeout(() => history.back(), quiet() ? 0 : 160);
  };
  now = { close };

  d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('.sheet-x')) { close(); return; }
    const a = e.target.closest('a[href]');
    if (a) {
      if (a.target === '_blank') { close(); return; }
      e.preventDefault();
      // نفس الصفحة: إغلاق فقط. غيرها: تحل محل خطوة القائمة بالسجل، فالرجوع يوصل للصفحة السابقة مباشرة
      if (a.href === location.href) close(); else location.replace(a.href);
      return;
    }
    const b = e.target.closest('button');
    if (b) close(() => pick?.(b));
  });

  // السحب لجوّه من رأس القائمة
  let y0 = null;
  head.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; head.setPointerCapture(e.pointerId); box.style.transition = 'none'; });
  head.addEventListener('pointermove', (e) => { if (y0 !== null) box.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  const drop = (e) => {
    if (y0 === null) return;
    const far = e.type === 'pointerup' && e.clientY - y0 > 70;
    y0 = null; box.style.transition = ''; 
    if (far) close(); else box.style.transform = '';
    if (far) box.style.transform = 'translateY(100%)';
  };
  head.addEventListener('pointerup', drop); head.addEventListener('pointercancel', drop);

  d.showModal();
}
