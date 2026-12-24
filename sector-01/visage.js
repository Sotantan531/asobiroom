// The gardener's mourners. All four heads use a common set of anatomical
// landmarks. Changing the expression reshapes the orbital and mandibular
// openings, the malar plane, the lip rolls and the jaw, before the head tips.
import { TAU, clamp, mix, smooth, spline } from './carver.js?v=20261223garden';
import { headdress } from './wreath.js?v=20261223garden';

const bell = (x, r) => Math.exp(-(x * x) / (r * r));
const { abs, cos, sin, sqrt, PI } = Math;
const ivory = 7;
const cranium = [
  // y, half breadth, anterior depth, posterior depth
  [1.594, 0, 0.086, -0.086],
  [1.6, 0.041, 0.126, -0.03],
  [1.616, 0.068, 0.143, 0.008],
  [1.646, 0.09, 0.143, 0.054],
  [1.677, 0.105, 0.147, 0.079],
  [1.71, 0.115, 0.147, 0.097],
  [1.74, 0.124, 0.144, 0.11],
  [1.766, 0.129, 0.141, 0.118],
  [1.792, 0.13, 0.14, 0.125],
  [1.82, 0.131, 0.144, 0.13],
  [1.847, 0.13, 0.143, 0.132],
  [1.887, 0.125, 0.134, 0.126],
  [1.925, 0.11, 0.111, 0.109],
  [1.958, 0.078, 0.08, 0.084],
  [1.978, 0.037, 0.037, 0.04],
  [1.983, 0, 0, 0],
];
function profile(y) {
  let k = 0;
  while (k < cranium.length - 2 && cranium[k + 1][0] < y) k++;
  return spline(
    cranium,
    (k + clamp((y - cranium[k][0]) / (cranium[k + 1][0] - cranium[k][0]))) / (cranium.length - 1),
  );
}
export function visage(kit, expr) {
  const { small, steps, grid, patch, sweep } = kit;
  const part = [0.425, 0.787, 0.613, 0.639][expr];
  const gape = [0.003, 0.028, 0.104, 0.017][expr],
    joy = [-0.003, 0.037, 0.001, 0.013][expr];
  const skew = [0.0009, 0.002, 0.001, 0.016][expr];
  const socketWidth = [0.272, 0.29, 0.313, 0.282][expr];
  const socket = 0.454;
  function mouth(t) {
    const a = clamp(abs(t) / part),
      center = 1 - a * a;
    const q = Math.sign(t) * a;
    // The last expression opens along the hinge of the jaw. Keep the
    // commissures round when the camera is only centimetres from the face.
    if (expr === 2) return [1.657 - 0.069 * Math.sqrt(1 - a ** 2.55), 1.657 + 0.033 * sqrt(center)];
    const cupid = 0.0026 * bell(a - 0.235, 0.16) - 0.0008 * bell(a, 0.082);
    const corner = joy * a ** 2.45 + skew * q;
    const y = 1.673 + corner - 0.0024 * sin(a * PI) + cupid;
    return [y - gape * 0.78 * center ** 0.71, y + gape * 0.22 * center ** 0.65];
  }
  function orbit(t) {
    const q = 2 * clamp(0.5 + (abs(t) - socket) / (2 * socketWidth)) - 1;
    const w = sqrt(Math.max(0, 1 - q * q)),
      tilt = expr === 3 ? 0.0038 * Math.sign(t) : 0;
    const line = 1.787 + 0.0046 * q + 0.0013 * Math.sign(t) + tilt;
    const h = [0.018, 0.016, 0.024, 0.017][expr];
    return [line - w * (h * 0.842 + 0.003 * q), line + w * (h * 1.12 - 0.003 * q)];
  }
  function build(t) {
    const ang = abs(t),
      ct = cos(t),
      st = sin(t),
      side = Math.sign(t);
    const eyes = orbit(t),
      lips = mouth(t);
    const drop = expr === 2 ? 1.657 - lips[0] : gape * 0.78 * Math.max(0, 1 - (t / part) ** 2) ** 0.71;
    const ec = (ang - socket) / socketWidth,
      delta = Math.max(0, 1 - ec * ec);
    const lipZone = smooth(part + 0.083, part - 0.14, ang);
    const smile = expr === 3 ? (t > 0 ? 1 : 0.15) : expr === 1 ? 1 : 0;
    // Stretch the submental plane instead of stretching the entire nose
    // along with the moving jaw. The mouth is open mesh, not a dark ellipse.
    function skin(y, below = false) {
      const [_, width, front, back] = profile(y);
      const jaw = smooth(1.747, 1.604, y);
      const x = width * st * (1 - (expr === 2 ? 0.084 : 0.01) * jaw);
      let z = (back - front) * 0.5 - ct * (back + front) * 0.5;
      let Y = y;
      if (below) {
        const edge = lips[0] + drop;
        const u = clamp((y - cranium[0][0]) / (edge - cranium[0][0]));
        Y -= mix(0.714 * gape, drop, u);
        z -= jaw * 0.085 * gape * (1 - u);
      }
      if (y <= 1.59400001) return [0, Y, -0.086, 0.61];
      if (y >= 1.982999) return [0, Y, 0, 0.75];
      const hi = Math.max(0, ct);
      if (hi < 0.001) return [x, Y, z, 0.77];
      const ax = abs(x);
      const ma = Y - lips[1],
        mb = Y - lips[0];
      const socketPlane = bell(ang - socket, 0.335) * bell(y - 1.786, 0.035);
      // Nose bridge rising into the glabella, tip, alae, columella.
      const nasal =
        0.023 * bell(ax, 0.015 + 0.01 * smooth(1.754, 1.82, y)) * bell(y - 1.756, 0.064) +
        0.029 * bell(ax, 0.021) * bell(y - 1.726, 0.0165) +
        0.017 * bell(ax - 0.023, 0.0125) * bell(y - 1.718, 0.0117) +
        0.013 * bell(ax, 0.0067) * bell(y - 1.714, 0.012);
      const nare = bell(ax - 0.0145, 0.0078) * bell(y - 1.714 - 0.147 * (ax - 0.014), 0.0044);
      const bridge = bell(ax, 0.028) * bell(y - 1.816, 0.023);
      const tearDuct = bell(ax - 0.023, 0.008) * bell(y - 1.784, 0.012);
      const eyeCorner = bell(ang - socket, 0.46);
      const archY =
        1.827 +
        0.01 * bell(ang - 0.54, 0.235) -
        0.014 * smooth(0.56, 1.13, ang) +
        (0.014 - 0.023 * smile) * bell(ang - 0.19, 0.21) +
        (expr === 2 ? 0.006 : 0);
      const brow = bell(y - archY, 0.0145) * eyeCorner;
      const edgeScale = Math.sqrt(delta);
      const eyelid =
        (0.011 * bell(y - eyes[1] - 0.0025, 0.0058) +
          0.0073 * bell(y - eyes[0] + 0.003, 0.0048) -
          0.0031 * bell(y - eyes[1] - 0.012, 0.004)) *
        edgeScale;
      const lowerLid = bell(y - (1.755 + 0.015 * ec * ec), 0.009) * bell(ec, 0.83);
      const arch = bell(y - 1.763, 0.032) * bell(ang - 0.754, 0.354);
      const cheek = bell(y - 1.729 - 0.018 * (ang - 0.48), 0.025) * bell(ang - 0.639, 0.275);
      const cheekHollow = bell(y - 1.686 - 0.029 * (ang - 0.79), 0.035) * bell(ang - 0.859, 0.27);
      const lipLift = bell(ax, 0.054) * bell(y - 1.676, 0.04);
      const smileFold = bell(ax - (0.032 + 0.52 * (1.719 - y)), 0.006) * bell(y - 1.697, 0.028);
      const corner = bell(ang - part, 0.057) * bell(Y - lips[0], 0.012);
      const roll =
        lipZone *
        ((0.0088 + 0.003 * bell(ax - 0.013, 0.009)) * bell(ma - 0.005, 0.0075) +
          0.0125 * bell(mb + 0.007, 0.0097));
      const sulcus = bell(mb + 0.021, 0.006) * bell(ax, 0.036) * lipZone;
      const chin = bell(ax, 0.045) * bell(y - 1.623, expr === 2 ? 0.025 : 0.017);
      const philtrum = (bell(ax - 0.009, 0.0047) - 0.7 * bell(ax, 0.005)) * bell(y - 1.694, 0.012);
      const strain = bell(ax - 0.058, 0.016) * bell(y - 1.665, 0.046);
      z -=
        hi *
        (nasal +
          0.005 * bridge -
          0.007 * nare -
          0.004 * tearDuct +
          0.012 * brow -
          0.023 * socketPlane +
          eyelid +
          0.0028 * lowerLid +
          0.019 * arch +
          (0.005 + 0.014 * smile) * cheek -
          0.012 * cheekHollow +
          0.008 * lipLift -
          0.0045 * smileFold -
          0.005 * corner +
          roll -
          (expr === 2 ? 0.002 : 0.006) * sulcus +
          0.008 * chin +
          0.0034 * philtrum +
          (expr === 2 ? 0.008 : 0) * strain);
      // Broad rain-darkened orbital rims and compressed grooves underneath
      // the cheekbones. Fine runnels use a separate contour below.
      let tint =
        1 -
        0.44 * socketPlane -
        0.69 * nare -
        0.21 * corner -
        0.18 * cheekHollow -
        0.27 * tearDuct -
        0.16 * sulcus -
        0.12 * smileFold -
        0.14 * bell(y - archY + 0.011, 0.004) * eyeCorner;
      tint -= 0.28 * bell(y - 1.71, 0.006) * bell(ax, 0.024);
      tint -= 0.29 * bell(ang - socket, 0.27) * bell(y - 1.754, 0.035);
      tint -= (0.18 + 0.075 * side) * bell(ang - 0.568, 0.132) * bell(y - 1.72, 0.041);
      tint -= 0.23 * smooth(1.855, 1.946, y) + 0.23 * smooth(0.854, 1.46, ang);
      return [x, Y, z, Math.max(0.1, tint)];
    }
    return { eyes, lips, skin, drop };
  }
  // Ring breakpoints fall exactly on the inner/outer canthi and the corners
  // of the mouth, including in the coarser gameplay mesh.
  const anchors = [0, socket - socketWidth, socket, socket + socketWidth, part, 1.244, PI].sort(
    (a, b) => a - b,
  );
  const ticks = [0];
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1],
      b = anchors[i],
      count = Math.max(
        1,
        Math.round((b - a) * (i === anchors.length - 1 ? (small ? 5 : 11) : small ? 21 : 43)),
      );
    for (let k = 1; k <= count; k++) ticks.push(mix(a, b, k / count));
  }
  const theta = ticks
    .slice(1)
    .reverse()
    .map((x) => -x)
    .concat(ticks);
  const sections = theta.map(build);
  const chin = cranium[0][0],
    summit = cranium.at(-1)[0];
  const skullNormal = (p) => [p[0], p[1] - 1.786, p[2] + 0.01];
  // Concentrate rows at the vermilion, bridge and eyelid folds.
  const ramp = (t) => t - 0.089 * Math.sin(TAU * t);
  function band(res, yAt, under = false) {
    grid(
      theta.length - 1,
      steps(res),
      ivory,
      (u, v, i) => {
        const col = sections[i];
        return col.skin(yAt(col, v, theta[i]), under);
      },
      skullNormal,
      true,
    );
  }
  band(19, (c, v) => mix(chin, c.lips[0] + c.drop, 1 - (1 - v) ** 1.32), true);
  band(29, (c, v) => mix(c.lips[1], c.eyes[0], ramp(v)));
  band(15, (c, v) => mix(c.eyes[1], 1.853, v ** 1.38));
  band(19, (c, v) => mix(1.853, summit, v));
  // A bevel falling away into a black socket. The inner surface and the
  // lip share their entire perimeter, so no white strip can cross a void.
  function hollow(lo, hi, isEye) {
    const first = theta.findIndex((a) => a > lo - 1e-7);
    const end = theta.findLastIndex((a) => a < hi + 1e-7);
    const contour = [];
    for (let i = first; i <= end; i++) {
      const c = sections[i];
      const floor = isEye ? c.skin(c.eyes[0]) : c.skin(c.lips[0] + c.drop, true);
      const roof = c.skin(isEye ? c.eyes[1] : c.lips[1]);
      const width = Math.max(0, roof[1] - floor[1]);
      contour.push({ floor, roof, cut: Math.min(isEye ? 0.037 : 0.055, width * 0.91) });
    }
    function line(u, t, i) {
      const { floor, roof, cut } = contour[i];
      const p = floor.map((x, k) => mix(x, roof[k], t));
      p[2] += cut * Math.sin(PI * t) ** 0.57;
      p[3] = 0.91 - 0.82 * Math.sin(PI * t) ** 0.61;
      return p;
    }
    // Gradual recess between the weathered lip, the inner wall and
    // the darkest part of the cavity. The far depths never catch light.
    for (const [from, to, mat] of [
      [0, 0.066, 14],
      [0.066, 0.22, 15],
      [0.22, 0.76, 16],
      [0.76, 0.946, 15],
      [0.946, 1, 14],
    ]) {
      grid(
        end - first,
        mat === 16 ? steps(9) : 2,
        mat,
        (u, v, i) => line(u, mix(from, to, v), i),
        () => [0, 0, -1],
      );
    }
  }
  hollow(-part, part, false);
  for (const side of [-1, 1]) {
    hollow(side * socket - socketWidth, side * socket + socketWidth, true);
    // Irregular stains narrow and break along the contour of the cheek.
    // These sit on the skin, never across the eyes or the opening of the mouth.
    for (let j = 0; j < 3; j++) {
      const base = socket + [-0.146, 0.022, 0.158][j] + side * 0.014;
      const length = [0.059, 0.104, 0.068][j] + side * (j === 2 ? 0.018 : -0.006);
      patch(
        6,
        22,
        j === 1 ? 15 : 14,
        (u, v) => {
          const width =
            [0.028, 0.066, 0.034][j] * (1 - 0.955 * v ** 0.73) * (0.88 + 0.12 * sin(v * 22 + side * j));
          const angle =
            side *
            (base +
              v * (0.121 + 0.03 * j) +
              0.018 * sin(v * 8 + j) +
              0.009 * sin(v * 16 + side) +
              width * (u * 2 - 1));
          const c = build(angle),
            low = c.eyes[0];
          const y = mix(low + 0.0005, Math.max(c.lips[1] + 0.006, low - length), v);
          const p = c.skin(y);
          p[2] -= (small ? 0.0023 : 0.0013) * (1.05 - v ** 4);
          p[3] = j === 1 ? 0.98 : 0.16 + v * 0.47;
          return p;
        },
        () => [0, 0, -1],
      );
    }
    // Broken furrow defining each nostril, recessed on the underside.
    const nostril = [];
    for (let i = 0; i < 8; i++) {
      const s = i / 7;
      const p = build(side * (0.067 + 0.139 * s)).skin(1.712 + 0.0032 * sin(s * PI) + s * 0.0016);
      nostril.push([p[0], p[1], p[2] - (small ? 0.0026 : 0.0003), 0.0002 + 0.00263 * sin(PI * s) ** 0.54]);
    }
    sweep(nostril, 15, 7, 11);
  }
  // Fine fractures chipped into the forehead. These cuts follow the
  // curved surface below the laurel and split near one eye, so they stay
  // readable close up without painting over the nostrils and mouth.
  function fissure(path, depth) {
    const rows = (path.length - 1) * (small ? 2 : 4);
    grid(
      small ? 2 : 4,
      rows,
      14,
      (u, v) => {
        const t = v * (path.length - 1),
          k = Math.min(path.length - 2, Math.floor(t));
        const [a, b, w] = path[k],
          [c, d, h] = path[k + 1];
        const lateral = depth * (2 * u - 1) * mix(w, h, t - k);
        const angle = mix(a, c, t - k) + lateral + 0.0044 * sin(107 * v);
        const p = build(angle).skin(mix(b, d, t - k) - 0.12 * lateral);
        const lip = abs(2 * u - 1);
        p[2] -= (small ? 0.0026 : 0.0012) + 0.00051 * lip;
        p[3] = 0.044 + 0.59 * lip ** 2;
        return p;
      },
      () => [0, 0, -1],
    );
  }
  fissure(
    [
      [-0.42, 1.92, 0.53],
      [-0.325, 1.884, 0.76],
      [-0.371, 1.876, 0.95],
      [-0.368, 1.872, 1.25],
      [-0.511, 1.855, 0.83],
      [-0.474, 1.847, 0.98],
      [-0.52, 1.845, 0.87],
      [-0.496, 1.833, 0.93],
      [-0.572, 1.831, 0.52],
      [-0.64, 1.811, 0.45],
      [-0.633, 1.802, 0.05],
    ],
    0.0125,
  );
  fissure(
    [
      [-0.508, 1.855, 1],
      [-0.59, 1.857, 0.84],
      [-0.673, 1.851, 0.6],
      [-0.691, 1.855, 0.61],
      [-0.84, 1.85, 0.03],
    ],
    0.008,
  );
  fissure(
    [
      [-0.497, 1.833, 0.71],
      [-0.427, 1.82, 0.61],
      [-0.439, 1.818, 0.48],
      [-0.37, 1.81, 0.05],
    ],
    0.009,
  );
  headdress(kit);
}
