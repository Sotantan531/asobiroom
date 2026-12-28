// The two paths share the anchor and string constraints, never the key poses
// between yugamae and kai. Positions are in metres relative to the shooting
// line. Rotation about Y changes the direction of the shaft, not its length.
import { entekiYaw } from './footwork.js?v=kyudo20261229';
import { T, vec, smooth } from './engine.js?v=kyudo20261229';
import { formFor } from './shooting-profile.js?v=kyudo20261229';
import { TEMPO, ARROWS } from './flight.js?v=kyudo20261229';
import { BRACE, POWER_STROKE, launchStats } from './bows.js?v=kyudo20261229';
import { carryRotation, toriyumi, residual, carryRoll } from './toriyumi.js?v=kyudo20261229';
import { anchorAt, drawAlong } from './anchor.js?v=kyudo20261229';
export { atMewari } from './anchor.js?v=kyudo20261229';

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

export function drawPath(cfg, phase, age, x, floor, scale = 1, anchor,yaw=0) {
  const pose=poseFromAnchor(drawAlong(cfg, phase, age, x, floor, scale, anchor,yaw));
  pose.yaw=yaw;
  pose.shooting=cfg.shooting;
  pose.bowSize=cfg.bowSize;
  return pose;
}

export function shootingForm(cfg, state, age, x, floor, aim, sway, wind, charge, targetX=x) {
  const anchor = state === 'kai' || (state === 'hiki' && age > TEMPO.daisan)
    ? anchorAt(cfg, aim, sway, wind, charge, x, floor, targetX)
    : undefined;
  const pose = drawPath(cfg, state, age, x, floor, 1, anchor, entekiYaw(x,targetX));
  pose.base = { x, y: floor };
  pose.load = launchStats(cfg, ARROWS[cfg.arrow] || ARROWS.dural, pose.stretch);
  return pose;
}

// Also accept a plain shared referee anchor from a replay/remote client.
export function carryForm(pose) {
  return pose.rotation?.isQuaternion ? pose : {...pose,...poseFromAnchor(pose)};
}

// The legacy torque control uses PI as its unit of effort. A full yugaeri
// brings the string around the outside of the forearm. Bound it by the
// tangent to the sleeve-side wrist, not by an arbitrary half revolution.
// Coordinates in the grip frame, metres. The outer envelope includes the
// variation in elbow position with different builds and target elevations.
const forearmAngle = -0.50;
const outside = 0.047 + 0.027 * Math.cos(forearmAngle) + 0.046 * Math.sin(forearmAngle);
const stop = 2 * Math.PI + forearmAngle - Math.asin(outside / BRACE);
function bowTurn(flight, load, free, lower, f) {
  free=Math.max(0,free-.015*Math.max(0,f.delay));
  const effort = Math.max(0, (flight.turn ?? Math.PI) / Math.PI);
  // Tip motion and the in-hand catch follow the outside of the forearm.
  // A slightly different release impulse follows from each actual launch.
  const variation = .024*Math.sin(3.7*(flight.shot?.vy||0)+9*(flight.shot?.vx||0));
  const duration = Math.max(.082,(1-.22*f.rotationSpeed-.065*f.rotation+.12*f.inertia+.07*f.delay-.09*f.heel+.06*f.pinky+variation)*Math.max(0.067, flight.snap ?? 0.105)
    * Math.sqrt((load?.model?.weightKg ?? 0.58) / 0.58) / Math.sqrt(Math.max(0.55, effort)));
  const sweep = Math.min(stop, effort * (stop-.54*Math.max(0,f.rotationSpeed*-.17-f.rotation-.22*f.heel+.13*f.pinky)+.31*Math.max(0,f.rotation)));
  // The restoring torque peaks early. Friction bleeds off the angular
  // velocity before settling against the outside of the arm.
  const t = Math.min(1, free / duration);
  const spin = t * t * (6 + t * (3 * t - 8));
  const caught = smooth((effort - 0.95) / 0.05);
  const rebound = 0.034 * caught * smooth((free - duration) / 0.042);
  // The bow is caught outside the arm. Unwind along the short arc.
  const overshoot=Math.max(0,free-duration);
  const angle = sweep * spin - rebound*(1+.28*f.inertia)*(1+.5*Math.sin(65*overshoot)*Math.exp(-14*overshoot));
  const recover = smooth(lower / .88);
  return angle - recover * (angle - 2*Math.PI*Math.round(angle/(2*Math.PI)));
}

export function releaseForm(pose, flight, clock, lower, reduced, rest) {
  const since = Math.max(0, clock - flight.releasedAt);
  const load = pose.load;
  const f = formFor(pose);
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
  const impulse = (load?.recoil ?? 1) * (1 - lower)*(1+.29*f.recoil);
  const ring = reduced ? 0 : impulse * Math.sin(2 * Math.PI * (load?.frequency ?? 25) * free)
    * Math.exp(-(load?.damping ?? 14) * (1+.37*f.damp)*free);
  const grip = pose.grip.clone();
  const palm = pose.nock.clone();
  const alignment = pose.rotation.clone();
  // The initial separation follows the arrow. As the drawing elbow opens
  // the glove sweeps around it, then settles a little below kuchiwari.
  // A straight hand lerp would force the IK elbow down and behind the back.
  const follow = releaseProgress(f,since);
  const open = smooth((since - 0.042) / (0.214-.041*f.follow-.024*f.snap));
  const arc = Math.sin(Math.PI * follow);
  const extension = pose.stretch;
  const distance = Math.min(.657,.615+.032*f.travel+.016*f.finishWidth+.014*f.expand
    + .08*Math.min(0,f.release) - .26*Math.min(0,f.release)**2 + .024*Math.max(0,f.release));
  palm.addScaledVector(pose.dir, -distance * follow * extension);
  palm.x += extension * ((.078+.027*f.trail) * arc * arc - (.14+.029*f.spread) * open);
  palm.y -= extension * (0.018 * follow + (0.039-.063*f.finishHeight-.039*f.direction) * open-.024*arc*arc*f.direction);
  // Press through the target with a quiet wrist. Let only the stave roll
  // about its long axis. The hand cannot follow it around the grip.
  const extend = smooth(free / 0.094) * extension;
  grip.addScaledVector(pose.dir, (.018+.008*f.expand+.009*f.finishPush)*extend + .0038*ring);
  grip.x -= 0.03 * extend;
  if (lower > 0) {
    rest ??= toriyumi({ scale: 1, build: 1, person: { model: load?.model?.id, bowSize:pose.bowSize } });
    const feet = flight.base || pose.base || { x: pose.nock.x + 0.015, y: pose.nock.y - 1.48 };
    const base = vec(feet.x, feet.y, 0);
    palm.lerp(base.clone().add(rest.palm), lower);
    grip.lerp(base.add(rest.grip), lower);
    grip.x += 0.112 * 4 * lower * (1 - lower);
    alignment.copy(carryRotation(rest, pose.rotation, 1 - lower));
  }
  const turn = bowTurn(flight, load, free, lower, f);
  const tilt = .115*f.bowTilt*settle*(1-lower);
  alignment.multiply(new T.Quaternion().setFromAxisAngle(forward,tilt));
  const rotation = alignment.clone().multiply(
    new T.Quaternion().setFromAxisAngle(upright, turn + ring * 0.019),
  );
  if (lower && rest) {
    const roll=residual(pose,flight.turn);
    const catchAtHip=smooth((lower-.62)/.38);
    rotation.slerp(carryRoll(rest,roll),catchAtHip);
  }
  return {
    grip, rotation, alignment, palm, stretch, since,
    slide: (.006+.005*f.slip-.001*f.pinky)*settle*(1-lower),
    snap: ring * 0.007,
    nocked: 1 - settle,
    bodyStretch: pose.stretch * (1 - lower),
  };
}

export function releaseProgress(f,seconds) {
  const t=Math.min(1,Math.max(0,seconds/(.225-.039*f.releaseSpeed-.018*f.snap)));
  return smooth(t+.22*f.snap*t*(1-t));
}
