import { shape } from './shapes.js';
import { flightSight, spiralSight } from './stairSight.js';

const TAU = Math.PI * 2, EPS = 1e-7;
const bounds = (x, z, rx, rz) => ({ x0: x - rx, x1: x + rx, z0: z - rz, z1: z + rz });

// The void in an upper gallery really is empty. Surfaces can be stacked,
// e.g. a ground-level book aisle beneath a spiral and a reading balcony.
export function terrain(map) {
  const surfaces = [], slabs = [];
  function add(d, material = 'stairs') {
    const s = { material, ...d, id: surfaces.length };
    surfaces.push(s);
    return s;
  }
  for (const f of map.floors) {
    const s = add({ ...f, ...bounds(f.x, f.z, f.w / 2, f.d / 2), kind: 'floor' }, 'stone');
    const h = f.thickness ?? 0.24;
    slabs.push(shape({ ...f, y: f.y - h, h, surface: s }));
  }
  for (const f of map.ramps || []) {
    const dx = f.x2 - f.x1, dz = f.z2 - f.z1;
    const length = Math.hypot(dx, dz), ax = dx / length, az = dz / length;
    const x = (f.x1 + f.x2) / 2, z = (f.z1 + f.z2) / 2;
    const s = add({
      ...f, ax, az, length, x, z, startX: f.x1, startZ: f.z1, kind: 'ramp',
      ...bounds(x, z, (Math.abs(dx) + Math.abs(az) * f.w) / 2, (Math.abs(dz) + Math.abs(ax) * f.w) / 2),
    });
    const h = f.thickness ?? 0.18;
    const slab = {
      x, y: (f.y1 + f.y2) / 2 - h, z, w: length, d: f.w, rot: -Math.atan2(dz, dx), h,
      surface: s, rise: (f.y2 - f.y1) / length,
    };
    if (f.steps > 1) {
      // Walk the continuous slope, but see the actual solid risers.
      slabs.push(shape({ ...slab, opaque: false }));
      flightSight(s, slabs);
    } else slabs.push(shape(slab));
  }
  for (const f of map.spirals || []) {
    const dir = Math.sign(f.arc), arc = Math.abs(f.arc), rate = (f.y2 - f.y1) / arc;
    const r = (f.inner + f.outer) / 2, d = f.outer - f.inner;
    const h = f.thickness ?? 0.18;
    if (f.steps > 1) spiralSight(f, slabs);
    // Split turns into separate supports; the same azimuth can correspond
    // to two different heights, with enough headroom to walk underneath.
    for (let a = 0; a < arc - EPS; a += TAU) {
      const span = Math.min(arc - a, TAU);
      const s = add({
        ...f, ...bounds(f.x, f.z, f.outer, f.outer), kind: 'spiral', dir, span, rate,
        start: f.start + dir * a, y1: f.y1 + rate * a, y2: f.y1 + rate * (a + span),
      });
      const count = Math.ceil(span / (Math.PI / 28));
      const da = span / count;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) * da, angle = s.start + dir * t;
        slabs.push(shape({
          x: f.x + Math.cos(angle) * r, z: f.z + Math.sin(angle) * r, y: s.y1 + rate * t - h,
          w: 2 * f.outer * Math.tan(da / 2), d, h, rise: rate / r, surface: s, opaque: !(f.steps > 1),
          rot: -angle - dir * Math.PI / 2,
        }));
      }
    }
  }
  return { surfaces, slabs };
}

export function heightAt(s, x, z, radius = 0) {
  if (x < s.x0 - EPS || x > s.x1 + EPS || z < s.z0 - EPS || z > s.z1 + EPS) return NaN;
  if (s.kind === 'floor') return s.y;
  if (s.kind === 'ramp') {
    const dx = x - s.startX, dz = z - s.startZ;
    const side = Math.abs(dx * s.az - dz * s.ax);
    if (side + radius > s.w / 2 + EPS) return NaN;
    const t = (dx * s.ax + dz * s.az) / s.length;
    return t >= -EPS && t <= 1 + EPS ? s.y1 + (s.y2 - s.y1) * t : NaN;
  }
  const dx = x - s.x, dz = z - s.z, r = Math.sqrt(dx * dx + dz * dz);
  if (r < s.inner + radius - EPS || r > s.outer - radius + EPS) return NaN;
  let a = ((Math.atan2(dz, dx) - s.start) * s.dir) % TAU;
  if (a < -EPS) a += TAU;
  return a <= s.span + EPS ? s.y1 + a * s.rate : NaN;
}

function terminal(s, y, gap) {
  if (s.kind === 'floor') return true;
  const slope = s.kind === 'spiral' ? Math.abs(s.rate) / s.inner : Math.abs(s.y2 - s.y1) / s.length;
  return Math.min(Math.abs(y - s.y1), Math.abs(y - s.y2)) <= gap * slope + 0.06;
}

// A line crossing above another stair cannot jump tracks halfway along.
// A landing is required at a change of support. gap is horizontal travel.
export function connects(a, b, y, nextY, gap) {
  if (a === b) {
    if (a.kind === 'spiral') return Math.abs(y - nextY) < 0.12 + gap * Math.abs(a.rate) / a.inner;
    return true;
  }
  if (a.kind === 'floor' && b.kind === 'floor') return Math.abs(y - nextY) <= 0.205;
  return Math.abs(y - nextY) <= 0.17 + gap * 1.65 &&
    terminal(a, y, gap) && terminal(b, nextY, gap);
}

export function materialAt(map, p, floor) {
  if (floor.kind === 'floor') {
    for (const pad of map.rugs || [])
      if (inside(p, pad)) return 'carpet';
    for (const pool of map.water || [])
      if (inside(p, pool)) return 'wet';
  }
  return floor.material || 'stone';
}

function inside(p, box) {
  return Math.abs(p.y - box.y) < 0.2 && Math.abs(p.x - box.x) <= box.w / 2 && Math.abs(p.z - box.z) <= box.d / 2;
}
