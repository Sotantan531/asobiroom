// Run directly with Node. No renderer, device timer or network needed.
import assert from 'node:assert/strict';
import {
  DEFAULTS,
  BOWS,
  MODELS,
  kgFor,
  bowFor,
  equipmentStats,
  solveForOffset,
  targetPoint,
  targetOffset,
  containsOffset,
  ORIGIN,
  ARROWS,
  TARGETS,
  TARGET,
  chargeStep,
  solveShot,
  solveRelease,
  flightAt,
  shotVerdict,
  swayAt,
  targetContains,
} from './flight.js?v=kyudo20261227';
import { GRAVITY, POWER_STROKE, drawLoad } from './bows.js?v=kyudo20261227';
import { TILT, KASUMI } from './targets.js?v=kyudo20261227';
import { STEP, timeline } from './pacing.js?v=kyudo20261227';

function close(a, b, tol = 1e-9) {
  assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
}
const mental = { sway: 1, fill: 1 };
const centre = solveShot(DEFAULTS, { x: 0, y: 0 }, 0);
const form = { origin: ORIGIN, stretch: 1 };
const zero = { x: 0, y: 0 };
assert.deepEqual(
  solveRelease(DEFAULTS, form, zero, 0, 100, 3, zero, () => 0.5),
  centre,
);
const slow = solveRelease(DEFAULTS, form, zero, 0, 50, 3, zero, () => 0.5);
assert.ok(slow.speed < centre.speed && slow.impact.y < centre.impact.y);
const late = (kai) => solveRelease(DEFAULTS, form, zero, 0, 100, kai, zero, () => 0.8);
assert.ok(late(14).error > late(3).error);
assert.deepEqual(late(20), late(2000));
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
// Launch velocity is now energy-based, with a nominal elevation for the
// chosen arrow and bow. The same player grip error and wind remain active.
close(mixed.time, 0.45735901896520803);
close(mixed.impact.x, 8.83133315994642);
close(mixed.impact.y, 0.2699856911849521);
close(mixed.kinetic, 0.5 * ARROWS.bamboo.mass * mixed.speed ** 2);
close(centre.kinetic, 35);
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
      close(launch.impact.z, -28 - Math.tan(TILT) * (launch.impact.y - TARGET.y));
      assert.ok(launch.time > 0 && launch.vz < 0 && launch.ax < 0);
    }

const isInside = (type, x, y) => {
  const p = targetPoint(x, y, type);
  const offset = targetOffset(p, type);
  close(x, offset.x);
  close(y, offset.y);
  close(Math.hypot(x, y), offset.distance);
  const hit = targetContains(type, p.x, p.y);
  assert.equal(hit, containsOffset(type, x, y));
  return hit;
};
for (const [type, r] of Object.entries({
  line: 0.18,
  standard: 0.18,
  star: 0.18,
  small: 0.12,
  gold: 0.045,
})) {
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
for (const [type, bonus] of Object.entries({
  line: 0,
  standard: 0,
  star: 0,
  small: 30,
  gold: 300,
  fan: 100,
})) {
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

// Compatibility and material properties.
for (const [bow, id] of Object.entries({ glass: 'shiranagi', carbon: 'sojin', bamboo: 'chikucho' })) {
  assert.equal(bowFor({ bow }).id, id);
  assert.equal(equipmentStats({ weight: 13, bow }).speed, equipmentStats({ kg: 13, model: id }).speed);
}
assert.equal(kgFor({ kg: 80 }), 40);
assert.equal(kgFor({ weight: 4 }), 10);
assert.equal(kgFor({ kg: NaN }), 13);
assert.equal(bowFor({ model: 'constructor', bow: '__proto__' }), MODELS.shiranagi);
assert.equal(kgFor({ kg: 19, weight: 20 }), 19);
assert.equal(bowFor({ model: 'genpo', bow: 'carbon' }), MODELS.genpo);
assert.equal(Object.keys(MODELS).length, 5);
assert.equal(new Set(Object.values(MODELS).map((spec) => spec.material)).size, 5);
close(
  KASUMI.reduce((a, b) => a + b),
  TARGETS.standard.radius,
);
for (const type of ['standard', 'star', 'small']) {
  const r = TARGETS[type].radius;
  assert.ok(isInside(type, 0, r));
  assert.ok(isInside(type, r, 0));
  assert.ok(isInside(type, -r, 0));
  assert.ok(isInside(type, 0, -r));
  assert.ok(targetPoint(0, r, type).z < TARGET.z);
  assert.ok(targetPoint(0, -r, type).z > TARGET.z);
}

for (const model of Object.keys(MODELS)) {
  for (const arrow of Object.keys(ARROWS)) {
    let before;
    for (let kg = 10; kg <= 40; kg++) {
      const c = { ...DEFAULTS, model, arrow, kg };
      const full = equipmentStats(c);
      const partial = equipmentStats(c, 0.6);
      close(full.force, kg * GRAVITY);
      close(full.work, full.kinetic + full.residual);
      close(full.kinetic, 0.5 * full.mass * full.speed ** 2);
      assert.ok(full.residual > 0 && full.work > partial.work && partial.work > 0);
      assert.ok(full.speed > partial.speed && partial.speed > 0);
      // dW/ds = F independently of the curvature of the force/draw graph.
      const u = 0.54;
      const delta = 1e-5;
      const gradient =
        (drawLoad(c, u + delta).work - drawLoad(c, u - delta).work) / (2 * POWER_STROKE * delta);
      close(gradient, drawLoad(c, u).force, 1e-6);
      const shot = solveShot(c, zero, 0);
      close(shot.error, 0);
      close(shot.speed, full.speed);
      close(shot.impact.z, TARGET.z);
      assert.equal(shot.ground, false);
      const wind = solveShot(c, zero, 2.1);
      const gain = chargeStep(0, 1, 0, 3, mental, c);
      if (before) {
        assert.ok(shot.speed > before.speed && shot.time < before.time);
        assert.ok(full.recoil > before.recoil && full.sway > before.sway);
        assert.ok(wind.offset.x < before.drift && wind.offset.x > 0);
        assert.ok(gain < before.gain);
      }
      before = { ...full, time: shot.time, gain, drift: wind.offset.x };

      for (const type of ['standard', 'star', 'small', 'gold', 'fan']) {
        const center = { ...TARGET, type, x: -20.4 };
        const origin = { ...ORIGIN, x: center.x + 0.017, y: 1.68 };
        const dx = -0.093,
          dy = 0.085;
        const npc = solveForOffset(c, dx, dy, -2.6, origin, center);
        close(npc.speed, full.speed);
        close(npc.offset.x, dx);
        close(npc.offset.y, dy);
        close(npc.error, Math.hypot(dx, dy));
        const q = targetPoint(dx, dy, type, center);
        close(q.z, npc.impact.z);
        const isHit = shotVerdict(npc, 5, 100, 1, c, false, false, type, mental).hit;
        assert.equal(isHit, containsOffset(type, dx, dy));
        // Solving in another lane must never move the player's target.
        close(TARGET.x, 8.85);
      }
    }
  }
}

// Floor, apron and lawn are physical contacts, separate from the extended
// paper position used for distance ranking. Never plant a tip in midair.
for (const mode of ['school', 'shrine', 'arena']) {
  const c = { ...DEFAULTS, mode };
  for (const d of [0.08, 0.2, 0.5, 0.9, 1]) {
    const miss = solveShot(c, { x: 0.1, y: -0.11 }, 0, d, 0);
    assert.equal(miss.ground, true);
    assert.ok(miss.contactTime < miss.time);
    assert.ok(miss.contact.z > TARGET.z);
    close(miss.impact.z, TARGET.z - Math.tan(TILT) * (miss.impact.y - TARGET.y), 1e-8);
    const floor =
      mode === 'arena' ? (miss.contact.z > -2.75 ? 0.16 : -0.105) : miss.contact.z > -3.2 ? 0 : -0.115;
    close(miss.contact.y, floor, 1e-8);
    assert.equal(shotVerdict(miss, 4, 100, 1, c, false, false, 'standard', mental).hit, false);
  }
}
const upper = solveForOffset(DEFAULTS, 0, 0.17);
const lower = solveForOffset(DEFAULTS, 0, -0.17);
assert.ok(upper.time > lower.time && upper.impact.z < lower.impact.z);
close(upper.error, lower.error);
assert.equal(shotVerdict(upper, 4, 100, 1, DEFAULTS, false, false, 'star', mental).hit, true);
assert.equal(shotVerdict(upper, 4, 100, 1, DEFAULTS, false, false, 'small', mental).hit, false);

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
assert.equal(count, 48 + 30 / STEP); // The same 30 seconds, now at the fixed physics tick.
let seen = 0;
const modal = timeline(() => ++seen < 3);
modal.restart(100);
modal.advance(300);
assert.equal(seen, 3);
modal.restart(900000);
modal.advance(900004);
assert.equal(seen, 3);
console.log(
  'Kyudo: five bows (10–40 kg), flight, six target outlines, scoring, release timing, pause and spectator passed.',
);
