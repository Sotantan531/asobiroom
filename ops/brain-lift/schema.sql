-- Additive, authenticated DEV preview only. No production bindings or triggers.
CREATE TABLE IF NOT EXISTS brain_lift_attempts (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  board TEXT NOT NULL,
  name TEXT NOT NULL,
  started INTEGER NOT NULL,
  finished INTEGER,
  final INTEGER,
  best INTEGER,
  clear_ms INTEGER,
  duration_ms INTEGER,
  correct INTEGER,
  wrong INTEGER,
  history TEXT
);
CREATE INDEX IF NOT EXISTS brain_lift_player_starts ON brain_lift_attempts(player_id, started);
CREATE INDEX IF NOT EXISTS brain_lift_recent ON brain_lift_attempts(board, finished DESC);

CREATE TABLE IF NOT EXISTS brain_lift_bests (
  board TEXT NOT NULL,
  player_id TEXT NOT NULL,
  name TEXT NOT NULL,
  final INTEGER NOT NULL,
  clear_ms INTEGER,
  finished INTEGER NOT NULL,
  PRIMARY KEY (board, player_id)
);
CREATE INDEX IF NOT EXISTS brain_lift_order
  ON brain_lift_bests(board, final DESC, clear_ms, finished, player_id);
