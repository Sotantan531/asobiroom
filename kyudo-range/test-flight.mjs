// Run directly with Node. No renderer, device timer or network needed.
import assert from 'node:assert/strict';
import {
  DEFAULTS,
  BOWS,
  ARROWS,
  TARGETS,
  TARGET,
  chargeStep,
  solveShot,
  flightAt,
  shotVerdict,
  swayAt,
  targetContains,
} from './flight.js';
import { STEP, timeline } from './pacing.js';

function close(a, b, tol = 1e-9) {
  assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
}
const mental = { sway: 1, fill: 1 };
const centre = solveShot(DEFAULTS, { x: 0, y: 0 }, 0);
close(centre.time, 0.55309702871056);
close(centre.error, 0);
close(centre.speed, 50);
close(centre.impact.z, -28);
close(centre.impact.vy, -4.920644706092638);
const mixed = solveShot(
  { ...DEFAULTS, bow: 'carbon', weight: 20, arrow: 'bamboo', tsunomi: 'strong', torque: 0.22 },
  { x: 0, y: 0 },
  2.4,
);
close(mixed.time, 0.43110459130049317);
close(mixed.impact.x, 8.8190095352);
close(mixed.impact.y, 0.8492316321299093);
for (const weight of [10, 13, 16, 20])
  for (const arrow in ARROWS)
    for (const bow in BOWS) {
      const c = { ...DEFAULTS, weight, arrow, bow };
      const launch = solveShot(c, { x: 0.015, y: -0.017 }, -1.5);
      close(launch.speed, Math.hypot(launch.vx, launch.vy, launch.vz));
      for (const scale of [0.05, 0.4, 0.8, 1]) {
        const t = launch.time * scale,
          dt = 0.00001;
        const past = flightAt(launch, t - dt),
          p = flightAt(launch, t),
          next = flightAt(launch, t + dt);
        for (const k of ['x', 'y', 'z']) close((next[k] - past[k]) / (2 * dt), p['v' + k], 1e-6);
      }
      close(launch.impact.z, -28);
      assert.ok(launch.time > 0 && launch.vz < 0 && launch.ax < 0);
    }

const isInside = (type, x, y) => targetContains(type, TARGET.x + x, TARGET.y + y);
for (const [type, r] of Object.entries({ line: 0.18, standard: 0.18, small: 0.12, gold: 0.045 })) {
  for (let j = 0; j < 8; j++) {
    const u = (j * Math.PI) / 4;
    for (const side of [-1, 1]) {
      const d = r + side * 0.00001;
      assert.equal(isInside(type, d * Math.cos(u), d * Math.sin(u)), side < 0);
    }
  }
}
for (const [r, a, hit] of [
  [0.0349, 90, false],
  [0.0351, 90, true],
  [0.3199, 90, true],
  [0.3201, 90, false],
  [0.16, 19.99, false],
  [0.16, 20.01, true],
  [0.16, 159.99, true],
  [0.16, 160.01, false],
  [0.13, -90, false],
]) {
  const rad = (a * Math.PI) / 180;
  assert.equal(isInside('fan', r * Math.cos(rad), r * Math.sin(rad) - 0.15), hit);
}
function verdict(kai = 4, charge = 100, early = false, ground = false, target = 'standard') {
  return shotVerdict(centre, kai, charge, 1, DEFAULTS, early, ground, target, mental);
}
for (const [type, bonus] of Object.entries({ line: 0, standard: 0, small: 30, gold: 300, fan: 100 })) {
  assert.equal(TARGETS[type].bonus, bonus);
  const shot = verdict(3, 100, false, false, type);
  assert.equal(shot.points, 230 + bonus);
  assert.equal(shot.hit, true);
  assert.equal(verdict(3, 100, false, true, type).hit, false);
}
assert.equal(verdict(3, 99.5).perfect, true);
assert.equal(verdict(9).perfect, true);
assert.equal(verdict(9.001).perfect, false);
assert.equal(verdict(2.999).perfect, false);
assert.equal(verdict(3, 99.49).perfect, false);
assert.equal(verdict(2, 50, true).label, '早放ち');
assert.equal(verdict(12).label, 'もたれ');
assert.ok(chargeStep(70, STEP, 0.65, 4, mental) < 70);
assert.ok(chargeStep(70, STEP, 0.64, 4, mental) > 70);
assert.ok(chargeStep(70, STEP, 0, 12, mental) < 70);

// Deliberately submit input timestamps between paints, including an older
// rAF stamp immediately after a pointer event. The charge and release must
// be independent of the rendering cadence and the time spent suspended.
function replay(intervals, rest = false) {
  let step = 0,
    charge = 0,
    handSpeed = 0;
  const clock = timeline((dt) => {
    assert.equal(dt, STEP);
    const kai = ++step * STEP;
    handSpeed *= Math.exp(-dt * 9);
    charge = chargeStep(charge, dt, handSpeed, kai, mental);
  });
  let offset = 0,
    n = 0,
    t = 0;
  clock.restart(0);
  function event(stamp, speed) {
    while (t + intervals[n % intervals.length] < stamp) {
      t += intervals[n++ % intervals.length];
      clock.advance(t + offset);
    }
    clock.advance(stamp + offset);
    clock.advance(stamp + offset - 1);
    handSpeed = speed;
  }
  event(701.4, 4);
  if (rest) {
    offset += 100000;
    clock.restart(701.4 + offset);
  }
  event(1722.5, 2);
  event(3214.1, 0);
  const kai = step * STEP,
    focus = 0.78;
  const sway = swayAt(DEFAULTS, 5.65 + kai, kai, focus, mental);
  const s = solveShot(DEFAULTS, { x: 0, y: 0 }, 0.7, 1, charge, sway);
  return { step, s, score: shotVerdict(s, kai, charge, focus, DEFAULTS, false, false, 'standard', mental) };
}
const base = replay([1000 / 60]);
assert.equal(base.step, 385);
for (const rate of [24, 30, 48, 60, 72, 90, 120, 144, 165, 240]) {
  assert.deepEqual(replay([1000 / rate]), base);
  assert.deepEqual(replay([1000 / rate], true), base);
}
assert.deepEqual(replay([180, 50, 8, 17, 36, 390, 48], true), base);
let count = 0;
const spectator = timeline(() => {
  count++;
});
spectator.restart(0);
spectator.advance(100, 4);
assert.equal(count, 48);
spectator.advance(105, 4, true);
assert.equal(count, 648);
let seen = 0;
const modal = timeline(() => ++seen < 3);
modal.restart(100);
modal.advance(300);
assert.equal(seen, 3);
modal.restart(900000);
modal.advance(900004);
assert.equal(seen, 3);
console.log(
  'Kyudo: equipment, flight, five target outlines, scoring, release timing, pause and spectator passed.',
);
