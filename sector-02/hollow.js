// The Hollow. Facial relief and the opening through the lower face are
// authored in the same section space. Eyelids, gums and drips follow that
// section, even at the very oblique angles during the turn away.
import {
  Forms,
  MAT as M,
  STRIDE,
  TAU,
  mix,
  blend,
  tint,
  mul,
  clamp,
  smooth,
  frame,
  rng,
} from './forms.js?v=20261220';

const skin = 0xd0cacb,
  lip = 0x43323e,
  shadow = 0x171320,
  pit = 0x06040c,
  ivory = 0xc5b797;
const faceProfile = [
  // height, half width, nose-side depth, centre depth
  [-0.398, 0.0001, 0.0001, 0.098],
  [-0.383, 0.082, 0.081, 0.095],
  [-0.351, 0.147, 0.138, 0.079],
  [-0.294, 0.181, 0.175, 0.049],
  [-0.198, 0.194, 0.181, 0.025],
  [-0.094, 0.214, 0.206, 0.005],
  [-0.016, 0.249, 0.219, -0.002],
  [0.046, 0.252, 0.228, -0.005],
  [0.115, 0.25, 0.229, -0.011],
  [0.183, 0.259, 0.235, -0.018],
  [0.245, 0.242, 0.222, -0.027],
  [0.306, 0.184, 0.171, -0.034],
  [0.342, 0.116, 0.117, -0.037],
  [0.366, 0.042, 0.036, -0.039],
  [0.369, 0.0001, 0.0001, -0.041],
];
function section(y) {
  let i = 0;
  while (i < faceProfile.length - 2 && faceProfile[i + 1][0] < y) i++;
  const a = faceProfile[i],
    b = faceProfile[i + 1],
    t = clamp((y - a[0]) / (b[0] - a[0]));
  return [mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)];
}
const gauss = (x, y) => Math.exp(-x * x - y * y);
const upper = -0.058,
  bottom = -0.339,
  half = (upper - bottom) * 0.5,
  middle = bottom + half;
function opening(y) {
  const t = (y - middle) / half;
  return 0.133 * Math.sqrt(Math.max(0, 1 - t * t)) * (0.95 + 0.05 * Math.cos(6 * t) + 0.12 * t);
}
function relief(x, y) {
  const u = Math.abs(x);
  const socket = gauss((u - 0.114) / 0.079, (y - 0.073 + x * 0.085) / 0.052);
  const brow = gauss((u - 0.104) / 0.09, (y - 0.136 + x * 0.105 - u * 0.032) / 0.028);
  const cheek = gauss((u - 0.16) / 0.069, (y + 0.009 + x * 0.06) / 0.043);
  const nose = gauss(x / 0.029, (y - 0.055) / 0.107);
  const tip = gauss(x / 0.038, (y + 0.008) / 0.031),
    wing = gauss((u - 0.036) / 0.02, (y + 0.014) / 0.016);
  const hollow = gauss((u - 0.176) / 0.043, (y + 0.099) / 0.081);
  const philtrum = gauss(x / 0.012, (y + 0.041) / 0.019);
  const s =
    0.025 * cheek +
    0.028 * brow -
    0.067 * socket -
    0.037 * hollow +
    0.061 * nose +
    0.054 * tip +
    0.025 * wing -
    0.013 * philtrum;
  return (
    s +
    0.0028 * Math.sin(43 * x + 19 * y) * Math.sin(16 * y) +
    0.0014 * Math.cos(290 * y + 4 * Math.sin(22 * x)) * (socket + brow)
  );
}
function depth(x, y) {
  const [rx, rz, z] = section(y);
  return (
    z +
    rz * Math.max(0, 1 - Math.pow(Math.abs(x) / rx, 2.45)) ** 0.485 +
    relief(x, y) * smooth((1 - Math.abs(x) / rx) * 6) * smooth((0.29 - y) * 11) * smooth((y + 0.398) * 24)
  );
}
function complexion(x, y, f) {
  if (f < 0) return shadow;
  const u = Math.abs(x);
  const dark = gauss((u - 0.112) / 0.093, (y - 0.071 + x * 0.087) / 0.064);
  const bone =
    gauss((u - 0.159) / 0.066, (y + 0.012) / 0.036) + gauss((u - 0.12) / 0.1, (y - 0.139 + x * 0.11) / 0.034);
  const t = (y - middle) / half;
  const around = Math.hypot(x / 0.133, t);
  const under = gauss((u - 0.103) / 0.091, (y - 0.033) / 0.07);
  const fleck =
    0.035 * Math.sin(843 * x + Math.cos(y * 563)) * Math.sin(y * 845) +
    0.042 * Math.sin(97 * y + x * 17) * Math.sin(x * 54);
  let color = mul(tint(skin), 1 + bone * 0.13 + fleck);
  color = blend(color, 0x4a334b, under * 0.72);
  color = blend(color, 0x4b3a47, 0.5 * gauss((u - 0.177) / 0.071, (y + 0.138) / 0.11));
  color = blend(color, 0x271d2c, clamp((1.41 - around) * 1.68));
  color = blend(color, 0x1a1420, clamp(dark * 1.63));
  return blend(color, shadow, clamp(0.85 - smooth(f * 1.28) + smooth((y - 0.182) * 8) * 0.79));
}
function surface(m, hi) {
  const levels = [],
    rows = (a, b, n) => {
      for (let i = 0; i < n; i++) levels.push(mix(a, b, i / n));
    };
  rows(-0.398, bottom, hi ? 7 : 3);
  // Near-vertical tangents at the top and bottom of the open mouth.
  const nh = hi ? 35 : 18;
  for (let j = 0; j < nh; j++)
    levels.push(middle - half * (0.72 * Math.cos((j * Math.PI) / nh) + 0.28 * (1 - (2 * j) / nh)));
  rows(upper, 0.16, hi ? 46 : 23);
  rows(0.16, 0.369, hi ? 16 : 9);
  levels.push(0.369);
  const n = hi ? 46 : 24,
    first = m.data.length / STRIDE;
  for (const side of [-1, 1]) {
    m.grid(
      n + 10,
      levels.length - 1,
      (_u, _v, i, j) => {
        const y = levels[j],
          [rx, rz, z] = section(y);
        const a = i <= n ? (i / n) * Math.PI * 0.5 : Math.PI * 0.5 + ((i - n) / 10) * Math.PI * 0.5;
        const f = Math.cos(a),
          s = Math.sin(a),
          start = i < n ? opening(y) : 0;
        const x = side * (start + (rx - start) * s);
        const d = i <= n ? depth(x, y) : z + rz * f;
        return { p: [x, y, d], color: complexion(x, y, f) };
      },
      M.skin,
      skin,
      { reverse: side < 0 },
    );
  }
  const stride = n + 11,
    second = first + stride * levels.length;
  for (let j = 0; j < levels.length; j++) {
    const k = stride * j;
    if (opening(levels[j]) < 1e-6) m.smooth(first + k, second + k);
    m.smooth(first + k + n + 10, second + k + n + 10);
  }
}
// A continuous rolled lip and a cavity tapering into the skull.
function maw(m, hi) {
  const edge = (a) => {
    const y = middle + half * Math.cos(a);
    const x = Math.sign(Math.sin(a)) * opening(y);
    return [x, y, depth(x, y)];
  };
  const layers = [
    [1.137, -0.009, 0x614454],
    [1.068, 0.006, 0x5a3d46],
    [1.012, 0.01, lip],
    [0.965, 0.004, 0x35202a],
    [0.94, -0.005, 0x351e25],
    [0.9, -0.03, 0x170e1c],
    [0.85, -0.067, 0x080710],
    [0.65, -0.094, pit],
    [0, -0.108, pit],
  ];
  m.grid(
    hi ? 88 : 48,
    layers.length - 1,
    (u, v, i, j) => {
      const a = TAU * u,
        [x, y, z] = edge(a),
        [scale, offset, color] = layers[j];
      const k = scale * (1 + 0.009 * Math.sin(23 * a) + 0.003 * Math.cos(37 * a));
      return { p: [x * k, middle + (y - middle) * k, mix(0.18, z, scale) + offset], color };
    },
    M.skin,
    lip,
    { wrap: true, reverse: true },
  );
  // Individually rooted upper and lower teeth. Canines are slightly longer.
  const random = rng(801);
  for (const top of [true, false])
    for (let j = -6; j <= 6; j++) {
      const a = top ? j * 0.173 : Math.PI - j * 0.167,
        [ex, ey, ez] = edge(a);
      const r = 0.0084 + random() * 0.003;
      const len = (0.023 + random() * 0.019 + (Math.abs(j) === 4 ? 0.021 : 0)) * (top ? 1.15 : 0.84);
      const c = blend(ivory, 0x775e50, random() * 0.49);
      const angle = (top ? Math.PI : 0) + (top ? -0.68 : 0.51) * Math.sin(a) + (random() - 0.5) * 0.26;
      m.space(frame([ex * 0.99, ey, ez - 0.02], -ex * 1.9, 0, angle), () => {
        m.loft(
          [
            [-0.013, 0.001, 0.002],
            [-0.003, 0.83 * r, r],
            [0.007, r, 0.84 * r],
            [len * 0.88, r * 0.76, r * 0.56, -0.001, 0.003],
            [len, 0.4 * r, 0.36 * r, 0.001, 0.002],
            [len + 0.002, 0, 0, 0.001, 0.001],
          ],
          M.bone,
          c,
          hi ? 9 : 6,
          (p, a, v) => ({ p, color: blend(0x5d3b36, c, smooth(v * 1.4)) }),
        );
      });
    }
}
function eyes(m, hi) {
  const r = rng(117);
  for (const side of [-1, 1]) {
    const cx = 0.112 * side,
      cy = 0.074 - side * 0.009;
    const n = hi ? 48 : 24;
    const perimeter = (a) => {
      const x = cx + 0.072 * Math.sin(a);
      const y = cy + 0.042 * Math.cos(a) * (1 - 0.3 * Math.abs(Math.sin(a))) - 0.14 * (x - cx) * side;
      return [x, y, depth(x, y)];
    };
    const layers = [
      [1.27, 1.38, -0.008, 0x675564],
      [1.12, 1.24, 0.003, 0x513e49],
      [1.04, 1.05, 0.005, 0x3b2b36],
      [1, 1, 0, 0x100d19],
      [0.94, 0.91, -0.007, 0x08070d],
      [0.68, 0.74, -0.044, pit],
      [0, 0, -0.078, pit],
    ];
    m.grid(
      n,
      layers.length - 1,
      (u, v, i, j) => {
        const a = u * TAU,
          [x, y] = perimeter(a),
          [sx, sy, d, col] = layers[j];
        const X = cx + (x - cx) * sx,
          Y = cy + (y - cy) * sy;
        return { p: [X, Y, mix(depth(cx, cy), depth(X, Y), clamp(sx)) + d], color: col };
      },
      M.skin,
      shadow,
      { wrap: true, reverse: true },
    );
    const z = depth(cx, cy);
    m.ellipsoid([cx, cy, z - 0.014], [0.063, 0.049, 0.037], M.glass, 0x060410, hi ? 28 : 13, hi ? 16 : 9);
    const x = cx - 0.006 * side,
      y = cy + 0.004;
    m.ellipsoid([x, y, z + 0.023], [0.011, 0.013, 0.006], M.glass, 0x1c1624, hi ? 14 : 9, 8);
    m.ellipsoid([x, y, z + 0.029], [0.004, 0.007, 0.002], M.ink, 0x020309, 10, 6);
    m.ellipsoid([x - 0.006, y + 0.008, z + 0.031], [0.0045, 0.0049, 0.0025], M.glow, 0xe5e1d0, 9, 6);
    if (hi) m.ellipsoid([x + 0.004, y - 0.001, z + 0.031], [0.0012, 0.0013, 0.001], M.glow, 0x97acbd, 7, 4);
    // Pale ridges broken by thin streaks of ink from the lower eyelid.
    for (let k = 0; k < (hi ? 11 : 6); k++) {
      const a = 2.0 + k * (hi ? 0.205 : 0.382),
        [x0, y0] = perimeter(a);
      const length = (0.048 + r() * 0.16) * (1 - 0.5 * Math.cos(a * 2)),
        seed = r() * 5;
      m.grid(
        2,
        hi ? 23 : 12,
        (u, v) => {
          const y = y0 - length * v;
          const sway = Math.sin(v * 9 + seed) * 0.004 + Math.sin(v * 24) * 0.0009;
          const x = x0 + side * 0.034 * smooth(v) + sway;
          const X =
            side *
              clamp(
                mix(Math.abs(x), Math.max(opening(y) + 0.023, Math.abs(x)), smooth(v * 3)),
                0.02,
                section(y)[0] * 0.942,
              ) +
            (u - 0.5) * (0.002 + (1 - v) ** 1.8 * (k % 3 ? 0.005 : 0.009));
          return {
            p: [X, y, depth(X, y) + 0.0012 + 0.0004 * Math.sin(u * Math.PI)],
            color: blend(shadow, 0x754952, v * 0.65),
          };
        },
        M.ink,
        shadow,
        { reverse: true },
      );
    }
    const nx = 0.031 * side,
      ny = -0.019;
    m.space(frame([nx, ny, depth(nx, ny) + 0.002], side * 0.4, -0.51, 0.2 * side), () => {
      m.ellipsoid([0, 0, 0], [0.013, 0.005, 0.005], M.ink, 0x160e1c, 10, 6);
    });
  }
}
function hair(m, hi) {
  const random = rng(55665);
  // A parted cap and two layers of individually tapered, asymmetric locks.
  const inner = (a, t) => {
    const top = Math.PI * 0.5 - 0.018;
    const phi =
      top -
      (1.69 +
        0.45 * Math.sin(a) ** 2 +
        0.81 * Math.max(0, -Math.cos(a)) -
        0.48 * Math.cos(a) +
        0.065 * Math.sin(5 * a - 0.7)) *
        t;
    const r = Math.cos(phi),
      g = smooth(t * 5) * (0.002 * Math.sin(a * 27 + t * 11) + 0.003 * Math.cos(a * 13 - t * 6));
    return [
      (0.293 + g) * r * Math.sin(a),
      0.072 + (0.332 + g) * Math.sin(phi),
      -0.025 + (0.288 + g) * r * Math.cos(a),
    ];
  };
  m.grid(hi ? 78 : 40, hi ? 24 : 13, (u, v) => inner(TAU * u, 1 - v), M.hair, 0x201a28, { wrap: true });
  for (let k = 0; k < (hi ? 75 : 35); k++) {
    const side = k % 2 ? -1 : 1;
    const a = side * (0.55 + 2.5 * random());
    const start = inner(a, 0.13 + 0.095 * random());
    start[1] -= 0.029;
    const c = Math.cos(a),
      s = Math.sin(a);
    const x = s * 0.304,
      z = c * 0.282 - 0.014,
      back = c < 0.03;
    const floor = back ? -0.51 - 0.46 * random() : -0.34 - 0.38 * random();
    const lock = [
      start,
      [x * 0.84, 0.262, z * 0.86],
      [x * 1.01, 0.095, z + 0.012],
      [x * (0.98 + random() * 0.09), -0.11, z + 0.02],
      [x * 1.09, -0.3, z + 0.036],
      [x * 1.19 + side * 0.078 * (1 - c), floor, z + (c > 0 ? 0.083 : -0.031)],
    ];
    const r = (0.006 + 0.017 * random()) * (hi ? 1 : 1.32);
    const color = blend(0x100c19, 0x413543, random() * 0.62);
    m.tube(
      lock,
      (t) => r * (0.93 + 0.11 * Math.sin(t * 11)) * (1 - 0.96 * smooth((t - 0.48) / 0.52)),
      M.hair,
      color,
      hi ? 6 : 5,
      hi ? 23 : 11,
      0.65,
    );
  }
  for (let j = -9; j <= 9; j++) {
    const side = j > 0 ? 1 : -1;
    const f = Math.abs(j) / 9,
      x = 0.022 * j;
    const y = 0.137 - 0.193 * f ** 2 - 0.094 * random();
    const path = [
      [x * 0.24, 0.358, 0.067],
      [x * 0.53 + side * 0.02, 0.31, 0.19],
      [x, 0.226, 0.258 - f * f * 0.066],
      [x + side * 0.017, 0.157, 0.251 - f * f * 0.071],
      [x + 0.027 * side, y, 0.255 - f * f * 0.068],
    ];
    m.tube(
      path,
      (t) => (0.003 + Math.abs(j) * 0.0013) * (1 - 0.96 * smooth(t)),
      M.hair,
      j % 2 ? 0x28202a : 0x100f19,
      hi ? 6 : 4,
      hi ? 16 : 10,
      0.59,
    );
  }
}
export function head(hi = true) {
  const m = new Forms();
  surface(m, hi);
  maw(m, hi);
  eyes(m, hi);
  hair(m, hi);
  return m.build();
}
