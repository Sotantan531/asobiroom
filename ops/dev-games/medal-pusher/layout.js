// Positions in table units, +z toward the player, +y up. The mesh and rigid
// body builders both consume the same cutout layout, including the low lip.
export const R = 0.215,
  T = 0.075,
  MAX = 220,
  BALL = 0.33,
  TIME_STEP = 1 / 90;
export const PUSH_PERIOD = 3.8,
  travel = 0.98;
export const pushPosition = (t) => travel * (0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / PUSH_PERIOD));
export const rampStart = -0.405,
  rampEnd = 0.72,
  rampSlope = 0.38,
  rampAngle = Math.atan(rampSlope);
export const surface = (z) => 0.65 - rampSlope * (z - rampStart);
export const checkerZ = 0.13,
  checkerHalfZ = 0.35,
  checkerHalfX = 0.45,
  checkerCenters = [-1.4, 0, 1.4];
export const railSeconds = 0.62,
  cooldown = 0.08,
  speed = 2.65,
  leftToStart = 300;
export const rails = [-1, 1].map((s) => [
  [s * 3.05, 1.98, 2.45],
  [s * 3.05, 1.72, 0.2],
  [s * 2.86, 1.49, -1.48],
  [s * 2.49, 1.29, -1.67],
]);
export function direction(i, angle) {
  const yaw = (angle * Math.PI) / 180;
  return { x: (i ? -1 : 1) * Math.cos(yaw), z: Math.sin(yaw) };
}
export function nozzle(i, angle) {
  const [x, y, z] = rails[i][3],
    d = direction(i, angle);
  return { x: x + d.x * 0.43, y: y - 0.04, z: z + d.z * 0.43 };
}
export function launch(i, angle) {
  const p = nozzle(i, angle),
    d = direction(i, angle);
  return { x: p.x, y: p.y + 0.075, z: p.z, vx: d.x * speed, vy: -0.22, vz: d.z * speed };
}
export const fences = [-1, 1].map((s) => [
  [s * 2.27, 0.39, 1.82],
  [s * 0.94, 0.39, 2.57],
]);
const fixed = [],
  sliding = [];
function still(x, y, z, w, h, d, finish, yaw = 0) {
  fixed.push({ x, y, z, w, h, d, finish, yaw });
}
function aboard(x, y, z, w, h, d, finish, tilt = 0) {
  sliding.push({ x, y, z, w, h, d, finish, tilt });
}
still(0, -0.12, 0.75, 4.92, 0.24, 3.85, 'deck');
still(0, 0.93, -4, 5.7, 0.65, 0.25, 'wall');
for (const side of [-1, 1]) {
  still(side * 2.75, 0.94, -2.17, 0.18, 0.58, 3.78, 'wall');
  still(side * 2.85, 0.28, 0.83, 0.14, 0.68, 3.9, 'wall');
}
aboard(0, 0.53, -2.13, 5.22, 0.24, 3.45, 'deck');
function ramp(x0, x1, z0, z1) {
  const z = (z0 + z1) / 2;
  aboard(
    (x0 + x1) / 2,
    surface(z) - 0.04 * Math.cos(rampAngle),
    z - 0.04 * Math.sin(rampAngle),
    x1 - x0,
    0.08,
    (z1 - z0) / Math.cos(rampAngle),
    'slope',
    rampAngle,
  );
}
const rear = checkerZ - checkerHalfZ,
  front = checkerZ + checkerHalfZ;
ramp(-2.61, 2.61, rampStart, rear);
ramp(-2.61, 2.61, front, rampEnd);
let edge = -2.61;
for (const x of checkerCenters) {
  ramp(edge, x - checkerHalfX, rear, front);
  edge = x + checkerHalfX;
}
ramp(edge, 2.61, rear, front);
aboard(0, 0.119, rampEnd - 0.035, 4.88, 0.218, 0.12, 'nose');
const bridge = fixed.length;
still(0, 0.666, -3.36, 5.2, 0.032, 1.1, 'deck');
still(0, 0.82, -3.85, 5.2, 0.29, 0.12, 'wall');
for (const [[ax, y, az], [bx, , bz]] of fences) {
  const dx = bx - ax,
    dz = bz - az;
  still((ax + bx) / 2, y, (az + bz) / 2, 0.085, 0.16, Math.sqrt(dx * dx + dz * dz), 'glass', Math.atan2(dx, dz));
}
export const panels = { fixed, sliding, bridge };

// The sweep is in carriage space, so the pocket follows the plate even if a
// chip moves between two different holes in world space in a single tick.
export function pocket(prev, p, vy, oldZ, z) {
  const local = p.z - z,
    oldLocal = prev.prevZ - oldZ;
  const before = prev.prevY - surface(oldLocal),
    height = p.y - surface(local);
  if (before >= -0.055 && height < -0.055 && vy < -0.025) {
    const t = Math.min(1, Math.max(0, (before + 0.055) / Math.max(0.00001, before - height)));
    const hitZ = oldLocal + (local - oldLocal) * t,
      hitX = prev.prevX + (p.x - prev.prevX) * t;
    if (Math.abs(hitZ - checkerZ) < checkerHalfZ - 0.015) {
      const index = checkerCenters.findIndex((x) => Math.abs(hitX - x) < checkerHalfX - 0.015);
      if (index >= 0) return index;
    }
  }
  if (height < -0.015 && height > -0.15 && Math.abs(local - checkerZ) < checkerHalfZ - 0.1)
    return checkerCenters.findIndex((x) => Math.abs(p.x - x) < checkerHalfX - 0.11);
  return -1;
}
export function exitAt(p, ball = false) {
  if (p.y >= -0.82 && p.z <= 4.1 && Math.abs(p.x) <= (ball ? 3.7 : 3.6)) return null;
  return p.z > 2.48 && Math.abs(p.x) < 2.56 ? 'tray' : 'side';
}
