import { Quaternion, Vector3 } from 'three';
import type { Bone, Skeleton, BufferGeometry } from 'three';
import type { Motion } from '../contracts';
import { expressions } from './face';
import type { Expression } from './face';
import { J, Kai, Marine, Roy, Luna, digit, joints, legsAndArms } from './design';
import { TAU, clamp, mix, smooth } from './geometry';
import type { V } from './geometry';

const origin = new Vector3(...joints[J.Pelvis][1]);
const rootQ = new Quaternion();
const q = new Quaternion(),
  r = new Quaternion();
const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3(),
  d = new Vector3();
const target = new Vector3(),
  pole = new Vector3();
const reach = (x: number, y: number, z: number) => target.set(x, y, z);
const pulse = (t: number, peak: number, end: number) =>
  t < peak ? smooth(t / peak) : 1 - smooth((t - peak) / (end - peak));
const base = [
  { swing: 1.04, bounce: 0.01, twist: 0.074, offset: 0.09 },
  { swing: 1.09, bounce: 0.013, twist: 0.105, offset: 1.74 },
  { swing: 0.89, bounce: 0.0076, twist: 0.037, offset: 3.77 },
  { swing: 1.0, bounce: 0.011, twist: 0.083, offset: 4.53 },
];

/** Two-bone IK. Desired attachment and bend pole are in the upper bone's
 * parent space. The chains keep their authored lengths on every frame. */
function solve(upper: Bone, lower: Bone, end: Bone, goal: Vector3, bend: Vector3) {
  const l1 = lower.position.length(),
    l2 = end.position.length();
  a.subVectors(goal, upper.position);
  const length = clamp(a.length(), Math.abs(l1 - l2) + 0.0001, l1 + l2 - 0.0001);
  a.normalize();
  b.copy(bend).addScaledVector(a, -a.dot(bend)).normalize();
  const x = (length * length + l1 * l1 - l2 * l2) / (2 * length);
  b.multiplyScalar(Math.sqrt(Math.max(0, l1 * l1 - x * x))).addScaledVector(a, x);
  c.copy(a).multiplyScalar(length).sub(b);
  upper.quaternion.setFromUnitVectors(d.copy(lower.position).normalize(), b.normalize());
  lower.quaternion
    .setFromUnitVectors(d.copy(end.position).normalize(), c.normalize())
    .premultiply(q.copy(upper.quaternion).invert());
}

// Sample the actual sole, toe and heel silhouette in bind space. This keeps shoe
// contact correct when the toe is rolled forward or a heel skids across the ground.
function shoeProfile(geometry: BufferGeometry) {
  const points = geometry.getAttribute('position'),
    joint = geometry.getAttribute('skinIndex');
  const out: V[] = [];
  const candidates: V[] = [];
  for (let i = 0; i < points.count; i++)
    if (joint.getX(i) === J.RBoot && points.getY(i) < 0.127) {
      candidates.push([points.getX(i) + 0.181, points.getY(i) - 0.2, points.getZ(i)]);
    }
  const active = new Set<V>();
  for (const side of [-0.085, 0, 0.085])
    for (let step = -27; step <= 35; step++) {
      const angle = step * 0.05;
      const x = -Math.sin(side) * Math.cos(angle),
        y = -Math.cos(side) * Math.cos(angle),
        z = Math.sin(angle);
      let depth = -10,
        best = candidates[0];
      for (const p of candidates) {
        const h = p[0] * x + p[1] * y + p[2] * z;
        if (h > depth) {
          best = p;
          depth = h;
        }
      }
      if (!active.has(best)) {
        active.add(best);
        out.push(best);
      }
    }
  return out;
}
function heightFor(point: V, pitch: number, roll: number) {
  return point[2] * Math.sin(pitch) - Math.cos(pitch) * (Math.sin(roll) * point[0] + Math.cos(roll) * point[1]);
}

export class RigMotion {
  private last: Motion | undefined;
  private lastT = -1;
  private transition = 0;
  private readonly before: Quaternion[];
  private readonly previousPositions: Vector3[];
  private readonly previousScales: Vector3[];
  private readonly prevFace: number[];
  private readonly joints: Bone[];
  private readonly sole: V[];
  private readonly offsets = Object.fromEntries(
    [...expressions.slice(1), 'closeR', 'closeL'].map((s, i) => [s, i]),
  );
  constructor(
    private id: number,
    rig: Skeleton,
    private morph: number[],
    geometry: BufferGeometry,
  ) {
    this.sole = shoeProfile(geometry);
    this.joints = rig.bones;
    this.before = rig.bones.map((bone) => bone.quaternion.clone());
    this.previousPositions = rig.bones.map((bone) => bone.position.clone());
    this.previousScales = rig.bones.map((bone) => bone.scale.clone());
    this.prevFace = morph.slice();
  }
  private minHeight(pitch: number, roll: number) {
    if (!pitch && !roll) return 0.2;
    let lim = -Infinity;
    for (const p of this.sole) lim = Math.max(lim, heightFor(p, pitch, roll));
    return lim + 0.0006;
  }
  pose(action: Motion, time: number, strength = action === 'ride' ? 0 : 1) {
    const bones = this.joints,
      id = this.id,
      t = Math.max(0, time);
    const hips = bones[J.Pelvis],
      spine = bones[J.Spine],
      head = bones[J.Head];
    if (this.last !== action) {
      if (this.last !== undefined) {
        for (let j = 0; j < bones.length; j++) {
          this.before[j].copy(bones[j].quaternion);
          this.previousPositions[j].copy(bones[j].position);
          this.previousScales[j].copy(bones[j].scale);
        }
        for (let j = 0; j < this.morph.length; j++) this.prevFace[j] = this.morph[j];
        // A caller can seek directly into a clip. The fade only belongs at the entrance.
        this.transition = 1 - smooth(t / 0.113);
      }
      this.last = action;
      this.lastT = t;
    }
    const dt = clamp(t - this.lastT, 0, 0.13);
    this.lastT = t;
    this.transition = Math.max(0, this.transition - 9 * dt);
    const style = base[id],
      f = t * 2.85 + style.offset;
    const amplitude = action === 'ride' ? 1 : clamp(strength, 0, 1.45);
    const steering = action === 'ride' ? clamp(strength, -1, 1) : 0;
    const run = action === 'run',
      walking = action === 'walk' || run;
    const phase = (t * TAU) / (run ? 0.49 : 0.72);
    const cycle = Math.sin(phase) * style.swing,
      step = walking ? (run ? 1 : 0.6) : 0;
    const wind = pulse(t, 0.135, 0.55);
    const strike = pulse(t, 0.168, 0.483);
    let squat = 0.01 + style.bounce * (0.55 + 0.45 * Math.sin(f)) * amplitude,
      sway = 0.007 * Math.sin(f * 0.5) * amplitude;
    let tilt = 0.016 * Math.cos(f),
      lean = 0.013,
      yaw = 0.016 * Math.sin(f * 0.7);
    let nod = 0.025 * Math.cos(f * 0.81),
      glance = 0.046 * Math.sin(f * 0.46),
      roll = style.twist * 0.54 * Math.sin(f * 0.49);
    let headShock = 0;
    let feel: Expression = 'smile',
      intensity = 0;
    // A single victory beat. Idle never holds a pose or repeats a wink.
    const victoryV = id === Marine && action === 'win' ? 1 - smooth((t - 0.78) / 0.26) : 0;
    const wink = victoryV * smooth((t - 0.18) / 0.11) * (1 - smooth((t - 0.46) / 0.14));
    let hipsZ = 0,
      hipsX = 0;
    switch (action) {
      case 'idle':
        lean = 0.015 * Math.cos(f - 0.47);
        roll += id === Marine ? -0.088 : id === Luna ? 0.088 : id === Kai ? -0.027 : 0.017;
        break;
      case 'walk':
      case 'run':
        squat = (run ? 0.059 : 0.047) + (run ? 0.026 : 0.023) * Math.cos(phase * 2);
        sway = 0.022 * Math.cos(phase);
        tilt = 0.06 * Math.cos(phase);
        lean = run ? 0.248 : 0.09;
        yaw = step * 0.193 * cycle;
        nod = -lean * 0.71 + 0.027 * Math.sin(phase * 2);
        glance = -yaw * 0.71;
        headShock = 0.085 * Math.abs(cycle);
        if (run) {
          feel = 'furious';
          intensity = 0.49;
        }
        break;
      case 'turn':
        yaw = 0.38 * Math.sin(t * 6.3);
        glance = 0.36;
        tilt = -0.05;
        break;
      case 'stop':
        squat += 0.11 * wind;
        lean = -0.22 * wind;
        nod = 0.23 * wind;
        break;
      case 'jump':
        squat = -0.022 * wind;
        lean = -0.14 * wind;
        nod = -0.134 * wind;
        feel = 'laugh';
        intensity = 0.95;
        break;
      case 'land':
        squat += 0.17 * pulse(t, 0.073, 0.276);
        lean = 0.28 * pulse(t, 0.083, 0.276);
        nod = 0.18 * wind;
        headShock = 0.15 * wind;
        break;
      case 'trip':
      case 'stand': {
        const x = action === 'trip' ? smooth(t / 0.39) : 1 - smooth(t / 0.52);
        squat += 0.229 * x;
        hipsX = x * 1.368;
        nod = -0.127 * x;
        tilt = 0.047 * x;
        feel = 'hurt';
        intensity = x;
        break;
      }
      case 'slide':
        squat = 0.293;
        hipsX = -0.551;
        lean = -0.38;
        nod = 0.603;
        feel = 'furious';
        intensity = 0.68;
        break;
      case 'fall':
        lean = -0.336;
        roll = -0.14 * Math.sin(t * 13);
        nod = -0.087;
        feel = 'surprise';
        intensity = 1;
        break;
      case 'hit':
        lean = -0.58 * wind;
        nod = -0.31 * wind;
        tilt = -0.19 * wind;
        headShock = -0.22 * wind;
        feel = 'hurt';
        intensity = 0.97;
        break;
      case 'swim':
        hipsX = 1.04;
        nod = -0.75;
        tilt = 0.095 * Math.sin(t * 9.1);
        glance = 0.15 * Math.cos(t * 9.1);
        feel = 'furious';
        intensity = 0.28;
        break;
      case 'tired':
        lean = 0.38 + 0.046 * Math.sin(t * 4.7);
        nod = 0.213 * Math.sin(t * 4.7 - 0.42);
        squat = 0.097;
        feel = 'worried';
        intensity = 0.89;
        break;
      case 'ride':
        lean = 0.075;
        nod = -0.063 + 0.027 * Math.sin(t * 17);
        tilt = 0.052 * Math.sin(f * 2.1);
        squat = 0.031 + 0.005 * Math.sin(t * 17);
        glance = 0.598 * steering + (0.113 - 0.063 * Math.abs(steering)) * Math.sin(t * 1.42);
        break;
      case 'roll': {
        const breath = Math.sin(t * 5.6 + style.offset * 0.31);
        squat = 0.071 - 0.014 * breath;
        lean = -0.177 - 0.017 * breath;
        nod = -0.349 - 0.016 * Math.sin(t * 5.6 - 0.42);
        yaw = 0.071;
        tilt = 0.118 + 0.019 * breath;
        roll = -0.049 + 0.019 * breath;
        glance = 0.099;
        sway = -0.021 + 0.007 * breath;
        feel = 'laugh';
        intensity = id === Kai ? 0.54 : 0.79;
        break;
      }
      case 'punch':
        lean = 0.32 * strike;
        nod = -0.3 * strike;
        tilt = -0.086 * strike;
        yaw = 0.348 * strike;
        glance = -0.336 * strike;
        squat = 0.02 + 0.067 * strike;
        feel = 'furious';
        intensity = strike;
        break;
      case 'item':
        lean = -0.14 * wind;
        glance = -0.25;
        roll = 0.095;
        nod = -0.07;
        feel = 'laugh';
        intensity = 0.52;
        break;
      case 'open':
        squat = 0.174 * wind;
        lean = 0.446 * wind;
        nod = 0.24 * wind;
        feel = 'surprise';
        intensity = 0.7;
        break;
      case 'surprise':
      case 'scared':
        lean = -0.145;
        nod = -0.12;
        roll = 0.05 * Math.sin(f * 4);
        feel = action === 'scared' ? 'worried' : 'surprise';
        intensity = 0.97;
        if (action === 'scared') {
          squat = 0.076;
          tilt = 0.042 * Math.sin(f * 9);
        }
        break;
      case 'angry':
        squat = 0.066;
        lean = 0.15;
        nod = -0.055;
        tilt = 0.035 * Math.sin(f * 5);
        feel = 'furious';
        intensity = 0.93;
        break;
      case 'sad':
      case 'lose':
        squat = action === 'lose' ? 0.229 : 0.045;
        lean = 0.27;
        nod = 0.18 + 0.073 * Math.sin(f);
        roll = -0.096;
        feel = 'hurt';
        intensity = 0.97;
        break;
      case 'happy':
      case 'cheer':
      case 'clap':
      case 'win':
        squat = 0.011 + 0.026 * (1 - Math.cos(t * 9.6));
        lean = -0.04;
        nod = -0.06 + 0.055 * Math.sin(t * 9.6);
        roll = (id === Luna ? 0.122 : -0.076) + 0.04 * Math.cos(f);
        if (action === 'win') {
          nod -= 0.082;
          glance = -0.09;
        }
        feel = 'laugh';
        intensity = id === Kai ? 0.56 : 0.93;
        break;
    }
    hips.position.set(sway, 0.56 - squat, hipsZ);
    hips.rotation.set(hipsX, -yaw * 0.31, 0);
    spine.rotation.set(lean, yaw, tilt);
    const width = action === 'ride' ? 1 : action === 'roll' ? 1.103 : 1.047;
    spine.scale.set(width, 1, 1 + (width - 1) * 0.46);
    // Keep the foot and hand targets stable while exaggerating the silhouette.
    head.position.y = 0.301;
    head.scale.set(1.206 / Math.sqrt(width), 1.137, 1.155);
    head.rotation.set(nod, glance, roll);
    const inertial = (walking ? Math.sin(phase * 2 - 0.48) * step : 0.139 * Math.sin(f)) * amplitude;
    bones[J.Fringe].rotation.x = clamp(inertial * 0.061 - headShock, -0.114, 0.055);
    bones[J.Pony].rotation.set(
      inertial * 0.123 - headShock,
      0.081 * Math.sin(f - 0.65) + glance * 0.27,
      roll * 0.51,
    );
    bones[J.Compass].rotation.set(0.026 - 0.063 * inertial, -0.036 * inertial, tilt * 0.45);
    bones[J.Pack].rotation.x = 0.043 * inertial;
    bones[J.Satchel].rotation.z = 0.071 * inertial;
    if (id === Roy && action !== 'idle') {
      // Roll the map up against the backpack while climbing or handling a vehicle.
      const chart = bones[J.Chart];
      chart.position.set(-0.219, 0.059, -0.167);
      chart.rotation.set(-0.096, 0.934, -0.073);
    }
    for (const { s, thigh, knee, shoe, upper, elbow, hand } of legsAndArms) {
      const boot = bones[shoe];
      let x = s * 0.181,
        y = 0.2,
        z = 0,
        angle = 0,
        footRoll = 0;
      if (walking) {
        const ph = (phase / TAU + (s > 0 ? 0.5 : 0)) % 1;
        const support = run ? 0.293 : 0.5;
        const lift = ph < support ? 0 : Math.sin((Math.PI * (ph - support)) / (1 - support));
        const stride = support * (run ? 2.8 * 0.49 : 1.17 * 0.72);
        z = stride * (ph < support ? 0.5 - ph / support : smooth((ph - support) / (1 - support)) - 0.5);
        y += lift * (run ? 0.222 : 0.12);
        angle = lift * (run ? 0.65 : 0.3);
        x += s * lift * 0.014;
      } else if (action === 'roll') {
        x = s * 0.276;
        z = s > 0 ? -0.067 : 0.061;
      } else if (action === 'jump' || action === 'fall' || action === 'hit') {
        const tuck = action === 'fall' ? 0.65 : wind;
        z += s * (0.072 + 0.042 * s) * tuck;
        y += (s > 0 ? 0.142 : 0.114) * tuck;
        angle = 0.26 * tuck;
      } else if (action === 'slide') {
        y = 0.19;
        z = s > 0 ? 0.277 : 0.341;
        angle = -1.155;
        footRoll = -0.082 * s;
      } else if (action === 'trip' || action === 'stand') {
        const f = hipsX / 1.368;
        y += 0.154 * f;
        z = -0.318 * f;
        angle = 1.21 * f;
      } else if (action === 'swim') {
        y = 0.437 + 0.085 * s * Math.cos(t * 15);
        z = -0.312;
        angle = 1.6;
      } else if (action === 'lose') {
        z = -0.196;
        angle = 1.427;
        y = 0.27;
      }
      if (action !== 'swim') y = Math.max(y, this.minHeight(angle, -s * footRoll));
      target.set(x, y, z).sub(hips.position).applyQuaternion(rootQ.copy(hips.quaternion).invert());
      if (action === 'slide') pole.set(0.055 * s, 0.94, 0.23);
      else if (action === 'lose') pole.set(0.069 * s, -1, 0.35);
      else pole.set(0.19 * s, 0, 1);
      solve(bones[thigh], bones[knee], boot, target, pole);
      r.copy(hips.quaternion).multiply(bones[thigh].quaternion).multiply(bones[knee].quaternion).invert();
      boot.rotation.set(angle, 0, footRoll);
      boot.quaternion.premultiply(r);
      // Hand positions are defined in standing coordinates, then expressed in chest space.
      let hx = s * (0.331 + 0.008 * Math.sin(f)),
        hy = 0.566 + 0.014 * Math.cos(f),
        hz = 0.125;
      let out = 1,
        down = -0.8,
        behind = -0.68;
      switch (action) {
        case 'idle':
          if ((id === Kai && s > 0) || id === Luna) {
            hx = s * (id === Kai ? 0.284 : 0.266);
            hy = 0.712 + 0.007 * Math.sin(f);
            hz = id === Kai ? 0.182 : 0.139;
            down = -0.117;
            behind = -0.39;
          } else if (id === Kai || (id === Roy && s < 0)) {
            hx = s * (id === Roy ? 0.253 : 0.348);
            hy = (id === Roy ? 0.674 : 0.934) + 0.012 * Math.sin(f);
            hz = id === Kai ? 0.218 : 0.204;
            out = 0.584;
            down = -0.95;
            behind = -0.39;
          } else if (id === Marine) {
            hx = s * (0.342 + 0.013 * Math.cos(f + s));
            hy = 0.564 + 0.012 * Math.sin(f + s);
            hz = 0.114 + s * 0.027 * Math.sin(0.64 * f);
          }
          break;
        case 'walk':
        case 'run': {
          const w = -Math.cos(phase + 0.28) * s;
          hx = s * (run ? 0.25 : 0.289);
          hy = (run ? 0.757 : 0.61) + (run ? 0.109 : 0.026) * w + 0.037 * w * w;
          hz = (run ? 0.116 : 0.092) + (run ? 0.208 : 0.163) * w;
          behind = -1.36;
          break;
        }
        case 'jump':
        case 'hit':
        case 'fall':
          hx = s * 0.516;
          hy = action === 'jump' ? 1.015 : 0.952 + Math.sin(t * 17) * 0.136;
          hz = 0.11;
          down = -0.23;
          break;
        case 'slide':
          hx = s * 0.388;
          hy = 0.748;
          hz = 0.254 * s;
          break;
        case 'trip':
        case 'stand':
          hx = s * 0.308;
          hy = 0.866;
          hz = 0.27;
          break;
        case 'land':
        case 'open':
          hx = s * 0.263;
          hy = 0.705;
          hz = 0.278;
          break;
        case 'swim':
          hx = s * (0.295 + 0.15 * Math.cos(t * 9 + 1.21 * s));
          hy = 0.924 + 0.31 * Math.cos(t * 9.1) * s;
          hz = 0.207 * s * Math.sin(t * 9.1);
          break;
        case 'ride':
          hx = s * 0.201;
          hy = 0.803;
          hz = 0.288;
          break;
        case 'item':
          if (s < 0) {
            hx = -0.352;
            hy = 0.92 + 0.14 * wind;
            hz = 0.249;
          }
          break;
        case 'roll':
          if (s > 0) {
            hx = 0.498;
            hy = 1.19 + 0.018 * Math.sin(t * 5.6);
            hz = 0.158;
            out = 1;
            down = -0.13;
            behind = -0.346;
          } else {
            hx = -0.339;
            hy = 0.667;
            hz = 0.178;
          }
          break;
        case 'punch':
          hx = s < 0 ? -0.179 : 0.331;
          hy = s < 0 ? 0.866 : 0.68;
          hz = s < 0 ? 0.114 + 0.254 * strike : 0.012 - 0.068 * strike;
          break;
        case 'tired':
        case 'lose':
        case 'sad':
          hx = s * 0.268;
          hy = 0.572;
          hz = 0.172;
          break;
        case 'angry':
        case 'scared':
        case 'surprise':
          hx = s * (action === 'angry' ? 0.277 : 0.37);
          hy = 0.784;
          hz = 0.251;
          break;
        case 'clap':
          hx = s * (0.052 + 0.068 * (1 + Math.sin(t * 16)));
          hy = 0.788;
          hz = 0.271;
          break;
        case 'win':
        case 'cheer':
        case 'happy':
          if (action === 'win' && id !== Luna && s > 0) {
            hx = 0.243;
            hy = 0.677;
            hz = 0.146;
            break;
          }
          hx = s * (id === Luna ? 0.348 : 0.376);
          hy = (id === Luna ? 0.856 : 1.062) + (action === 'win' ? 0.052 : 0.114) * Math.cos(t * 9.6);
          hz = id === Luna ? 0.238 : 0.199;
          if (victoryV > 0 && s < 0) {
            hx = mix(hx, -0.392, victoryV);
            hy = mix(hy, 0.913 + 0.012 * Math.sin(f), victoryV);
            hz = mix(hz, 0.313, victoryV);
          }
          out = 0.71;
          behind = -0.21;
          break;
      }
      const arm = bones[upper],
        forearm = bones[elbow],
        palm = bones[hand];
      const raised = s > 0 && action === 'roll';
      arm.position.set(raised ? 0.226 : 0.2 * s, 0.25 + (raised ? 0.036 : 0), 0);
      palm.scale.setScalar(raised ? 1.369 : action === 'roll' ? 1.204 : action === 'ride' ? 1.034 : 1.092);
      reach(hx, hy, hz).sub(origin).sub(spine.position);
      solve(arm, forearm, palm, target, pole.set(out * s, down, behind));
      const idle = action === 'idle';
      const peace = s < 0 ? victoryV : 0;
      const resting = idle && (id === Luna || (id === Kai && s > 0));
      const casual = idle && id === Marine;
      const openHand =
        casual ||
        action === 'trip' ||
        action === 'stand' ||
        action === 'swim' ||
        action === 'clap' ||
        action === 'surprise' ||
        action === 'fall' ||
        action === 'open';
      // Absolute hand orientations are transformed back through the IK chain.
      r.copy(arm.quaternion).multiply(forearm.quaternion).invert();
      if (action === 'trip' || action === 'stand') palm.rotation.set(-0.045, 0, s * 2.971);
      else if (raised) palm.rotation.set(-2.781, -0.622, 0.642);
      else if (idle && id === Kai && s < 0) palm.rotation.set(-2.73, 0.258, -0.22);
      else if (resting) palm.rotation.set(-0.084, -2.809 * s, s * 1.049);
      else if (idle && id === Roy && s < 0) {
        palm.rotation.set(-1.476, -0.696, -0.604);
        // Match the roll's axis to the solved palm, not the unbounded IK target.
        const chart = bones[J.Chart];
        chart.rotation.set(0, 0, -Math.PI / 2);
        chart.quaternion.premultiply(palm.quaternion);
        chart.position
          .set(0, -0.049, 0.086)
          .multiplyScalar(palm.scale.x)
          .applyQuaternion(palm.quaternion)
          .add(
            a
              .copy(palm.position)
              .applyQuaternion(forearm.quaternion)
              .add(forearm.position)
              .applyQuaternion(arm.quaternion),
          )
          .add(arm.position);
      } else if (casual) palm.rotation.set(-0.18, -0.85 * s, 0.32 * s);
      else if (action === 'ride') palm.rotation.set(-1.127, -0.221 * s, 0.08 * s);
      else if (action === 'clap') palm.rotation.set(-1.431, -1.483 * s, 0.013 * s);
      else {
        palm.rotation.set(0.039 * Math.cos(f), -1.219 * s, 0.061 * s);
        r.identity();
      }
      palm.quaternion.premultiply(r);
      if (peace) {
        q.copy(palm.quaternion);
        palm.rotation.set(0.248, -0.128, -3.067);
        palm.quaternion.premultiply(r.copy(arm.quaternion).multiply(forearm.quaternion).invert());
        palm.quaternion.slerp(q, 1 - peace);
      }
      const mapGrip = idle && id === Roy && s < 0;
      const root = s < 0 ? J.RThumb : J.LThumb;
      const metacarpal = bones[root],
        tip = bones[root + 1];
      // The thumb opposes the fingers on a fist and crosses the folded ring
      // finger for Marine's V. When relaxed the thumb fans to the outside.
      if (peace) {
        a.set(mix(0.015, -0.005, peace) * s, mix(-0.032, -0.033, peace), 0.05);
        b.set(mix(-0.048, -0.049, peace) * s, mix(-0.02, -0.018, peace), mix(0.011, 0.007, peace));
      } else if (resting || openHand) {
        a.set(0.033 * s, -0.043, 0.026);
        b.set((resting ? -0.009 : 0.019) * s, -0.042, 0.012);
      } else if (mapGrip) {
        a.set(0.017 * s, 0.016, 0.055);
        b.set(-0.034 * s, -0.007, 0.048);
      } else if (action === 'ride') {
        a.set(0.021 * s, -0.027, 0.05);
        b.set(-0.037 * s, -0.019, 0.028);
      } else {
        a.set(0.015 * s, -0.032, 0.05);
        b.set(-0.048 * s, -0.02, 0.011);
      }
      d.copy(tip.position).normalize();
      metacarpal.quaternion.setFromUnitVectors(d, a.normalize());
      tip.quaternion.setFromUnitVectors(d, b.normalize()).premultiply(q.copy(metacarpal.quaternion).invert());
      for (let i = 0; i < 4; i++) {
        const { bone } = digit(s, i);
        const loosen =
          peace && i < 2
            ? mix(0.023, 0.975, peace)
            : casual
              ? 0.77 - 0.05 * i
              : openHand
                ? 0.9
                : resting
                  ? 0.81
                  : mapGrip
                    ? 0.41
                    : 0.023;
        const natural = 0.07 * (1.5 - i) * s;
        const spread = i < 2 ? mix(natural, i === 0 ? -0.367 : 0.391, peace) : natural;
        bones[bone].rotation.set(-1.135 * (1 - loosen), 0, spread * loosen);
        bones[bone + 1].rotation.x = -(1.713 + 0.016 * i) * (1 - loosen);
      }
    }
    const lidPhase = Math.cos(t * 2.195 + style.offset + 1.8);
    const blink = smooth((lidPhase - 0.982) / 0.014);
    this.morph.fill(0);
    const set = (key: Expression, v: number) => {
      if (key !== 'smile') this.morph[this.offsets[key]] = clamp(v);
    };
    set(feel, intensity);
    // Match each blink to the aperture of this expression. The mouth stays in character.
    const ratio = mix(
      1,
      (feel === 'furious' ? 1.422 : feel === 'laugh' ? 1.617 : feel === 'surprise' ? 2.11 : 1.812) / 1.812,
      intensity,
    );
    const closeR = Math.max(wink, blink);
    this.morph[this.offsets.blinkR] = closeR * ratio;
    this.morph[this.offsets.blinkL] = blink * ratio;
    // Keep the full iris under the lid through the first part of a blink.
    // Retract the whites and catchlights together before the lashes meet.
    this.morph[this.offsets.closeR] = smooth((closeR - 0.395) / 0.125);
    this.morph[this.offsets.closeL] = smooth((blink - 0.395) / 0.125);
    const at = (Math.sin(0.923 * t + style.offset) * 0.46 + 0.48 * steering) * (1 - blink) * (1 - wink);
    if (action === 'roll') set('lookUp', 0.769 * (1 - smooth(blink / 0.27)));
    set(at < 0 ? 'lookLeft' : 'lookRight', Math.abs(at));
    if (this.transition > 0) {
      const ease = smooth(this.transition);
      for (let j = 0; j < this.before.length; j++) {
        bones[j].quaternion.slerp(this.before[j], ease);
        bones[j].position.lerp(this.previousPositions[j], ease);
        bones[j].scale.lerp(this.previousScales[j], ease);
      }
      for (let j = 0; j < this.morph.length; j++) this.morph[j] = mix(this.morph[j], this.prevFace[j], ease);
    }
  }
}
