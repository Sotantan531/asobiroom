// Presentation only. Local +X is forward, -Z is the archer's left.
// The launch solution stays independent of hands and equipment in transit.
import { T, smooth, vec } from './engine.js?v=kyudo20261227';
import { bowFor } from './bows.js?v=kyudo20261227';
import { UPPER, HORN, crossSection, yumiPath } from './yumi.js?v=kyudo20261227';
import { LENGTH } from './anchor.js?v=kyudo20261227';
import { hipX } from './footwork.js?v=kyudo20261227';

const up = vec(0, 1, 0);
const left = vec(0, 0, -1);
const horns = new Map();
const tail = LENGTH - 0.095;

// Use the actual horn of the braced bow, including its reflex. Its chord
// is neither the length of the stave nor the axis of the leather grip.
export function toriyumi(actor) {
  const model = bowFor(actor.person || {});
  const { scale, build, female } = actor;
  const held = actor.carryPose;
  if (held && held.model === model && held.scale === scale && held.build === build && held.female === female)
    return held;
  if (!horns.has(model)) horns.set(model, crossSection(yumiPath(model, 0, 0, 0), UPPER + HORN));
  const { y, z } = horns.get(model);
  const grip = vec(hipX(actor) + 0.125, 0.941 * scale, -(0.184 * build + 0.04));
  const palm = grip.clone();
  palm.z *= -1;
  const drop = grip.y - 0.10;
  const forward = Math.sqrt(y * y + z * z - drop * drop - grip.z * grip.z);
  const tip = vec(grip.x + forward, 0.10, 0);
  const chord = tip.clone().sub(grip).normalize();
  const normal = vec().crossVectors(chord, left).normalize();
  const string = vec().crossVectors(normal, chord);
  const rotation = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(normal, chord, string))
    .multiply(new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), -Math.atan2(z, y)));
  const dir = tip.clone().sub(palm).normalize();
  // Hold near the point with the feathers trailing behind the hip.
  // The arrow and the upper limb converge at the urahazu in projection.
  const nock = palm.clone().addScaledVector(dir, -tail);
  const lift = new T.Quaternion().setFromUnitVectors(up.clone().applyQuaternion(rotation), up);
  const upright = lift.clone().multiply(rotation);
  actor.carryPose = {
    scale, build, female, model, grip, palm, rotation, alignment: rotation, dir, nock, lift, upright,
    turn: 0, stretch: 0, lower: 0, bodyStretch: 0, carry: 1,
  };
  return actor.carryPose;
}

// Swing the long limb up in front before rolling the string in. A direct
// slerp between the two grip frames can sweep the horn through the body.
export function carryRotation(rest, goal, raised) {
  const lift = new T.Quaternion().slerp(rest.lift, raised).multiply(rest.rotation);
  const roll = rest.upright.clone().invert().multiply(goal);
  return lift.multiply(new T.Quaternion().slerp(roll, smooth((raised - 0.3) / 0.7)));
}
