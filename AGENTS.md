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
