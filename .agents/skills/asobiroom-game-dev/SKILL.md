---
name: asobiroom-game-dev
description: Audit, improve, and test asobiroom browser games while preserving production data and shared integrations. Use for game quality, graphics, mechanics, UX, sound, performance and regression testing.
---
Read AGENTS.md and docs/GAME_QUALITY.md, GAME_CATALOG.md, ROADMAP.md first. 
1. Establish a reproducible localhost baseline. Use tests/README.md; prohibit production API calls and service workers in browser tests. Record environment, exact route, viewport, console errors, screenshots, and real measured FPS when possible.
2. Inspect game rules, entry, game loop, state, assets, input and shared integrations. Do not assume a different engine is required. Identify one meaningful improvement at a time and preserve URLs/IDs/data.
3. Implement on one game-specific branch. Use deterministic seeds or test hooks where appropriate; keep actual gameplay faithful. For 3D prefer existing rendering engine, performance tiers and disposal; physics needs collision, friction and rules tests. For quiz verify sources, explanations, difficulty and unique answers. For horror verify fair escape paths and accessible audio/visual cues.
4. Test start, interaction, completion, replay, pause/audio, desktop/mobile, errors and API-offline fallback. Test existing unit suites. Compare before/after under the same conditions. Never fabricate screenshots or metrics; record untested paths.
5. Report findings in a PR without merge/deploy, with owner-facing Japanese summary. SNS belongs to owner; ChatGPT alone handles development and review. Muse/Gemini/Codex are discontinued; preserve historical records without invoking them. No external AI, secret or live DB changes.
