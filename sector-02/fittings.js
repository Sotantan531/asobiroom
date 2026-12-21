// Hand-built furnishings for the four audible distances. Local +Z faces
// out of a wall. Local Y=0 is floor level on both branches of the hall.
import { MAT as M, frame, TAU, rng, blend, clamp } from './forms.js?v=20261220';
export const oak = 0x694634,
  walnut = 0x47303a,
  ebony = 0x281e2a,
  metal = 0x45383b,
  bronze = 0xbc864a,
  pale = 0xd4a46c;
export const PI = Math.PI;

// Continuous mitred moulding with an undercut and a light-catching bevel.
export function moulding(m, x, y, z, w, h, size, c = oak, mat = M.wood) {
  const rows = [
    [0, 0],
    [0.13, 0.45],
    [0.34, 0.8],
    [0.54, 0.82],
    [0.63, 0.57],
    [0.82, 0.47],
    [1, 0.15],
    [1, -0.12],
  ];
  for (let i = 0; i < 4; i++) {
    m.grid(
      1,
      rows.length - 1,
      (u, v, k, j) => {
        const [r, t] = rows[j],
          d = r * size;
        const q = (i + k) % 4;
        return [
          x + (q === 0 || q === 3 ? -1 : 1) * (w * 0.5 - d),
          y + (q < 2 ? -1 : 1) * (h * 0.5 - d),
          z + size * t,
        ];
      },
      mat,
      c,
    );
  }
}
export function rosette(m, [x, y, z], r, mat = M.brass, c = bronze, count = 12) {
  m.space(frame([x, y, z], 0, PI * 0.5), () => {
    m.turn(
      [0, 0, 0],
      [
        [0, 0],
        [r, 0],
        [r, 0.12 * r],
        [0.78 * r, 0.24 * r],
        [0.66 * r, 0.18 * r],
        [0.4 * r, 0.19 * r],
        [0.25 * r, 0.34 * r],
        [0, 0.41 * r],
      ],
      mat,
      c,
      count,
    );
  });
}
export function sconce(m, detail = 1) {
  const brass = 0xb18447;
  rosette(m, [0, -0.066, 0], 0.119, M.brass, brass, 12);
  m.tube(
    [
      [0, -0.076, 0.032],
      [0, -0.124, 0.104],
      [0, -0.153, 0.176],
      [0, -0.096, 0.207],
    ],
    0.014,
    M.brass,
    brass,
    6,
    5,
  );
  m.turn(
    [0, 0, 0.207],
    [
      [0, -0.163],
      [0.018, -0.154],
      [0.026, -0.131],
      [0.024, -0.108],
      [0.062, -0.088],
      [0.085, -0.075],
      [0.084, -0.051],
      [0, -0.051],
    ],
    M.brass,
    brass,
    9,
  );
  m.turn(
    [0, 0, 0.207],
    [
      [0, -0.054],
      [0.069, -0.054],
      [0.095, 0.116],
      [0.056, 0.148],
      [0, 0.149],
    ],
    M.glow,
    0xff9e4b,
    9,
  );
  m.turn(
    [0, 0, 0.207],
    [
      [0, 0.112],
      [0.105, 0.112],
      [0.111, 0.128],
      [0.09, 0.143],
      [0.036, 0.173],
      [0.022, 0.192],
      [0.008, 0.2],
      [0, 0.2],
    ],
    M.brass,
    brass,
    9,
  );
  for (let k = 0; k < 6; k++) {
    const a = (k * PI) / 3,
      x = Math.sin(a),
      z = Math.cos(a);
    m.tube(
      [
        [0.071 * x, -0.054, 0.207 + 0.071 * z],
        [0.095 * x, 0.125, 0.207 + 0.095 * z],
      ],
      0.005,
      M.iron,
      metal,
      4,
    );
  }
  if (detail) {
    for (let s of [-1, 1]) {
      m.tube(
        [
          [0, -0.2, 0.006],
          [s * 0.064, -0.16, 0.017],
          [s * 0.044, -0.089, 0.032],
          [0, -0.029, 0.033],
          [s * 0.082, 0.08, 0.022],
          [0, 0.141, 0.006],
        ],
        0.009,
        M.brass,
        pale,
        6,
        14,
      );
    }
  }
}
export function pillar(m) {
  const rows = [
    [0, 0.126],
    [0.104, 0.126],
    [0.136, 0.119],
    [0.152, 0.106],
    [0.181, 0.096],
    [0.223, 0.082],
    [0.274, 0.083],
    [0.289, 0.097],
    [0.312, 0.093],
    [0.329, 0.085],
    [0.418, 0.081],
    [1.812, 0.069],
    [1.92, 0.075],
    [1.953, 0.099],
    [1.978, 0.102],
    [2.035, 0.088],
    [2.118, 0.085],
    [2.22, 0.098],
    [2.247, 0.109],
    [2.274, 0.116],
    [2.335, 0.122],
    [2.356, 0.143],
    [2.42, 0.151],
    [2.55, 0.151],
  ];
  m.loft(rows, M.wood, 0x4b3133, 16, ([x, y, z], a, v) => ({
    p: [x, y, z],
    color: blend(ebony, oak, 0.5 + 0.38 * Math.cos(8 * a)),
  }));
  for (const y of [0.285, 1.957, 2.236]) {
    m.turn(
      [0, y, 0],
      [
        [0.095, 0],
        [0.11, 0.008],
        [0.109, 0.024],
        [0.092, 0.032],
      ],
      M.brass,
      bronze,
      16,
    );
  }
  for (const y of [0.062, 2.479]) m.box([0, y, 0], [0.303, 0.124, 0.306], M.wood, walnut);
}
export function chair(m, seed) {
  const random = rng(seed);
  for (let side of [-1, 1]) {
    for (let back of [-1, 1]) {
      const x = side * 0.202,
        z = 0.133 * back;
      m.turn(
        [x, 0, z],
        [
          [0.023, 0],
          [0.031, 0.032],
          [0.025, 0.05],
          [0.018, 0.088],
          [0.021, 0.164],
          [0.019, 0.193],
          [0.033, 0.28],
          [0.026, 0.298],
          [0.032, 0.355],
          [0.024, 0.407],
        ],
        M.wood,
        oak,
        9,
      );
      if (back < 0)
        m.turn(
          [x, 0, z],
          [
            [0.02, 0.425],
            [0.021, 0.73],
            [0.029, 0.94],
            [0.027, 1.071],
            [0.044, 1.089],
            [0.028, 1.112],
            [0.013, 1.151],
            [0, 1.157],
          ],
          M.wood,
          oak,
          10,
        );
    }
    m.box([side * 0.206, 0.209, 0], [0.028, 0.035, 0.29], M.wood, walnut);
  }
  m.box([0, 0.399, 0], [0.492, 0.068, 0.357], M.wood, oak);
  m.loft(
    [
      [0.431, 0.005],
      [0.433, 0.259, 0.186],
      [0.46, 0.265, 0.187],
      [0.487, 0.248, 0.179],
      [0.506, 0.12, 0.08],
      [0.508, 0],
    ],
    M.velvet,
    0x924653,
    20,
  );
  const curve = (y, z) => [
    [-0.21, y, z],
    [-0.095, y + 0.046, z],
    [0, y + 0.083, z],
    [0.095, y + 0.046, z],
    [0.21, y, z],
  ];
  m.tube(curve(0.986, -0.131), 0.047, M.wood, oak, 8, 12, 0.63);
  m.tube(curve(0.989, -0.095), 0.009, M.brass, bronze, 6, 10);
  m.box([0, 0.583, -0.136], [0.41, 0.057, 0.043], M.wood, walnut);
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.066,
      h = j === 1 ? 0.191 : 0.465 - 0.047 * Math.abs(j);
    m.tube(
      [
        [x, 0.57, -0.135],
        [x * 0.9, 0.57 + h * 0.35, -0.105],
        [x, 0.57 + h * 0.63, -0.107],
        [x, 0.57 + h, -0.136 - 0.017 * random()],
      ],
      (t) => 0.012 + 0.009 * Math.sin(t * TAU) ** 2,
      M.wood,
      oak,
      7,
      7,
    );
  }
  rosette(m, [0, 1.071, -0.096], 0.038);
}
export function library(m, seed) {
  const random = rng(seed),
    covers = [0x88403f, 0x645462, 0x3f5f64, 0x825133, 0x3d3548, 0x95826d];
  m.box([0, 1.001, 0], [1.109, 2.002, 0.055], M.wood, ebony);
  for (let s of [-1, 1]) {
    m.box([s * 0.532, 1, 0.141], [0.061, 2, 0.312], M.wood, oak);
    m.box([s * 0.528, 1.021, 0.301], [0.09, 1.965, 0.058], M.wood, walnut);
    m.box([s * 0.528, 1.021, 0.333], [0.012, 1.856, 0.01], M.brass, bronze);
  }
  for (let j = 0; j < 6; j++) {
    const y = 0.062 + j * 0.372;
    m.box([0, y, 0.162], [1.125, 0.056, 0.32], M.wood, oak);
    m.box([0, y, 0.324], [1.13, 0.024, 0.017], M.wood, 0x865843);
    if (j === 5) break;
    let x = -0.487;
    while (x < 0.446) {
      const w = 0.043 + random() * 0.051,
        h = 0.209 + random() * 0.102;
      if (x + w > 0.489) break;
      const mid = x + w / 2,
        z = 0.148 + random() * 0.026;
      const color = covers[Math.floor(random() * covers.length)];
      m.box([mid, y + 0.028 + h * 0.5, z], [w - 0.004, h, 0.19], M.leather, color);
      m.box([mid, y + 0.027 + h, z], [w * 0.66, 0.004, 0.169], M.cloth, 0xbfa077);
      for (const q of [0.18, 0.76])
        m.box([mid, y + 0.028 + h * q, z + 0.097], [w * 0.88, 0.011, 0.006], M.brass, bronze);
      x += w;
    }
  }
  m.box([0, 1.962, 0.161], [1.18, 0.076, 0.358], M.wood, walnut);
  m.box([0, 2.012, 0.151], [1.228, 0.038, 0.39], M.wood, oak);
}
export function trunk(m) {
  m.box([0, 0.316, 0], [1.25, 0.632, 0.376], M.leather, 0x795447);
  for (const y of [0.047, 0.563]) m.box([0, y, 0], [1.292, 0.05, 0.392], M.iron, metal);
  for (const x of [-0.537, 0.491]) m.box([x, 0.336, 0.194], [0.071, 0.63, 0.016], M.brass, bronze);
  rosette(m, [0, 0.549, 0.196], 0.041);
  // Old sheet folded over the lid, falling unevenly across two faces.
  for (const side of [-1, 1]) {
    m.grid(
      24,
      10,
      (u, v) => {
        const k = v ** 1.7,
          wave = Math.sin(u * 32 + 0.46) * 0.048 + 0.035 * Math.sin(56 * u - 0.8 * v);
        const x = 0.64 * (u - 0.5) - 0.087 + v * 0.116;
        const y = 0.667 - 0.38 * k + 0.035 * Math.cos(u * 9) * k + 0.048 * v * wave;
        const z = side * (0.018 + 0.213 * Math.min(1, v * 3.43) + 0.022 * Math.cos(u * 19) * k + 0.018 * wave);
        return { p: [x, y, z], color: blend(0xa39eaa, 0xd9cfc0, clamp(0.49 + wave * 6)) };
      },
      M.cloth,
      pale,
      { reverse: side > 0 },
    );
  }
  m.box([0, 0.636, 0], [1.314, 0.052, 0.431], M.wood, 0x795d4b);
}
