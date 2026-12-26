// Run with Node. Verify release geometry, line cutters and both 60 m
// events on the same trajectories used by the game and replay.
import assert from 'node:assert/strict';
import { anchorAt } from './anchor.js?v=kyudo20261227';
import { GRAVITY } from './bows.js?v=kyudo20261227';
import { ENTEKI, entekiPoints } from './enteki.js?v=kyudo20261227';
import {
  ARROWS, DEFAULTS, MODELS, STAGES, TARGET, TARGETS, flightAt,
  solveForOffset, solveRelease, solveShot, shotVerdict, targetContains,
} from './flight.js?v=kyudo20261227';
import { matchOptions, equipment } from './online-rules.js?v=kyudo20261227';

const zero = { x: 0, y: 0 };
const neutral = () => 0.5;
const calm = { fill: 1, sway: 1 };
const cfg = { ...DEFAULTS, mode: 'enteki', target: 'enteki' };
const types = ['enteki', 'entekiKasumi'];
const start = { ...TARGET };
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, a + ' ≠ ' + b);
const judge = (s, type, early = false) =>
  shotVerdict(s, early ? 0 : 4, early ? 0 : 100, 1, cfg, early, false, type, calm);

for (const type of types) {
  const spec = TARGETS[type];
  assert.equal(spec.range, 60);
  assert.equal(spec.radius, 0.5);
  assert.equal(spec.height, 0.97);
  close(spec.tilt * 180 / Math.PI, 15);
  // Online rooms preserve the face and select its corresponding stage.
  const options = matchOptions({ ...cfg, target: type });
  assert.equal(options.target, type);
  assert.equal(equipment({}, options.target).mode, 'enteki');
  assert.equal(equipment({}).mode, 'shrine');
}

const points = [10, 9, 7, 5, 3, 0];
for (const [i, ring] of ENTEKI.rings.entries()) {
  close(ring.radius, (i + 1) / 10);
  assert.equal(ring.points, points[i]);
  // Just touching or clearing the line, including diagonals and the
  // upper and lower parts of a face inclined away from the shooter.
  for (const delta of [-0.0001, 0, 0.0045, 0.00451]) {
    const r = ring.radius + delta;
    const value = points[i + Number(delta > 0.0045)];
    assert.equal(entekiPoints(r), value);
    for (let j = 0; j < 8; j++) {
      const angle = j * Math.PI / 4;
      const dx = r * Math.cos(angle);
      const dy = r * Math.sin(angle);
      const shot = solveForOffset(cfg, dx, dy, 1.35);
      close(shot.offset.x, dx);
      close(shot.offset.y, dy);
      close(shot.impact.y, 0.97 + dy * Math.cos(Math.PI / 12));
      close(shot.impact.z, -60 - dy * Math.sin(Math.PI / 12));
      for (const type of types) {
        const score = type === 'enteki' ? value : Number(value > 0);
        assert.equal(targetContains(type, shot.impact.x, shot.impact.y, shot.target), score > 0);
        assert.equal(judge(shot, type).hit, score > 0);
        assert.equal(judge(shot, type).points, score);
        assert.equal(judge(shot, type, true).points, score, 'no style bonuses or penalties');
      }
    }
  }
}
for (const distance of [NaN, Infinity, -0.1]) assert.equal(entekiPoints(distance), 0);

let count = 0;
for (const model of Object.keys(MODELS)) for (const arrow of Object.keys(ARROWS)) {
  let prior = Infinity;
  for (let kg = 10; kg <= 40; kg++) {
    const c = { ...cfg, model, arrow, kg };
    const pose = anchorAt(c, zero, zero, 0, 100);
    const s = solveRelease(c, pose, zero, 0, 100, 4, zero, neutral);
    close(s.error, 0);
    assert.ok(s.time < prior && !s.ground);
    prior = s.time;
    for (const k of ['x', 'y', 'z']) close(s['v' + k] / s.speed, pose.dir[k]);
    const apex = flightAt(s, Math.log1p(s.vy * s.drag / GRAVITY) / s.drag);
    close(apex.vy, 0);
    assert.ok(apex.y > s.origin.y && apex.z < s.origin.z && apex.z > -60);
    const w = STAGES.enteki.wind;
    const blown = solveRelease(c, pose, zero, w, 100, 4, zero, neutral);
    assert.ok(blown.offset.x > 0);
    close(blown.offset.x, -solveRelease(c, pose, zero, -w, 100, 4, zero, neutral).offset.x);
    // The neutral elevation compensates the chosen full draw, never lost
    // energy. Even a premature release with |vz|/drag < 60 must stop.
    for (const type of types) {
      const short = solveShot({ ...c, target: type }, { x: 0.1, y: -0.12 }, w, 0.08, 0);
      assert.ok(short.ground && short.contactTime < short.time && Number.isFinite(short.time));
      assert.ok(short.contact.z > -60);
      close(short.contact.y, 0, 1e-8);
      assert.deepEqual(flightAt(short, short.contactTime), short.contact);
      assert.equal(judge(short, type, true).points, 0);
    }
    count++;
  }
}

const x = 0;
const lane = { ...TARGET, x };
const pose = anchorAt(cfg, zero, zero, 0, 100, x);
const shot = solveRelease(cfg, pose, zero, 0, 100, 4, zero, neutral, lane);
close(shot.impact.x, 0);
close(shot.speed, 50);
close(shot.time, 1.236127, 1e-6);
close(Math.asin(shot.vy / shot.speed) * 180 / Math.PI, 6.47752, 1e-5);
assert.equal(judge(shot, 'enteki').points, 10);
assert.equal(judge(shot, 'entekiKasumi').points, 1);
// A release at the same aim with a weak draw should fall low, and an
// archer can still compensate the maximum crosswind from the same lane.
const shortDraw = { ...pose, drawForm: { extension: 0.98 } };
const low = solveRelease(cfg, shortDraw, zero, 0, 100, 4, zero, neutral, lane);
assert.ok(low.speed < shot.speed && low.offset.y < -0.1);
const wind = STAGES.enteki.wind;
const drifting = solveRelease(cfg, pose, zero, wind, 100, 4, zero, neutral, lane);
assert.equal(judge(drifting, 'enteki').hit, false);
const correction = { x: -Math.atan(drifting.offset.x / ENTEKI.range), y: 0 };
const correctedPose = anchorAt(cfg, correction, zero, wind, 100, x);
const corrected = solveRelease(cfg, correctedPose, correction, wind, 100, 4, zero, neutral, lane);
assert.equal(judge(corrected, 'enteki').points, 10);
assert.deepEqual(TARGET, start);
close(solveShot(DEFAULTS, zero, 0).impact.z, -28);
console.log('PASS 60 m scoring and hits, boundaries, true arcs and short shots across', count, 'loadouts');
