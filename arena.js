/* =====================================================================
   NEON BALL BATTLE 2.10.0 — THE ARENA GOD BALL • THE MASTER OF BATTLE REALMS (TRANSCENDENT EXCLUSIVE, PHP 999)
   + CUSTOM ARENAS (blueprints with real collision, themes, rules, countdown, guardian orbs, a secret dimension)

   Loaded after reality.js in the browser AND on the game server, so every battle — including custom arenas and the
   Arena God's dimensions — is deterministic and verified by the server's own re-simulation.
   Battle logic only uses the seeded RNG (rand / dcos / dsin / datan2); Math.random is for visuals only.
   Ownership (PHP 999), arena saving, sharing, rooms and challenges are decided by the server only.
   ===================================================================== */
const AG = {
  id: 'arenagod', PRICE_PHP: 999, RARITY: 'Transcendent Exclusive', TITLE: 'THE MASTER OF BATTLE REALMS',
  PURPLE: '#9c4dff', VIOLET: '#d1b3ff', GOLD: '#ffd54f', WHITE: '#fff8e1', BLACK: '#07030f', COSMIC: '#3d1a78',
  CREATE: { warn: 0.6, r: [230, 250, 270], dur: [4, 5, 6], sides: 12, wall: 16 },
  INVITE: { warn: 1.0, r: 125, dur: [4, 5, 6], refund: 0.4, imm: 10 },
  FLY: { dur: [3, 3.5, 4], trail: 0.2, exposed: 0.1, speed: 1.35, land: [150, 170, 190], warn: 0.5 },
  ERASE: { dur: [4, 5, 6], imm: 8 },
  COLLAPSE: { warn: 1.0, pillars: [2, 3, 4], life: [4, 5, 6], r: 34 },
  REWRITE: { dur: 8 },
  ENERGY: { hit: 2, arena: 8, duel: 4, surge: 50 },
  POWER: 3.1,                // kit damage multiplier (measured: see docs/QA-2.10.0.md)
};
/* the new rarity (above God Tier for display; never a stat bonus by itself) */
if (!RARITIES.includes(AG.RARITY)) RARITIES.splice(RARITIES.indexOf('Admin Exclusive'), 0, AG.RARITY);
RARITY_INFO[AG.RARITY] = { col: '#c49bff', price: 0 };
if (typeof SLOT_CAP === 'object') SLOT_CAP[AG.RARITY] = 7;           // 5 abilities + the final-form ability + the ultimate
const isAG = f => !!(f && f.baseDef && f.baseDef.id === AG.id && !f.isClone);
const agLord = f => (f && f.minion && f.owner) ? f.owner : f;

/* ---------------- sounds (original synthesis) ---------------- */
function agSound(kind, i = 0) {
  if (FX.off || typeof Sound === 'undefined' || !Sound.ctx || !Sound.tone || !SAVE || !SAVE.settings || SAVE.settings.sfx <= 0) return;
  try {
    const T = (f, d, w, v, s, dl) => Sound.tone(f, d, w, v, s, dl), N = (d, v, f, q, dl) => Sound.noiseHit(d, v, f, q, dl);
    switch (kind) {
      case 'raise': T(98, 0.9, 'sawtooth', 0.1, 2); [392, 523, 659].forEach((f, k) => T(f, 0.4, 'triangle', 0.05, 1, 0.3 + k * 0.08)); N(0.5, 0.1, 900, 0.8, 0.2); break;
      case 'gate': T(220, 0.6, 'sine', 0.08, 2.5); T(440, 0.5, 'triangle', 0.05, 0.6, 0.1); break;
      case 'invite': [659, 784, 988].forEach((f, k) => T(f, 0.25, 'square', 0.04, 1, k * 0.09)); break;
      case 'declined': T(330, 0.3, 'triangle', 0.06, 0.6); break;
      case 'fly': T(130, 1.0, 'sine', 0.1, 3.5); N(0.8, 0.08, 3000, 1.5); break;
      case 'land': T(40, 0.8, 'sawtooth', 0.2, 0.4); N(0.6, 0.25, 300, 0.5); break;
      case 'erase': for (let k = 0; k < 6; k++) N(0.05, 0.07, 5000 - k * 500, 3, k * 0.05); T(880, 0.4, 'sine', 0.05, 0.3, 0.3); break;
      case 'collapse': T(55, 1.0, 'sawtooth', 0.16, 0.6); [784, 587, 392].forEach((f, k) => T(f, 0.3, 'triangle', 0.05, 1, 0.2 + k * 0.1)); break;
      case 'rewrite': [1, 1.5, 2, 3].forEach((m, k) => T(196 * m, 1.2, 'triangle', 0.06, 1.01, k * 0.12)); T(49, 2.2, 'sine', 0.26, 0.6); N(1.4, 0.2, 500, 0.5); break;
      case 'ult': T(33, 2.8, 'sine', 0.28, 0.6); [1, 1.25, 1.5, 2, 2.5, 3].forEach((m, k) => T(196 * m, 1.4, 'triangle', 0.05, 1, 0.2 + k * 0.14)); N(2.2, 0.22, 240, 0.4); break;
      case 'transform': [1, 1.5, 2, 2.5, 3, 4].forEach((m, k) => T(98 * m * (1 + i * 0.25), 0.9, 'triangle', 0.06, 1.01, k * 0.09)); T(49, 1.8, 'sine', 0.3, 0.55); N(1.2, 0.2, 400, 0.5); break;
      case 'count': T(i ? 1046 : 523, i ? 0.5 : 0.15, 'square', 0.06, 1); break;
    }
  } catch (e) { /* audio is optional */ }
}

/* =================== CUSTOM ARENAS (blueprints) =================== */
/* A blueprint is plain JSON in arena coordinates 0..1 (so it fits any screen) and it is validated the same way in the
   browser and on the server. The built arena has real collision: solid pillars and walls block balls and non-ultimate
   shots, wells pull or push, platforms speed balls up, portals carry balls, spawns are always on free ground. */
const ARENA_THEMES = {
  cosmic: { name: 'Cosmic Realm', a: '#140630', b: '#2b0f5a', line: '#b388ff', solid: '#7c4dff', glow: '#d1b3ff' },
  neon: { name: 'Neon Grid', a: '#03121f', b: '#06283d', line: '#00e5ff', solid: '#1de9b6', glow: '#84ffff' },
  crimson: { name: 'Crimson Colosseum', a: '#1a0408', b: '#3a0812', line: '#ff5252', solid: '#b71c1c', glow: '#ff8a80' },
  aurora: { name: 'Aurora Sky', a: '#041a14', b: '#0b3a3a', line: '#69f0ae', solid: '#26a69a', glow: '#b9f6ca' },
  golden: { name: 'Golden Throne', a: '#1b1200', b: '#3d2b00', line: '#ffd54f', solid: '#ffb300', glow: '#fff8e1', exclusive: true },
  realm: { name: 'Battle Realm of the Arena God', a: '#07030f', b: '#2a0e4d', line: '#d1b3ff', solid: '#9c4dff', glow: '#ffd54f', exclusive: true },
  secret: { name: 'The Secret Dimension', a: '#000000', b: '#1a0033', line: '#ffffff', solid: '#e040fb', glow: '#ffffff', secret: true },
};
/** what a creator may place (Arena God owners build bigger arenas) */
const BP_LIMITS = { basic: { solids: 4, walls: 2, wells: 2, plats: 3, portals: 1 }, owner: { solids: 8, walls: 6, wells: 4, plats: 6, portals: 3 } };
const SECRET_DIMENSION = { wins: 5, desc: 'Win 5 verified battles in custom arenas' };
const bpNum = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? clamp(v, lo, hi) : d; };
const bpR3 = v => Math.round(v * 1000) / 1000;
const BP_PX = (x, y) => ({ x: ARENA.x + ARENA.w * x, y: ARENA.y + ARENA.h * y });
function bpSegDist(px, py, w) { const a = BP_PX(w[0], w[1]), b = BP_PX(w[2], w[3]); return segDist(px, py, a.x, a.y, b.x, b.y); }
/** validateBlueprint(any, { owner, secret }) → { ok, errors, bp } — the only way a blueprint gets into a battle */
function validateBlueprint(raw, o = {}) {
  const errors = [], L = BP_LIMITS[o.owner ? 'owner' : 'basic'], r = raw && typeof raw === 'object' ? raw : {};
  const arr = (k, n, len) => { const a = Array.isArray(r[k]) ? r[k] : []; if (a.length > n) errors.push(`Too many ${k} (max ${n})`); return a.slice(0, n).filter(x => Array.isArray(x) && x.length >= len); };
  const name = String(r.name || 'Custom Arena').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) || 'Custom Arena';
  let theme = String(r.theme || 'cosmic'); const T = ARENA_THEMES[theme];
  if (!T) { errors.push('Unknown theme'); theme = 'cosmic'; }
  else if (T.exclusive && !o.owner) errors.push(`${T.name} is an Arena God theme`);
  else if (T.secret && !o.secret) errors.push('The Secret Dimension is still locked');
  const bp = { v: 1, name, theme,
    solids: arr('solids', L.solids, 3).map(s => [bpR3(bpNum(s[0], 0.06, 0.94, 0.5)), bpR3(bpNum(s[1], 0.08, 0.92, 0.5)), Math.round(bpNum(s[2], 20, 70, 34))]),
    walls: arr('walls', L.walls, 4).map(w => [w[0], w[1], w[2], w[3]].map((v, i) => bpR3(bpNum(v, i % 2 ? 0.06 : 0.04, i % 2 ? 0.94 : 0.96, 0.5)))),
    wells: arr('wells', L.wells, 3).map(w => [bpR3(bpNum(w[0], 0.08, 0.92, 0.5)), bpR3(bpNum(w[1], 0.1, 0.9, 0.5)), Math.round(bpNum(w[2], 60, 140, 100)), (+w[3] < 0 ? -1 : 1)]),
    plats: arr('plats', L.plats, 3).map(p => [bpR3(bpNum(p[0], 0.06, 0.94, 0.5)), bpR3(bpNum(p[1], 0.08, 0.92, 0.5)), Math.round(bpNum(p[2], 40, 90, 60)), p[3] ? 1 : 0]),
    portals: arr('portals', L.portals, 4).map(p => [p[0], p[1], p[2], p[3]].map((v, i) => bpR3(bpNum(v, i % 2 ? 0.1 : 0.06, i % 2 ? 0.9 : 0.94, 0.5)))),
    spawns: (Array.isArray(r.spawns) ? r.spawns : []).slice(0, 6).filter(x => Array.isArray(x) && x.length >= 2).map(s => [bpR3(bpNum(s[0], 0.06, 0.94, 0.5)), bpR3(bpNum(s[1], 0.1, 0.9, 0.5))]),
    hazards: { rift: !!(r.hazards && r.hazards.rift), law: !!(r.hazards && r.hazards.law) },
    rules: { time: Math.round(bpNum(r.rules && r.rules.time, 30, 300, 90)), countdown: r.rules && r.rules.countdown === 0 ? 0 : 3, guardian: !!(r.rules && r.rules.guardian) && !!o.owner },
  };
  for (const w of bp.walls) { const a = BP_PX(w[0], w[1]), b = BP_PX(w[2], w[3]), l = len(b.x - a.x, b.y - a.y); if (l < 40 || l > ARENA.w * 0.45) { errors.push('A wall is too short or too long'); break; } }
  const area = bp.solids.reduce((n, s) => n + Math.PI * s[2] * s[2], 0); if (area > ARENA.w * ARENA.h * 0.2) errors.push('Too much solid ground: leave room to fight');
  // spawns: on free ground, away from everything solid; at least two (left and right are added if missing)
  const free = (s, rr = 44) => { const p = BP_PX(s[0], s[1]); return bp.solids.every(o2 => { const q = BP_PX(o2[0], o2[1]); return len(p.x - q.x, p.y - q.y) > o2[2] + rr; }) && bp.walls.every(w => bpSegDist(p.x, p.y, w) > rr); };
  bp.spawns = bp.spawns.filter(s => free(s));
  for (const d of [[0.1, 0.5], [0.9, 0.5], [0.1, 0.2], [0.9, 0.8], [0.5, 0.12], [0.5, 0.88]]) { if (bp.spawns.length >= 2) break; if (free(d) && !bp.spawns.some(s => Math.abs(s[0] - d[0]) < 0.05 && Math.abs(s[1] - d[1]) < 0.05)) bp.spawns.push(d); }
  if (bp.spawns.length < 2) errors.push('There must be room for at least two spawn points');
  return { ok: !errors.length, errors, bp };
}
/** a blueprint → the battle's arena (the same structure the Reality Collision Zone uses, so all of its rules apply) */
function buildFromBlueprint(bp) {
  const P = BP_PX, T = ARENA_THEMES[bp.theme] || ARENA_THEMES.cosmic;
  return {
    custom: true, theme: bp.theme, name: bp.name, rules: { ...bp.rules },
    solids: bp.solids.map(s => ({ ...P(s[0], s[1]), r: s[2], side: 'custom' })),
    walls: bp.walls.map(w => { const a = P(w[0], w[1]), b = P(w[2], w[3]); return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, w: 16 }; }),
    wells: bp.wells.map(w => ({ ...P(w[0], w[1]), r: w[2], pull: 520 * w[3], side: w[3] > 0 ? 'crimson' : 'gold' })),
    plats: bp.plats.map((p, i) => { const c = P(p[0], p[1]); return p[3] ? { a: i * 1.7, rx: 60, ry: 40, r: p[2], x: c.x, y: c.y, cx: c.x, cy: c.y, orbit: true } : { a: 0, rx: 0, ry: 0, r: p[2], x: c.x, y: c.y, cx: c.x, cy: c.y, fixed: true }; }),
    portals: bp.portals.map(p => { const a = P(p[0], p[1]), b = P(p[2], p[3]); return { ax: a.x, ay: a.y, bx: b.x, by: b.y, r: 40, t: 1e9, col: T.line, col2: T.glow, dim: 0, arena10: true }; }),
    spawns: bp.spawns.map(s => P(s[0], s[1])),
    hazards: [], next: { rift: bp.hazards.rift ? RZ.RIFT.first : Infinity, law: bp.hazards.law ? RZ.LAW.first : Infinity, core: Infinity },
  };
}
/* the battle uses a blueprint when its ticket carries one (validated again by the server before the ticket is made) */
{ const sp = Battle.prototype.spawn; Battle.prototype.spawn = function (spec, ti, k, n, nTeams) {
  if (this.cfg && this.cfg.blueprint && !this.rz29) { this.rz29 = buildFromBlueprint(this.cfg.blueprint); this.bp10 = this.cfg.blueprint; this.countdown10 = this.rz29.rules.countdown; for (const p of this.rz29.portals) (this.portalPairs || (this.portalPairs = [])).push(p); }
  const f = sp.call(this, spec, ti, k, n, nTeams);
  const Z = this.rz29;
  if (f && Z && Z.custom) {
    const s = Z.spawns[ti % Z.spawns.length], off = (k - (n - 1) / 2) * 56;
    f.x = inArenaX(s.x, f.r + 6); f.y = inArenaY(s.y + off, f.r + 6);
    const q = rzSpot(f.x, f.y, f.r); f.x = q.x; f.y = q.y; f.spawn10 = { x: f.x, y: f.y };
    if (Z.rules.guardian) (Z.guardians || (Z.guardians = [])).some(g => g.team === ti) || Z.guardians.push({ x: s.x, y: s.y, r: 80, team: ti, life: 6 });
  }
  return f;
}; }
/* custom walls (segments), spawn guardians and the start countdown */
function agWallCollide(f, w) {
  const d = segDist(f.x, f.y, w.x1, w.y1, w.x2, w.y2); if (d >= f.r + w.w / 2) return;
  const dx = w.x2 - w.x1, dy = w.y2 - w.y1, L = len(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const side = Math.sign((f.x - w.x1) * nx + (f.y - w.y1) * ny) || 1, push = f.r + w.w / 2 - d + 0.5;
  f.x = inArenaX(f.x + nx * side * push, f.r); f.y = inArenaY(f.y + ny * side * push, f.r);
  const vn = f.vx * nx + f.vy * ny; if (vn * side < 0) { f.vx -= 2 * vn * nx; f.vy -= 2 * vn * ny; }
}
SUP.worldHooks.push((B, h) => {
  const Z = B.rz29; if (!Z) return;
  if (Z.walls && Z.walls.length) {
    for (const f of B.fighters) if (f.alive && !(f.st.outside > 0) && !f.beyond && !f.airborne && (f.dim || 0) === 0) for (const w of Z.walls) agWallCollide(f, w);
    for (let i = B.projs.length - 1; i >= 0; i--) { const p = B.projs[i]; if (p.ult || (p.dim || 0) !== 0) continue; for (const w of Z.walls) if (segDist(p.x, p.y, w.x1, w.y1, w.x2, w.y2) < p.r + w.w / 2) { B.projs.splice(i, 1); if (!FX.off) FX.burst(p.x, p.y, p.col, 6, 180, 3, 0.3); break; } }
  }
  if (Z.guardians) for (const g of Z.guardians) {        // ARENA GUARDIAN: a guardian sphere shields each team's entrance for the first seconds
    if (g.life <= 0) continue; g.life -= h;
    for (const f of B.fighters) { if (!f.alive || f.team === g.team || (f.dim || 0) !== 0) continue; const dx = f.x - g.x, dy = f.y - g.y, d = len(dx, dy) || 1; if (d < g.r + f.r) { f.x = g.x + dx / d * (g.r + f.r); f.y = g.y + dy / d * (g.r + f.r); f.vx += dx / d * 300; f.vy += dy / d * 300; } }
  }
});
/* 3-2-1 countdown before a custom-arena battle (everyone is held at their spawn; nobody can act) */
SUP.worldHooks.push((B, h) => {
  if (!(B.countdown10 > 0) || B.time > B.countdown10 + 0.05) return;
  for (const f of B.fighters) if (f.alive && f.spawn10) { f.x = f.spawn10.x; f.y = f.spawn10.y; f.vx = f.vy = 0; f.st.invuln = Math.max(f.st.invuln, 0.05); }
  const sec = Math.ceil(B.countdown10 - B.time);
  if (sec !== B.countLast10 && !FX.off) { B.countLast10 = sec; agSound('count', sec <= 0 ? 1 : 0); FX.text(ARENA.cx, ARENA.cy - 20, sec > 0 ? String(sec) : 'FIGHT!', sec > 0 ? '#ffffff' : AG.GOLD, sec > 0 ? 72 : 60, { life: 0.8, vy: 0, pop: 2, stroke: '#000000' }); }
});
const agHeld = f => !!(BATTLE && BATTLE.countdown10 > 0 && BATTLE.time < BATTLE.countdown10);
{ const us = useSkill; useSkill = function (f, sk) { if (agHeld(f)) return false; return us(f, sk); }; if (window.NBB_CORE) window.NBB_CORE.useSkill = useSkill; }
{ const uu = useUltimate; useUltimate = function (f) { if (agHeld(f)) return false; return uu(f); }; if (window.NBB_CORE) window.NBB_CORE.useUltimate = useUltimate; }
/* drawing a custom arena (the Collision Zone's own drawing is skipped for custom arenas) */
function agArenaFloor(ctx, Z, t) {
  const T = ARENA_THEMES[Z.theme] || ARENA_THEMES.cosmic;
  ctx.save();
  const g = ctx.createRadialGradient(ARENA.cx, ARENA.cy, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.65); g.addColorStop(0, T.b); g.addColorStop(1, T.a);
  ctx.globalAlpha = 0.85; ctx.fillStyle = g; ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h); ctx.globalAlpha = 1;
  ctx.strokeStyle = rgba(T.line, 0.12); ctx.lineWidth = 1;
  if (Z.theme === 'neon') { for (let x = ARENA.x; x < ARENA.r; x += 40) { ctx.beginPath(); ctx.moveTo(x, ARENA.y); ctx.lineTo(x, ARENA.b); ctx.stroke(); } for (let y = ARENA.y; y < ARENA.b; y += 40) { ctx.beginPath(); ctx.moveTo(ARENA.x, y); ctx.lineTo(ARENA.r, y); ctx.stroke(); } }
  else for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.ellipse(ARENA.cx, ARENA.cy, ARENA.w * 0.09 * i, ARENA.h * 0.09 * i, 0, 0, TAU); ctx.stroke(); }
  if (Z.theme === 'secret' || Z.theme === 'cosmic' || Z.theme === 'realm') { ctx.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 60; i++) { const sx = ARENA.x + ((i * 397) % ARENA.w), sy = ARENA.y + ((i * 241) % ARENA.h); ctx.globalAlpha = 0.3 + 0.3 * Math.sin(t * 2 + i); ctx.fillRect(sx, sy, 2, 2); } ctx.globalAlpha = 1; }
  if (Z.theme === 'aurora') { for (let k = 0; k < 3; k++) { ctx.strokeStyle = rgba(T.glow, 0.12); ctx.lineWidth = 30; ctx.beginPath(); for (let x = ARENA.x; x <= ARENA.r; x += 30) ctx.lineTo(x, ARENA.y + ARENA.h * (0.25 + k * 0.25) + Math.sin(x * 0.01 + t + k) * 30); ctx.stroke(); } }
  if (Z.theme === 'golden' || Z.theme === 'realm') { ctx.strokeStyle = rgba(T.glow, 0.25); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ARENA.cx, ARENA.cy, 150 + Math.sin(t) * 6, 0, TAU); ctx.stroke(); }
  ctx.restore();
}
function agArenaDraw(B, ctx) {
  const Z = B.rz29, t = B.time, T = ARENA_THEMES[Z.theme] || ARENA_THEMES.cosmic;
  agArenaFloor(ctx, Z, t);
  ctx.save();
  for (const w of Z.wells) { const col = w.pull > 0 ? T.line : T.glow; ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const rr = w.pull > 0 ? w.r * (1 - ((t * 0.5 + i / 3) % 1)) : w.r * ((t * 0.5 + i / 3) % 1); ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(2, rr), 0, TAU); ctx.stroke(); } }
  for (const p of Z.plats) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(p.x + 8, p.y + 12, p.r, p.r * 0.8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(T.b, 0.8); ctx.strokeStyle = rgba(T.glow, 0.8); ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU + t * 0.3; i ? ctx.lineTo(p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r) : ctx.moveTo(p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
  for (const w of Z.walls) { ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = w.w + 8; ctx.beginPath(); ctx.moveTo(w.x1 + 6, w.y1 + 8); ctx.lineTo(w.x2 + 6, w.y2 + 8); ctx.stroke(); ctx.strokeStyle = T.solid; ctx.lineWidth = w.w; ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke(); ctx.strokeStyle = rgba(T.glow, 0.9); ctx.lineWidth = 2; ctx.stroke(); }
  for (const s of Z.solids) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(s.x + 8, s.y + 12, s.r, s.r * 0.8, 0, 0, TAU); ctx.fill(); const g = ctx.createRadialGradient(s.x - s.r * 0.3, s.y - s.r * 0.3, 2, s.x, s.y, s.r); g.addColorStop(0, T.glow); g.addColorStop(0.5, T.solid); g.addColorStop(1, T.a); ctx.fillStyle = g; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * TAU, rr = s.r * (i % 2 ? 0.86 : 1); i ? ctx.lineTo(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr) : ctx.moveTo(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = rgba(T.glow, 0.9); ctx.lineWidth = 2; ctx.stroke(); }
  if (Z.guardians) for (const g of Z.guardians) if (g.life > 0) { const a = Math.min(1, g.life); ctx.globalAlpha = a; const gr = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, g.r); gr.addColorStop(0, rgba(T.glow, 0.0)); gr.addColorStop(0.8, rgba(T.glow, 0.18)); gr.addColorStop(1, rgba(T.glow, 0.55)); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, TAU); ctx.fill();
    ctx.fillStyle = T.glow; ctx.beginPath(); ctx.arc(g.x + Math.cos(t * 2) * g.r * 0.7, g.y + Math.sin(t * 2) * g.r * 0.7, 9, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
}
{ const du = supDrawUnder; supDrawUnder = function (B, ctx, dt) { if (B.rz29 && B.rz29.custom) { try { agArenaDraw(B, ctx); } catch (e) { /* visual only */ } } du(B, ctx, dt); }; }

/* =================== THE ARENA GOD BALL =================== */
/** Arena Energy (0–100): from hits, arena skills and duels. 50+ = ARENA SURGE (arena effects last 1 s longer, +1 platform);
 *  100 = the next arena skill is EMPOWERED, then the meter starts again. Never above 100, never more than one empowered cast. */
function agEnergy(f, n) { const L = agLord(f); if (!isAG(L) || !L.sx) return; L.sx.agE = clamp((L.sx.agE || 0) + n, 0, 100); }
const agSurge = f => ((agLord(f).sx || {}).agE || 0) >= AG.ENERGY.surge;
/** an arena skill consumes a full meter (once) for its empowered version */
function agEmpower(f) { const S = f.sx; if (S.agE >= 100) { S.agE = 0; if (!FX.off) FX.text(f.x, f.y - f.r - 52, 'EMPOWERED BY THE ARENA', AG.GOLD, 15, { life: 1, pop: 1.5 }); return true; } return false; }
const agSay = (f, txt, col = AG.GOLD, size = 15) => { if (!FX.off) FX.text(f.x, f.y - f.r - 34, txt, col, size, { life: 1.0, pop: 1.3 }); };
/** temporary solid pillars and floating platforms (Realm Collapse, ultimates) — real collision, gone after their life */
function agSolid(B, x, y, r, life, owner) { const s = { x: inArenaX(x, r + 8), y: inArenaY(y, r + 8), r, life, max: life, owner }; (B.agSolids || (B.agSolids = [])).push(s); return s; }
function agPlat(B, x, y, r, life) { const p = { x: inArenaX(x, r), y: inArenaY(y, r), r, life, max: life }; (B.agPlats || (B.agPlats = [])).push(p); return p; }
SUP.worldHooks.push((B, h) => {
  if (B.agSolids && B.agSolids.length) {
    for (let i = B.agSolids.length - 1; i >= 0; i--) if ((B.agSolids[i].life -= h) <= 0) B.agSolids.splice(i, 1);
    for (const f of B.fighters) {
      if (!f.alive || f.st.outside > 0 || f.airborne || (f.dim || 0) !== 0) continue;
      for (const s of B.agSolids) { const dx = f.x - s.x, dy = f.y - s.y, d = len(dx, dy) || 0.01, min = s.r + f.r; if (d >= min) continue; const nx = dx / d, ny = dy / d; f.x = s.x + nx * min; f.y = s.y + ny * min; const vn = f.vx * nx + f.vy * ny; if (vn < 0) { f.vx -= 2 * vn * nx; f.vy -= 2 * vn * ny; } }
    }
    for (let i = B.projs.length - 1; i >= 0; i--) { const p = B.projs[i]; if (p.ult || (p.dim || 0) !== 0) continue; for (const s of B.agSolids) if (dist2(p.x, p.y, s.x, s.y) < (s.r + p.r) ** 2) { B.projs.splice(i, 1); break; } }
  }
  if (B.agPlats && B.agPlats.length) {
    for (let i = B.agPlats.length - 1; i >= 0; i--) if ((B.agPlats[i].life -= h) <= 0) B.agPlats.splice(i, 1);
    for (const f of B.fighters) if (f.alive && (f.dim || 0) === 0) for (const p of B.agPlats) if (dist2(f.x, f.y, p.x, p.y) < p.r * p.r) { sx(f).plat29T = 0.1; break; }
  }
});
function agDrawTemp(B, ctx) {
  if (B._vd) return;                    // inside a duel dimension the main arena's temporary pillars are not drawn
  const t = B.time;
  for (const p of B.agPlats || []) { const a = Math.min(1, p.life, (p.max - p.life) * 4); ctx.save(); ctx.globalAlpha = a * 0.85; ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(p.x + 8, p.y + 12, p.r, p.r * 0.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(AG.COSMIC, 0.85); ctx.strokeStyle = AG.GOLD; ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = 0; i <= 6; i++) { const b = i / 6 * TAU + t * 0.5; i ? ctx.lineTo(p.x + Math.cos(b) * p.r, p.y + Math.sin(b) * p.r) : ctx.moveTo(p.x + Math.cos(b) * p.r, p.y + Math.sin(b) * p.r); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  for (const s of B.agSolids || []) { const a = Math.min(1, s.life * 2, (s.max - s.life) * 5); ctx.save(); ctx.globalAlpha = a; const g = ctx.createRadialGradient(s.x - s.r * 0.3, s.y - s.r * 0.3, 2, s.x, s.y, s.r); g.addColorStop(0, AG.GOLD); g.addColorStop(0.5, AG.PURPLE); g.addColorStop(1, AG.BLACK);
    ctx.fillStyle = g; ctx.beginPath(); for (let i = 0; i <= 6; i++) { const b = i / 6 * TAU; i ? ctx.lineTo(s.x + Math.cos(b) * s.r, s.y + Math.sin(b) * s.r) : ctx.moveTo(s.x + Math.cos(b) * s.r, s.y + Math.sin(b) * s.r); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = AG.GOLD; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
}
{ const du = supDrawUnder; supDrawUnder = function (B, ctx, dt) { du(B, ctx, dt); if (B.agSolids || B.agPlats) { try { agDrawTemp(B, ctx); } catch (e) { /* visual only */ } } }; }

/* ---------- SKILL 1: ARENA CREATION — a pocket arena with real walls around it and its target ---------- */
GSK('ag_create', 'control', '⬡', 'Arena Creation', [
  'Marks a ring (0.6 s — the target can step out), then raises a pocket arena of real walls around the Arena God and its target for 4 s, with a floating platform inside. Enemies cannot pass the walls; allies can.',
  'A 5 s arena whose walls send enemy shots back, with two platforms.',
  'A 6 s arena whose walls burn enemies that crash into them, with three platforms.'],
(f, s, P, col, tgt) => {
  const t = supTarget(f, tgt); if (!t) return false;
  const k = gk(f), C = AG.CREATE, B = BATTLE, emp = agEmpower(f), surge = agSurge(f);
  const cx = inArenaX((f.x + t.x) / 2, C.r[k] * 0.5), cy = inArenaY((f.y + t.y) / 2, C.r[k] * 0.5), R = C.r[k] + (emp ? 40 : 0), dur = C.dur[k] + (surge ? 1 : 0) + (emp ? 1 : 0);
  tele(cx, cy, R, AG.PURPLE, C.warn); agSound('raise');
  after(C.warn, () => {
    if (!f.alive) return;
    for (let i = 0; i < C.sides; i++) { const a0 = i / C.sides * TAU, a1 = (i + 1) / C.sides * TAU;
      addWall26(f, cx + dcos(a0) * R, cy + dsin(a0) * R, cx + dcos(a1) * R, cy + dsin(a1) * R, { life: dur, col: i % 2 ? AG.GOLD : AG.PURPLE, w: C.wall, reflect: k >= 1, capture: k >= 1, dmg: k === 2 ? SD(f, P) * 0.08 : 0 }); }
    const np = 1 + k + (surge ? 1 : 0) + (emp ? 1 : 0);
    for (let i = 0; i < np; i++) { const a = i / np * TAU + 0.4; agPlat(B, cx + dcos(a) * R * 0.45, cy + dsin(a) * R * 0.45, 46, dur); }
    if (emp) supWave(f, cx, cy, R, SD(f, P) * 0.3, AG.GOLD, { speed: 600, w: 20, force: 200, power: P });
    agEnergy(f, AG.ENERGY.arena);
    if (!FX.off) { FX.text(cx, cy - R - 16, '⬡ ARENA CREATED ⬡', AG.GOLD, 18, { life: 1.2, pop: 1.5, stroke: '#000000' }); FX.ring(cx, cy, AG.GOLD, R, 0.5, 8, R * 0.6); }
  });
});

/* ---------- SKILL 2: DIMENSIONAL INVITATION — a duel dimension, entered only if the target stays (leaving = declining) ---------- */
const AG_DUELS = [];
function agDuelOpen(B, f, e, k) {
  const d = { id: (B.dimN = (B.dimN || 0) + 1), owner: f, foe: e, t: 0, dur: AG.INVITE.dur[k] + (agSurge(f) ? 1 : 0), k, saved: new Map(), pre: { zones: new Set(B.zones), lasers: new Set(B.lasers), waves: new Set(B.waves), strikes: new Set(B.strikes) } };
  for (const [m, x] of [[f, ARENA.cx - 220], [e, ARENA.cx + 220]]) { d.saved.set(m.sid, { x: m.x, y: m.y }); m.dim = d.id; m.target = null; m.x = x; m.y = ARENA.cy; m.vx = m.vy = 0; m.st.invuln = Math.max(m.st.invuln, 0.4); }
  (B.agDuels || (B.agDuels = [])).push(d);
  if (!FX.off) { FX.addFlash(0.35, AG.COSMIC); FX.text(ARENA.cx, ARENA.cy - 60, '⚔ DIMENSIONAL DUEL ⚔', AG.GOLD, 32, { life: 1.4, vy: 0, pop: 2, stroke: '#000000' }); }
  return d;
}
function agDuelClose(B, d) {
  const members = B.fighters.filter(x => x.dim === d.id); let i = 0;
  for (const m of members) { const s = d.saved.get(m.sid) || { x: ARENA.cx, y: ARENA.cy }; m.dim = 0; const q = rzSpot(inArenaX(s.x + (i++ % 2 ? 24 : -24), m.r), inArenaY(s.y, m.r), m.r); m.x = q.x; m.y = q.y; if (m.alive) { m.st.invuln = Math.max(m.st.invuln, 0.5); const a = rand(TAU); m.vx = dcos(a) * m.baseSpeed; m.vy = dsin(a) * m.baseSpeed; } }
  B.projs = B.projs.filter(p => p.dim !== d.id);
  for (const key of ['zones', 'lasers', 'waves', 'strikes']) B[key] = B[key].filter(x => d.pre[key].has(x) || !(x.owner && (x.owner === d.owner || x.owner === d.foe)));
  B.agDuels.splice(B.agDuels.indexOf(d), 1);
  if (!FX.off) FX.text(ARENA.cx, ARENA.cy - 20, 'RETURNED FROM THE DUEL', '#ffffff', 22, { life: 1.1, vy: 0 });
}
SUP.worldHooks.push((B, h) => {
  if (!B.agDuels || !B.agDuels.length) return;
  for (const d of B.agDuels.slice()) {
    d.t += h; const f = d.owner, e = d.foe;
    if (f.alive && f.dim === d.id) agEnergy(f, AG.ENERGY.duel * h);
    if (d.t >= d.dur || !f.alive || !e.alive || f.dim !== d.id || e.dim !== d.id) agDuelClose(B, d);
  }
});
SUP.dimViews = SUP.dimViews || [];
SUP.dimViews.push(B => (B.agDuels || []).map(d => ({ id: d.id, spectate: true,
  world: (ctx, dt) => agDuelWorld(ctx, B, d), inset: (ctx, slot) => agDuelInset(ctx, B, d, slot) })));
function agDuelWorld(ctx, B, d) {
  ctx.save(); const g = ctx.createRadialGradient(ARENA.cx, ARENA.cy, 30, ARENA.cx, ARENA.cy, ARENA.w * 0.6); g.addColorStop(0, '#2a0e4d'); g.addColorStop(1, '#05010c'); ctx.fillStyle = g; ctx.fillRect(ARENA.x - 30, ARENA.y - 30, ARENA.w + 60, ARENA.h + 60);
  ctx.strokeStyle = rgba(AG.GOLD, 0.6); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(ARENA.cx, ARENA.cy, ARENA.w * 0.42, ARENA.h * 0.42, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(AG.PURPLE, 0.5); ctx.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + B.time * 0.2; ctx.beginPath(); ctx.moveTo(ARENA.cx + Math.cos(a) * 60, ARENA.cy + Math.sin(a) * 40); ctx.lineTo(ARENA.cx + Math.cos(a) * ARENA.w * 0.42, ARENA.cy + Math.sin(a) * ARENA.h * 0.42); ctx.stroke(); }
  ctx.font = '900 16px "Segoe UI", sans-serif'; ctx.fillStyle = AG.GOLD; ctx.textAlign = 'center'; ctx.fillText('⚔ DIMENSIONAL DUEL — ' + Math.max(0, Math.ceil(d.dur - d.t)) + 's', ARENA.cx, ARENA.y + 26); ctx.restore();
}
function agDuelInset(ctx, B, d, slot) {
  const w = 220, hh = 120, x0 = ARENA.r - w - 12, y0 = ARENA.y + 12 + slot * (hh + 10), sc = w / ARENA.w;
  ctx.save(); ctx.fillStyle = 'rgba(10,2,24,0.88)'; ctx.strokeStyle = AG.GOLD; ctx.lineWidth = 2; ctx.fillRect(x0, y0, w, hh); ctx.strokeRect(x0, y0, w, hh);
  for (const m of B.fighters) if (m.alive && m.dim === d.id) { ctx.fillStyle = m.def.design.c2; ctx.beginPath(); ctx.arc(x0 + (m.x - ARENA.x) * sc, y0 + (m.y - ARENA.y) * (hh / ARENA.h), 7, 0, TAU); ctx.fill(); }
  ctx.font = '800 11px "Segoe UI", sans-serif'; ctx.fillStyle = AG.GOLD; ctx.fillText('⚔ DIMENSIONAL DUEL ' + Math.max(0, Math.ceil(d.dur - d.t)) + 's', x0 + 6, y0 + 14); ctx.restore();
}
GSK('ag_invite', 'control', '✉', 'Dimensional Invitation', [
  'Sends a challenge: a golden circle appears on the target for 1 s. If it stays inside, both enter a private duel dimension for 4 s (nobody else can touch them), then return to where they were. Leaving the circle declines it (40% of the cooldown comes back).',
  'The duel lasts 5 s, and the Arena God gains Arena Energy faster inside.',
  'The duel lasts 6 s, and the Arena God enters it with a short shield.'],
(f, s, P, col, tgt) => {
  const B = BATTLE, ok = e => e && e.alive && !e.isClone && !e.minion && !e.boss && !(e.st.outside > 0) && !e.beyond && (e.dim || 0) === 0 && !(e.sx && e.sx.agInvImmT > 0);
  if ((f.dim || 0) !== 0 || f.beyond || f.airborne) return false;
  let t = supTarget(f, tgt); if (!ok(t)) t = supEnemies(f).find(ok) || null; if (!t) return false;
  const k = gk(f), C = AG.INVITE, x = t.x, y = t.y;
  sx(t).agInvImmT = C.imm;
  tele(x, y, C.r, AG.GOLD, C.warn); agSound('invite');
  if (!FX.off) { FX.text(t.x, t.y - t.r - 40, '✉ CHALLENGE ISSUED', AG.GOLD, 16, { life: C.warn, pop: 1.4, stroke: '#000000' }); FX.text(t.x, t.y - t.r - 22, 'stay to accept • leave to decline', '#ffffff', 11, { life: C.warn }); }
  after(C.warn, () => {
    if (!f.alive) return;
    if (!t.alive || len(t.x - x, t.y - y) > C.r + t.r * 0.5 || (t.dim || 0) !== 0 || (f.dim || 0) !== 0 || f.airborne) {
      s.cdLeft = Math.max(0, s.cdLeft * (1 - C.refund)); if (!FX.off) { agSound('declined'); FX.text(x, y - 40, 'CHALLENGE DECLINED', '#cfd8dc', 15, { life: 1 }); } return;
    }
    if (rgImmune(t)) { rgBlocked(f, t); return; }
    agDuelOpen(B, f, t, k); agEnergy(f, AG.ENERGY.arena);
    if (k === 2) { f.st.shield = Math.max(f.st.shield, 2); f.st.shieldPow = Math.max(f.st.shieldPow || 0, 0.3); }
  });
});

/* ---------- SKILL 3: BEYOND THE ARENA — it rises above the battlefield (still hittable), leaves cosmic trails, then dives ---------- */
GSK('ag_beyond', 'mobility', '⇑', 'Beyond the Arena', [
  'Rises above the arena for 3 s: it flies over balls, pillars and walls (shots and abilities still hit it, 10% harder), moves faster and leaves a cosmic trail that hurts enemies. Then it lands on a marked spot with a shockwave.',
  '3.5 s, and it leaves a floating platform where it lands.',
  '4 s; the landing shockwave is bigger and the trail slows.'],
(f, s, P) => {
  const k = gk(f), S = sx(f), C = AG.FLY; if (S.flyT > 0 || (f.dim || 0) !== 0 || f.beyond) return false;
  S.flyT = C.dur[k] + (agSurge(f) ? 0.5 : 0); S.flyK = k; S.flyP = P; S.flyTrail = 0; S.flyWarned = false; S.flying = true; f.airborne = true; f.noCollide = true;
  agEnergy(f, AG.ENERGY.arena);
  if (!FX.off) { agSound('fly'); camPunch(ARENA.cx, ARENA.cy, -0.1, S.flyT); FX.text(f.x, f.y - f.r - 40, '⇑ BEYOND THE ARENA', AG.VIOLET, 16, { life: 1, pop: 1.4 });
    vfx((ctx) => { if (!(f.sx.flyT > 0)) return; ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = AG.PURPLE; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -BATTLE.time * 40; ctx.strokeRect(ARENA.x - 18, ARENA.y - 18, ARENA.w + 36, ARENA.h + 36); ctx.restore(); }, S.flyT + 0.1, { keep: true }); }
}, true);
SUP.worldHooks.push((B, h) => {
  for (const f of B.fighters) {
    const S = f.sx; if (!S || !S.flying) continue;
    if (!f.alive) { S.flying = false; f.airborne = false; f.noCollide = false; continue; }
    const k = S.flyK | 0, C = AG.FLY;
    if ((S.flyTrail -= h) <= 0) { S.flyTrail = C.trail; supZone(f, { kind: 'trap', x: f.x, y: f.y, r: 34, life: 1.6, col: AG.PURPLE, power: S.flyP, dmg: SD(f, S.flyP) * 0.03, effect: k === 2 ? 'slow' : 'none' }); }
    if (!S.flyWarned && S.flyT <= C.warn) { S.flyWarned = true; tele(f.x, f.y, C.land[k], AG.GOLD, C.warn); }
    if (!(S.flyT > 0)) {                                     // lands safely back on the arena floor
      S.flying = false; f.airborne = !!f.ultAir; f.noCollide = !!f.ultAir; const q = rzSpot(f.x, f.y, f.r); f.x = q.x; f.y = q.y;
      supBlast(f, f.x, f.y, C.land[k], SD(f, S.flyP) * 0.35, { tag: 'explosion', force: 560, power: S.flyP });
      if (k >= 1) agPlat(B, f.x, f.y, 56, 5);
      if (!FX.off) { agSound('land'); FX.ring(f.x, f.y, AG.GOLD, C.land[k], 0.45, 10, f.r); FX.addShake(10); }
    }
  }
});
SUP.dmgHooks.push((src, tgt, amt, o) => (tgt.airborne && o.kind !== 'dot' ? amt * (1 + AG.FLY.exposed) : amt));
MOD26.push((f, s, m) => { if (f.airborne) m.spd *= AG.FLY.speed; });

/* ---------- SKILL 4: NAME ERASURE — hides the target's NAMEPLATE in this battle only (never its account) ---------- */
GSK('ag_erase', 'control', '⌫', 'Name Erasure', [
  'Erases the target’s nameplate above its ball for 4 s (only the picture in this battle — the player’s account, username and saves are never touched). While its name is erased, its ultimate meter does not grow. Absolute Immunity blocks it.',
  '5 s, and its abilities’ cooldowns are pushed back by 1 s once.',
  '6 s, and the erasure jumps to a second enemy.'],
(f, s, P, col, tgt) => {
  const ok = e => e && e.alive && !(e.st.outside > 0) && !(e.sx && e.sx.eraseImmT > 0);
  let t = supTarget(f, tgt); if (!ok(t)) t = supEnemies(f).find(ok) || null; if (!t) return false;
  const k = gk(f), list = [t];
  if (k === 2) { const e2 = supEnemies(f).filter(e => e !== t && ok(e))[0]; if (e2) list.push(e2); }
  for (const e of list) {
    if (typeof rgImmune === 'function' && rgImmune(e)) { rgBlocked(f, e); continue; }   // Absolute Immunity blocks it (identity manipulation)
    const S = sx(e); S.eraseT = AG.ERASE.dur[k]; S.eraseImmT = AG.ERASE.dur[k] + AG.ERASE.imm; S.eraseUlt = e.ultMeter;
    if (k >= 1) for (const q of e.skills || []) q.cdLeft += 1;
    if (!FX.off) { agSound('erase'); const nm = String(e.tag || e.name); vfx((ctx, q) => { if (!e.alive) return; ctx.save(); ctx.font = '800 14px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; const cut = Math.floor(nm.length * Math.min(1, q * 2.5));
      ctx.fillStyle = 'rgba(255,255,255,' + (1 - q) + ')'; ctx.fillText(nm.slice(cut), e.x + 10 * q, e.y - e.r - 26 - q * 12); ctx.fillStyle = AG.PURPLE; for (let i = 0; i < 10; i++) ctx.fillRect(e.x - 40 + Math.random() * 80, e.y - e.r - 34 + Math.random() * 14, 3, 3); ctx.restore(); }, 0.8); }
  }
  agEnergy(f, AG.ENERGY.arena / 2);
});
SUP.worldHooks.push(B => { for (const e of B.fighters) { const S = e.sx; if (S && S.eraseT > 0 && e.alive) e.ultMeter = Math.min(e.ultMeter, S.eraseUlt ?? e.ultMeter); } });
/* the nameplate itself: swapped only while drawing (the fighter, the ticket, the server and the account keep the real name) */
const AG_ERASED = '▓▓▓▓▓▓';
function agWithErased(B, fn) {
  const list = B ? B.fighters.filter(f => f.sx && f.sx.eraseT > 0) : [], keep = list.map(f => [f, f.name, f.tag]);
  for (const f of list) { f.name = AG_ERASED; f.tag = ''; }
  try { return fn(); } finally { for (const [f, n, t] of keep) { f.name = n; f.tag = t; } }
}
if (typeof Battle !== 'undefined') {
  const df = Battle.prototype.drawFighter, dh = Battle.prototype.drawHud;
  Battle.prototype.drawFighter = function (ctx, f) {
    if (f.airborne) {           // Beyond the Arena: a shadow on the floor, the ball higher and bigger
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#000000'; ctx.beginPath(); ctx.ellipse(f.x + 10, f.y + 26, f.r * 0.9, f.r * 0.45, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(f.x, f.y - 22); ctx.scale(1.22, 1.22); ctx.translate(-f.x, -f.y); const r = agWithErased(this, () => df.call(this, ctx, f)); ctx.restore(); return r;
    }
    if (f.sx && f.sx.eraseT > 0) { const r = agWithErased(this, () => df.call(this, ctx, f)); ctx.save(); ctx.font = '900 12px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = AG.PURPLE; ctx.fillText('⌫ NAME ERASED', f.x, f.y - f.r - 40); ctx.restore(); return r; }
    return df.call(this, ctx, f);
  };
  Battle.prototype.drawHud = function (ctx) { return agWithErased(this, () => dh.call(this, ctx)); };
}

/* ---------- SKILL 5: REALM COLLAPSE — marked pillars, a gravity zone, energy waves and platforms ---------- */
GSK('ag_collapse', 'aoe', '⛶', 'Realm Collapse', [
  'Marks the ground around the target (1 s): 2 solid arena pillars rise there, a gravity zone pulls toward the centre and a dimensional wave goes out. The pillars stay 4 s and block balls and shots. Walk out of the marks to avoid it.',
  '3 pillars for 5 s and a second wave; a floating platform appears for the Arena God.',
  '4 pillars for 6 s, two waves and a stronger pull.'],
(f, s, P, col, tgt) => {
  const t = supTarget(f, tgt); if (!t) return false;
  const k = gk(f), C = AG.COLLAPSE, B = BATTLE, cx = inArenaX(t.x, 80), cy = inArenaY(t.y, 80), n = C.pillars[k], a0 = rand(TAU), emp = agEmpower(f), life = C.life[k] + (agSurge(f) ? 1 : 0);
  const spots = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; spots.push({ x: cx + dcos(a) * 130, y: cy + dsin(a) * 100 }); }
  for (const p of spots) tele(p.x, p.y, C.r + 10, AG.GOLD, C.warn);
  tele(cx, cy, 200, AG.PURPLE, C.warn); agSound('collapse');
  after(C.warn, () => {
    if (!f.alive) return;
    for (const p of spots) agSolid(B, p.x, p.y, C.r, life, f);
    supZone(f, { kind: 'gravity', x: cx, y: cy, r: 210, life: 2, col: AG.PURPLE, pull: [700, 800, 1000][k], dmg: SD(f, P) * 0.025, power: P });
    for (let w = 0; w <= (k ? 1 : 0); w++) after(w * 0.3, () => { if (f.alive) supWave(f, cx, cy, 260 + w * 60, SD(f, P) * (emp ? 0.55 : 0.4), w ? AG.GOLD : AG.PURPLE, { speed: 700, w: 22, force: 420, power: P }); });
    if (k >= 1) agPlat(B, f.x, f.y, 52, life);
    agEnergy(f, AG.ENERGY.arena);
    if (!FX.off) { FX.addShake(8); FX.text(cx, cy - 70, 'REALM COLLAPSE', AG.GOLD, 18, { life: 1, pop: 1.4, stroke: '#000000' }); }
  });
});

/* ---------- FINAL-FORM SKILL: REALITY ARENA REWRITE (THE ABSOLUTE ARENA GOD only) ---------- */
const AG_REWRITE_BP = { name: 'Rewritten Arena', theme: 'realm', solids: [[0.3, 0.3, 30], [0.7, 0.3, 30], [0.3, 0.7, 30], [0.7, 0.7, 30]], walls: [], wells: [[0.5, 0.18, 90, 1], [0.5, 0.82, 90, -1]],
  plats: [[0.18, 0.5, 60, 0], [0.82, 0.5, 60, 0], [0.5, 0.5, 70, 1]], portals: [[0.1, 0.15, 0.9, 0.85]], spawns: [[0.1, 0.5], [0.9, 0.5]], hazards: {}, rules: { time: 300, countdown: 0 } };
GSK('ag_rewrite', 'arena', '⟲', 'Reality Arena Rewrite', [
  'THE ABSOLUTE ARENA GOD only. For 8 s the battlefield is rewritten into its own realm: pillars, gravity and repulsion zones, floating platforms and a portal pair. Then the original arena comes back exactly as it was.',
  'THE ABSOLUTE ARENA GOD only (see above).',
  'For 8 s the battlefield is rewritten into the Arena God’s realm (pillars, gravity, platforms, a portal pair); every ball inside the new pillars is pushed out safely; then the original arena returns exactly as it was.'],
(f, s, P) => {
  const B = BATTLE; if (B.agRewrite || (f.dim || 0) !== 0) return false;
  const had = Object.prototype.hasOwnProperty.call(B, 'rz29'), saved = B.rz29, Z = buildFromBlueprint(validateBlueprint(AG_REWRITE_BP, { owner: true }).bp);
  Z.temp = true; B.rz29 = Z;
  const portals = Z.portals.map(p => ({ ...p, t: AG.REWRITE.dur })); (B.portalPairs || (B.portalPairs = [])).push(...portals);
  B.agRewrite = { t: AG.REWRITE.dur, saved, had, by: f };
  agEnergy(f, AG.ENERGY.arena);
  if (!FX.off) { agSound('rewrite'); rgBanner('⟲ REALITY ARENA REWRITE ⟲', AG.GOLD, 36, 'the battlefield belongs to the Arena God', AG.VIOLET); FX.addFlash(0.3, AG.PURPLE); camPunch(ARENA.cx, ARENA.cy, -0.08, 1.2); }
}, true);
SUP.worldHooks.push((B, h) => { const R = B.agRewrite; if (!R) return; if ((R.t -= h) <= 0) { if (R.had) B.rz29 = R.saved; else delete B.rz29; B.agRewrite = null; if (!FX.off) rgRestoreFx(AG.GOLD, 'THE ORIGINAL ARENA RETURNS'); } });
/* the final-form skill is locked before the final form (the AI does not try it either) */
{ const us = useSkill; useSkill = function (f, sk) { if (sk && sk.formOnly != null && ((f.form | 0) < sk.formOnly || f.isClone)) { if (f && f.manual && !FX.off) FX.text(f.x, f.y - f.r - 26, 'FINAL FORM ONLY', AG.GOLD, 14, { life: 0.6 }); return false; } return us(f, sk); }; if (window.NBB_CORE) window.NBB_CORE.useSkill = useSkill; }
{ const sc = AIController.prototype.scoreSkill; AIController.prototype.scoreSkill = function (s, c) { if (s && s.formOnly != null && (this.f.form | 0) < s.formOnly) return -1; return sc.call(this, s, c); }; }

/* ---------- ultimates: THE INFINITE BATTLEFIELD / THE LAST ARENA STANDING ---------- */
function vArenaPortal(ctx, x, y, r, a, t) { if (a <= 0.01) return; ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.translate(x, y); const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, AG.GOLD); g.addColorStop(0.6, AG.PURPLE); g.addColorStop(1, 'rgba(7,3,15,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = AG.GOLD; ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, 0, r * (1.1 + i * 0.18), r * (0.5 + i * 0.08), t * (0.6 + i * 0.3), 0, TAU); ctx.stroke(); } ctx.restore(); }
function vMiniArena(ctx, x, y, s, a, t) { if (a <= 0.01) return; ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.translate(x, y); ctx.rotate(t * 0.3); ctx.strokeStyle = AG.GOLD; ctx.lineWidth = 2; ctx.fillStyle = rgba(AG.COSMIC, 0.7); ctx.beginPath(); for (let i = 0; i <= 8; i++) { const b = i / 8 * TAU; i ? ctx.lineTo(Math.cos(b) * s, Math.sin(b) * s * 0.6) : ctx.moveTo(Math.cos(b) * s, Math.sin(b) * s * 0.6); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
function agUlt(f, P, dmg, fin) {
  const B = BATTLE; f.ultAir = true; f.airborne = true; f.noCollide = true;
  if (!FX.off) {
    agSound('ult'); rgBanner(fin ? '⬡ THE LAST ARENA STANDING ⬡' : 'THE INFINITE BATTLEFIELD', fin ? '#ffffff' : AG.GOLD, fin ? 38 : 42, fin ? 'every arena answers to one god' : 'the arena becomes a cosmic dimension', AG.VIOLET);
    darkArena(fin ? 4.2 : 3.4, '#0b0420', 0.72); camPunch(ARENA.cx, ARENA.cy, -0.12, fin ? 3.6 : 3);
    vfx((ctx, q) => vArenaPortal(ctx, ARENA.cx, ARENA.cy, 120 * Math.min(1, q * 3), q < 0.85 ? 1 : (1 - q) * 6, q * 6), fin ? 3.8 : 3.2);
    vfx((ctx, q) => { ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * q) * 0.6; ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 80; i++) { const sx2 = ARENA.x + ((i * 397) % ARENA.w), sy2 = ARENA.y + ((i * 263) % ARENA.h); ctx.fillRect(sx2, sy2, 2, 2); } ctx.restore(); }, fin ? 3.8 : 3.2);
    if (fin) vfx((ctx, q) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + q * 2; vMiniArena(ctx, f.x + Math.cos(a) * 260, f.y + Math.sin(a) * 160, 46, Math.sin(Math.PI * q), q * 6 + i); } }, 3.2);
  }
  after(0.9, () => {          // the god becomes the centre of the battlefield
    if (!f.alive) return; const q = rzSpot(ARENA.cx, ARENA.cy, f.r); f.x = q.x; f.y = q.y; f.vx = f.vy = 0;
    const n = fin ? 8 : 4; for (let i = 0; i < n; i++) { const a = i / n * TAU; agPlat(B, ARENA.cx + dcos(a) * (fin ? 300 : 260), ARENA.cy + dsin(a) * (fin ? 190 : 160), 50, fin ? 5 : 4); }
    if (fin) for (let i = 0; i < 2; i++) { const a = i * Math.PI + 0.6; (B.portalPairs || (B.portalPairs = [])).push({ ax: ARENA.cx + dcos(a) * 420, ay: ARENA.cy + dsin(a) * 220, bx: ARENA.cx - dcos(a) * 160, by: ARENA.cy - dsin(a) * 110, r: 38, t: 4, col: AG.GOLD, col2: AG.PURPLE, dim: 0 }); }
    supZone(f, { kind: 'gravity', x: ARENA.cx, y: ARENA.cy, r: 520, life: 0.9, col: AG.PURPLE, pull: 900, dmg: 0, power: P });
    if (!FX.off) { FX.addFlash(0.3, AG.GOLD); agSound('gate'); }
  });
  after(1.6, () => { if (f.alive) supWave(f, f.x, f.y, 720, dmg * (fin ? 0.32 : 0.4), AG.GOLD, { speed: 950, w: 34, force: 720, power: P }); });
  after(2.1, () => { if (f.alive) supWave(f, f.x, f.y, 760, dmg * (fin ? 0.22 : 0.28), AG.PURPLE, { speed: 1050, w: 26, force: 520, power: P }); });
  if (fin) { after(2.3, () => { if (f.alive) tele(f.x, f.y, 380, '#ffffff', 0.7); });
    after(3.0, () => { if (!f.alive) return; supBlast(f, f.x, f.y, 380, dmg * 0.36, { tag: 'explosion', force: 900, power: P }); if (!FX.off) { FX.addFlash(0.45, '#ffffff'); FX.addShake(24); FX.burst(f.x, f.y, AG.GOLD, 120, 1000, 9, 1.2); FX.burst(f.x, f.y, AG.PURPLE, 60, 700, 8, 1.0, 'shard'); } }); }
  after(fin ? 3.4 : 2.6, () => { f.ultAir = false; const fl = !!(f.sx && f.sx.flying); f.airborne = fl; f.noCollide = fl; if (f.alive) { const q = rzSpot(f.x, f.y, f.r); f.x = q.x; f.y = q.y; } });
  after(fin ? 3.8 : 3.0, () => rgRestoreFx(AG.GOLD, 'THE ORIGINAL BATTLEFIELD RETURNS'));
}
UL('ag_infinite', 'The Infinite Battlefield — the Arena God rises, a dimensional portal opens, the arena turns into a cosmic dimension with floating platforms, the god becomes its centre and two dimensional waves sweep the field; then the arena is restored', (f, P, col, dmg) => agUlt(f, P, dmg, false));
UL('ag_laststand', 'The Last Arena Standing — the sky becomes a cosmic dimension, six arenas appear around the god, portals open, platforms form a ring, a massive wave and a marked cosmic explosion follow; then the battlefield returns', (f, P, col, dmg) => agUlt(f, P, dmg, true));

/* ---------- passive: OWNER OF ALL ARENAS (Arena Energy) + kit power ---------- */
SUP.dmgHooks.push((src, tgt, amt, o) => {
  const L = src ? agLord(src) : null; if (!isAG(L) || tgt.team === L.team || o.kind === 'collision') return amt;
  if (o.kind !== 'dot' && !(L.sx.agHitT > 0)) { L.sx.agHitT = 0.15; agEnergy(L, AG.ENERGY.hit); }
  return amt * AG.POWER;
});
/* the energy meter (a ring around the ball) and the surge glow */
function agMeter(f) {
  if (FX.off || !BATTLE) return;
  vfx((ctx) => {
    if (!f.alive || f.st.outside > 0 || !f.sx) return; const E = clamp(f.sx.agE || 0, 0, 100) / 100, lift = f.airborne ? -22 : 0;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(f.x, f.y + lift, f.r * (f.airborne ? 1.22 : 1) + 9, 0, TAU); ctx.stroke();
    ctx.strokeStyle = E >= 1 ? '#ffffff' : E >= 0.5 ? AG.GOLD : AG.PURPLE; ctx.shadowColor = AG.GOLD; ctx.shadowBlur = E >= 0.5 ? 12 : 4;
    ctx.beginPath(); ctx.arc(f.x, f.y + lift, f.r * (f.airborne ? 1.22 : 1) + 9, -HPI, -HPI + TAU * E); ctx.stroke(); ctx.restore();
  }, 1e9, { keep: true });
}
SUP.chipHooks.push((f, chips) => {
  const S = f.sx; if (!S) return;
  if (isAG(f)) { const E = Math.round(S.agE || 0); chips.push([E >= 100 ? 'ARENA ENERGY FULL' : E >= AG.ENERGY.surge ? 'ARENA SURGE ' + E + '%' : 'ARENA ENERGY ' + E + '%', AG.GOLD]); if (S.flying) chips.push(['BEYOND THE ARENA', AG.VIOLET]); }
  if (S.eraseT > 0) chips.push(['NAME ERASED ' + S.eraseT.toFixed(1) + 's', AG.PURPLE]);
});
/* custom elimination effect: the defeated ball is sealed inside a collapsing arena ring */
SUP.deathHooks = SUP.deathHooks || [];
SUP.deathHooks.push((f, killer) => {
  const k = killer ? agLord(killer) : null; if (FX.off || !isAG(k) || f.isClone) return;
  const x = f.x, y = f.y; vfx((ctx, q) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { ctx.strokeStyle = rgba(i % 2 ? AG.GOLD : AG.PURPLE, 1 - q); ctx.lineWidth = 4; ctx.beginPath(); for (let j = 0; j <= 8; j++) { const a = j / 8 * TAU + q * 3; const r = (150 - q * 130) * (1 + i * 0.25); j ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7); } ctx.stroke(); } ctx.restore(); }, 1.0);
  FX.text(x, y - 50, 'ELIMINATED FROM THE ARENA', AG.GOLD, 16, { life: 1.3, pop: 1.5, stroke: '#000000' });
});

/* ---------- looks: the floating cosmic core with a portal inside, dimensional rings and arena fragments ---------- */
Object.assign(PATTERN_FN, {
  arenagod(g, R, d, rng) {
    const gr = g.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.05, 0, 0, R); gr.addColorStop(0, '#3a1670'); gr.addColorStop(0.55, '#12052a'); gr.addColorStop(1, '#030008'); g.fillStyle = gr; g.fillRect(-R, -R, 2 * R, 2 * R);
    _stars(g, R, 34, rng, ['#ffffff', '#ffd54f', '#d1b3ff']);
    for (let i = 0; i < 5; i++) { g.strokeStyle = rgba(i % 2 ? AG.GOLD : AG.PURPLE, 0.55); g.lineWidth = R * 0.03; g.beginPath(); g.arc(0, 0, R * (0.18 + i * 0.07), i * 1.3, i * 1.3 + 4.2); g.stroke(); }   // the portal inside the core
    _blob(g, 0, 0, R * 0.22, '#ffffff', 0.9); _blob(g, 0, 0, R * 0.42, AG.PURPLE, 0.5);
    g.strokeStyle = rgba(AG.GOLD, 0.95); g.lineWidth = R * 0.06; g.beginPath(); g.ellipse(0, 0, R * 0.96, R * 0.2, 0.3, 0, TAU); g.stroke();
    g.fillStyle = AG.GOLD; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; g.fillRect(Math.cos(a) * R * 0.72 - R * 0.04, Math.sin(a) * R * 0.72 - R * 0.04, R * 0.08, R * 0.08); }
  },
  arenagod2(g, R, d, rng) {        // THE ABSOLUTE ARENA GOD: a massive glowing cosmic core
    PATTERN_FN.arenagod(g, R, d, rng);
    const gr = g.createRadialGradient(0, 0, R * 0.05, 0, 0, R); gr.addColorStop(0, 'rgba(255,248,225,0.9)'); gr.addColorStop(0.4, 'rgba(255,213,79,0.35)'); gr.addColorStop(1, 'rgba(156,77,255,0)'); g.fillStyle = gr; g.fillRect(-R, -R, 2 * R, 2 * R);
    _blob(g, 0, 0, R * 0.3, '#ffffff', 1);
  },
});
for (const p of ['arenagod', 'arenagod2']) if (!PATTERNS.includes(p)) PATTERNS.push(p);
Object.assign(SUP.deco, {
  agrings(ctx, r, d, t, front) {          // rotating dimensional rings (pseudo-3D: back half behind the ball)
    const n = d.agRings || 1;
    for (let k = 0; k < n; k++) {
      ctx.save(); ctx.rotate(k * 1.1 + t * 0.2 * (k % 2 ? -1 : 1)); const R = r * (1.35 + k * 0.15), sq = 0.32 + k * 0.08;
      ctx.strokeStyle = rgba(k % 2 ? AG.GOLD : AG.PURPLE, front ? 0.95 : 0.4); ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.beginPath(); ctx.ellipse(0, 0, R, R * sq, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); ctx.stroke();
      if (front) { const b = t * (1.4 + k * 0.4); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(Math.cos(b) * R, Math.abs(Math.sin(b)) * R * sq, Math.max(1.5, r * 0.06), 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  },
  agfrags(ctx, r, d, t, front) {          // floating fragments of arenas (hexagon tiles with a gold edge)
    const n = d.agFrags || 3;
    for (let i = 0; i < n; i++) { const a = t * 0.5 + i / n * TAU, R = r * (1.6 + (i % 2) * 0.2), y = Math.sin(a) * R * 0.42; if ((y > 0) !== !!front) continue;
      ctx.save(); ctx.translate(Math.cos(a) * R, y - r * 0.15); ctx.rotate(t + i); const s = r * 0.2;
      ctx.fillStyle = rgba(AG.COSMIC, 0.9); ctx.strokeStyle = AG.GOLD; ctx.lineWidth = 1.5; ctx.beginPath(); for (let j = 0; j <= 6; j++) { const b = j / 6 * TAU; j ? ctx.lineTo(Math.cos(b) * s, Math.sin(b) * s * 0.6) : ctx.moveTo(Math.cos(b) * s, Math.sin(b) * s * 0.6); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  },
  agaura(ctx, r, d, t, front) {           // THE ABSOLUTE ARENA GOD: a celestial aura of light rays
    if (front) return; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + t * 0.15, L2 = r * (1.85 + 0.2 * Math.sin(t * 2 + i)); const g = ctx.createLinearGradient(0, 0, Math.cos(a) * L2, Math.sin(a) * L2); g.addColorStop(0, rgba(AG.GOLD, 0.35)); g.addColorStop(1, 'rgba(156,77,255,0)'); ctx.strokeStyle = g; ctx.lineWidth = r * 0.12; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * L2, Math.sin(a) * L2); ctx.stroke(); }
    ctx.restore();
  },
});
const AG_DESIGN = D(AG.BLACK, AG.PURPLE, AG.GOLD, 'arenagod', [], '', { glow: 1.9, sdeco: ['agrings', 'agfrags'], agRings: 1, agFrags: 3, sfx: { wave: 'triangle', pitch: 0.8 } });

/* ---------- the ball ---------- */
SUP.exclusiveGodIds = SUP.exclusiveGodIds || [];
function exclusiveGodBall(def, cfg, extra) {
  godBall(def, cfg);
  Object.assign(def, { paid: true, free: false, exclusive10: true, isNew: true, unlockAll: true, update10: true }, extra);
  SUP.godIds.splice(SUP.godIds.indexOf(def.id), 1); SUP.exclusiveGodIds.push(def.id);
  return def;
}
const AG_REWRITE_SKILL = Object.assign(S('REALITY ARENA REWRITE', 'ag_rewrite', 22, 70, AG.GOLD), { formOnly: 2 });
exclusiveGodBall(B(AG.id, 'THE ARENA GOD BALL', 'God', AG.RARITY, [138, 90, 76, 82, 30], AG_DESIGN,
  [S('ARENA CREATION', 'ag_create', 13, 60, AG.PURPLE), S('DIMENSIONAL INVITATION', 'ag_invite', 16, 55, AG.GOLD), S('BEYOND THE ARENA', 'ag_beyond', 14, 65, AG.VIOLET),
    S('NAME ERASURE', 'ag_erase', 15, 45, AG.PURPLE), S('REALM COLLAPSE', 'ag_collapse', 11, 80, AG.GOLD), AG_REWRITE_SKILL],
  U('THE INFINITE BATTLEFIELD', 'ag_infinite', 115, AG.GOLD), 'tactical', { desc: 'TRANSCENDENT EXCLUSIVE • PHP 999. THE MASTER OF BATTLE REALMS: it builds arenas, invites rivals to duels in its own dimension, rises above the battlefield and rewrites the arena itself.' }), {
  godClass: 'TRANSCENDENT EXCLUSIVE • ' + AG.TITLE, formMul: [1, 1.08, 1.14], skillK: [1.05, 0.88, 0.7],
  forms: [{ name: 'ARENA OVERLORD', design: { agRings: 1, agFrags: 3 } },
    { name: 'DIMENSIONAL EMPEROR', design: { c3: AG.GOLD, agRings: 2, agFrags: 5, glow: 2.2, sdeco: ['agrings', 'agfrags'] } },
    { name: 'THE ABSOLUTE ARENA GOD', design: { c1: '#0b0420', c2: AG.GOLD, c3: '#ffffff', pat: 'arenagod2', agRings: 4, agFrags: 7, glow: 2.8, sdeco: ['agaura', 'agrings', 'agfrags'] } }],
  finalUlt: U('THE LAST ARENA STANDING', 'ag_laststand', 125, '#ffffff'), sound: { base: 147, wave: 'triangle', slide: 1.3, noise: 2200 },
  passiveInfo: { name: 'OWNER OF ALL ARENAS', desc: 'Hits, arena skills and duels fill ARENA ENERGY (never above 100). From 50: ARENA SURGE — its arena effects last 1 s longer, it raises one more platform and flies a little longer. At 100 the next Arena Creation or Realm Collapse is EMPOWERED (bigger, plus a wave), then the meter starts again.' },
  formPassive: ['Arena Energy as described.', 'Duels fill it faster.', 'Every arena skill is a little stronger.'],
  passive: {
    init(f) { f.sx.agE = 0; agMeter(f); },
    tick(f) { const S = f.sx; if (S.agE >= 100 && !S.agFullShown) { S.agFullShown = true; if (!FX.off) { FX.text(f.x, f.y - f.r - 44, 'ARENA ENERGY FULL', AG.GOLD, 17, { life: 1.2, pop: 1.5 }); FX.ring(f.x, f.y, AG.GOLD, f.r * 2.6, 0.4, 6, f.r); } } if (S.agE < 100) S.agFullShown = false; },
  },
  fx: {
    idle: (f) => { if (Math.random() < 0.55) { const a = Math.random() * TAU, R = f.r * (1.3 + Math.random() * 0.8); FX.p(f.x + Math.cos(a) * R, f.y + Math.sin(a) * R, -Math.cos(a) * 30, -Math.sin(a) * 30, 0.6, 2 + Math.random() * 2, Math.random() < 0.5 ? AG.GOLD : AG.PURPLE, 'spark', 0); } },
    bounce: (f, x, y) => { FX.ring(x, y, AG.GOLD, 46, 0.25, 4, 6); },
    victory: (f) => { agSound('raise'); vfx((ctx, q) => { for (let i = 0; i < 4; i++) vMiniArena(ctx, f.x, f.y - 40 - i * 34 * q, 60 + i * 20, 1 - q * 0.6, q * 4 + i); }, 1.8);
      FX.text(f.x, f.y - f.r - 90, f.form === 2 ? 'THE LAST ARENA STANDING' : AG.TITLE, AG.GOLD, 20, { life: 1.8, stroke: '#000000' }); FX.burst(f.x, f.y, AG.GOLD, 60, 600, 6, 1.1, 'shard'); },
    defeat: (f) => { for (let i = 0; i < 9; i++) FX.p(f.x, f.y, (Math.random() - 0.5) * 520, -Math.random() * 420, 1.2, 9, i % 2 ? AG.GOLD : AG.PURPLE, 'shard', 1, 600); FX.burst(f.x, f.y, '#000000', 30, 300, 7, 0.9, 'smoke'); },
    entrance: (f) => { agSound('gate'); vfx((ctx, q) => { vArenaPortal(ctx, f.x, f.y - 80 * (1 - q), 90 * Math.sin(Math.PI * Math.min(1, q * 1.2)), Math.sin(Math.PI * q), q * 5); vMiniArena(ctx, f.x, f.y + 8, 110 * Math.min(1, q * 2), 1 - q, q * 2); }, 1.6); },
  },
}, { pricePhp: AG.PRICE_PHP, buyLabel: 'PHP 999', titleText: AG.TITLE,
  purchaseCosmetics: ['title_battlerealms', 'aura_arenagod', 'trail_arenagod', 'hit_arenagod', 'win_arenagod'] });
/* its spawn animation plays at the start of every battle (and a transformation sound for each form) */
{ const si = supremeInit; supremeInit = function (f, o) { si(f, o); if (isAG(f) && !FX.off && BATTLE) after(0.05, () => { const fx = SUP.fx[AG.id]; if (f.alive && fx.entrance) fx.entrance(f); }); }; }
{ const ff = finishForm; finishForm = function (f, k) { ff(f, k); if (isAG(f) && !FX.off) { agSound('transform', k); FX.text(f.x, f.y + f.r + 34, f.baseDef.forms[k].name, AG.GOLD, 18, { life: 1.6 }); } }; }
if (typeof COSMETICS !== 'undefined' && !COSMETICS.some(c => c.id === 'title_battlerealms')) COSMETICS.push(
  { id: 'title_battlerealms', slot: 'title', name: AG.TITLE, color: AG.GOLD, exclusive: AG.id },
  { id: 'aura_arenagod', slot: 'aura', name: 'Battle Realm Aura', color: AG.PURPLE, exclusive: AG.id },
  { id: 'trail_arenagod', slot: 'trail', name: 'Cosmic Arena Trail', color: 'celestial', exclusive: AG.id },
  { id: 'hit_arenagod', slot: 'hit', name: 'Arena Collapse Elimination', color: AG.GOLD, exclusive: AG.id },
  { id: 'win_arenagod', slot: 'victory', name: 'Last Arena Standing Victory', exclusive: AG.id });

/* ---------- AI: when each ability is worth it ---------- */
Object.assign(SUP.scoreFn, {
  ag_create: (ai, s, c) => (c.d < 420 ? 0.85 : c.d < 650 ? 0.5 : 0.2),
  ag_invite: (ai, s, c) => { const t = c.t; if (!t || t.boss || t.isClone || (t.dim || 0) !== 0 || (t.sx && t.sx.agInvImmT > 0) || (ai.f.dim || 0) !== 0) return 0; return c.d < 520 ? 0.6 + (c.tR < 0.5 ? 0.3 : 0) : 0.2; },
  ag_beyond: (ai, s, c) => { const f = ai.f; if (f.sx && f.sx.flying) return 0; return (c.th || rgIncoming(f, 320) ? 0.75 : 0.35) + (c.myR < 0.4 ? 0.25 : 0); },
  ag_erase: (ai, s, c) => (c.t && c.t.sx && c.t.sx.eraseImmT > 0 ? 0.1 : c.t && c.t.ultMeter >= 55 ? 0.95 : 0.4),
  ag_collapse: (ai, s, c) => (c.d < 560 ? 0.8 + (ai.f.sx.agE >= 100 ? 0.2 : 0) : 0.3),
  ag_rewrite: (ai, s, c) => (BATTLE.agRewrite ? 0 : 0.9),
});
if (typeof NEW26 === 'object') delete NEW26[AG.id];
if (window.NBB_CORE) Object.assign(window.NBB_CORE, { ARENA, AG, ARENA_THEMES, BP_LIMITS, SECRET_DIMENSION, validateBlueprint, buildFromBlueprint, AG_REWRITE_BP, exclusiveGodIds: () => SUP.exclusiveGodIds.slice() });
invalidateRegistry();
