// Run with node sector-02/test-manor.mjs
import assert from 'node:assert/strict';
import { assets, stage, snapshot } from './stage.js?v=20261220';
import { point, frame, STRIDE, sub } from './forms.js?v=20261220';
import { pose, actor } from './motion.js?v=20261220';
import { upperLeg, shin } from './wardrobe.js?v=20261220';
import { createGame, RETREAT } from './rules.js?v=20261220';

const data = assets(),
  S = STRIDE;
let triangles = 0,
  bytes = 0,
  meshes = 0;
function check({ v, i }) {
  meshes++;
  assert.equal(v.length % S, 0);
  assert.equal(i.length % 3, 0);
  assert.ok(i instanceof Uint16Array && v instanceof Float32Array && v.every(Number.isFinite));
  assert.ok(i.every((k) => k < v.length / S));
  for (let j = 0; j < v.length; j += S) {
    assert.ok(Math.abs(Math.hypot(v[j + 3], v[j + 4], v[j + 5]) - 1) < 0.0001);
  }
  for (let j = 0; j < i.length; j += 3) {
    const a = i[j] * S,
      b = i[j + 1] * S,
      c = i[j + 2] * S;
    const x = v[b] - v[a],
      y = v[b + 1] - v[a + 1],
      z = v[b + 2] - v[a + 2];
    const X = v[c] - v[a],
      Y = v[c + 1] - v[a + 1],
      Z = v[c + 2] - v[a + 2];
    const A = y * Z - z * Y,
      B = z * X - x * Z,
      C = x * Y - y * X;
    assert.ok(A * A + B * B + C * C > 1e-20, 'Collapsed face');
    assert.ok(
      A * (v[a + 3] + v[b + 3] + v[c + 3]) +
        B * (v[a + 4] + v[b + 4] + v[c + 4]) +
        C * (v[a + 5] + v[b + 5] + v[c + 5]) >=
        0,
      'Inverted normals',
    );
  }
  triangles += i.length / 3;
  bytes += i.byteLength + v.byteLength;
}
check(data.hall.door);
check(data.seam);
for (const { mesh } of [...data.hall.groups, ...data.road.groups]) check(mesh);
for (const m of Object.values(data.body).flat()) check(m);
console.log('PASS', meshes, 'meshes,', triangles, 'triangles,', bytes, 'bytes');

const separation = (a, b) => Math.hypot(...sub(a, b));
function clearance(root, age, travel, side) {
  const objects = [];
  actor(objects, data.body, root, { age, travel, direction: -side });
  for (const {
    mesh: { v },
    matrix: m,
  } of objects) {
    for (let i = 0; i < v.length; i += S) {
      const a = v[i],
        b = v[i + 1],
        c = v[i + 2];
      const x = side * (m[0] * a + m[3] * b + m[6] * c + m[9]);
      const y = m[1] * a + m[4] * b + m[7] * c + m[10];
      const z = m[2] * a + m[5] * b + m[8] * c + m[11];
      if (z < 1.65 || z > 3.354 || y > 2.54 || y < -0.00001) assert.fail('Crossed floor, wall or ceiling');
      if (x > 4.68 && x < 5.32 && y < 1.18 && z > 2.89) assert.fail('Chair');
      if (x > 9.38 && x < 10.62 && y < 2.04 && z < 2) assert.fail('Bookcase');
      if (x > 15.34 && x < 16.66 && y < 0.69 && z > 2.94) assert.fail('Trunk');
    }
  }
}

for (const [start, travel] of [
  [5, 5],
  [10, 6],
  [16, 4],
])
  for (const direction of [-1, 1]) {
    const root = frame([-direction * start, 0, 2.5], (direction * Math.PI) / 2);
    let previous;
    for (let t = 0; t <= RETREAT.duration * 1000; t++) {
      const state = pose({ age: t / 1000, travel, direction });
      for (let j = 0; j < 2; j++) {
        const leg = state.limbs[j],
          foot = state.feet[j];
        assert.ok(separation(point(leg.hip, [0, -upperLeg, 0]), leg.calf.slice(9)) < 1e-7);
        assert.ok(separation(point(leg.calf, [0, -shin, 0]), foot.p) < 1e-7);
        if (previous?.feet[j].planted && foot.planted) assert.ok(separation(foot.p, previous.feet[j].p) < 1e-7);
      }
      previous = state;
    }
    assert.equal(previous.d, travel);
    for (let i = 0; i <= 198; i++) clearance(root, i / 120, travel, -direction);
  }
console.log('PASS both passages, planted feet, joint lengths and furniture clearances');

// Reserve the left side for the archive title on desktop and the lower
// half for controls on phones. Enter the same foyer that appears in play.
for (const aspect of [320 / 568, 390 / 844, 3 / 4, 0.969, 0.97, 1, 1366 / 768, 844 / 390, 20 / 9]) {
  const cover = snapshot({ phase: 'menu' }, Math.PI / 2, 1, aspect);
  assert.equal(cover.yaw, 0);
  const { projected } = stage(data, cover, aspect);
  assert.ok(projected.cover && projected.night);
  const { x, y, z } = projected.face;
  assert.ok(z > 2 && z < 3 && x > 0.6 && x < 0.78);
  assert.ok(aspect < 0.97 ? y > 0.2 && y < 0.3 : y > 0.3 && y < 0.42);
}
console.log('PASS title framing at nine aspect ratios');

for (const aspect of [320 / 568, 390 / 844, 1, 1366 / 768, 844 / 390]) {
  const game = createGame(
    () => {},
    () => 0,
  );
  const s = game.start(),
    view = () => snapshot(s, (s.look * Math.PI) / 2, 1, aspect);
  const shot = () => stage(data, view(), aspect);
  assert.equal(shot().projected.face, undefined);
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    game.look(side);
    assert.equal(view().model, undefined);
  }
  game.action();
  assert.ok(view().flash > 0);
  assert.equal(view().model, undefined);
  for (let i = 0; i < 14; i++) game.update(0.05);
  game.look(-1);
  assert.equal(view().model, undefined);
  game.action();
  assert.equal(view().model.distance, 16);
  assert.ok(shot().projected.face.z > 15);
  game.look(0);
  assert.equal(view().model, undefined);
  game.look(1);
  assert.equal(view().model, undefined);
  game.look(-1);
  assert.ok(view().model);
  for (let i = 0; i < 33; i++) game.update(0.05);
  assert.equal(view().model, undefined);
  for (let i = 0; i < 20; i++) {
    const age = 0.0001 + i * 0.058;
    const attack = snapshot({ phase: 'scare', scare: age }, 0, 1, aspect);
    const { x, y } = stage(data, attack, aspect).projected.face;
    assert.ok(x > 0.34 && x < 0.66 && y > 0.35 && y < 0.65);
  }
  const escape = snapshot({ phase: 'escape', escape: 5.6 }, 0, 1, aspect);
  assert.equal(escape.eye[2], -6.5);
  assert.equal(escape.open, 1.9);
  const { x, y } = stage(data, escape, aspect).projected.moon;
  assert.ok(x > 0 && x < 1 && y > 0 && y < 1);
}
console.log('PASS visibility, five camera aspects, attack and escape');
