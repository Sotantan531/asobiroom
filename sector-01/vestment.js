// Drapery follows the line of a bent knee and the weight of the raised
// hands. The skirt, mantle and lining have different directions of tension.
import { TAU, clamp, smooth, add, sub, unit, cross, dot, spline } from './carver.js?v=20261223garden';
const { sin, cos, abs, PI } = Math;
const marble = 7,
  oldStone = 14;
const axis = (p) => [p[0], 0, p[2]];
const square = (t) => t * t;
const bell = (t, w) => Math.exp(-square(t / w));
const robe = [
  // ankle, knees, folded waist, shoulder slope and neck
  [0, 0.359, 0.273, 0.022],
  [0.106, 0.323, 0.245, 0.021],
  [0.248, 0.284, 0.201, 0.013],
  [0.458, 0.243, 0.17, 0.002],
  [0.689, 0.237, 0.166, 0.002],
  [0.85, 0.221, 0.156, 0.013],
  [0.964, 0.19, 0.139, 0.011],
  [1.03, 0.177, 0.132, 0],
  [1.112, 0.182, 0.136, -0.005],
  [1.223, 0.207, 0.149, -0.01],
  [1.306, 0.238, 0.159, -0.018],
  [1.407, 0.257, 0.131, 0.002],
  [1.48, 0.235, 0.109, 0.01],
  [1.513, 0.154, 0.097, 0.013],
  [1.54, 0.093, 0.086, 0.016],
  [1.59, 0.082, 0.079, 0.013],
  [1.69, 0.079, 0.077, 0.007],
];
function dress({ patch, sweep }, pose) {
  const lead = pose === 3 || pose === 1 ? 1 : -1;
  // Asymmetric, broken flutes. Large folds grow out of a gathered waist;
  // the finer undercuts disappear under the sash and the collar.
  patch(
    112,
    60,
    marble,
    (u, v) => {
      const a = TAU * (u - 0.5),
        [y, w, d, z] = spline(robe, v);
      const leg = bell(a - 0.464 * lead, 0.411) * bell(y - 0.527, 0.224);
      const hip = bell(a + 0.71 * lead, 0.66) * bell(y - 0.734, 0.228);
      const cloth = 1 - smooth(1.064, 1.24, y);
      const hem = 1 - smooth(0, 0.174, y);
      const gather = 0.74 * bell(y - 1, 0.114);
      const lean = lead * (0.112 * (1 - y) + 0.097 * sin(y * 5 + a * 2));
      const t = a + lean;
      const main = cos(11 * t + 0.79 * sin(4 * a - 1.46 * y) - y * 0.53);
      const fine = sin(18 * t + 0.8 * cos(a * 5) + y * 3);
      const crease = 0.5 + 0.5 * cos(15 * t + 0.98 * sin(4 * t + 0.8) + y);
      const fold =
        (0.028 - 0.014 * clamp(y) + 0.012 * hem) *
        (main * 0.82 + fine * 0.49 - 0.59 * crease ** 4) *
        (1 - 0.6 * leg) *
        (1 - gather) *
        cloth;
      const xx = w + fold + 0.029 * hip;
      const zz = d + fold - 0.014 * hip + 0.061 * leg;
      const line = smooth(1.466, 1.565, y);
      const tendon = 0.0045 * bell(abs(a) - 0.57 - 0.25 * line, 0.18) * line;
      const x = xx * sin(a) + lead * (0.033 * bell(y - 0.687, 0.384) - 0.021 * bell(y - 1.298, 0.363));
      const Y = y + hem * (0.003 + 0.003 * sin(12 * a) + 0.003 * sin(7 * a + 1)) * smooth(0.1, 0, y);
      return [
        x,
        Y,
        z - (zz + tendon) * cos(a),
        0.944 + cloth * (0.089 * main - 0.25 * crease ** 3) - 0.19 * hem - 0.43 * line,
      ];
    },
    axis,
    true,
  );
  // Mantle raised over both shoulders, gathered into deeply rolled folds.
  const fall = [
    [0.079, 0.079, 1.555, 0.032],
    [0.124, 0.135, 1.537, 0.041],
    [0.19, 0.151, 1.522, 0.067],
    [0.244, 0.135, 1.49, 0.086],
    [0.285, 0.182, 1.455, 0.11],
    [0.299, 0.177, 1.416, 0.126],
    [0.297, 0.173, 1.379, 0.141],
    [0.288, 0.175, 1.339, 0.166],
    [0.278, 0.161, 1.289, 0.181],
    [0.257, 0.144, 1.259, 0.193],
    [0.204, 0.116, 1.26, 0.179],
  ];
  function mantle(a, v) {
    const [w, d, y, dip] = spline(fall, v);
    const front = Math.max(0, cos(a)),
      back = Math.max(0, -cos(a)),
      width = sin(a);
    const pleat = v * 5.17 + 0.183 * sin(2 * a + v) + 0.114 * sin(a * 4 + 5 * v) + 0.061 * sin(7 * a + v);
    const wave = 0.5 - 0.5 * cos(TAU * pleat);
    const q = (0.016 + 0.018 * front) * smooth(0, 0.21, v) * (0.9 - 0.15 * v);
    const fold = q * (wave - 0.37 * (1 - wave) ** 3);
    const grav = front ** 1.41 + 0.4 * back * back;
    const r = sin(v * PI);
    return [
      (w + fold) * width - 0.015,
      y - dip * grav + 0.054 * width * r - 0.004 * sin(TAU * pleat) * r,
      -(d + fold + 0.016 * r + 0.049 * front * r) * cos(a) + 0.009,
      0.64 + 0.36 * wave ** 0.65 - 0.18 * (1 - r),
    ];
  }
  patch(72, 58, marble, (u, v) => mantle(TAU * (u - 0.5), v), axis, true);
  // A turned hem following the bottom fold. No disconnected cords on the chest.
  for (const v of [0.836, 0.891]) {
    const points = [];
    for (let i = 0; i <= 40; i++) {
      const a = TAU * (i / 40 - 0.5),
        p = mantle(a, v);
      points.push([p[0] + 0.004 * sin(a), p[1], p[2] - 0.003 * cos(a), v < 0.85 ? 0.005 : 0.008]);
    }
    sweep(points, v < 0.85 ? oldStone : marble, 8, 66, { ref: [0, 1, 0], shade: 0.86 });
  }
  // Wrapped girdle, with a knot and a braided cord falling against the skirt.
  patch(
    60,
    16,
    oldStone,
    (u, v) => {
      const a = u * TAU,
        band = 0.5 + 0.5 * sin(v * 5 * PI + sin(a * 4)),
        k = 0.007 * band;
      return [
        (0.191 + k) * sin(a),
        0.961 + 0.077 * v + 0.012 * sin(a + 0.7),
        0.008 - (0.154 + k) * cos(a),
        0.77 + 0.2 * band,
      ];
    },
    axis,
    true,
  );
  const ends = [
    [0.096, 1.036, -0.124, 0.025],
    [0.106, 0.98, -0.151, 0.022],
    [0.117, 0.889, -0.169, 0.014],
    [0.152, 0.706, -0.185, 0.013],
    [0.149, 0.605, -0.194, 0.017],
    [0.148, 0.57, -0.194, 0.024],
    [0.141, 0.508, -0.183, 0.025],
    [0.141, 0.49, -0.179, 0.001],
  ];
  sweep(ends, oldStone, 14, 24, { depth: 0.19, flutes: 5, twist: 2.31 });
  // Funerary brooch. The inset is a stone echo of the collectible fragment.
  const crestY = 1.342,
    crestZ = -0.242;
  patch(
    36,
    13,
    oldStone,
    (u, v) => {
      const a = u * TAU,
        r = 0.058 * sin(PI * v) * (1 + 0.078 * cos(8 * a));
      return [
        -0.017 + r * sin(a),
        crestY + 1.19 * r * cos(a),
        crestZ + 0.058 * cos(PI * v),
        0.54 + 0.28 * sin(PI * v),
      ];
    },
    (p) => [p[0] + 0.017, p[1] - crestY, p[2] - crestZ],
    true,
  );
  // A quatrefoil collet, with the inner rim proud of the surrounding stone.
  for (let j = 0; j < 2; j++) {
    const points = [];
    for (let k = 0; k <= 28; k++) {
      const a = (TAU * k) / 28;
      const r = (j ? 0.029 : 0.04) + 0.008 * cos(4 * a);
      points.push([
        -0.017 + sin(a) * r,
        crestY + 1.32 * r * cos(a),
        crestZ - (j ? 0.05 : 0.034) + 0.007 * cos(4 * a),
        j ? 0.004 : 0.006,
      ]);
    }
    sweep(points, marble, 8, 40, { ref: [0, 0, 1], shade: j ? 0.92 : 0.82 });
  }
  patch(
    14,
    10,
    marble,
    (u, v) => {
      const a = u * TAU,
        r = 0.018 * (1 - abs(v * 2 - 1));
      return [-0.017 + r * sin(a), crestY + (v - 0.5) * 0.078, crestZ - 0.054 - r * cos(a), 0.92];
    },
    (p) => [p[0] + 0.017, p[1] - crestY, p[2] - crestZ + 0.054],
    true,
  );
}
// The elbow, wrist, metacarpal direction and palm normal for each arm.
// The forearm and fingers share a frame, but the palm can flex at the wrist.
const gestures = [
  [
    [
      [-0.315, 1.122, -0.09],
      [-0.075, 0.998, -0.277],
      [0.96, -0.282, -0.12],
      [0, -0.98, 0.3],
    ],
    [
      [0.311, 1.157, -0.087],
      [0.049, 1.073, -0.275],
      [-0.89, -0.352, -0.129],
      [0, -0.77, 0.63],
    ],
  ],
  [
    [
      [-0.346, 1.17, -0.163],
      [-0.251, 1.272, -0.458],
      [0.2, 0.12, -1],
      [0.47, 0.86, 0.05],
    ],
    [
      [0.316, 1.196, -0.175],
      [0.193, 1.245, -0.472],
      [-0.35, 0.2, -1],
      [-0.58, 0.81, 0.18],
    ],
  ],
  [
    [
      [-0.34, 1.1, -0.047],
      [-0.335, 0.777, -0.093],
      [0.05, -1, 0.123],
      [0.93, 0.02, 0.28],
    ],
    [
      [0.344, 1.167, -0.119],
      [0.154, 1.356, -0.284],
      [-0.89, 0.37, -0.132],
      [0.076, -0.04, 0.993],
    ],
  ],
  [
    [
      [-0.342, 1.203, -0.136],
      [-0.348, 1.321, -0.449],
      [0.12, 0.09, -1],
      [0.89, 0.36, 0.16],
    ],
    [
      [0.322, 1.135, -0.115],
      [0.138, 1.255, -0.314],
      [-0.93, 0.31, -0.151],
      [0.09, -0.17, 0.98],
    ],
  ],
];
const lerp = (a, b, s) => add(a, sub(b, a), s);
function hand({ sweep }, pose, side, wrist, handDir, palmNormal) {
  const forward = unit(handDir);
  const thumb = unit(cross(forward, palmNormal)).map((x) => -side * x);
  const up = unit(
    sub(
      palmNormal,
      forward.map((x) => x * dot(palmNormal, forward)),
    ),
  );
  const at = (d, w, h) => add(add(add(wrist, forward, d), thumb, w), up, h);
  const reach = pose === 1 || (pose === 3 && side === -1);
  // The palm is flattened, with a broader row of knuckles and a hollow
  // between thumb and index. Individual finger segments follow their own arcs.
  const palm = [
    [-0.021, 0, 0, 0.025, 0.89],
    [-0.008, 0, 0, 0.033, 0.85],
    [0.011, 0, 0, 0.037, 0.81],
    [0.043, 0.002, 0.001, 0.048, 0.62],
    [0.081, 0, -0.002, 0.049, 0.47],
    [0.097, 0.001, -0.002, 0.042, 0.407],
    [0.109, 0.003, -0.004, 0.026, 0.365],
    [0.113, 0.002, -0.004, 0.0001, 0.365],
  ];
  sweep(
    palm.map(([l, w, h, r, k]) => [...at(l, w, h), r, k]),
    marble,
    19,
    13,
    { ref: thumb },
  );
  for (let i = 0; i < 4; i++) {
    const s = 1.5 - i,
      root = 0.0233 * s;
    const l = [0.094, 0.102, 0.095, 0.074][i],
      width = [0.011, 0.012, 0.011, 0.0098][i];
    const arc = reach
      ? [
          [0.59, 0.89, 1.29, 1.56],
          [0.08, 0.33, 0.8, 0.98],
        ][+(side === 1)][i]
      : 0.38 + i * 0.089;
    const spread = reach ? 0.242 * s : 0.087 * s;
    let d = 0.097 - 0.002 * i,
      w = root,
      h = -0.005 + 0.002 * i;
    const pts = [
      [...at(0.077, root * 0.84, h), width * 1.22, 0.98, 0.86],
      [...at(d, w, h), width * 1.08, 1.025, 1],
    ];
    const steps = [
      [0.14, -0.24, 0.97],
      [0.31, -0.04, 0.93],
      [0.077, 0.59, 1],
      [0.22, 0.81, 0.858],
      [0.045, 0.99, 0.884],
      [0.149, 1.23, 0.77],
      [0.061, 1.28, 0.07],
    ];
    for (const [len, k, t] of steps) {
      const bend = (reach ? -0.174 : 0.077) + k * arc;
      d += l * len * cos(bend);
      h += l * len * sin(bend);
      w += l * len * spread;
      pts.push([...at(d, w, h), width * t, 0.98, t === 1 ? 0.85 : 1]);
    }
    sweep(pts, marble, 10, 18, { ref: thumb });
  }
  const th = reach ? 0.02 : 0;
  const base = [
    [0.012, 0.012, 0.002, 0.022],
    [0.038, 0.033, 0.012, 0.02],
    [0.057, 0.049, 0.017, 0.0165],
    [0.067, 0.056 + th, 0.026, 0.014],
    [0.082, 0.061 + th, 0.033, 0.0135],
    [0.109, 0.052 + th, 0.041, 0.0108],
    [0.116, 0.049 + th, 0.042, 0.001],
  ];
  sweep(
    base.map(([l, w, h, r]) => [...at(l, w, h), r]),
    marble,
    11,
    15,
    { ref: forward },
  );
}
function sleeve(kit, pose, side) {
  const { sweep } = kit;
  const [elbow, wrist, direction, normal] = gestures[pose][side > 0 ? 1 : 0];
  const shoulder = [0.237 * side - 0.014, 1.42, 0.006];
  const upper = unit(sub(elbow, shoulder));
  const mid = lerp(elbow, wrist, 0.381);
  const bone = (u) => lerp(elbow, wrist, u);
  const arm = (u) => lerp(shoulder, elbow, u);
  const reach = pose === 1 || (pose === 3 && side < 0);
  const low = pose === 2 && side < 0;
  // A sleeved arm, with a gradual change of tangent around the elbow.
  const guides = [
    [...add(shoulder, upper, -0.08), 0.022, 0.91],
    [...arm(-0.097), 0.102, 0.904],
    [...arm(0.096), 0.118, 0.928],
    [...arm(0.403), 0.114, 0.978],
    [...arm(0.75), 0.11, 1],
    [...arm(0.945), 0.107, 1],
    [...bone(0.163), 0.117, 1.037],
    [...bone(0.323), 0.127, 1.06],
    [...mid, 0.113, 1],
    [...bone(0.412), 0.095, 1],
    [...bone(0.427), 0.061, 1],
  ];
  // Gravity loads the lower part of the opening. Carry the lining back
  // up inside the sleeve rather than ending in a flat disc.
  sweep(guides, marble, 36, 33, {
    flutes: 7,
    ref: [side, 0, 0],
    depth: 0.108,
    adjust(p, u, v, c) {
      const down = clamp(0.5 - (p[1] - c[1]) / (2 * c[3]));
      const fall = smooth(0.325, 0.783, v) * (1 - smooth(0.823, 1, v));
      p[1] -= (low ? 0.036 : reach ? 0.219 : 0.168) * fall * down ** 2;
      p[2] += fall * 0.024 * down;
      p[3] *= 0.97 - 0.66 * smooth(0.765, 0.957, v);
    },
  });
  // The forearm tapers through the wrist, where it disappears inside the palm.
  const fore = [
    [-0.052, 0.041, 0.58],
    [0.146, 0.067, 0.65],
    [0.329, 0.072, 0.67],
    [0.49, 0.063, 0.91],
    [0.68, 0.05, 1],
    [0.898, 0.037, 1],
    [0.97, 0.035, 0.928],
    [1.018, 0.029, 0.927],
    [1.06, 0.004, 0.894],
  ];
  sweep(
    fore.map(([t, r, s]) => [...bone(t), r, 0.92, s]),
    marble,
    18,
    18,
  );
  for (let i = 0; i < 2; i++) {
    const offset = 0.72 + i * 0.062;
    sweep(
      [
        [offset - 0.018, 0.042],
        [offset, 0.054],
        [offset + 0.024, 0.051],
        [offset + 0.04, 0.038],
      ].map(([v, r]) => [...bone(v), r - 0.0041 * i, 0.95]),
      i === 0 ? oldStone : marble,
      18,
      5,
    );
  }
  hand(kit, pose, side, wrist, direction, normal);
}
export function vestment(kit, pose) {
  dress(kit, pose);
  for (const side of [-1, 1]) sleeve(kit, pose, side);
}
