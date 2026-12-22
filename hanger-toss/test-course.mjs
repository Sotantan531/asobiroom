// Node 22.12+. Bowling vendors the same Cannon-es 0.20.0 as the game.
import assert from 'node:assert/strict';
import * as Cannon from '../bowling/cannon-es.js';
import { createSimulation, DELAY, LIMIT } from './simulation.js';
import { layout } from './layout.js';
import { lens } from './lens.js';
import * as T from '../billiards/vendor/three.module.min.js';
import { STEP, screenHeading } from './flight.js';
import { hookTests } from './hook.js';
import { HOOK, hookPoints, hangerSegments } from './rig.js';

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
// Project each legal throw into screen space, then recover its direction
// through the real input mapping. Include the near-tangent balcony shot,
// the moving rack and all three destinations of the relay.
const screens = [
  [390, 844],
  [390, 680],
  [392, 800],
  [440, 800],
  [480, 800],
  [320, 568],
  [844, 390],
  [1366, 768],
  [568, 320],
  [1280, 920],
  [600, 768],
  [980, 1000],
];
function checkAim(sim, power, expected) {
  const camera = lens(T, sim),
    { START, flight } = sim;
  const { range, y } = flight.flightAimRange(power);
  for (const [width, height] of screens) {
    camera.resize(width, height);
    camera.restart(false);
    camera.play();
    const origin = camera.project([START.x, START.y, START.z]);
    const aim = camera.project([START.x + range * expected[0], y, START.z + range * expected[1]]);
    const x = aim[0] - origin[0],
      up = origin[1] - aim[1];
    const k = power / Math.hypot(x, up);
    const actual = screenHeading(x * k, up * k, { ...camera, START, flightAimRange: flight.flightAimRange });
    assert.ok(
      Math.hypot(actual[0] - expected[0], actual[1] - expected[1]) < 1e-5,
      'direction at level ' + sim.level + ' / ' + width + '×' + height,
    );
    const points = [origin, ...sim.racks.filter((r) => r.on).map((r) => camera.project([r.x, r.y + 1.52, r.z]))];
    for (const [px, py] of points) assert.ok(px > 20 && px < width - 20 && py > 40 && py < height - 40);
    const yaw = camera.orbit.yaw;
    camera.resize(height, width);
    camera.play();
    camera.resize(width, height);
    camera.play();
    assert.equal(camera.orbit.yaw, yaw);
    camera.rotate(21, -8);
    const manual = { ...camera.orbit };
    camera.resize(height, width);
    camera.play();
    assert.deepEqual(camera.orbit, manual);

    // Tight play area with the numeric controls and challenge banner open.
    // Preserve both ends of the hanger and each available target at eye level.
    const compact = width >= 520 && height <= 610;
    const margins = compact
      ? { top: 100, bottom: 117 }
      : { top: height < 610 ? 131 : 190, bottom: height < 610 ? 211 : 227 };
    camera.resize(width, height);
    camera.restart(true);
    camera.play(margins);
    const watch = [
      [START.x, START.y + HOOK.y, START.z],
      ...[-0.19, 0.19].map((offset) => [START.x, START.y - 0.09, START.z + offset]),
      ...sim.racks.filter((r) => r.on).map((r) => [r.x, r.y + 1.52, r.z]),
    ];
    for (const point of watch) {
      const [px, py] = camera.project(point);
      assert.ok(
        px > 0 && px < width && py >= margins.top && py <= height - margins.bottom,
        'first-person HUD at level ' + sim.level + ' / ' + width + '×' + height,
      );
    }
    const zoom = camera.camera.zoom;
    camera.rotate(-10, 3);
    camera.play(margins);
    assert.equal(camera.camera.zoom, zoom);
  }
}
// Exercise the actual easing, contact hold and moving rack rather than
// substituting a stationary hanger or a hand-drawn flight path.
function checkReplay(sim, clip, rod) {
  const { position, quaternion, rodX } = clip.sample(clip.contactTime);
  const center = new T.Vector3(0, HOOK.y, 0).applyQuaternion(new T.Quaternion().copy(quaternion)).add(position);
  const offset = Math.max(-rod.half, Math.min(rod.half, center.x - rodX));
  const camera = lens(T, sim);
  const local = [...hangerSegments.map(([a]) => a), hookPoints.at(-1)];
  const q = new T.Quaternion();
  const p = new T.Vector3();
  assert.deepEqual(clip.playback(780, offset, rod).pose, clip.playback(894, offset, rod).pose);
  assert.equal(clip.playback(1990, offset, rod), null);
  for (let ms = 0; ms < 1990; ms += 25) {
    const { pose, point, phase } = clip.playback(ms, offset, rod);
    q.copy(pose.quaternion);
    const points = local.map((a) => p.fromArray(a).applyQuaternion(q).add(pose.position).toArray());
    points.push([point.x, point.y, point.z]);
    for (const [width, height] of screens) {
      camera.resize(width, height);
      camera.highlight(pose, point, phase);
      for (const v of points) {
        const [x, y, z] = camera.project(v);
        const clear =
          x > 0 &&
          x < width &&
          y > 60 &&
          y < height &&
          z >= -1 &&
          z <= 1 &&
          (x >= 125 || y >= Math.min(119, 0.36 * height)) &&
          (x <= width - 125 || y <= height - 55);
        if (!clear)
          assert.fail('clipped replay at level ' + sim.level + ' / ' + width + '×' + height + ' / ' + ms + ' ms');
      }
    }
  }
}
const counts = [0, 10, 10, 39, 5, 12, 10, 10, 8, 8, 44];
for (let n = 1; n <= 10; n++) {
  const events = [];
  const s = createSimulation(Cannon, (type, b) => {
    events.push(type);
    // The relay switches the active rod immediately after the rack event.
    // Inspect the winning hook against the rod it actually landed on.
    if (type === 'rack' || type === 'clear') {
      if (b.swing.rest < s.REST_VERIFY) assert.ok(b.age - b.lastSupport < 0.2, 'recent support from the active rack');
      assert.ok(
        b.swing.halves >= s.SWING_HALVES ||
          b.swing.rest >= s.REST_VERIFY ||
          (b.swing.anchor && b.swing.secure >= s.RETURN_VERIFY && s.hookState(b.body).deep),
        'a supported return, half-swing or supported rest must confirm the catch',
      );
    }
  });
  const { boxes } = layout(n);
  assert.equal(boxes.length, counts[n]);
  assert.equal(boxes.filter((b) => b.floor).length, 1);
  s.load(n, boxes);
  const statics = s.world.bodies.length;
  let step = 0;
  for (const [i, [power, angle = 0]] of shots[n].entries()) {
    assert.equal(s.target, i);
    const rod = { ...s.ROD };
    checkAim(s, power, heading(angle));
    const b = s.launch(power, heading(angle), step * STEP * 1000);
    assert.equal(b.body.mass, 0.085);
    assert.equal(b.body.shapes.length, 48);
    assert.equal(b.hookShapes.size, 40);
    for (let k = 0; k < 6000 && !s.winner && s.target === i && s.active.length; k++, step++) s.step();
    assert.ok(s.winner || s.target === i + 1, 'no legal catch for ' + n + ' / ' + (i + 1));
    assert.ok(b.caught && !b.hitFloor && !b.detached);
    assert.ok(b.clip.contactTime > 0 && b.clip.duration <= 1.5);
    checkReplay(s, b.clip, rod);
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

// Keep the guide's first shot quick, reject rolls that briefly hook the bar
// and let the moving rack finish its rotation before confirming support.
function verdict(level, power, aim, waitSteps = 0) {
  const events = [];
  const sim = createSimulation(Cannon, (type, b) => events.push({ type, at: b.age }));
  sim.load(level, layout(level).boxes);
  for (let i = 0; i < waitSteps; i++) sim.step();
  const b = sim.launch(power, aim, waitSteps * 1000 * STEP);
  for (let i = 0; i < 6 / STEP && !sim.winner && !b.detached && sim.active.length; i++) sim.step();
  const hook = events.find((e) => e.type === 'hook');
  assert.ok(hook, 'the test throw must enter the hook opening');
  const cleared = events.filter((e) => e.type === 'clear');
  assert.equal(cleared.length, sim.winner ? 1 : 0);
  if (!sim.winner) assert.ok(b.detached && !sim.tracked);
  return { won: !!sim.winner, elapsed: b.age - hook.at };
}
const first = verdict(1, 139, [0, 1]);
assert.ok(first.won && first.elapsed >= 0.4 && first.elapsed < 0.55);
for (const power of [135.5, 137]) {
  const slip = verdict(1, power, [0, 1]);
  assert.ok(!slip.won && slip.elapsed > 0.5);
}
// Recorded near-centre swipe, 898 simulation ticks into the rack's cycle.
const moving = verdict(8, 172, [-2.858213545229785e-7, 0.9999999999999591], 898);
assert.ok(moving.won && moving.elapsed > 1.4 && moving.elapsed < 2.1);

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
console.log(
  'PASS. Rooms, 144 camera / throw pairs, 11520 replay frames, targets, flight, rest, retry, invalid releases and pool limits.',
);
