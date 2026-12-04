-- Additive migration; run against asobiroom-stats D1. Existing records are untouched.
CREATE TABLE IF NOT EXISTS dev_usage_events (
  id TEXT PRIMARY KEY,
  browser_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  game TEXT NOT NULL,
  created INTEGER NOT NULL,
  received INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS dev_usage_created ON dev_usage_events(created,kind,game,browser_id);

-- Transient anonymous presence; stale rows are pruned on new heartbeats.
CREATE TABLE IF NOT EXISTS dev_presence (browser_id TEXT PRIMARY KEY, game TEXT NOT NULL DEFAULT '', playing INTEGER NOT NULL DEFAULT 0 CHECK(playing IN (0,1)), seen INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS dev_presence_seen ON dev_presence(seen DESC);
CREATE INDEX IF NOT EXISTS zero_events_created ON zero_events(created DESC);
CREATE INDEX IF NOT EXISTS dev_usage_received ON dev_usage_events(received DESC);
