'use strict';
/**
 * 2.10.0 THE ARENA GOD BALL and CUSTOM ARENAS — the battle side (the same core the browser and the server run):
 * all five abilities in all three forms, the final-form-only ability, the passive, both ultimates, the three forms,
 * the Dimensional Invitation (accept / decline, isolation, return), Beyond the Arena (still hittable, safe landing),
 * Name Erasure (the picture only), Realm Collapse (real temporary pillars), Reality Arena Rewrite (the original arena
 * comes back exactly), blueprint validation and custom arenas (collision, spawns, countdown, time rule, guardian,
 * determinism), and the older arenas unchanged.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCore } = require('../core');

const core = loadCore(); core.setCatalog(null);
const STEP = core.STEP, full = Object.fromEntries(core.TREE.map(n => [n.id, 1]));
const run = (B, s) => { for (let i = 0; i < s * 240 && !B.result; i++) B.step(STEP); };
const J = x => JSON.stringify(x);
function lab(ball, o = {}) {
  const T = core.createTicket({ mode: o.mode || '1v1', ball, enemy: o.enemy || 'fire', difficulty: 'normal', blueprint: o.blueprint, arena: o.arena }, { level: 30, evo: 3, up: {}, tree: full, wins: 999 }, () => 0.5);
  T.seed = o.seed || 7; if (o.form != null) T.teams[0][0].startForm = o.form;
  const B = new core.Battle(core.buildBattleConfig(T, { headless: true }));
  const me = B.player, foe = B.fighters.find(f => f.team !== me.team);
  if (!o.keepAi) { me.ai = null; if (foe) foe.ai = null; }
  me.st.invuln = 0; if (foe) foe.st.invuln = 0;
  return { B, T, me, foe };
}
const skillOf = (me, type) => me.skills.find(s => s.type === type);
const cast = (me, type) => { const sk = skillOf(me, type); sk.cdLeft = 0; me.gcd = 0; me.casting = 0; return core.useSkill(me, sk); };
const hold = (f, x, y) => { f.x = x; f.y = y; f.vx = f.vy = 0; };
const BP = { name: 'Test Arena', theme: 'neon', solids: [[0.5, 0.5, 40], [0.3, 0.3, 30]], walls: [[0.42, 0.2, 0.42, 0.42]], wells: [[0.7, 0.5, 90, 1]], plats: [[0.5, 0.82, 60, 1]], portals: [[0.2, 0.2, 0.8, 0.8]], spawns: [[0.1, 0.5], [0.9, 0.5]], hazards: { rift: true }, rules: { time: 60, guardian: true } };

test('THE ARENA GOD BALL: Transcendent Exclusive, PHP 999, 5 abilities + a final-form ability, 3 forms, two ultimates', () => {
  const b = core.getBall('arenagod');
  assert.ok(b && b.paid && !b.free && !b.premium && !b.edition && b.godBall && b.exclusive10);
  assert.equal(b.rarity, 'Transcendent Exclusive'); assert.equal(b.pricePhp, 999); assert.equal(b.slotCap, 7);
  assert.equal(J(b.skills.map(s => s.name)), J(['ARENA CREATION', 'DIMENSIONAL INVITATION', 'BEYOND THE ARENA', 'NAME ERASURE', 'REALM COLLAPSE', 'REALITY ARENA REWRITE']));
  assert.equal(b.skills[5].formOnly, 2); for (const s of b.skills) assert.equal(core.SKILL_TYPES[s.type].forms.length, 3);
  assert.equal(J(b.forms.map(f => f.name)), J(['ARENA OVERLORD', 'DIMENSIONAL EMPEROR', 'THE ABSOLUTE ARENA GOD']));
  assert.equal(b.ult.name, 'THE INFINITE BATTLEFIELD'); assert.equal(b.finalUlt.name, 'THE LAST ARENA STANDING'); assert.equal(b.passiveInfo.name, 'OWNER OF ALL ARENAS');
  assert.equal(J(b.purchaseCosmetics), J(['title_battlerealms', 'aura_arenagod', 'trail_arenagod', 'hit_arenagod', 'win_arenagod']));
  for (const id of b.purchaseCosmetics) assert.ok(core.COSMETICS.find(c => c.id === id && c.exclusive === 'arenagod'), id);
  assert.ok(core.RARITIES.includes('Transcendent Exclusive') && core.RARITY_INFO['Transcendent Exclusive']);
});

test('every ability works in every form; Reality Arena Rewrite only in THE ABSOLUTE ARENA GOD; the ultimates and transformations', () => {
  const failed = [];
  for (const form of [0, 1, 2]) {
    try {
      const { B, me, foe } = lab('arenagod', { form, seed: 30 + form }); run(B, 0.3);
      for (const sk of me.skills) {
        for (const d of B.agDuels || []) d.t = d.dur;                       // close an open duel first (an ability is not usable from inside one)
        run(B, 0.05); hold(foe, me.x + 230, me.y); me.target = foe; me.sx.flying = false; me.sx.flyT = 0; me.airborne = false; me.noCollide = false;
        const fp = () => J([Math.round(foe.hp), B.projs.length, B.zones.length, B.timers.length, (B.walls26 || []).length, (B.agSolids || []).length, me.sx.flying ? 1 : 0, foe.sx ? Object.keys(foe.sx).length : 0, B.rz29 ? 1 : 0]), before = fp();
        const ok = cast(me, sk.type);
        if (sk.formOnly != null && form < sk.formOnly) { assert.equal(ok, false, `${sk.name} is locked before the final form`); continue; }
        assert.notEqual(ok, false, `${sk.name} (form ${form}) can be used`); assert.notEqual(fp(), before, `${sk.name} (form ${form}) does something`);
        run(B, 2.5); for (const f of B.fighters) assert.ok(Number.isFinite(f.hp) && Number.isFinite(f.x) && Number.isFinite(f.y));
      }
      run(B, 9); const type = me.ult.type; me.ultMeter = 100; assert.ok(core.useUltimate(me)); run(B, 7);
      assert.equal(type, form === 2 ? 'ag_laststand' : 'ag_infinite');
      assert.ok(!me.airborne && !me.ultAir, 'it lands after the ultimate');
    } catch (e) { failed.push(`form ${form}: ${e.message}`); }
  }
  assert.deepEqual(failed, []);
  const { B, me } = lab('arenagod'); run(B, 0.2); me.ultMeter = 100; core.useUltimate(me); run(B, 6); assert.equal(me.form, 1); me.ultMeter = 100; core.useUltimate(me); run(B, 7); assert.equal(me.form, 2);
});

test('passive OWNER OF ALL ARENAS: energy capped at 100; from 50 a surge; at 100 one empowered arena skill, then it resets', () => {
  const { B, me, foe } = lab('arenagod'); run(B, 0.2);
  me.sx.agE = 99; for (let i = 0; i < 20; i++) { core.dealDamage(me, foe, 1, { kind: 'skill' }); run(B, 0.2); }
  assert.equal(me.sx.agE, 100, 'never above 100');
  hold(foe, me.x + 200, me.y); cast(me, 'ag_collapse'); assert.equal(me.sx.agE, 0, 'used once, then the meter starts again'); run(B, 1.2);
  assert.ok(me.sx.agE > 0 && me.sx.agE < 50);
});

test('Dimensional Invitation: leaving the circle declines (cooldown partly refunded); staying enters an isolated duel; both return', () => {
  { const { B, me, foe } = lab('arenagod'); run(B, 0.2); hold(foe, me.x + 250, me.y); cast(me, 'ag_invite'); const sk = skillOf(me, 'ag_invite'), cd0 = sk.cdLeft;
    run(B, 0.3); hold(foe, foe.x > 700 ? foe.x - 420 : foe.x + 420, foe.y); run(B, 0.8);
    assert.ok(!(B.agDuels || []).length && (foe.dim || 0) === 0, 'declined: no duel'); assert.ok(sk.cdLeft < cd0 * 0.7, 'part of the cooldown came back'); }
  { const { B, me, foe } = lab('arenagod', { mode: '2v2' }); run(B, 0.2); const others = B.fighters.filter(f => f !== me && f !== foe);
    hold(foe, me.x + 250, me.y); const x0 = foe.x, y0 = foe.y, mx = me.x, my = me.y; cast(me, 'ag_invite');
    for (let i = 0; i < 240 * 1.05; i++) { hold(foe, x0, y0); B.step(STEP); }
    assert.equal(B.agDuels.length, 1); const d = B.agDuels[0]; assert.ok(me.dim === d.id && foe.dim === d.id, 'both in the duel dimension');
    assert.ok(others.every(o => (o.dim || 0) === 0), 'nobody else is moved');
    assert.ok(!me.enemies().some(e => others.includes(e)), 'isolated: the others cannot be reached from inside');
    const h0 = others.map(o => o.hp); for (const o of others) core.dealDamage(me, o, 50, { kind: 'skill' }); assert.equal(J(others.map(o => o.hp)), J(h0));
    for (let i = 0; i < 240 * 5 && B.agDuels.length; i++) B.step(STEP); assert.equal(B.agDuels.length, 0); assert.ok(me.dim === 0 && foe.dim === 0, 'both returned');
    assert.ok(Math.hypot(foe.x - x0, foe.y - y0) < 120, 'returned near where it was'); }
  { const { B, me, foe } = lab('arenagod', { mode: 'boss' }); run(B, 0.2); assert.ok(foe.boss); hold(foe, me.x + 250, me.y); assert.equal(cast(me, 'ag_invite'), false, 'a boss is never invited'); }
});

test('walls belong to the dimension they were raised in: a ball in a duel dimension is never pushed by a main-arena wall', () => {
  const { B, me, foe } = lab('arenagod'); run(B, 0.2); hold(foe, me.x + 150, me.y); cast(me, 'ag_create'); run(B, 0.7);
  const w = (B.walls26 || []).find(x => x.owner === me); assert.ok(w, 'Arena Creation raised its walls'); assert.equal(w.dim, 0);
  const mx = (w.x1 + w.x2) / 2, my = (w.y1 + w.y2) / 2;
  foe.dim = 9; hold(foe, mx, my); B.step(STEP); assert.ok(Math.hypot(foe.x - mx, foe.y - my) < 1, 'another dimension passes through');
  foe.dim = 0; hold(foe, mx, my); B.step(STEP); assert.ok(Math.hypot(foe.x - mx, foe.y - my) > 5, 'the same wall still blocks a ball in its own dimension');
});
test('Beyond the Arena: it flies over balls and walls but shots still hit it (10% harder); it lands safely inside the arena', () => {
  const { B, me, foe } = lab('arenagod', { blueprint: BP }); run(B, 3.2); hold(foe, me.x + 300, me.y);
  cast(me, 'ag_beyond'); assert.ok(me.airborne && me.noCollide && me.sx.flying);
  const h0 = me.hp; core.dealDamage(foe, me, 20, { kind: 'skill', noCrit: true, noDef: true }); const hit = h0 - me.hp; assert.ok(hit > 0, 'still hittable');
  run(B, 4.2); assert.ok(!me.airborne && !me.sx.flying); const h1 = me.hp; core.dealDamage(foe, me, 20, { kind: 'skill', noCrit: true, noDef: true });
  assert.ok(Math.abs(hit - (h1 - me.hp) * 1.1) < 0.01, 'airborne hits were exactly 10% harder');
  assert.ok(me.x >= core.ARENA.x && me.x <= core.ARENA.r && me.y >= core.ARENA.y && me.y <= core.ARENA.b, 'inside the arena');
  assert.ok(core.rzFree(me.x, me.y, me.r), 'not inside a pillar');
});

test('Name Erasure changes only the nameplate in this battle: the name, tag and ticket stay; the ultimate meter stops for a while', () => {
  const { B, T, me, foe } = lab('arenagod'); run(B, 0.2); const name0 = foe.name, tag0 = foe.tag, ticket0 = J(T);
  foe.ultMeter = 40; cast(me, 'ag_erase'); assert.ok(foe.sx.eraseT > 0);
  for (let i = 0; i < 10; i++) { core.dealDamage(me, foe, 10, { kind: 'skill' }); run(B, 0.1); }
  assert.equal(foe.ultMeter, 40, 'no ultimate charge while erased'); assert.equal(foe.name, name0); assert.equal(foe.tag, tag0); assert.equal(J(T), ticket0, 'nothing outside the battle changes');
  run(B, 5); assert.ok(!(foe.sx.eraseT > 0)); core.dealDamage(me, foe, 10, { kind: 'skill' }); assert.ok(foe.ultMeter > 40, 'restored');
  { const L2 = lab('arenagod', { enemy: 'absoluteabove' }); run(L2.B, 0.2); L2.foe.sx.immT = 3; cast(L2.me, 'ag_erase'); assert.ok(!(L2.foe.sx.eraseT > 0), 'Absolute Immunity blocks Name Erasure'); }
});

test('Realm Collapse: marked first; its pillars really block balls and shots, then disappear', () => {
  const { B, me, foe } = lab('arenagod'); run(B, 0.2); hold(foe, me.x + 300, me.y); cast(me, 'ag_collapse');
  assert.ok(!(B.agSolids || []).length, 'nothing before the warning ends'); run(B, 1.05); assert.ok(B.agSolids.length >= 2);
  const s = B.agSolids[0]; me.x = s.x + 3; me.y = s.y; B.step(STEP); assert.ok(Math.hypot(me.x - s.x, me.y - s.y) >= s.r + me.r - 0.5, 'pushed out of a pillar');
  B.projs.push({ owner: foe, team: foe.team, x: s.x + s.r + 3, y: s.y, vx: -500, vy: 0, speed: 500, r: 8, dmg: 7, col: '#fff', life: 2 }); run(B, 0.08); assert.ok(!B.projs.some(p => p.dmg === 7), 'shot stopped');
  run(B, 6); assert.equal(B.agSolids.length, 0, 'gone after its time');
});

test('Reality Arena Rewrite: a temporary arena for 8 s, then the ORIGINAL arena object comes back exactly (classic and custom)', () => {
  for (const o of [{}, { blueprint: BP }]) {
    const { B, me } = lab('arenagod', { form: 2, ...o }); run(B, 3.2); const orig = B.rz29, origJson = J(orig && { solids: orig.solids, walls: orig.walls, wells: orig.wells });
    assert.notEqual(cast(me, 'ag_rewrite'), false); assert.ok(B.rz29 && B.rz29.temp && B.rz29 !== orig);
    assert.equal(cast(me, 'ag_rewrite'), false, 'never stacked');
    run(B, 8.2); assert.equal(B.rz29, orig, 'the same arena as before'); assert.equal(J(orig && { solids: orig.solids, walls: orig.walls, wells: orig.wells }), origJson, 'unchanged');
  }
});

test('blueprints: limits, exclusive and secret themes, free spawn points; the same rules everywhere', () => {
  const v = core.validateBlueprint(BP, { owner: true }); assert.ok(v.ok, v.errors.join()); assert.equal(v.bp.rules.time, 60);
  const basic = core.validateBlueprint({ ...BP, theme: 'golden', solids: Array(6).fill([0.5, 0.2, 30]) }, { owner: false });
  assert.ok(!basic.ok && basic.errors.some(e => /Arena God theme/.test(e)) && basic.errors.some(e => /max 4/.test(e)));
  assert.ok(!core.validateBlueprint({ ...BP, theme: 'secret' }, { owner: true, secret: false }).ok, 'the secret theme needs the challenge');
  assert.ok(core.validateBlueprint({ ...BP, theme: 'secret' }, { owner: true, secret: true }).ok);
  const nine = core.validateBlueprint({ ...BP, solids: Array.from({ length: 9 }, (_, i) => [0.1 + i * 0.09, 0.3, 30]) }, { owner: true }); assert.ok(!nine.ok && nine.bp.solids.length === 8, 'owners: at most 8 pillars');
  const big = core.validateBlueprint({ ...BP, walls: [], solids: [[0.5, 0.5, 70], [0.3, 0.5, 70], [0.7, 0.5, 70], [0.5, 0.2, 70], [0.5, 0.8, 70], [0.2, 0.2, 70], [0.8, 0.8, 70], [0.2, 0.8, 70]] }, { owner: true });
  assert.ok(big.ok && big.bp.spawns.every(s => big.bp.solids.every(o => Math.hypot((s[0] - o[0]) * core.ARENA.w, (s[1] - o[1]) * core.ARENA.h) > o[2] + 40)), 'even a crowded arena keeps free spawns');
  const sp = core.validateBlueprint({ ...BP, spawns: [[0.5, 0.5]] }, { owner: true }); assert.ok(sp.bp.spawns.length >= 2 && !sp.bp.spawns.some(s => s[0] === 0.5 && s[1] === 0.5), 'a spawn on a pillar is moved to free ground');
  const junk = core.validateBlueprint({ name: '<script>x</script>'.repeat(5), solids: [['a', null, 999]], rules: { time: 99999 } }, { owner: false });
  assert.ok(!/[<>]/.test(junk.bp.name) && junk.bp.name.length <= 24 && junk.bp.rules.time === 300 && junk.bp.solids[0][2] === 70);
});

test('custom arenas in battle: walls and pillars block, spawns are free, 3-2-1 countdown, the time rule, guardian orbs, deterministic', () => {
  const { B, T, me, foe } = lab('fire', { enemy: 'ice', blueprint: BP, keepAi: true });
  assert.ok(B.rz29 && B.rz29.custom && B.rz29.walls.length === 1 && B.rz29.guardians.length === 2);
  for (const f of B.fighters) assert.ok(core.rzFree(f.x, f.y, f.r));
  const p0 = [me.x, me.y]; run(B, 2); assert.equal(J([Math.round(me.x), Math.round(me.y)]), J(p0.map(Math.round)), 'held during the countdown');
  const sk = me.skills[0]; sk.cdLeft = 0; me.gcd = 0; assert.equal(core.useSkill(me, sk), false, 'no abilities during the countdown');
  run(B, 1.5); assert.ok(core.buildBattleConfig(T, { headless: true }).sdT === 60);
  const w = B.rz29.walls[0]; me.x = (w.x1 + w.x2) / 2 + 3; me.y = (w.y1 + w.y2) / 2; me.vx = -200; B.step(STEP); assert.ok(Math.abs(me.x - (w.x1 + w.x2) / 2) >= me.r, 'a wall blocks');
  const r1 = core.simulateTicket(T, []), r2 = core.simulateTicket(T, []); assert.equal(J(r1), J(r2));
  const c = lab('fire', { enemy: 'ice' }); assert.ok(!c.B.rz29, 'the classic arena is untouched');
  const z = lab('fire', { enemy: 'ice', arena: 'collision' }); assert.ok(z.B.rz29 && !z.B.rz29.custom && z.B.rz29.solids.length === 5, 'the Reality Collision Zone is untouched');
});

test('online tickets: a custom arena and a raid boss seat run the same everywhere; the 2.9.0 notebook / clash inputs are valid online', () => {
  const seat = (ball, team) => ({ ball, level: 20, evo: 1, up: {}, tree: full, name: ball, team });
  const T = core.createPvpTicket([seat('arenagod', 0), seat('fire', 0), { ai: true, boss: true, ball: 'ancientgod', level: 25, evo: 1, up: {}, tree: full, name: 'RAID BOSS', team: 1 }], 77, 'raid', { blueprint: BP });
  assert.ok(T.opts.blueprint && T.teams[1].length === 1 && T.teams[1][0].boss && T.teams[0].length === 2);
  const a = core.simulateTicket(T, [], 240 * 60 * 3), b = core.simulateTicket(T, [], 240 * 60 * 3); assert.equal(J(a), J(b));
  assert.equal(J(core.cleanPvpActions([[0, 't', 2], [1, 'c', 0], [2, 'k', 5]])), J([[0, 't', 2], [1, 'c', 0], [2, 'k', 5]]));
  assert.ok(core.PVP_MODES.raid && core.PVP_MODES.raid.roomOnly && !core.PVP_MODES.raid.ranked);
});
