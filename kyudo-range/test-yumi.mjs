import { prepTime } from './yatsugae.js?v=kyudo20261227';
// Run with Node. Exercise the same SI-unit solver and actor hierarchy as
// practice, spectator mode and the online referee. No image snapshots.
import assert from 'node:assert/strict';
import { T, vec } from './engine.js?v=kyudo20261227';
import { DEFAULTS, TEMPO, COLLEGE_PRESETS } from './flight.js?v=kyudo20261227';
import { MODELS, BRACE, POWER_STROKE, DRAW } from './bows.js?v=kyudo20261227';
import { LENGTH, NOCK_X, NOCK_Y, anchorAt, drawAlong } from './anchor.js?v=kyudo20261227';
import { shootingForm, releaseForm, atMewari } from './form.js?v=kyudo20261227';
import { LOWER, UPPER, HORN, yumiPath } from './yumi.js?v=kyudo20261227';
import { buildArchers, dress, poseOther } from './archers.js?v=kyudo20261227';

const near = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) <= eps, a + ' vs ' + b);
const zero = { x: 0, y: 0 };
const full = new Set();
let maxStringError = 0;
near(LOWER + UPPER + 2 * HORN, 2.21);
near(BRACE + POWER_STROKE, DRAW);
for (const model of Object.values(MODELS)) {
  const rest = yumiPath(model, 0), kai = yumiPath(model, 1);
  full.add(kai.upper.tip.z.toFixed(5));
  for (let i = 0; i <= 100; i++) {
    const u = i / 100;
    const p = yumiPath(model, u);
    for (const key of ['upper','lower']) {
      const { n, ds, y, z, tip } = p[key];
      const error = Math.abs(vec().copy(tip).distanceTo(p.mid) - rest[key].length);
      maxStringError = Math.max(maxStringError, error);
      assert.ok(error < 1e-6, 'string extension');
      for (let j = 1; j <= n; j++) {
        near(Math.hypot(y[j] - y[j-1], z[j] - z[j-1]), ds);
        assert.ok((y[j] - y[j-1]) * p[key].sign > 0, 'stave folded back');
      }
      near(z[1], 0); // reinforced grip
    }
  }
  for (const kg of [10, 13, 40]) {
    const cfg = { ...DEFAULTS, model: model.id, kg };
    const pose = shootingForm(cfg, 'kai', 1, 0, 0, zero, zero, 0, 100);
    const shot = pose.load;
    const flight = { shot, releasedAt: 0, turn: Math.PI };
    const carried = releaseForm(pose, flight, 0.003, 0, false);
    const serving = vec().copy(yumiPath(model, carried.stretch).mid).applyQuaternion(carried.rotation).add(carried.grip);
    const travel = -shot.speed * Math.expm1(-shot.drag * 0.003) / shot.drag;
    near(serving.distanceTo(pose.nock.clone().addScaledVector(pose.dir, travel)), 0, 1e-6);
    const held = releaseForm(pose, flight, 0.42, 0, false);
    assert.ok(held.palm.z > pose.nock.z + 0.5 && held.grip.z < pose.grip.z);
    // A half-turn leaves the string facing the target. On a full turn
    // it should finish outboard, back on the archer's side of the grip.
    const string = vec(0, 0, BRACE).applyQuaternion(held.rotation).applyQuaternion(held.alignment.clone().invert());
    assert.ok(string.x < -0.10 && string.z > 0.075);
    near(held.stretch, 0);
    near(held.nocked, 0);
    near(releaseForm(pose, flight, 0.03, 0, true).snap, 0);
    near(releaseForm(pose, flight, 0.95, 0, false).snap, 0, 1e-6);
  }
}
assert.equal(full.size, 5, 'five effective profiles');

const aim = { x: 0.022, y: -0.013 };
for (const style of ['shomen','shamen']) {
  const cfg = { ...DEFAULTS, style };
  const anchor = anchorAt(cfg, aim, zero, 1.4, 100, 7.5, 0.25);
  for (const phase of ['prep','uchi','hiki','kai']) {
    for (let i = 0; i <= 80; i++) {
      const age = (TEMPO[phase] || 3) * i / 80;
      const shared = drawAlong(cfg, phase, age, 7.5, 0.25, 1, anchor);
      const pose = shootingForm(cfg, phase, age, 7.5, 0.25, aim, zero, 1.4, 100);
      near(pose.origin.distanceTo(shared.origin), 0);
      near(pose.nock.distanceTo(pose.origin), LENGTH);
      const serving = vec(NOCK_X, NOCK_Y, BRACE + POWER_STROKE * pose.stretch)
        .applyQuaternion(pose.rotation).add(pose.grip);
      near(serving.distanceTo(pose.nock), 0);
      assert.ok(pose.stretch >= 0 && pose.stretch <= 1);
    }
  }
  const settle = [0.604, 0.657].map((u) => {
    const age = TEMPO.daisan + u * (TEMPO.hiki - TEMPO.daisan);
    assert.ok(atMewari(age));
    return drawAlong(cfg, 'hiki', age, 0, 0);
  });
  const travel = vec().copy(settle[0].grip).distanceTo(settle[1].grip);
  if (style === 'shamen') {
    near(settle[0].nock.y, 1.55);
    near(travel, 0);
  } else assert.ok(travel > 0.01);
}

const { lineup } = buildArchers(new T.Scene(), true, 3, 1);
const actor = lineup[0];
let maxSocket = 0, traces = 0;
for (const gender of ['male','female']) for (const style of ['shomen','shamen']) {
  for (const [height, build] of [[1.52, 0.88], [1.68, 1], [1.93, 1.14]]) {
    dress(actor, { gender, style, height, build, college: 'N', model:'chikucho' }, () => COLLEGE_PRESETS.N);
    assert.equal(actor.guard.visible, gender === 'female');
    assert.equal(actor.exposure.visible, gender === 'male');
    assert.equal(actor.sleeves[0].visible, gender === 'female');
    actor.releasedAt = 0;
    let time = 0, feet, last;
    for (const [phase, span] of [['waiting',0.05], ['prep',prepTime('single')], ['uchi',TEMPO.uchi],
      ['hiki',TEMPO.hiki], ['kai',0.4], ['zanshin',0.94], ['lower',0.74], ['done',0.05]]) {
      const n = Math.ceil(span * 120);
      for (let i = 0; i <= n; i++) {
        const age = span * i / n;
        const since = phase === 'zanshin' ? age : phase === 'lower' ? age + 0.94 : undefined;
        poseOther(actor, time + age, { phase, age, since, progress: i/n });
        if (phase === 'waiting' || phase === 'done') assert.ok(actor.handL.y < 1.01 * actor.scale);
        if (phase === 'uchi' && i === 0) feet = actor.feet.map((f) => f.position.clone());
        if (['uchi','hiki','kai','zanshin'].includes(phase)) {
          for (let j = 0; j < 2; j++) near(actor.feet[j].position.distanceTo(feet[j]), 0);
        }
        for (const s of [-1, 1]) {
          const socket = vec(0,1.378,s * 0.179).multiply(actor.body.scale)
            .applyQuaternion(actor.body.quaternion).add(actor.body.position);
          const gap = socket.distanceTo(s < 0 ? actor.shoulderL : actor.shoulderR);
          assert.ok(gap < 0.055, phase + ' detached sleeve');
          maxSocket = Math.max(maxSocket, gap);
        }
        const joints = [actor.handL, actor.handR, actor.elbowL, actor.elbowR];
        const limit = phase === 'zanshin' ? 0.045 : phase === 'lower' ? 0.031 : 0.013;
        if (last) joints.forEach((joint, j) => assert.ok(joint.distanceTo(last[j]) < limit, phase + ' IK jump'));
        last = joints.map((p) => p.clone());
      }
      time += span;
    }
    traces++;
  }
}
console.log('PASS 505 beam profiles, 15 releases, 648 shared poses,', traces, '120 Hz motion sweeps',
  { maxStringError, maxSocket });
