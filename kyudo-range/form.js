// Preserve the original reference points of the hands throughout the eight
// phases. Drawing the camera, changing detail and dropping a frame must
// not change the arrow tip passed into the trajectory solver.
import { T, vec, smooth, clamp, lerp } from './engine.js?v=20261220';
import { FORWARD, LENGTH } from './gear.js?v=20261220b';
import { TEMPO, ORIGIN, BASE_COMPENSATION, solveShot } from './flight.js?v=20261220';

function formAt(phase, age) {
  const L = new T.Vector3(-0.12, 1.08, -0.28),
    R = new T.Vector3(0.12, 1.08, -0.02);
  let draw = 0.12,
    sub = '弓構え';
  if (phase === 'uchi') {
    const t = smooth(age / TEMPO.uchi);
    L.lerp(new T.Vector3(-0.15, 2.0, -0.64), t);
    R.lerp(new T.Vector3(0.15, 2.0, -0.33), t);
    draw = lerp(0.12, 0.3, t);
    sub = '打起し';
  } else if (phase === 'hiki') {
    const d = smooth(age / TEMPO.daisan),
      h = smooth((age - TEMPO.daisan) / (TEMPO.hiki - TEMPO.daisan));
    L.set(-0.15, 2, -0.64)
      .lerp(new T.Vector3(-0.04, 1.9, -0.65), d)
      .lerp(new T.Vector3(-0.04, 1.48, -0.65), h);
    R.set(0.15, 2, -0.33)
      .lerp(new T.Vector3(0.15, 1.9, -0.04), d)
      .lerp(new T.Vector3(0.025, 1.48, 0.18), h);
    draw = lerp(0.3, 0.65, d);
    draw = lerp(draw, 1, h);
    sub = age < TEMPO.daisan ? '大三' : '引分け';
  } else if (['kai', 'flight', 'aftermath', 'review', 'result'].includes(phase)) {
    L.set(-0.04, 1.48, -0.65);
    R.set(0.025, 1.48, 0.18);
    draw = 1;
    sub = '会';
  }
  return { L, R, draw, sub };
}

export function shootingForm(c, state, stateAge, x, height, aim, sway, wind, charge) {
  const form = formAt(state, stateAge);
  let stretch = form.draw;
  const cfg = c,
    bowQuat = new T.Quaternion();
  const desiredL = form.L.clone().add(new T.Vector3(x, height, 0)),
    desiredR = form.R.clone().add(new T.Vector3(x, height, 0));
  const aiming = ['hiki', 'kai'].includes(state);
  if (aiming) {
    desiredL.x += Math.tan(aim.x + sway.x) * 0.85;
    desiredL.y += Math.tan(aim.y + sway.y) * 0.85;
  }
  const rawDir = desiredL.clone().sub(desiredR).normalize();
  if (state === 'kai' || (state === 'hiki' && stateAge > TEMPO.daisan)) {
    const r = solveShot(cfg, aim, wind, Math.max(0.08, stretch), charge, sway, ORIGIN, BASE_COMPENSATION, false);
    const p = state === 'kai' ? 1 : smooth((stateAge - TEMPO.daisan) / (TEMPO.hiki - TEMPO.daisan));
    rawDir.lerp(new T.Vector3(r.vx, r.vy, r.vz).normalize(), p).normalize();
  }
  if (state === 'kai') {
    const grip = desiredL.clone().add(new T.Vector3(0, -0.06, 0));
    for (let i = 0; i < 3; i++) {
      bowQuat.setFromUnitVectors(FORWARD, rawDir);
      const n = new T.Vector3(0.025, 0.06, 0.83).applyQuaternion(bowQuat).add(grip).addScaledVector(rawDir, 0.995),
        r = solveShot(cfg, aim, wind, 1, charge, sway, n, BASE_COMPENSATION, false);
      rawDir.set(r.vx, r.vy, r.vz).normalize();
    }
  }

  bowQuat.setFromUnitVectors(FORWARD, rawDir);
  const distance = desiredL.distanceTo(desiredR);
  stretch = state === 'kai' ? 1 : clamp((distance - 0.18) / 0.65, 0, 1);
  const grip = desiredL.clone().add(vec(0, -0.06, 0));
  const nock = vec(0.025, 0.06, 0.18 + 0.65 * stretch)
    .applyQuaternion(bowQuat)
    .add(grip);
  const origin = nock.clone().addScaledVector(rawDir, LENGTH);
  return { grip, nock, dir: rawDir, rotation: bowQuat, stretch, origin };
}

// The scorer uses the original release parameters throughout the draw.
// This separate path keeps both shoulders seated during uchiokoshi and
// daisan. Converge on the exact shooting form before entering kai.
export function carryForm(form, phase, age, x, height) {
  if (!['prep', 'breathe', 'uchi', 'hiki'].includes(phase)) return form;
  const lift = phase === 'hiki' ? 1 : phase === 'uchi' ? smooth(age / TEMPO.uchi) : 0;
  const push = phase === 'hiki' ? smooth(age / TEMPO.daisan) : 0;
  const open = phase === 'hiki' ? smooth((age - TEMPO.daisan) / (TEMPO.hiki - TEMPO.daisan)) : 0;
  const grip = vec(
    x + 0.202 - 0.067 * lift - 0.078 * push,
    height + 1.028 + 0.68 * lift - 0.03 * push,
    -0.191 - 0.068 * lift - 0.243 * push,
  ).lerp(form.grip, open);
  const rotation = new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), 0.045 * push).slerp(form.rotation, open);
  // Do not let the initial aiming bias jerk the string sideways or
  // shorten it on the first tick of hiki.
  const stretch = 0.26 + 0.12 * lift + 0.338 * push + 0.282 * open;
  const nock = vec(0.025, 0.06, 0.18 + 0.65 * stretch)
    .applyQuaternion(rotation)
    .add(grip);
  const dir = FORWARD.clone().applyQuaternion(rotation);
  const origin = nock.clone().addScaledVector(dir, LENGTH);
  return { grip, nock, dir, rotation, origin, stretch };
}
