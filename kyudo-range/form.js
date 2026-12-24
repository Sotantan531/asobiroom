// The two paths share the anchor and string constraints, never the key poses
// between yugamae and kai. Positions are in metres relative to the shooting
// line. Rotation about Y changes the direction of the shaft, not its length.
import { T, vec, smooth } from './engine.js?v=20261224r1';
import { TEMPO, ARROWS } from './flight.js?v=20261224r1';
import { POWER_STROKE, launchStats } from './bows.js?v=20261224r1';
import { anchorAt, drawAlong, lowered } from './anchor.js?v=20261224r1';
export { atMewari } from './anchor.js?v=20261224r1';

const forward = vec(0, 0, -1);
const upright = vec(0, 1, 0);
const hip = [-0.048, 0.942, 0.255];
// Stay clear of the string until torikake, after the feet have been set.
export function drawHandAtRest(palm, motion, scale) {
  const phase = motion?.phase;
  if (phase === 'prep') {
    const age = motion.progress == null ? motion.age : motion.progress * TEMPO.prep;
    const u = smooth((age - 0.53) / 0.55);
    const hand = vec(hip[0], hip[1] * scale, hip[2]).lerp(palm, u);
    hand.x += 0.123 * 4 * u * (1 - u);
    return palm.copy(hand);
  }
  if (['waiting','enter','exit','done'].includes(phase)) palm.set(hip[0], hip[1] * scale, hip[2]);
  return palm;
}

function poseFromAnchor(a) {
  const dir = vec().copy(a.dir);
  return {
    grip: vec().copy(a.grip),
    nock: vec().copy(a.nock),
    dir,
    rotation: new T.Quaternion().setFromUnitVectors(forward, dir),
    stretch: a.stretch ?? 1,
    origin: vec().copy(a.origin),
  };
}

export function drawPath(cfg, phase, age, x, floor, scale = 1, anchor) {
  return poseFromAnchor(drawAlong(cfg, phase, age, x, floor, scale, anchor));
}

export function shootingForm(cfg, state, age, x, floor, aim, sway, wind, charge) {
  const anchor = state === 'kai' || (state === 'hiki' && age > TEMPO.daisan)
    ? anchorAt(cfg, aim, sway, wind, charge, x, floor)
    : undefined;
  const pose = drawPath(cfg, state, age, x, floor, 1, anchor);
  pose.base = { x, y: floor };
  pose.load = launchStats(cfg, ARROWS[cfg.arrow] || ARROWS.dural, pose.stretch);
  return pose;
}

// Also accept a plain shared referee anchor from a replay/remote client.
export function carryForm(pose) {
  return pose.rotation ? pose : poseFromAnchor(pose);
}

export function releaseForm(pose, flight, clock, lower, reduced) {
  const since = Math.max(0, clock - flight.releasedAt);
  const load = pose.load;
  const speed = flight.shot?.speed || load?.speed || 50;
  const drag = flight.shot?.drag || 0;
  // While the arrow and serving share a point, use the same advance along
  // the shaft as the integrator. No frame-rate-dependent 'catch-up' snap.
  const travel = speed * (drag ? -Math.expm1(-drag * since) / drag : since);
  const stretch = Math.max(0, pose.stretch - travel / POWER_STROKE);
  const separation = drag && speed * 0.99 > drag * pose.stretch * POWER_STROKE
    ? -Math.log1p((-drag * pose.stretch * POWER_STROKE) / speed) / drag
    : (pose.stretch * POWER_STROKE) / speed;
  const free = Math.max(0, since - separation);
  const settle = smooth(free / 0.045);
  const impulse = (load?.recoil ?? 1) * (1 - lower);
  const ring = reduced ? 0 : impulse * Math.sin(2 * Math.PI * (load?.frequency ?? 25) * free)
    * Math.exp(-(load?.damping ?? 14) * free);
  const grip = pose.grip.clone();
  const palm = pose.nock.clone();
  const alignment = pose.rotation.clone();
  const follow = smooth(since / 0.21) * pose.stretch;
  const extend = smooth(free / 0.073) * pose.stretch;
  // Mete opens along the line of the arrow. Yunde continues to press while
  // the bow turns in the hand. The hand itself must not rotate with it.
  palm.x -= 0.121 * follow;
  palm.y -= 0.049 * follow;
  palm.z += 0.59 * follow;
  grip.z -= 0.014 * extend + 0.0038 * ring;
  grip.x -= 0.012 * extend;
  const feet = flight.base || pose.base || { x: pose.nock.x + 0.015, y: pose.nock.y - 1.48 };
  palm.lerp(vec(feet.x + hip[0], feet.y + hip[1], hip[2]), lower);
  grip.lerp(vec(feet.x + lowered[0], feet.y + lowered[1], lowered[2]), lower);
  alignment.slerp(new T.Quaternion().setFromAxisAngle(upright, lowered[3]), lower);
  const turn = smooth(free / Math.max(0.067, flight.snap ?? 0.105)) * (flight.turn ?? Math.PI);
  const rotation = alignment.clone().multiply(
    new T.Quaternion().setFromAxisAngle(upright, turn * (1 - lower) + ring * 0.019),
  );
  return {
    grip, rotation, alignment, palm, stretch, since,
    snap: ring * 0.007,
    nocked: 1 - settle,
    bodyStretch: pose.stretch * (1 - lower),
  };
}
