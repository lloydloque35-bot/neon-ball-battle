-- 2.10.0 THE ARENA GOD BALL and CUSTOM ARENAS.
-- Only NEW tables. No existing row is changed or deleted (the server backs the database up before this runs).
--  * arena_blueprints: saved custom arena layouts (validated JSON), with a share code, play and like counters.
--  * arena_likes: one like per player and arena.
--  * arena_challenges: the history of Dimensional Invitations (who challenged whom, accepted / declined / expired).
CREATE TABLE IF NOT EXISTS arena_blueprints (
  id TEXT PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  theme TEXT NOT NULL,
  data TEXT NOT NULL,
  plays INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_arena_owner ON arena_blueprints (owner_id, deleted);
CREATE TABLE IF NOT EXISTS arena_likes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blueprint_id TEXT NOT NULL REFERENCES arena_blueprints(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, blueprint_id)
);
CREATE TABLE IF NOT EXISTS arena_challenges (
  id TEXT PRIMARY KEY,
  from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  arena_code TEXT,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  answered_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_challenge_to ON arena_challenges (to_id, created_at);
INSERT INTO audit_logs (actor_id, action, target, details, created_at)
  SELECT NULL, 'migration.arenas_2.10.0', 'arenas', json_object('players', (SELECT COUNT(*) FROM users)), CAST(strftime('%s', 'now') AS INTEGER) * 1000;
