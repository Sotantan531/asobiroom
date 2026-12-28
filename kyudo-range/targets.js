// World coordinates use metres: shooting line z=0, arrows travel along -Z.
// Keep the target-space radius, paint, visible plane and the scoring plane
// in one place. Plane offsets are measured on the paper, not in a screenshot.
import { ENTEKI, entekiPoints } from './enteki.js?v=kyudo20261229';
export { ENTEKI, entekiPoints };

export const RANGE = 28;
export const CENTRE_HEIGHT = 0.27;
export const TILT = (5 * Math.PI) / 180;
export const FRAME_DEPTH = 0.09;
export const FRAME_WALL = 0.005;
export const KASUMI = Object.freeze([0.036, 0.036, 0.03, 0.015, 0.03, 0.033]);
export const FAN = Object.freeze({ pivot: 0.15, inner: 0.035, start: Math.PI / 9, end: (8 * Math.PI) / 9 });
export const TARGETS = Object.freeze({
  enteki: ENTEKI,
  entekiKasumi: {
    name: '遠的・霞的', range: ENTEKI.range, height: ENTEKI.height,
    radius: ENTEKI.radius, tilt: ENTEKI.tilt, bonus: 0,
    bands: Object.freeze([0.11, 0.10, 0.08, 0.04, 0.08, 0.09]),
  },
  standard: { name: '尺二・霞的', radius: 0.18, tilt: TILT, bonus: 0 },
  star: { name: '尺二・星的', radius: 0.18, black: 0.06, tilt: TILT, bonus: 0 },
  small: { name: '八寸・星的', radius: 0.12, black: 0.04, tilt: TILT, bonus: 30 },
  line: { name: '尺二・線的', radius: 0.18, tilt: TILT, line: true, bonus: 0 },
  // The 60 m zoom uses the same millimetre rulings on a full-size butt.
  entekiLine: {
    name: '遠的・線的', range: ENTEKI.range, height: ENTEKI.height,
    radius: ENTEKI.radius, tilt: ENTEKI.tilt, line: true, bonus: 0,
  },
  // Older saved practice targets stay playable. They are never selected
  // automatically in a competition.
  gold: { name: '金的', radius: 0.045, tilt: 0, bonus: 300 },
  fan: { name: '扇的', radius: 0.32, tilt: 0, bonus: 100 },
});
export const TARGET = { x: 8.85, y: CENTRE_HEIGHT, z: -RANGE, radius: TARGETS.standard.radius };

// At 60 m all three athletes in a field shoot at a single mat. A split
// line with just one active athlete still uses that team's original mat.
export const ENTEKI_LANES = 3;
export const ENTEKI_SPACING = 1.6;
export const ENTEKI_HONZA = 1.1;
export function entekiTargetX(field, lanes = ENTEKI_LANES, dual = true) {
  return dual && lanes > 0 ? (field === 0 ? 5.1 : -5.1) : 0;
}

export function entekiLaneX(lane, field, lanes = ENTEKI_LANES, team = lanes > 1) {
  const centre = entekiTargetX(field, lanes, team);
  return team ? centre + ((lanes - 1) / 2 - lane) * ENTEKI_SPACING : centre;
}

export function containsOffset(type, dx, dy) {
  if (TARGETS[type]?.range === ENTEKI.range) return entekiPoints(Math.hypot(dx, dy)) > 0;
  const r = TARGETS[type].radius;
  if (type === 'fan') {
    const py = dy + FAN.pivot;
    const distance = Math.hypot(dx, py);
    const angle = Math.atan2(py, dx);
    return distance >= FAN.inner && distance <= r && angle >= FAN.start && angle <= FAN.end;
  }
  // Include a contact exactly on the frame. Allow only floating point
  // roundoff from the world-to-paper coordinate conversion.
  return dx * dx + dy * dy <= r * r + 1e-14;
}

export function targetPoint(dx, dy, type = 'standard', center = TARGET) {
  const angle = TARGETS[type].tilt;
  return {
    x: center.x + dx,
    y: center.y + dy * Math.cos(angle),
    z: center.z - dy * Math.sin(angle),
  };
}
export function targetOffset(point, type = 'standard', center = TARGET) {
  const x = point.x - center.x;
  const y = (point.y - center.y) / Math.cos(TARGETS[type].tilt);
  return { x, y, distance: Math.hypot(x, y) };
}
export function targetContains(type, x, y, center = TARGET) {
  return containsOffset(type, x - center.x, (y - center.y) / Math.cos(TARGETS[type].tilt));
}

// Ground collision and the drawing of the deck, shai, honza and bank share
// this small survey. Distances are relative to the shooting line.
const near = { range: RANGE, height: CENTRE_HEIGHT };
const outdoor = Object.freeze({ ...near, deck: 0, edge: -3.2, ground: -0.115, tilt: 0.48, bank: -28.185 });
const indoor = Object.freeze({ ...near, deck: 0.16, edge: -2.75, ground: -0.105, tilt: 0, bank: -28.17 });
// Freestanding circular straw butt. Its woven face sits 24 mm behind
// the paper measured along the normal, with the lawn level with the shai.
const longRange = Object.freeze({
  range: ENTEKI.range, height: ENTEKI.height, deck: 0, edge: -3.2, ground: 0,
  tilt: ENTEKI.tilt, bank: -ENTEKI.range - 0.024 / Math.cos(ENTEKI.tilt),
});
export const HONZA = 2;
export const survey = (mode) => (mode === 'enteki' ? longRange : mode === 'arena' ? indoor : outdoor);
export function bankDepth(y, mode) {
  const field = survey(mode);
  return field.bank - Math.tan(field.tilt) * (y - field.height);
}
