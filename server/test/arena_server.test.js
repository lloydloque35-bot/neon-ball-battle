'use strict';
/**
 * 2.10.0 THE ARENA GOD BALL and CUSTOM ARENAS — server side:
 *  - PHP 999 only through a verified payment (PayMongo checkout + webhook, or an owner-approved QR); its exclusive
 *    cosmetics come with it once; never for coins, summons or events; restore never grants twice
 *  - arenas: validated with the creator's rights, share codes, edit/delete only your own, likes once, ranking, plays,
 *    battles in a shared arena (verified like any battle), the Secret Dimension progress
 *  - online: only Arena God owners host custom-arena / invite-only / raid rooms; invite-only is enforced; the host starts;
 *    spectators only with permission and the code, they receive confirmed inputs and can never send any;
 *    Dimensional Invitations need the other player's Accept (Decline works), and a raid has one boss seat
 *  - migration 012 adds tables only
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const S_ = require('../security');
const { startServer, Client, wsConnect } = require('./helpers');
const { createOwner, confirmTotp } = require('../cli/owner');
const { DB } = require('../db');
const { loadCore } = require('../core');

const core = loadCore(); const K = core.PVP.BLOCK;
function fakePaymongo() {
  const sessions = new Map(); let n = 0;
  const srv = http.createServer((req, res) => { let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.method === 'POST' && req.url === '/v1/checkout_sessions') { const a = JSON.parse(body).data.attributes, id = 'cs_ag_' + (++n); sessions.set(id, { id, attributes: { ...a, checkout_url: 'https://checkout.paymongo.com/' + id, status: 'active', payments: [], livemode: false } }); return send(200, { data: sessions.get(id) }); }
    const m = req.url.match(/^\/v1\/checkout_sessions\/(.+)$/); if (req.method === 'GET' && m) { const s = sessions.get(decodeURIComponent(m[1])); return s ? send(200, { data: s }) : send(404, {}); }
    send(404, {}); }); });
  return { srv, sessions, pay(id, amount) { const s = sessions.get(id); s.attributes.payments.push({ id: 'pay_' + id + '_' + s.attributes.payments.length, attributes: { status: 'paid', amount, currency: 'PHP', source: { type: 'gcash' } } }); } };
}
const SECRET = 'whsk_ag_secret';
async function webhook(base, sid) {
  const raw = JSON.stringify({ data: { id: 'evt_' + crypto.randomBytes(4).toString('hex'), type: 'event', attributes: { type: 'checkout_session.payment.paid', livemode: false, data: { id: sid } } } }), t = Math.floor(Date.now() / 1000);
  const r = await fetch(base + '/api/godshop/webhook/paymongo', { method: 'POST', headers: { 'content-type': 'application/json', 'paymongo-signature': `t=${t},te=${crypto.createHmac('sha256', SECRET).update(`${t}.${raw}`).digest('hex')},li=` }, body: raw });
  return r.status;
}
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
let pm, srv, owner, secret, ctr;
const nextCode = () => S_.totpCode(secret, ++ctr);
async function player(name) { const c = new Client(srv.base); c.name = name; await c.register(name); return c; }
const uidOf = name => srv.db.get('SELECT id FROM users WHERE username = ?', name).id;
const owns = (name, b) => !!(srv.db.get('SELECT owned FROM user_balls WHERE user_id = ? AND ball_id = ?', uidOf(name), b) || {}).owned;
const giveAG = name => srv.db.run("INSERT INTO user_balls (user_id, ball_id, owned, source, unlocked_at) VALUES (?, 'arenagod', 1, 'test', 0) ON CONFLICT(user_id, ball_id) DO UPDATE SET owned = 1", uidOf(name));
const BP = { name: 'Server Arena', theme: 'neon', solids: [[0.5, 0.5, 40]], walls: [[0.4, 0.2, 0.4, 0.42]], wells: [], plats: [[0.5, 0.82, 60, 0]], portals: [], spawns: [[0.1, 0.5], [0.9, 0.5]], hazards: {}, rules: { time: 90 } };
async function ws(c) { const w = await wsConnect(srv.base, '/api/pvp/ws', { cookie: c.cookie, origin: srv.base }); assert.ok(w.send, 'websocket accepted'); await w.next('hello'); return w; }

test.before(async () => {
  pm = fakePaymongo(); await new Promise(r => pm.srv.listen(0, '127.0.0.1', r));
  srv = await startServer({ shop: { secretKey: 'sk_test_fake', webhookSecret: SECRET, methods: ['gcash'], liveConfirmed: false, apiBase: `http://127.0.0.1:${pm.srv.address().port}` } });
  srv.S.pvp.LIMITS.msgsPerSec = 1e6;
  await createOwner(srv.db, { username: 'Boss', password: 'Owner-Pass-9876!' });
  const pending = srv.db.get("SELECT totp_pending FROM users WHERE role = 'owner'").totp_pending;
  ctr = Math.floor(Date.now() / 30000) - 1; assert.ok(confirmTotp(srv.db, S_.totpCode(pending, ctr))); secret = pending;
  owner = new Client(srv.base); assert.equal((await owner.post('/api/auth/login', { username: 'Boss', password: 'Owner-Pass-9876!', code: nextCode() })).status, 200);
  let r = await owner.post('/api/admin/godshop/manual/settings', { enabled: false, accounts: [{ kind: 'maya', name: 'JUAN D.' }] }); const acc = r.data.manual.accounts[0];
  await owner.post('/api/admin/godshop/manual/qr', { account: acc.id, image: PNG });
  await owner.post('/api/admin/godshop/manual/settings', { enabled: true, accounts: [{ id: acc.id, kind: 'maya', name: 'JUAN D.' }] });
});
test.after(async () => { await srv.stop(); pm.srv.close(); });

test('PHP 999: verified checkout only; the ball and its 5 exclusive cosmetics once; never for coins, orbs or events; restore never doubles', async () => {
  const p = await player('ag_buyer');
  assert.equal((await p.post('/api/battle/start', { mode: '1v1', ball: 'arenagod', difficulty: 'easy' })).status, 403, 'locked before buying');
  srv.db.run('UPDATE profiles SET coins = 1e9 WHERE user_id = ?', uidOf('ag_buyer'));
  assert.equal((await p.post('/api/shop/unlock', { ball: 'arenagod' })).status, 400, 'not for coins');
  const ev = await owner.post('/api/admin/events', { name: 'x', ball: 'arenagod', goal: 3, price: 10, start: Date.now(), end: Date.now() + 86400e3 }); assert.equal(ev.status, 400, 'never an event reward');
  const prods = (await p.get('/api/godshop')).data.products; assert.equal(prods.find(x => x.id === 'arenagod').price, 999);
  const co = await p.post('/api/godshop/checkout', { product: 'arenagod' }); assert.equal(co.status, 200);
  const row = srv.db.get('SELECT * FROM shop_purchases WHERE id = ?', co.data.purchaseId); assert.equal(row.amount, 99900);
  assert.equal(await webhook(srv.base, row.provider_ref), 200); assert.equal(owns('ag_buyer', 'arenagod'), false, 'no payment, no ball');
  pm.pay(row.provider_ref, 99900); for (let i = 0; i < 3; i++) assert.equal(await webhook(srv.base, row.provider_ref), 200);
  assert.equal(owns('ag_buyer', 'arenagod'), true);
  const cos = srv.db.all("SELECT cosmetic_id FROM cosmetics_owned WHERE user_id = ? AND source = 'purchase' ORDER BY cosmetic_id", uidOf('ag_buyer')).map(r => r.cosmetic_id);
  assert.deepEqual(cos, ['aura_arenagod', 'hit_arenagod', 'title_battlerealms', 'trail_arenagod', 'win_arenagod']);
  assert.equal(JSON.parse(srv.db.get('SELECT loadout FROM profiles WHERE user_id = ?', uidOf('ag_buyer')).loadout).title, 'title_battlerealms', 'MASTER OF BATTLE REALMS shown right away');
  assert.equal((await p.post('/api/godshop/restore')).status, 200);
  assert.equal(srv.db.get("SELECT COUNT(*) AS n FROM cosmetics_owned WHERE user_id = ? AND cosmetic_id LIKE '%arenagod%'", uidOf('ag_buyer')).n, 4, 'restore does not duplicate');
  assert.equal((await p.post('/api/godshop/checkout', { product: 'arenagod' })).status, 409, 'cannot buy twice');
  assert.equal((await p.post('/api/cosmetics/buy', { id: 'aura_arenagod' })).status, 400, 'its cosmetics are never sold alone');
  srv.db.run('UPDATE profiles SET stats = ? WHERE user_id = ?', JSON.stringify({ battles: 1, wins: 1 }), uidOf('ag_buyer'));
  const lb = (await p.get('/api/leaderboard')).data.list; assert.equal(lb.find(x => x.username === 'ag_buyer').arenaGod, true, 'ranking badge for owners');
  assert.ok(lb.filter(x => x.username !== 'ag_buyer').every(x => !x.arenaGod), 'and nobody else');
});

test('PHP 999 by QR: nothing until the owner approves; one reference once', async () => {
  const p = await player('ag_qr'), acc = (await p.get('/api/godshop')).data.manual.accounts[0];
  const r = await p.post('/api/godshop/manual/submit', { product: 'arenagod', account: acc.id, reference: 'MAYA 7777 1111 9999' }); assert.equal(r.status, 200);
  assert.equal(owns('ag_qr', 'arenagod'), false);
  assert.equal((await owner.post(`/api/admin/godshop/manual/${r.data.purchase.id}/approve`)).status, 200); assert.equal(owns('ag_qr', 'arenagod'), true);
  assert.ok(srv.db.get("SELECT 1 FROM cosmetics_owned WHERE user_id = ? AND cosmetic_id = 'title_battlerealms'", uidOf('ag_qr')));
});

test('arenas: creators’ rights on the server, codes, own-only edits, likes once, ranking, plays, battles in a shared arena', async () => {
  const basic = await player('ar_basic'), ag = await player('ar_owner'); giveAG('ar_owner');
  assert.equal((await basic.post('/api/arenas/save', { bp: { ...BP, theme: 'golden' } })).status, 400, 'exclusive theme refused for a non-owner');
  assert.equal((await basic.post('/api/arenas/save', { bp: { ...BP, solids: Array(6).fill([0.5, 0.25, 30]) } })).status, 400, 'too many pillars for a non-owner');
  let r = await basic.post('/api/arenas/save', { bp: BP }); assert.equal(r.status, 200); const a1 = r.data.arena; assert.match(a1.code, /^[A-Z0-9]{7}$/);
  r = await ag.post('/api/arenas/save', { bp: { ...BP, name: 'Throne', theme: 'golden', solids: Array.from({ length: 8 }, (_, i) => [0.2 + i * 0.08, 0.25, 26]) } }); assert.equal(r.status, 200, JSON.stringify(r.data)); const a2 = r.data.arena;
  assert.equal((await ag.post('/api/arenas/save', { id: a1.id, bp: { ...BP, name: 'stolen' } })).status, 403, 'only the creator edits');
  assert.equal((await ag.post('/api/arenas/delete', { id: a1.id })).status, 403, 'only the creator deletes');
  r = await basic.post('/api/arenas/save', { id: a1.id, bp: { ...BP, name: 'Renamed' } }); assert.equal(r.data.arena.name, 'Renamed'); assert.equal(r.data.arena.code, a1.code, 'same code after an edit');
  assert.equal((await ag.get('/api/arenas/code/' + a1.code.toLowerCase())).data.arena.author, 'ar_basic');
  assert.equal((await basic.post('/api/arenas/like', { code: a1.code })).status, 400, 'no liking your own');
  for (let i = 0; i < 3; i++) assert.equal((await ag.post('/api/arenas/like', { code: a1.code })).status, 200);
  assert.equal(srv.db.get('SELECT likes FROM arena_blueprints WHERE id = ?', a1.id).likes, 1, 'one like per player');
  const t = await basic.post('/api/battle/start', { mode: '1v1', ball: 'fire', difficulty: 'easy', arenaCode: a2.code }); assert.equal(t.status, 200);
  assert.equal(t.data.ticket.opts.blueprint.name, 'Throne'); assert.equal(t.data.ticket.opts.blueprint.solids.length, 8);
  assert.equal(srv.db.get('SELECT plays FROM arena_blueprints WHERE id = ?', a2.id).plays, 1);
  const f = await basic.post('/api/battle/finish', { id: t.data.ticket.id, inputs: [] }); assert.equal(f.status, 200, 'verified by the server like any battle');
  assert.equal((await basic.post('/api/battle/start', { mode: '1v1', ball: 'fire', difficulty: 'easy', blueprint: { ...BP, theme: 'realm' } })).status, 400, 'an unsaved test arena is validated with the same rights');
  assert.equal((await basic.post('/api/battle/start', { mode: '1v1', ball: 'fire', difficulty: 'easy', blueprint: BP })).status, 200);
  const top = (await basic.get('/api/arenas/top')).data.arenas; assert.ok(top.length >= 2 && top[0].score >= top[1].score);
  const me = (await basic.get('/api/arenas/me')).data; assert.equal(me.rights.owner, false); assert.equal(me.maxSaved, 5); assert.ok(me.themes.find(x => x.id === 'golden').usable === false);
  assert.equal((await ag.get('/api/arenas/me')).data.rights.owner, true);
  assert.equal((await basic.post('/api/arenas/delete', { id: a1.id })).status, 200); assert.equal((await ag.get('/api/arenas/code/' + a1.code)).status, 404, 'a deleted code stops working');
});

test('Secret Dimension: 5 verified custom-arena wins unlock its theme (counted by the server only)', async () => {
  const p = await player('ar_secret'), uid = uidOf('ar_secret');
  assert.equal((await p.post('/api/arenas/save', { bp: { ...BP, theme: 'secret' } })).status, 400);
  const T = { opts: { blueprint: core.validateBlueprint(BP, { owner: true }).bp } };
  for (let i = 0; i < 4; i++) srv.db.tx(() => srv.S.arena10.afterBattle(uid, T, { win: true }));
  assert.equal(srv.db.tx(() => srv.S.arena10.afterBattle(uid, T, { win: false })), null, 'losses do not count');
  const last = srv.db.tx(() => srv.S.arena10.afterBattle(uid, T, { win: true })); assert.equal(last.secretUnlocked, true);
  assert.equal((await p.post('/api/arenas/save', { bp: { ...BP, theme: 'secret' } })).status, 200);
});

/* ---- online helpers: every player sends empty frames until the match ends ---- */
async function playOut(P, st) {
  core.setCatalog(st[0].catalog);
  const sim = core.simulateTicket(st[0].ticket, [], 40000 * K); assert.ok(sim.ok, 'the match ends');
  const last = Math.ceil(sim.step / K) + st[0].delay + 1;
  for (let b0 = st[0].delay; b0 <= last; b0 += 50) {
    const b1 = Math.min(last, b0 + 49);
    for (const p of P) for (let b = b0; b <= b1; b++) p.send({ t: 'f', b, a: [] });
    for (const p of P) { const seen = new Set(); if (P.length > 1) await p.next(m => { if (m.t === 'f' && m.b === b1) seen.add(m.s); return seen.size === P.length - 1; }, 10000); p.msgs = p.msgs.filter(m => m.t !== 'f'); }
  }
  P.forEach(p => p.send({ t: 'end', step: sim.step }));
  const res = await Promise.all(P.map(p => p.next('result', 30000)));
  for (const r of res) assert.equal(r.step, sim.step, 'server result = local replay');
  return { res, sim };
}

test('rooms: only Arena God owners host custom / invite-only / raid rooms; invite-only enforced; the host starts; spectators watch read-only', async () => {
  const H = await player('room_host'), F = await player('room_friend'), X = await player('room_stranger'), V = await player('room_viewer');
  giveAG('room_host');
  const code = (await H.post('/api/arenas/save', { bp: BP })).data.arena.code;
  const [h, f, x, v] = [await ws(H), await ws(F), await ws(X), await ws(V)];
  x.send({ t: 'host', mode: 'duel', ball: 'fire', arenaCode: code }); assert.match((await x.next('error')).msg, /ARENA GOD/);
  x.send({ t: 'host', mode: 'raid', ball: 'fire' }); assert.match((await x.next('error')).msg, /ARENA GOD/);
  h.send({ t: 'host', mode: 'duel', ball: 'arenagod', arenaCode: code, invite: ['room_friend'], spectators: true });
  const room = (await h.next('room')).room; assert.equal(room.custom.code, code); assert.equal(room.inviteOnly, true); assert.equal(room.spectators, true); assert.equal(room.manual, true);
  x.send({ t: 'join', code: room.code, ball: 'fire' }); assert.match((await x.next('error')).msg, /invite-only/);
  f.send({ t: 'join', code: room.code, ball: 'ice' }); await h.next(m => m.t === 'room' && m.room.members.length === 2);
  assert.ok(!h.msgs.some(m => m.t === 'start'), 'a custom-arena room waits for the host');
  f.send({ t: 'go' }); assert.match((await f.next('error')).msg, /host/);
  h.send({ t: 'go' }); const st = await Promise.all([h.next('start'), f.next('start')]);
  assert.equal(st[0].ticket.opts.blueprint.name, 'Server Arena'); assert.equal(st[0].ranked, false);
  v.send({ t: 'spectate', code: 'ZZZZZ' }); assert.match((await v.next('error')).msg, /No match/);
  v.send({ t: 'spectate', code: room.code }); const sp = await v.next('spec');
  assert.equal(JSON.stringify(sp.ticket), JSON.stringify(st[0].ticket)); assert.ok(Array.isArray(sp.log));
  v.send({ t: 'f', b: st[0].delay, a: [[0, 'u', 0]] });                    // a spectator's frame is simply ignored
  const { sim } = await playOut([h, f].sort((a, b) => st[[h, f].indexOf(a)].slot - st[[h, f].indexOf(b)].slot), st);
  const end = await v.next('spec_end', 30000); assert.equal(end.step, sim.step, 'the spectator saw the same match');
  assert.ok(v.msgs.length >= 0 && srv.db.get("SELECT COUNT(*) AS n FROM pvp_matches WHERE status = 'done'").n >= 1);
  for (const c of [h, f, x, v]) c.close();
});

test('Dimensional Invitation: owners only, with the Arena God ball; the other player declines or accepts; after the duel both are back', async () => {
  const A = await player('chal_owner'), Bp = await player('chal_target'), N = await player('chal_noowner'); giveAG('chal_owner');
  const [a, b, n] = [await ws(A), await ws(Bp), await ws(N)];
  n.send({ t: 'challenge', to: 'chal_target', ball: 'fire' }); assert.match((await n.next('error')).msg, /ARENA GOD/);
  a.send({ t: 'challenge', to: 'chal_target', ball: 'fire' }); assert.match((await a.next('error')).msg, /ARENA GOD BALL/);
  a.send({ t: 'challenge', to: 'nobody_here', ball: 'arenagod' }); assert.match((await a.next('error')).msg, /not online/);
  a.send({ t: 'challenge', to: 'chal_target', ball: 'arenagod' }); const inv = await b.next('challenged'); await a.next('challenge_sent');
  assert.equal(inv.from, 'chal_owner'); assert.ok(!b.msgs.some(m => m.t === 'start'), 'nothing starts by itself');
  b.send({ t: 'challenge_reply', id: inv.id, accept: false });
  assert.equal((await a.next('challenge_closed')).why, 'declined'); assert.equal(srv.db.get('SELECT status FROM arena_challenges WHERE id = ?', inv.id).status, 'declined');
  a.send({ t: 'challenge', to: 'chal_target', ball: 'arenagod' }); const inv2 = await b.next('challenged');
  b.send({ t: 'challenge_reply', id: inv2.id, accept: true, ball: 'ice' });
  const st = await Promise.all([a.next('start'), b.next('start')]); assert.equal(st[0].mode, 'duel'); assert.equal(st[0].ranked, false);
  assert.equal(srv.db.get('SELECT status FROM arena_challenges WHERE id = ?', inv2.id).status, 'accepted');
  const order = [a, b].sort((x, y) => st[[a, b].indexOf(x)].slot - st[[a, b].indexOf(y)].slot);
  const { res } = await playOut(order, st); for (const r of res) assert.equal(r.rpDelta || 0, 0, 'friendly');
  a.send({ t: 'challenge', to: 'chal_target', ball: 'arenagod' }); await b.next('challenged');      // both are back in the lobby and can be invited again
  for (const c of [a, b, n]) c.close();
});

test('ARENA BOSS RAID: owners open it; up to 4 friends on one team against a single boss seat', async () => {
  const H = await player('raid_host'), F1 = await player('raid_f1'), F2 = await player('raid_f2'); giveAG('raid_host');
  const [h, f1, f2] = [await ws(H), await ws(F1), await ws(F2)];
  h.send({ t: 'host', mode: 'raid', ball: 'arenagod' }); const room = (await h.next('room')).room; assert.equal(room.cap, 4); assert.equal(room.manual, true);
  f1.send({ t: 'join', code: room.code, ball: 'fire' }); f2.send({ t: 'join', code: room.code, ball: 'ice' });
  await h.next(m => m.t === 'room' && m.room.members.length === 3);
  h.send({ t: 'go' }); const st = await Promise.all([h, f1, f2].map(c => c.next('start')));
  const T = st[0].ticket; assert.equal(T.teams.length, 2); assert.equal(T.teams[1].length, 1); assert.equal(T.teams[1][0].boss, true); assert.equal(T.teams[0].length, 3);
  for (const c of [h, f1, f2]) { c.send({ t: 'quit' }); c.close(); }
});

test('migration 012: adds the arena tables only, after a backup — old rows kept exactly', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nbb-ag-')), file = path.join(dir, 'game.db'), mig = path.join(__dirname, '..', 'migrations'), part = path.join(dir, 'm');
  fs.mkdirSync(part); for (const f of fs.readdirSync(mig).filter(f => parseInt(f, 10) <= 11)) fs.copyFileSync(path.join(mig, f), path.join(part, f));
  let db = new DB(file); db.migrate(part);
  db.run('INSERT INTO users (username, pass_hash, created_at) VALUES (?, ?, 0)', 'old', 'x'); const id = db.get("SELECT id FROM users WHERE username = 'old'").id;
  db.run("INSERT INTO user_balls (user_id, ball_id, owned, level) VALUES (?, 'voidbelow', 1, 12)", id);
  db.run("INSERT INTO coin_purchases (id, user_id, ball_id, coins, coins_before, coins_after, created_at) VALUES ('cp', ?, 'voidbelow', 50000, 60000, 10000, 0)", id);
  const before = JSON.stringify([db.all('SELECT * FROM user_balls'), db.all('SELECT * FROM coin_purchases')]);
  db.close(); db = new DB(file);
  assert.equal(db.migrate(mig)[0], '012_arenas.sql'); assert.ok(db.lastBackup && fs.existsSync(db.lastBackup));
  assert.equal(JSON.stringify([db.all('SELECT * FROM user_balls'), db.all('SELECT * FROM coin_purchases')]), before);
  for (const t of ['arena_blueprints', 'arena_likes', 'arena_challenges']) assert.ok(db.get("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", t));
  db.close(); fs.rmSync(dir, { recursive: true, force: true });
});
