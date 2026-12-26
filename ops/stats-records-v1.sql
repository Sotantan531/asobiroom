-- Optional checkpoint. Run the entire file in ONE atomic D1 batch.
-- The open interval [cutoff, infinity) stays live, including equal timestamps.
CREATE TABLE IF NOT EXISTS stats_records_state_v1 (
  id INTEGER PRIMARY KEY CHECK(id=1), cutoff INTEGER NOT NULL
);
-- statement
CREATE TABLE IF NOT EXISTS stats_records_v1 (
  metric TEXT PRIMARY KEY, total INTEGER
) WITHOUT ROWID;
-- statement
CREATE TRIGGER IF NOT EXISTS stats_records_insert_v1 AFTER INSERT ON zero_events
BEGIN
  DELETE FROM stats_records_state_v1
    WHERE typeof(NEW.created)!='integer' OR NEW.created<cutoff;
END;
-- statement
CREATE TRIGGER IF NOT EXISTS stats_records_update_v1 AFTER UPDATE ON zero_events
BEGIN
  DELETE FROM stats_records_state_v1;
END;
-- statement
CREATE TRIGGER IF NOT EXISTS stats_records_delete_v1 AFTER DELETE ON zero_events
BEGIN
  DELETE FROM stats_records_state_v1;
END;
-- statement
DELETE FROM stats_records_state_v1;
-- statement
DELETE FROM stats_records_v1;
-- statement
INSERT INTO stats_records_state_v1(id,cutoff)
SELECT 1,COALESCE(MAX(created),0) FROM zero_events
HAVING COUNT(*)=COUNT(CASE WHEN typeof(created)='integer' THEN 1 END);
-- statement
INSERT INTO stats_records_v1(metric,total)
SELECT j.key, CASE WHEN j.key='best' THEN MAX(CAST(j.value AS INTEGER))
                   ELSE SUM(CAST(j.value AS INTEGER)) END
FROM zero_events e, json_each(e.delta_json) j
WHERE e.created < (SELECT cutoff FROM stats_records_state_v1 WHERE id=1)
GROUP BY j.key;
