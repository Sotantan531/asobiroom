-- Synthetic fixture for a NEW isolated validation database only. No user data.
CREATE TABLE zero_events(id TEXT PRIMARY KEY,delta_json TEXT NOT NULL,created INTEGER NOT NULL);
-- statement
CREATE TABLE dev_stats_fixture(id TEXT PRIMARY KEY);
-- statement
WITH RECURSIVE seq(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM seq WHERE i<639)
INSERT INTO zero_events(id,delta_json,created)
  SELECT 'fixture-'||i,CASE i%4 WHEN 0 THEN '{"plays":1,"best":200}'
    WHEN 1 THEN '{"kyudo_play":1}' WHEN 2 THEN '{"sector_play":2}' ELSE '{"site_visit":1}' END,
    1797994800000 - i*5400000 FROM seq;
-- statement
WITH RECURSIVE seq(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM seq WHERE i<239)
INSERT INTO community_events(id,player_id,name,avatar,game,action,xp,created)
  SELECT 'xp-'||i,'bot-'||(i%4),'TEST'||(i%4),'🐣','kyudo',
    CASE WHEN i%3=0 THEN 'clear' ELSE 'start' END,CASE WHEN i%3=0 THEN 25 ELSE 10 END,
    1797994800000 - i*3600000 FROM seq;
-- statement
WITH RECURSIVE seq(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM seq WHERE i<59)
INSERT INTO dev_telemetry(id,session_id,kind,game,source,created)
  SELECT 'page-'||i,'session-'||i,'page','kyudo',CASE WHEN i%3=0 THEN 'direct' ELSE 'search' END,
    1797994799000 - i*43200000 FROM seq;
-- statement
INSERT INTO dev_telemetry(id,session_id,kind,game,source,created)
  SELECT 'start-'||id,session_id,'start','kyudo',source,created+200 FROM dev_telemetry
  WHERE kind='page' AND CAST(substr(id,6) AS INTEGER)%2=0;

