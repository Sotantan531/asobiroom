# Shared sports rankings

Production uses the existing `asobiroom-stats` Worker and its existing `DB` D1 binding.

- Entrypoint: `stats-worker.mjs` (uploaded as `worker.js`).
- ES modules alongside the entrypoint: `sports-ranks.mjs`, `yacht-replay.mjs`, `yacht-faces.mjs`, `yacht-faces-v3.mjs`, `player-identity.mjs`, `stats-rollup-queries.mjs`.
- Apply `sports-schema.sql` once before deploying; it only creates new tables/indexes.
- Retain all existing bindings, routes and compatibility settings. The deployed compatibility date is `2026-11-13`.
- `GET /api/sports-ranks?board=...` returns the top 20 personal bests.
- `POST /api/sports-ranks` validates and recomputes results before saving.
- The boards are `impact-normal-v1`, `impact-hard-v1`, `bowling-standard-v1` and `yacht-solo-v1`.
- Baseball accepts only ten shots, the exact ball distribution and fixed S/S or E/E capabilities. Raw distances preserve the 130m scoring boundary.
- Bowling accepts only completed ten-frame ranked games with house oil, 13lb, no extended assist and no bumpers. Both swipe and button input are supported.
- IDs deduplicate deliveries; one personal best is retained per browser profile and board. Up to 100 submissions per profile in 24 hours.
- Baseball and bowling submit eligible results automatically. Yacht follows the profile's community participation setting, which defaults to on. Turning it off clears pending Yacht submissions while preserving other games' queues.
- Yacht accepts a completed solo scorecard with an authenticated profile. The Worker recalculates all twelve unique `[category, dice]` pairs and applies the 35-point bonus once at 63 upper points. The maximum score is 325. No hands or session tokens are retained in the ranking tables. The existing schema needs no migration. DEV uses its own isolated room service and standings.
- Local rankings are not imported into the online tables. The previous `homerun-records.js` remains for local data compatibility.
- This is a casual leaderboard, not server-authoritative gameplay or proof of identity. Validation rejects inconsistent scores and conditions but does not establish that a client played honestly.

Run `node --test ops/test-community.mjs ops/test-yacht-ranks.mjs` with Node 24 to check SQL, session handling, profile changes, offline retries, publication settings and parity between the deployed scoring implementations. These tests use in-memory SQLite and send no scores to production.

## Yacht roll validation (2026-12-30)

New scores require a signed start and complete roll log. See the
[release checks](../yacht/ROLL-RELEASE.md) and [design](../yacht/ROLL-CHECK.md).
Keep the existing board, records, profile authentication, limit and schema.
Preserve the private Worker binding `YACHT_ROLL_KEY` (32 random bytes encoded
as text) across updates. A missing key returns 503 for Yacht POSTs.
Coordinate changes with the game bundle and sports-ranking.js.

### Public solver 3

Deploy the compatible stats Worker first. A start with `physics: 3` uses the
v3 table. Old public pages omit the field and keep v1, including when they
fetch a new copy of the shared JS. Version 2 was private to DEV. Validate
against the version in the signed ticket through the last turn. Both public
versions share one leaderboard. Keep both tables and the signing key during
a Pages rollback so queued scores remain valid for the full 24-hour lifetime.
