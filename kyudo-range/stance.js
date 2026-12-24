// Bone space is in metres. +X faces out of the chest and -Z toward the mato.
// Both the featured archer and each member of a tachi use this solver.
import { T, vec, clamp, smooth, lerp } from './engine.js?v=20261224r1';
import { DRAW } from './bows.js?v=20261224r1';
import { MOUTH } from './anchor.js?v=20261224r1';

const up = vec(0, 1, 0), to = vec(), normal = vec(), tmp = vec();
const lPole = vec(), rPole = vec(), wrist = vec(), axis = vec();
const wristLocal = vec(0.018, -0.044, 0.102);
const cuffOrientation = new T.Quaternion().setFromUnitVectors(wristLocal.clone().normalize(), vec(0, 0, 1));
const turnWrist = new T.Quaternion();
const hingeFrame = new T.Matrix4(), along = vec(), inside = vec(), outside = vec();

function settleSleeve(a) {
  if (!a.sleeves[1].morphTargetInfluences) return;
  along.subVectors(a.elbowR, a.shoulderR).normalize();
  inside.subVectors(a.handR, a.elbowR).normalize();
  const fold = smooth((-along.dot(inside) - 0.03) / 0.82);
  a.sleeves[1].morphTargetInfluences[0] = fold;
  a.cuffs[1].morphTargetInfluences[0] = fold;
  outside.crossVectors(inside, along).normalize();
  inside.crossVectors(along, outside);
  a.segments[2].quaternion.setFromRotationMatrix(hingeFrame.makeBasis(inside, along, outside));
}

function hinge(bone, a, b, width) {
  to.subVectors(b, a);
  bone.position.copy(a);
  bone.scale.set(width, to.length(), width);
  bone.quaternion.setFromUnitVectors(up, to.normalize());
}

// Two-link IK. Allow the shoulder blade to protract before the arm locks.
// The socket remains below the collar even when the hands are overhead.
export function elbow(base, joint, end, pole, upper, lower) {
  const span = to.subVectors(end, base).length();
  to.normalize();
  if (span > upper + lower - 0.001) base.addScaledVector(to, span - upper - lower + 0.001);
  const d = base.distanceTo(end);
  const projection = (d * d + upper * upper - lower * lower) / (2 * Math.max(d, 0.0001));
  const h = Math.sqrt(Math.max(0, upper * upper - projection * projection));
  normal.copy(pole).addScaledVector(to, -pole.dot(to)).normalize();
  joint.copy(base).addScaledVector(to, projection).addScaledVector(normal, h);
}

function footwork(a, hip, step, time, motion) {
  const stride = motion?.phase === 'enter' || motion?.phase === 'exit';
  const length = DRAW * 0.5;
  const angle = Math.PI / 6;
  const toe = 0.19 * a.scale;
  for (let i = 0; i < 2; i++) {
    const foot = a.feet[i], side = i ? 1 : -1;
    const t = smooth(2 * step - i);
    const lift = Math.sin(Math.PI * t);
    const walk = stride ? side * Math.sin(time * 7.8) : 0;
    foot.scale.setScalar(a.scale);
    foot.position.set(
      hip + 0.004,
      0.001 + (lift * 0.03 + 0.031 * Math.max(0, walk)) * a.scale,
      side * lerp(0.067, length - toe * Math.sin(angle), t) + 0.164 * walk,
    );
    foot.rotation.y = Math.PI - side * lerp(0.092, angle, t);
    foot.rotation.z = -lift * 0.056;
  }
}

export function bodyPose(a, time, turn, step, stretch, lower, hidden, motion) {
  const scale = a.scale;
  const broad = a.build * (a.female ? 0.918 : 1);
  const lift = clamp((a.handL.y / scale - 1.39) / 0.36, 0, 1);
  const draw = smooth((stretch - 0.33) / 0.67);
  const follow = motion?.since == null ? 0 : smooth(motion.since / 0.21) * (1 - smooth((lower - 0.58) / 0.42));
  const tension = clamp(motion?.tension || 0, 0, 1);
  const stretchOut = motion?.phase === 'kai' ? smooth((motion.age || 0) / 4.2) : 0;
  const breath = (0.0037 - 0.0026 * draw) * Math.sin(time * (2.38 + tension * 0.45));
  const shift = 0.018 * Math.sin(2 * Math.PI * step);
  const hip = -0.182 - 0.15 * (a.build - 1) - (a.female ? 0.008 : 0);
  const back = hip - (1 - draw) * 0.003 + breath * 0.22;
  const rise = 0.019 * lift + breath;
  const weight = shift + 0.0018 * tension * Math.sin(time * 2.11);
  a.clothing.position.set(hip, 0, 0.018 + 0.009 * draw + weight * 0.7);
  a.clothing.scale.set(a.build, scale, broad + (a.female ? 0.066 : 0));
  a.body.position.set(back, (0.078 + rise) * scale, 0.018 + 0.015 * draw + weight);
  a.body.scale.set(a.build, 0.92 * scale, broad);
  a.body.rotation.y = 0.025 * (1 - draw) + 0.022 * (1 - step);
  footwork(a, hip, step, time, motion);
  a.pants.morphTargetInfluences[0] = a.patch.morphTargetInfluences[0] = a.patchRim.morphTargetInfluences[0] = 1 - step;
  a.right.morphTargetInfluences[0] = follow * (1 - lower);

  // Monomi and kuchiwari. The eyes precede the drawing motion, then stay
  // on the target through zanshin. Keep a level neck above both shoulders.
  const look = turn * (1 - smooth((lower - 0.43) / 0.57));
  a.head.position.set(
    -0.102 - 0.028 * (1 - look),
    (MOUTH + 0.063 + (1 - draw) * (0.01 * lift + breath)) * scale + 0.063 * (1 - scale),
    0.01 + weight,
  );
  a.head.rotation.order = 'YXZ';
  a.head.rotation.y = -0.14 - (1 - look) * 1.38;
  a.head.rotation.x = -0.01 - 0.123 * (1 - look);
  a.head.visible = !hidden;
  a.tie.rotation.x = -0.08 + Math.sin(time * 3.5) * 0.029;
  a.tie.rotation.z = -0.09 + Math.sin(time * 2) * 0.033;

  // A socket follows the clavicle. The subtle lateral settling at kai
  // expresses nobiai without extending the arrow through the bow.
  for (const sign of [-1, 1]) {
    const shoulder = sign < 0 ? a.shoulderL : a.shoulderR;
    shoulder.set(0.014 + 0.023 * lift, 1.378, sign * (0.179 + 0.003 * stretchOut))
      .multiply(a.body.scale).applyQuaternion(a.body.quaternion).add(a.body.position);
  }
  const width = Math.sqrt(broad * scale);
  const reach = 0.981 + 0.019 * scale + Math.max(0, scale - 1) * (0.35 + 0.2 * lift) * (1 - draw);
  wrist.set(-0.027, -0.014, 0.046).applyQuaternion(a.left.quaternion).add(a.handL);
  // Use the freedom at the shoulder to push into the grip with a nearly
  // extended arm, rather than letting IK collapse the elbow inward.
  const span = axis.subVectors(wrist, a.shoulderL).length();
  a.shoulderL.addScaledVector(axis.normalize(),
    clamp(span - 0.498 * reach, -0.033, 0.024) * smooth((stretch - 0.67) / 0.33));
  lPole.set(-0.23 - 0.76 * draw, -0.64 + 0.42 * draw, -1.2 * (1 - draw));
  elbow(a.shoulderL, a.elbowL, wrist, lPole, 0.265 * reach, 0.237 * reach);
  hinge(a.segments[0], a.shoulderL, a.elbowL, width);
  hinge(a.segments[1], a.elbowL, wrist, width);

  // The drawing forearm and glove form a continuous lever. Orient the cuff
  // toward the elbow, rotating about the string groove under the nock.
  rPole.set(0.163 - 0.36 * draw - 0.72 * follow, -0.69 + 0.78 * draw, 1 - 0.19 * follow);
  elbow(a.shoulderR, a.elbowR, a.handR, rPole, 0.271 * reach, 0.344 * reach);
  axis.subVectors(a.elbowR, a.handR).normalize();
  const yaw = Math.atan2(axis.x, axis.z);
  const pitch = -Math.asin(clamp(axis.y, -1, 1));
  turnWrist.setFromEuler(tmpEuler.set(pitch, yaw, 0, 'YXZ')).multiply(cuffOrientation);
  a.right.quaternion.copy(turnWrist);
  tmp.copy(wristLocal).applyQuaternion(a.right.quaternion).add(a.handR);
  hinge(a.segments[2], a.shoulderR, a.elbowR, width);
  hinge(a.segments[3], a.elbowR, tmp, width);
  settleSleeve(a);
  a.left.position.copy(a.handL);
  a.right.position.copy(a.handR);
  a.right.visible = !hidden;
  a.segments[2].visible = a.segments[3].visible = !hidden;
}
const tmpEuler = new T.Euler();
