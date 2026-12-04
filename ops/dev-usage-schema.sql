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

-- DEV control center: operational monitoring and owner workflow.
CREATE TABLE IF NOT EXISTS dev_tasks(id TEXT PRIMARY KEY,title TEXT NOT NULL,game TEXT NOT NULL,status TEXT NOT NULL,priority TEXT NOT NULL,created INTEGER NOT NULL,updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS dev_feedback(id TEXT PRIMARY KEY,game TEXT NOT NULL,category TEXT NOT NULL,message TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'new',created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS dev_telemetry(id TEXT PRIMARY KEY,browser_id TEXT NOT NULL DEFAULT '',session_id TEXT NOT NULL DEFAULT '',kind TEXT NOT NULL,game TEXT NOT NULL DEFAULT '',device TEXT NOT NULL DEFAULT '',source TEXT NOT NULL DEFAULT '',value INTEGER NOT NULL DEFAULT 0,detail TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS dev_telemetry_time ON dev_telemetry(created,kind,game);
CREATE INDEX IF NOT EXISTS dev_telemetry_session ON dev_telemetry(session_id,created);
CREATE TABLE IF NOT EXISTS dev_experiments(id TEXT PRIMARY KEY,title TEXT NOT NULL,variant_a TEXT NOT NULL,variant_b TEXT NOT NULL,status TEXT NOT NULL,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS dev_notes(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS dev_feedback_time ON dev_feedback(created DESC);
