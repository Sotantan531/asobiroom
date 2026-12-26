import * as T from 'three';
import {
  Clay,
  Finish as F,
  Sequence,
  PI,
  TAU,
  v,
  polar,
  offset,
  radial,
  midway,
  lerp,
  mix,
  tone,
  frame,
  type Tint,
  type Point,
} from './mesh';
import { lash, bunting, medallion } from './bridge';
import { huts } from './sites';
import type { Workshop } from './workshop';

const driftwood = 0x95502a,
  teak = 0xbf7136,
  rope = 0xd99d59,
  gold = 0xffc84d;
const red = 0xf22724,
  cream = 0xfff5d6,
  azul = 0x049bc4;
const plank = [0x995428, 0xb8692b, 0xdb8740, 0x8e4823, 0xc98043] as const;

export function cask(d: Clay, p: Point, radius: number) {
  d.place(p, 0, radius, () => {
    d.body(
      v(),
      [
        [0, 0.83, 0.83, 0.51],
        [0.219, 0.933],
        [1.26, 1],
        [2.05, 0.938],
        [2.38, 0.836],
      ],
      teak,
      F.Plank,
      12,
    );
    for (const h of [0.177, 1.88]) {
      const w = h > 1 ? 0.961 : 0.936;
      d.body(
        v(),
        [
          [h, w],
          [h + 0.147, w + 0.014],
          [h + 0.17, w * 0.961],
        ],
        0x414352,
        F.Gilt,
        12,
      );
    }
    d.body(
      v(),
      [
        [2.371, 0.872],
        [2.396, 0.861],
      ],
      rope,
      F.Timber,
      12,
    );
    d.body(
      v(0.23, 2.393, 0.17),
      [
        [0, 0.12],
        [0.026, 0.11],
      ],
      0x613526,
      F.Bark,
      6,
    );
  });
}
function surfboard(d: Clay, p: Point, angle: number, size: number, tint: Tint, accent: Tint) {
  d.at(
    new T.Matrix4()
      .makeRotationZ(angle)
      .setPosition(p)
      .scale(v(size, size, size)),
    () => {
      // Narrow tail, recessed rails, broad rounded nose, central inlay.
      d.body(
        v(),
        [
          [-0.12, 0.244, 0.066],
          [0.22, 0.397, 0.108],
          [0.884, 0.537, 0.148],
          [1.81, 0.576, 0.164],
          [2.62, 0.512, 0.133],
          [3.21, 0.369, 0.096],
          [3.652, 0.148, 0.058],
          [3.716, 0.044, 0.028],
        ],
        tint,
        F.Gilt,
        15,
      );
      for (let i = 0; i < 2; i++) {
        const k = i * 0.27 + 1.88;
        d.body(
          v(),
          [
            [k, 0.573, 0.168],
            [k + 0.121, 0.559, 0.169],
          ],
          accent,
          F.Canvas,
          16,
        );
      }
      d.pipe(
        [
          v(0, 0, 0.076),
          v(0, 0.941, 0.146),
          v(0, 1.812, 0.167),
          v(0, 2.624, 0.141),
          v(0, 3.2, 0.101),
          v(0, 3.604, 0.066),
        ],
        0.025,
        cream,
        0,
        6,
      );
      d.badge(v(0, 2.78, 0.138), 0.251, 0.062, cream, 5);
    },
  );
}

/** A bundled palm roof. Straw clusters overlap from the eave to the ridge.
 * Each edge is offset radially, so the silhouette stays ragged at grazing angles. */
function thatch(
  d: Clay,
  r: Sequence,
  sides: number,
  base: number,
  height: number,
  top: number,
  radius: number,
  tint: Tint,
) {
  const runs = 3;
  for (let j = 0; j < runs; j++) {
    const a = j / runs,
      b = (j + 1) / runs + 0.061;
    const edge = lerp(radius, 0.179, a) + 0.166 * (j === 0 ? 0 : 1);
    const inside = lerp(radius, 0.179, b);
    const y0 = lerp(base, top, a),
      y1 = lerp(base, top, b);
    const col = mix(tint, 0xffdda3, j * 0.13);
    d.body(
      v(),
      [
        [y0 - 0.092, edge * 0.86, edge * 0.86, 0.36],
        [y0, edge],
        [y0 + 0.086, edge * 0.994],
        [y1, Math.max(0.13, inside)],
      ],
      col,
      F.Thatch,
      20,
    );
    // Triangulated, V-section palm shingles.
    for (let i = 0; i < sides; i++) {
      const theta = (TAU * (i + 0.2 * j)) / sides;
      const da = (PI / sides) * 1.17;
      const x = r.between(0.913, 1.036),
        z = r.between(0.945, 1.062);
      const Y = y0 + r.between(-0.35, -0.102),
        start = d.size;
      const tint = mix(col, r.pick([0xb4561b, 0xffdf99, 0xbd7627]), r.between(0.24, 0.75));
      for (let k = 0; k < 3; k++) {
        const t = k * 0.5;
        const size = lerp(edge * z, Math.max(0.18, inside), t ** 1.121);
        const y = lerp(Y, y1, t);
        for (let u = 0; u < 3; u++) {
          const point = polar(
            theta + da * (u - 1) * x,
            size + (u === 1 ? 0.083 : 0.01),
            y + (u === 1 ? 0.073 : 0),
          );
          const light = (u === 1 ? 1.18 : 0.81) * (0.75 + 0.297 * Math.sin(t * PI));
          const a = d.vertex(point, tint, F.Thatch, 0.5 * u, t, light);
          if (u && k) d.quad(a - 4, a - 3, a, a - 1);
        }
      }
    }
  }
}
function cottage(ws: Workshop, x: number, z: number, yaw: number, s: number, variant: number) {
  const f = ws.terrain,
    origin = f.p(x, z, -0.07);
  const root = ws.add('Woven bungalow ' + (variant + 1), origin);
  root.scale.setScalar(s);
  root.rotation.y = yaw;
  const hut = new Clay(),
    details = new Clay(),
    metal = new Clay();
  const r = new Sequence(4773 + variant * 988);
  const festival = variant === 0;
  f.shade(x, z, 4.46 * s, 0.79);
  // Raised split-bamboo deck over short foundations.
  hut.body(
    v(),
    [
      [0.334, 2.77, 2.77, 0.4],
      [0.572, 2.817],
      [0.626, 2.73],
    ],
    teak,
    F.Timber,
    12,
  );
  const posts = 10;
  for (let j = 0; j < posts; j++) {
    const a = (TAU * (j + 0.5)) / posts;
    const p = polar(a, 2.33);
    hut.post(offset(p, 0, -1.48), offset(p, 0, 3.812), 0.158, r.pick(plank), F.Bark, 8);
    const q = polar(a + 0.62832, 2.33);
    for (const h of [0.783, 1.49, 3.31]) {
      if (j === posts - 1) continue;
      hut.post(offset(p, 0, h), offset(q, 0, h), 0.074, teak, F.Timber, 6);
    }
    if (j === posts - 1) continue;
    const shade = 0x492518;
    hut.sheet(
      offset(p, 0, 0.53),
      offset(q, 0, 0.53),
      offset(q, 0, 3.518),
      offset(p, 0, 3.518),
      shade,
      F.Plank,
      0.62,
    );
    const height = j === 0 || j === 8 ? 1.678 : r.between(2.64, 3.32);
    const w = 1.31 / 4;
    for (let i = 0; i < 4; i++) {
      const m = midway(p, q, (i + 0.5) / 4);
      const c = r.pick(plank);
      const side = a + PI / posts;
      hut.place(offset(m, 0, 0.614 + height * 0.5), side, 1, () => {
        hut.body(
          v(),
          [
            [-height * 0.5, w * 0.64, 0.132, 0.61],
            [height * 0.5, w * 0.63, 0.121],
          ],
          c,
          F.Plank,
          6,
        );
      });
    }
  }
  hut.body(
    v(),
    [
      [0.58, 1.81],
      [3.636, 1.81],
    ],
    0x361f17,
    F.Plank,
    10,
  );
  for (const sign of [-1, 1]) {
    const corner = v(0.801 * sign, 0, 2.251);
    details.post(offset(corner, 0, 0.111), offset(corner, 0, 3.66), 0.138, teak, F.Bark, 9);
    for (const h of [1.41, 3.18]) lash(details, offset(corner, 0, h), 0.169, 3, 0.032);
    details.beam(
      offset(corner, 0, 0.528, 0.058),
      v(sign * 0.818, -0.071, 3.604),
      0.144,
      0.152,
      driftwood,
      F.Timber,
    );
    details.post(offset(corner, 0, 1.374, 0.039), v(0.8 * sign, 0.737, 3.483), 0.059, teak, F.Plank);
    details.post(v(sign * 0.806, -0.211, 3.472), v(sign * 0.807, 0.869, 3.464), 0.097, teak, F.Bark);
    for (let j = 0; j < 4; j++) {
      const p = v(sign * 1.047, 1.398 + j * 0.245, 1.879);
      details.post(p, offset(p, 0.578 * sign, 0.016, -0.134), 0.064, 0xd99043, F.Plank, 6);
    }
  }
  for (let j = 0; j < 4; j++)
    hut.block(v(0, 0.532 - 0.13 * j, 2.698 + j * 0.289), 1.76, 0.15, 0.341, r.pick(plank), F.Plank, 0.045);
  // Overlapping sun-bleached thatch with a woven cap.
  hut.body(
    v(),
    [
      [3.32, 2.78, 2.78, 0.44],
      [3.419, 3.31, 3.31, 0.39],
      [3.538, 3.21],
    ],
    0x734822,
    F.Thatch,
    21,
  );
  thatch(hut, r, festival ? 46 : 42, 3.562, 2.74, 6.064, 3.457, festival ? 0xe59945 : 0xf4ae54);
  hut.body(
    v(),
    [
      [5.896, 0.591, 0.591, 0.69],
      [6.03, 0.548],
      [6.242, 0.395],
      [6.402, 0.147],
    ],
    0xd58638,
    F.Thatch,
    13,
  );
  details.body(
    v(),
    [
      [6.409, 0.172],
      [6.571, 0.106],
    ],
    teak,
    F.Bark,
    8,
  );
  if (festival) {
    details.post(v(0, 6.42), v(0, 7.48), 0.057, driftwood, F.Plank, 6);
    details.sheet(v(0, 6.87), v(1.113, 7.18, 0.11), v(1.146, 7.252, 0.108), v(0, 7.48), red, F.Canvas, 0.81);
    details.post(v(-2.47, 0.46, 2.65), v(-2.39, 3.64, 2.66), 0.113, driftwood, F.Bark, 7);
    details.post(v(2.47, 0.46, 2.65), v(2.39, 3.64, 2.66), 0.113, driftwood, F.Bark, 7);
    bunting(details, v(-2.36, 3.54, 2.746), v(2.36, 3.54, 2.746), 0.346, 9, [red, cream, azul, 0x8bd414, gold]);
    for (const k of [-1, 1])
      details.post(v(2.66 * k, 3.41, 2.876), v(0, 5.153, 2.876), 0.154, teak, F.Timber, 8);
    for (let j = 0; j < 13; j++) {
      const x = (j - 6) * 0.36;
      details.post(v(x, 3.48, 2.78), v(x, 5.133 - Math.abs(x) * 0.678, 2.78), 0.181, r.pick(plank), F.Bark, 6);
    }
    medallion(metal, v(0, 4.042, 3.097), 0.723, 0x046484);
  }
  cask(hut, v(-2.914, -0.204, 1.84), 0.522);
  if (variant !== 2) {
    hut.place(v(3.489, 0.017, 1.442), -0.4, 1, () => {
      surfboard(hut, v(-0.467, 0, 0), 0.179, 0.952, 0x0381d2, cream);
      surfboard(hut, v(0.23, 0, 0.421), -0.248, 0.884, red, cream);
    });
    cask(hut, v(2.76, -0.042, 2.47), 0.392);
  } else cask(hut, v(2.51, -0.08, 2.187), 0.501);
  // Lanterns at either side of the shaded doorway.
  for (const sign of [-1, 1]) {
    const p = v(sign * 0.85, 2.654, 2.42);
    details.post(offset(p, 0, 0.22), offset(p, 0, 0.79), 0.016, 0x3f3930, 0, 5);
    details.body(
      p,
      [
        [-0.241, 0.138],
        [-0.192, 0.177],
        [0.17, 0.177],
        [0.273, 0.081],
      ],
      0xffc532,
      F.Gilt,
      7,
    );
    for (const k of [-1, 1])
      metal.body(
        p,
        [
          [k * 0.185 - 0.039, 0.179],
          [k * 0.185 + 0.037, 0.193],
        ],
        0x67361d,
        F.Gilt,
        7,
      );
  }
  hut.finish(root, ws.matte, 'Bamboo, palm thatch, broad roof eaves');
  ws.detail(details.finish(root, ws.matte, 'Slats and lantern cable'), origin, 57);
  metal.finish(root, ws.bronze, 'Door lamps and compass');
  ws.cut(root, offset(origin, 0, 2.917 * s), 3.7 * s);
}

const stripes = [red, cream];
function parasol(d: Clay, p: Point, angle: number, s: number) {
  d.place(p, angle, s, () => {
    d.post(v(0, -0.34), v(0, 3.81), 0.067, teak, F.Plank, 8);
    d.body(
      v(),
      [
        [3.626, 0.11],
        [3.753, 0.153],
        [3.894, 0.074],
      ],
      gold,
      F.Gilt,
      9,
    );
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6;
      const n = 6;
      for (let j = 0; j <= n; j++) {
        const t = j / n,
          phi = a + (t * PI) / 6;
        const bulge = Math.sin(PI * t),
          col = stripes[i % 2];
        const at = (r: number, h: number) => polar(phi, r, h);
        const edge = 1.981 + 0.063 * bulge;
        const k = d.vertex(at(0.044, 3.746), col, F.Canvas, t, 0.94);
        d.vertex(at(0.893, 3.528 + 0.058 * bulge), col, F.Canvas, t, 0.69);
        d.vertex(at(1.658, 3.188 + 0.082 * bulge), col, F.Canvas, t, 0.33);
        d.vertex(at(edge, 2.967 + 0.059 * bulge), col, F.Canvas, t, 0.18);
        d.vertex(at(edge, 2.794 - 0.133 * bulge), col, F.Canvas, t, 0.05, 0.81);
        if (j)
          for (let u = 0; u < 4; u++) {
            const start = k + u;
            d.quad(start - 5, start - 4, start + 1, start);
          }
      }
      d.post(v(0, 3.549), polar(a, 1.959, 2.913), 0.031, driftwood, 0, 5);
    }
  });
}
function lounger(d: Clay, p: Point, a: number, s: number) {
  d.place(p, a, s, () => {
    for (const k of [-1, 1]) {
      const x = 0.536 * k;
      d.beam(v(x, 0, -0.565), v(x, 0.61, 1.04), 0.078, 0.091, teak, F.Plank);
      d.beam(v(x, 0, 0.73), v(x, 1.59, -1.03), 0.078, 0.091, teak, F.Plank);
      d.beam(v(x, 0.65, -0.597), v(x, 0.66, 1.065), 0.08, 0.091, driftwood, F.Plank);
      d.post(v(x, 0.59, 0.178), v(x, 0.928, 0.31), 0.042, driftwood, F.Bark);
      d.beam(v(x, 0.93, 0.467), v(x, 0.93, -0.424), 0.091, 0.108, teak, F.Plank);
    }
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.116;
      const col = i % 2 ? 0x159ac9 : cream;
      d.sheet(
        v(x - 0.058, 0.658, 1.063),
        v(x + 0.058, 0.658, 1.063),
        v(x + 0.058, 0.652, -0.065),
        v(x - 0.058, 0.652, -0.065),
        col,
        F.Canvas,
      );
      d.sheet(
        v(x - 0.058, 0.647, -0.056),
        v(x + 0.058, 0.647, -0.056),
        v(x + 0.058, 1.592, -1.031),
        v(x - 0.058, 1.592, -1.031),
        col,
        F.Canvas,
      );
    }
    d.post(v(-0.593, 1.59, -1.034), v(0.593, 1.59, -1.034), 0.047, driftwood, F.Bark, 8);
    d.post(v(-0.593, 0.649, 1.043), v(0.593, 0.649, 1.043), 0.047, teak, F.Bark, 8);
  });
}

function lounge(ws: Workshop) {
  for (const [x, z, a, s] of [
    [-9.653, 20.548, 0.19, 0.82],
    [6.057, 18.19, -0.19, 0.87],
    [30.07, 19.43, -0.27, 0.72],
  ]) {
    const p = ws.terrain.p(x, z, -0.084);
    if (p.y < 0) p.y = 0.86;
    const root = ws.add('Beach parasol', p);
    const d = new Clay();
    parasol(d, v(0, 0), a, s);
    lounger(d, v(-0.912, 0, 0.728), a + 0.164, s * 1.18);
    lounger(d, v(0.832, 0, 0.658), a - 0.185, s * 1.109);
    cask(d, v(-1.802, -0.028, 0.073), 0.371);
    d.finish(root, ws.matte, 'Striped canvas and deck chairs');
    ws.terrain.shade(x, z, s * 2.53, 0.51);
    ws.cut(root, offset(p, 0, 1.66 * s), 2.22 * s);
  }
}
export function shore(ws: Workshop) {
  for (const [i, [x, z, yaw, s]] of huts.entries()) cottage(ws, x, z, yaw, s, i);
  lounge(ws);
}
