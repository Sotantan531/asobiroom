// Run with Node. No canvas or WebGL needed. Intersect the real bow wrapping
// with the viewing plane at the centre of the paper to test the sight picture.
import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261227';
import { DEFAULTS, MODELS, ARROWS, solveShot } from './flight.js?v=kyudo20261227';
import { TARGET, survey } from './targets.js?v=kyudo20261227';
import { cameraRig, aimAngle } from './lens.js?v=kyudo20261227';
import { anchorAt } from './anchor.js?v=kyudo20261227';
import { CompatibilityRenderer } from './software.js?v=kyudo20261227';
import { makeBow } from './stave.js?v=kyudo20261227';

const zero = { x: 0, y: 0 };
const forward = vec(0, 0, -1);
const { bow, draw } = makeBow(new T.Scene(), false);
const winding = bow.getObjectByName('yazurito');
const { position } = winding.geometry.attributes;
const indices = winding.geometry.index;
draw(1);

const points = Array.from({ length: position.count }, () => vec());
function edgeAtCentre(camera, pose) {
  bow.position.copy(pose.grip);
  bow.quaternion.setFromUnitVectors(forward, pose.dir);
  bow.updateMatrixWorld(true);
  for (let i = 0; i < points.length; i++)
    points[i].fromBufferAttribute(position, i).applyMatrix4(winding.matrixWorld).project(camera);
  let edge = Infinity;
  for (let i = 0; i < indices.count; i++) {
    const a = points[indices.getX(i)];
    const b = points[indices.getX(i % 3 === 2 ? i - 2 : i + 1)];
    if (a.y > 0 === b.y > 0) continue;
    const x = a.x - ((b.x - a.x) * a.y) / (b.y - a.y);
    edge = Math.min(edge, x);
  }
  return edge;
}

let cases = 0,
  min = Infinity,
  max = -Infinity;
for (const [width, screenHeight] of [
  [390, 844],
  [1440, 900],
  [844, 390],
]) {
  const camera = new T.PerspectiveCamera(43, width / screenHeight, 0.03, 145);
  const compose = cameraRig(camera);
  for (const mode of ['school', 'shrine', 'arena']) {
    const height = survey(mode).deck;
    const x = mode === 'arena' ? -24.15 : mode === 'school' ? 8.85 : -5.1;
    const target = { ...TARGET, x };
    const frame = {
      dt: 1 / 60,
      mode,
      state: 'kai',
      age: 4,
      width,
      screenHeight,
      x,
      viewX: x,
      height,
      tray: 0,
      blend: 1,
      quiet: false,
      aimAngle: aimAngle(width, screenHeight),
    };
    compose(frame);
    const centre = vec().copy(target).project(camera);
    assert.ok(Math.hypot(centre.x, centre.y) < 1e-9, 'camera looks at the physical target');
    const radius = vec(x + 0.18, target.y, target.z).project(camera).x;
    for (const model of Object.keys(MODELS))
      for (const kg of [10, 13, 40])
        for (const arrow of Object.keys(ARROWS)) {
          const cfg = { ...DEFAULTS, mode, kg, model, arrow };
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
// A string passing behind the near plane is two separate segments. Do
// not connect the two visible tips across the target in Canvas fallback.
const segments = [];
const context = {
  save() {},
  restore() {},
  beginPath() {},
  stroke() {},
  moveTo(x, y) {
    segments.push([x, y]);
  },
  lineTo(x, y) {
    segments.at(-1).push(x, y);
  },
};
const fallback = new CompatibilityRenderer({ getContext: () => context });
fallback.width = fallback.height = 400;
const camera = new T.PerspectiveCamera(60, 1, 0.03, 145);
const string = new T.Line(
  new T.BufferGeometry().setFromPoints([vec(0, 1, -1), vec(0.1, 0, 0.2), vec(0, -0.8, -1)]),
  new T.LineBasicMaterial(),
);
fallback.drawString(string, camera);
assert.equal(segments.length, 2);
assert.ok(segments.every(([x1, y1, x2, y2]) => (y1 - 200) * (y2 - 200) > 0));

console.log('PASS', cases, 'range/eye/anchor trajectories, winding error as target radius', min, max);
