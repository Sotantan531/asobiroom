-- Synthetic DEV fixture only. Do not run on the operations or player DB.
-- Keep in the same transaction as the isolated readiness schema.
CREATE TABLE dev_xp_generation(id INTEGER PRIMARY KEY CHECK(id=1), token TEXT NOT NULL);
INSERT INTO dev_xp_generation VALUES(1,hex(randomblob(16)));
CREATE INDEX dev_xp_alias_owner ON player_aliases(player_id,alias_id);
-- Any change in alias ownership or rebuilding the original summary renders
-- the previous top 20 unusable. A normal play never writes this table.
CREATE TRIGGER dev_xp_alias_add AFTER INSERT ON player_aliases BEGIN
  UPDATE dev_xp_generation SET token=hex(randomblob(16)) WHERE id=1;
END;
CREATE TRIGGER dev_xp_alias_change AFTER UPDATE ON player_aliases BEGIN
  UPDATE dev_xp_generation SET token=hex(randomblob(16)) WHERE id=1;
END;
CREATE TRIGGER dev_xp_alias_remove AFTER DELETE ON player_aliases BEGIN
  UPDATE dev_xp_generation SET token=hex(randomblob(16)) WHERE id=1;
END;
CREATE TRIGGER dev_xp_rebuild AFTER INSERT ON stats_ready_v1 BEGIN
  UPDATE dev_xp_generation SET token=hex(randomblob(16)) WHERE id=1;
END;
-- Normal appends have positive increasing rowids and nonnegative XP.
-- A historical backfill into a rowid gap or a negative adjustment forces a rebuild.
CREATE TRIGGER dev_xp_non_append AFTER INSERT ON community_events
WHEN NEW.xp<0 OR NEW.rowid<=0 OR EXISTS(SELECT 1 FROM community_events WHERE rowid>NEW.rowid)
BEGIN
  UPDATE dev_xp_generation SET token=hex(randomblob(16)) WHERE id=1;
END;
