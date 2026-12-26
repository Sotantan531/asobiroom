// Reduced planar beam model. s is distance along a limb (not its height).
// The braced curvature is the reference. Integrate the bending moment/EI
// along each limb to obtain its angular compliance, then solve independently
// for the two inextensible halves of the string. Lengths are in metres.
// These are game profiles, not digitised commercial bows or measured data.
import { BRACE, POWER_STROKE, MODELS } from './bows.js?v=kyudo20261227';
import { NOCK_X, NOCK_Y } from './anchor.js?v=kyudo20261227';

export const UPPER = 1.453;
export const LOWER = 0.723;
export const HORN = 0.017; // stave length, including the ends: 2.21 m
const SEAT = 0.010;
const profiles = new Map();
const restUpper = [0, 0, 0.032, 0.071, 0.145, 0.185, 0.223, 0.263, 0.195, 0.063, -0.065];
const restLower = [0, 0, 0.108, 0.224, 0.321, 0.402, 0.398, 0.33, 0.238, 0.14, -0.042];

function section(profile, f) {
  const x = f * (profile.length - 1);
  const i = Math.min(profile.length - 2, Math.floor(x));
  return profile[i] + (profile[i + 1] - profile[i]) * (x - i);
}

function limb(model, sign) {
  const n = sign > 0 ? 64 : 32;
  const limbLength=sign>0?UPPER:LOWER;
  const extra=(model.materialLength??2.21)-2.21;
  const ds=(limbLength+extra*(sign>0?2/3:1/3))/n;
  const rest = new Float64Array(n);
  const compliance = new Float64Array(n);
  let angle = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const s = ds * (i + 0.5);
    // A stiff handle, resilient working section, taper and reinforced ends.
    const handle = Math.max(0, 1 - s / 0.27);
    const knee = Math.sin(2 * Math.PI * t) * (model.flex - 1);
    const EI = model.stiffness * (1.56 - t + 4.8 * handle ** 2 + 0.75 * t ** 9) * (1 - 2.2 * knee);
    const slope = s < 0.094 ? 0 : (1 - t) / EI;
    rest[i] = section(sign > 0 ? restUpper : restLower, t) * (1 + 2.5 * knee);
    compliance[i] = angle + 0.5 * ds * slope;
    angle += ds * slope;
  }
  const ref = { ds, n, sign, rest, compliance, length: 0 };
  // Fit the grip-to-serving brace height after the material-specific taper.
  for (let j = 0; j < 5; j++) {
    const scale = BRACE / integrate(ref, 0).z;
    for (let i = 0; i < n; i++) rest[i] *= scale;
  }
  ref.length = Math.abs(integrate(ref, 0).y - NOCK_Y);
  return ref;
}

function integrate(ref, load, out) {
  const { ds, n, sign, rest, compliance } = ref;
  let y = 0, z = 0, c = 1, s = 0;
  for (let i = 0; i < n; i++) {
    const a = rest[i] + compliance[i] * load;
    c = Math.cos(a);
    s = Math.sin(a);
    y += ds * sign * c;
    z += ds * s;
    if (out) {
      out.y[i + 1] = y;
      out.z[i + 1] = z;
      out.c[i] = c;
      out.s[i] = s * sign;
    }
  }
  // The string bears on the face of the tip, not on the centreline.
  return { x: 0, y: y - SEAT * s * sign, z: z + SEAT * c };
}

function bend(ref, mid) {
  const { n, sign, ds, length } = ref;
  const path = {
    ds, n, sign, length,
    y: new Float64Array(n + 1), z: new Float64Array(n + 1),
    c: new Float64Array(n), s: new Float64Array(n),
  };
  // The left bound allows the few microns of recovery after the serving
  // leaves the arrow. At full draw the lower limb sees the larger moment.
  let lo = -0.04, hi = sign > 0 ? 2 : 5;
  for (let j = 0; j < 23; j++) {
    const k = (lo + hi) / 2;
    const tip = integrate(ref, k);
    const delta = (tip.y - mid.y) ** 2 + (tip.z - mid.z) ** 2 + mid.x ** 2 - length ** 2;
    if (delta > 0) lo = k;
    else hi = k;
  }
  path.load = (lo + hi) / 2;
  path.tip = integrate(ref, path.load, path);
  return path;
}

export function yumiPath(model = MODELS.shiranagi, draw = 0, snap = 0, nocked = 1) {
  const key=model.beamId??model.id;
  if (!profiles.has(key)) profiles.set(key, [limb(model, 1), limb(model, -1)]);
  const [up, down] = profiles.get(key);
  const mid = { x: NOCK_X * nocked + snap, y: NOCK_Y, z: BRACE + POWER_STROKE * draw + snap * 0.5 };
  return { upper: bend(up, mid), lower: bend(down, mid), mid };
}

// Interpolate by material coordinate so that every binding, tip and bamboo
// node moves and rotates with the stave. Extrapolate the short horn past it.
export function crossSection(path, station, out = {}) {
  const p = station < 0 ? path.lower : path.upper;
  // All editable fittings use namisun material coordinates. Leave the
  // grip, rattan above it and end fittings at their actual dimensions.
  const s=Math.abs(station),limb=station<0?LOWER:UPPER;
  const extra=p.n*p.ds-limb;
  const distance=s+extra*Math.min(1,Math.max(0,(s-.24)/(limb-.34)));
  const i=Math.min(Math.floor(distance/p.ds),p.n-1);
  const t=distance/p.ds-i;
  out.y = p.y[i] + (p.y[i + 1] - p.y[i]) * t;
  out.z = p.z[i] + (p.z[i + 1] - p.z[i]) * t;
  const j = Math.min(i + 1, p.n - 1);
  const k = Math.max(i - 1, 0);
  const u = Math.min(t, 1);
  out.c = 0.5 * (p.c[i] + p.c[k] * (1 - u) + p.c[j] * u);
  out.s = 0.5 * (p.s[i] + p.s[k] * (1 - u) + p.s[j] * u);
  return out;
}

// The collision support and both mesh resolutions use the same horn stations.
// Keep the penultimate ring: at an oblique angle it touches before the cap.
const hornRings = [
  [-.037,.010,.0065],[-.034,.0105,.0074],[-.009,.0098,.0091],[-.002,.009,.0102],
  [.002,.0089,.0098],[.004,.0098,.0106],[.012,.009,.0098],[.016,.007,.0076],[HORN,.0002,.0002],
];
export function hornRows(sign, fine=true) {
  const end = sign > 0 ? UPPER : -LOWER;
  const rings = fine ? hornRings : [hornRings[0],hornRings[4],...hornRings.slice(-3)];
  return rings.map(([s,x,z])=>[end+sign*s,x,z]);
}
