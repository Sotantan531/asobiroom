// The two paths share the anchor and string constraints, never the key poses
// between yugamae and kai. Positions are in metres relative to the shooting
// line. Rotation about Y changes the direction of the shaft, not its length.
import { T, vec, smooth } from './engine.js?v=kyudo20261227';
import { TEMPO, ARROWS } from './flight.js?v=kyudo20261227';
import { BRACE, POWER_STROKE, launchStats } from './bows.js?v=kyudo20261227';
import { carryRotation, toriyumi } from './toriyumi.js?v=kyudo20261227';
import { anchorAt, drawAlong } from './anchor.js?v=kyudo20261227';
export { atMewari } from './anchor.js?v=kyudo20261227';

const forward = vec(0, 0, -1);
const upright = vec(0, 1, 0);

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

// The legacy torque control uses PI as its unit of effort. A full yugaeri
// brings the string around the outside of the forearm. Bound it by the
// tangent to the sleeve-side wrist, not by an arbitrary half revolution.
// Coordinates in the grip frame, metres. The outer envelope includes the
// variation in elbow position with different builds and target elevations.
const forearmAngle = -0.50;
const outside = 0.047 + 0.027 * Math.cos(forearmAngle) + 0.046 * Math.sin(forearmAngle);
const stop = 2 * Math.PI + forearmAngle - Math.asin(outside / BRACE);
function bowTurn(flight, load, free, lower) {
  const effort = Math.max(0, (flight.turn ?? Math.PI) / Math.PI);
  const duration = Math.max(0.067, flight.snap ?? 0.105)
    * Math.sqrt((load?.model?.weightKg ?? 0.58) / 0.58) / Math.sqrt(Math.max(0.55, effort));
  const sweep = Math.min(stop, effort * stop);
  // The restoring torque peaks early. Friction bleeds off the angular
  // velocity before settling against the outside of the arm.
  const t = Math.min(1, free / duration);
  const spin = t * t * (6 + t * (3 * t - 8));
  const caught = smooth((effort - 0.95) / 0.05);
  const rebound = 0.034 * caught * smooth((free - duration) / 0.042);
  // Keep the string outside through zanshin. Reset during yudaoshi.
  const angle = sweep * spin - rebound;
  return angle * (1 - smooth(lower / 0.7));
}

export function releaseForm(pose, flight, clock, lower, reduced, rest) {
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
  // The initial separation follows the arrow. As the drawing elbow opens
  // the glove sweeps around it, then settles a little below kuchiwari.
  // A straight hand lerp would force the IK elbow down and behind the back.
  const follow = smooth(since / 0.225);
  const open = smooth((since - 0.042) / 0.214);
  const arc = Math.sin(Math.PI * follow);
  const extension = pose.stretch;
  palm.addScaledVector(pose.dir, -0.615 * follow * extension);
  palm.x += extension * (0.078 * arc * arc - 0.14 * open);
  palm.y -= extension * (0.018 * follow + 0.039 * open);
  // Press through the target with a quiet wrist. Let only the stave roll
  // about its long axis. The hand cannot follow it around the grip.
  const extend = smooth(free / 0.094) * extension;
  grip.addScaledVector(pose.dir, 0.018 * extend + 0.0038 * ring);
  grip.x -= 0.03 * extend;
  if (lower > 0) {
    rest ??= toriyumi({ scale: 1, build: 1, person: { model: load?.model?.id } });
    const feet = flight.base || pose.base || { x: pose.nock.x + 0.015, y: pose.nock.y - 1.48 };
    const base = vec(feet.x, feet.y, 0);
    palm.lerp(base.clone().add(rest.palm), lower);
    grip.lerp(base.add(rest.grip), lower);
    grip.x += 0.112 * 4 * lower * (1 - lower);
    alignment.copy(carryRotation(rest, pose.rotation, 1 - lower));
  }
  const turn = bowTurn(flight, load, free, lower);
  const rotation = alignment.clone().multiply(
    new T.Quaternion().setFromAxisAngle(upright, turn + ring * 0.019),
  );
  return {
    grip, rotation, alignment, palm, stretch, since,
    snap: ring * 0.007,
    nocked: 1 - settle,
    bodyStretch: pose.stretch * (1 - lower),
  };
}
