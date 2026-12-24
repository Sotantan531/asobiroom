// SI units. This file is also imported by the match referee, without Three.js.
// A single contact point on the cheek is held as the bow is aimed. Rotating
// around the tip would slide the arrow off the cheek or through the head.
import { solveShot, TARGET, TEMPO } from './flight.js?v=20261220';

export const LENGTH = 0.995;
export { BRACE, DRAW, POWER_STROKE } from './bows.js?v=20261220';
import { DRAW, BRACE, POWER_STROKE } from './bows.js?v=20261220';
export const NOCK_X = 0.020;
export const NOCK_Y = 0.060;
export const MOUTH = 1.480;
export const STATURE = 1.68;

export function anchorAlong(dir, x = 0, floor = 0, scale = 1) {
  // Neutral arrow is parallel to -Z and touches the right cheek. Preserve
  // yagoro relative to a marked point on the shaft, even when elevating.
  const cheekToNock = 0.262;
  const nock = {
    x: x - 0.015 - dir.x * cheekToNock,
    y: floor + MOUTH * scale - dir.y * cheekToNock,
    z: -0.082 - dir.z * cheekToNock,
  };
  // Minimal rotation (-Z -> dir), in closed form. This is the same rotation
  // that Three.js applies to the whole bow and the arrow, with zero roll.
  const k = (NOCK_X * dir.x + NOCK_Y * dir.y) / (1 - dir.z);
  const grip = {
    x: nock.x - NOCK_X + (DRAW + k) * dir.x,
    y: nock.y - NOCK_Y + (DRAW + k) * dir.y,
    z: nock.z - (NOCK_X * dir.x + NOCK_Y * dir.y) + DRAW * dir.z,
  };
  const origin = {
    x: nock.x + LENGTH * dir.x,
    y: nock.y + LENGTH * dir.y,
    z: nock.z + LENGTH * dir.z,
  };
  return { grip, nock, dir, origin, stretch: 1 };
}

export function anchorAt(cfg, aim, sway, wind, charge, x = TARGET.x, floor = 0) {
  const target = { ...TARGET, x };
  let pose = anchorAlong({ x: 0, y: 0, z: -1 }, x, floor);
  // Fix the small difference in parallax between a horizontal arrow and
  // the tilted shaft. The true launch perturbation is applied on release.
  for (let i = 0; i < 5; i++) {
    const { vx, vy, vz } = solveShot(cfg, aim, wind, 1, charge, sway, pose.origin, undefined, false, target);
    const n = Math.hypot(vx, vy, vz);
    pose = anchorAlong({ x: vx / n, y: vy / n, z: vz / n }, x, floor);
  }
  return pose;
}

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

const flat = { x: 0, y: 0, z: -1 };
// [grip x, grip y, grip z, angle of arrow in plan, fraction of working draw]
export const lowered = [0.023, 0.934, -0.228, 0.07, 0];
const shomen = {
  ready: [0.209, 1.021, -0.183, -0.012, 0.15],
  raised: [0.167, 1.751, -0.196, 0.003, 0.174],
  daisan: [0.067, 1.704, -0.482, 0.051, 0.594],
};
const shamen = {
  ready: [0.151, 1.052, -0.323, 0.117, 0.284],
  raised: [0.108, 1.763, -0.394, 0.108, 0.382],
  daisan: [0.046, 1.681, -0.518, 0.069, 0.664],
  mewari: [-0.007, 1.49, -0.628, 0.011, 0.923],
};

export function atMewari(age) {
  const u = (age - TEMPO.daisan) / (TEMPO.hiki - TEMPO.daisan);
  return u >= 0.56 && u < 0.7;
}

// The referee and the renderer must agree on the shaft, even for a
// premature release during uchi or hiki. Resolve the same constraints as
// anchorAlong, this time from the moving grip instead of the fixed cheek.
export function drawAlong(cfg, phase, age, x, floor, scale = 1, anchor) {
  const side = cfg.style === 'shamen';
  const path = side ? shamen : shomen;
  if (['kai', 'flight', 'aftermath', 'review', 'result', 'menu'].includes(phase))
    return anchor || anchorAlong(flat, x, floor, scale);
  let a = lowered, b = lowered, t = 0, finish = 0, out = 0, rise = 0;
  if (phase === 'prep' || phase === 'breathe') {
    // Ashibumi is complete before taking up the string. Shamen pushes to
    // the left in yugamae. Shomen keeps the bow centred in front.
    b = path.ready;
    t = phase === 'prep' ? smooth((age / TEMPO.prep - 0.46) / 0.51) : 1;
    out = (side ? 0.033 : 0.017) * 4 * t * (1 - t);
  } else if (phase === 'uchi') {
    a = path.ready;
    b = path.raised;
    t = smooth(age / TEMPO.uchi);
    // Shoulders rotate during the lift. The fists describe an arc instead
    // of moving vertically through the space between face and chest.
    out = (side ? 0.086 : 0.079) * 4 * t * (1 - t);
  } else if (phase === 'hiki') {
    if (age <= TEMPO.daisan) {
      a = path.raised;
      b = path.daisan;
      t = smooth(age / TEMPO.daisan);
      rise = (side ? 0.003 : 0.014) * 4 * t * (1 - t);
    } else {
      const u = (age - TEMPO.daisan) / (TEMPO.hiki - TEMPO.daisan);
      if (side) {
        // A short settling at eye level. Maintain tension through it, then
        // complete the last few centimetres down to kuchiwari.
        a = path.daisan;
        b = path.mewari;
        t = smooth(u / 0.59);
        finish = smooth((u - 0.675) / 0.325);
      } else {
        a = b = path.daisan;
        finish = smooth(u);
        out = 0.017 * 4 * finish * (1 - finish);
      }
    }
  }

  const grip = {
    x: x + lerp(a[0], b[0], t) + out,
    y: floor + (lerp(a[1], b[1], t) + rise) * scale,
    z: lerp(a[2], b[2], t),
  };
  const angle = lerp(a[3], b[3], t);
  const dir = { x: -Math.sin(angle), y: 0, z: -Math.cos(angle) };
  let stretch = lerp(a[4], b[4], t);
  if (finish) {
    const end = anchor || anchorAlong(flat, x, floor, scale);
    for (const key of ['x', 'y', 'z']) {
      grip[key] = lerp(grip[key], end.grip[key], finish);
      dir[key] = lerp(dir[key], end.dir[key], finish);
    }
    const n = Math.hypot(dir.x, dir.y, dir.z);
    dir.x /= n;
    dir.y /= n;
    dir.z /= n;
    stretch = lerp(stretch, 1, finish);
  }
  const offset = NOCK_X * dir.x + NOCK_Y * dir.y;
  const draw = BRACE + POWER_STROKE * stretch;
  const k = offset / (1 - dir.z);
  const nock = {
    x: grip.x + NOCK_X - (draw + k) * dir.x,
    y: grip.y + NOCK_Y - (draw + k) * dir.y,
    z: grip.z + offset - draw * dir.z,
  };
  const origin = {
    x: nock.x + LENGTH * dir.x,
    y: nock.y + LENGTH * dir.y,
    z: nock.z + LENGTH * dir.z,
  };
  return { grip, nock, dir, stretch, origin };
}
