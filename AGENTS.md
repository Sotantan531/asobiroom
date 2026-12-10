# AGENTS.md — Asobiroom development guidelines

## Scope and workflow
- Apply these instructions to all Asobiroom game development, including prototypes, existing game improvements and 3D simulations. Follow any more specific user requirements and applicable nested instructions.
- Preserve the existing game architecture, UI conventions and mobile/desktop support. Use the existing development/preview workflow; do not publish a game or deploy to production without explicit authorization.
- Keep changes focused. Do not add unrelated tools or non-game content.
- Inspect the relevant game code, existing assets, renderer and physics engine before choosing an implementation.

## 3D asset quality
- Aim for convincing real-world proportions, silhouettes, construction details and material response when the game calls for realism. Stylization is appropriate when explicitly requested or established by the game.
- Do not use a pile of basic primitives as the final representation of a complex object when a purpose-built mesh would give a materially better result. Primitives are fine for simple shapes, collision proxies, prototypes, or where they genuinely match the object.
- Prefer purpose-built indexed meshes (e.g. Three.js BufferGeometry), profile/revolution meshes (LatheGeometry), bevelled extrusions, swept curves, lofts, or procedural surface modeling as appropriate. Blender/Python and GLB/glTF assets are encouraged when the tools are available and the asset benefits from them; do not introduce unnecessary dependencies.
- Use reference images, actual dimensions or reliable design references when available. Model meaningful features, including thickness, rounded edges, openings, seams, and functional contact surfaces; do not rely solely on textures to fake important geometry.
- Check topology, winding, normals, smoothing, UVs, scale, origin/pivot, orientation and triangulation. Avoid degenerate faces, unintended gaps, z-fighting, and unnecessary polygon density.
- Prefer reusable asset modules or GLB/glTF files for complex/repeated models. Keep editable generation source when practical. Use only original or appropriately licensed external assets; track attribution if required.

## Rendering and materials
- Use physically based materials where appropriate: base color, roughness, metalness, normal maps, transmission or transparency as needed. Match actual material properties rather than making every object glossy.
- Use coherent lighting, contact shadows, environment/reflection lighting and tone mapping. Preserve readability and gameplay. Do not substitute excessive bloom or postprocessing for accurate geometry.
- Optimize geometry, texture dimensions, draw calls, shadows, device pixel ratio, and memory for mobile as well as desktop. Use instancing, LOD or baked detail when useful; decide budgets based on the actual game and profiling.

## Physics and collision
- Separate visual meshes from physics colliders unless a shared representation is justified. Keep both aligned in scale, transform and contact geometry.
- Use simple analytic colliders where accurate, convex hulls or compound convex colliders for dynamic complex rigid bodies, and static triangle meshes when supported by the chosen engine. A concave moving body should not use an unsupported or unstable triangle mesh collider; retain functional holes and hooks through suitable compound geometry or convex decomposition.
- Use consistent units and plausible dimensions, mass, center of mass, inertia, gravity, friction, restitution and damping. Tune using actual gameplay and physical references, not arbitrary visual fixes.
- Consider fixed simulation steps, solver settings and continuous collision detection for fast objects where needed. Avoid tunneling, jitter, unstable resting contacts and unintended penetrations. Do not increase complexity without a measurable benefit.
- Keep visual animation synchronized with simulated motion; use physically plausible speeds, weight and timing.

## Definition of done
- A working placeholder is not a finished high-quality asset. Review silhouettes, materials, contact geometry and movement before marking complete.
- When tools allow, render and inspect representative close-ups and normal gameplay camera angles, including mobile layout. Test collisions, rest states, edge cases, performance and regressions in the relevant game.
- For substantial model or physics changes, report what changed, what tests actually ran, and any outstanding limitations. Never claim visual inspection, testing, deployment or verification that was not performed.
- If a tool needed for high-quality generation is unavailable, use the best suitable procedural technique available or explicitly label the limitation; do not silently downgrade the requested quality.

## New games and release readiness
- Apply this section to every new game, existing game improvement and release. For prototypes, keep incomplete features explicitly marked and confined to dev; do not treat a prototype as release-ready.
- Before implementing, inspect comparable published games, the current game registry, shared UI, profile, favorites, rankings, telemetry, admin/dev statistics, asset conventions, SEO and deployment workflow. Reuse existing interfaces and components instead of duplicating them. Follow current repository conventions and any more specific user requirements.
- Maintain a per-game release checklist from development through publication. Classify each item as PASS (verified with evidence), FAIL, NOT VERIFIED, or N/A (with a concrete reason). Missing or unverified mandatory items block release; do not mark an item PASS merely because code exists. Record the tested revision, environment and relevant commands or observations.
- Develop and test new games in the established dev/preview environment. A user instruction to publish authorizes release of the specified game only, after the audit and necessary fixes; it does not authorize unrelated releases or production data changes. Do not deploy to production without explicit authorization.

### Game completeness and shared UI
- Include a title/start flow, understandable rules and controls, correct gameplay state transitions, scoring/timing/win/loss/clear conditions as applicable, results, retry/reset and navigation home. Provide pause/resume, sound effects, BGM, volume/mute and feedback where appropriate. Prevent repeated inputs or navigation from corrupting game state.
- Use the shared Asobiroom logo/name and home navigation, game catalog/library registration, categories, descriptions, favorites, profile integration, shared visual conventions, and light/dark theme support. Ensure popularity sorting and play counts include the game correctly.
- Integrate existing achievements/titles systems where applicable; do not invent or expose unfinished global features as completed. For a game-specific title system, verify unlock conditions, persistence and display.
- Verify phone and PC layouts, safe areas, touch/mouse/keyboard controls as applicable, resize/orientation changes and readable UI. Avoid unwanted scrolling, clipping, accidental zoom and device-dependent gameplay disadvantages. Test actual browser behavior, not just CSS inspection.

### Rankings, persistence and analytics
- For games suited to rankings, use the shared ranking system: automatic registration on eligible completion, profile display name, stable player identity, correct score/time ordering, best-record update rather than duplicate entries, and separate modes/difficulties/stages where meaningful. Verify submission, retrieval, display and subsequent record updates, including invalid or duplicate submissions and network errors.
- Keep test/dev ranking data separate from production. Do not inject test scores into real rankings; use the established safe test mechanisms.
- Integrate play-start and play-end/completion events, play counts, live play feed and existing admin/dev statistics. Verify event transmission, persistence, aggregation and actual display in the relevant admin interfaces, not merely API success.
- Where applicable and supported by the shared system, track unique players, timestamps, session duration, clear rates, stage/mode/difficulty breakdowns, score distributions and abandonment. Verify daily/weekly/monthly/all-time filters, correct time boundaries, real-time updates and history. Prevent duplicate events and avoid unnecessary personal data collection.
- Verify required backend routes, bindings, migrations and permissions in the intended environment. Preserve existing production records and compatibility. Never perform destructive migrations or reset shared data as a convenience.

### Catalog assets, SEO and rights
- Register the correct game title, slug, description, category/tags, supported modes and player counts. Follow existing catalog/home/library conventions, including NEW indicators when appropriate.
- Provide both portrait cover and landscape thumbnail in the existing required formats, paths and dimensions. Images must reflect the actual game/world; check loading, cropping, aspect ratio and absence of unrelated placeholder assets. If the user or another service supplies artwork, identify the exact required files and mark missing assets as a release blocker unless an explicitly authorized, suitable alternative satisfies the mandatory requirements.
- Set appropriate page title, description, canonical URL, Open Graph metadata/image and production sitemap entries. Ensure dev and unpublished games are excluded from public indexing. Provide accessible, meaningful rules/description content without adding unrelated non-game material. Respect existing advertising/AdSense conventions and do not obstruct gameplay with ads.
- Check originality and licensing for artwork, models, code dependencies, audio, logos and names; retain attribution where required. Do not publish unresolved copyright/trademark/licensing issues.

### Stability, performance and regression checks
- Apply the 3D asset, rendering and physics requirements above whenever relevant. Inspect actual rendered output and realistic gameplay behavior; do not substitute placeholders for final assets.
- Optimize loading, geometry, textures, audio, memory and frame time for desktop and mobile. Release timers, event listeners, animation frames, audio and renderer/physics resources on reset or navigation. Test repeated plays and reloads for leaks and stale state.
- Handle loading failures, offline/network errors and recovery gracefully. Ensure current assets and code are served without stale UI flashes or incompatible cache/service-worker versions.
- For multiplayer, test matching, turn/state synchronization, disconnect/reconnect, timeout, invalid inputs, and session cleanup using independent clients; protect authoritative results from obvious manipulation.
- Preserve shared navigation, rankings, statistics, profile, favorites and other published games. Run relevant regression tests and avoid unrelated architectural changes.

### Mandatory pre-release audit and automation
- Inspect the diff and game registration; run the repository's applicable build, lint, type-check and automated tests. Use actual browser smoke/end-to-end tests for initial load, rules, start, representative gameplay, all applicable result paths, retry, home navigation, repeated sessions, responsive layouts, sound/mute, favorites, rankings, telemetry/live feed and browser console/network errors. Test both desktop and mobile viewport/input behavior; distinguish emulation from real-device tests.
- Check asset URLs, catalog metadata, SEO, data/environment separation and shared-system regressions. For physics games, verify contact behavior, rest states, edge cases, speed/weight and performance. For online games, exercise independent clients.
- Where possible, automate these checks using the existing test infrastructure and CI. Prefer a machine-readable release checklist and a fail-closed gate on the actual publication path; validate mandatory metadata/assets, test results and applicable shared integrations. A checked UI box or self-reported completion alone is not proof. Do not bypass gates, hide failures, or silently weaken tests. If a gate does not exist, report that fact and prioritize implementing it in a focused change.
- Fix applicable deficiencies and rerun affected checks. Block release for mandatory FAIL/NOT VERIFIED items, crashes, data integrity or security concerns, unresolved rights issues, absent mandatory assets or broken core flows. If tools or access prevent verification, state exactly what could not be verified and keep the game in dev until mandatory checks pass.
- Keep a safe rollback plan using the established deployment/versioning workflow. Confirm the exact release target, revision and environment. Do not publish other dev games unintentionally.

### Publication and post-release verification
- Only after explicit authorization and a passing audit, use the established production workflow to publish the selected game. Verify the actual production URL, catalog visibility, both images, current revision, startup/gameplay, shared navigation, rankings, telemetry/live feed and relevant existing games. Use safe non-polluting checks for production data integrations.
- If post-release checks uncover a serious regression, use the established safe rollback/unpublish procedure where authorized and report the cause and current state; do not conceal the failure.
- Report separately: implementation changes; actual tests, environments and results; shared feature integration; dev deployment; production publication and verification; remaining FAIL/NOT VERIFIED/N/A items and reasons; and any deviations or decisions. Include evidence such as revision, relevant URLs, test commands or observed outcomes. Never claim tests, browser inspection, commits, deployment or verification that did not occur.
