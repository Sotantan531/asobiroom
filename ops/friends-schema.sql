-- For an isolated DEV instance with identity-schema.sql and sports-schema.sql.
-- No change to the public statistics schema, accounts, permissions, or history.
CREATE TABLE IF NOT EXISTS friend_settings_v1 (
  owner TEXT PRIMARY KEY REFERENCES player_profiles(player_id),
  code TEXT NOT NULL UNIQUE,
  requests INTEGER NOT NULL DEFAULT 0 CHECK(requests IN (0,1)),
  invites INTEGER NOT NULL DEFAULT 0 CHECK(invites IN (0,1)),
  activity INTEGER NOT NULL DEFAULT 0 CHECK(activity IN (0,1)),
  scores INTEGER NOT NULL DEFAULT 0 CHECK(scores IN (0,1)),
  seen INTEGER NOT NULL DEFAULT 0,
  next_send INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;

-- One opaque join key per unordered pair. No player ID or partner's code
-- appears in the browser response. A block has exactly one owner.
CREATE TABLE IF NOT EXISTS friend_pairs_v1 (
  lo TEXT NOT NULL REFERENCES friend_settings_v1(owner),
  hi TEXT NOT NULL REFERENCES friend_settings_v1(owner),
  ref TEXT NOT NULL UNIQUE,
  actor TEXT NOT NULL CHECK(actor IN (lo,hi)),
  state TEXT NOT NULL CHECK(state IN ('pending','accepted','blocked','rejected')),
  updated INTEGER NOT NULL,
  PRIMARY KEY(lo,hi),
  CHECK(lo<hi)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS friend_hi_v1 ON friend_pairs_v1(hi,state);
CREATE INDEX IF NOT EXISTS friend_age_v1 ON friend_pairs_v1(state,updated);

-- At most one room invitation and one predefined greeting per direction.
CREATE TABLE IF NOT EXISTS friend_inbox_v1 (
  pair TEXT NOT NULL REFERENCES friend_pairs_v1(ref) ON DELETE CASCADE,
  receiver TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('room','stamp')),
  game TEXT CHECK(game IN ('darts','billiards','kyudo')),
  room TEXT,
  stamp INTEGER CHECK(stamp BETWEEN 0 AND 5),
  expires INTEGER NOT NULL,
  PRIMARY KEY(pair,receiver,kind)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS friend_inbox_receiver_v1 ON friend_inbox_v1(receiver);
CREATE INDEX IF NOT EXISTS friend_inbox_expiry_v1 ON friend_inbox_v1(expires);
CREATE TRIGGER IF NOT EXISTS friend_cancel_v1 AFTER UPDATE OF state ON friend_pairs_v1
WHEN NEW.state!='accepted'
BEGIN
  DELETE FROM friend_inbox_v1 WHERE pair=NEW.ref;
END;
CREATE TRIGGER IF NOT EXISTS friend_privacy_v1 AFTER UPDATE OF invites ON friend_settings_v1
WHEN NEW.invites=0 AND OLD.invites=1
BEGIN
  DELETE FROM friend_inbox_v1 WHERE receiver=NEW.owner;
END;
