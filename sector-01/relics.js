// Movable ironwork and pickups. All are rendered by both backends.
import { Casting, material as M, TAU } from './metalwork.js?v=20261223garden';
import { mapScale } from './layout.js?v=20261223garden';

export const gateZ = 40.9 * mapScale,
  gateHalf = 0.645 * mapScale;
export function lantern(b, x, y, z, small = false) {
  const { iron, agedBrass: rim, ember } = M;
  b.turn(
    iron,
    x,
    y,
    z,
    [
      [0.102, 0],
      [0.102, 0.04],
      [0.056, 0.058],
      [0.029, 0.085],
      [0.029, 0.132],
      [0.138, 0.157],
      [0.138, 0.178],
    ],
    6,
    true,
  );
  b.turn(
    ember,
    x,
    y,
    z,
    [
      [0.082, 0.178],
      [0.111, 0.394],
    ],
    6,
    true,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6,
      c = Math.cos(a),
      s = Math.sin(a);
    b.wire(
      iron,
      [
        [x + c * 0.089, y + 0.176, z + s * 0.089],
        [x + c * 0.118, y + 0.399, z + s * 0.118],
      ],
      0.009,
      4,
    );
  }
  b.turn(
    rim,
    x,
    y,
    z,
    [
      [0.136, 0.392],
      [0.14, 0.409],
      [0.13, 0.423],
    ],
    6,
    true,
  );
  b.turn(
    iron,
    x,
    y,
    z,
    [
      [0.154, 0.423],
      [0.08, 0.484],
      [0.026, 0.507],
      [0.026, 0.535],
      [0, 0.574],
    ],
    6,
    true,
  );
  if (!small) b.ring(rim, x, y + 0.556, z, 0.037, 0.048, 0.007, 10);
}
function door(sign) {
  const b = new Casting(),
    w = gateHalf;
  for (let j = 0; j <= 6; j++) {
    const x = sign * (0.025 + (j * (w - 0.05)) / 6),
      f = j / 6,
      h = 1.78 + 0.18 * f;
    b.box(M.iron, x - 0.014, 0.06, -0.021, 0.028, h - 0.06, 0.042);
    b.turn(
      M.agedBrass,
      x,
      h,
      0,
      [
        [0.029, -0.034],
        [0.029, 0],
        [0.013, 0.01],
        [0.044, 0.038],
        [0, 0.12],
      ],
      5,
      true,
    );
    if (j % 2 === 0) {
      b.turn(
        M.agedBrass,
        x,
        0.57,
        0,
        [
          [0.014, -0.18],
          [0.031, -0.05],
          [0.043, -0.02],
          [0.031, 0],
          [0.014, 0.14],
        ],
        6,
        true,
      );
    }
  }
  for (const y of [0.13, 0.85, 1.45]) {
    b.box(M.iron, Math.min(0, sign * w), y, -0.029, w, 0.045, 0.058);
    b.box(M.agedBrass, Math.min(0, sign * w), y + 0.035, -0.033, w, 0.008, 0.066);
    b.turn(
      M.agedBrass,
      sign * 0.022,
      y - 0.042,
      0,
      [
        [0.045, 0],
        [0.045, 0.127],
        [0.02, 0.135],
      ],
      8,
    );
  }
  for (const y of [0.28, 1.03, 1.31, 1.61]) {
    for (let i = 0; i < 3; i++) b.ring(M.iron, sign * (0.126 + 0.193 * i), y, -0.026, 0.088, 0.116, 0.013, 10);
  }
  return b.build();
}
function chains() {
  const b = new Casting();
  const deg = 0.43,
    len = gateHalf * 1.88;
  for (const slope of [-1, 1]) {
    const a = Math.atan2(slope * deg, len),
      s = Math.sin(a),
      c = Math.cos(a);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12 - 0.5;
      const path = Array.from({ length: 14 }, (_, j) => {
        const m = (j * TAU) / 14,
          u = 0.074 * Math.cos(m),
          v = 0.041 * Math.sin(m),
          flat = i % 2 === 1;
        return [
          t * len + u * c - v * s * (flat ? 1 : 0.29),
          1.03 + slope * t * deg + u * s + v * c * (flat ? 1 : 0.29),
          -0.095 + (flat ? 0 : v),
        ];
      });
      b.wire(i % 2 ? M.gold : M.agedBrass, path, 0.013, 6, true);
    }
  }
  const arc = Array.from({ length: 17 }, (_, j) => [
    0.067 * Math.cos((Math.PI * j) / 16),
    1 + 0.092 * Math.sin((Math.PI * j) / 16),
    -0.138,
  ]);
  b.wire(M.gold, arc, 0.016, 7);
  b.box(M.agedBrass, -0.098, 0.835, -0.192, 0.196, 0.167, 0.118);
  b.box(M.gold, -0.09, 0.85, -0.196, 0.18, 0.137, 0.012);
  b.ring(M.agedBrass, 0, 0.921, -0.205, 0.049, 0.049, 0.006);
  b.box(M.dark, -0.009, 0.887, -0.207, 0.018, 0.033, 0.016);
  b.face(M.dark, [-0.019, 0.925, -0.209], [0, 0.946, -0.209], [0.019, 0.925, -0.209], [0, 0.905, -0.209]);
  return b.build();
}
function shard() {
  const b = new Casting();
  // Split facets read as a cut crystal even against a light background.
  for (let i = 0; i < 6; i++) {
    const p = (k) => [Math.sin((k * TAU) / 6) * 0.119, 0, Math.cos((k * TAU) / 6) * 0.119];
    b.face([M.gold, M.sun, M.gold][i % 3], [0, 0.213, 0], p(i), p(i + 1));
    b.face([M.agedBrass, M.gold, M.sun][i % 3], [0, -0.213, 0], p(i + 1), p(i));
  }
  for (const t of [0, Math.PI / 2]) {
    const r = 0.169,
      x = Math.cos(t) * r,
      z = Math.sin(t) * r;
    b.wire(
      M.gold,
      [
        [0, -0.272, 0],
        [x, 0, z],
        [0, 0.272, 0],
        [-x, 0, -z],
      ],
      0.007,
      5,
      true,
    );
  }
  for (const y of [-0.271, 0.271])
    b.turn(
      M.sun,
      0,
      y,
      0,
      [
        [0, -0.036],
        [0.02, 0],
        [0, 0.036],
      ],
      6,
      true,
    );
  return b.build();
}
function receiver() {
  const b = new Casting();
  b.box(M.iron, -0.18, 0.011, -0.126, 0.36, 0.54, 0.252);
  b.box(M.patina, -0.163, 0.04, -0.144, 0.326, 0.493, 0.287);
  // Aerial, handle, straps and matching dials on the two faces.
  b.turn(
    M.steel,
    0.105,
    0.52,
    0,
    [
      [0.024, 0],
      [0.024, 0.064],
      [0.011, 0.068],
      [0.008, 0.325],
      [0.016, 0.333],
      [0, 0.359],
    ],
    8,
  );
  b.wire(
    M.cedar,
    [
      [-0.128, 0.53, 0],
      [-0.128, 0.623, 0],
      [-0.11, 0.65, 0],
      [0.04, 0.65, 0],
      [0.058, 0.623, 0],
      [0.058, 0.53, 0],
    ],
    0.022,
  );
  for (const y of [0.037, 0.494]) b.box(M.agedBrass, -0.184, y, -0.149, 0.368, 0.031, 0.298);
  for (const s of [-1, 1]) {
    const z = s * 0.147;
    b.box(M.dark, -0.136, 0.278, z - 0.014, 0.272, 0.186, 0.028);
    b.box(M.cyan, -0.115, 0.301, z - 0.018, 0.23, 0.138, 0.036);
    b.ring(M.patina, 0, 0.37, s * 0.168, 0.056, 0.056, 0.006, 16);
    b.wire(
      M.patina,
      [
        [0, 0.37, s * 0.168],
        [0.028, 0.418, s * 0.168],
      ],
      0.005,
      4,
    );
    for (let k = 0; k < 4; k++) b.box(M.dark, -0.129, 0.115 + k * 0.032, z - 0.004, 0.142, 0.013, 0.008);
    b.ring(M.agedBrass, 0.089, 0.177, s * 0.151, 0.042, 0.042, 0.014, 12);
  }
  b.turn(
    M.cyan,
    0.105,
    0.867,
    0,
    [
      [0, -0.032],
      [0.025, 0],
      [0, 0.032],
    ],
    6,
    true,
  );
  return b.build();
}
export function trapMeshes(s) {
  // The original .27 spacing, vertical translation and plate footprint are
  // shared with the .23 danger threshold in traps.js.
  const a = s.halfX,
    d = s.halfZ,
    plate = new Casting(),
    teeth = new Casting();
  plate.box(M.iron, -a, 0.006, -d, a * 2, 0.023, d * 2);
  for (let x = -a + 0.13; x < a - 0.06; x += 0.27)
    for (let z = -d + 0.13; z < d - 0.06; z += 0.27) {
      plate.box(M.dark, x - 0.065, 0.03, z - 0.065, 0.13, 0.012, 0.13);
      teeth.turn(
        M.steel,
        x,
        0,
        z,
        [
          [0.068, 0.035],
          [0.002, 0.82],
        ],
        6,
        true,
      );
    }
  for (const z of [-d + 0.015, d - 0.04]) plate.box(M.alarm, -a, 0.033, z, a * 2, 0.013, 0.025);
  for (const x of [-a + 0.015, a - 0.04]) plate.box(M.alarm, x, 0.033, -d + 0.04, 0.025, 0.013, d * 2 - 0.08);
  return [plate.build(), teeth.build()];
}
export function relics() {
  return { left: door(1), right: door(-1), lock: chains(), shard: shard(), detector: receiver() };
}
