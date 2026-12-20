// The original sealed T: eye at (0,1.68,2.5), side passages 1.9 m wide,
// 2.55 m ceiling. Group by visible bays rather than by individual prop.
import { Forms, MAT as M, STRIDE, frame, point, rng, blend } from './forms.js?v=20261220';
import {
  oak,
  walnut,
  metal,
  ebony,
  bronze,
  PI,
  moulding,
  rosette,
  pillar,
  trunk,
  chair,
  library,
  sconce,
} from './fittings.js?v=20261220';

export function chunk(forms) {
  const mesh = forms.build(),
    v = mesh.v;
  const a = [Infinity, Infinity, Infinity],
    b = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i += STRIDE) {
    for (let k = 0; k < 3; k++) {
      a[k] = Math.min(a[k], v[i + k]);
      b[k] = Math.max(b[k], v[i + k]);
    }
  }
  const center = a.map((x, i) => (x + b[i]) * 0.5);
  return { mesh, center, extent: b.map((x, i) => x - center[i] + 0.002) };
}
const plaster = 0x635263,
  carpet = 0x702f43;
function panel(m, w, h, door = false) {
  m.box([0, h * 0.5, -0.045], [w, h, 0.09], M.wood, door ? walnut : oak);
  const inset = door ? 0.133 : 0.06;
  for (const [y, height] of door
    ? [
        [0.53, 0.76],
        [1.558, 0.985],
      ]
    : [[h * 0.5, h - 0.105]]) {
    const width = w - inset * 2;
    m.box([0, y, 0.006], [width, height, 0.026], M.wood, door ? 0x5a3a3b : walnut);
    moulding(m, 0, y, 0.015, width, height, door ? 0.068 : 0.032, door ? oak : 0x695046);
    if (door) {
      moulding(m, 0, y, 0.018, width - 0.17, height - 0.17, 0.012, bronze, M.brass);
    }
  }
}
function wallpaper(m, width, n, details = true) {
  const side = width * 0.5;
  m.box([0, 1.275, -0.041], [width, 2.55, 0.082], M.damask, plaster);
  m.box([0, 0.431, 0.02], [width, 0.862, 0.044], M.wood, walnut);
  for (const [h, t, r, c] of [
    [0.074, 0.148, 0.096, ebony],
    [0.155, 0.025, 0.101, oak],
    [0.838, 0.032, 0.073, oak],
    [0.871, 0.048, 0.094, walnut],
    [0.901, 0.013, 0.113, bronze],
    [0.916, 0.014, 0.098, oak],
    [2.382, 0.038, 0.066, oak],
    [2.427, 0.053, 0.081, walnut],
    [2.471, 0.041, 0.124, ebony],
    [2.515, 0.07, 0.158, oak],
  ])
    m.box([0, h, r * 0.5], [width, t, r], c === bronze ? M.brass : M.wood, c);
  for (let j = 0; j < n; j++) {
    const size = width / n,
      mid = -side + (j + 0.5) * size;
    m.box([mid, 0.494, 0.039], [size - 0.076, 0.578, 0.012], M.wood, ebony);
    if (details) moulding(m, mid, 0.494, 0.047, size - 0.074, 0.57, 0.035, oak);
    m.box([mid - size * 0.5 + 0.01, 1.637, 0.018], [0.037, 1.434, 0.055], M.wood, walnut);
  }
}
function sideDoor(m, s) {
  m.box([0, 1.157, 0.081], [1.04, 2.314, 0.123], M.wood, ebony);
  m.space(frame([0, 0, 0.197]), () => panel(m, 0.896, 2.207, true));
  m.box([s * 0.318, 1.063, 0.219], [0.073, 0.233, 0.037], M.iron, metal);
  rosette(m, [s * 0.318, 1.101, 0.244], 0.049);
  m.ellipsoid([s * 0.318, 1.101, 0.3], [0.047, 0.046, 0.045], M.brass, bronze, 9, 6);
}
function framePicture(m, random) {
  const w = 0.65 + random() * 0.22,
    h = 0.79 + random() * 0.21;
  m.box([0, 0, 0.024], [w, h, 0.044], M.wood, ebony);
  moulding(m, 0, 0, 0.046, w, h, 0.053, bronze, M.brass);
  moulding(m, 0, 0, 0.047, w - 0.101, h - 0.101, 0.038, walnut);
  m.box([0, 0, 0.046], [w - 0.155, h - 0.16, 0.012], M.velvet, 0x282430);
  // A dark cameo under glass, in relief.
  m.ellipsoid([0, -0.14, 0.053], [w * 0.28, h * 0.212, 0.013], M.cloth, 0x3f3347, 11, 7);
  m.ellipsoid([-0.019, 0.079, 0.057], [w * 0.145, h * 0.179, 0.019], M.stone, 0x816551, 9, 6);
  m.ellipsoid([-0.034, 0.149, 0.06], [w * 0.158, h * 0.132, 0.013], M.cloth, 0x302532, 10, 6);
}
function arch(m, front) {
  const half = front ? 1.185 : 0.939;
  for (const s of [-1, 1]) {
    m.box([s * (half - 0.045), 1.275, 0], [0.087, 2.55, 0.148], M.wood, walnut);
    m.box([s * (half - 0.065), 2.142, 0], [0.139, 0.066, 0.18], M.wood, oak);
    const arc = (u, a, z) => {
      const q = 0.03 + u * 1.43;
      return [s * (half - 0.066 - a * (1 - Math.cos(q))), 2.161 + 0.328 * Math.sin(q), z];
    };
    m.grid(10, 1, (u, v) => arc(u, 0.515, v * 0.164 - 0.082), M.wood, oak, { reverse: s > 0 });
    for (const k of [-1, 1]) {
      m.grid(10, 1, (u, v) => arc(u, v * 0.515, k * 0.082), M.wood, oak, { reverse: s * k < 0 });
    }
  }
  m.box([0, 2.529, 0], [2 * half, 0.042, 0.126], M.wood, walnut);
}
function floor(m, start, end, cross, random) {
  const w = cross ? 1.909 : 2.43;
  const count = Math.ceil((end - start) / 0.284);
  const size = (end - start) / count;
  for (let j = 0; j < count; j++) {
    const d = start + (j + 0.5) * size;
    const c = blend(0x493133, 0x85604e, random() * 0.86);
    m.box([0, -0.034, d], [w, 0.068, size - 0.0033], M.floor, c);
  }
  m.box([0, -0.061, (start + end) / 2], [w, 0.114, end - start], M.wood, ebony);
  m.box([0, 2.591, (start + end) / 2], [w, 0.082, end - start], M.stone, 0x443849);
  if (cross) {
    const center = (start + end) * 0.5;
    m.box([0, 0.002, center], [1.063, 0.004, end - start], M.velvet, carpet);
    for (const s of [-1, 1])
      for (const [p, width] of [
        [0.433, 0.016],
        [0.469, 0.024],
        [0.493, 0.006],
      ]) {
        m.box([s * p, 0.0045, center], [width, 0.001, end - start], M.cloth, 0xa37953);
      }
  }
}
function gallery(groups, lamps, side, seed) {
  const random = rng(seed);
  const intervals = [1.21, 5.83, 11.88, 17.11, 24.28];
  for (let j = 0; j < intervals.length - 1; j++) {
    const m = new Forms(),
      a = intervals[j],
      b = intervals[j + 1];
    m.space(frame([0, 0, 2.5], side * PI * 0.5), () => floor(m, a, b, true, random));
    for (let s of [-1, 1]) {
      const z = 2.5 - s * 0.95;
      const wallAt = (d, y, depth = 0, roll = 0) => frame([side * d, y, z + s * depth], s === 1 ? 0 : PI, 0, roll);
      m.space(wallAt((a + b) * 0.5, 0), () => wallpaper(m, b - a, Math.round(b - a), j < 2));
      for (const d of [4, 9, 14, 19]) {
        if (d < a || d >= b) continue;
        const wall = wallAt(d, 2.035, 0.034);
        m.space(wall, () => sconce(m, j === 0));
        lamps.push(point(wall, [0, 0.031, 0.207]));
      }
      if (s > 0) {
        for (const d of [6.8, 12.8, 19.6]) if (d >= a && d < b) m.space(wallAt(d, 0), () => sideDoor(m, -side));
      }
      const paintings = s > 0 ? [2.51, 5.1, 11.54, 16, 21.72] : [3.07, 7.25, 11.09, 13.15, 17.78, 22];
      for (const d of paintings)
        if (d >= a && d < b)
          m.space(wallAt(d, 1.602, 0.054, (random() - 0.5) * 0.28), () => framePicture(m, random));
    }
    for (const d of [1.468, 5.56, 9.45, 14.58, 18.19, 23.04]) {
      if (d >= a && d < b) m.space(frame([side * d, 0, 2.5], PI * 0.5), () => arch(m, false));
    }
    if (j === 0) {
      m.space(frame([side * 1.7, 0, 3.275]), () => pillar(m));
      m.space(frame([side * 5, 0, 3.162], PI + 0.294 * side), () => chair(m, seed));
    }
    if (j === 1) m.space(frame([side * 10, 0, 1.597]), () => library(m, seed));
    if (j === 2) m.space(frame([side * 16, 0, 3.162], PI), () => trunk(m));
    if (j === 3) {
      m.space(frame([side * 24.24, 0, 2.5], -side * PI * 0.5), () => {
        wallpaper(m, 1.91, 2, false);
        sideDoor(m, 1);
      });
    }
    groups.push(chunk(m));
  }
}
function entry(groups, lamps, random) {
  const m = new Forms();
  m.space(frame([0, 0, 0]), () => floor(m, -1.724, 1.55, false, random));
  m.space(frame([0, 0, 2.5], PI * 0.5), () => floor(m, -1.21, 1.21, true, random));
  m.space(frame([0, 0, 3.45], PI), () => wallpaper(m, 2.42, 3));
  for (const s of [-1, 1]) {
    m.space(frame([s * 1.21, 0, -0.079], -s * PI * 0.5), () => wallpaper(m, 3.258, 4));
    m.space(frame([s * 1.145, 1.596, 0.296], -s * PI * 0.5, 0, 0.05 * s), () => framePicture(m, random));
    m.box([s * 1.018, 1.28, -1.676], [0.425, 2.56, 0.136], M.damask, plaster);
    m.box([s * 0.88, 1.174, -1.496], [0.128, 2.348, 0.159], M.wood, ebony);
    m.box([s * 0.873, 1.202, -1.396], [0.022, 2.285, 0.057], M.brass, bronze);
    const wall = frame([s * 1.148, 1.765, -1.04], -s * PI * 0.5);
    m.space(wall, () => sconce(m));
    lamps.push(point(wall, [0, 0.031, 0.207]));
  }
  m.box([0, 2.382, -1.666], [1.815, 0.342, 0.16], M.wood, ebony);
  m.box([0, 2.266, -1.476], [1.863, 0.139, 0.18], M.wood, walnut);
  m.box([0, 2.347, -1.426], [1.974, 0.054, 0.188], M.wood, oak);
  m.box([0, 2.212, -1.372], [1.849, 0.018, 0.037], M.brass, bronze);
  for (let j = -1; j <= 0; j++) m.space(frame([0, 0, 1.377 + j * 1.36]), () => arch(m, true));
  groups.push(chunk(m));
}
function doorLeaf() {
  const m = new Forms();
  m.space(frame([0.819, 0, 0.055]), () => panel(m, 1.631, 2.195, true));
  // Scrollwork and a brass escutcheon mounted to the moving leaf.
  for (let s of [-1, 1]) {
    for (const y of [0.545, 1.565]) {
      m.tube(
        [
          [0.82, y - 0.184, 0.089],
          [0.82 + s * 0.184, y, 0.09],
          [0.82 + s * 0.366, y + 0.031, 0.09],
          [0.82 + s * 0.392, y + 0.129, 0.089],
          [0.82 + s * 0.306, y + 0.162, 0.089],
          [0.82 + s * 0.284, y + 0.094, 0.089],
        ],
        0.009,
        M.brass,
        bronze,
        6,
        19,
      );
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = i * PI * 0.25;
    m.space(frame([0.819, 1.56, 0.093], 0, 0, a), () => {
      m.tube(
        [
          [0, 0, 0],
          [0.037, 0.077, 0.005],
          [0, 0.188, 0.01],
          [-0.037, 0.077, 0.005],
          [0, 0, 0],
        ],
        0.008,
        M.brass,
        bronze,
        5,
        11,
      );
    });
  }
  rosette(m, [0.819, 1.56, 0.111], 0.072, M.brass, bronze, 16);
  m.box([1.416, 1.065, 0.13], [0.092, 0.346, 0.039], M.iron, metal);
  for (const y of [0.928, 1.203]) rosette(m, [1.416, y, 0.152], 0.03);
  rosette(m, [1.416, 1.093, 0.147], 0.054);
  m.ellipsoid([1.416, 1.093, 0.215], [0.056, 0.054, 0.073], M.brass, bronze, 14, 8);
  for (const h of [0.242, 1.105, 1.903]) {
    m.turn(
      [0, h, 0],
      [
        [0, 0],
        [0.022, 0.015],
        [0.021, 0.186],
        [0, 0.208],
      ],
      M.brass,
      bronze,
      12,
    );
  }
  return m.build();
}
export function house() {
  const groups = [],
    lamps = [];
  entry(groups, lamps, rng(172));
  gallery(groups, lamps, -1, 1849);
  gallery(groups, lamps, 1, 1236);
  return { groups, lamps, door: doorLeaf() };
}
