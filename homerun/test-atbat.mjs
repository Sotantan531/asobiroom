// Run from the repository root with node homerun/test-atbat.mjs.
// No browser, network requests, production profiles or score writes.
import assert from 'node:assert/strict';
import {
  DELAY,
  STEP,
  types,
  releaseTime,
  drawPitch,
  pitchPosition,
  settingsFor,
  contact,
  playbackRate,
} from './atbat.js?v=stadium1228a';
import { dimensions } from './park.js?v=stadium1228a';
import { createBallDeck, scoreShot } from '../homerun-records.js';
import { validateSports } from '../ops/sports-ranks.mjs';
import {
  planDefense,
  integrateBall,
  fenceCrossing,
  setFieldConfig,
  fenceDistance,
  fenceHeight,
  makeStadiumCollision,
  reboundAtFence,
  reboundAtStadium,
} from '../homerun-fielding.js?v=stadium1228a';
const near = (a, b, tol = 1e-10) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);

assert.equal(DELAY, 0.07);
assert.equal(STEP, 1 / 120);
let n = 0;
for (const [index, t] of types.entries()) {
  const pitch = drawPitch(2.2, 0, 'normal', () => (index + 0.5) / 4);
  assert.equal(pitch.name, t.name);
  assert.ok(pitch.speed >= t.lo && pitch.speed <= t.hi);
  assert.deepEqual(pitchPosition(pitch, 0), { x: 0, y: 1.75, z: -(18.44 - 0.65) });
  near(pitchPosition(pitch, 1).x, pitch.x);
  near(pitchPosition(pitch, 1).y, pitch.y);
  for (const hand of [1, -1])
    for (const hz of [24, 30, 60, 90, 120, 144])
      for (const offset of [-0.093, 0, 0.023, 0.102]) {
        const timestamp = (pitch.start + pitch.duration - DELAY + offset) * 1000;
        const frameTime = (Math.floor((timestamp / 1000) * hz) / hz) * 1000;
        const at = releaseTime(frameTime / 1000, timestamp, frameTime);
        const hit = contact(pitch, at, { x: pitch.x, y: pitch.y - 0.051 }, settingsFor('S', 'S', false), hand);
        near(hit.timing, offset);
        n++;
        if (offset === 0) {
          assert.ok(hit.sweetHit && !hit.miss);
          assert.equal(hit.rating, 'JUST!');
        }
      }
}
assert.equal(n, 192);
const normal = dimensions('classic', false);
for (const id of ['classic', 'dome', 'bay']) assert.deepEqual(dimensions(id, false), normal);
assert.deepEqual(dimensions('bay', true), { left: 94, right: 98, center: 116, height: 2.8 });
assert.deepEqual(dimensions('dome', true), { left: 97, right: 97, center: 122, height: 4.6 });
for (const id of ['classic', 'dome', 'bay']) {
  const dim = dimensions(id, true);
  setFieldConfig(dim);
  for (const [i, a] of [-Math.PI / 4, 0, Math.PI / 4].entries())
    near(fenceDistance(a), [dim.left, dim.center, dim.right][i]);
  near(fenceHeight(), dim.height);
  for (const delta of [-0.001, 0.001]) {
    const pre = { x: 0, y: dim.height + 0.037 + delta, z: -dim.center + 0.03 };
    const pos = { ...pre, z: pre.z - 0.12 };
    const hit = fenceCrossing(pre, pos);
    assert.equal(hit.over, delta > 0);
    assert.ok(hit.fair);
    if (!hit.over) {
      const v = { x: 0, y: 6, z: -21 };
      reboundAtFence(pos, v, hit);
      assert.ok(v.z > 0 && pos.z > -dim.center);
    }
  }
  const proxy = makeStadiumCollision({ rows: id === 'dome' ? 20 : id === 'bay' ? 10 : 15, sections: 40 });
  const wall = -dim.center - 8;
  proxy.addBox(0, 15, wall, 24, 10, 1.1);
  const p = { x: 0, y: 15, z: wall - 1 },
    v = { x: 0, y: 0, z: -42 },
    hit = proxy.sweep({ ...p, z: wall + 1 }, p);
  assert.ok(hit && hit.fraction > 0 && hit.fraction < 1);
  assert.ok(reboundAtStadium(p, v, hit));
  assert.ok(v.z > 0 && p.z > wall + 0.55);
  const seat = ((0.5 - 2 / 6) * Math.PI) / 80;
  const at = (r, y) => ({
    x: Math.sin(seat) * (fenceDistance(seat) + r),
    y,
    z: -Math.cos(seat) * (fenceDistance(seat) + r),
  });
  assert.equal(proxy.sweep(at(5.76, 2.8), at(5.76, 2.23)).material, 'seat');
  assert.equal(proxy.sweep(at(6.31, 2.3), at(6.31, 1.65)).material, 'concrete');
}
setFieldConfig(normal);
const pitch = { ...types[0], kind: 0, flutter: 0, speed: 150, duration: (18.44 - .65) * 1.041 / (150 / 3.6), x: 0, y: 1.114, start: 3.1 };
const at = pitch.start + pitch.duration;
const cfg = settingsFor('S', 'S', false);
const model = contact(pitch, at, { x: 0, y: 1 }, cfg, 1);
assert.equal(contact(pitch, at + 0.161, { x: 0, y: 1 }, cfg, 1).miss, true);
assert.equal(contact(pitch, at, { x: 0.401, y: pitch.y }, cfg, 1).miss, true);
assert.equal(contact(pitch, at, { x: 0.381, y: pitch.y }, cfg, 1).miss, false);
const start = { x: 0, y: pitch.y, z: 0 };
const defense = planDefense({ pos: start, vel: model.velocity, spin: model.spin, angle: model.angle });
assert.equal(defense.homeRun, true);
near(Math.hypot(defense.landing.x, defense.landing.z), 129.68360909596643, 1e-7);
// Different display clocks, identical fixed simulation states at first landing.
for (const gentle of [false, true])
  for (const fps of [15, 30, 60, 90, 120]) {
    const pos = { ...start },
      velocity = { ...model.velocity },
      f = { defense, age: 0, clean: true };
    let accumulator = 0;
    for (let i = 0; i < fps * 16 && pos.y > 0.075; i++) {
      accumulator += 1 / fps;
      while (pos.y > 0.075 && accumulator >= STEP / playbackRate(f, gentle)) {
        accumulator -= STEP / playbackRate(f, gentle);
        integrateBall(pos, velocity, model.spin, false, STEP);
        f.age += STEP;
      }
    }
    near(f.age, defense.landing.t);
    near(pos.x, defense.landing.x);
    near(pos.z, defense.landing.z);
  }
const deck = createBallDeck(() => 0.373);
let combo = 0,
  score = 0,
  hrs = 0;
const shots = deck.map((rarity, i) => {
  const bases = [1, 0, 2, 3, 4, 4, 0, 0, 1, 4][i];
  const distance = [14, 0, 57, 97, 129.99, 130, 0, 0, 51, 155][i];
  const r = scoreShot({ distance, bases, combo, rarity });
  combo = r.combo;
  score += r.points;
  if (bases === 4) hrs++;
  if (i === 4 || i === 5) assert.equal(r.largeHR, i === 5);
  return { bases, distance, rarity };
});
for (const mode of ['normal', 'hard']) {
  const rank = mode === 'hard' ? 'E' : 'S';
  const record = {
    mode,
    board: 'impact-' + mode + '-v1',
    meet: rank,
    power: rank,
    shots,
    score,
    hrs,
    maxDistance: 155,
  };
  assert.deepEqual(validateSports(record), { score, hrs, maxDistance: 155 });
  assert.throws(() => validateSports({ ...record, score: score + 1 }));
  assert.throws(() => validateSports({ ...record, shots: shots.slice(1) }));
}
console.log('PASS · 192 release timings, three parks, swept seating, 10 playbacks and both boards');
