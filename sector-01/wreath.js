// Waves, a worn laurel fillet and a single funeral rose. These follow the
// head (not the camera), including in the inspection and capture scenes.
import { TAU, smooth, unit, cross, add } from './carver.js?v=20261223garden';
const { sin, cos, abs, PI } = Math;
const hair = 14,
  marble = 7;
export function headdress(kit) {
  const { small, patch, sweep } = kit;
  // The crown flows into a heavy mass of hair at the nape. Its ridges
  // follow the direction of the part, dividing into locks at the temples.
  patch(
    88,
    29,
    hair,
    (u, v) => {
      const t = TAU * (u - 0.5),
        a = abs(t);
      const near = smooth(1.61, 0.86, a);
      const low = 1.573 + 0.224 * near + 0.101 * smooth(1.15, 0.19, a) + 0.011 * sin(4.21 * a) * near;
      const b = v * Math.acos(Math.min(0.98, (Math.max(1.76, low) - 1.806) / 0.199));
      const topY = 1.806 + 0.199 * cos(b);
      const down = smooth(1.83, 1.57, low) * v ** 4;
      const q = t + sin(t) * 0.127 * sin(3 * v) + 0.07 * down * sin(v * 6);
      const flutes = 0.5 + 0.5 * cos(22 * t + sin(t) * 4.83 + 2.8 * v);
      const wave = 0.006 * flutes + 0.003 * sin(9 * t + 3 * v);
      return [
        sin(q) * sin(b) * (0.15 + 0.014 * down + wave),
        topY - 0.183 * down,
        -cos(q) * sin(b) * (0.165 + wave) + 0.012 * down,
        0.56 + 0.32 * flutes,
      ];
    },
    (p) => [p[0], Math.max(0, p[1] - 1.804), p[2]],
    true,
  );
  // A small set of broad undercut rolls, alternating direction and length.
  // Sections taper at the root and curl back under the crown at the nape.
  for (let j = 0; j < 11; j++) {
    const a = 1.51 + (j * (TAU - 3.02)) / 10,
      s = sin(a),
      c = -cos(a),
      k = sin(7.26 * j);
    const point = (h, r, b, d) => [s * r + c * b, h, c * r - s * b + 0.009, d, 0.9];
    sweep(
      [
        point(1.979, 0.052, 0, 0.015),
        point(1.898, 0.13, 0.013 * k, 0.036),
        point(1.794, 0.155, 0.026 * k, 0.035),
        point(1.681, 0.152, -0.02 * k, 0.042),
        point(1.584, 0.159, 0.024 * k, 0.038),
        point(1.517 + 0.04 * k, 0.175, 0.005 * k, 0.031),
        point(1.45 + 0.04 * k, 0.163, -0.025 * k, 0.006),
      ],
      hair,
      14,
      25,
      { flutes: 4, depth: 0.11, shade: 0.79, ref: [c, 0, -s] },
    );
  }
  for (const side of [-1, 1]) {
    function lock(rows, k, rib = 4) {
      sweep(
        rows.map(([x, y, z, d, h = 0.8]) => [side * x, y, z, d, h]),
        hair,
        small ? 13 : 17,
        k,
        { ref: [0, 0, -1], flutes: rib, depth: 0.088, twist: side * 0.68 },
      );
    }
    // Two large fluted S-scrolls over each brow. Each run has a distinct
    // high point, so the hairline never reads as a horizontal edge.
    for (let j = 0; j < 3; j++) {
      const k = j / 2;
      lock(
        [
          [-0.004, 1.893 + 0.036 * k, -0.124 + 0.041 * k, 0.014],
          [0.014 + 0.019 * k, 1.915 + 0.035 * k, -0.139 + 0.029 * k, 0.028],
          [0.066 + 0.011 * k, 1.897 + 0.037 * k, -0.131 + 0.026 * k, 0.033],
          [0.119 + 0.006 * k, 1.877 + 0.014 * k, -0.105 + 0.031 * k, 0.035],
          [0.142 + 0.003 * k, 1.827, -0.074 + 0.054 * k, 0.036],
          [0.135, 1.78, -0.045 + 0.033 * k, 0.008],
        ],
        21,
      );
    }
    // Hair under the scrolls connects the temple to the nape.
    lock(
      [
        [0.109, 1.857, -0.071, 0.028],
        [0.117, 1.813, -0.066, 0.041],
        [0.112, 1.762, -0.057, 0.039],
        [0.111, 1.681, -0.048, 0.047],
        [0.137, 1.628, -0.022, 0.052],
        [0.108, 1.565, 0.014, 0.034],
        [0.122, 1.511, 0.021, 0.006],
      ],
      26,
    );
    // Set the temple back into the shallow brow ridge.
    lock(
      [
        [0.05, 1.92, -0.119, 0.019],
        [0.091, 1.883, -0.109, 0.035],
        [0.111, 1.844, -0.092, 0.034],
        [0.124, 1.816, -0.081, 0.03],
        [0.119, 1.79, -0.072, 0.013],
      ],
      17,
    );
    const curl = side < 0 ? 0.015 : -0.013;
    lock(
      [
        [0.094, 1.909, -0.09, 0.018],
        [0.154, 1.852, -0.066, 0.038],
        [0.161, 1.77, -0.045, 0.042],
        [0.149, 1.69, -0.073, 0.039],
        [0.182, 1.607, -0.052, 0.051],
        [0.152, 1.541, 0.009, 0.045],
        [0.193, 1.483, 0.033, 0.031],
        [0.211, 1.455, 0.041, 0.003],
      ],
      31,
    );
    lock(
      [
        [0.118, 1.885, -0.068, 0.015],
        [0.143, 1.828, -0.085, 0.027],
        [0.129, 1.767, -0.081, 0.027],
        [0.151, 1.708, -0.093, 0.031],
        [0.126, 1.635, -0.115, 0.029],
        [0.139, 1.588, -0.14, 0.025],
        [0.173 + curl, 1.544, -0.136, 0.032],
        [0.171 + curl, 1.502, -0.105, 0.024],
        [0.139 + curl, 1.469, -0.112, 0.0005],
      ],
      36,
    );
    lock(
      [
        [0.128, 1.888, -0.074, 0.011],
        [0.138, 1.84, -0.097, 0.022],
        [0.122, 1.792, -0.097, 0.019],
        [0.114, 1.754, -0.095, 0.016],
        [0.131, 1.708, -0.114, 0.017],
        [0.151, 1.672, -0.122, 0.014],
        [0.124, 1.614, -0.136, 0.008],
        [0.117, 1.594, -0.123, 0.0004],
      ],
      28,
      3,
    );
    lock(
      [
        [0.17, 1.85, -0.018, 0.011],
        [0.171, 1.798, 0.008, 0.027],
        [0.185, 1.718, -0.006, 0.027],
        [0.167, 1.657, -0.027, 0.03],
        [0.176, 1.62, -0.069, 0.034],
        [0.198, 1.556, -0.074, 0.024],
        [0.178 + curl, 1.51, -0.138, 0.018],
        [0.209 + curl, 1.49, -0.17, 0.012],
        [0.232 + curl, 1.513, -0.175, 0.0005],
      ],
      30,
    );
    if (!small)
      lock(
        [
          [0.077, 1.886, -0.136, 0.011],
          [0.102, 1.873, -0.117, 0.017],
          [0.119, 1.843, -0.11, 0.014],
          [0.116, 1.815, -0.113, 0.01],
          [0.104, 1.779, -0.106, 0.006],
          [0.108, 1.744, -0.107, 0.003],
          [0.115, 1.731, -0.108, 0.0001],
        ],
        23,
        2,
      );
  }
  function circlet(a) {
    const y = 1.92 - 0.056 * (1 - cos(a)) + 0.014 * sin(a);
    return [0.163 * sin(a), y, -0.163 * cos(a)];
  }
  // A chased double fillet under the overlapping leaves. Give each leaf
  // a midrib and a curled tip, with chips on one side of the crown.
  for (const off of [-0.0075, 0.0065]) {
    const band = Array.from({ length: 35 }, (_, i) => {
      const a = (i * TAU) / 34 - PI,
        p = circlet(a);
      p[1] += off;
      return [...p, off > 0 ? 0.0117 : 0.007];
    });
    sweep(band, off > 0 ? marble : hair, 11, 90, { flutes: 3, ref: [0, 1, 0] });
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 13; j++) {
      const a = 0.008 + j * 0.212,
        k = j === 6 && side < 0 ? 0.59 : 1;
      const h = k * (0.044 + 0.009 * sin(1.32 * j + side));
      if (j === 8 && side === 1) continue;
      patch(
        10,
        9,
        marble,
        (u, v) => {
          const edge = u * 2 - 1,
            w = sin(PI * v) ** 0.78,
            ridge = 1 - abs(edge);
          const b = (a + 0.314 * v + 0.099 * edge * w) * side;
          const n = [sin(b), 0, -cos(b)];
          const p = add(circlet(b), n, 0.002 + 0.013 * w + 0.0078 * ridge * w + 0.006 * sin(v * PI * 2));
          p[1] += 0.003 + v * h + 0.008 * w - 0.021 * edge * w;
          p[3] = 0.48 + 0.31 * v + 0.175 * ridge;
          return p;
        },
        (p) => [p[0], 0.01, p[2]],
      );
    }
  }
  // Offset rosette. Carve each overlapping petal as a cup with a turned rim.
  const origin = [0.121, 1.899, -0.137],
    n = unit([0.65, 0.32, -0.85]),
    right = unit([0.85, 0, 0.65]),
    up = cross(right, n);
  sweep(
    [
      [...add(origin, n, -0.015), 0.024],
      [...origin, 0.052],
      [...add(origin, n, 0.027), 0.034],
      [...add(origin, n, 0.034), 0.005],
    ],
    hair,
    19,
    7,
    { shade: 0.65 },
  );
  for (let ring = 0; ring < 3; ring++) {
    const count = [6, 5, 3][ring],
      span = [0.057, 0.039, 0.022][ring];
    for (let j = 0; j < count; j++) {
      const angle = (j * TAU) / count + ring * 1.63;
      patch(
        9,
        7,
        marble,
        (u, v) => {
          const a = angle + (u - 0.5) * 1.72 + v * 0.53;
          const r = span * (0.19 + 0.84 * sin(v * 1.83)) * (0.82 + 0.18 * sin(u * PI));
          const d =
            0.006 +
            ring * 0.013 +
            span * (0.58 * v * v + 0.079 * sin(TAU * u + 0.4) + 0.038 * sin(12 * u + angle));
          const p = add(add(add(origin, right, r * cos(a)), up, r * sin(a)), n, d);
          p[3] = 0.32 + 0.65 * v;
          return p;
        },
        () => n,
      );
    }
  }
}
