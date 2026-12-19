// Node 22.12+. Bowling vendors the same Cannon-es 0.20.0 as the game.
import assert from 'node:assert/strict';
import * as Cannon from '../bowling/cannon-es.js';
import { createSimulation, DELAY, LIMIT } from './simulation.js';
import { layout } from './layout.js';
import { STEP, screenHeading } from './flight.js';
import { hookTests } from './hook.js';
import { HOOK, hookPoints } from './rig.js';

const heading = (angle) => [Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)];
const shots = [
  null,
  [[139]],
  [[181]],
  [[168]],
  [[178.5]],
  [[184.5]],
  [[172.5]],
  [[218]],
  [[173.5, 11]],
  [[130, -31.5], [160.5], [202.5, 18.5]],
  [[205]],
];
const counts = [0, 10, 10, 39, 5, 12, 10, 10, 8, 8, 44];
for (let n = 1; n <= 10; n++) {
  const events = [];
  const s = createSimulation(Cannon, (type) => events.push(type));
  const { boxes } = layout(n);
  assert.equal(boxes.length, counts[n]);
  assert.equal(boxes.filter((b) => b.floor).length, 1);
  s.load(n, boxes);
  const statics = s.world.bodies.length;
  let step = 0;
  for (const [i, [power, angle = 0]] of shots[n].entries()) {
    assert.equal(s.target, i);
    const b = s.launch(power, heading(angle), step * STEP * 1000);
    assert.equal(b.body.mass, 0.085);
    assert.equal(b.body.shapes.length, 48);
    assert.equal(b.hookShapes.size, 40);
    for (let k = 0; k < 6000 && !s.winner && s.target === i && s.active.length; k++, step++) s.step();
    assert.ok(s.winner || s.target === i + 1, 'no legal catch for ' + n + ' / ' + (i + 1));
    assert.ok(b.caught && !b.hitFloor && !b.detached);
    assert.ok(b.swing.halves >= s.SWING_HALVES || b.swing.rest >= s.REST_VERIFY);
    assert.ok(b.clip.contactTime > 0 && b.clip.duration <= 1.5);
    const { quaternion: q } = b.clip.sample(b.clip.contactTime + 0.004);
    assert.ok(Math.abs(Math.hypot(q.x, q.y, q.z, q.w) - 1) < 1e-6);
    console.log('Caught', n, i + 1, step, 'steps', b.swing.halves, 'half swings');
  }
  assert.equal(s.placed.length, shots[n].length - 1);
  assert.equal(events.filter((e) => e === 'rack').length, s.placed.length);
  assert.equal(events.filter((e) => e === 'clear').length, 1);
  assert.ok(!s.canThrow(1e6));
  s.reset();
  assert.equal(s.world.bodies.length, statics);
  assert.equal(s.active.length + s.placed.length + s.throws + s.target, 0);
  assert.equal(s.winner, null);
  assert.ok(s.canThrow(0));
}
const s = createSimulation(Cannon);
s.load(1, layout(1).boxes);
for (const [p, h] of [
  [10, [0, 1]],
  [NaN, [0, 1]],
  [172, [NaN, 0]],
  [120, [0, 0]],
  [181, [1]],
  [230, null],
])
  assert.equal(s.launch(p, h, 0), null);
assert.equal(s.throws, 0);
assert.equal(s.launch(240, [0, 1], 0).power, 230);
assert.equal(s.launch(100, [0, 1], DELAY - 1), null);
for (let i = 1; i < LIMIT; i++) assert.ok(s.launch(18, [0, -1], DELAY * i));
assert.equal(s.launch(140, [0, 1], DELAY * LIMIT), null);
for (let i = 0; i < 3400 && s.active.length; i++) s.step();
assert.equal(s.active.length, 0);
assert.equal(s.winner, null);
for (let i = 0; i < 20; i++) {
  s.reset();
  s.launch(100, [1, 0], 0);
  assert.equal(s.slots, LIMIT);
}

// Supported rest is a separate path. A motionless body in free space or
// one touching the floor must never earn this award.
const { swingPhase, REST_VERIFY } = hookTests(Cannon, s.ROD, HOOK, hookPoints);
const stable = { body: new Cannon.Body({ mass: 0.085 }), age: 0, hitFloor: false };
stable.body.position.set(s.ROD.x, s.ROD.y - 0.23, s.ROD.z);
const evidence = { seated: true, holding: true };
function checkRest(evidence) {
  stable.age += STEP;
  return swingPhase(stable, {}, STEP, evidence);
}
for (let i = 0; i < 300; i++) assert.ok(!checkRest({ seated: false, holding: false }));
for (let i = 0; i < Math.floor(REST_VERIFY / STEP); i++) assert.ok(!checkRest(evidence));
assert.ok(checkRest(evidence));
stable.hitFloor = true;
assert.ok(!checkRest(evidence));
const ray = {
  orbit: { yaw: 0 },
  START: s.START,
  project: ([x, y, z]) => [300 - 100 * x, 400 - 100 * z],
  flightAimRange: s.flight.flightAimRange,
};
for (const firstPerson of [true, false]) {
  const [x, z] = screenHeading(100, 100, { ...ray, firstPerson });
  assert.ok(Math.abs(x + Math.SQRT1_2) < 1e-4 && Math.abs(z - Math.SQRT1_2) < 1e-4);
}
console.log('PASS. Rooms, targets, flight, rest, replay, retry, invalid releases and pool limits.');
