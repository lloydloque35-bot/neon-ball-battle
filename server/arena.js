'use strict';
/**
 * 2.10.0 CUSTOM ARENAS (the Arena God Ball's realm) — server side.
 *
 *  - Blueprints are validated by the SAME function the battle engine uses (core.validateBlueprint), with the creator's
 *    rights decided here: Arena God owners get the bigger limits and the exclusive themes, the Secret Dimension theme
 *    needs the secret challenge. Nothing the browser sends is trusted as-is.
 *  - Every saved arena gets a share code. Anyone signed in can play a shared code (against the AI) and like it once.
 *    The most popular arenas are ranked. Only the creator can change or delete their arena.
 *  - A battle in a custom arena carries the validated blueprint inside its server-made ticket, so the server's
 *    re-simulation verifies it like any other battle. Arena data never touches accounts or player saves.
 *  - Secret Dimension: unlocked after 5 verified wins in custom arenas (counted only from verified battles).
 */
const crypto = require('node:crypto');
const S_ = require('./security');
const { HttpError, bad } = require('./http');
const now = () => Date.now();
const json = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MAX_SAVED = { basic: 5, owner: 30 };

function register(app, S) {
  const { db } = S, core = S.core;
  const ownsAG = uid => !!(db.get("SELECT owned FROM user_balls WHERE user_id = ? AND ball_id = 'arenagod'", uid) || {}).owned;
  const isOwnerUser = u => !!(u && u.role === 'owner');
  const rightsOf = u => ({ owner: isOwnerUser(u) || ownsAG(u.id), secret: isOwnerUser(u) || secretWins(u.id) >= core.SECRET_DIMENSION.wins });
  const secretWins = uid => (json((db.get('SELECT stats FROM profiles WHERE user_id = ?', uid) || {}).stats, {}).customWins) | 0;
  const newCode = () => { let c; do { c = Array.from({ length: 7 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join(''); } while (db.get('SELECT 1 FROM arena_blueprints WHERE code = ?', c)); return c; };
  const view = (r, withData) => ({ id: r.id, code: r.code, name: r.name, theme: r.theme, plays: r.plays, likes: r.likes, author: r.author || undefined, updatedAt: r.updated_at, ...(withData ? { bp: json(r.data, null) } : {}) });
  const byCode = code => db.get('SELECT b.*, u.username AS author FROM arena_blueprints b JOIN users u ON u.id = b.owner_id WHERE b.code = ? AND b.deleted = 0', String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10));

  app.get('/api/arenas/me', ctx => {
    const u = S.requireUser ? S.requireUser(ctx) : S.requirePlayable(ctx), R = rightsOf(u);
    return { rights: R, limits: core.BP_LIMITS[R.owner ? 'owner' : 'basic'], maxSaved: MAX_SAVED[R.owner ? 'owner' : 'basic'],
      themes: Object.entries(core.ARENA_THEMES).map(([id, t]) => ({ id, name: t.name, exclusive: !!t.exclusive, secret: !!t.secret, usable: !(t.exclusive && !R.owner) && !(t.secret && !R.secret) })),
      secret: { unlocked: R.secret, wins: secretWins(u.id), need: core.SECRET_DIMENSION.wins, desc: core.SECRET_DIMENSION.desc },
      arenas: db.all('SELECT * FROM arena_blueprints WHERE owner_id = ? AND deleted = 0 ORDER BY updated_at DESC', u.id).map(r => view(r, true)) };
  });
  app.post('/api/arenas/save', ctx => {
    const u = S.requirePlayable(ctx); S.limit(ctx, 'arenasave:' + u.id, 30, 600e3);
    const R = rightsOf(u), v = core.validateBlueprint(ctx.body.bp, R);
    if (!v.ok) throw bad('This arena cannot be saved: ' + v.errors.join('; '));
    const bp = v.bp, id = String(ctx.body.id || '');
    return db.tx(() => {
      if (id) {
        const row = db.get('SELECT * FROM arena_blueprints WHERE id = ? AND deleted = 0', id);
        if (!row || row.owner_id !== u.id) throw new HttpError(403, 'You can only change your own arenas', 'NOT_YOURS');
        db.run('UPDATE arena_blueprints SET name = ?, theme = ?, data = ?, updated_at = ? WHERE id = ?', bp.name, bp.theme, JSON.stringify(bp), now(), id);
        S.audit(u.id, 'arena.update', id, ctx.ip, { name: bp.name, theme: bp.theme });
        return { arena: view(db.get('SELECT * FROM arena_blueprints WHERE id = ?', id), true) };
      }
      const n = db.get('SELECT COUNT(*) AS n FROM arena_blueprints WHERE owner_id = ? AND deleted = 0', u.id).n, max = MAX_SAVED[R.owner ? 'owner' : 'basic'];
      if (n >= max) throw bad(`You can keep up to ${max} arenas. Delete one first.`);
      const nid = S_.randomId('ar_'), code = newCode();
      db.run('INSERT INTO arena_blueprints (id, owner_id, code, name, theme, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', nid, u.id, code, bp.name, bp.theme, JSON.stringify(bp), now(), now());
      S.audit(u.id, 'arena.create', nid, ctx.ip, { code, name: bp.name, theme: bp.theme });
      return { arena: view(db.get('SELECT * FROM arena_blueprints WHERE id = ?', nid), true) };
    });
  });
  app.post('/api/arenas/delete', ctx => {
    const u = S.requirePlayable(ctx), row = db.get('SELECT * FROM arena_blueprints WHERE id = ? AND deleted = 0', String(ctx.body.id || ''));
    if (!row || row.owner_id !== u.id) throw new HttpError(403, 'You can only delete your own arenas', 'NOT_YOURS');
    db.run('UPDATE arena_blueprints SET deleted = 1, updated_at = ? WHERE id = ?', now(), row.id);
    S.audit(u.id, 'arena.delete', row.id, ctx.ip, { code: row.code });
    return { ok: true };
  });
  app.get('/api/arenas/code/:code', ctx => {
    S.requireUser ? S.requireUser(ctx) : S.requirePlayable(ctx);
    const r = byCode(ctx.params.code); if (!r) throw new HttpError(404, 'No arena has this code', 'NOT_FOUND');
    return { arena: view(r, true) };
  });
  app.post('/api/arenas/like', ctx => {
    const u = S.requirePlayable(ctx); S.limit(ctx, 'arenalike:' + u.id, 60, 600e3);
    const r = byCode(ctx.body.code); if (!r) throw new HttpError(404, 'No arena has this code', 'NOT_FOUND');
    if (r.owner_id === u.id) throw bad('You cannot like your own arena');
    return db.tx(() => {
      const ins = db.run('INSERT OR IGNORE INTO arena_likes (user_id, blueprint_id, created_at) VALUES (?, ?, ?)', u.id, r.id, now());
      if (Number(ins.changes)) db.run('UPDATE arena_blueprints SET likes = likes + 1 WHERE id = ?', r.id);
      return { liked: true, likes: db.get('SELECT likes FROM arena_blueprints WHERE id = ?', r.id).likes, already: !Number(ins.changes) };
    });
  });
  /* ARENA RANKING: the most played and liked arenas (a like counts as 3 plays) */
  app.get('/api/arenas/top', ctx => {
    S.requireUser ? S.requireUser(ctx) : S.requirePlayable(ctx);
    return { arenas: db.all('SELECT b.*, u.username AS author FROM arena_blueprints b JOIN users u ON u.id = b.owner_id WHERE b.deleted = 0 ORDER BY (b.likes * 3 + b.plays) DESC, b.updated_at DESC LIMIT 25').map((r, i) => ({ rank: i + 1, ...view(r, false), score: r.likes * 3 + r.plays })) };
  });

  /** a playable arena for a battle or a room: the stored blueprint, sanitised again with the engine's own rules */
  function loadForBattle(code) {
    const r = byCode(code); if (!r) throw new HttpError(404, 'No arena has this code', 'NOT_FOUND');
    const v = core.validateBlueprint(json(r.data, {}), { owner: true, secret: true });
    if (!v.ok) throw bad('That arena is no longer valid');
    return { row: r, bp: v.bp };
  }
  const countPlay = id => db.run('UPDATE arena_blueprints SET plays = plays + 1 WHERE id = ?', id);
  /** called by game.js for every verified battle in a custom arena: wins count toward the Secret Dimension */
  function afterBattle(uid, T, r) {
    if (!(T.opts && T.opts.blueprint) || !r.win) return null;
    let unlocked = false;
    S.updateProfile(uid, p => { const st = p.stats; const before = st.customWins | 0; st.customWins = before + 1; unlocked = before < core.SECRET_DIMENSION.wins && st.customWins >= core.SECRET_DIMENSION.wins; return { stats: st }; });
    if (unlocked) S.audit(uid, 'arena.secret_unlocked', 'secret', null, {});
    return { customWins: secretWins(uid), secretUnlocked: unlocked };
  }
  S.arena10 = { ownsAG, rightsOf, loadForBattle, countPlay, afterBattle };
}

module.exports = { register };
