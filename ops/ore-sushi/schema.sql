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
