-- Only asobiroom-stats-rollups-dev (STATS_TEST_DB), never the production DB.
CREATE TABLE IF NOT EXISTS sushi_dev_runs (
 ticket TEXT PRIMARY KEY, player TEXT NOT NULL, fish INTEGER NOT NULL, started INTEGER NOT NULL,
 finished INTEGER, score INTEGER, laps INTEGER, avoids INTEGER, ticks INTEGER
);
CREATE INDEX IF NOT EXISTS sushi_dev_recent ON sushi_dev_runs(player, started DESC);
CREATE INDEX IF NOT EXISTS sushi_dev_expiry ON sushi_dev_runs(started);
CREATE TABLE IF NOT EXISTS sushi_dev_best (
 period INTEGER NOT NULL, board INTEGER NOT NULL, player TEXT NOT NULL,
 name TEXT NOT NULL, fish INTEGER NOT NULL, score INTEGER NOT NULL, created INTEGER NOT NULL,
 PRIMARY KEY(period,board,player)
);
CREATE INDEX IF NOT EXISTS sushi_dev_order ON sushi_dev_best(period, board, score DESC, created);

-- Exact all-time ranks without scanning each better player. Each row holds
-- a total and at most 256 point frequencies. No player or ticket IDs.
CREATE TABLE IF NOT EXISTS sushi_dev_bands (
 band INTEGER PRIMARY KEY,
 players INTEGER NOT NULL CHECK(players>=0),
 points TEXT NOT NULL
);

-- Keep the counters in the same transaction as the best. This also covers
-- the previous DEV Worker while swapping versions or rolling back.
CREATE TRIGGER IF NOT EXISTS sushi_dev_band_insert
AFTER INSERT ON sushi_dev_best WHEN NEW.period=0 AND NEW.board=-1
BEGIN
 INSERT INTO sushi_dev_bands(band,players,points)
 VALUES(NEW.score/256,1,json_object(CAST(NEW.score AS TEXT),1))
 ON CONFLICT(band) DO UPDATE SET
  players=players+1,
  points=json_set(points,'$.'||NEW.score,1+coalesce(json_extract(points,'$.'||NEW.score),0));
END;

CREATE TRIGGER IF NOT EXISTS sushi_dev_band_update
AFTER UPDATE OF score,period,board ON sushi_dev_best
WHEN (OLD.period=0 AND OLD.board=-1 OR NEW.period=0 AND NEW.board=-1)
 AND (OLD.score<>NEW.score OR OLD.period<>NEW.period OR OLD.board<>NEW.board)
BEGIN
 UPDATE sushi_dev_bands SET players=players-1,
  points=json_set(points,'$.'||OLD.score,json_extract(points,'$.'||OLD.score)-1)
 WHERE OLD.period=0 AND OLD.board=-1 AND band=OLD.score/256;
 INSERT INTO sushi_dev_bands(band,players,points)
 SELECT NEW.score/256,1,json_object(CAST(NEW.score AS TEXT),1)
 WHERE NEW.period=0 AND NEW.board=-1
 ON CONFLICT(band) DO UPDATE SET
  players=players+1,
  points=json_set(points,'$.'||NEW.score,1+coalesce(json_extract(points,'$.'||NEW.score),0));
END;

CREATE TRIGGER IF NOT EXISTS sushi_dev_band_delete
AFTER DELETE ON sushi_dev_best WHEN OLD.period=0 AND OLD.board=-1
BEGIN
 UPDATE sushi_dev_bands SET players=players-1,
  points=json_set(points,'$.'||OLD.score,json_extract(points,'$.'||OLD.score)-1)
 WHERE band=OLD.score/256;
END;

-- Initialize any earlier DEV scores, without changing those records.
INSERT INTO sushi_dev_bands(band,players,points)
SELECT score/256,SUM(n),json_group_object(score,n)
FROM (SELECT score,COUNT(*) n FROM sushi_dev_best
      WHERE period=0 AND board=-1 GROUP BY score ORDER BY score DESC)
GROUP BY score/256
ON CONFLICT(band) DO UPDATE SET players=excluded.players,points=excluded.points
WHERE players<>excluded.players OR points<>excluded.points;
