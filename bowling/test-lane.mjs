// Run with node bowling/test-lane.mjs. No DOM, account or network.
import assert from 'node:assert/strict';
import { bowlingTotal, validateSports } from '../ops/sports-ranks.mjs';
import { LanePhysics, oilGrip, HALF, SPEC, BALLS, PIN_Z, pinSpots } from './physics.js';
import { Pinsetter } from './pinsetter.js';
import { ChallengeRun, CHALLENGES } from './challenges.js';
import { Scorecard, totals, swipeShot, isSplit } from './score.js';
import { Match, rankedRules, symbols } from './match.js';

function card(deliveries) {
  const c = new Scorecard();
  for (const n of deliveries) c.add(n);
  return c;
}
const config = rankedRules({ mode: 'ranked', weight: 10, assist: true, bumpers: true, oil: 'long' });
const ten = Array.from({ length: 10 }, (_, i) => i + 1);
assert.deepEqual(config, { mode: 'ranked', weight: 13, assist: false, bumpers: false, oil: 'house' });
assert.deepEqual(totals([[10], [10], [2, 6], []]), [22, 40, 48, null]);
assert.deepEqual(totals([[9, 1], [10], []]), [20, null, null]);
assert.deepEqual(symbols([10, 0, 10]), ['X', '–', '/']);
assert.deepEqual(symbols([1, 9, 10]), ['1', '/', 'X']);
const nineFrames = Array(9).fill([1, 1]).flat();
assert(!card([...nineFrames, 10, 0]).needsFreshRack);
assert.equal(card([...nineFrames, 10, 0, 10]).total, 38);
assert.throws(() => card([...nineFrames, 10, 1, 10]));
assert.throws(() => card([1, 10]));
assert.throws(() => card(Array(13).fill(10)));
assert.equal(card(Array(12).fill(10)).total, 300);
assert.equal(card(Array(21).fill(5)).total, 150);
assert.equal(card(Array(20).fill(0)).total, 0);
let seed = 471;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
for (let i = 0; i < 1200; i++) {
  const c = new Scorecard();
  while (!c.done) c.add(Math.floor(random() * (c.remaining + 1)));
  assert.equal(c.total, bowlingTotal(c.frames));
  const result = { ...config, board: 'bowling-standard-v1', frames: c.frames, score: c.total };
  assert.equal(validateSports(result).score, c.total);
  if (i < 5) assert.throws(() => validateSports({ ...result, bumpers: true }));
}
const local = new Match({ mode: 'local' }),
  venue = { laneMethod: 'american' };
assert.equal(local.lane(venue), 0);
assert.equal(local.count(ten, []).run, 1);
assert.equal(local.lane(venue), 1);
assert.equal(local.count(ten, []).run, 1);
assert.equal(local.count(ten, []).run, 2);
for (let i = 3; i < 24; i++) local.count(ten, []);
assert(local.done);
assert.deepEqual(
  local.cards.map((c) => c.total),
  [300, 300],
);
assert.deepEqual(
  local.stats.map((p) => p.longest),
  [12, 12],
);
assert.throws(() => local.count(ten, []));
const practice = new Match({ mode: 'practice' });
assert(!practice.count(ten.slice(0, 8), [9, 10]).fresh);
assert.equal(practice.count([9, 10], []).kind, 'spare');
for (const ids of [
  [7, 10],
  [4, 6],
  [5, 6],
  [2, 7],
  [3, 10],
  [6, 7, 10],
])
  assert(isSplit(ids), ids.join('-'));
for (const ids of [[1, 10], [7], [2, 4], [3, 6], [4, 7, 8]]) assert(!isSplit(ids));
for (const kind of ['random', 'ladder', 'streak']) {
  const run = new ChallengeRun(kind, random);
  const n = kind === 'random' ? 5 : kind === 'streak' ? 11 : 8;
  for (let i = 0; i < n; i++) assert(run.resolve(run.current.pins).success);
  if (kind === 'streak') run.resolve([1]);
  assert.equal(run.cleared, n);
  assert(run.done);
}
const failed = new ChallengeRun();
for (let i = 0; i < 3; i++) failed.resolve([]);
assert(failed.done);
const path = [
  { x: 0, y: 200, t: 0 },
  { x: 10, y: 140, t: 90 },
  { x: 4, y: 76, t: 220 },
];
const augmented = path.flatMap((pt, i) =>
  i ? [{ x: (pt.x + path[i - 1].x) / 2, y: (pt.y + path[i - 1].y) / 2, t: (pt.t + path[i - 1].t) / 2 }, pt] : [pt],
);
const a = swipeShot(path, 200, 300),
  b = swipeShot(augmented, 200, 300);
for (const key in a) assert(Math.abs(a[key] - b[key]) < 1e-10);
assert(a.angle > 0 && a.spin < 0);
assert.equal(swipeShot(path.reverse(), 200, 300), null);
assert.equal(
  swipeShot(
    [
      { x: 0, y: 100, t: 0 },
      { x: 0, y: 20, t: 75 },
      { x: 0, y: 20, t: 205 },
    ],
    200,
    300,
  ),
  null,
);

assert.equal(pinSpots().length, 10);
assert.equal(PIN_Z, -18.288);
assert(oilGrip(-11, 0, 'short') > oilGrip(-11, 0, 'house'));
assert(oilGrip(-13, 0, 'house') > oilGrip(-13, 0, 'long'));
const p = new LanePhysics();
const setter = new Pinsetter(p);
const fullCount = p.world.bodies.length;
function simulate(params, drawInterval) {
  p.rack();
  p.throw(params);
  assert.equal(p.ball.mass, BALLS[params.weight].mass);
  assert(!p.throw(params));
  let remain = 0,
    last = 0;
  while (p.active) {
    remain += drawInterval;
    while (remain >= 1 / 120 && p.active) {
      p.step(1 / 120);
      remain -= 1 / 120;
      if (!p.gutter && p.ball.position.z > -17 && params.bumpers) assert(Math.abs(p.ball.position.x) < HALF);
      if (p.ball.position.z < last && p.ball.position.z > PIN_Z + 0.55) assert(last - p.ball.position.z < 0.1);
      last = p.ball.position.z;
    }
  }
  const ids = p.knocked().map((pin) => pin.id);
  assert(p.elapsed <= 8.51);
  return [p.gutter, ids, p.elapsed];
}
for (const weight of [10, 13, 15]) {
  const params = { weight, x: 0.08, speed: 7.4 * BALLS[weight].speed };
  const original = simulate(params, 1 / 30);
  for (const hz of [60, 144]) assert.deepEqual(simulate(params, 1 / hz), original);
  assert(!original[0] && original[1].length > 3);
}
assert.deepEqual(simulate({ weight: 10, angle: 0.1, speed: 8 }, 1 / 60).slice(0, 2), [true, []]);
assert.equal(simulate({ weight: 10, angle: 0.1, speed: 8, bumpers: true }, 1 / 60)[0], false);
simulate({ weight: 13, angle: 0, speed: 7.4 }, 1 / 120);
const standing = p.pins.filter((x) => !x.fallen).map((pin) => pin.id);
let resets = 0;
setter.start(false, () => resets++);
for (let j = 0; j < 90; j++) setter.step(1 / 60);
assert.deepEqual(
  p.pins.filter((x) => !x.removed).map((pin) => pin.id),
  standing,
);
assert.equal(resets, 1);
for (const c of CHALLENGES) {
  setter.start(true, () => resets++, c.pins);
  setter.finishNow();
  setter.finishNow();
  assert.deepEqual(
    p.pins.filter((pin) => !pin.removed).map((pin) => pin.id),
    c.pins,
  );
}
assert.equal(resets, 9);
assert.equal(fullCount, p.world.bodies.length);
console.log(
  'Bowling — 1200 scorecards verified against Workers, both players, splits, bonus balls, all 3 challenges, swipe timing, 12 physical shots at fixed ticks, pinsetter OK',
);
import { Delivery } from './delivery.js';
const film = new Delivery();
for (const params of [
  { x: 0.08, speed: 7.4, weight: 13 },
  { x: 0.35, speed: 8, angle: 0.095, weight: 10 },
  { x: 0.07, speed: 6.5, spin: 0.23, weight: 15, oil: 'long' },
]) {
  const base = simulate(params, 1 / 60);
  for (const [dt, reduced] of [
    [1 / 30, false],
    [1 / 144, false],
    [1 / 60, true],
    [0.18, false],
  ]) {
    p.rack();
    p.throw(params);
    film.reset();
    film.align(p);
    const fallen = [];
    while (
      !film.advance(
        p,
        dt,
        reduced,
        () => {},
        (id) => fallen.push(id),
      )
    ) {}
    assert.deepEqual([p.gutter, p.knocked().map((pin) => pin.id), p.elapsed], base);
    assert.deepEqual(
      fallen.sort((a, b) => a - b),
      base[1],
    );
    const previous = p.pins.map((pin) => pin.body.position.clone());
    for (let t = 0; t < film.length / 60; t += 1 / 144) assert(film.sample(t).every((b) => Number.isFinite(b.qw)));
    assert.deepEqual(
      p.pins.map((pin) => pin.body.position),
      previous,
    );
  }
}
console.log('Impact pause, slow motion, gutter and replay leave all 12 trajectories and scores intact.');
const shot = { weight: 13, x: 0.06, speed: 7.4 };
const expected = simulate(shot, 1 / 60);
for (const dt of [2, 1 / 30, 1 / 144]) {
  setter.start(true, () => {});
  while (setter.active) setter.step(dt);
  assert(p.pins.every((pin) => Math.abs(pin.body.position.y - SPEC.pinCOM) < 0.0001));
  p.throw(shot);
  while (!p.step(1 / 120)) {}
  assert.deepEqual([p.gutter, p.knocked().map((pin) => pin.id), p.elapsed], expected);
}
console.log('Fresh rack, skipped reset, 30 and 144 Hz pinsetter give identical pinfall.');

// Software lighting must track the same metres as the physical shot.
// A fixed view can reuse the entire hall, including the other lanes.
import { CameraRig } from './camera.js';
import { paintMaple, reflectPulse } from './varnish.js';
for (const [width, height] of [
  [311, 145],
  [151, 225],
]) {
  for (const camera of ['fixed', 'wide', 'follow']) {
    for (const lane of [0, 1]) {
      const rig = new CameraRig();
      rig.resize(width, height);
      rig.update(
        {
          x: 0.15,
          state: 'rolling',
          lane,
          opts: { camera },
          distance: 6,
          pose: [{ x: 0.1, z: -6, visible: true }],
        },
        0,
      );
      const center = lane * SPEC.lanePitch;
      const depth = new Float32Array(width * height);
      const rgb32 = new Uint32Array(depth.length);
      const target = { width, height, depth, rgb32, pixels: new Uint8ClampedArray(rgb32.buffer) };
      const uniform = {
        laneCenter: { value: center },
        oil: { value: 11.6 },
        oilOn: { value: lane },
        flash: { value: 0 },
        ballZ: { value: 9 },
      };
      // A plane across all lanes with a nearer opaque stripe every 19 pixels.
      const visible = new Set();
      for (let row = 0; row < height; row++) {
        const v = ((height - 1) / 2 - row) / rig.zoom;
        const d = -rig.eye[1] / (rig.fy + v * rig.uy);
        if (d <= 0 || d > 50) continue;
        for (let col = 0; col < width; col++) {
          const i = row * width + col;
          const u = (col - (width - 1) / 2) / rig.zoom;
          const x = rig.eye[0] + (rig.fx + rig.ux * v + rig.rx * u) * d;
          const z = rig.eye[2] + (rig.fz + rig.uz * v + rig.rz * u) * d;
          depth[i] = (col % 19 ? 1 : 2) / d;
          if (col % 19 && Math.abs(x - center) < HALF && z < 0) visible.add(i);
        }
      }
      const originalDepth = depth.slice();
      paintMaple(target, rig, uniform);
      const backdrop = rgb32.slice();
      reflectPulse(target, rig, uniform);
      assert.deepEqual(rgb32, backdrop);
      uniform.ballZ.value = -6;
      uniform.flash.value = 0.85;
      reflectPulse(target, rig, uniform);
      let count = 0;
      for (let i = 0; i < depth.length; i++) {
        if (rgb32[i] === backdrop[i]) continue;
        assert(visible.has(i), 'pulse outside the visible playing surface');
        count++;
      }
      assert(count > 8, 'missing glow');
      assert.deepEqual(depth, originalDepth);
    }
  }
}
console.log('12 CPU views preserve depth, neighbouring lanes and occlusion throughout a light pulse.');
