-- Fresh, private DEV group. No connection to the site account tables.
CREATE TABLE IF NOT EXISTS player_profiles(
  player_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  avatar TEXT NOT NULL DEFAULT '🐣',
  frame TEXT NOT NULL DEFAULT 'classic',
  role TEXT NOT NULL DEFAULT 'player' CHECK(role='player'),
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS player_aliases(
  alias_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES player_profiles(player_id)
);
CREATE TABLE IF NOT EXISTS player_sessions(
  player_id TEXT PRIMARY KEY REFERENCES player_profiles(player_id),
  session_hash TEXT NOT NULL,
  recovery_hash TEXT UNIQUE,
  profile_json TEXT NOT NULL DEFAULT '{}',
  updated INTEGER NOT NULL
);

-- Local DEV bests are self-reported, never qualifying attempts. The friends
-- handler checks mutual consent before including a score in its response.
CREATE VIEW IF NOT EXISTS sports_bests AS
SELECT player_id,'bowling-standard-v1' AS board,
  json_extract(profile_json,'$.journey.best."bowling.score"') AS score
FROM player_sessions
WHERE json_type(profile_json,'$.journey.best."bowling.score"')='integer'
  AND json_extract(profile_json,'$.journey.best."bowling.score"') BETWEEN 0 AND 300;

-- Only explicit entrants have a row. Aggregates are bounded per entrant:
-- one lifetime, one current week and two alternating monthly seasons.
CREATE TABLE IF NOT EXISTS social_rank_members(
  owner TEXT PRIMARY KEY REFERENCES player_profiles(player_id),
  active INTEGER NOT NULL CHECK(active IN (0,1)),
  since INTEGER NOT NULL,
  xp INTEGER NOT NULL,
  starts INTEGER NOT NULL,
  clears INTEGER NOT NULL,
  seen INTEGER NOT NULL,
  rules TEXT NOT NULL
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS social_rank_scores(
  owner TEXT NOT NULL REFERENCES social_rank_members(owner),
  slot TEXT NOT NULL,
  season TEXT NOT NULL,
  xp INTEGER NOT NULL,
  day TEXT NOT NULL,
  daily INTEGER NOT NULL,
  best INTEGER,
  best_friends INTEGER,
  PRIMARY KEY(owner,slot)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS social_rank_order ON social_rank_scores(season,xp DESC,owner);
