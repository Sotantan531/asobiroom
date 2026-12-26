// The foreground and the other archers share fitting patterns. Foreground
// folds have finer meshes. Team colours are applied after cutting each piece.
import { Batch, lerp, smooth } from './engine.js?v=kyudo20261227';
import { knit, weave, sweep, skin, cut, deform } from './tailoring.js?v=kyudo20261227';
import { portraits } from './heads.js?v=kyudo20261227';
import { hands } from './hands.js?v=kyudo20261227';

// The shirt faces -X in the pattern, +X after fitting. Tables follow the
// waist and rib cage upwards. Bias seams join the shoulder and collar.
function jacket(female, detail) {
  const top = new Batch(), inner = new Batch(), guard = new Batch();
  const rows = [
    [0.819, 0.117, 0.141, 0, 0.016, 0.54],
    [0.942, 0.132, 0.154, 0, 0.012, 0.75],
    [0.991, 0.135, 0.157, 0, 0.007, 0.69],
    [1.024, 0.143, 0.167, 0, 0.004],
    [1.057, 0.132, 0.174],
    [1.106, female ? 0.124 : 0.134, 0.177],
    [1.154, female ? 0.128 : 0.135, 0.183],
    [1.205, 0.141, 0.189, female ? -0.007 : -0.002],
    [1.263, 0.143, 0.204, female ? -0.008 : -0.005],
    [1.32, 0.134, 0.214, -0.006],
    [1.376, 0.109, 0.223],
    [1.412, 0.09, 0.195],
    [1.439, 0.073, 0.151],
    [1.459, 0.064, 0.09],
    [1.468, 0.042, 0.051, -0.008],
  ];
  function front(y, z) {
    const hi = Math.max(1, rows.findIndex((r) => r[0] >= y));
    const p = rows[hi - 1], q = rows[hi];
    const t = (y - p[0]) / (q[0] - p[0]);
    const width = lerp(p[2], q[2], t);
    return lerp(p[3] || 0, q[3] || 0, t) - lerp(p[1], q[1], t) * Math.sqrt(Math.max(0.03, 1 - (z / width) ** 2));
  }
  const folds = detail ? 9 : 5;
  top.add(knit(detail ? rows : rows.filter((_,i) => ![1,3,5,7,11].includes(i)), detail ? 36 : 12, ([x, y, z, shade], a) => {
    const fold = Math.cos(folds * a + 5 * Math.sin(a) * (1.26 - y));
    const amount = Math.min(1, Math.abs(z) * 12 + Math.max(0, 1.175 - y) * 7);
    const tuck = female ? smooth((1.21 - y) / 0.09) : smooth((1.04 - y) / 0.095);
    const k = (1 - tuck * 0.14) * (1 + amount * (0.024 + 0.019 * Math.cos(y * 29)) * fold);
    return [x * k, y + 0.004 * Math.sin(6 * a + y * 5), z * k, shade * (0.97 + 0.051 * amount * fold)];
  }));
  // Contour the two layers over the actual front panel. The wearer’s left
  // side crosses over the right at the sternum. The inner collar peeks out.
  for (const side of [-1, 1]) {
    const longitudinal = side === 1 && !female ? 0.462 : 0.16;
    const n = detail ? 18 : 6;
    function lapel(offset, width, depth) {
      return weave(n + 1, detail ? 8 : 4, (i, a) => {
        const t = i / n;
        const y = 1.447 - longitudinal * t;
        const seam = Math.max(-0.126, 0.11 - 0.69 * (1.447 - y));
        const z = side * (seam - offset + width * Math.cos(a));
        const tuck = smooth((t - 0.88) / 0.12);
        const covered = female && side > 0 ? smooth((1.423 - y) / 0.057) : 0;
        const x = front(y, z) - depth + side * 0.005 * Math.sin(a) + 0.021 * covered + 0.036 * tuck;
        return [x, y, z, Math.sin(a) * side < 0 ? 0.99 : 0.61];
      });
    }
    top.add(lapel(0, 0.024, side === 1 ? 0.012 : 0.006), side === 1 ? 0xffffff : 0xe5e6eb);
    inner.add(lapel(0.025, 0.009, 0.004), 0xf2f5ff);
    top.add(sweep([
      [0.072, 1.46, side * 0.002, 0.023, 0.008],
      [0.051, 1.461, side * 0.073, 0.023, 0.008],
      [0.004, 1.454, side * 0.1, 0.023, 0.008],
      [-0.05, 1.43, side * 0.103, 0.025, 0.008],
    ], 6, [0, 1, 0], detail ? 8 : 3), 0xf0f3ff);
  }
  if (female) {
    // Muneate. A contoured leather panel on the bow side with a shoulder
    // loop and a narrower band going around the back, clear of the collar.
    const n = detail ? 17 : 7;
    const high = [1.279, 1.285, 1.295, 1.315, 1.352, 1.39, 1.414, 1.4, 1.357];
    const panel = (i, j) => {
      const t = j / (n - 1);
      const a = 8 * t, k = Math.min(7, Math.floor(a));
      const y = lerp(1.142 + 0.04 * (t - 0.45) ** 2, lerp(high[k], high[k + 1], a - k), i);
      const z = lerp(-0.124, 0.165, t) * (1 - 0.09 * i);
      const depth = (detail ? 0.012 : 0.017) + 0.003 * (1 - Math.sin(i * Math.PI));
      return [front(y, z) - depth, y, z];
    };
    const h = detail ? 10 : 5;
    guard.add(weave(h, n, (i, a, j) => panel(i / (h - 1), n - j - 1), false), 0x27242b);
    for (const i of [0, 1]) {
      const edge = Array.from({ length: n }, (_, j) => panel(i, j));
      guard.tube(0x141723, edge, 0.0042, 5, n);
      if (detail) guard.tube(0x615655, edge.map(([x,y,z]) => [x - 0.002, y + (i ? -0.006 : 0.006), z]), 0.001, 4, n);
    }
    for (const j of [0, n - 1]) guard.tube(0x18161d, Array.from({length:h}, (_, i) => panel(i / (h - 1), j)), 0.004, 5, h);
    guard.add(sweep([
      [...panel(0.91, Math.round((n - 1) * 0.79)), 0.018, 0.004],
      [-0.061, 1.434, 0.128, 0.016, 0.004],
      [0.004, 1.463, 0.131, 0.016, 0.004],
      [0.075, 1.408, 0.11, 0.016, 0.004],
      [0.125, 1.303, 0.08, 0.014, 0.004],
      [0.144, 1.214, 0.024, 0.013, 0.004],
    ], 6, [0, 0, 1], detail ? 17 : 6), 0x181820);
    guard.add(knit([[1.2, 0.149, 0.196, -0.007], [1.226, 0.151, 0.201, -0.007]], detail ? 32 : 12), 0x191a22);
  }
  return female ? cut({ topF: top, innerF: inner, guard }) : cut({ top, inner });
}

// The split legs fold at the knees while the soles stay planted. The
// waistband translates with the pelvis. A second morph is independent of
// the narrow walking pose, so closing the feet never triggers kneeling.
function foldKnees(g,patch=false) {
  const k=patch?-1:1;
  const folded=deform(g.clone(),(x,y,z)=>{
    const thigh=smooth((y-.16)/.32)*(1-smooth((y-.45)/.41));
    const waist=smooth((y-.39)/.5);
    const front=k*x<0?1:.44;
    // Keep adjacent rows ordered as the knee projects and the pleats
    // compress, with the lower hem staying at the ankles.
    const drop=.474*smooth((y-.085)/.89)-.028*thigh;
    return [x+k*(.074*waist-.222*thigh*front),
            y-drop+.105*k*x*waist,
            z*(1+.19*thigh)-k*.021*waist];
  });
  for(const key of ['position','normal'])g.morphAttributes[key].push(folded.morphAttributes[key][0]);
  return g;
}

function hakama(female, detail) {
  const pants = new Batch();
  const waist = female ? 1.113 : 0.953;
  const width = female ? 0.194 : 0.19;
  // Five front pleats and two deeper folds at the back. Each hem is turned
  // under. Starched fabric opens around the feet, with a centre fold above
  // the gap between the legs. We animate the hem below the upper thigh.
  pants.add(knit([
    [0.122, 0.137, 0.363, 0, 0, 0.48],
    [0.075, 0.146, 0.385, 0, 0, 0.6],
    [0.08, 0.149, 0.386, 0, 0, 0.86],
    [0.095, 0.15, 0.386],
    [0.227, 0.149, 0.36],
    [0.447, 0.15, 0.301],
    [0.63, 0.148, 0.249],
    [0.811, 0.144, female ? 0.216 : 0.206],
    [waist - 0.05, 0.14, width],
    [waist + 0.006, 0.133, width - 0.012],
  ], detail ? 80 : 30, ([x, y, z, shade], a) => {
    const lower = smooth((0.61 - y) / 0.5);
    const gap = lower * Math.exp(-65 * z * z);
    const front = Math.cos(a) < 0;
    const fold = Math.cos((front ? 10 : 6) * (a - 0.012) + (front ? 0.28 : 0) + 0.085 * Math.sin(y * 8));
    const k = (1 + 0.084 * fold) * (1 - gap * 0.52);
    return [x * k, y + 0.078 * gap, z * (1 + 0.021 * fold), shade * (1.29 + 0.55 * fold) * (1 - 0.53 * gap)];
  }));
  // Obi, overlapping hakama-himo, and the koshi-ita just above the back tie.
  const w = width, y = waist;
  pants.add(knit([
    [y - 0.066, 0.151, w + 0.009], [y - 0.06, 0.158, w + 0.01],
    [y - 0.032, 0.158, w + 0.006], [y - 0.029, 0.152, w + 0.004, 0, 0, 0.62],
    [y - 0.024, 0.156, w + 0.007], [y + 0.007, 0.155, w + 0.004],
    [y + 0.013, 0.146, w + 0.001, 0, 0, 0.68], [y + 0.031, 0.147, w - 0.005],
    [y + 0.033, 0.115, w - 0.038], [y + 0.024, 0.067, 0.09],
  ], detail ? 28 : 11, ([x, y, z, shade], a, i) => [x, y + 0.016 * Math.cos(a) - (i < 6 ? z * 0.04 : 0), z, shade]), 0xe9ecff);
  pants.plate(0xf3f5ff, [0.138, y - 0.043, 0], [
    [-0.112, 0], [0.112, 0], [0.087, 0.118], [-0.087, 0.118],
  ], 0.013, detail ? 0.003 : 0, [0, Math.PI / 2, 0]);
  for (const s of [-1, 1]) {
    const points = [
      [-0.169, y - 0.049, 0, 0.018, 0.008],
      [-0.177, y - 0.046, 0.034 * s, 0.016, 0.007],
      [-0.161, y - 0.036, 0.075 * s, 0.014, 0.005],
      [-0.158, y - 0.045, 0.054 * s, 0.013, 0.004],
    ];
    pants.add(sweep(points, 6, [0, 1, 0], detail ? 8 : 3), 0xe9edff);
    pants.add(sweep([
      [-0.166, y - 0.047, 0, 0.015, 0.006],
      [-0.168, y - 0.082, 0.014 * s, 0.014, 0.006],
      [-0.159, y - 0.128, 0.034 * s, 0.011, 0.005],
    ], 6, [0, 0, 1]), 0xdde3eb);
  }
  pants.add(knit([[y - 0.068, 0.011, 0.015, -0.175], [y - 0.06, 0.015, 0.016, -0.175],
    [y - 0.033, 0.014, 0.019, -0.174], [y - 0.026, 0.003, 0.016, -0.174]], 8));
  return foldKnees(deform(pants.geometry(), (x, y, z) => {
    const t = smooth((0.914 - y) / 0.79);
    return [x, y - 0.014 * t, z * (1 - 0.47 * t)];
  }));
}

function socks(detail) {
  const sock = new Batch();
  sock.add(knit([
    [0.008, 0.114, 0.049, -0.045], [0.041, 0.112, 0.055, -0.046],
    [0.069, 0.087, 0.05, -0.024], [0.095, 0.051, 0.044],
    [0.142, 0.048, 0.041], [0.179, 0.047, 0.046],
  ], detail ? 20 : 7), 0xfdfaf5);
  for (const [dz, w, l] of [[-0.019, 0.033, 0.041], [0.034, 0.019, 0.045]]) {
    sock.add(knit([
      [0.004, 0.036, w * 0.87, -0.145, dz], [0.012, l, w, -0.145, dz],
      [0.032, l, w, -0.145, dz], [0.051, 0.031, w * 0.93, -0.14, dz],
      [0.057, 0.018, 0.004, -0.127, dz],
    ], detail ? 14 : 6), 0xfffef9);
  }
  sock.add(knit([[0, 0.115, 0.042, -0.048], [0.004, 0.128, 0.051, -0.055],
    [0.013, 0.127, 0.052, -0.055]], detail ? 20 : 6), 0xe8e3d9);
  if (detail) sock.tube(0xaca8a5, [[-0.186, 0.019, 0.014], [-0.166, 0.039, 0.014], [-0.124, 0.056, 0.014]], 0.0017, 4, 6);
  return sock.geometry();
}

// Sleeve and arm meshes point along +Y. Only this axis follows bone length.
function limbs(detail) {
  const n = detail ? 21 : 7;
  const sleeve = new Batch(), cuff = new Batch(), upper = new Batch(), arm = new Batch();
  const folds = ([x,y,z], a, i) => {
    const f = Math.cos((detail ? 7 : 4) * a + 0.67 * Math.sin(4 * y));
    const k = 1 + 0.049 * f;
    return [x * k, y + (i > 9 ? 0.004 : 0.012) * f, z * k, (i > 11 ? 0.57 : 0.96) + 0.055 * f];
  };
  sleeve.add(knit([
    [-0.24, 0.003, 0.003], [-0.18, 0.058, 0.058], [-0.073, 0.081, 0.078],
    [0.05, 0.086, 0.085], [0.19, 0.082, 0.084], [0.27, 0.079, 0.081],
    [0.49, 0.08, 0.083], [0.69, 0.085, 0.093], [0.733, 0.082, 0.091],
    [0.755, 0.088, 0.093], [0.854, 0.088, 0.093], [0.858, 0.084, 0.089],
    [0.74, 0.078, 0.083], [0.727, 0.058, 0.061],
  ], n, folds));
  cuff.add(knit([[0.672, 0.065, 0.068], [0.836, 0.065, 0.063], [0.944, 0.057, 0.055],
    [0.958, 0.054, 0.054], [0.95, 0.04, 0.041], [0.897, 0.031, 0.032], [0.847, 0.001, 0.001]], n));
  upper.add(knit([[-0.2, 0.018, 0.02], [-0.12, 0.053, 0.053], [0.036, 0.065, 0.064],
    [0.42, 0.058, 0.055], [0.85, 0.044, 0.047], [1, 0.038, 0.039]], n), skin);
  arm.add(knit([[-0.164, 0.0001, 0.0001], [-0.129, 0.029, 0.029], [-0.062, 0.04, 0.04],
    [0.041, 0.042, 0.042], [0.25, 0.044, 0.042], [0.53, 0.037, 0.034],
    [0.87, 0.027, 0.026], [1.041, 0.029, 0.028], [1.11, 0.013, 0.013],
    [1.124, 0.0001, 0.0001]], n), skin);
  const parts = cut({ sleeve, cuff, upper, arm });
  if (detail) {
    // The bent drawing forearm compresses the inside of the sleeve. The
    // opposite side keeps its volume. +X is oriented by the elbow solver.
    for (const part of [parts.sleeve, parts.cuff]) deform(part, (x, y, z) => {
      const t = smooth((y - 0.16) / 0.76);
      const pressure = smooth((x + 0.086) / 0.17) * t;
      return [x - 0.075 * pressure, y - 0.076 * t, z * (1 + 0.1 * pressure)];
    });
  }
  return parts;
}

export function tailor(detail) {
  const patch = new Batch(), patchRim = new Batch(), exposure = new Batch(), neck = new Batch();
  // The competition patch sits on the right thigh with an inset white border.
  for (const [piece, w, h, x, z] of [[patch, 0.041, 0.033, 0.069, 0.23], [patchRim, 0.046, 0.038, 0.068, 0.226]])
    piece.plate(0xffffff, [x, 0.644, z], [[-w, -h], [w, -h], [w, h], [-w, h]], 0.006, 0, [-0.19, 0.61, 0]);
  exposure.add(knit([[1.233, 0.049, 0.045, 0.046, -0.151], [1.349, 0.077, 0.103, 0.059, -0.126],
    [1.415, 0.054, 0.086, 0.051, -0.13], [1.442, 0.004, 0.034, 0.012, -0.145]], 12), skin);
  neck.add(knit([[1.354, 0.084, 0.092], [1.442, 0.067, 0.061, 0.024],
    [1.495, 0.055, 0.052, 0.044], [1.548, 0.053, 0.052, 0.057], [1.608, 0.048, 0.049, 0.058]],
  detail ? 19 : 9), skin);
  const foot = socks(detail);
  const rightFoot = new Batch().add(foot, 0xffffff, undefined, undefined, [1, 1, -1]).geometry();
  const patches = cut({ patch, patchRim });
  for (const part of Object.values(patches)) deform(part, (x, y, z) =>
    [x, y, z * (1 - 0.47 * smooth((0.914 - y) / 0.79))]);
  for(const part of Object.values(patches))foldKnees(part,true);
  const gloves = hands(detail);
  return {
    ...patches, ...cut({ exposure, neck }), ...jacket(false, detail), ...jacket(true, detail),
    pants: hakama(false, detail), pantsF: hakama(true, detail), foot, rightFoot,
    ...limbs(detail), ...portraits(detail), hand:gloves.hand, drawHand:gloves.drawHand,
    get drawHand4(){return gloves.drawHand4},
  };
}
