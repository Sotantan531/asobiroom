// Stone, copper and ironwork for the four courts. Every pier and monument
// belongs to a footprint in layout.js. Only the roof and tracery span paths.
import { Casting, material as M, TAU, rng, boundsOf } from './metalwork.js?v=20261223garden';
import { gardenProps, mapScale, propWalls, gate, gardenDepth } from './layout.js?v=20261223garden';
import { lantern, gateZ } from './relics.js?v=20261223garden';

const { limestone: ashlar, patina: copper, agedBrass: bronze, iron, brick } = M;
// The silhouette and windows cast the baked shadows. Cornice mouldings,
// bevels and ivy use the same ten-metre detail budget as the hedge sprigs.
class Bay extends Casting {
  trim = new Casting();
}

const frame = (x, z, axis = 'x') =>
  axis === 'x' ? (u, h, v = 0) => [x + u, h, z + v] : (u, h, v = 0) => [x - v, h, z + u];
const path = (steps, pt) => Array.from({ length: steps + 1 }, (_, i) => pt(i / steps));
const angle = (i, n) => (TAU * i) / n;

// Faceted, tapered octagonal course with cropped corners. The projection
// at its widest point is always bounded by the collision footprint.
function course(b, at, m, bottom, top, w, d, W = w, D = d) {
  const tier = (y, a, c) => {
    const r = Math.min(a, c) * 0.31;
    return [
      at(-a + r, y, -c),
      at(a - r, y, -c),
      at(a, y, -c + r),
      at(a, y, c - r),
      at(a - r, y, c),
      at(-a + r, y, c),
      at(-a, y, c - r),
      at(-a, y, -c + r),
    ];
  };
  const lo = tier(bottom, w, d),
    hi = tier(top, W, D);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    b.face(m, lo[i], hi[i], hi[j], lo[j]);
    if (i > 0 && i < 7) b.face(m, hi[0], hi[j], hi[i]);
  }
  return hi;
}

// A lobed quatrefoil with a hollow centre. All rings, spandrels and vines
// rotate on the same local basis as the supporting stonework.
function quatrefoil(b, at, u, y, d, r, m, thick) {
  const steps = r < 0.18 ? 20 : 28;
  const shape = Array.from({ length: steps }, (_, i) => {
    const a = angle(i, steps),
      size = (0.78 + 0.22 * Math.cos(a * 4)) * r;
    return at(u + size * Math.cos(a), y + size * Math.sin(a), d);
  });
  b.wire(m, shape, thick, 4, true);
}
function spindle(b, x, z, h, size, m) {
  const r = size * 0.22;
  b.turn(
    m,
    x,
    h,
    z,
    [
      [r, 0],
      [r * 0.85, size * 0.14],
      [r * 0.5, size * 0.22],
      [r * 0.88, size * 0.33],
      [0, size],
    ],
    6,
    true,
  );
  b.turn(
    bronze,
    x,
    h,
    z,
    [
      [r * 0.86, size * 0.12],
      [r * 0.95, size * 0.18],
      [r * 0.84, size * 0.22],
    ],
    6,
  );
}

// Trail leaves down from the mass above, keeping the central aperture open.
function creeper(b, at, u, y, d, len, rnd) {
  // Hanging vines can trail beside the masonry but stay above the statues.
  if (y > 1.5) len = Math.min(len, y - 1.28);
  let p = at(u, y, d - Math.sign(d) * 0.036);
  for (let i = 1; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    const x = u + Math.sin(i * 1.15) * 0.037;
    const h = y - (len * i) / 8;
    const q = at(x, h, d + Math.sin(i * 0.83) * 0.018);
    const w = side * (0.085 + 0.08 * rnd()) * (1 - 0.058 * i);
    b.face(M.bark, p, q, at(x + 0.012, h, d + 0.008));
    const tip = at(x + w, h - 0.034, d + 0.026);
    b.face(M.ivy, p, at(x + w * 0.56, h + 0.044, d + 0.008), tip);
    b.face(M.ivy, p, tip, at(x + w * 0.46, h - 0.023, d + 0.009));
    p = q;
  }
}

const spring = { thorn: 1.54, cloister: 1.52, crown: 1.66, rose: 1.7 };
function pier(b, at, x, z, R, motif) {
  const h = spring[motif],
    fluted = motif === 'cloister' || motif === 'rose';
  const shaft = fluted ? ashlar : copper;
  course(b, at, ashlar, 0, 0.155, R, R);
  course(b, at, fluted ? brick : iron, 0.155, 0.237, R * 0.96, R * 0.96, R * 0.8, R * 0.8);
  b.turn(
    shaft,
    x,
    0,
    z,
    [
      [R * 0.88, 0.237],
      [R * 0.88, 0.276],
      [R * 0.69, 0.311],
      [R * 0.64, h - 0.172],
      [R * 0.89, h - 0.09],
    ],
    10,
    true,
  );
  for (const y of [0.29, h - 0.169])
    b.trim.turn(
      bronze,
      x,
      y,
      z,
      [
        [R * 0.72, 0],
        [R * 0.78, 0.018],
        [R * 0.72, 0.038],
      ],
      10,
    );
  // The attached colonnettes meet both torus mouldings.
  for (let k = 0; k < 4; k++) {
    const a = angle(k, 4),
      r = R * 0.69;
    b.trim.turn(
      fluted ? ashlar : iron,
      x + Math.cos(a) * r,
      0,
      z + Math.sin(a) * r,
      [
        [R * 0.16, 0.29],
        [R * 0.1, h - 0.13],
      ],
      5,
    );
  }
  course(b, at, ashlar, h - 0.09, h, R * 0.77, R * 0.77, R, R);
  course(b, at, fluted ? copper : bronze, h, h + 0.065, R, R);
}
function monument(b, p, x, z, rect, rnd) {
  const at = frame(x, z, p.axis),
    a = (rect[2] - rect[0]) / 2,
    d = (rect[3] - rect[1]) / 2;
  const w = p.axis === 'z' ? d : a,
    l = p.axis === 'z' ? a : d;
  course(b, at, ashlar, 0, 0.106, w, l);
  course(b, at, brick, 0.106, 0.17, w * 0.98, l * 0.98, w * 0.8, l * 0.8);
  if (p.kind === 'obelisk') {
    course(b, at, ashlar, 0.17, 0.474, w * 0.8, l * 0.8);
    course(b, at, bronze, 0.474, 0.512, w * 0.85, l * 0.85, w * 0.74, l * 0.74);
    course(b, at, brick, 0.512, 0.592, w * 0.74, l * 0.74, w * 0.53, l * 0.53);
    course(b, at, ashlar, 0.592, 2.286, w * 0.49, l * 0.49, w * 0.27, l * 0.27);
    const rim = course(b, at, bronze, 2.286, 2.323, w * 0.31, l * 0.31, w * 0.26, l * 0.26);
    for (let i = 0; i < rim.length; i++) b.face(copper, rim[i], at(0, 2.658), rim[(i + 1) % rim.length]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const y = 0.83 + i * 0.29;
        const depth = (t) => s * (l * (0.49 - (0.22 * (t - 0.592)) / 1.694) + 0.003);
        b.trim.wire(
          bronze,
          [
            at(0, y - 0.11, depth(y - 0.11)),
            at(0.052, y, depth(y)),
            at(0, y + 0.11, depth(y + 0.11)),
            at(-0.052, y, depth(y)),
          ],
          0.012,
          4,
          true,
        );
      }
    }
    return;
  }
  // Rounded headstones with a battered arris, bevel and inset dedication
  // panel. The four plaques each have a different number of brass studs.
  const h = 0.57 + 0.17 * rnd(),
    count = 1 + Number(p.x > 7) + 2 * Number(p.z > 21);
  for (const side of [-1, 1]) {
    const z = side * l * 0.36,
      surface = z + side * 0.018;
    const inset = (t, r, d) =>
      at(-Math.cos(Math.PI * t) * (w * 0.74 - r), h + (0.16 - r) * Math.sin(Math.PI * t), d);
    const arc = path(8, (t) => inset(t, 0, z));
    const inner = path(8, (t) => inset(t, 0.023, surface));
    for (let k = 1; k < arc.length; k++) {
      const from = arc[k - 1],
        to = arc[k];
      const low = (i) => at(-Math.cos((Math.PI * i) / 8) * (w * 0.74 - 0.023), 0.17, surface);
      if (side === -1) {
        b.face(ashlar, low(k - 1), inner[k - 1], inner[k], low(k));
        b.face(ashlar, inner[k - 1], from, to, inner[k]);
        b.face(ashlar, from, inset((k - 1) / 8, 0, -z), inset(k / 8, 0, -z), to);
      } else {
        b.face(ashlar, low(k), inner[k], inner[k - 1], low(k - 1));
        b.face(ashlar, inner[k], to, from, inner[k - 1]);
      }
    }
    const u = w * 0.74;
    b.face(ashlar, at(u * side, 0.17, -z), at(u * side, h, -z), at(u * side, h, z), at(u * side, 0.17, z));
    for (const s of [-1, 1]) {
      const root = (v) => at(s * u, v, z),
        lip = (v) => at(s * (u - 0.023), v, surface);
      if (s === side) b.face(ashlar, root(0.17), root(h), lip(h), lip(0.17));
      else b.face(ashlar, lip(0.17), lip(h), root(h), root(0.17));
    }
    const atFace = (x, y, d = 0) => at(x, y, surface + side * d);
    const border = path(8, (t) => inset(t, 0.052, surface));
    b.trim.wire(copper, [atFace(-u + 0.052, 0.208, 0), ...border, atFace(u - 0.052, 0.208, 0)], 0.009, 4);
    quatrefoil(b.trim, at, 0, h - 0.073, surface + side * 0.003, 0.133, iron, 0.012);
    const diamond = (x, y, halfW, halfH) => {
      const c = atFace(x, y, 0.019),
        n = atFace(x, y + halfH),
        s = atFace(x, y - halfH),
        l = atFace(x - halfW * side, y),
        r = atFace(x + halfW * side, y);
      for (const [p, q] of [
        [n, l],
        [l, s],
        [s, r],
        [r, n],
      ])
        b.trim.face(bronze, c, p, q);
    };
    diamond(0, h - 0.073, 0.031, 0.069);
    for (let i = 0; i < count; i++) diamond((i - (count - 1) * 0.5) * 0.049, h - 0.288, 0.018, 0.024);
    for (const sign of [-1, 1]) {
      const y = h - 0.296 + sign * 0.049;
      const d = 0.159 * side;
      b.trim.face(
        iron,
        atFace(-d, y),
        atFace(d, y),
        atFace(d, y + 0.006, 0.005),
        atFace(-d, y + 0.006, 0.005),
      );
      b.trim.face(
        iron,
        atFace(-d, y + 0.006, 0.005),
        atFace(d, y + 0.006, 0.005),
        atFace(d, y + 0.012),
        atFace(-d, y + 0.012),
      );
    }
  }
  creeper(b.trim, at, -w * 0.45, h + 0.101, -l * 0.467, 0.34, rnd);
}

// True curved extrados/intrados with independently projected side faces.
// Varying the arc centre makes a shallow Tudor bow or a pointed lancet.
function archivolt(b, at, half, h, rise, rnd, ruin = false) {
  const n = 8,
    a = 1.128,
    w = 0.165;
  for (const side of [-1, 1]) {
    const arc = (t, lift, v) =>
      at(
        (side * (half + lift) * (Math.cos(a * t) - Math.cos(a))) / (1 - Math.cos(a)),
        h + ((rise + lift) * Math.sin(a * t)) / Math.sin(a),
        v,
      );
    const end = ruin ? (side < 0 ? 4 : 2) : n;
    const stone = Array.from({ length: end }, (_, j) => (j === n - 1 ? 0.164 : 0.107) + 0.016 * rnd());
    stone.push(ruin ? 0.12 : 0.165);
    const lo = (t, z) => arc(t, t < 1 ? -0.111 : -0.172, z),
      hi = (t, z) => arc(t, stone[t * n], z);
    for (let j = 0; j < end; j++) {
      const m = j === 0 || j % 3 ? ashlar : brick;
      const t = (side < 0 ? j : j + 1) / n,
        u = (side < 0 ? j + 1 : j) / n;
      b.face(m, lo(t, -w), hi(t, -w), hi(u, -w), lo(u, -w));
      b.face(m, lo(u, w), hi(u, w), hi(t, w), lo(t, w));
      b.face(m, hi(t, -w), hi(t, w), hi(u, w), hi(u, -w));
      b.face(m, lo(u, -w), lo(u, w), lo(t, w), lo(t, -w));
    }
    if (ruin) {
      const t = end / n,
        v = w * side;
      b.face(ashlar, lo(t, -v), lo(t, v), hi(t, v), hi(t, -v));
    }
    for (const v of [-w, w]) {
      b.trim.wire(
        ashlar,
        path(end, (t) => arc((t * end) / n, -0.074, v)),
        0.034,
        5,
      );
      b.trim.wire(
        copper,
        path(end, (t) => arc((t * end) / n, 0.059, v)),
        0.019,
        4,
      );
      for (let i = 0; i < 2; i++) {
        const t = Math.min(end / n - 0.041, 0.142 + 0.263 * rnd()),
          lift = 0.07 * (rnd() - 0.5);
        const u = (side * (half + lift) * (Math.cos(a * t) - Math.cos(a))) / (1 - Math.cos(a));
        const y = h + ((rise + lift) * Math.sin(a * t)) / Math.sin(a);
        creeper(b.trim, at, u, y, v * 1.13, 0.28 + 0.44 * rnd(), rnd);
      }
    }
  }
}

// A wrought frame, with the lancet carried by a branching inner rib.
function arbor(b, at, r, h, rise, gate, rnd) {
  const rib = (s, t, w, v) =>
    at(s * (r + w) * Math.cos((Math.PI * t) / 2), h + (rise + w) * Math.sin((Math.PI * t) / 2), v);
  for (const s of [-1, 1]) {
    b.wire(
      iron,
      path(10, (t) => rib(s, t, 0.085, 0)),
      0.051,
      6,
    );
    b.wire(
      iron,
      path(10, (t) => rib(s, t, -0.12, 0)),
      0.033,
      5,
    );
    b.trim.wire(
      bronze,
      path(10, (t) => rib(s, t, 0.08, -0.046)),
      0.012,
      4,
    );
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const A = (u, v) => rib(s, t + u, v, 0);
      const loop = [A(0, 0.094), A(-s * 0.052, -0.017), A(0, -0.132), A(s * 0.052, -0.017)];
      for (let j = 0; j < 4; j++) {
        const l = loop[j],
          r = loop[(j + 1) % 4];
        b.face(copper, l, r, rib(s, t, -0.017, -0.031));
        b.face(copper, r, l, rib(s, t, -0.017, 0.031));
      }
      b.trim.face(bronze, A(0, 0.162), A(0.022, 0.054), A(-0.022, 0.054));
    }
    const u = r * s;
    const [x, , z] = at(u, h);
    spindle(b, x, z, h + 0.28, 0.4, copper);
    b.trim.wire(copper, [at(u, h + 0.39), at(u * 1.06, h + 0.69), at(u * 0.99, h + 0.77)], 0.018, 4);
    const curl = path(10, (t) => {
      const a = t * Math.PI * 1.45,
        radius = (0.26 - 0.178 * t) * (gate ? 0.84 : 1);
      return at(s * (r - 0.322 + radius * Math.cos(a)), h + 0.152 + radius * Math.sin(a), -0.029);
    });
    b.trim.wire(bronze, [at(u, h + 0.051), ...curl], 0.021, 5);
    for (const v of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const t = 0.22 + rnd() * 0.27;
        creeper(
          b.trim,
          at,
          s * (r + 0.08) * Math.cos((Math.PI * t) / 2),
          h + (rise + 0.082) * Math.sin((Math.PI * t) / 2),
          v * 0.065,
          0.36 + 0.44 * rnd(),
          rnd,
        );
      }
    }
  }
  quatrefoil(b.trim, at, 0, h + rise - 0.014, -0.053, 0.209, bronze, 0.023);
  if (gate) {
    const y = h + rise - 0.35;
    b.trim.wire(iron, [at(0, h + rise - 0.074), at(0, y + 0.076)], 0.016, 4);
    // An iron teardrop points into the dark passage. Avoid using the
    // emissive colours reserved for hazards, the scanner and pickups.
    b.trim.wire(copper, [at(0, y + 0.083), at(0.072, y), at(0, y - 0.153), at(-0.072, y)], 0.022, 5, true);
  }
}

function rose(b, at, r, h, rnd) {
  // Ashlar gable with open radial tracery. Neither transparent planes nor
  // emissive faces are needed for the moving sky behind the window.
  const y = h + 2.245;
  const centre = at(0, y);
  b.ring(ashlar, ...centre, 0.889, 0.889, 0.096, 32);
  b.trim.ring(copper, ...at(0, y, -0.079), 0.883, 0.883, 0.034, 32);
  b.trim.ring(bronze, ...at(0, y, -0.052), 0.788, 0.788, 0.022, 32);
  b.ring(ashlar, ...centre, 0.259, 0.259, 0.046, 12);
  quatrefoil(b.trim, at, 0, y, -0.04, 0.223, bronze, 0.02);
  for (let j = 0; j < 12; j++) {
    const a = angle(j, 12),
      c = Math.cos(a),
      s = Math.sin(a);
    const p = (u, v, d = 0) => at(u * c - v * s, y + u * s + v * c, d);
    b.wire(ashlar, [p(0.26, 0), p(0.48, 0), p(0.68, 0.046), p(0.835, 0.204)], 0.027, 5);
    b.wire(ashlar, [p(0.48, 0), p(0.68, -0.046), p(0.835, -0.204)], 0.027, 5);
    const q = (t) => at(0.549 * Math.cos(a + t), y + 0.549 * Math.sin(a + t), 0);
    b.trim.ring(copper, ...q(Math.PI / 12), 0.106, 0.106, 0.018, 8);
    if (j % 3 === 0) b.trim.wire(bronze, [p(0.912, 0), p(1.005, 0)], 0.032, 4);
  }
  for (const s of [-1, 1]) {
    const [x, , z] = at(r * s, h);
    b.box(brick, x - 0.142, h + 0.06, z - 0.141, 0.284, 2.18, 0.282);
    b.turn(
      ashlar,
      x,
      h,
      z,
      [
        [0.215, 1.74],
        [0.212, 1.795],
        [0.24, 1.862],
        [0.238, 1.941],
      ],
      8,
      true,
    );
    b.turn(
      ashlar,
      x,
      h,
      z,
      [
        [0.211, 2.173],
        [0.269, 2.258],
        [0.225, 2.346],
      ],
      8,
      true,
    );
    spindle(b, x, z, h + 2.346, 0.864, copper);
    // Side spandrels rise from the impost and carry a peaked copper roof.
    const roof = (t, v, lift = 0) => at(s * r * (1 - t), h + 2.316 + t * 1.33 + lift, v);
    for (const v of [-1, 1]) {
      const face = v * 0.127;
      const a = s === v ? 0 : 1;
      b.face(brick, roof(a, face, -0.274), roof(a, face), roof(1 - a, face), roof(1 - a, face, -0.274));
      b.trim.wire(ashlar, [roof(0, face, -0.285), roof(1, face, -0.285)], 0.052, 6);
      b.trim.wire(copper, [roof(-0.126, face), roof(1, face)], 0.054, 4);
      b.wire(
        ashlar,
        [
          at(s * (r - 0.056), h + 0.43, face),
          at(s * (r - 0.38), h + 1.27, face),
          at(s * 0.835, h + 2.23, face),
        ],
        0.065,
        6,
      );
      b.trim.wire(ashlar, [at(s * 0.767, h + 2.803, face), roof(0.192, face, -0.29)], 0.07, 5);
      for (let i = 0; i < 4; i++) {
        const t = 0.11 + 0.11 * rnd();
        creeper(b.trim, at, s * r * (1 - t), h + 2.28 + t * 1.33, v * 0.16, 0.58 + rnd() * 0.6, rnd);
      }
    }
    b.face(copper, roof(-0.126, s * 0.16), roof(-0.126, -s * 0.16), roof(1, -s * 0.16), roof(1, s * 0.16));
    b.face(
      ashlar,
      roof(0, -s * 0.127, -0.274),
      roof(0, s * 0.127, -0.274),
      roof(1, s * 0.127, -0.274),
      roof(1, -s * 0.127, -0.274),
    );
    quatrefoil(b.trim, at, s * (r - 0.37), h + 1.947, 0, 0.225, ashlar, 0.032);
  }
  const [x, , z] = at(0, 0);
  spindle(b, x, z, h + 3.65, 0.497, bronze);
}

// Eight meridians spring from the crowns of the colonnade, leaving broad
// gaps for the moon. Broken brass beads trace the edge of the open oculus.
function canopy(b, piers) {
  const x = piers.reduce((a, v) => a + v.x, 0) / piers.length;
  const z = piers.reduce((a, v) => a + v.z, 0) / piers.length;
  const top = 4.275,
    eye = 0.857;
  for (const p of piers) {
    const x0 = p.x - x,
      z0 = p.z - z,
      l = Math.hypot(x0, z0);
    const point = (t, k = 0) => {
      const a = Math.PI * 0.5 * t;
      const d = (eye + (l - eye + k) * Math.cos(a)) / l;
      return [x + x0 * d, top - (top - 1.77) * Math.pow(1 - Math.sin(a), 0.67) + k * Math.sin(a), z + z0 * d];
    };
    b.wire(
      copper,
      path(10, (t) => point(t)),
      0.063,
      5,
    );
    b.trim.wire(
      iron,
      path(10, (t) => point(t, 0.127)),
      0.039,
      4,
    );
    for (const t of [0.15, 0.31, 0.47, 0.63, 0.79, 0.95])
      b.trim.wire(bronze, [point(t), point(t, 0.116)], 0.027, 4);
  }
  for (const [r, y, m] of [
    [eye, top, bronze],
    [eye, top + 0.109, copper],
    [eye * 0.86, top + 0.28, iron],
  ])
    (m === bronze ? b : b.trim).ring(m, x, y, z, r, r, 0.048, 24, Math.PI / 2);
  for (let j = 0; j < 16; j++) {
    const a = angle(j, 16),
      c = Math.cos(a),
      s = Math.sin(a);
    const pt = (d, h) => [x + c * d, top + h, z + s * d];
    b.trim.wire(copper, [pt(eye, 0), pt(eye, 0.131), pt(0.71, 0.299), pt(0.622, 0.381)], 0.032, 4);
    b.trim.face(
      bronze,
      pt(0.64, 0.422),
      [x + c * 0.71 + s * 0.089, top + 0.259, z + s * 0.71 - c * 0.089],
      [x + c * 0.71 - s * 0.089, top + 0.259, z + s * 0.71 + c * 0.089],
    );
  }
}

// Beyond the northern iron doors, an abandoned bell tower. Its buttresses
// stay behind the perimeter and the passage remains open all the way out.
function belfry(b, rnd) {
  const x = gate.x,
    z = gateZ + 1.517,
    at = frame(x, z);
  const cy = 3.639;
  for (const s of [-1, 1]) {
    const u = x + s * 1.231;
    b.box(brick, u - 0.341, 0, z - 0.963, 0.682, 4.801, 1.926);
    b.box(ashlar, u - 0.201, 0, z - 1.162, 0.402, 4.963, 0.23);
    for (const y of [2.19, 2.88, 4.34, 4.781]) {
      b.trim.turn(
        ashlar,
        u,
        y,
        z - 1.06,
        [
          [0.238, 0],
          [0.292, 0.058],
          [0.292, 0.139],
        ],
        4,
        true,
        Math.PI / 4,
      );
      b.trim.turn(
        copper,
        u,
        y,
        z - 1.06,
        [
          [0.298, 0.111],
          [0.302, 0.171],
        ],
        4,
        true,
        Math.PI / 4,
      );
    }
    spindle(b, u, z - 1.06, 4.944, 0.984, copper);
    b.trim.ring(iron, u, cy, z - 1.183, 0.112, 0.489, 0.031);
    b.trim.ring(bronze, u, cy, z - 1.204, 0.082, 0.415, 0.015);
    for (let i = 0; i < 4; i++)
      creeper(b.trim, at, s * (1.19 + rnd() * 0.34), 4.78 - i * 0.024, -1.192, 0.679 + rnd() * 1.18, rnd);
  }
  b.box(brick, x - 0.891, 2.675, z - 0.96, 1.782, 2.128, 1.92);
  archivolt(b, at, 0.976, 1.874, 0.825, rnd);
  b.box(ashlar, x - 1.636, 4.801, z - 1.027, 3.272, 0.176, 2.054);
  b.box(copper, x - 1.688, 4.974, z - 1.059, 3.376, 0.09, 2.118);
  const top = at(0, 7.531);
  for (const v of [-1, 1]) {
    const l = at(-1.69, 5.064, v * 1.068),
      r = at(1.69, 5.064, v * 1.068);
    const end = at(v * 1.69, 5.064, -1.068),
      start = at(v * 1.69, 5.064, 1.068);
    if (v < 0) {
      b.face(copper, l, top, r);
      b.face(iron, start, top, end);
    } else {
      b.face(copper, r, top, l);
      b.face(iron, end, top, start);
    }
    for (let j = -3; j <= 3; j++) {
      const u = j * 0.548;
      b.trim.wire(iron, [at(u, 5.064, v * 1.068), top], 0.025, 4);
    }
  }
  spindle(b, x, z, 7.448, 0.898, bronze);
  // Backlit dial with hour bars and fixed hands. Northern spire at 23:01.
  const faceZ = z - 0.988;
  const dial = (a, r, d = 0) => [x + r * Math.sin(a), cy + r * Math.cos(a), faceZ - d];
  for (let i = 0; i < 32; i++)
    b.face(M.gold, dial(0, 0), dial(angle(i, 32), 0.833), dial(angle(i + 1, 32), 0.833));
  b.ring(ashlar, x, cy, faceZ, 0.856, 0.856, 0.092, 32);
  b.ring(iron, x, cy, faceZ - 0.097, 0.839, 0.839, 0.029, 32);
  b.trim.ring(iron, x, cy, faceZ - 0.024, 0.586, 0.586, 0.011, 32);
  b.trim.ring(bronze, x, cy, faceZ - 0.041, 0.532, 0.532, 0.017, 32);
  for (let i = 0; i < 60; i++) {
    const a = angle(i, 60),
      w = i % 5 ? 0.013 : 0.031,
      r = i % 5 ? 0.716 : 0.615;
    b.face(
      iron,
      dial(a - w, r, 0.018),
      dial(a - w, 0.776, 0.018),
      dial(a + w, 0.776, 0.018),
      dial(a + w, r, 0.018),
    );
  }
  for (const [a, r, d] of [
    [angle(1, 60), 0.633, 0.072],
    [-angle(1, 12), 0.413, 0.052],
  ]) {
    const l = dial(a - 0.22, 0.207, d),
      tip = dial(a, r, d),
      f = dial(a + 0.22, 0.207, d),
      foot = dial(a, -0.151, d);
    b.face(iron, l, tip, f, foot);
  }
  b.trim.ring(iron, x, cy, faceZ - 0.09, 0.068, 0.068, 0.036, 12);
  for (const s of [-1, 1]) {
    const left = s < 0 ? x - 3.9 : x + 1.59;
    b.box(iron, left, 2.25, gateZ - 0.04, 2.31, 0.065, 0.069);
    for (let i = 0; i < 11; i++) {
      const u = left + 0.047 + i * 0.222;
      b.trim.turn(
        iron,
        u,
        2.17,
        gateZ,
        [
          [0.015, 0],
          [0.015, 0.231],
          [0.048, 0.25],
          [0, 0.389],
        ],
        4,
        true,
      );
    }
    for (let i = 0; i < 12; i++) {
      const u = 1 + rnd() * 2.92;
      creeper(b.trim, frame(x, gateZ), s * u, 2.214, -0.214, 0.119 + 0.909 * rnd(), rnd);
    }
  }
}

// Sunburst set into the paving; the long rays echo the ribs overhead.
function mosaic(b, x, z) {
  for (let i = 0; i < 32; i++) {
    const a = angle(i, 32),
      da = TAU / 32;
    const p = (t, r) => [x + r * Math.cos(a + da * t), 0.006, z + r * Math.sin(a + da * t)];
    b.face(i % 2 ? iron : brick, p(0, 2.279), p(1, 2.279), p(1, 2.424), p(0, 2.424));
    b.face(copper, p(0, 2.439), p(1, 2.439), p(1, 2.47), p(0, 2.47));
    const r = i % 4 ? (i % 2 ? 1.713 : 1.956) : 2.226;
    b.face(i % 2 ? ashlar : bronze, p(0, 1.48), p(0, r), p(-0.49, 1.48));
    b.face(i % 2 ? iron : copper, p(0.49, 1.48), p(0, r), p(0, 1.48));
  }
}

// The escape camera advances past the latch. Carry the threshold through
// the belfry and up into the mist, entirely beyond the playable perimeter.
function causeway(b) {
  const x = gate.x,
    z = gardenDepth;
  const end = gateZ + 2.48;
  b.face(M.pavement, [x - 0.893, 0, z], [x - 0.893, 0, end], [x + 0.893, 0, end], [x + 0.893, 0, z]);
  for (const s of [-1, 1]) {
    const u = x + s * 0.83;
    b.box(ashlar, u - 0.06, 0, z, 0.12, 0.084, end - z);
    b.box(bronze, u - 0.069, 0.08, z, 0.138, 0.019, end - z);
    b.box(brick, s < 0 ? x - 1.42 : x + 0.89, 0, z, 0.53, 2.12, 0.379);
  }
  for (let i = 0; i < 8; i++) {
    const h = 0.127 * i,
      at = end + 0.378 * i;
    b.box(ashlar, x - 1.17, -0.08, at, 2.34, h + 0.207, 0.378);
    b.box(copper, x - 1.014, h + 0.102, at - 0.012, 2.028, 0.019, 0.038);
  }
  for (const s of [-1, 1]) {
    const u = x + s * 1.083;
    b.wire(
      ashlar,
      [
        [u, 0.39, end],
        [u, 1.406, end + 3.024],
      ],
      0.109,
      6,
    );
    for (let i = 0; i <= 4; i++) {
      const h = 0.254 * i,
        at = end + 0.756 * i;
      b.box(brick, u - 0.078, h - 0.062, at - 0.079, 0.156, 0.579, 0.158);
      b.turn(
        ashlar,
        u,
        h + 0.513,
        at,
        [
          [0.121, 0],
          [0.127, 0.061],
          [0.099, 0.098],
          [0, 0.214],
        ],
        6,
        true,
      );
    }
  }
}

export function architecture(lamps) {
  const chunks = [],
    fine = [],
    groups = new Map(),
    dome = [];
  const rnd = rng(310476);
  function finish(b, layer = chunks) {
    if (!b.i.length) return;
    const mesh = b.build();
    if (b.trim) finish(b.trim, fine);
    layer.push({ mesh, ...boundsOf(mesh) });
  }
  for (let j = 0; j < gardenProps.length; j++) {
    const p = gardenProps[j],
      x = p.x * mapScale,
      z = p.z * mapScale;
    if (p.kind === 'pier') {
      if (!groups.has(p.arch)) groups.set(p.arch, []);
      const rec = { ...p, x, z, r: (propWalls[j][2] - propWalls[j][0]) * 0.5 };
      groups.get(p.arch).push(rec);
      if (p.motif === 'crown') dome.push(rec);
    }
    if (p.kind === 'obelisk' || p.kind === 'tomb') {
      const b = new Bay();
      monument(b, p, x, z, propWalls[j], rnd);
      finish(b);
    }
    if (p.kind === 'fountain') {
      const b = new Casting();
      mosaic(b, x, z);
      finish(b, fine);
    }
  }
  for (const group of groups.values()) {
    const { motif, axis } = group[0],
      h = spring[motif];
    const ironwork = motif === 'thorn' || motif === 'crown';
    group.sort((a, b) => a[axis] - b[axis]);
    for (const [i, p] of group.entries()) {
      const { x, z, r } = p,
        at = frame(x, z, axis),
        b = new Bay();
      pier(b, at, x, z, r, motif);
      const lit =
        motif === 'thorn' ||
        motif === 'rose' ||
        (motif === 'cloister' && (i === 0 || i === group.length - 1)) ||
        (motif === 'crown' && i === 0);
      if (lit) {
        const side = motif === 'rose' ? -0.296 : motif === 'cloister' ? (x < 7 ? -0.306 : 0.306) : -0.238;
        const [u, y, v] = at(0, h + 0.042, side);
        b.wire(iron, [at(0, h - 0.281), at(0, h + 0.011, side), at(0, h + 0.019, side * 1.31)], 0.039, 5);
        b.turn(
          copper,
          u,
          y - 0.034,
          v,
          [
            [0.063, 0],
            [0.124, 0.027],
            [0.117, 0.049],
          ],
          8,
        );
        lantern(b, u, y, v, true);
        lamps.push({ x: u, z: v, y: y + 0.278 });
      }
      if (motif === 'cloister') spindle(b, x, z, h + 0.058, 0.549, ashlar);
      finish(b);
      if (i === 0) continue;
      const prev = group[i - 1];
      const across = frame((x + prev.x) * 0.5, (z + prev.z) * 0.5, axis);
      const rspan = 0.5 * (p[axis] - prev[axis]);
      const span = new Bay();
      if (ironwork)
        arbor(span, across, rspan, h + 0.066, motif === 'thorn' ? 0.892 : 1.179, motif === 'thorn', rnd);
      else {
        const ruined = motif === 'cloister' && i === 2 && x > 7;
        archivolt(span, across, rspan - 0.083, h + 0.064, motif === 'rose' ? 1.309 : 1.029, rnd, ruined);
        if (motif === 'rose') rose(span, across, rspan, h, rnd);
      }
      finish(span);
    }
  }
  if (dome.length) {
    const b = new Bay();
    canopy(b, dome);
    finish(b);
  }
  const tower = new Bay();
  belfry(tower, rnd);
  finish(tower);
  const bridge = new Casting();
  causeway(bridge);
  finish(bridge);
  return { chunks, fine };
}
