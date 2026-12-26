import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261227';
import { buildArchers, poseHuman } from './archers.js?v=kyudo20261227';
import { shootingForm, releaseForm } from './form.js?v=kyudo20261227';
import { DEFAULTS, solveRelease } from './flight.js?v=kyudo20261227';
import { BRACE } from './bows.js?v=kyudo20261227';
import { replayFrame } from './replay.js?v=kyudo20261227';
import { hands } from './hands.js?v=kyudo20261227';

const { human: a } = buildArchers(new T.Scene(), true);
const zero = { x: 0, y: 0 };
let minGap = Infinity, count = 0;
for (const kg of [10, 13, 40]) for (const x of [-0.1, 0, 0.1]) for (const y of [-0.12, 0, 0.1]) {
  const cfg = { ...DEFAULTS, kg };
  const form = shootingForm(cfg, 'kai', 5, 0, 0, {x, y}, zero, 0, 100);
  const shot = solveRelease(cfg, form, {x, y}, 0, 100, 5, zero, () => 0.5);
  const flight = { shot, form, releasedAt: 3, turn: Math.PI };
  const sample = (t, lower = 0) => releaseForm(form, flight, flight.releasedAt + t, lower, false);
  const held = sample(0.5);
  const vector = vec(0, 0, BRACE).applyQuaternion(held.rotation);
  assert.ok(vector.x < -0.1 && vector.z > 0.075, 'string returns on the outside');
  assert.ok(held.alignment.angleTo(form.rotation) < 1e-7, 'grip rolls inside the hand');
  assert.ok(held.grip.clone().sub(form.grip).dot(form.dir) > 0, 'push through the target');
  const start = sample(0.025);
  assert.ok(start.palm.clone().sub(form.nock).normalize().dot(form.dir) < -0.99, 'initial separation follows shaft');
  const reset = sample(2, 1);
  assert.ok(reset.rotation.angleTo(reset.alignment) < 1e-7, 'bow reset');

  for (const build of [0.88, 1, 1.14]) for (const female of [false, true]) {
    Object.assign(a, { build, female });
    count++;
    let initial;
    for (let i = 0; i <= 60; i++) {
      const t = i / 120, p = sample(t);
      poseHuman(a, { position: p.grip }, p.alignment, p.palm, t, 1, 0, 1, 1, false, { phase: 'flight', since: t });
      initial ??= a.elbowR.clone();
      assert.ok(Math.abs(a.elbowR.y - initial.y) < 0.09, 'drawing elbow collapsed');
      if (!x && !y && build === 1 && !female)
        assert.ok(a.elbowR.y - initial.y > -0.055, 'level release');
    }
    assert.ok(a.handR.z - a.handL.z > 1.42, 'both arms spread');
    // Project string and capsule axis into the grip plane. A positive
    // signed distance keeps the string behind the bow forearm.
    const inv = held.alignment.clone().invert();
    const wrist = vec(-0.027, -0.014, 0.046);
    const axis = a.elbowL.clone().sub(held.grip).applyQuaternion(inv).sub(wrist);
    axis.y = 0;
    axis.normalize();
    const v = vector.clone().applyQuaternion(inv).sub(wrist);
    const gap = v.z * axis.x - v.x * axis.z;
    assert.ok(gap > 0.038, 'string cuts forearm');
    minGap = Math.min(gap, minGap);
  }
  const arrow = new T.Object3D(), before = JSON.stringify(flight);
  const frame = replayFrame(flight, 0.32, arrow);
  assert.equal(frame.clock, flight.releasedAt);
  assert.ok(arrow.visible && arrow.position.distanceTo(form.nock) < 1e-7, 'replay begins at nock');
  assert.equal(replayFrame(flight, 4.5, arrow), null);
  assert.ok(!arrow.visible);
  assert.equal(JSON.stringify(flight), before, 'replay must not modify launch or impact');
}
for (const detail of [false, true]) {
  const { drawHand } = hands(detail);
  const src = drawHand.attributes.position, dst = drawHand.morphAttributes.position[0];
  assert.equal(src.count, dst.count);
  let moved = 0;
  for (let i = 0; i < src.count; i++) {
    if (src.getZ(i) === dst.getZ(i)) continue;
    assert.ok(src.getZ(i) < 0.045, 'wrist moved during finger release');
    moved++;
  }
  assert.ok(moved > 0);
}
console.log('PASS', count, 'release sweeps at 120Hz, min forearm-axis clearance', minGap, 'metres, replay and glove');
