// Individual pieces are built around the joints that carry them. +Z is
// the figure's front. Upper/lower limbs extend down their local -Y axis.
import { Forms, MAT as M, blend, mix, smooth, clamp } from './forms.js?v=20261220';
const black = 0x191421,
  velvet = 0x3b2f42,
  fabric = 0x544957,
  border = 0x88736c,
  brass = 0xb98f55;
const pale = 0xa49ba2;
export const upperLeg = 0.468,
  shin = 0.444,
  upperArm = 0.483,
  lowerArm = 0.456,
  sole = 0.104;

function clothing() {
  const m = new Forms();
  // Fraying tails, a high corseted waist, raised brocade shoulders.
  const silhouette = [
    [-0.33, 0.269, 0.257, 0, -0.039],
    [-0.3, 0.264, 0.25, 0, -0.037],
    [-0.24, 0.25, 0.226, 0, -0.024],
    [-0.17, 0.238, 0.215],
    [-0.12, 0.235, 0.209],
    [-0.018, 0.223, 0.19],
    [0.094, 0.181, 0.15],
    [0.161, 0.15, 0.127],
    [0.252, 0.16, 0.133],
    [0.37, 0.185, 0.151],
    [0.483, 0.212, 0.166, 0, 0.008],
    [0.542, 0.228, 0.171, 0, 0.018],
    [0.607, 0.25, 0.152, 0, 0.027],
    [0.644, 0.293, 0.149, 0, 0.034],
    [0.68, 0.311, 0.136, 0, 0.028],
    [0.715, 0.242, 0.124, 0, 0.022],
    [0.763, 0.107, 0.101, 0, 0.019],
    [0.854, 0.073, 0.066, 0, -0.007],
    [0.93, 0.07, 0.061, 0, -0.019],
    [0.948, 0, 0, 0, -0.021],
  ];
  m.loft(silhouette, M.velvet, velvet, 54, ([x, y, z], a, t, i) => {
    const lower = 1 - smooth((y + 0.3) / 0.36);
    const k = 0.96 + 0.026 * Math.cos(a * 18) + 0.017 * Math.sin(a * 11 + y * 8);
    const ox = x * mix(1, k, lower),
      oz = z * mix(1, k, lower);
    const back = (1 - Math.cos(a)) * 0.5;
    const hem =
      clamp((0.03 - y) / 0.36) *
      (-0.23 * back + 0.17 * (1 - back) + 0.031 * Math.sin(a * 7) + 0.019 * Math.cos(a * 11));
    const v = 0.46 + 0.26 * Math.cos(a * 18 + y * 2) + 0.076 * Math.sin(i * 53);
    const color = blend(black, fabric, clamp(v - 0.34 * lower + 0.45 * smooth((y - 0.57) / 0.18)));
    return { p: [ox, y + hem, oz - lower * 0.028], color };
  });
  // A short leather waist binding, side lacing, front catches.
  m.loft(
    [
      [0.022, 0.219, 0.18],
      [0.028, 0.22, 0.181],
      [0.081, 0.195, 0.161],
      [0.108, 0.178, 0.153],
    ],
    M.leather,
    0x30222c,
    30,
  );
  for (const y of [0.026, 0.094]) {
    const s = y < 0.07 ? 1 : 0.856;
    m.loft(
      [
        [y, 0.224 * s, 0.186 * s],
        [y + 0.008, 0.222 * s, 0.187 * s],
      ],
      M.brass,
      border,
      32,
    );
  }
  for (const row of [0, 1, 2, 3, 4, 5]) {
    const y = 0.167 + row * 0.069,
      z = [0.132, 0.14, 0.15, 0.159, 0.172, 0.188][row];
    const w = 0.057 + row * 0.011;
    for (const sign of [-1, 1]) {
      m.tube(
        [
          [sign * 0.018, y, z + 0.014],
          [sign * w, y + 0.008, z * 0.888],
          [sign * w * 1.42, y + 0.038, z * 0.719],
        ],
        0.008,
        M.cloth,
        0x8c807b,
        6,
        5,
      );
      m.ellipsoid([sign * 0.021, y, z + 0.013], [0.009, 0.012, 0.01], M.brass, brass, 7, 4);
    }
    m.tube(
      [
        [-0.024, y, z + 0.014],
        [0.023, y, z + 0.015],
      ],
      0.004,
      M.brass,
      brass,
      5,
    );
  }
  for (const sign of [-1, 1]) {
    m.tube(
      [
        [0, 0.089, 0.17],
        [sign * 0.081, 0.239, 0.13],
        [sign * 0.163, 0.461, 0.128],
        [sign * 0.237, 0.638, 0.138],
        [sign * 0.275, 0.704, 0.067],
      ],
      0.009,
      M.cloth,
      border,
      7,
      14,
    );
    m.tube(
      [
        [sign * 0.05, 0.081, -0.159],
        [sign * 0.082, 0.224, -0.124],
        [sign * 0.141, 0.477, -0.126],
        [sign * 0.207, 0.64, -0.076],
        [sign * 0.148, 0.729, -0.056],
      ],
      0.006,
      M.cloth,
      border,
      6,
      11,
    );
  }
  // Stand collar, pleated edge, cameo clasp.
  m.loft(
    [
      [0.648, 0.182, 0.14, 0, 0.029],
      [0.678, 0.154, 0.127, 0, 0.039],
      [0.748, 0.117, 0.122, 0, 0.041],
      [0.82, 0.137, 0.119, 0, 0.047],
    ],
    M.cloth,
    black,
    48,
    ([x, y, z], a, t, i) => ({
      p: [x, y + t * 0.045 * (1 - Math.cos(a)), z],
      color: blend(0x6e5765, 0x241d2a, 0.48 + 0.46 * Math.cos(i * 2.48)),
    }),
  );
  m.ellipsoid([0, 0.65, 0.196], [0.048, 0.059, 0.012], M.brass, brass, 14, 7);
  m.ellipsoid([0, 0.65, 0.21], [0.033, 0.045, 0.014], M.glass, 0x733641, 14, 7);
  return m.build();
}
function arm() {
  const m = new Forms();
  m.loft(
    [
      [-upperArm - 0.024, 0.026],
      [-upperArm, 0.058],
      [-0.456, 0.07],
      [-0.42, 0.074],
      [-0.305, 0.069],
      [-0.245, 0.078],
      [-0.198, 0.085],
      [-0.18, 0.095],
      [-0.085, 0.129],
      [-0.036, 0.139],
      [0.014, 0.126],
      [0.058, 0.101],
      [0.087, 0.074],
      [0.101, 0.024],
      [0.104, 0],
    ],
    M.velvet,
    velvet,
    24,
    ([x, y, z], a, v) => {
      const p = Math.cos(a * 12 + y * 3),
        t = smooth((y + 0.235) * 9);
      return {
        p: [x * (1 + p * 0.057 * t), y, z * (1 + p * 0.057 * t)],
        color: blend(black, fabric, 0.42 + (0.18 + 0.23 * t) * p),
      };
    },
  );
  m.loft(
    [
      [-0.206, 0.089],
      [-0.197, 0.092],
      [-0.165, 0.109],
    ],
    M.leather,
    border,
    18,
  );
  m.loft(
    [
      [-0.201, 0.096],
      [-0.195, 0.098],
    ],
    M.brass,
    brass,
    18,
  );
  return m.build();
}
function forearm() {
  const m = new Forms();
  m.loft(
    [
      [-lowerArm - 0.02, 0.027],
      [-lowerArm, 0.047],
      [-0.404, 0.048],
      [-0.308, 0.053],
      [-0.218, 0.064],
      [-0.141, 0.069],
      [-0.084, 0.071],
      [-0.021, 0.06],
      [0.013, 0.052],
      [0.029, 0.03],
      [0.041, 0],
    ],
    M.skin,
    pale,
    16,
    ([x, y, z], a, v) => ({
      p: [x, y, z - 0.012 * Math.sin(v * Math.PI)],
      color: blend(shade, pale, 0.57 + 0.27 * Math.sin(a * 5 + y * 3)),
    }),
  );
  m.loft(
    [
      [-0.209, 0.104, 0.118, 0, -0.016],
      [-0.133, 0.088, 0.085, 0, -0.013],
      [-0.077, 0.082, 0.087, 0, -0.01],
      [0.028, 0.068],
    ],
    M.cloth,
    velvet,
    28,
    ([x, y, z], a, t, i) => ({
      p: [x, y + (1 - t) ** 4 * (0.036 * Math.cos(a * 5) - 0.085 * (i % 3 === 0 ? 1 : 0)), z],
      color: blend(black, fabric, 0.28 + 0.21 * Math.sin(a * 11)),
    }),
  );
  for (const y of [-0.406, -0.375]) {
    m.loft(
      [
        [y - 0.012, 0.054],
        [y, 0.058],
        [y + 0.013, 0.054],
      ],
      M.iron,
      border,
      14,
    );
  }
  return m.build();
}
const shade = 0x605466;
function fingers(side) {
  const m = new Forms();
  m.loft(
    [
      [-0.19, 0.016, 0.013],
      [-0.17, 0.066, 0.029],
      [-0.145, 0.074, 0.033],
      [-0.106, 0.073, 0.036],
      [-0.069, 0.058, 0.031],
      [-0.019, 0.042, 0.035],
      [0.01, 0.04, 0.038],
      [0.023, 0.018, 0.021],
      [0.024, 0],
    ],
    M.skin,
    pale,
    17,
    ([x, y, z], a, t) => ({
      p: [x, y, z - y * y * 0.58],
      color: blend(pale, shade, 0.22 + 0.17 * Math.cos(a * 8)),
    }),
  );
  for (let j = 0; j < 4; j++) {
    const x = side * (j - 1.5) * 0.034,
      l = [0.182, 0.207, 0.198, 0.147][j],
      spread = side * (j - 1.5) * 0.029;
    const curl = 0.014 + j * 0.017;
    const nodes = [
      [x, -0.142, 0.019],
      [x + spread * 0.42, -0.192, 0.037],
      [x + spread, -0.167 - l * 0.49, 0.048 + curl * 0.25],
      [x + spread * 1.1, -0.144 - l * 0.81, 0.053 + curl * 0.7],
      [x + spread * 0.81, -0.161 - l, 0.034 + curl],
    ];
    const radius = (t) => (0.017 - 0.009 * t) * (0.93 + 0.081 * Math.cos(6 * Math.PI * t));
    m.tube(nodes, radius, M.skin, pale, 8, 12);
    const [u, y, z] = nodes[4];
    m.tube(
      [
        [u, y + 0.01, z + 0.005],
        [u, y - 0.01, z],
        [u - 0.01 * side, y - 0.052, z - 0.026],
      ],
      (t) => 0.009 - 0.0087 * t,
      M.bone,
      0x62515a,
      6,
      6,
      0.64,
    );
    m.tube(
      [
        [x * 0.33, -0.02, -0.031],
        [x * 0.8, -0.095, -0.022],
        [x, -0.144, -0.012],
      ],
      0.004,
      M.skin,
      0x917884,
      5,
      5,
    );
  }
  m.tube(
    [
      [-0.042 * side, -0.051, 0.006],
      [-0.087 * side, -0.102, 0.035],
      [-0.109 * side, -0.15, 0.091],
      [-0.111 * side, -0.206, 0.118],
    ],
    (t) => 0.027 - 0.018 * t,
    M.skin,
    pale,
    8,
    10,
  );
  m.tube(
    [
      [-0.111 * side, -0.201, 0.118],
      [-0.093 * side, -0.239, 0.131],
    ],
    (t) => 0.011 - 0.0105 * t,
    M.bone,
    shade,
    6,
  );
  return m.build();
}
function trousers() {
  const m = new Forms();
  m.loft(
    [
      [-upperLeg - 0.04, 0.035],
      [-upperLeg - 0.01, 0.072],
      [-0.408, 0.078],
      [-0.325, 0.083],
      [-0.186, 0.103],
      [-0.081, 0.112],
      [0.007, 0.107],
      [0.044, 0.082],
      [0.063, 0.04],
      [0.066, 0],
    ],
    M.cloth,
    0x211c28,
    16,
  );
  return m.build();
}
function calf() {
  const m = new Forms();
  m.loft(
    [
      [-shin, 0.046],
      [-0.379, 0.051],
      [-0.272, 0.058],
      [-0.175, 0.069],
      [-0.129, 0.073],
      [-0.091, 0.067],
      [0.012, 0.063],
      [0.054, 0],
    ],
    M.cloth,
    0x261e2b,
    16,
  );
  m.loft(
    [
      [-shin, 0.06],
      [-0.327, 0.058],
      [-0.264, 0.062],
      [-0.212, 0.074],
      [-0.197, 0.085],
      [-0.179, 0.086],
    ],
    M.leather,
    0x342731,
    15,
  );
  m.loft(
    [
      [-0.198, 0.087],
      [-0.192, 0.089],
    ],
    M.brass,
    0x77584b,
    15,
  );
  return m.build();
}
function boot() {
  const m = new Forms();
  // Heel, waist, rounded toe box and separate welt. The sole plane is
  // exactly one ankle-height below the joint at heel strike.
  const shape = [
    [-sole, 0, 0, 0, 0.073],
    [-sole, 0.069, 0.162, 0, 0.073],
    [-0.082, 0.074, 0.172, 0, 0.073],
    [-0.067, 0.072, 0.173, 0, 0.073],
    [-0.048, 0.075, 0.168, 0, 0.073],
    [-0.032, 0.073, 0.155, 0, 0.066],
    [-0.017, 0.067, 0.119, 0, 0.035],
    [0.026, 0.057, 0.079, 0, -0.003],
    [0.077, 0.061, 0.065, 0, -0.004],
    [0.088, 0.057, 0.063],
    [0.091, 0],
  ];
  m.loft(shape, M.leather, 0x291f2e, 20, ([x, y, z], a, t) => ({
    p: [x * (0.94 + 0.15 * Math.sin(a * 0.5)), y, z],
    color: t < 0.37 ? black : 0x342931,
  }));
  m.loft(
    [
      [-0.08, 0.079, 0.177, 0, 0.071],
      [-0.075, 0.079, 0.177, 0, 0.071],
    ],
    M.iron,
    0x645363,
    20,
  );
  return m.build();
}
export function wardrobe() {
  return {
    torso: clothing(),
    arm: arm(),
    forearm: forearm(),
    hands: [fingers(-1), fingers(1)],
    hip: trousers(),
    calf: calf(),
    boot: boot(),
  };
}
