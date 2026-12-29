// تشات الزبون ويّا الكاشير، رأيه بالمكان، وثيم المنيو (2026-12-29)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryDb } from '../server/db/memory.js';
import { ensureIndexes } from '../server/db/indexes.js';
import { createPlatform } from '../server/app/platform.js';
import { PRESETS, contrast, readable, themeOf, themeStyle } from '../shared/menu-theme.js';

const CAFE = '203.0.113.5';
const HOME = '198.51.100.7';
const id = () => crypto.randomUUID();
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

async function setup() {
  const db = new MemoryDb({ newId: id });
  await ensureIndexes(db);
  let t = Date.parse('2026-12-29T10:00:00Z');
  const p = createPlatform({ db, now: () => new Date(t), passwordIterations: 1000, log: { error: console.error, warn() {}, info() {} } });
  const jar = {};
  const call = async (dev, method, path, body, query, ip = CAFE) => {
    const c = (jar[dev] ??= {});
    const r = await p.handle({ method, path, body, query, token: c.token ?? null, deviceToken: c.deviceToken ?? null, ip });
    if (r.setToken !== undefined) c.token = r.setToken;
    if (r.setDevice !== undefined) c.deviceToken = r.setDevice;
    return r;
  };
  const ok = async (...a) => { const r = await call(...a); assert.equal(r.status, 200, `${a[1]} ${a[2]} → ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
  const shop = async (dev, email, ip) => {
    await ok(dev, 'POST', '/api/account/signup', { shopName: `مقهى ${dev}`, ownerName: 'أحمد', email, password: 'qahwa-2026!', pin: '1357', seed: true }, null, ip);
    await ok(dev, 'PUT', '/api/admin/floor', { tables: [{ id: 't1', kind: 'table', name: 'طاولة 1', shape: 'rect', x: 10, y: 10, w: 100, h: 80, seats: 4 }] }, null, ip);
    await ok(dev, 'PUT', '/api/admin/settings', { features: { kds: true, openTickets: true, qr: true } }, null, ip);
    return (await ok(dev, 'GET', '/api/admin/qr-links', null, null, ip)).find((l) => l.tableId === 't1').token;
  };
  return { db, call, ok, shop, tick: (ms) => { t += ms; } };
}

test('التشات: من شبكة المقهى، يوصل للكاشير ويرد، بلا تكرار، والمحظور ما يكتب، والمقاهي معزولة', async () => {
  const { call, ok, shop, tick } = await setup();
  const t = await shop('pos', 'a@z.iq');
  const other = await shop('pos2', 'b@z.iq', '192.0.2.9');
  const say = (text, o = {}, ip = CAFE) => call('g', 'POST', '/api/qr/chat', { t, guestId: 'guest-ali-1', clientId: id(), text, name: 'علي', ...o }, null, ip);

  assert.equal((await say('هلو', {}, HOME)).body.error, 'QR_NOT_ON_NETWORK');
  assert.equal((await say('   ')).status, 400);
  assert.equal((await say('س'.repeat(301))).body.error, 'TOO_LONG');
  const clientId = id();
  const first = (await say('ممكن ماي؟', { clientId })).body;
  assert.equal((await say('ممكن ماي؟', { clientId })).body.id, first.id, 'إعادة الإرسال ما تكرر');
  let inbox = await ok('pos', 'GET', '/api/pos/chats');
  assert.equal(inbox.length, 1);
  assert.deepEqual([inbox[0].tableName, inbox[0].guestName, inbox[0].unread, inbox[0].lastText], ['طاولة 1', 'علي', 1, 'ممكن ماي؟']);
  assert.equal(inbox[0].guestId, undefined);
  assert.equal((await ok('pos2', 'GET', '/api/pos/chats', null, null, '192.0.2.9')).length, 0, 'مقهى ثاني ما يشوفها');
  assert.equal((await call('pos2', 'GET', `/api/pos/chats/${inbox[0].id}`, null, null, '192.0.2.9')).status, 404);
  assert.equal((await call('x', 'GET', '/api/pos/chats')).status, 401);

  const th = await ok('pos', 'GET', `/api/pos/chats/${inbox[0].id}`);
  assert.equal(th.messages.length, 1);
  assert.equal((await ok('pos', 'GET', '/api/pos/chats'))[0].unread, 0, 'فتحها = انقرت');
  tick(1000);
  await ok('pos', 'POST', `/api/pos/chats/${th.id}`, { clientId: id(), text: 'هسه يوصلك' });
  const me = () => ok('g', 'GET', '/api/qr/me', null, { t, g: 'guest-ali-1' }, HOME);
  assert.equal((await me()).chatUnread, 1);
  const mine = await ok('g', 'GET', '/api/qr/chat', null, { t, g: 'guest-ali-1' });
  assert.deepEqual(mine.messages.map((m) => [m.from, m.text]), [['guest', 'ممكن ماي؟'], ['cashier', 'هسه يوصلك']]);
  assert.ok(!JSON.stringify(mine).includes('أحمد'), 'اسم الموظف ما يطلع للزبون');
  assert.equal((await me()).chatUnread, 0);
  assert.equal((await ok('g', 'GET', '/api/qr/chat', null, { t, g: 'guest-sara-2' })).messages.length, 0, 'زبون ثاني ما يشوف رسائله');
  assert.equal((await ok('g', 'GET', '/api/qr/chat', null, { t: other, g: 'guest-ali-1' })).messages.length, 0, 'ولا بمقهى ثاني');

  for (let i = 0; i < 14; i++) assert.equal((await say(`رسالة ${i}`)).status, 200);
  assert.equal((await say('زايدة')).body.error, 'CHAT_TOO_MANY');
  await ok('pos', 'POST', `/api/pos/chats/${th.id}/block`, {});
  assert.equal((await say('بعد')).body.error, 'QR_BLOCKED');
  assert.equal((await ok('pos', 'GET', '/api/pos/chats')).length, 0);
});

test('زبون انقبل طلبه وطلع من الشبكة يبقى يكدر يكتب ويقيّم', async () => {
  const { call, ok, shop, tick } = await setup();
  const t = await shop('pos', 'a@z.iq');
  const menu = await ok('g', 'GET', '/api/qr/menu', null, { t });
  const item = menu.items.find((i) => !i.modifierIds.length) ?? menu.items[0];
  const req = menu.modifiers.filter((m) => item.modifierIds.includes(m.id) && m.required).map((m) => m.options[0].id);
  const o = await ok('g', 'POST', '/api/qr/order', { t, guestId: 'guest-out-1', clientId: id(), lines: [{ variantId: item.variants[0].id, qty: 1, modifierOptionIds: req }] });
  const say = () => call('g', 'POST', '/api/qr/chat', { t, guestId: 'guest-out-1', clientId: id(), text: 'وين صار؟' }, null, HOME);
  assert.equal((await say()).body.error, 'QR_NOT_ON_NETWORK', 'قبل القبول لا');
  await ok('pos', 'POST', `/api/pos/qr/${o.id}/accept`, {});
  assert.equal((await say()).status, 200);
  tick(13 * 3600_000);
  assert.equal((await say()).body.error, 'QR_NOT_ON_NETWORK', 'بعد 12 ساعة لا');
  assert.equal((await call('g', 'POST', '/api/qr/feedback', { t, guestId: 'guest-out-1', clientId: id(), rating: 5 }, null, HOME)).status, 200, 'الرأي أسبوع');
});

test('الرأي: مرة باليوم، يوصل للمالك مو للكاشير، والملخص صحيح', async () => {
  const { call, ok, shop, tick } = await setup();
  const t = await shop('pos', 'a@z.iq');
  const send = (g, rating, o = {}) => call('g', 'POST', '/api/qr/feedback', { t, guestId: g, clientId: id(), rating, tags: ['coffee', 'coffee'], text: 'القهوة حلوة', phone: '0770 123 4567', ...o });
  assert.equal((await send('guest-a-001', 0)).status, 400);
  assert.equal((await send('guest-a-001', 4.5)).status, 400);
  assert.equal((await send('guest-a-001', 5, { tags: ['<b>'] })).status, 400);
  assert.equal((await send('guest-a-001', 5)).status, 200);
  assert.equal((await send('guest-a-001', 1)).body.error, 'FEEDBACK_ONCE');
  assert.equal((await send('guest-b-002', 2, { phone: null })).status, 200);
  let r = await ok('pos', 'GET', '/api/admin/feedback');
  assert.deepEqual(r.summary, { count: 2, sum: 7, dist: [0, 1, 0, 0, 1] });
  assert.equal(r.waiting, 2);
  const a = r.list.find((x) => x.rating === 5);
  assert.deepEqual([a.phone, a.tags, a.tableName, a.guestId], ['07701234567', ['coffee'], 'طاولة 1', undefined]);
  await ok('pos', 'POST', `/api/admin/feedback/${a.id}/done`, { done: true });
  assert.equal((await ok('pos', 'GET', '/api/admin/feedback')).waiting, 1);
  await ok('pos', 'POST', '/api/admin/employees', { name: 'سارة', role: 'cashier', pin: '2468', active: true });
  await ok('pos', 'POST', '/api/auth/pin', { pin: '2468' });
  assert.equal((await call('pos', 'GET', '/api/admin/feedback')).status, 403, 'الكاشير ما يشوف الآراء');
  assert.equal((await call('pos', 'GET', '/api/pos/chats')).status, 200, 'بس يشوف الرسائل');
  tick(25 * 3600_000);
  await call('pos', 'GET', '/api/state');
  assert.equal((await send('guest-a-001', 4)).status, 200, 'باچر يكدر');
});

test('ثيم المنيو: يتحقق ويحفظ ويطلع للزبون، والصورة منفصلة عن الإعدادات', async () => {
  const { call, ok, shop } = await setup();
  const t = await shop('pos', 'a@z.iq');
  await shop('pos2', 'b@z.iq', '192.0.2.9');
  const base = { preset: 'navy', layout: 'photos', font: 'kufi', colors: { cover: '#1D2B4F', paper: '#f3f5fa', ink: '#18213b', accent: '#e0a53c' }, title: 'هلا بيك', sub: '' };
  const save = (o) => call('pos', 'PUT', '/api/admin/menu-theme', { ...base, ...o });
  assert.equal((await save({ colors: { ...base.colors, cover: 'red;}body{x' } })).status, 400);
  assert.equal((await save({ font: 'x' })).status, 400);
  assert.equal((await save({ cover: 'data:image/svg+xml;base64,AAAA' })).body.error, 'INVALID_IMAGE');
  assert.equal((await save({ cover: PNG, coverCut: true })).status, 200);
  let th = (await ok('g', 'GET', '/api/qr/menu', null, { t })).theme;
  assert.deepEqual([th.layout, th.font, th.colors.cover, th.title, th.cover, th.coverCut], ['photos', 'kufi', '#1d2b4f', 'هلا بيك', PNG, true]);
  assert.equal((await ok('pos2', 'GET', '/api/admin/menu-theme', null, null, '192.0.2.9')).cover, null, 'صورة مقهى ما تطلع بثاني');
  assert.ok(!JSON.stringify((await ok('pos', 'GET', '/api/pos/bootstrap')).settings).includes(PNG), 'الصورة مو بالإعدادات');
  assert.equal((await save({ title: 'غيره' })).body.cover, PNG, 'الحفظ بلا صورة يبقيها');
  assert.equal((await save({ cover: null })).body.cover, null);
});

test('ألوان المنيو مقروءة بكل ثيم وبأي اختيار غلط', () => {
  const vars = (t) => Object.fromEntries(themeStyle(t).split(';').filter((x) => x.startsWith('--m-')).map((x) => x.slice(4).split(':')));
  const bad = { colors: { cover: '#ffff66', paper: '#fefefe', ink: '#ffffff', accent: '#f0f0f0' } };
  const grey = { colors: { cover: '#808080', paper: '#808080', ink: '#808080', accent: '#808080' } };
  for (const t of [...PRESETS.map((p) => ({ preset: p.id })), bad, grey]) {
    const v = vars(t);
    for (const [fg, bg] of [['ink', 'paper'], ['ink', 'card'], ['soft', 'paper'], ['on-cover', 'cover'], ['on-accent', 'accent']]) assert.ok(contrast(v[fg], v[bg]) >= 4.4, `${t.preset ?? 'custom'} ${fg}/${bg} ${contrast(v[fg], v[bg]).toFixed(2)}`);
  }
  assert.equal(readable('#000000', '#ffffff'), '#000000');
  assert.equal(themeOf({ preset: 'x' }).preset, 'petrol');
});

test('صفحة الزبون تسأل كل 5 ثوانٍ: القراءة ما توقف المنيو على شبكة المقهى', async () => {
  const { call, shop } = await setup();
  const t = await shop('pos', 'a@z.iq');
  for (let i = 0; i < 400; i++) assert.equal((await call('g', 'GET', '/api/qr/status', null, { t, g: 'guest-poll-1' })).status, 200, `رقم ${i}`);
});
