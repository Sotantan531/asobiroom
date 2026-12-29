// The structural meshes use the same rectangles as the navigation graph.
// Foliage overhangs, paving and filigree are cosmetic; they add no blockers.
import {
  walls,
  originalHedges,
  gardenProps,
  propWalls,
  hedgeHeight,
  outerHeight,
  gateLeftX,
  gateRightX,
  mapScale,
  baseDepth,
  gate,
} from './layout.js?v=20261223garden';
import { Casting, material as M, rng, TAU, boundsOf } from './metalwork.js?v=20261223garden';
import { lantern, gateZ, gateHalf } from './relics.js?v=20261223garden';
import { architecture } from './garden-architecture.js?v=20261223garden';

function hedge(b, rect, random) {
  const [x, z, X, Z] = rect,
    h = hedgeHeight;
  // A narrow masonry curb, long sides, clipped corners, uneven shoulders.
  b.box(M.limestone, x, 0, z, X - x, 0.073, Z - z);
  const corners = (d, c, y) => [
    [x + d + c, y, z + d],
    [X - d - c, y, z + d],
    [X - d, y, z + d + c],
    [X - d, y, Z - d - c],
    [X - d - c, y, Z - d],
    [x + d + c, y, Z - d],
    [x + d, y, Z - d - c],
    [x + d, y, z + d + c],
  ];
  const skirt = corners(0, 0.033, 0.072),
    shoulder = corners(0, 0.04, h - 0.039 - random() * 0.045),
    crown = corners(0.026, 0.021, h - 0.012 + random() * 0.024);
  for (let i = 0; i < 8; i++) {
    const k = (i + 1) % 8;
    b.face(M.boxwood, skirt[i], shoulder[i], shoulder[k], skirt[k]);
    b.face(M.boxwood, shoulder[i], crown[i], crown[k], shoulder[k]);
    if (i > 0 && i < 7) b.face(M.boxwood, crown[0], crown[k], crown[i]);
  }
}
function sprigs(b, rect, random) {
  const [x, z, X, Z] = rect,
    w = X - x,
    d = Z - z,
    along = w > d,
    l = Math.max(w, d);
  const at = (p, y, o, s) =>
    along ? [x + p, y, (s > 0 ? Z : z) + s * o] : [(s > 0 ? X : x) + s * o, y, z + p];
  for (let i = 0; i < l * 2.3; i++) {
    const p = random() * l,
      side = random() < 0.5 ? -1 : 1;
    // Narrow, crooked silhouettes against the sky. A few stray sprigs catch
    // the raking light on corners, without changing the visible wall height.
    const y = i % 2 === 0 ? hedgeHeight - 0.036 : 0.1 + random() * 1.32;
    for (let n = 0; n < 3; n++) {
      const off = (random() - 0.5) * 0.086,
        h = 0.032 + random() * 0.051;
      const p0 = at(p, y, -0.027, side),
        p1 = at(p + off - 0.021, y + h * 0.48, 0.025, side);
      const p2 = at(p + 2 * off, y + h, 0.048 + random() * 0.016, side),
        p3 = at(p + off + 0.021, y + h * 0.36, 0.022, side);
      if (side > 0 === along) b.face(M.ivy, p0, p1, p2, p3);
      else b.face(M.ivy, p0, p3, p2, p1);
    }
    for (let n = 0; n < 3; n++) {
      const f = p + (random() - 0.5) * 0.135,
        height = 0.055 + 0.103 * random();
      b.face(
        M.ivy,
        at(f, 0.002, 0.031, side),
        at(f + 0.016, 0.002, 0.025, side),
        at(f + (random() - 0.5) * 0.07, height, 0.032 + 0.044 * random(), side),
      );
    }
    if (random() > 0.52) continue;
    const f = random() * 0.45 + 0.11;
    b.face(
      M.fallen,
      at(p, 0.004, f, side),
      at(p + 0.025, 0.011, f - 0.026, side),
      at(p + 0.093, 0.003, f - 0.023, side),
      at(p + 0.04, 0.013, f + 0.013, side),
    );
  }
  // An uneven edge against the sky, then small bunches of bent leaves at
  // the corners. Use an independent sequence so lamp positions never move.
  const shoots = rng(Math.round(13912 * x + 12455 * z));
  const tip = (u, h, s, f) => at(u, h, f, s);
  for (const s of [-1, 1]) {
    const n = Math.ceil(l * 1.4);
    for (let i = 0; i < n; i++) {
      const p = ((i + 0.17 + 0.66 * shoots()) * l) / n;
      const offset = shoots() - 0.5;
      const stem = tip(p, hedgeHeight - 0.072, s, -0.046);
      const peak = tip(p + 0.133 * offset, hedgeHeight + 0.054 + 0.08 * shoots(), s, -0.054);
      b.face(M.ivy, stem, peak, tip(p - 0.034, hedgeHeight + 0.026, s, -0.089));
      b.face(M.boxwood, stem, tip(p + 0.08, hedgeHeight + 0.042, s, -0.014), peak);
    }
    if (shoots() > 0.48) continue;
    const start = shoots() * (l - 0.22) + 0.11;
    const height = 0.31 + 0.76 * shoots();
    let p = tip(start, hedgeHeight - 0.134, s, -0.012);
    for (let i = 0; i < 6; i++) {
      const u = start + 0.064 * Math.sin(i * 0.97),
        y = hedgeHeight - 0.136 - (height * i) / 6;
      const w = (i % 2 ? 1 : -1) * (0.073 + shoots() * 0.112);
      const end = tip(u + w, y - 0.106, s, 0.041);
      const q = tip(u, y - 0.068, s, 0.016);
      b.face(M.bark, p, q, tip(u + 0.013, y, s, 0.016));
      b.face(M.ivy, q, tip(u + w * 0.7, y, s, 0.046), end);
      b.face(shoots() < 0.085 ? M.fallen : M.ivy, q, end, tip(u + w * 0.37, y - 0.106, s, 0.064));
      p = q;
    }
  }
}
function bench(b, x, z, along) {
  function block(m, u, y, v, w, h, d) {
    if (along) b.box(m, x + u, y, z + v, w, h, d);
    else b.box(m, x + v, y, z + u, d, h, w);
  }
  for (let i = 0; i < 4; i++) block(M.cedar, -0.68, 0.379, -0.218 + i * 0.112, 1.36, 0.054, 0.098);
  for (const p of [-0.48, 0.48]) {
    block(M.iron, p - 0.04, 0.326, -0.22, 0.08, 0.053, 0.44);
    for (const s of [-1, 1]) {
      const at = (y, t) => (along ? [x + p, y, z + s * t] : [x + s * t, y, z + p]);
      b.wire(
        M.iron,
        [at(0.018, 0.18), at(0.09, 0.128), at(0.175, 0.102), at(0.235, 0.114), at(0.342, 0.18)],
        0.034,
      );
      block(M.agedBrass, p - 0.055, 0.002, s * 0.18 - 0.035, 0.11, 0.039, 0.07);
      block(M.agedBrass, p - 0.011, 0.431, s * 0.16 - 0.011, 0.022, 0.004, 0.022);
    }
  }
  block(M.iron, -0.5, 0.16, -0.021, 1, 0.045, 0.042);
}

// Work in coordinates tangent to each of the four faces. The positive
// depth axis always points out of the stone, keeping relief normals out.
function ornament(b, x, z, rect, inset, decorate) {
  for (const sign of [-1, 1])
    for (const axis of [0, 1]) {
      const half = (rect[axis + 2] - rect[axis]) * 0.5 - inset;
      decorate((u, y, d = 0) =>
        axis ? [x - sign * u, y, z + sign * (half + d)] : [x + sign * (half + d), y, z + sign * u],
      );
    }
}
function lozenge(b, pt, off, y, r, h) {
  const peak = pt(off, y, 0.017);
  const top = pt(off, y + h),
    bottom = pt(off, y - h);
  for (const s of [-1, 1]) {
    const corner = pt(off + s * r, y);
    const start = s > 0 ? top : bottom,
      end = s > 0 ? bottom : top;
    b.face(M.agedBrass, peak, start, corner);
    b.face(M.patina, peak, corner, end);
  }
}

function fountain(b, x, z, rect) {
  const [a, d, c, e] = rect,
    width = c - a,
    depth = e - d;
  b.box(M.limestone, a, 0, d, width, 0.124, depth);
  for (const [y, h, inset, m] of [
    [0.12, 0.235, 0.056, M.brick],
    [0.355, 0.032, 0.027, M.agedBrass],
    [0.387, 0.082, 0.01, M.limestone],
  ]) {
    const th = 0.152 - inset;
    for (const u of [a + inset, c - 0.152]) b.box(m, u, y, d + inset, th, h, depth - inset * 2);
    for (const v of [d + inset, e - 0.152]) b.box(m, a + 0.152, y, v, width - 0.304, h, th);
  }
  b.face(
    M.water,
    [a + 0.151, 0.32, d + 0.151],
    [a + 0.151, 0.32, e - 0.151],
    [c - 0.151, 0.32, e - 0.151],
    [c - 0.151, 0.32, d + 0.151],
  );
  b.turn(
    M.limestone,
    x,
    0,
    z,
    [
      [0.239, 0.125],
      [0.238, 0.28],
      [0.197, 0.332],
      [0.186, 0.4],
      [0.139, 0.428],
      [0.092, 0.54],
      [0.148, 0.611],
      [0.234, 0.638],
      [0.356, 0.704],
      [0.377, 0.733],
      [0.375, 0.766],
      [0.328, 0.756],
      [0.257, 0.685],
      [0.1, 0.68],
    ],
    16,
  );
  b.turn(
    M.water,
    x,
    0,
    z,
    [
      [0.334, 0.736],
      [0.079, 0.736],
    ],
    20,
  );
  b.turn(
    M.patina,
    x,
    0,
    z,
    [
      [0.103, 0.69],
      [0.105, 0.79],
      [0.055, 0.81],
      [0.047, 0.905],
      [0.083, 0.968],
      [0.043, 1.01],
      [0, 1.012],
    ],
    10,
    true,
  );
  // A line of acanthus points descending from the upper basin.
  for (let i = 0; i < 20; i++) {
    const t = (i * TAU) / 20;
    const pt = (a, y, r) => [x + Math.cos(t + a) * r, y, z + Math.sin(t + a) * r];
    const p = pt(0, 0.597, 0.262),
      q = pt(0, 0.706, 0.36);
    b.face(M.patina, p, pt(-0.129, 0.709, 0.377), q);
    b.face(M.patina, p, q, pt(0.129, 0.709, 0.377));
  }
  b.ring(M.agedBrass, x, 0.74, z, 0.381, 0.381, 0.012, 24, TAU / 4);
  ornament(b, x, z, rect, 0.056, (on) => {
    for (let i = -3; i <= 3; i++) lozenge(b, on, i * 0.192, 0.282, 0.078, 0.064);
    b.wire(M.agedBrass, [on(-0.717, 0.165, 0.007), on(0.717, 0.165, 0.007)], 0.012, 4);
  });
  for (let j = 0; j < 8; j++) {
    const a = (TAU * j) / 8,
      c = Math.cos(a),
      s = Math.sin(a),
      path = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10,
        r = 0.04 + 0.53 * t;
      path.push([x + r * c, 0.998 + 0.86 * t - 1.55 * t * t, z + r * s]);
    }
    b.wire(M.water, path, 0.011, 5);
    b.ring(M.water, x + 0.563 * c, 0.322, z + 0.563 * s, 0.061, 0.061, 0.003, 10, TAU / 4);
    b.turn(
      M.agedBrass,
      x + 0.295 * c,
      0.511,
      z + 0.295 * s,
      [
        [0, 0.094],
        [0.025, 0.125],
        [0.018, 0.166],
        [0.036, 0.196],
      ],
      6,
      true,
    );
  }
  for (let j = 0; j < 32; j++) {
    const t = (j * TAU) / 32,
      u = t + TAU / 32,
      at = (r, a) => [x + r * Math.cos(a), 0.007, z + r * Math.sin(a)];
    b.face(M.limestone, at(1.3, t), at(1.3, u), at(1.44, u), at(1.44, t));
    b.face(M.agedBrass, at(1.445, t), at(1.445, u), at(1.456, u), at(1.456, t));
  }
}
function urn(b, x, z, rect) {
  const [a, c, d, e] = rect;
  for (const [y, h, inset, m] of [
    [0, 0.106, 0, M.limestone],
    [0.106, 0.048, 0.043, M.agedBrass],
    [0.154, 0.43, 0.072, M.limestone],
    [0.584, 0.052, 0.04, M.patina],
    [0.636, 0.076, 0, M.limestone],
  ]) {
    b.box(m, a + inset, y, c + inset, d - a - inset * 2, h, e - c - inset * 2);
  }
  b.turn(
    M.patina,
    x,
    0.712,
    z,
    [
      [0.152, 0],
      [0.15, 0.038],
      [0.072, 0.075],
      [0.088, 0.129],
      [0.16, 0.188],
      [0.198, 0.286],
      [0.165, 0.337],
      [0.105, 0.385],
      [0.13, 0.423],
      [0.147, 0.448],
      [0.11, 0.444],
      [0.096, 0.389],
      [0.134, 0.276],
      [0, 0.17],
    ],
    14,
  );
  for (const s of [-1, 1]) b.ring(M.agedBrass, x + s * 0.174, 1.028, z, 0.067, 0.087, 0.014, 12);
  b.ring(M.agedBrass, x, 1.152, z, 0.145, 0.145, 0.009, 14, TAU / 4);
  for (let i = 0; i < 14; i++) {
    const t = (i * TAU) / 14;
    const p = (u, h, r) => [x + Math.cos(t + u) * r, h, z + Math.sin(t + u) * r];
    const low = p(0, 0.856, 0.106),
      mid = p(0, 0.905, 0.178),
      high = p(0, 0.987, 0.195);
    for (const s of [-1, 1]) {
      const edge = p(s * 0.146, 0.905, 0.166);
      const [a, c] = s > 0 ? [mid, edge] : [edge, mid];
      b.face(M.agedBrass, low, a, c);
      b.face(M.agedBrass, high, c, a);
    }
  }
  // Short curls of withered foliage in the lip of each vase.
  const rnd = rng(Math.round(3715 * x + 248 * z));
  for (let i = 0; i < 16; i++) {
    const a = rnd() * TAU,
      y = 1.227 + 0.168 * rnd();
    const p = (u, h, r) => [x + r * Math.cos(a + u), h, z + r * Math.sin(a + u)];
    const stem = p(0, 1.087, 0.036),
      mid = p(0.036, 1.181, 0.078),
      tip = p(0.1, y, 0.09 + 0.14 * rnd());
    b.face(M.ivy, stem, mid, p(-0.324, 1.174, 0.082));
    b.face(i % 3 ? M.ivy : M.fallen, mid, tip, p(-0.204, y - 0.039, 0.128));
    b.face(M.bark, mid, p(0.359, y - 0.063, 0.134), tip);
  }
  ornament(b, x, z, rect, 0.072, (pt) => {
    const frame = [
      pt(0, 0.219, 0.008),
      pt(0.111, 0.368, 0.008),
      pt(0, 0.518, 0.008),
      pt(-0.111, 0.368, 0.008),
    ];
    b.wire(M.patina, frame, 0.011, 4, true);
    lozenge(b, pt, 0, 0.368, 0.058, 0.071);
  });
}

function entrance(b) {
  const { iron, agedBrass: brass, limestone: stone } = M;
  for (const [x, side] of [
    [gateLeftX * mapScale - 0.02, -1],
    [gateRightX * mapScale + 0.02, 1],
  ]) {
    b.box(stone, x - 0.113, 0, gateZ - 0.202, 0.226, 2.12, 0.404);
    for (const [h, w] of [
      [0.02, 0.29],
      [0.28, 0.26],
      [1.65, 0.264],
      [2.06, 0.295],
    ])
      b.box(brass, x - w / 2, h, gateZ - 0.221, w, 0.044, 0.442);
    b.box(stone, x - 0.156, 2.104, gateZ - 0.23, 0.312, 0.127, 0.46);
    for (const j of [-0.062, 0, 0.062])
      b.turn(
        brass,
        x + j,
        0,
        gateZ - 0.206,
        [
          [0.009, 0.326],
          [0.009, 1.65],
        ],
        6,
      );
    lantern(b, x, 2.231, gateZ);
    b.wire(
      iron,
      [
        [x, 0.32, gateZ - 0.1],
        [x + side * 0.33, 0.71, gateZ],
        [x + side * 0.33, 1.56, gateZ],
      ],
      0.025,
    );
  }
  const arc = (h, r, offset, m) => {
    const path = Array.from({ length: 23 }, (_, j) => {
      const a = (j * Math.PI) / 22;
      return [gate.x + Math.cos(a) * gateHalf, h + 0.392 * Math.sin(a), gateZ + offset];
    });
    b.wire(m, path, r, 7);
  };
  arc(1.963, 0.038, 0.018, iron);
  arc(2.058, 0.016, 0.001, brass);
  b.ring(brass, gate.x, 2.396, gateZ - 0.048, 0.125, 0.125, 0.017, 22);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      p = (r) => [gate.x + r * Math.cos(a), 2.396 + r * Math.sin(a), gateZ - 0.044];
    b.wire(brass, [p(0.127), p(i % 3 ? 0.177 : 0.227)], 0.009, 4);
  }
  b.face(
    M.gold,
    [gate.x - 0.058, 2.396, gateZ - 0.084],
    [gate.x, 2.489, gateZ - 0.084],
    [gate.x + 0.058, 2.396, gateZ - 0.084],
    [gate.x, 2.303, gateZ - 0.084],
  );
}

// Wind-cut cypresses beyond the perimeter. Vary the fall of each spray
// around a continuous crown. All branches start inside the tapered core.
function cypress(b, x, z, h, rnd) {
  const lean = (rnd() - 0.5) * 0.971,
    yaw = rnd() * TAU,
    width = 0.72 + rnd() * 0.629;
  const point = (a, y, r) => [x + lean * y + Math.cos(a) * r * width, h * y, z + Math.sin(a) * r * width];
  b.wire(M.bark, [point(0, 0, 0), point(0, 0.411, 0)], 0.096, 5);
  const tiers = [
    [0.249, 0.088],
    [0.318, 0.316],
    [0.428, 0.419],
    [0.549, 0.474],
    [0.666, 0.425],
    [0.829, 0.291],
    [0.941, 0.154],
    [1.039, 0.012],
  ];
  const base = b.p.length / 7,
    sides = 7;
  for (const [i, [t, r]] of tiers.entries()) {
    for (let k = 0; k < sides; k++) {
      const a = (k * TAU) / sides + yaw;
      b.vertex(M.bark, point(a, t, r * (0.84 + 0.31 * rnd())), [Math.cos(a), 0, Math.sin(a)]);
      if (i) {
        const p = base + (i - 1) * sides + k,
          q = base + (i - 1) * sides + ((k + 1) % sides);
        b.i.push(p, p + sides, q, q, p + sides, q + sides);
      }
    }
  }
  for (let i = 1; i < tiers.length - 1; i++) {
    const [t, r] = tiers[i];
    for (let k = 0; k < sides; k++) {
      const a = (k * TAU) / sides + yaw;
      const y = t + 0.044 * (rnd() - 0.5);
      const tilt = 0.069 + 0.198 * rnd();
      const root = point(a, t - 0.069, r * 0.529);
      const tip = point(a + tilt, y + 0.079 + 0.072 * rnd(), r * ((t > 0.8 ? 0.72 : 0.982) + 0.423 * rnd()));
      b.face(M.bark, root, point(a - 0.388, y + 0.025, r * 1.019), tip);
      b.face(M.bark, root, tip, point(a + 0.439, y + 0.035, r));
    }
  }
}

// A few bare pollards interrupt the cypress silhouettes. The branch rings
// taper towards the twigs and turn with the trunk, without cylinder joints.
function snag(b, x, z, h, rnd) {
  const origin = [x, 0, z];
  function limb(start, end, rad, bend, depth) {
    const [x, y, z] = start;
    const dx = end[0] - x,
      dy = end[1] - y,
      dz = end[2] - z;
    const len = Math.hypot(dx, dy, dz),
      side = Math.hypot(dx, dz);
    const ux = dz / side,
      uz = -dx / side;
    const vx = (dy * uz) / len,
      vy = side / len,
      vz = (-dy * ux) / len;
    const curve = (t) => {
      const k = Math.sin(t * Math.PI) * bend + Math.sin(t * TAU) * rad * 0.38;
      return [x + dx * t + ux * k, y + dy * t + Math.sin(t * Math.PI) * bend * 0.1, z + dz * t + uz * k];
    };
    const n = depth ? 5 : 3,
      steps = depth ? 5 : 2;
    const centres = [];
    const base = b.p.length / 7;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        p = curve(t);
      centres.push(p);
      const r = rad * (1 - (depth ? 0.64 : 0.946) * t);
      for (let k = 0; k < n; k++) {
        const a = (k * TAU) / n,
          c = Math.cos(a),
          s = Math.sin(a);
        const nx = ux * c + vx * s,
          ny = vy * s,
          nz = uz * c + vz * s;
        b.vertex(M.bark, [p[0] + nx * r, p[1] + ny * r, p[2] + nz * r], [nx, ny, nz]);
        if (j) {
          const l = base + (j - 1) * n + k,
            next = base + (j - 1) * n + ((k + 1) % n);
          b.i.push(l, next, l + n, next, next + n, l + n);
        }
      }
    }
    if (depth === 0) return;
    for (let k = 0; k < (depth === 2 ? 5 : 3); k++) {
      const t = depth === 2 ? 0.418 + k * 0.145 : 0.374 + k * 0.29;
      const j = Math.floor(t * steps),
        f = t * steps - j;
      const p = centres[j].map((v, i) => v + (centres[j + 1][i] - v) * f);
      const a = Math.atan2(dz, dx) + (k % 2 ? -1 : 1) * (0.54 + 1.14 * rnd());
      const spread = len * (0.254 + 0.143 * rnd());
      limb(
        p,
        [p[0] + spread * Math.cos(a), p[1] + len * (0.096 + 0.299 * rnd()), p[2] + spread * Math.sin(a)],
        rad * (0.46 - 0.152 * t),
        (0.5 - rnd()) * 0.64,
        depth - 1,
      );
    }
  }
  limb(origin, [x + 0.81 + rnd(), h, z - 0.685 + rnd()], 0.216, 0.218, 2);
}

// Chunk by source item and keep real bounds: the longest hedges, perimeter
// trees and arches can extend past a cell boundary.
export function garden() {
  const base = new Map(),
    hedges = [],
    detail = [],
    rnd = rng(912),
    lamps = [];
  const tile = (x, z, bank = base) => {
    const k = Math.floor(z / 5.75) * 64 + Math.floor(x / 5.75);
    if (!bank.has(k)) bank.set(k, new Casting());
    return bank.get(k);
  };
  const paving = new Casting(),
    x0 = 0.32 * mapScale,
    zEnd = baseDepth * mapScale,
    xEnd = 45.98 * mapScale;
  paving.face(M.pavement, [x0, 0, x0], [x0, 0, zEnd], [xEnd, 0, zEnd], [xEnd, 0, x0]);
  // The entrance sconces, courtyard lanterns and hedge lamps share one
  // light field. Give the architectural fixtures priority at intersections.
  const arches = architecture(lamps);
  function site(x, z) {
    if (lamps.some((l) => (x - l.x) ** 2 + (z - l.z) ** 2 < 34)) return;
    lamps.push({ x, z, y: hedgeHeight + 0.284 });
    lantern(tile(x, z), x, hedgeHeight - 0.018, z, true);
  }
  for (const s of [-1, 1]) lamps.push({ x: gate.x + s * (gateHalf + 0.02), z: gateZ, y: 2.51 });
  for (let i = 0; i < walls.length; i++) {
    const [x, z, X, Z] = walls[i],
      dx = X - x,
      dz = Z - z,
      u = (x + X) / 2,
      v = (z + Z) / 2;
    if (i < originalHedges.length) {
      const body = new Casting(),
        leaves = new Casting();
      hedge(body, walls[i], rnd);
      sprigs(leaves, walls[i], rnd);
      const mesh = body.build(),
        sprig = leaves.build();
      mesh.solid = true;
      hedges.push({ mesh, ...boundsOf(mesh) });
      detail.push({ mesh: sprig, ...boundsOf(sprig) });
      if (Math.max(dx, dz) > 0.85 && rnd() < 0.32) site(u, v);
      continue;
    }
    // Break the perimeter into courses without co-planar cap seams.
    const along = dx > dz,
      n = Math.ceil(Math.max(dx, dz) / 2.1);
    for (let k = 0; k < n; k++) {
      const a = x + (along ? (dx * k) / n : 0),
        c = z + (along ? 0 : (dz * k) / n),
        w = along ? dx / n : dx,
        d = along ? dz : dz / n;
      const m = tile(a, c);
      m.box(M.brick, a, 0, c, w, outerHeight, d);
      m.box(
        M.limestone,
        a - (along ? 0 : 0.017),
        outerHeight,
        c - (along ? 0.017 : 0),
        w + (along ? 0 : 0.034),
        0.075,
        d + (along ? 0.034 : 0),
      );
      if (k % 2 === 0 && k > 0) {
        m.box(
          M.limestone,
          a - 0.026,
          0.01,
          c - 0.026,
          along ? 0.135 : w + 0.052,
          outerHeight + 0.13,
          along ? d + 0.052 : 0.135,
        );
      }
    }
  }
  for (let i = 0; i < gardenProps.length; i++) {
    const p = gardenProps[i];
    if (!['bench', 'plinth', 'fountain'].includes(p.kind)) continue;
    const x = p.x * mapScale,
      z = p.z * mapScale,
      b = tile(x, z);
    if (p.kind === 'bench') bench(b, x, z, p.axis === 'x');
    else if (p.kind === 'fountain') fountain(b, x, z, propWalls[i]);
    else urn(b, x, z, propWalls[i]);
  }
  entrance(tile(gate.x, gateZ));
  const cypresses = rng(72449);
  for (let x = 1; x < 46; x += 2.58)
    for (const z of [-1.1, zEnd + 1.1]) {
      let u = x + cypresses();
      if (z > zEnd && Math.abs(u - gate.x) < 1.8) u = gate.x + (u < gate.x ? -1.86 : 1.86);
      cypress(tile(x, z), u, z, 4.8 + cypresses() * 4, cypresses);
    }
  for (let z = 2; z < zEnd; z += 2.86)
    for (const x of [x0 - 0.99, xEnd + 1])
      cypress(tile(x, z), x, z + cypresses(), 4.6 + cypresses() * 3.4, cypresses);
  const trees = rng(316);
  for (const s of [-1, 1])
    for (const d of [4.1, 8.7]) {
      const x = gate.x + s * (1.811 + cypresses() * 0.91);
      cypress(tile(x, zEnd + d), x, zEnd + d, 4.26 + cypresses() * 3.98, cypresses);
    }
  for (const [x, z, h] of [
    [5.62, -1.1, 5.68],
    [28.45, -1.1, 6.71],
    [44.9, zEnd + 1.18, 6.73],
    [26.3, zEnd + 1.24, 5.77],
    [13.44, zEnd + 1.18, 7.05],
    [1.03, zEnd + 1.12, 6.37],
    [-1.24, 18.62, 5.98],
    [-1.57, 29.8, 5.28],
    [xEnd + 1.16, 14.6, 5.29],
    [xEnd + 1.23, 25.94, 6.96],
  ])
    snag(tile(x, z), x, z, h, trees);
  const chunks = (bank) =>
    Array.from(bank.values(), (c) => {
      const mesh = c.build();
      return { mesh, ...boundsOf(mesh) };
    });
  return {
    floor: Object.assign(paving.build(), { ground: true }),
    walls: [...chunks(base), ...hedges, ...arches.chunks],
    detail: [...detail, ...arches.fine],
    occluders: arches.chunks,
    lamps,
  };
}
