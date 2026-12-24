// node sector-01/test-sculpture.mjs
import assert from 'node:assert/strict';
import { feedback, haloVisibility } from './feedback.js?v=20261223garden';
import { stone, statueScale } from './stone.js?v=20261223garden';
import { collisionWalls, spawn } from './layout.js?v=20261223garden';
import { material as M } from './metalwork.js?v=20261223garden';
import { scenery, coverFrame, lens } from './scene.js?v=20261223garden';
import { software } from './software.js?v=20261223garden';

// The same indexed models feed clipping, the visibility rule and both renderers.
// The gameplay version must fit the culling box and stay below its LOD budget.
const inert = new Set([M.marble, M.hair, M.weep, M.void]);
for (const kind of ['pose', 'head']) {
  for (const prefix of ['small', '']) {
    const shapes = new Set();
    for (let i = 0; i < 4; i++) {
      const key = prefix + kind + i;
      const mesh = stone(key);
      assert.equal(mesh, stone(key));
      const { vertices: v, index, shade } = mesh;
      assert.equal(shade.length, v.length / 7);
      assert.ok(shade instanceof Uint8Array && shade.some((t) => t < 66) && shade.some((t) => t > 222));
      const scale = prefix ? statueScale : 1;
      let low = Infinity,
        high = -Infinity;
      for (let j = 0; j < v.length; j += 7) {
        assert.ok(inert.has(v[j + 6]), 'no luminous materials on a sculpture');
        const y = v[j + 1] / scale;
        low = Math.min(low, y);
        high = Math.max(high, y);
        assert.ok(Math.hypot(v[j], v[j + 2]) / scale < 0.82);
      }
      if (kind === 'head') {
        assert.ok(low > 1.34 && low < 1.53 && high > 1.93 && high < 2.1);
        assert.ok(v.some((x, j) => j % 7 === 6 && x === M.void));
      } else {
        assert.ok(Math.abs(low) < 0.01 && high > 1.59 && high < 1.79);
      }
      assert.ok(index.length / 3 < (prefix ? 16000 : 80000), key);
      shapes.add(mesh);
    }
    assert.equal(shapes.size, 4);
  }
}
assert.ok(stone('scarehead').shade.length > 0);

// Check the fountain clearance for the framing used by phones, tablets,
// desktop and ultra-wide landscape. Keep the shot within the playable garden.
for (const aspect of [0.35, 390 / 794, 9 / 16, 0.82, 0.919, 0.92, 1, 4 / 3, 16 / 9, 844 / 348, 32 / 9]) {
  const frame = coverFrame(aspect),
    actor = frame.actors[0];
  const near = collisionWalls.filter(
    ([a, b, c, d]) => Math.max(a - actor.x, b - actor.z, actor.x - c, actor.z - d) < 2,
  );
  for (const [key, yaw] of [
    ['pose0', actor.heading],
    ['head0', actor.face],
  ]) {
    const v = stone(key).vertices;
    for (let j = 0; j < v.length; j += 7) {
      const x = actor.x + v[j] * Math.cos(yaw) + v[j + 2] * Math.sin(yaw);
      const z = actor.z - v[j] * Math.sin(yaw) + v[j + 2] * Math.cos(yaw);
      for (const [a, b, c, d] of near)
        assert.ok(x < a || x > c || z < b || z > d, 'model overlaps a garden fixture');
    }
  }
}

// Only occluded halos are masked. Check sources in front of, next to,
// behind and above a hunter, including an actor behind the viewer.
const eye = [0, 0.74, 0],
  src = { x: 0, z: 2 };
const blocked = [{ x: 0, z: 1 }];
for (const height of [0.375, 0.43, 0.871]) assert.equal(haloVisibility(eye, blocked, src, height), 0);
for (const h of [
  { x: 0, z: -1 },
  { x: 0, z: 3 },
  { x: -0.52, z: 1 },
])
  assert.equal(haloVisibility(eye, [h], src, 0.43), 1);
assert.equal(haloVisibility(eye, blocked, src, 2.3), 1);
const half = haloVisibility(eye, [{ x: 0.28, z: 1 }], src, 0.43);
assert.ok(half > 0 && half < 1);

// Guard the actual scene output as well as the overlay. Replaying the old
// timestamp at a fixed time must not change a single pixel.
const scene = scenery();
const actor = { x: spawn.x, z: spawn.z + 1.24, pose: 0, expression: 0, heading: 0, face: 0 };
const frame = {
  pos: [spawn.x, 0.74, spawn.z],
  yaw: 0,
  pitch: 0,
  fog: 11,
  time: 0.3,
  actors: [actor],
  items: [],
};
const camera = lens(frame, 1.5);
let capture;
const raster = software(
  {
    getContext: () => ({
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (im) => {
        capture = im.data.slice();
      },
    }),
  },
  scene,
);
function paint() {
  const draws = [];
  scene.paint(frame, camera, (mesh, ...args) => {
    if (mesh.shade) draws.push(args);
  });
  assert.equal(draws.length, 2);
  raster.render(frame, camera, 240, 160, 1000);
  return { draws, bytes: capture };
}
const normal = paint();
actor.frozenAt = 0.24;
assert.deepEqual(paint(), normal);
frame.actors = [];
raster.render(frame, camera, 240, 160, 1000);
assert.notDeepEqual(capture, normal.bytes, 'the test statue must be visible');
raster.dispose();

let paints = 0;
const ctx = {
  clearRect() {},
  save() {},
  restore() {},
  setTransform() {},
  fillRect() {},
  createRadialGradient: () => ({ addColorStop() {} }),
  beginPath() {},
  arc() {},
  drawImage() {
    paints++;
  },
  stroke() {
    paints++;
  },
};
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
globalThis.devicePixelRatio = 1;
const fx = feedback({ getContext: () => ctx });
fx.resize(240, 160);
const game = {
  camera: frame,
  hunters: [actor],
  p: spawn,
  switches: [],
  level: 'normal',
  detector: { status: 'off' },
  clock: 0.24,
};
fx.add('freeze', actor, game, camera);
for (const t of [0, 0.07, 0.16, 0.285, 0.412, 0.62]) {
  game.clock = 0.24 + t;
  fx.draw(camera, game, false, []);
  assert.equal(paints, 0);
}
fx.add('scan', null, game, camera);
fx.draw(camera, game, false, []);
assert.ok(paints > 0, 'intentional detector feedback is still visible');
console.log('PASS sculpture LOD, materials, cover, halo occlusion and no freeze flash');
