// SI units. This file is also imported by the match referee, without Three.js.
// A single contact point on the cheek is held as the bow is aimed. Rotating
// around the tip would slide the arrow off the cheek or through the head.
import { solveShot, TARGET } from './flight.js?v=20261220';

export const LENGTH = 0.995;
export { BRACE, DRAW, POWER_STROKE } from './bows.js?v=20261220';
import { DRAW } from './bows.js?v=20261220';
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
