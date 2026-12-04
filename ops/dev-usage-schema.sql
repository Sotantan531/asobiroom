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
