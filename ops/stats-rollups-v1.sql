-- Optional. Execute the complete migration atomically on an isolated DB first.
-- Requires zero_events(id,delta_json,created), community_events and zero_events_created.
-- Split on the "-- statement" lines only, never on semicolons inside triggers.
CREATE TABLE IF NOT EXISTS stats_ready_v1 (
  id INTEGER PRIMARY KEY CHECK(id=1)
);
-- statement
DELETE FROM stats_ready_v1;
-- statement
-- JST midnights cannot equal 0. Reserve 0 for lifetime counters.
CREATE TABLE IF NOT EXISTS stats_counts_v1 (
  day INTEGER NOT NULL, metric TEXT NOT NULL, total INTEGER NOT NULL,
  PRIMARY KEY(day,metric)
) WITHOUT ROWID;
-- statement
CREATE TABLE IF NOT EXISTS stats_xp_v1 (
  day INTEGER NOT NULL, player_id TEXT NOT NULL, xp INTEGER NOT NULL, first_at INTEGER NOT NULL,
  PRIMARY KEY(day,player_id)
) WITHOUT ROWID;
-- statement
-- These logs are append-only. Corrections invalidate derived data until a rebuild.
CREATE TRIGGER IF NOT EXISTS stats_counts_update_v1 AFTER UPDATE ON zero_events
BEGIN DELETE FROM stats_ready_v1; END;
-- statement
CREATE TRIGGER IF NOT EXISTS stats_counts_delete_v1 AFTER DELETE ON zero_events
BEGIN DELETE FROM stats_ready_v1; END;
-- statement
CREATE TRIGGER IF NOT EXISTS stats_xp_update_v1 AFTER UPDATE ON community_events
BEGIN DELETE FROM stats_ready_v1; END;
-- statement
CREATE TRIGGER IF NOT EXISTS stats_xp_delete_v1 AFTER DELETE ON community_events
BEGIN DELETE FROM stats_ready_v1; END;
-- statement
-- AFTER INSERT runs only for accepted IDs (including INSERT OR IGNORE batches).
-- Exclude Zero Dive question deltas: no per-question write amplification.
CREATE TRIGGER IF NOT EXISTS stats_counts_insert_v1 AFTER INSERT ON zero_events
BEGIN
  DELETE FROM stats_ready_v1 WHERE typeof(NEW.created)!='integer' OR NEW.created<0;
  INSERT INTO stats_counts_v1(day,metric,total)
    SELECT CASE WHEN lifetime THEN 0 ELSE ((NEW.created+32400000)/86400000)*86400000-32400000 END,
           j.key,CAST(j.value AS INTEGER)
    FROM json_each(NEW.delta_json) j CROSS JOIN (SELECT 0 AS lifetime UNION ALL SELECT 1)
    WHERE j.key IN ('site_visit','plays') OR substr(j.key,-5)='_play'
    ON CONFLICT(day,metric) DO UPDATE SET total=total+excluded.total;
END;
-- statement
CREATE TRIGGER IF NOT EXISTS stats_xp_insert_v1 AFTER INSERT ON community_events
BEGIN
  DELETE FROM stats_ready_v1 WHERE typeof(NEW.created)!='integer' OR NEW.created<0;
  INSERT INTO stats_xp_v1(day,player_id,xp,first_at)
    VALUES(((NEW.created+32400000)/86400000)*86400000-32400000,NEW.player_id,NEW.xp,NEW.created)
    ON CONFLICT(day,player_id) DO UPDATE SET xp=xp+excluded.xp,first_at=MIN(first_at,excluded.first_at);
END;
-- statement
DELETE FROM stats_counts_v1;
-- statement
DELETE FROM stats_xp_v1;
-- statement
INSERT INTO stats_counts_v1(day,metric,total)
  SELECT ((e.created+32400000)/86400000)*86400000-32400000 AS day,
         j.key,SUM(CAST(j.value AS INTEGER))
  FROM zero_events e,json_each(e.delta_json) j
  WHERE j.key IN ('site_visit','plays') OR substr(j.key,-5)='_play'
  GROUP BY day,j.key;
-- statement
INSERT INTO stats_counts_v1(day,metric,total)
  SELECT 0,metric,SUM(total) FROM stats_counts_v1 GROUP BY metric;
-- statement
INSERT INTO stats_xp_v1(day,player_id,xp,first_at)
  SELECT ((created+32400000)/86400000)*86400000-32400000 AS day,player_id,SUM(xp),MIN(created)
  FROM community_events GROUP BY day,player_id;
-- statement
-- Keep the legacy reader on non-standard timestamp data.
INSERT INTO stats_ready_v1(id)
  SELECT 1 WHERE NOT EXISTS(SELECT 1 FROM zero_events WHERE typeof(created)!='integer' OR created<0)
             AND NOT EXISTS(SELECT 1 FROM community_events WHERE typeof(created)!='integer' OR created<0);

