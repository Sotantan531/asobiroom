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
} from './layout.js?v=20261220';
import { Casting, material as M, rng, TAU, boundsOf } from './metalwork.js?v=20261220';
import { lantern, gateZ, gateHalf } from './relics.js?v=20261220';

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
  const at = (p, y, o, s) => (along ? [x + p, y, (s > 0 ? Z : z) + s * o] : [(s > 0 ? X : x) + s * o, y, z + p]);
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
  b.ring(M.agedBrass, x, 0.74, z, 0.381, 0.381, 0.012, 24, TAU / 4);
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
    b.wire(M.water, path, 0.007, 5);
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

// Tall windcut cypresses rise behind the perimeter walls. Layered broken
// crowns keep a legible silhouette even in the fallback without alpha maps.
function cypress(b, x, z, h, rnd) {
  const top = 0.45 * (rnd() - 0.5),
    size = 0.76 + rnd() * 0.68;
  const core = (r, y) => [x + top * y, h * y, z + r];
  b.wire(M.bark, [core(0, 0.04), core(0, 0.53), core(0.03, 0.8)], 0.096);
  for (let tier = 0; tier < 4; tier++) {
    const y = 0.34 + tier * 0.156,
      s = (1 - tier * 0.189) * size;
    b.turn(
      M.bark,
      x + top * y,
      h * y,
      z,
      [
        [0.4 * s, 0],
        [0.49 * s, 0.1 * h],
        [0.24 * s, 0.18 * h],
        [0, 0.222 * h],
      ],
      7,
      true,
      tier * 0.217,
    );
    for (let j = 0; j < 8; j++) {
      const a = (j * TAU) / 8 + tier * 0.371,
        r = (0.45 + rnd() * 0.34) * s;
      const point = (az, l, dy) => [x + top * (y + dy) + l * Math.cos(az), h * (y + dy), z + l * Math.sin(az)];
      const base = point(a, r, 0.032),
        v = point(a + 0.15, 0.109 * s, 0.217 + rnd() * 0.056);
      b.face(M.bark, base, point(a - 0.73, r * 0.62, 0.056), v);
      b.face(M.bark, base, v, point(a + 0.72, r * 0.62, 0.046));
    }
  }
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
  // Site one lamp in the first passage. Others follow a deterministic
  // spacing test and stay on top of the hedge, clear of the walking surface.
  function site(x, z) {
    if (lamps.some((l) => (x - l.x) ** 2 + (z - l.z) ** 2 < 34)) return;
    lamps.push({ x, z, y: hedgeHeight + 0.284 });
    lantern(tile(x, z), x, hedgeHeight - 0.018, z, true);
  }
  site(17.023, 5.846);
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
    const p = gardenProps[i],
      x = p.x * mapScale,
      z = p.z * mapScale,
      b = tile(x, z);
    if (p.kind === 'bench') bench(b, x, z, p.axis === 'x');
    else if (p.kind === 'fountain') fountain(b, x, z, propWalls[i]);
    else urn(b, x, z, propWalls[i]);
  }
  entrance(tile(gate.x, gateZ));
  for (const s of [-1, 1]) lamps.push({ x: gate.x + s * (gateHalf + 0.02), z: gateZ, y: 2.51 });
  for (let x = 1; x < 46; x += 2.58)
    for (const z of [-1.1, zEnd + 1.1]) cypress(tile(x, z), x + rnd(), z, 4.8 + rnd() * 4, rnd);
  for (let z = 2; z < zEnd; z += 2.86)
    for (const x of [x0 - 0.99, xEnd + 1]) cypress(tile(x, z), x, z + rnd(), 4.6 + rnd() * 3.4, rnd);
  const chunks = (bank) =>
    Array.from(bank.values(), (c) => {
      const mesh = c.build();
      return { mesh, ...boundsOf(mesh) };
    });
  return { floor: paving.build(), walls: [...chunks(base), ...hedges], detail, lamps };
}
