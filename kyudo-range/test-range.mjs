// Run with Node. No canvas or WebGL needed. Intersect the real bow wrapping
// with the viewing plane at the centre of the paper to test the sight picture.
import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=20261220';
import { DEFAULTS, MODELS, solveShot } from './flight.js?v=20261220';
import { TARGET, survey } from './targets.js?v=20261220';
import { cameraRig, aimAngle } from './lens.js';
import { anchorAt } from './anchor.js';
import { makeBow } from './stave.js';

const zero = { x: 0, y: 0 };
const forward = vec(0, 0, -1);
const { bow, draw } = makeBow(new T.Scene(), false);
const winding = bow.getObjectByName('yazurito');
const { position } = winding.geometry.attributes;
const indices = winding.geometry.index;
draw(1);

function edgeAtCentre(camera, pose) {
  bow.position.copy(pose.grip);
  bow.quaternion.setFromUnitVectors(forward, pose.dir);
  bow.updateMatrixWorld(true);
  const points = Array.from({ length: position.count }, (_, i) =>
    vec().fromBufferAttribute(position, i).applyMatrix4(winding.matrixWorld).project(camera));
  let edge = Infinity;
  for (let i = 0; i < indices.count; i++) {
    const a = points[indices.getX(i)];
    const b = points[indices.getX(i % 3 === 2 ? i - 2 : i + 1)];
    if ((a.y > 0) === (b.y > 0)) continue;
    const x = a.x - (b.x - a.x) * a.y / (b.y - a.y);
    edge = Math.min(edge, x);
  }
  return edge;
}

let cases = 0, min = Infinity, max = -Infinity;
for (const [width, screenHeight] of [[390,844],[1440,900],[844,390]]) {
  const camera = new T.PerspectiveCamera(43, width / screenHeight, 0.03, 145);
  const compose = cameraRig(camera);
  for (const mode of ['school','shrine','arena']) {
    const height = survey(mode).deck;
    const x = mode === 'arena' ? -24.15 : mode === 'school' ? 8.85 : -5.1;
    const target = { ...TARGET, x };
    const frame = { dt: 1/60, mode, state: 'kai', age: 4, width, screenHeight, x,
      viewX: x, height, tray: 0, blend: 1, quiet: false, aimAngle: aimAngle(width, screenHeight) };
    compose(frame);
    const centre = vec().copy(target).project(camera);
    assert.ok(Math.hypot(centre.x, centre.y) < 1e-9, 'camera looks at the physical target');
    const radius = vec(x + 0.18, target.y, target.z).project(camera).x;
    for (const model of Object.keys(MODELS)) for (const kg of [10,13,40]) {
      const cfg = { ...DEFAULTS, mode, kg, model };
      for (const dx of [-0.01, 0, 0.01]) {
        const aim = { x: dx, y: 0 };
        const pose = anchorAt(cfg, aim, zero, 0, 100, x, height);
        const shot = solveShot(cfg, aim, 0, 1, 100, zero, pose.origin, undefined, true, target);
        const edge = edgeAtCentre(camera, pose) / radius;
        if (!dx) {
          assert.ok(shot.error < 1e-8, 'neutral windless shot reaches centre');
          min = Math.min(edge, min);
          max = Math.max(edge, max);
          assert.ok(Math.abs(edge) < 0.14, 'left half of the mato remains visible');
        } else {
          assert.equal(Math.sign(shot.offset.x), Math.sign(dx));
          assert.equal(Math.sign(edge), Math.sign(dx));
        }
        cases++;
      }
    }
  }
}
console.log('PASS', cases, 'range/eye/anchor trajectories, winding error as target radius', min, max);
