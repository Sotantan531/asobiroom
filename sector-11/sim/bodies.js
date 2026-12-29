import { PLAYER, STATUE } from './tuning.js';
import { overlaps } from './shapes.js';

// The garden's extended sleeves and hands do not fit in its torso cylinder.
// Bound exactly the protruding vertices of both author-provided LODs. The
// mesh coverage assertion lives in ops/sector-11/sim/terrain.mjs.
function limb(x, z, bottom, top, r) {
  return { x, z, y: bottom - r, height: top - bottom + 2 * r, r };
}
export const LIMBS = [
  [],
  [
    limb(-0.334, -0.264, 0.90, 1.32, 0.217), limb(-0.212, -0.542, 1.23, 1.35, 0.121),
    limb(0.29, -0.29, 0.92, 1.34, 0.203), limb(0.156, -0.551, 1.20, 1.34, 0.135),
  ],
  [limb(-0.43, -0.073, 0.95, 1.20, 0.093), limb(0.386, -0.162, 1.06, 1.30, 0.121)],
  [
    limb(-0.38, -0.258, 0.91, 1.36, 0.203), limb(-0.319, -0.543, 1.25, 1.41, 0.110),
    limb(0.383, -0.177, 1.06, 1.23, 0.09),
  ],
];

export function clearGesture(space, p) {
  if (!p.pose) return true;
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  for (const b of LIMBS[p.pose])
    if (space.collision(p.x + c * b.x - s * b.z, p.y + b.y, p.z + s * b.x + c * b.z, b)) return false;
  return true;
}

// Dynamic machinery never moves an actor. It must wait until the body,
// including an outstretched hand, has left the swept region.
export function obstructs(o, p) {
  const body = p.pose == null ? PLAYER : STATUE;
  if (overlaps(o, p.x, p.y, p.z, body.r, body.height)) return true;
  if (!p.pose) return false;
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  for (const b of LIMBS[p.pose])
    if (overlaps(o, p.x + c * b.x - s * b.z, p.y + b.y, p.z + s * b.x + c * b.z, b.r, b.height)) return true;
  return false;
}
function extent(p, nx, nz) {
  let reach = STATUE.r;
  if (!p.pose) return reach;
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const x = c * nx + s * nz, z = c * nz - s * nx;
  for (const b of LIMBS[p.pose]) reach = Math.max(reach, b.r + x * b.x + z * b.z);
  return reach;
}
export function separated(a, b) {
  if (Math.abs(a.y - b.y) >= STATUE.height) return true;
  const x = b.x - a.x, z = b.z - a.z;
  const d = Math.hypot(x, z);
  if (d >= 1.56) return true;
  if (d < STATUE.r * 2) return false;
  return d >= extent(a, x / d, z / d) + extent(b, -x / d, -z / d);
}
