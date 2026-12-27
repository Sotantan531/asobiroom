// From the prepared dev/asobi-island checkout, run with:
// node --import tsx .../test-camera.mjs
// Geometric projections from the real three.js camera. A browser test still
// checks the rendered terrain, text, HUD and actual input separately.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const here = (file) => import(pathToFileURL(resolve(file)));
const { Sky } = await here('src/post/sky.ts');
const { Scene, Vector3, PerspectiveCamera } = await here('node_modules/three/build/three.module.js');
const { Terrain } = await here('src/world/terrain.ts');
const { chart, flight, grade, tick, target, modes } = await here('src/post/flight.mjs');
const terrain = new Terrain();

const aspects = [320 / 518, 390 / 794, 768 / 968, 1024 / 712, 1366 / 712, 568 / 270, 844 / 340];
const band = () => [Infinity, Infinity, -Infinity, -Infinity];
const report = aspects.map((aspect) => ({
  aspect,
  samples: 0,
  gates: 0,
  plane: band(),
  target: band(),
  off: 0,
}));
const skyPoint = new Vector3();
let floor = Infinity,
  terrainEye = Infinity,
  fullRange = Infinity;
function frame(bounds, point, camera) {
  const { x, y, z } = skyPoint.copy(point).project(camera);
  assert(Number.isFinite(x) && Number.isFinite(y) && z > -1 && z < 1);
  const dx = 0.5 * (x + 1),
    dy = 0.5 * (1 - y);
  bounds[0] = Math.min(bounds[0], dx);
  bounds[2] = Math.max(bounds[2], dx);
  bounds[1] = Math.min(bounds[1], dy);
  bounds[3] = Math.max(bounds[3], dy);
  return dx > 0.015 && dx < 0.985 && dy > 0.015 && dy < 0.985;
}
const drive = (v) => (Math.abs(v) < 0.23 ? 0 : Math.sign(v));
for (let area = 0; area < 3; area++)
  for (const mode of modes) {
    const route = chart(area, mode, 20515);
    const scene = new Scene(),
      camera = new PerspectiveCamera();
    const board = { scene, camera, island: { update() {} }, host: { paint() {}, quality: 0 } };
    const sky = new Sky(board, route, null),
      run = flight(route);
    const ring = sky.kit.root.children.find((o) => o.name === 'Delivery ring');
    if (mode !== 'pair') {
      // Sample the full steering envelope, including a sustained dive at
      // maximum lateral offset. Terrain here is the real procedural mesh field.
      for (let i = 0; i <= 360; i++)
        for (let x = -10; x <= 10; x++) {
          sky.course.at(sky.plane.rig, (i * route.length) / 360, x * 0.41, -2.83);
          const p = sky.plane.rig.position;
          fullRange = Math.min(fullRange, p.y - terrain.y(p.x, p.z));
        }
    }
    let keys = {};
    while (!run.done) {
      const aim = target(run);
      if (aim && run.tick % 10 === 0) {
        keys = {
          x: drive((aim.x - run.x) * 1.15 - run.vx * 0.17),
          y: -drive((aim.y - run.y) * 1.31 - run.vy * 0.17),
        };
      }
      if (run.tick % 6 === 0) {
        for (const row of report) {
          camera.aspect = row.aspect;
          sky.paint(1 / 10, run, true);
          const plane = sky.plane.rig.position,
            eye = sky.camera.position;
          floor = Math.min(floor, plane.y - terrain.y(plane.x, plane.z));
          terrainEye = Math.min(terrainEye, eye.y - terrain.y(eye.x, eye.z));
          assert(frame(row.plane, plane, sky.camera));
          row.samples++;
          // Include the first frame after a chicane handover.
          if (aim) {
            assert(ring.visible);
            if (!frame(row.target, ring.position, sky.camera)) row.off++;
            row.gates++;
          }
        }
      }
      tick(run, keys, keys);
    }
    assert(grade(run).clear);
    sky.dispose();
    assert.equal(scene.children.length, 0);
  }
console.log(
  JSON.stringify({ report, floor, terrainEye, fullRange }, (k, n) =>
    typeof n === 'number' ? +n.toFixed(4) : n,
  ),
);
assert(floor > 3.5 && terrainEye > 3.5 && fullRange > 3.5);
assert(report.every((r) => r.off === 0 && r.gates > 1000));
