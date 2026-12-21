// Two-link solutions keep the soles planted during each stance. Distance
// follows the retreat script, not frame count. Root twist leads the shoulders
// and finally the neck; the eyes stay fixed for the first .45 s of exposure.
import { add, sub, mul, dot, cross, unit, point, combine, frame, clamp, mix, smooth } from './forms.js?v=20261220';
import { RETREAT } from './rules.js?v=20261220';
import { upperLeg, shin, upperArm, lowerArm, sole } from './wardrobe.js?v=20261220';

function limb(a, b, front) {
  const y = unit(sub(a, b)),
    x = unit(cross(y, front)),
    z = unit(cross(x, y));
  return [...x, ...y, ...z, ...a];
}
function knee(hip, ankle, front) {
  const v = sub(ankle, hip),
    length = Math.hypot(...v),
    d = mul(v, 1 / length);
  const pole = unit(sub(front, mul(d, dot(front, d))));
  const t = (length * length + upperLeg * upperLeg - shin * shin) / (2 * length);
  return add(add(hip, mul(d, t)), mul(pole, Math.sqrt(Math.max(0, upperLeg * upperLeg - t * t))));
}
const step = 0.82,
  contact = 0.295;
function turn(t, direction) {
  return direction * Math.PI * smooth((t * (RETREAT.duration - RETREAT.stare)) / RETREAT.turn);
}
// By the chair and trunk there is more room beside the panelled wall.
// Shift weight across the runner towards the opposite wall at the bookcase.
// This is purely lateral. The original distances along the passage stay fixed.
function aisle(d, travel, direction) {
  const start = travel === 6 ? 0.164 : travel === 5 ? -0.097 : -0.129;
  const end = travel === 6 ? -0.14 : travel === 5 ? 0.154 : 0;
  return -direction * mix(start, end, smooth((d / travel - 0.25) * 2.1));
}
function footprint(d, travel, side, direction) {
  const progress = clamp(d / travel);
  // Inverse smoothstep, so the planted foot keeps its original heading.
  const yaw = turn(0.5 - Math.sin(Math.asin(1 - 2 * progress) / 3), direction);
  const p = point(frame([aisle(d, travel, direction), sole, -d], yaw), [side * 0.126, 0, 0.027 * side]);
  return { p, yaw };
}
export function stride(d, travel, side, direction) {
  const k = d / step,
    offset = side < 0 ? 0 : 1;
  const j = Math.floor((k - offset) / 2) * 2 + offset;
  const x0 = clamp(j * step, 0, travel),
    x1 = Math.min(travel, (j + 2) * step);
  const next = footprint(x1, travel, side, direction),
    last = footprint(x0, travel, side, direction);
  // The last step is often much shorter than a full stride. Its two
  // support intervals must not eat into the entire swing phase.
  const span = x1 - x0,
    land = Math.min(contact * step, span * 0.21),
    leave = j < 0 ? 0 : land;
  const t = clamp((d - x0 - leave) / Math.max(0.00001, span - leave - land));
  const a = smooth(t),
    lift = Math.sin(t * Math.PI) * smooth(span / 0.72);
  const p = last.p.map((x, k) => mix(x, next.p[k], a));
  p[1] += lift * (0.175 + 0.095 * Math.cos(Math.PI * t));
  return {
    p,
    yaw: mix(last.yaw, next.yaw, a),
    pitch: 0.62 * lift * Math.cos(Math.PI * t),
    planted: !t || t === 1,
  };
}
export function pose({
  age = 0,
  travel = 5,
  direction = 1,
  poster = false,
  attack = 0,
  shake = 1,
  reach = 0,
} = {}) {
  const turnTime = Math.max(0, age - RETREAT.stare);
  const t = clamp(turnTime / (RETREAT.duration - RETREAT.stare));
  const d = travel * smooth(t),
    stepAngle = (d * Math.PI) / step;
  const run = smooth(t * 6) * (1 - smooth((t - 0.88) / 0.12));
  const weight = Math.cos(stepAngle) * run;
  const startle = shake * Math.sin(clamp(age / RETREAT.stare) * Math.PI);
  const yaw = turn(t, direction);
  const feet = [-1, 1].map((side) => stride(d, travel, side, direction));
  const hipsX = -0.039 * weight + (poster || attack ? 0 : aisle(d, travel, direction));
  let y = 0.913 - 0.024 * startle + run * (0.014 * Math.cos(2 * stepAngle) - 0.041);
  const hips = [-1, 1].map((side) => point(frame([hipsX, y, -d], yaw), [side * 0.106, 0, 0]));
  // Compress into the transfer, keeping both bones at their actual length.
  for (let j = 0; j < 2; j++) {
    const p = feet[j].p,
      h = hips[j];
    const reachY = Math.sqrt(
      Math.max(0, (upperLeg + shin - 0.004) ** 2 - (p[0] - h[0]) ** 2 - (p[2] - h[2]) ** 2),
    );
    y = Math.min(y, p[1] + reachY);
  }
  const shoulderYaw = turn(t - 0.018, direction) - 0.113 * weight;
  const pitch = (poster ? 0.121 : 0.072) + 0.17 * run + 0.054 * startle + attack * 0.17;
  const torso = frame([hipsX, y, -d], shoulderYaw, pitch, 0.058 * weight - 0.047 * direction * (1 - run));
  const neckYaw = turn(t - 0.06, direction) - shoulderYaw;
  const neck = frame(
    [0.009, 1.171, 0.042],
    neckYaw + (poster ? -0.19 : 0) + 0.059 * weight,
    -pitch + (poster ? 0.083 : 0.091) + 0.062 * startle - 0.13 * attack,
    -0.117 * direction - 0.116 * startle + 0.064 * weight + 0.067 * attack,
  );
  const head = combine(torso, neck);
  const limbs = [];
  // Gather the forearms against the narrow waist to pivot through the
  // gap by the chair. The running arm swing starts once clear of the wall.
  const gather = smooth((age - 0.401) / 0.128) * (1 - smooth((age - 0.774) / 0.16));
  const cycle = run * smooth((age - 0.751) / 0.19);
  for (let j = 0; j < 2; j++) {
    const s = j ? 1 : -1,
      foot = feet[j],
      hip = hips[j];
    hip[1] = y;
    const twist = mix(yaw, foot.yaw, 0.38),
      front = [Math.sin(twist), 0, Math.cos(twist)];
    const joint = knee(hip, foot.p, front);
    const lifting = reach * (j ? 1 : 0.12);
    const swinging = s * cycle * Math.cos(stepAngle);
    const shoulder = combine(
      torso,
      frame(
        [s * 0.277, 0.667 - (j ? 0 : 0.036), 0.041],
        -0.019 * s,
        -0.164 * lifting + 0.018 + swinging * 0.49 - 0.75 * attack - 0.12 * startle - gather * 0.086,
        s * (0.108 + 0.019 * startle + 0.037 * cycle + 0.327 * lifting),
      ),
    );
    const elbow = combine(
      shoulder,
      frame(
        [0, -upperArm, 0],
        0,
        -0.18 - 0.37 * cycle - 1.86 * lifting - 0.18 * startle - attack * 0.51,
        -s * (0.137 + 0.012 * cycle),
      ),
    );
    const wrist = combine(
      elbow,
      frame([0, -lowerArm, 0], s * 0.58, -0.033 + 0.17 * startle - 1.34 * lifting, -s * (0.088 + 0.08 * lifting)),
    );
    limbs.push({
      hip: limb(hip, joint, front),
      calf: limb(joint, foot.p, front),
      boot: frame(foot.p, foot.yaw, foot.pitch),
      shoulder,
      elbow,
      wrist,
    });
  }
  return { head, torso, limbs, feet, d };
}
export function actor(objects, meshes, root, options, detail = false) {
  const rig = pose(options);
  function attach(mesh, matrix) {
    objects.push({ mesh, matrix: combine(root, matrix), actor: true });
  }
  attach(detail ? meshes.close : meshes.far, rig.head);
  attach(meshes.torso, rig.torso);
  for (let j = 0; j < 2; j++) {
    const leg = rig.limbs[j];
    attach(meshes.hands[j], leg.wrist);
    attach(meshes.forearm, leg.elbow);
    attach(meshes.arm, leg.shoulder);
    attach(meshes.hip, leg.hip);
    attach(meshes.calf, leg.calf);
    attach(meshes.boot, leg.boot);
  }
  return rig;
}
