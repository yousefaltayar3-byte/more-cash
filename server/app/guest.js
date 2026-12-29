// زبون المنيو والمقهى (طلب المالك 2026-12-29): شكل المنيو (الثيم وصورة الواجهة)، تشات الزبون ويّا الكاشير، ورأيه بالمكان.
// نفس هوية الزبون بصفحة الطلب: معرّف جهازه (guestId)، بلا حساب. المسارات العامة تمر بـ platform.js بعد فحص رمز الطاولة.
//
// - التشات: محادثة وحدة لكل جهاز (guest_threads) ورسائلها (guest_msgs)، تنمسح لحالها بعد 30 يوم من آخر رسالة (TTL).
// - من يكدر يكتب: اللي على شبكة المقهى (أو المقهى فاتح الطلب من أي مكان)، أو زبون انقبل له طلب قبل شوية وطلع. والمحظور لا.
// - الرأي: 1-5 نجوم + مواضيع + كلام، مرة باليوم لكل جهاز. يشوفه المالك والمدير فقط (مو الكاشير).
import { AppError, audit, bad, getSettings, id as checkId, int, isDup, notFound, oneOf, out, requirePerm, str } from './core.js';
import { COLOR_KEYS, FONTS, LAYOUTS, PRESETS, isHex, themeOf } from '../../shared/menu-theme.js';

const KEEP_MS = 30 * 86400_000;
const CHAT_RECENT_MS = 12 * 3600_000; // طلبه انقبل خلالها: يكدر يكتب حتى لو طلع من شبكة المقهى
const REVIEW_RECENT_MS = 7 * 86400_000;
const REVIEW_EVERY_MS = 86400_000;
const INBOX_MS = 24 * 3600_000;
const MAX_PER_10_MIN = 15;
const MAX_COVER = 180_000;
export const REVIEW_TAGS = ['coffee', 'service', 'place', 'clean', 'price', 'wait'];

export function createGuest(ctx, { qr }) {
  const { db, now, newId } = ctx;
  const C = (n) => db.collection(n);
  const ago = (ms) => new Date(now().getTime() - ms);

  // ---------------------------------------------------------------- شكل المنيو
  async function getTheme(actor) {
    requirePerm(actor, 'admin.catalog');
    const theme = themeOf((await getSettings(db)).menuTheme);
    return { ...theme, cover: await cover(theme) };
  }
  async function cover(theme) {
    if (!theme.coverV) return null;
    return (await C('menu_media').findOne({ _id: 'cover' }))?.src ?? null;
  }
  /** cover: نص data: = صورة جديدة، null = حذف، غير موجود = تبقى */
  async function saveTheme(actor, input = {}) {
    requirePerm(actor, 'admin.catalog');
    const cur = themeOf((await getSettings(db)).menuTheme);
    const colors = {};
    for (const k of Object.keys(COLOR_KEYS)) {
      if (!isHex(input.colors?.[k])) throw bad('INVALID_CHOICE', `colors.${k}`);
      colors[k] = input.colors[k].toLowerCase();
    }
    const theme = {
      preset: oneOf(input.preset, PRESETS.map((p) => p.id), 'preset'), layout: oneOf(input.layout, Object.keys(LAYOUTS), 'layout'), font: oneOf(input.font, Object.keys(FONTS), 'font'), colors,
      title: str(input.title, { field: 'title', max: 40 }), sub: str(input.sub, { field: 'sub', max: 70 }), coverV: cur.coverV, coverCut: cur.coverCut,
    };
    if (input.cover === null) {
      await C('menu_media').deleteOne({ _id: 'cover' });
      theme.coverV = null; theme.coverCut = false;
    } else if (input.cover !== undefined) {
      if (typeof input.cover !== 'string' || input.cover.length > MAX_COVER || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(input.cover)) throw bad('INVALID_IMAGE', 'cover');
      await C('menu_media').updateOne({ _id: 'cover' }, { $set: { src: input.cover, updatedAt: now() } }, { upsert: true });
      theme.coverV = newId().slice(0, 8); theme.coverCut = input.coverCut === true;
    }
    await C('settings').updateOne({ _id: 'store' }, { $set: { menuTheme: theme, updatedAt: now() } });
    await audit({ ...ctx, actor }, 'menu.theme', { name: PRESETS.find((p) => p.id === theme.preset).name });
    return getTheme(actor);
  }

  // ---------------------------------------------------------------- من يكدر يكتب
  async function requireGuest(guestId, onNetwork, withinMs) {
    if (await C('qr_blocks').findOne({ guestId })) throw new AppError(403, 'QR_BLOCKED');
    const st = await getSettings(db);
    if (!st.features?.qr) throw new AppError(403, 'QR_DISABLED');
    if (onNetwork || st.qrOrderFrom === 'anywhere') return;
    if (await C('qr_orders').findOne({ guestId, status: 'accepted', decidedAt: { $gte: ago(withinMs) } }, { projection: { _id: 1 } })) return;
    throw new AppError(403, 'QR_NOT_ON_NETWORK');
  }
  const place = async (tableId) => (tableId === 'takeaway' ? 'سفري' : ((await getSettings(db)).floor?.tables ?? []).find((t) => t.id === tableId)?.name ?? '');

  // ---------------------------------------------------------------- التشات
  const msgOut = (m) => ({ id: m._id, from: m.from, text: m.text, at: m.at, ...(m.byName ? { by: m.byName } : {}) });
  async function messagesOf(threadId) {
    return (await C('guest_msgs').find({ threadId }).sort({ at: -1 }).limit(60).toArray()).reverse();
  }
  async function append(thread, msg, set, inc) {
    const at = now();
    const expiresAt = new Date(at.getTime() + KEEP_MS);
    const doc = { _id: newId(), threadId: thread._id, at, expiresAt, ...msg };
    try { await C('guest_msgs').insertOne(doc); } catch (e) {
      if (isDup(e)) return msgOut(await C('guest_msgs').findOne({ clientId: msg.clientId }));
      throw e;
    }
    await C('guest_threads').updateOne({ _id: thread._id }, { $set: { ...set, lastText: msg.text, lastFrom: msg.from, lastAt: at, lastId: doc._id, expiresAt }, $inc: inc });
    return msgOut(doc);
  }

  async function guestSend(tableId, body = {}, onNetwork) {
    const clientId = checkId(body.clientId, 'clientId');
    const guestId = checkId(body.guestId, 'guestId');
    const prev = await C('guest_msgs').findOne({ clientId });
    if (prev) return msgOut(prev);
    await requireGuest(guestId, onNetwork, CHAT_RECENT_MS);
    const text = str(body.text, { field: 'text', min: 1, max: 300 });
    const guestName = str(body.name, { field: 'name', max: 30, optional: true });
    let t = await C('guest_threads').findOne({ guestId });
    if (!t) {
      const at = now();
      t = { _id: newId(), guestId, guestName, tableName: await place(tableId), createdAt: at, lastAt: at, unread: 0, guestUnread: 0, expiresAt: new Date(at.getTime() + KEEP_MS) };
      try { await C('guest_threads').insertOne(t); } catch (e) { if (!isDup(e)) throw e; t = await C('guest_threads').findOne({ guestId }); }
    }
    if (await C('guest_msgs').countDocuments({ threadId: t._id, from: 'guest', at: { $gte: ago(600_000) } }) >= MAX_PER_10_MIN) throw new AppError(429, 'CHAT_TOO_MANY');
    return append(t, { clientId, from: 'guest', text }, { tableName: await place(tableId), ...(guestName ? { guestName } : {}) }, { unread: 1 });
  }
  /** رسائل هذا الجهاز فقط. seen = الزبون فاتح التشات */
  async function guestThread(guestId) {
    const t = await C('guest_threads').findOne({ guestId: checkId(guestId, 'guestId') });
    if (!t) return { messages: [] };
    const list = await messagesOf(t._id);
    if (t.guestUnread) await C('guest_threads').updateOne({ _id: t._id, lastId: t.lastId }, { $set: { guestUnread: 0 } });
    // اسم الموظف ما يطلع للزبون
    return { messages: list.map((m) => { const { by, ...o } = msgOut(m); return o; }) };
  }
  /** مع كل تحديث لصفحة الزبون: كم رد ما شافه، وهل يكدر يقيّم */
  async function guestState(guestId) {
    const g = checkId(guestId, 'guestId');
    const [t, r] = await Promise.all([
      C('guest_threads').findOne({ guestId: g }, { projection: { guestUnread: 1 } }),
      C('feedback').findOne({ guestId: g, createdAt: { $gte: ago(REVIEW_EVERY_MS) } }, { projection: { _id: 1 } }),
    ]);
    return { chatUnread: t?.guestUnread ?? 0, reviewed: !!r };
  }

  const threadOut = (t) => ({ id: t._id, tableName: t.tableName, guestName: t.guestName ?? null, lastText: t.lastText ?? '', lastFrom: t.lastFrom ?? 'guest', lastAt: t.lastAt, unread: t.unread ?? 0 });
  async function inbox(actor) {
    requirePerm(actor, 'pos.sell');
    const blocked = new Set((await C('qr_blocks').find({}).project({ guestId: 1 }).toArray()).map((b) => b.guestId));
    return (await C('guest_threads').find({ lastAt: { $gte: ago(INBOX_MS) } }).sort({ lastAt: -1 }).limit(50).toArray()).filter((t) => t.lastId && !blocked.has(t.guestId)).map(threadOut);
  }
  async function threadFor(actor, id) {
    requirePerm(actor, 'pos.sell');
    const t = await C('guest_threads').findOne({ _id: checkId(id) });
    if (!t) throw notFound();
    return t;
  }
  async function open(actor, id) {
    const t = await threadFor(actor, id);
    const messages = (await messagesOf(t._id)).map(msgOut);
    // lastId: رسالة وصلت بين القراءتين تبقى «جديدة»
    if (t.unread) await C('guest_threads').updateOne({ _id: t._id, lastId: t.lastId }, { $set: { unread: 0 } });
    return { ...threadOut(t), unread: 0, messages };
  }
  async function reply(actor, id, body = {}) {
    const t = await threadFor(actor, id);
    const clientId = checkId(body.clientId, 'clientId');
    const prev = await C('guest_msgs').findOne({ clientId });
    if (prev) return msgOut(prev);
    const text = str(body.text, { field: 'text', min: 1, max: 300 });
    const m = await append(t, { clientId, from: 'cashier', text, byId: actor.id, byName: actor.name }, { unread: 0 }, { guestUnread: 1 });
    if (ctx.push?.ready()) {
      const subs = await C('push_subs').find({ guestKey: t.guestId }).toArray();
      if (subs.length) {
        const shop = (await getSettings(db)).name;
        await ctx.push.sendMany(subs, (s) => ({ title: `رد من ${shop || 'المقهى'}`, body: text, url: s.openUrl || '/', tag: `chat-${t._id}` }), { ttl: 1800, urgency: 'high' }).catch((e) => ctx.log?.warn?.(`chat push: ${e.message}`));
      }
    }
    return m;
  }
  async function blockThread(actor, id) {
    const t = await threadFor(actor, id);
    return qr.blockGuest(actor, { guestId: t.guestId, tableName: t.tableName, guestName: t.guestName });
  }

  // ---------------------------------------------------------------- رأي الزبون بالمكان
  async function review(tableId, body = {}, onNetwork) {
    const clientId = checkId(body.clientId, 'clientId');
    const guestId = checkId(body.guestId, 'guestId');
    if (await C('feedback').findOne({ clientId })) return { ok: true };
    await requireGuest(guestId, onNetwork, REVIEW_RECENT_MS);
    if (await C('feedback').findOne({ guestId, createdAt: { $gte: ago(REVIEW_EVERY_MS) } })) throw new AppError(409, 'FEEDBACK_ONCE');
    const tags = Array.isArray(body.tags) ? [...new Set(body.tags)].slice(0, 6).map((x) => oneOf(x, REVIEW_TAGS, 'tags')) : [];
    let phone = str(body.phone, { field: 'phone', max: 20, optional: true });
    if (phone) { phone = phone.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[\s-]/g, ''); if (!/^\+?[0-9]{7,15}$/.test(phone)) throw bad('INVALID_PHONE'); }
    try {
      await C('feedback').insertOne({ _id: newId(), clientId, guestId, rating: int(body.rating, { field: 'rating', min: 1, max: 5 }), tags, text: str(body.text, { field: 'text', max: 500 }),
        name: str(body.name, { field: 'name', max: 30, optional: true }), phone: phone || null, tableName: await place(tableId), status: 'new', createdAt: now() });
    } catch (e) { if (!isDup(e)) throw e; }
    return { ok: true };
  }
  async function reviews(actor) {
    requirePerm(actor, 'admin.catalog');
    const recent = await C('feedback').find({ createdAt: { $gte: ago(30 * 86400_000) } }).project({ rating: 1 }).toArray();
    const dist = [0, 0, 0, 0, 0];
    for (const r of recent) dist[r.rating - 1]++;
    const list = await C('feedback').find({}).sort({ createdAt: -1 }).limit(100).toArray();
    return { summary: { count: recent.length, sum: recent.reduce((a, r) => a + r.rating, 0), dist }, waiting: await C('feedback').countDocuments({ status: 'new' }),
      list: list.map(({ guestId, clientId, ...r }) => out(r)) };
  }
  async function reviewDone(actor, id, body = {}) {
    requirePerm(actor, 'admin.catalog');
    const r = await C('feedback').updateOne({ _id: checkId(id) }, { $set: body.done === false ? { status: 'new', doneBy: null, doneAt: null } : { status: 'done', doneBy: actor.name, doneAt: now() } });
    if (!r.matchedCount) throw notFound();
    return { ok: true };
  }

  return { getTheme, saveTheme, cover, guestSend, guestThread, guestState, inbox, open, reply, blockThread, review, reviews, reviewDone };
}
