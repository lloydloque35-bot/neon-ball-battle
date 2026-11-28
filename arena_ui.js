/* =====================================================================
   NEON BALL BATTLE 2.10.0 — THE ARENA GOD BALL & CUSTOM ARENAS: screens (browser only — not loaded on the server)

   - 🏟 ARENA CREATOR: build arenas on a touch-friendly board (pillars, walls, gravity wells, platforms, portals, spawn
     points), pick a theme and rules, save them on your account, share the code, play them against the AI, like them,
     see the most popular arenas and the Secret Dimension challenge.
   - Online: Arena God owners host rooms in their arenas (invite-only, spectators allowed, ARENA BOSS RAID) and send
     DIMENSIONAL INVITATIONS — the other player always sees Accept / Decline. Anyone can watch an allowed match by code.
   - Shop card, lobby showcase and an inspection view (all 3 forms) for THE ARENA GOD BALL.
   Nothing here unlocks or saves anything by itself: ownership, arenas, rooms and challenges are checked by the server.
   ===================================================================== */
(function () {
  if (window.NBB_HEADLESS || typeof UI === 'undefined' || typeof AG === 'undefined') return;
  const css = `
  .ag-show{position:relative;border-radius:16px;overflow:hidden;margin:6px 0 10px;padding:12px;border:1px solid rgba(255,213,79,.55);cursor:pointer;color:#fff;
    background:radial-gradient(circle at 20% 50%,rgba(156,77,255,.55),rgba(7,3,15,.96) 55%),linear-gradient(90deg,#07030f,#2a0e4d 60%,#3d2b00)}
  .ag-show::after{content:'';position:absolute;inset:0;background:linear-gradient(100deg,transparent 40%,rgba(255,213,79,.22) 50%,transparent 60%);background-size:250% 100%;animation:agSweep 5s linear infinite;pointer-events:none}
  @keyframes agSweep{from{background-position:120% 0}to{background-position:-120% 0}}
  .ag-show .row1{display:flex;gap:12px;align-items:center}.ag-show .k{font-size:11px;font-weight:900;letter-spacing:2px;color:#ffd54f}.ag-show .n{font-size:20px;font-weight:900;letter-spacing:1px}
  .ag-card{border-radius:16px;border:1px solid rgba(255,213,79,.7);padding:14px;color:#fff;background:radial-gradient(circle at 15% 30%,rgba(156,77,255,.45),rgba(7,3,15,.97) 60%);display:flex;flex-direction:column;gap:8px;margin-bottom:12px}
  .ag-card .top{display:flex;gap:14px;align-items:center;flex-wrap:wrap}.ag-card .t{font-size:22px;font-weight:900;letter-spacing:1px}.ag-card .s{font-size:12px;color:#d1b3ff;font-weight:800;letter-spacing:1px}
  .ag-card .price{font-size:24px;font-weight:900;color:#ffe082}.ag-card .row{display:flex;gap:8px;flex-wrap:wrap}.ag-card .row .btn{flex:1;min-width:130px}
  .ag-perks{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:6px;font-size:12px}.ag-perks span{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:6px}
  .ag-ed{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
  .ag-board{width:100%;max-width:min(760px,${(ARENA.w / ARENA.h * 78).toFixed(1)}vh);aspect-ratio:${(ARENA.w / ARENA.h).toFixed(3)};border-radius:12px;border:2px solid rgba(255,213,79,.6);touch-action:none;display:block;background:#07030f}
  .ag-tools{display:flex;flex-wrap:wrap;gap:6px}.ag-tools button{min-height:42px;min-width:42px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:#120a2a;color:#fff;font:inherit;font-weight:800;font-size:12px;padding:0 10px;cursor:pointer}
  .ag-tools button.on{background:#ffd54f;color:#1b1200;border-color:#ffd54f}
  .ag-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px}.ag-fields label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:800}
  .ag-fields input,.ag-fields select{min-height:40px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:#0c1330;color:#fff;padding:0 8px;font:inherit}
  .ag-err{color:#ff8a80;font-size:12px}.ag-ok{color:#69f0ae;font-size:12px}
  .ag-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
  .ag-item{border-radius:12px;border:1px solid rgba(209,179,255,.4);background:rgba(18,8,40,.9);padding:10px;display:flex;flex-direction:column;gap:6px}
  .ag-item .code{font-family:monospace;font-size:16px;font-weight:900;letter-spacing:2px;color:#ffd54f}
  .ag-item .row{display:flex;gap:6px;flex-wrap:wrap}.ag-item .row .btn{flex:1;min-width:90px}
  .ag-pop{max-width:420px;margin:0 auto;text-align:center}.ag-pop .big{font-size:22px;font-weight:900;color:#ffd54f}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const def = () => getBall(AG.id);
  let ME = null;          // GET /api/arenas/me
  async function loadMe() { if (!online()) return (ME = null); try { ME = await API.get('/api/arenas/me'); } catch (e) { ME = null; } return ME; }
  const rights = () => ME ? ME.rights : { owner: !!(def() && canUseBall(def())), secret: false };

  /* ---------------- inspection view (all 3 forms, skills, passive, ultimates) ---------------- */
  function inspect(form = 0) {
    const b = def(); if (!b) return;
    const fd = typeof formDef === 'function' ? formDef(b, form) : b;
    const cv = ballCanvas(fd, 220, { big: true }); UI.addLive(cv, fd, { size: 220, big: true });
    const tabs = h('div', { class: 'row', style: { gap: '6px', justifyContent: 'center', flexWrap: 'wrap' } }, ...b.forms.map((f, i) => h('button', { class: 'btn small' + (i === form ? ' gold' : ''), onclick: () => inspect(i) }, ['Form 1', 'Form 2', 'Form 3'][i] + ' — ' + f.name)));
    const sk = h('div', { style: { textAlign: 'left', fontSize: '13px', display: 'grid', gap: '6px', maxHeight: '38vh', overflow: 'auto' } },
      ...b.skills.map(s => h('div', {}, h('b', {}, s.name + (s.formOnly != null ? ' (FINAL FORM ONLY)' : '')), h('div', { class: 'muted' }, (SKILL_TYPES[s.type].forms || [SKILL_TYPES[s.type].desc])[form]))),
      h('div', {}, h('b', {}, 'PASSIVE — ' + b.passiveInfo.name), h('div', { class: 'muted' }, b.passiveInfo.desc)),
      h('div', {}, h('b', {}, (form === 2 ? 'FINAL ULTIMATE — ' + b.finalUlt.name : 'ULTIMATE — ' + b.ult.name)), h('div', { class: 'muted' }, ULT_TYPES[form === 2 ? b.finalUlt.type : b.ult.type])));
    const owned = canUseBall(b);
    UI.modal(h('div', { style: { textAlign: 'center', maxWidth: '560px', margin: '0 auto' } },
      h('div', { style: { fontSize: '11px', fontWeight: 900, letterSpacing: '2px', color: '#d1b3ff', padding: '0 40px' } }, 'TRANSCENDENT EXCLUSIVE • INSPECTION'), h('h2', { style: { margin: '4px 0' } }, b.name),
      h('div', { style: { color: '#ffd54f', fontWeight: 900 } }, AG.TITLE), h('div', { style: { margin: '8px auto', width: '220px', height: '220px' } }, cv), tabs, h('h3', { style: { margin: '8px 0 4px' } }, b.forms[form].name), sk,
      h('div', { class: 'row', style: { gap: '8px', marginTop: '10px', justifyContent: 'center', flexWrap: 'wrap' } },
        owned ? h('span', { class: 'gshop-owned' }, '✔ YOU OWN IT') : h('button', { class: 'btn gold', onclick: () => { UI.closeModal(); buy(); } }, '💎 Buy — PHP ' + AG.PRICE_PHP),
        h('button', { class: 'btn', onclick: () => { UI.closeModal(); Game.tryGod(AG.id, form); } }, '▶ Free practice test (this form)'))));
  }
  const buy = () => { if (!online()) return toast('Sign in first: purchases are saved on your account.', 'bad'); if (typeof godBuy === 'function') godBuy(AG.id); };
  window.AG_UI = { inspect };

  /* ---------------- shop card ---------------- */
  const rgs = UI.render_godshop;
  UI.render_godshop = async function (...a) {
    await rgs.apply(this, a);
    const body = $('#godShopBody'), b = def(); if (!body || !b) return; $('#agShop')?.remove();
    const owned = canUseBall(b), cv = ballCanvas(b, 110, { big: true }); this.addLive(cv, b, { size: 110, big: true });
    const card = h('div', { id: 'agShop', class: 'ag-card' },
      h('div', { class: 'top' }, cv, h('div', { style: { flex: 1, minWidth: '200px' } }, h('div', { class: 's' }, 'TRANSCENDENT EXCLUSIVE • UPDATE 2.10.0'), h('div', { class: 't' }, b.name), h('div', { style: { color: '#ffd54f', fontWeight: 900, fontSize: '13px' } }, AG.TITLE),
        owned ? h('span', { class: 'gshop-owned' }, '✔ YOU OWN THE ARENA GOD BALL') : h('div', { class: 'price' }, 'PHP ' + AG.PRICE_PHP, ' ', h('small', { class: 'muted' }, 'one-time • yours forever')))),
      h('div', { class: 'ag-perks' }, ...['6 exclusive abilities (one only in its final form)', '3 transformations, 2 cinematic ultimates', '🏟 Arena Creator: bigger arenas + 2 exclusive themes', 'Host rooms in your arenas (invite-only, spectators)', '✉ Dimensional Invitations to any online player', '🏟 Arena Boss Raids for up to 4 friends', 'Title MASTER OF BATTLE REALMS + ranking badge', 'Exclusive aura, trail, elimination and victory effects'].map(t => h('span', {}, t))),
      h('div', { class: 'row' }, owned ? null : h('button', { class: 'btn gold big', onclick: buy }, '💎 Buy — PHP ' + AG.PRICE_PHP), h('button', { class: 'btn', onclick: () => inspect(0) }, '👁 Inspect'), h('button', { class: 'btn', onclick: () => Game.tryGod(AG.id, 2) }, '▶ Free practice test')),
      h('small', { class: 'muted' }, 'Paid once with GCash, Maya, a bank app (QR) or PayMongo. It unlocks only after the payment is verified by the server — the game never asks for passwords, PINs or OTPs. It is strong, not unbeatable: its value is its arena powers and looks.'));
    body.insertBefore(card, body.firstChild);
  };

  /* ---------------- lobby showcase + menu button ---------------- */
  const rm = UI.render_menu;
  UI.render_menu = function (...a) {
    const r = rm.apply(this, a);
    try {
      const wrap = $('.menu-wrap'), b = def(); if (!wrap || !b) return r; $('#agShow')?.remove();
      const cv = ballCanvas(b, 70, { big: true }); this.addLive(cv, b, { size: 70, big: true });
      const box = h('div', { id: 'agShow', class: 'ag-show', role: 'button', tabindex: '0', onclick: () => inspect(0) },
        h('div', { class: 'row1' }, cv, h('div', {}, h('div', { class: 'k' }, 'TRANSCENDENT EXCLUSIVE • NEW 2.10.0'), h('div', { class: 'n' }, 'THE ARENA GOD BALL'), h('div', { style: { fontSize: '12px', color: '#d1b3ff' } }, AG.TITLE + ' • ' + (canUseBall(b) ? '✔ OWNED' : 'PHP ' + AG.PRICE_PHP) + ' • tap to inspect'))));
      const rg = $('#rgShow'); if (rg) rg.after(box); else wrap.insertBefore(box, wrap.querySelector('.menu-buttons'));
      const btns = wrap.querySelector('.menu-buttons'); if (btns && !$('#menuArenas')) btns.insertBefore(h('button', { class: 'btn', id: 'menuArenas', onclick: () => UI.show('arenas') }, '🏟 Arena Creator'), $('#menuGods29') ? $('#menuGods29').nextSibling : btns.children[2] || null);
    } catch (e) { /* optional */ }
    return r;
  };

  /* ---------------- 🏟 ARENA CREATOR ---------------- */
  { const sec = document.createElement('section'); sec.id = 'scr-arenas'; sec.className = 'screen';
    sec.innerHTML = '<header class="scr-head"><button class="back" data-back>‹ Back</button><h2>🏟 Arena Creator</h2><div class="pill">🪙 <b class="coinVal">0</b></div></header><div class="scr-body" id="arenasBody"></div>';
    ($('#screens') || document.body).appendChild(sec); sec.querySelector('[data-back]').addEventListener('click', () => UI.show('menu')); }
  const blank = () => ({ name: 'My Arena', theme: 'cosmic', solids: [], walls: [], wells: [], plats: [], portals: [], spawns: [[0.1, 0.5], [0.9, 0.5]], hazards: { rift: false, law: false }, rules: { time: 90, countdown: 3, guardian: false } });
  const ED = { tab: 'build', bp: blank(), id: null, tool: 'solid', pending: null, found: null, top: null };
  const TOOLS = [['solid', '⬢ Pillar'], ['wall', '▬ Wall'], ['pull', '◎ Gravity well'], ['push', '◉ Repulsor'], ['plat', '⬡ Platform'], ['mplat', '⟳ Moving platform'], ['portal', '◈ Portal pair'], ['spawn', '⚑ Spawn'], ['erase', '✕ Erase']];
  function drawBoard(cv, bp, pending) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, P = (x, y) => [x * W, y * H], T = ARENA_THEMES[bp.theme] || ARENA_THEMES.cosmic, k = W / ARENA.w;
    const gr = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.6); gr.addColorStop(0, T.b); gr.addColorStop(1, T.a); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = rgba(T.line, 0.15); for (let x = 0; x < W; x += W / 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += H / 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (const w of bp.wells) { const [x, y] = P(w[0], w[1]); g.strokeStyle = w[3] > 0 ? T.line : T.glow; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.arc(x, y, w[2] * k, 0, TAU); g.stroke(); g.setLineDash([]); g.fillStyle = '#fff'; g.font = '700 11px sans-serif'; g.textAlign = 'center'; g.fillText(w[3] > 0 ? 'PULL' : 'PUSH', x, y + 4); }
    for (const p of bp.plats) { const [x, y] = P(p[0], p[1]); g.fillStyle = rgba(T.glow, 0.25); g.strokeStyle = T.glow; g.lineWidth = 2; g.beginPath(); g.arc(x, y, p[2] * k, 0, TAU); g.fill(); g.stroke(); if (p[3]) { g.fillStyle = '#fff'; g.fillText('⟳', x, y + 4); } }
    for (const q of bp.portals) { for (const [x, y] of [P(q[0], q[1]), P(q[2], q[3])]) { g.strokeStyle = T.line; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 40 * k, 32 * k, 0, 0, TAU); g.stroke(); } const [a, b] = P(q[0], q[1]), [c, d] = P(q[2], q[3]); g.setLineDash([4, 6]); g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); g.setLineDash([]); }
    for (const w of bp.walls) { const [a, b] = P(w[0], w[1]), [c, d] = P(w[2], w[3]); g.strokeStyle = T.solid; g.lineWidth = Math.max(4, 16 * k); g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
    for (const s of bp.solids) { const [x, y] = P(s[0], s[1]); g.fillStyle = T.solid; g.strokeStyle = T.glow; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s[2] * k, 0, TAU); g.fill(); g.stroke(); }
    bp.spawns.forEach((s, i) => { const [x, y] = P(s[0], s[1]); g.fillStyle = i % 2 ? '#ff3355' : '#29e3ff'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); g.fillStyle = '#000'; g.font = '900 11px sans-serif'; g.textAlign = 'center'; g.fillText(String(i + 1), x, y + 4); });
    if (pending) { const [x, y] = P(pending[0], pending[1]); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 10, 0, TAU); g.stroke(); }
  }
  function boardTap(cv, ev, redraw) {
    const r = cv.getBoundingClientRect(), x = clamp((ev.clientX - r.left) / r.width, 0, 1), y = clamp((ev.clientY - r.top) / r.height, 0, 1), R3 = v => Math.round(v * 1000) / 1000, bp = ED.bp, pt = [R3(x), R3(y)];
    switch (ED.tool) {
      case 'solid': bp.solids.push([...pt, 36]); break;
      case 'pull': bp.wells.push([...pt, 100, 1]); break;
      case 'push': bp.wells.push([...pt, 100, -1]); break;
      case 'plat': bp.plats.push([...pt, 60, 0]); break;
      case 'mplat': bp.plats.push([...pt, 56, 1]); break;
      case 'spawn': if (bp.spawns.length >= 6) bp.spawns.shift(); bp.spawns.push(pt); break;
      case 'wall': case 'portal': if (!ED.pending) { ED.pending = pt; break; } (ED.tool === 'wall' ? bp.walls : bp.portals).push([...ED.pending, ...pt]); ED.pending = null; break;
      case 'erase': { const d = (a, b) => Math.hypot((a[0] - b[0]) * 2, a[1] - b[1]); let best = null, bd = 0.08;
        for (const key of ['solids', 'wells', 'plats', 'spawns']) bp[key].forEach((o, i) => { const dd = d(o, pt); if (dd < bd) { bd = dd; best = [key, i]; } });
        for (const key of ['walls', 'portals']) bp[key].forEach((o, i) => { const dd = Math.min(d(o, pt), d([o[2], o[3]], pt)); if (dd < bd) { bd = dd; best = [key, i]; } });
        if (best && !(best[0] === 'spawns' && bp.spawns.length <= 2)) bp[best[0]].splice(best[1], 1); break; }
    }
    Sound.play('click'); redraw();
  }
  async function saveArena() {
    if (!online()) return toast('Sign in to save arenas on your account (you can still play them here against the AI).', 'bad');
    const r = await act(() => Online.post('/api/arenas/save', { id: ED.id, bp: ED.bp }));
    if (r && r.arena) { ED.id = r.arena.id; toast(`🏟 <b>${esc(r.arena.name)}</b> saved — code <b>${esc(r.arena.code)}</b>`, 'gold'); await loadMe(); UI.render_arenas(); }
  }
  function playHere(bp, code) {
    Object.assign(Game.setup, { mode: '1v1', blueprint: bp, arenaCode: code || null, arena: 'classic' });
    toast(`🏟 Arena <b>${esc(bp.name)}</b> selected — choose your ball and press START.`);
    UI.show('select');
  }
  function hostHere(code) { PvP.hostArena = code; PvP.mode = 'duel'; UI.show('pvp'); }
  const itemCard = (a, mine) => h('div', { class: 'ag-item' },
    h('b', {}, a.name), h('small', { class: 'muted' }, `${(ARENA_THEMES[a.theme] || {}).name || a.theme}${a.author ? ' • by ' + a.author : ''} • ▶ ${fmtNum(a.plays || 0)} plays • ♥ ${fmtNum(a.likes || 0)}`),
    h('div', {}, 'Code: ', h('span', { class: 'code' }, a.code)),
    h('div', { class: 'row' },
      h('button', { class: 'btn small primary', onclick: async () => { const bp = a.bp || (await API.get('/api/arenas/code/' + a.code)).arena.bp; playHere(bp, a.code); } }, '▶ Play vs AI'),
      mine ? h('button', { class: 'btn small', onclick: () => { ED.bp = JSON.parse(JSON.stringify(a.bp)); ED.id = a.id; ED.tab = 'build'; UI.render_arenas(); } }, '✎ Edit') : h('button', { class: 'btn small', onclick: () => act(() => Online.post('/api/arenas/like', { code: a.code }), r => toast(r.already ? 'You already liked it' : '♥ Liked!')) }, '♥ Like'),
      mine && rights().owner ? h('button', { class: 'btn small gold', onclick: () => hostHere(a.code) }, '🏠 Host room') : null,
      h('button', { class: 'btn small', onclick: () => { try { navigator.clipboard.writeText(a.code); toast('Code copied: ' + a.code); } catch (e) { toast('Code: ' + a.code); } } }, '⧉ Copy code'),
      mine ? h('button', { class: 'btn small', onclick: () => UI.confirm(`Delete <b>${esc(a.name)}</b>? Its code stops working.`, () => act(() => Online.post('/api/arenas/delete', { id: a.id }), async () => { await loadMe(); UI.render_arenas(); }), 'Delete') }, '🗑') : null));
  UI.render_arenas = async function () {
    const body = $('#arenasBody'); if (!body) return; body.innerHTML = '';
    if (online() && !ME) await loadMe();
    const R = rights(), tabs = h('div', { class: 'tabs' });
    for (const [k, l] of [['build', '✎ Build'], ['mine', '📁 My arenas'], ['code', '🔎 Play a code'], ['top', '🏆 Top arenas'], ['secret', '✦ Secret Dimension']]) tabs.append(h('button', { class: 'tab' + (ED.tab === k ? ' active' : ''), onclick: () => { ED.tab = k; this.render_arenas(); } }, l));
    body.append(h('div', { class: 'gshop-note' }, R.owner ? '🏟 You own THE ARENA GOD BALL: bigger arenas, the Golden Throne and Battle Realm themes, guardian orbs, and hosting rooms in your arenas.' : 'Anyone can build small arenas, share them and play them against the AI. Owners of THE ARENA GOD BALL build bigger arenas, get 2 exclusive themes and host online rooms in them.'), tabs);
    if (ED.tab === 'build') {
      const bp = ED.bp, L = BP_LIMITS[R.owner ? 'owner' : 'basic'], cv = h('canvas', { class: 'ag-board', width: 1024, height: Math.round(1024 * ARENA.h / ARENA.w) });
      const status = h('div', {}); const redraw = () => { drawBoard(cv, ED.bp, ED.pending); const v = validateBlueprint(ED.bp, R); status.innerHTML = '';
        status.append(h('div', { class: 'muted small' }, `Pillars ${bp.solids.length}/${L.solids} • Walls ${bp.walls.length}/${L.walls} • Wells ${bp.wells.length}/${L.wells} • Platforms ${bp.plats.length}/${L.plats} • Portals ${bp.portals.length}/${L.portals} • Spawns ${bp.spawns.length}/6`),
          v.ok ? h('div', { class: 'ag-ok' }, '✔ This arena is valid.') : h('div', { class: 'ag-err' }, '⚠ ' + v.errors.join(' • '))); };
      cv.addEventListener('pointerdown', ev => { ev.preventDefault(); boardTap(cv, ev, redraw); });
      const tools = h('div', { class: 'ag-tools' }, ...TOOLS.map(([k, l]) => h('button', { class: ED.tool === k ? 'on' : '', onclick: () => { ED.tool = k; ED.pending = null; this.render_arenas(); } }, l)));
      const themes = (ME && ME.themes) || Object.entries(ARENA_THEMES).map(([id, t]) => ({ id, name: t.name, usable: !(t.exclusive && !R.owner) && !(t.secret && !R.secret) }));
      const fld = (label, el) => h('label', {}, label, el);
      const fields = h('div', { class: 'ag-fields' },
        fld('Arena name', h('input', { value: bp.name, maxlength: 24, oninput: e => { bp.name = e.target.value; } })),
        fld('Theme', h('select', { onchange: e => { bp.theme = e.target.value; redraw(); } }, ...themes.map(t => h('option', { value: t.id, selected: bp.theme === t.id, disabled: !t.usable }, t.name + (t.usable ? '' : ' 🔒'))))),
        fld('Sudden death after (s)', h('input', { type: 'number', min: 30, max: 300, step: 10, value: bp.rules.time, onchange: e => { bp.rules.time = clamp(+e.target.value || 90, 30, 300); } })),
        fld('Start countdown', h('select', { onchange: e => { bp.rules.countdown = +e.target.value; } }, h('option', { value: 3, selected: bp.rules.countdown !== 0 }, '3 – 2 – 1'), h('option', { value: 0, selected: bp.rules.countdown === 0 }, 'None'))),
        fld('Void rifts (left)', h('select', { onchange: e => { bp.hazards.rift = e.target.value === '1'; } }, h('option', { value: '0', selected: !bp.hazards.rift }, 'Off'), h('option', { value: '1', selected: bp.hazards.rift }, 'On'))),
        fld('Law pulses (right)', h('select', { onchange: e => { bp.hazards.law = e.target.value === '1'; } }, h('option', { value: '0', selected: !bp.hazards.law }, 'Off'), h('option', { value: '1', selected: bp.hazards.law }, 'On'))),
        R.owner ? fld('Arena Guardian orbs', h('select', { onchange: e => { bp.rules.guardian = e.target.value === '1'; } }, h('option', { value: '0', selected: !bp.rules.guardian }, 'Off'), h('option', { value: '1', selected: bp.rules.guardian }, 'On (shield each entrance for 6 s)'))) : null);
      body.append(h('div', { class: 'ag-ed' }, tools, h('small', { class: 'muted' }, ED.tool === 'wall' || ED.tool === 'portal' ? 'Tap the start point, then the end point.' : ED.tool === 'erase' ? 'Tap an object to remove it.' : 'Tap the board to place it.'), cv, status, fields,
        h('div', { class: 'row', style: { gap: '8px', flexWrap: 'wrap' } },
          h('button', { class: 'btn gold', onclick: saveArena }, ED.id ? '💾 Save changes' : '💾 Save arena'),
          h('button', { class: 'btn primary', onclick: () => { const v = validateBlueprint(ED.bp, R); if (!v.ok) return toast('⚠ ' + esc(v.errors[0]), 'bad'); playHere(v.bp, null); } }, '▶ Test it vs AI'),
          h('button', { class: 'btn', onclick: () => { ED.bp = blank(); ED.id = null; ED.pending = null; this.render_arenas(); } }, '✚ New arena'))));
      redraw();
    } else if (ED.tab === 'mine') {
      if (!online()) { body.append(h('p', { class: 'muted' }, 'Sign in to save and share arenas.')); return; }
      const list = (ME && ME.arenas) || []; body.append(h('p', { class: 'muted small' }, `${list.length} of ${(ME && ME.maxSaved) || 5} arenas saved.`), list.length ? h('div', { class: 'ag-list' }, ...list.map(a => itemCard(a, true))) : h('p', { class: 'muted' }, 'No arenas yet — build one in ✎ Build.'));
    } else if (ED.tab === 'code') {
      const inp = h('input', { type: 'text', maxlength: 8, placeholder: 'ARENA CODE', class: 'code-input', value: ED.code || '', 'aria-label': 'Arena code', oninput: e => { ED.code = e.target.value.toUpperCase(); } });
      const res = h('div', {});
      body.append(h('div', { class: 'row', style: { gap: '8px', flexWrap: 'wrap', alignItems: 'center' } }, inp, h('button', { class: 'btn primary', onclick: async () => {
        if (!online()) return toast('Sign in to load shared arenas.', 'bad');
        try { const r = await API.get('/api/arenas/code/' + encodeURIComponent(ED.code || '')); res.innerHTML = ''; const cv = h('canvas', { class: 'ag-board', width: 640, height: Math.round(640 * ARENA.h / ARENA.w), style: { maxWidth: '420px' } }); drawBoard(cv, r.arena.bp, null); res.append(cv, h('div', { class: 'ag-list', style: { marginTop: '8px' } }, itemCard(r.arena, false))); }
        catch (e) { toast('⚠ ' + esc(e.message), 'bad'); } } }, '🔎 Find')), res);
    } else if (ED.tab === 'top') {
      if (!online()) { body.append(h('p', { class: 'muted' }, 'Sign in to see the arena ranking.')); return; }
      try { const r = await API.get('/api/arenas/top'); body.append(r.arenas.length ? h('div', { class: 'ag-list' }, ...r.arenas.map(a => h('div', {}, h('b', { style: { color: '#ffd54f' } }, '#' + a.rank + ' • score ' + a.score), itemCard(a, false)))) : h('p', { class: 'muted' }, 'No shared arenas yet.')); }
      catch (e) { body.append(h('p', { class: 'muted' }, 'The ranking could not be loaded.')); }
    } else {
      const s = ME && ME.secret; body.append(h('div', { class: 'card' }, h('h3', {}, '✦ THE SECRET DIMENSION'), h('p', {}, 'A hidden cosmic arena theme of black space and white light.'),
        h('p', {}, s ? (s.unlocked ? '✔ Unlocked — choose "The Secret Dimension" as a theme.' : `Challenge: ${s.desc}. Progress: ${s.wins} / ${s.need}.`) : 'Sign in to track the challenge.')));
    }
  };

  /* the battle setup shows the chosen custom arena (and lets the player go back to the normal arenas) */
  const rset = UI.renderSetup;
  UI.renderSetup = function (...a) {
    const r = rset.apply(this, a);
    try { const S = Game.setup, card = $('#selectSetup .setup-card'); if (!card || !S.blueprint) return r;
      const start = [...card.querySelectorAll('button.btn.big')].pop();
      card.insertBefore(h('div', { class: 'gshop-note' }, '🏟 Custom arena: ', h('b', {}, S.blueprint.name), S.arenaCode ? ` (code ${S.arenaCode})` : ' (not saved — local test)', ' ',
        h('button', { class: 'btn small', onclick: () => { S.blueprint = null; S.arenaCode = null; this.renderSetup(); } }, '✕ Use a normal arena')), start); } catch (e) { /* optional */ }
    return r;
  };

  /* ---------------- online: Arena God rooms, Dimensional Invitations, spectating ---------------- */
  const rp = UI.render_pvp;
  UI.render_pvp = async function (...a) {
    const r = await rp.apply(this, a);
    try {
      const body = $('#pvpBody'); if (!body || PvP.state === 'match' || PvP.state === 'queue') return r;
      if (PvP.state === 'room' && PvP.room) {         // room extras: the arena, invite-only, spectators; the host starts manual rooms
        const R = PvP.room, card = body.querySelector('.room-card'); if (!card) return r;
        const info = [R.custom ? `🏟 Arena: ${R.custom.name} (${R.custom.code}) • sudden death after ${R.custom.time}s` : null, R.inviteOnly ? '🔒 Invite-only' : null, R.spectators ? '👁 Spectators allowed (they need this room code)' : null, R.mode === 'raid' ? `☠ Boss: ${R.raidBoss === 'fracturedarchon' ? 'THE FRACTURED ARCHON' : 'the Ancient God'}` : null].filter(Boolean);
        if (info.length) card.insertBefore(h('div', { class: 'gshop-note' }, info.join(' • ')), card.querySelector('.row'));
        if (R.manual && R.isHost && R.mode !== 'team' && R.mode !== 'ffa') card.querySelector('.row')?.prepend(h('button', { class: 'btn primary', disabled: R.members.length < 2, onclick: () => PvP.send({ t: 'go' }) }, R.members.length < 2 ? 'Waiting for friends…' : `▶ Start (${R.members.length} players)`));
        return r;
      }
      if (PvP.state !== 'idle' || !online()) return r;
      if (!ME) await loadMe();
      const extras = h('div', { class: 'pvp-actions', id: 'agPvpExtras' });
      // watch a match (anyone)
      const wcode = h('input', { type: 'text', maxlength: 5, placeholder: 'CODE', class: 'code-input', 'aria-label': 'Match room code' });
      extras.append(h('div', { class: 'card' }, h('h3', {}, '👁 Watch a match'), h('p', { class: 'muted' }, 'Type the room code of a match whose host allows spectators. You only watch: you cannot change anything.'),
        h('div', { class: 'row', style: { gap: '6px' } }, wcode, h('button', { class: 'btn', onclick: () => { if (!wcode.value.trim()) return toast('Type the room code'); PvP.send({ t: 'spectate', code: wcode.value.trim() }); } }, '👁 Watch'))));
      if (rights().owner) {
        const mine = (ME && ME.arenas) || [], pick = h('select', {}, h('option', { value: '' }, 'Normal arena'), ...mine.map(x => h('option', { value: x.code, selected: x.code === PvP.hostArena }, `${x.name} (${x.code})`)));
        const inv = h('input', { type: 'text', placeholder: 'usernames, comma separated (empty = anyone with the code)' }), spec = h('input', { type: 'checkbox' }), arch = h('input', { type: 'checkbox' });
        extras.append(h('div', { class: 'card' }, h('h3', {}, '🏟 Arena God room'), h('p', { class: 'muted' }, 'Host a friendly room in one of your arenas. You choose who may join, whether others may watch, and you start the match (with the 3-2-1 countdown).'),
          h('label', { class: 'field' }, h('span', {}, 'Arena'), pick), h('label', { class: 'field' }, h('span', {}, 'Invite only'), inv),
          h('label', { class: 'chk' }, spec, ' Allow spectators'), PvP.mode === 'raid' ? h('label', { class: 'chk' }, arch, ' Raid boss: THE FRACTURED ARCHON (if you have found it)') : null,
          h('button', { class: 'btn gold', onclick: () => { if (!this.pvpBall) return toast('Choose a ball first'); const invite = inv.value.split(',').map(x => x.trim()).filter(Boolean);
            PvP.send({ t: 'host', mode: PvP.mode, ball: this.pvpBall, arenaCode: pick.value || undefined, invite: invite.length ? invite : undefined, spectators: spec.checked, boss: arch.checked ? 'archon' : undefined }); } }, '＋ Create Arena God room')));
        const who = h('input', { type: 'text', placeholder: 'player username', 'aria-label': 'Player to invite' }), ar2 = h('select', {}, h('option', { value: '' }, 'Normal arena'), ...mine.map(x => h('option', { value: x.code }, `${x.name} (${x.code})`)));
        extras.append(h('div', { class: 'card' }, h('h3', {}, '✉ Dimensional Invitation'), h('p', { class: 'muted' }, 'Invite an online player to a private duel against your Arena God. They see Accept / Decline — nothing starts without their yes. You both come back here after the duel.'),
          h('label', { class: 'field' }, h('span', {}, 'Player'), who), h('label', { class: 'field' }, h('span', {}, 'Arena'), ar2),
          h('button', { class: 'btn gold', onclick: () => { if (this.pvpBall !== AG.id) return toast('Choose THE ARENA GOD BALL above first.', 'bad'); if (!who.value.trim()) return toast('Type a username'); PvP.send({ t: 'challenge', to: who.value.trim(), ball: AG.id, arenaCode: ar2.value || undefined }); } }, '✉ Send invitation')));
      }
      if (!$('#pvpBody') || PvP.state !== 'idle') return r;       // the screen changed while loading
      $('#agPvpExtras')?.remove(); body.querySelector('.pvp-actions:not(#agPvpExtras)')?.after(extras);   // one copy only, even when two refreshes finish together
    } catch (e) { /* optional */ }
    return r;
  };
  /* incoming messages: invitations (with consent), spectator stream */
  const SPEC = { net: null };
  const om = PvP.onMsg.bind(PvP);
  PvP.onMsg = function (m) {
    switch (m.t) {
      case 'challenged': return challengedPopup(m);
      case 'challenge_sent': return toast(`✉ Invitation sent to <b>${esc(m.to)}</b>. Waiting for their answer (30 s)…`);
      case 'challenge_closed': UI.closeModal(); return toast(m.why === 'declined' ? `✉ <b>${esc(m.by)}</b> declined the invitation.` : m.why === 'expired' ? '✉ The invitation expired.' : m.why === 'cancelled' ? '✉ The invitation was cancelled.' : '✉ The invitation was closed.');
      case 'spec': return startSpectating(m);
      case 'sb': if (SPEC.net && BATTLE && BATTLE === SPEC.battle) { for (const e of m.e) SPEC.net.replay.push(e); SPEC.net.confirmed = m.b; BATTLE.limit = (m.b + 1) * SPEC.K; } return;
      case 'spec_end': stopSpectating(`Match over — ${m.winner >= 0 ? 'team ' + (m.winner + 1) + ' won' : 'a draw'}.`); return;
      case 'spectators': if (PvP.match) toast(`👁 ${m.n} spectator${m.n === 1 ? '' : 's'} watching`); return;
    }
    return om(m);
  };
  function challengedPopup(m) {
    let left = m.expiresIn || 30; const tm = h('div', { class: 'muted' }, `Closes in ${left} s`);
    const iv = setInterval(() => { left--; tm.textContent = `Closes in ${Math.max(0, left)} s`; if (left <= 0) clearInterval(iv); }, 1000);
    const usable = playableBalls().filter(b => !b.adminOnly), sel = h('select', {}, ...usable.map(b => h('option', { value: b.id, selected: b.id === (UI.pvpBall || Game.setup.ball) }, b.name)));
    Sound.play('god');
    UI.modal(h('div', { class: 'ag-pop' }, h('div', { class: 'big' }, '✉ DIMENSIONAL INVITATION'), h('p', {}, h('b', {}, m.from), ' challenges you to a private duel against THE ARENA GOD BALL', m.arena ? ` in the arena “${m.arena.name}”` : '', '.'),
      h('p', { class: 'muted small' }, 'A friendly match (no rank points). You can say no. After the duel you come back here.'), h('label', { class: 'field' }, h('span', {}, 'Your ball'), sel), tm,
      h('div', { class: 'row', style: { gap: '8px', justifyContent: 'center', marginTop: '10px' } },
        h('button', { class: 'btn', onclick: () => { clearInterval(iv); PvP.send({ t: 'challenge_reply', id: m.id, accept: false }); UI.closeModal(); } }, '✕ Decline'),
        h('button', { class: 'btn gold', onclick: () => { clearInterval(iv); PvP.send({ t: 'challenge_reply', id: m.id, accept: true, ball: sel.value }); UI.closeModal(); } }, '✔ Accept'))));
  }
  function startSpectating(m) {
    setCatalog(m.catalog);
    SPEC.K = m.block; SPEC.net = { replay: m.log.slice(), confirmed: m.confirmed };
    UI.hideAll(); $('#battleHud').classList.remove('hidden'); const hb = $('#battleHud .hud-btns'); if (hb) hb.style.visibility = 'hidden';   // a spectator controls nothing
    SPEC.battle = new Battle(buildBattleConfig(m.ticket, { me: null, replay: SPEC.net.replay, onEnd: () => {} }));
    BATTLE.limit = (m.confirmed + 1) * m.block; PvP.state = 'spectate';
    let bar = $('#agSpecBar'); if (!bar) { bar = h('div', { id: 'agSpecBar', style: { position: 'fixed', top: '8px', left: '50%', transform: 'translateX(-50%)', zIndex: 70, display: 'flex', gap: '8px', alignItems: 'center', background: 'rgba(7,3,15,.9)', border: '1px solid #ffd54f', borderRadius: '12px', padding: '6px 10px', color: '#fff', fontWeight: 900 } }); document.body.appendChild(bar); }
    bar.innerHTML = ''; bar.append(h('span', {}, '👁 SPECTATING — ' + m.players.filter(x => x.name !== 'AI').map(x => x.name).join(' vs ')), h('button', { class: 'btn small', onclick: () => { PvP.send({ t: 'unwatch' }); stopSpectating('You stopped watching.'); } }, 'Leave'));
    toast('👁 You are watching. You cannot change anything in this match.');
  }
  function stopSpectating(msg) {
    $('#agSpecBar')?.remove(); const hb = $('#battleHud .hud-btns'); if (hb) hb.style.visibility = ''; if (SPEC.battle && BATTLE === SPEC.battle) { BATTLE = null; FX.reset(); } SPEC.net = null; SPEC.battle = null;
    if (Online.save) setCatalog(Online.save.catalog); if (PvP.state === 'spectate') PvP.state = 'idle'; $('#battleHud').classList.add('hidden');
    if (msg) toast('👁 ' + esc(msg)); UI.show('pvp');
  }
  /* the Supreme God Collection lists the Arena God too (reality_ui.js reads SUP.exclusiveGodIds) */
  window.AG_UI.loadMe = loadMe;
})();
