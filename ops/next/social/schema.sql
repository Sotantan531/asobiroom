-- Additional private DEV room tables. No D1 migration. Neither syncing a
-- player nor opting into XP makes a game entry or reveals their collection.
CREATE TABLE IF NOT EXISTS lounge_options_v1(
  owner TEXT PRIMARY KEY REFERENCES player_profiles(player_id),
  badge TEXT NOT NULL DEFAULT 'off' CHECK(badge IN ('off','friends','dev')),
  compare INTEGER NOT NULL DEFAULT 0 CHECK(compare IN (0,1)),
  matches INTEGER NOT NULL DEFAULT 0 CHECK(matches IN (0,1)),
  outfit TEXT NOT NULL DEFAULT '{}'
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS lounge_entries_v1(
  owner TEXT NOT NULL REFERENCES player_profiles(player_id),
  game TEXT NOT NULL,
  scope TEXT NOT NULL CHECK(scope IN ('off','friends','dev')),
  changed INTEGER NOT NULL,
  PRIMARY KEY(owner,game)
) WITHOUT ROWID;
-- At most six active or archived slots per title. Keep a preceding period without creating a
-- permanent row every day. previous is the score before the latest JST day.
CREATE TABLE IF NOT EXISTS lounge_scores_v1(
  owner TEXT NOT NULL,
  game TEXT NOT NULL,
  slot TEXT NOT NULL,
  season TEXT NOT NULL,
  score INTEGER NOT NULL CHECK(score>0),
  day TEXT NOT NULL,
  previous INTEGER,
  published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)),
  high INTEGER, high_friends INTEGER,
  PRIMARY KEY(owner,game,slot),
  FOREIGN KEY(owner,game) REFERENCES lounge_entries_v1(owner,game)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS lounge_position_v1
  ON lounge_scores_v1(game,season,score DESC,owner,day,previous) WHERE published=1;
CREATE TRIGGER IF NOT EXISTS lounge_scope_v1 AFTER UPDATE OF scope ON lounge_entries_v1
WHEN (NEW.scope='dev')!=(OLD.scope='dev')
BEGIN
  UPDATE lounge_scores_v1 SET published=(NEW.scope='dev') WHERE owner=NEW.owner AND game=NEW.game;
END;

-- A player may be in one active room per friendship. Share only the public
-- random party ID and seat number. Never a reusable room token or PIN.
CREATE TABLE IF NOT EXISTS lounge_seats_v1(
  pair TEXT NOT NULL REFERENCES friend_pairs_v1(ref) ON DELETE CASCADE,
  actor TEXT NOT NULL,
  party TEXT NOT NULL,
  slot INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  PRIMARY KEY(pair,actor)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS lounge_actor_v1 ON lounge_seats_v1(actor);
CREATE INDEX IF NOT EXISTS lounge_expires_v1 ON lounge_seats_v1(expires);
CREATE TRIGGER IF NOT EXISTS lounge_forget_v1 AFTER UPDATE OF state ON friend_pairs_v1
WHEN NEW.state != 'accepted'
BEGIN
  DELETE FROM lounge_seats_v1 WHERE pair=OLD.ref;
END;
