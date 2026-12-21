// Run from the repository with node billiards/test-table.mjs.
import assert from 'node:assert/strict';
import { BilliardsPhysics, createRack, createShotLog, POCKETS, TABLE, R, POCKET_SPEC } from './physics.js';
import { MatchRules } from './rules.js';
import { cpuPlan, targetCueAngle } from './planner.js';
import { STEP, ShotFilm } from './motion.js';
import { aimLine } from './plan.js';
import { Lens } from './lens.js';

let seed = 1711;
const rand = Math.random;
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
for (const mode of ['8', '9']) {
  for (let i = 0; i < 100; i++) {
    const balls = createRack(mode);
    assert.equal(new Set(balls.map((b) => b.id)).size, mode === '9' ? 10 : 16);
    assert.equal(balls[0].id, 0);
    assert.equal(balls[5].id, +mode);
    if (mode === '9') assert.equal(balls[1].id, 1);
    else assert.notEqual(balls[11].id < 8, balls[15].id < 8);
    for (const a of balls) for (const b of balls) if (a !== b) assert(Math.hypot(a.x - b.x, a.z - b.z) > 2 * R);
  }
}
const table = new BilliardsPhysics('9');
assert(!table.placeCue(0, -TABLE.halfL / 2));
assert(!table.placeCue(TABLE.halfW, 0));
assert(table.placeClosest(0.3, 1, true));
assert(table.cue.z >= TABLE.headString);
table.placeCue(0, 1.62);
const guide = aimLine(table, 0, true);
assert.equal(guide.target, 1);
assert.equal(aimLine(table, 0, false).tangent, null);
assert(Math.abs(guide.length - (1.62 + 1.27 - 2 * R)) < 1e-8);
for (const p of POCKETS) {
  const b = table.find(5);
  const sx = Math.sign(p.x),
    sz = Math.sign(p.z);
  b.x = p.x - sx * R;
  b.z = p.z - sz * POCKET_SPEC.cornerReach;
  b.pocketed = false;
  assert(!table.capturePocket(b));
  b.x = p.x;
  b.z = p.z;
  assert(table.capturePocket(b));
  assert(!table.capturePocket(b));
  table.spotBall(5);
  assert(!b.pocketed);
}
// Block the foot spot and its entire approach to the cushion.
const blocked = new BilliardsPhysics('9');
blocked.balls
  .filter((b) => b.id && b.id !== 9)
  .slice(0, 7)
  .forEach((b, i) => Object.assign(b, { x: 0, z: -TABLE.halfL / 2 - 0.19 * i }));
blocked.find(9).pocketed = true;
blocked.spotBall(9);
const spotted = blocked.find(9);
assert(!spotted.pocketed && spotted.x === 0 && spotted.z > -TABLE.halfL / 2 && spotted.z <= TABLE.halfL - R);
assert(blocked.balls.every((b) => b === spotted || Math.hypot(b.x - spotted.x, b.z - spotted.z) > 2 * R));
const match = (mode, groups = [null, null]) => Object.assign(new MatchRules(mode), { breaking: false, groups });
const shot = (firstHit, ids = [], pocket = 1, rail = true) =>
  Object.assign(createShotLog(), {
    firstHit,
    pocketed: ids.map((id) => ({ id, pocket })),
    railAfterContact: rail,
  });
const called = { ball: 8, pocket: 1 };
const own = ['solid', 'stripe'];
assert.equal(match('8', own).finishShot(shot(8, [8]), [8, 9], called).winner, 0);
assert.equal(match('8', own).finishShot(shot(8, [8]), [3, 8, 9], called).winner, 1);
assert.equal(match('8', own).finishShot(shot(8, [8], 0), [8, 9], called).winner, 1);
assert.equal(match('8', own).finishShot(shot(8, [0, 8]), [8, 9], called).winner, 1);
assert.deepEqual(new MatchRules('8').finishShot(shot(8, [8]), [1, 8, 9]).spot, [8]);
const eight = match('8');
assert(eight.finishShot(shot(3, [3]), [3, 4, 8, 9], { ball: 3, pocket: 1 }).keepsTurn);
assert.deepEqual(eight.groups, own);
assert(!eight.finishShot(shot(4, [4]), [4, 8, 9], { ball: 4, pocket: 0 }).keepsTurn);
assert.equal(match('9').finishShot(shot(1, [9]), [1, 9]).winner, 0);
assert.deepEqual(match('9').finishShot(shot(2, [9]), [1, 2, 9]).spot, [9]);
assert.equal(match('9').finishShot(shot(1, [], 1, false), [1, 9]).ballInHand, 'table');
const breakLog = shot(1);
breakLog.railBalls = new Set([1, 2, 3]);
assert.equal(new MatchRules('9').finishShot(breakLog, [1, 2, 3, 9]).ballInHand, 'kitchen');
breakLog.railBalls.add(9);
assert(!new MatchRules('9').finishShot(breakLog, [1, 2, 3, 9]).foul);
const nine = new MatchRules('9');
for (let i = 0; i < 5; i++) nine.finishShot(shot(9), [1, 9]);
assert.equal(nine.winner, 1);

// Compare the browser's variable paint cadence against precisely the
// update calls in the Durable Object. Include slip, banks, spins and pots.
const film = new ShotFilm();
let trajectories = 0,
  pockets = 0;
for (const mode of ['9', '8']) {
  for (let test = 0; test < 10; test++) {
    const original = new BilliardsPhysics(mode),
      r = new MatchRules(mode);
    const plan = cpuPlan(original, r, ['easy', 'normal', 'hard'][test % 3]);
    const start = structuredClone(original.balls);
    const inputs =
      test < 3
        ? [plan.angle, plan.power, plan.spinX, plan.spinY]
        : [
            targetCueAngle(original, r) + (test - 6) * 0.004,
            0.49 + 0.055 * test,
            (test - 6) * 0.202,
            ((test % 4) - 2) * 0.35,
          ];
    original.shoot(...inputs);
    while (original.inShot) original.update(1 / 180);
    for (const dt of [1 / 30, 1 / 60, 1 / 90, 1 / 144, 0.139]) {
      const local = new BilliardsPhysics(mode, {
        onCollide: ({ a, b }) => film.collision(a, b, local),
        onPocket: ({ id, pocket }) => film.pocket(id, pocket, local),
      });
      local.balls = structuredClone(start);
      film.align(start, true);
      local.shoot(...inputs);
      film.begin(local.balls);
      for (let i = 0; i < 5000 && local.inShot; i++) film.advance(local, i % 11 === 0 ? dt * 0.2 : dt);
      assert(!local.inShot);
      assert.deepEqual(local.balls, original.balls);
      assert.deepEqual(local.log, original.log);
      assert.equal(film.length, 1 + Math.ceil(film.ticks / 3));
      assert.equal(film.frames.byteLength, 676864);
      for (const pot of film.pots) {
        const position = film.sample(pot.time + 0.112)[pot.id];
        assert(position.visible && position.y < R);
        assert(Math.abs(position.rotation.length() - 1) < 1e-6);
        pockets++;
      }
      if (film.highlight()) for (let i = 0; i < 20; i++) film.sample((film.time * i) / 20);
      assert.deepEqual(local.balls, original.balls);
      trajectories++;
    }
  }
}
// 240 Hz has more paints than physics ticks. No repeated poses after
// the one-tick interpolation delay even with a 180 Hz authority.
const smooth = new BilliardsPhysics('9');
smooth.shoot(0, 0.8);
film.begin(smooth.balls);
let last = smooth.cue.z;
for (let i = 0; i < 30; i++) {
  film.advance(smooth, 1 / 240);
  const b = film.interpolate()[0];
  if (i > 1) assert(b.z < last);
  assert(b.z >= smooth.cue.z - 1e-6);
  assert(Math.abs(b.rotation.length() - 1) < 1e-6);
  last = b.z;
}
for (const [w, h] of [
  [320, 147],
  [320, 234],
  [390, 406],
  [390, 478],
  [360, 451],
  [768, 504],
  [270, 279],
  [929, 718],
  [498, 349],
  [914, 706],
  [770, 1030],
  [456, 328],
  [582, 316],
  [640, 280],
]) {
  const lens = new Lens();
  lens.resize(w, h);
  for (const mode of ['8', '9']) {
    film.align(createRack(mode), true);
    const data = { phase: 'title', mode, view: 'overhead', pose: film.live };
    lens.look(data, 0, true);
    for (const b of film.live) {
      if (!b.id || !b.visible) continue;
      const p = lens.screen(b.x, R, b.z);
      assert(
        p.x > p.radius && p.x < w - p.radius && p.y > p.radius && p.y < h - p.radius,
        mode + '-ball title rack ' + w,
      );
    }
    lens.look({ ...data, phase: 'game' }, 0, true);
    for (const b of POCKETS) {
      const p = lens.screen(b.x, 0, b.z);
      assert(p.x > 0 && p.x < w && p.y > 0 && p.y < h);
      const [x, z] = lens.hit(p.x, p.y);
      assert(Math.hypot(x - b.x, z - b.z) < 1e-8);
    }
  }
}
Math.random = rand;
assert(pockets > 0);
console.log(
  'Pool — 200 racks, six throats, call, scratch, break, foul, respot, ' +
    trajectories +
    ' identical shots, ' +
    pockets +
    ' drops including replay OK',
);
