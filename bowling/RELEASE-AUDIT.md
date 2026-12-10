# Bowling realism release audit — 2026-12-10 JST
Status: BLOCKED / not published. Candidate based on main 38cf03990adbf7b2fee6c160609aff868fe07948; gameplay source 1d873224fb58c683ad39e41f52cbd655bcd45eb0.
## PASS — evidence
- Relevant JS modules parse (syntax checks); production HTML preserved, updated module cache keys; production ranking import preserved (static check only).
- Scorecard unit cases: perfect 300, all spares 150, open frames 80, all gutter 0; all finished.
- Cannon-es release contact smoke: 13 lb 5.89670081 kg; initial standing pins 10; ball center max 0.108997 m at start, finite pin positions.
- Quick rack transition tests in dev: 4 pins down -> 6 remain; strike -> 10; second ball -> new rack; practice -> 10; machine inactive and return timer disabled.
- Catalog entry, sitemap entry, portrait and landscape asset filenames exist on main. Current production (not candidate) mobile browser returned setup and canvas.
## NOT VERIFIED — mandatory blockers
- Candidate browser startup/gameplay on authenticated dev and desktop/mobile viewport, WebGL, actual visual model inspection, sound, retries and controls; Cloudflare Browser Rendering returned HTTP 429, local runtime DNS unavailable.
- Actual shared profile, favorite, ranking submission/retrieval/update, play start/end, feed and statistics, safe production integration checks.
- Current candidate FPS, full-game physical edge cases and browser console/network regression; asset visual inspection and full shared release audit.
- No repository-specific bowling automated CI gate found in inspected scripts/package. Do not bypass AGENTS.md.
## Release scope / rollback
Only bowling files. No production deployment, no changes to production scores or other games. Keep current production main; after mandatory checks pass, publish only reviewed bowling changes against latest main and retain previous main revision for rollback.
