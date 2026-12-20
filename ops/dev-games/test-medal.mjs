import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  T,
  R,
  TIME_STEP,
  MAX,
  checkerCenters,
  checkerZ,
  surface,
  pocket,
  launch,
  exitAt,
  pushPosition,
  PUSH_PERIOD,
} from './medal-pusher/layout.js';
import { raffle, prize, roll, STEP, mod, TAU, satellite, jackpot } from './medal-pusher/raffle.js';
import { table } from './medal-pusher/physics.js';
import { engine, stride } from './medal-pusher/engine.js';
import { mint } from './medal-pusher/mint.js';
const dt = TIME_STEP;
const sequence = (nums) => () => nums.shift() ?? 0.55;
for (const [t, z] of [
  [0, 0],
  [1.9, 0.98],
  [PUSH_PERIOD, 0],
])
  assert.equal(pushPosition(t), z);
assert.equal(exitAt({ x: 2.55, y: -0.9, z: 3 }), 'tray');
assert.equal(exitAt({ x: 2.56, y: -0.9, z: 3 }), 'side');
assert.equal(exitAt({ x: 0.01, y: -0.9, z: 2.48 }), 'side');
assert.equal(exitAt({ x: 0.01, y: -0.8, z: 2.63 }), null);
for (const a of [-35, 0, 35]) {
  const l = launch(0, a),
    r = launch(1, a);
  assert.equal(l.x, -r.x);
  assert.equal(l.vx, -r.vx);
  assert.equal(l.vz, r.vz);
  assert.ok(Math.abs(Math.hypot(l.vx, l.vz) - 2.65) < 1e-12);
}
for (let j = 0; j < 360; j++) {
  const prev = pushPosition(j * dt),
    now = pushPosition((j + 1) * dt);
  for (const [i, x] of checkerCenters.entries()) {
    const s = surface(checkerZ);
    const test = (dx) =>
      pocket(
        { prevX: x + dx, prevY: s + 0.15, prevZ: checkerZ + prev },
        { x: x + dx, y: s - 0.2, z: checkerZ + now },
        -5,
        prev,
        now,
      );
    assert.equal(test(0), i);
    assert.equal(test(0.51), -1);
  }
}
assert.equal(prize([7, 7, 7]), 50);
assert.equal(prize([1, 1, 1]), 20);
assert.equal(prize([9, 0, 9], 'double'), 15);
assert.equal(prize([9, 0, 9], 'normal'), 0);
assert.equal(satellite.filter((p) => p.jpc).length, 2);
assert.equal(jackpot.filter((p) => p.value === 300).length, 2);
for (const [u, style, expected] of [
  [0, 'seven', 50],
  [0.15, 'double', 15],
  [0.275, 'reverse', 20],
  [0.34, 'normal', 20],
  [0.55, 'normal', 0],
]) {
  const a = [0.28, 0.51, 0.74, 0.46, u, 0];
  const { digits, style: kind } = roll(sequence(a.slice()));
  assert.equal(kind, style);
  assert.equal(prize(digits, kind), expected);
  const events = [],
    awards = [];
  const r = raffle(
    (...e) => events.push(e),
    (n) => awards.push(n),
    sequence(a),
  );
  r.checker(2);
  let reverse = false;
  for (let j = 0; j < 490; j++) {
    r.step(dt);
    if (r.reach && r.reels[1].dir < 0) reverse = true;
  }
  assert.equal(reverse, style === 'reverse');
  assert.deepEqual(
    events.filter((e) => e[0] === 'stop').map((e) => e[1]),
    [0, 2, 1],
  );
  for (let i = 0; i < 3; i++) {
    const d = mod(r.reels[i].a + digits[i] * STEP, TAU);
    assert.ok(Math.min(d, TAU - d) < 1e-7);
  }
  assert.equal(r.turns, 1);
  assert.equal(r.hits, 1);
  assert.equal(r.outcome, expected);
  assert.deepEqual(awards, expected ? [expected] : []);
}
const events = [],
  awards = [];
const r = raffle(
  (...e) => events.push(e),
  (...a) => awards.push(a),
  sequence([0, 0, 0, 0, 0.375, 0.375, 0.375, 0.375]),
);
r.ball(1);
for (let i = 0; i < 1512; i++) r.step(dt);
assert.deepEqual(
  events.filter((e) => e[0] === 'wheel').map((e) => e[1]),
  ['satellite', 'jackpot'],
);
assert.equal(r.jp, 1);
assert.equal(r.wheels, 2);
assert.deepEqual(awards, [[300, 'jackpot']]);
console.log('PASS trajectory, moving pocket sweep, both wheels, reels and prizes');
const cache = process.env.ASOBI_CDN;
if (!cache)
  console.log('SKIP mesh & physics integration. Set ASOBI_CDN to a local cache of the same two versioned modules.');
else {
  const [THREE, CANNON] = await Promise.all(
    ['three@0.170.0/build/three.module.js', 'cannon-es@0.20.0/dist/cannon-es.js'].map(
      (p) => import(pathToFileURL(resolve(cache, p))),
    ),
  );
  const geo = mint(THREE);
  const pos = geo.attributes.position,
    normal = geo.attributes.normal;
  const vec = (i, a = pos) => new THREE.Vector3().fromBufferAttribute(a, i);
  const ind = geo.index.array,
    edges = new Map();
  function code(i) {
    const v = vec(i);
    return v
      .toArray()
      .map((x) => Math.round(x * 1e7))
      .join(',');
  }
  for (let i = 0; i < pos.count; i++) {
    const { x, y, z } = vec(i);
    assert.ok(Math.hypot(x, z) <= R + 1e-6 && Math.abs(y) <= T * 0.5 + 1e-6);
    assert.ok(Math.abs(vec(i, normal).length() - 1) < 1e-5);
  }
  for (let i = 0; i < ind.length; i += 3) {
    const a = ind[i],
      b = ind[i + 1],
      c = ind[i + 2];
    const face = vec(b)
      .sub(vec(a))
      .cross(vec(c).sub(vec(a)));
    assert.ok(face.dot(vec(a, normal)) > 0, 'winding');
    for (const [x, y] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = [code(x), code(y)].sort().join('/');
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  assert.ok([...edges.values()].every((x) => x === 2));
  console.log('PASS closed medal mesh', pos.count, 'vertices', ind.length / 3, 'triangles');
  const e = [],
    g = table(
      CANNON,
      (...x) => e.push(x),
      () => 0.51,
    );
  assert.equal(g.left, 300);
  assert.equal(g.coins.length, 98);
  assert.equal(g.balls.length, 3);
  assert.equal(g.coins.filter((c) => c.kind).length, 4);
  assert.equal(g.refill(), false);
  g.angle(0, -80);
  g.angle(1, 63);
  assert.deepEqual(
    g.launchers.map((q) => q.angle),
    [-35, 35],
  );
  assert.equal(g.drop(0), true);
  assert.equal(g.drop(0), false);
  assert.equal(g.drop(1), true);
  assert.equal(g.left, 298);
  assert.equal(g.refill(), true);
  assert.equal(g.left, 300);
  function place(c, x, y, z) {
    c.b.position.set(x, y, z);
    c.b.velocity.setZero();
    c.b.angularVelocity.setZero();
    c.b.wakeUp();
    c.b.aabbNeedsUpdate = true;
    c.prevY = y;
    c.prevX = x;
    c.prevZ = z;
  }
  const gold = g.coins.find((q) => q.kind);
  place(gold, 0.41, -1, 3);
  place(g.coins[0], -0.5, -1, 3);
  place(g.coins[1], 3.1, -1, 3);
  place(g.balls[1], -1.5, -1, 3);
  // Clear both neighboring lanes so the center position is free after 2.5 s.
  // With other balls within 0.7 on both axes this must wait for a vacancy.
  place(g.balls[0], -3, -1, 3);
  place(g.balls[2], 3, -1, 3);
  for (let i = 0; i < 3; i++) place(g.coins[i + 3], checkerCenters[i], 0.79, checkerZ);
  g.tick();
  assert.equal(g.score, 6);
  assert.equal(g.left, 306);
  assert.equal(g.ballCount, 1);
  assert.equal(g.summary().lost, 1);
  assert.equal(g.summary().chain, 2);
  assert.equal(g.summary().special, 1);
  assert.equal(g.summary().normal, 1);
  g.launchers[1].held = true;
  for (let i = 0; i < 301; i++) {
    g.tick();
    const s = g.summary();
    if (i === 220) assert.equal(g.balls.length, 0);
    if (i === 230) assert.equal(g.balls.length, 3);
    assert.equal(s.score, s.special * 5 + s.normal);
    assert.equal(s.left, 302 - s.used + s.score);
    assert.equal(s.prizes, s.paid + s.waiting);
    assert.ok(g.coins.length <= MAX);
  }
  const pockets = e.filter((a) => a[0] === 'checker').map((a) => a[1]);
  assert.deepEqual([...new Set(pockets)].sort(), [0, 1, 2]);
  assert.ok(g.summary().used >= 5);
  assert.ok(e.filter((a) => a[0] === 'launch').length >= 4);

  g.dispose();
  const step = engine(CANNON),
    args = { reset: true, steps: 0, inputs: [], buffers: [] };
  const [initial] = step(args);
  assert.equal(initial.count, 101);
  const memory = initial.body.buffer;
  assert.equal(initial.body.length, (MAX + 3) * stride);
  const frames = step({
    ...args,
    reset: false,
    steps: 3,
    buffers: [memory],
    inputs: [{ command: 'tap', i: 0, at: dt }],
  });
  assert.equal(frames[0].body.buffer, memory);
  assert.deepEqual(
    frames.map((f) => f.info.used),
    [0, 1, 1],
  );
  assert.equal(step(args)[0].info.used, 0);
  console.log('PASS Cannon contacts, rail timing, hand, payouts, front and side, respawn, snapshots and reset');
}
