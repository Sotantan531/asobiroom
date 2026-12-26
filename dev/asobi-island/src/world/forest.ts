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
  lerp,
  mix,
  smooth,
  frame,
  type Tint,
  type Point,
} from './mesh';
import { Scatter } from './scatter';
import { reserved } from './sites';
import type { Workshop } from './workshop';

/**
 * A folding leaf on a bowed midrib. Side vertices droop independently, giving
 * each cut leaflet its own highlight as it moves in the wind. Winding is up.
 */
export function blade(
  d: Clay,
  p: Point,
  yaw: number,
  length: number,
  w: number,
  rise: number,
  drop: number,
  col: Tint,
  steps = 6,
  splits = 0,
  sway = 0,
) {
  const f = polar(yaw),
    right = polar(yaw + PI / 2);
  const along = steps + (steps > 4 ? 2 : 0);
  const root = mix(0x063610, col, 0.33);
  let last = -1;
  for (let i = 0; i <= along; i++) {
    const u = i / along;
    const middle = p
      .clone()
      .addScaledVector(f, length * u)
      .addScaledVector(right, Math.sin(u * PI) * sway);
    middle.y += rise * (2 * u - u * u) - drop * u * u;
    const section = lerp(0.063, 1, Math.sin(PI * Math.pow(u, 0.94)) ** 0.68);
    const half = w * section * (1.07 - 0.18 * u);
    const c = mix(root, col, smooth(0, 0.6, u));
    let base = 0;
    for (const k of [-1, 0, 1]) {
      const cut = splits && i !== 0 && i < along && i % 2 === (k === 1 ? 0 : 1);
      const edge = middle.clone().addScaledVector(right, k * half * (cut ? 1 - splits : 1));
      edge.y -= Math.abs(k) * half * (cut ? 0.23 : 0.58);
      edge.y += k * half * 0.166 * Math.sin(3.8 * u + yaw);
      if (k) edge.addScaledVector(f, half * (cut ? -0.12 : 0.18));
      const a = d.vertex(edge, c, F.Leaf, 0.5 + k * 0.5, u, k === 0 ? 1.24 : k < 0 ? 0.97 : 0.85);
      if (k === -1) base = a;
    }
    if (i) for (let k = 0; k < 2; k++) d.quad(last + k, base + k, base + k + 1, last + k + 1);
    last = base;
  }
}

function palmCrown(detail: boolean) {
  const d = new Clay(),
    r = new Sequence(72433);
  const n = detail ? 16 : 11;
  for (let i = 0; i < n; i++) {
    const a = i * 2.397 + r.between(-0.13, 0.13),
      t = i / n;
    const color = mix(0x2e8b16, 0xb4e715, t);
    const length = 3.27 + 0.25 * r.next() - 0.56 * t;
    const rise = 0.82 + t * 1.27 + r.between(-0.15, 0.17);
    const drop = 3.52 - t * 1.76;
    blade(
      d,
      v(0, 0),
      a,
      length,
      detail ? 0.526 : 0.61,
      rise,
      drop,
      color,
      detail ? 11 : 3,
      detail ? 0.37 : 0,
      0.258 * Math.sin(i),
    );
    if (detail) {
      const points = [];
      for (let j = 0; j <= 5; j++) {
        const u = j / 5;
        const p = polar(a, length * u, rise * (2 * u - u * u) - drop * u * u + 0.022);
        p.addScaledVector(polar(a + PI / 2), 0.258 * Math.sin(i) * Math.sin(u * PI));
        points.push(p);
      }
      d.pipe(points, [0.081, 0.065, 0.047, 0.04, 0.027, 0.012], mix(0x9bc12b, color, 0.24), F.Leaf, 4, false);
    }
  }
  return d;
}
function coconut(detail: boolean) {
  const d = new Clay(),
    r = new Sequence(37213);
  const p = (f: number) => v(1.34 * f * f - 0.36 * f, 6.84 * f, 0.33 * f - 0.358 * f * f);
  const points = [],
    girth = [];
  const seg = detail ? 14 : 6;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const shape = 0.39 - 0.14 * t + 0.18 * (1 - smooth(0, 0.2, t));
    if (detail && i > 0) {
      points.push(p(t - 0.019));
      girth.push(shape * 0.92);
      points.push(p(t - 0.011));
      girth.push(shape * 1.07);
    }
    points.push(p(t));
    girth.push(shape);
  }
  d.pipe(points, girth, 0xb26c31, F.Bark, detail ? 9 : 6);
  const crown = p(1);
  d.body(
    crown,
    [
      [-0.47, 0.266, 0.266, 0.63],
      [-0.23, 0.424],
      [0.017, 0.453],
      [0.21, 0.194],
    ],
    0x7c9231,
    F.Leaf,
    8,
  );
  if (detail) {
    for (let i = 0; i < 7; i++) {
      d.oval(
        radial(crown, i * 0.897, 0.469, r.between(-0.52, -0.23)),
        0.245,
        0.306,
        0.248,
        i % 3 ? 0x85511c : 0x70880f,
        F.Bark,
        8,
        4,
      );
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + r.next() * 0.11;
      d.pipe(
        [v(0, 0.44), polar(a, 0.44, 0.178), polar(a, 0.75, -0.03)],
        [0.155, 0.164, 0.04],
        0x885224,
        F.Bark,
        6,
      );
    }
  }
  return d;
}

function bouquet(detail: boolean) {
  const d = new Clay(),
    q = new Sequence(9882);
  const n = detail ? 13 : 9;
  for (let j = 0; j < n; j++) {
    const t = j / n;
    const c = mix(0x168134, 0xa6eb25, t * 0.83);
    const len = q.between(0.88, 1.27) * (1 - t * 0.55);
    blade(
      d,
      v(),
      j * 2.4,
      len,
      q.between(0.24, 0.4),
      q.between(0.84, 1.27) + t * 0.79,
      q.between(0.63, 0.93) - t * 0.48,
      c,
      detail ? 6 : 2,
      detail && j % 3 === 0 ? 0.56 : 0,
      q.between(-0.152, 0.163),
    );
  }
  return d;
}

function fronds(detail: boolean) {
  const d = new Clay(),
    q = new Sequence(10038);
  const n = detail ? 9 : 7;
  for (let i = 0; i < n; i++) {
    const a = 2.37 * i,
      right = polar(a + PI / 2);
    const len = q.between(1.47, 2.46),
      top = q.between(0.81, 1.48);
    const color = mix(0x298d1c, 0xaae627, q.between(0.13, 0.87));
    if (!detail) {
      blade(d, v(), a, len, 0.289, top, 0.641, color, 3, 0.48);
      continue;
    }
    const base = (t: number) => polar(a, len * t, top * t * (2 - t) - 0.641 * t * t);
    const knots = [];
    for (let j = 0; j <= 6; j++) knots.push(base(j / 6));
    d.pipe(knots, [0.046, 0.046, 0.035, 0.031, 0.025, 0.018, 0.01], color, F.Leaf, 4, false);
    for (let j = 1; j <= 9; j++) {
      const t = j / 11 + 0.065;
      const width = (1 - t * t) * 0.48;
      for (const k of [-1, 1]) {
        const start = base(t);
        const tip = base(t + 0.08).addScaledVector(right, width * k);
        tip.y -= 0.23 * (1 - 0.67 * t);
        const side = base(t + 0.083).addScaledVector(right, width * k * 0.37);
        side.y += 0.042;
        const h = base(t + 0.14);
        if (k > 0) d.sheet(start, tip, side, h, color, F.Leaf, 0.795);
        else d.sheet(h, side, tip, start, color, F.Leaf, 0.795);
      }
    }
  }
  return d;
}

function hibiscus(detail: boolean) {
  const d = new Clay();
  // The hibiscus faces forward and up, towards its hillside pollinators.
  d.at(new T.Matrix4().makeRotationX(-0.66), () => {
    const cols = [0xb20430, 0xff3c43, 0xff5e55];
    for (let j = 0; j < 5; j++) {
      const angle = (j * TAU) / 5;
      d.at(new T.Matrix4().makeRotationZ(angle), () => {
        const rows = [
          [0, 0.06, 0.02],
          [0.28, 0.176, 0.199],
          [0.566, 0.313, 0.29],
          [0.815, 0.276, 0.28],
          [0.916, 0.123, 0.204],
        ];
        let last = -1;
        for (let i = 0; i < rows.length; i++) {
          const [len, wide, z] = rows[i];
          const k = d.vertex(
            v(-wide, len, z - 0.136 * len),
            cols[i === 0 ? 0 : 1],
            F.Petal,
            0.04,
            i * 0.25,
            0.89,
          );
          d.vertex(
            v(0, len * 1.037, z + 0.109 * len),
            cols[i < 2 ? 0 : i < 4 ? 1 : 2],
            F.Petal,
            0.5,
            i * 0.25,
            1.13,
          );
          d.vertex(v(wide, len, z + 0.046 * len), cols[i === 0 ? 0 : 1], F.Petal, 0.96, i * 0.25);
          if (i) {
            d.quad(last, last + 1, k + 1, k);
            d.quad(last + 1, last + 2, k + 2, k + 1);
          }
          last = k;
        }
      });
    }
    d.pipe([v(), v(0.045, 0.062, 0.438), v(0.074, 0.143, 0.691)], [0.067, 0.044, 0.023], 0xffbd25, 0, 5);
    d.oval(v(0.087, 0.166, 0.683), 0.13, 0.105, 0.124, 0xffdc32, 0, 6, 3);
    if (detail)
      for (let i = 0; i < 6; i++) {
        d.oval(
          v(0.067 + 0.103 * Math.sin(i * 1.05), 0.136 + 0.092 * Math.cos(i * 1.05), 0.643),
          0.044,
          0.046,
          0.061,
          0xffaa00,
          0,
          5,
          2,
        );
      }
  });
  return d;
}

// Crown of a kapok tree. The outline is made of overlapping leaf fans instead
// of intersecting spheres. Vertex tint darkens each lower, shaded underside.
function crown(detail: boolean) {
  const d = new Clay(),
    r = new Sequence(7359);
  const count = detail ? 8 : 5;
  for (let j = 0; j < count; j++) {
    const angle = 2.399 * j;
    const reach = j === count - 1 ? 0.16 : r.between(0.44, 0.83);
    const p = polar(angle, reach, j === count - 1 ? 0.517 : r.between(-0.11, 0.26));
    const size = r.between(0.46, 0.77);
    const col = mix(0x095421, 0x77ad19, r.next());
    const n = detail ? 8 : 6;
    const rows = detail
      ? [
          [0.03, -0.56, 0.19],
          [0.74, -0.29, 0.36],
          [1, 0.026, 0.68],
          [0.83, 0.311, 0.98],
          [0.473, 0.45, 1.24],
        ]
      : [
          [0.12, -0.48, 0.17],
          [1, 0, 0.56],
          [0.46, 0.43, 1.26],
        ];
    let last = -1;
    for (const [j, [radius, h, l]] of rows.entries()) {
      const base = d.size;
      for (let k = 0; k < n; k++) {
        const width = radius * size * r.between(0.86, 1.13);
        const dy = h * size + size * r.between(-0.13, 0.11);
        const a = (TAU * k) / n;
        const q = radial(p, a, width, dy);
        const tint = mix(col, 0xa7de30, smooth(0.03, 0.56, h) * 0.45);
        d.vertex(q, tint, F.Moss, 0.07 + (0.868 * k) / n, 0.044 + (j * 0.89) / (rows.length - 1), l);
      }
      if (last >= 0)
        for (let k = 0; k < n; k++) {
          const next = (k + 1) % n;
          d.quad(last + k, last + next, base + next, base + k);
        }
      last = base;
    }
    const tip = d.vertex(offset(p, 0, size * 0.58), mix(col, 0xbcec38, 0.4), F.Moss, 0.5, 0.5, 1.12);
    for (let k = 0; k < n; k++) d.tri(tip, last + k, last + ((k + 1) % n));
    if (detail) {
      for (let k = 0; k < 7; k++) {
        const a = (TAU * k) / 7;
        blade(
          d,
          radial(p, a, 0.21 * size, 0.146 * size),
          a,
          size * r.between(0.69, 1.01),
          0.246 * size,
          0.399 * size,
          0.63 * size,
          mix(col, 0xa1ec0b, r.next() * 0.68),
          3,
          0.31,
        );
      }
    }
  }
  return d;
}

export function vine(d: Clay, path: Point[], size: number, color = 0x326019) {
  d.pipe(path, size, 0x41541c, F.Bark, 5);
  for (let i = 1; i < path.length; i++) {
    const a = i * 2.39;
    blade(d, path[i], a, size * 4.6, size * 1.79, 0.095, 0.331, color, 3);
  }
}
function kapok(detail: boolean) {
  const d = new Clay();
  const trunk = 0x69401f;
  d.pipe(
    [v(0, -5.91), v(0.028, -1.52), v(0.16, 0.55), v(0, 2.62), v(-0.36, 4.55), v(-0.04, 6.92)],
    [0.56, 1.02, 0.87, 0.551, 0.621, 0.305],
    trunk,
    F.Bark,
    9,
  );
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5;
    d.pipe(
      [
        v(0.11, 1.57),
        polar(a, 0.736, 0.79),
        polar(a, 1.635, 0.236),
        polar(a, 2.14, -0.36),
        polar(a, 2.37, -2.19),
      ],
      [0.42, 0.39, 0.273, 0.181, 0.037],
      trunk,
      F.Bark,
      5,
    );
    const joint = polar(a, 1.321, 5.16 + i * 0.19),
      end = polar(a, 2.65, 6.07 + i * 0.216);
    const start = v(-0.224, 3.42 + i * 0.147);
    d.pipe([start, offset(joint, 0, -0.37), joint, end], [0.383, 0.285, 0.261, 0.12], trunk, F.Bark, 6);
    if (detail) {
      const path = [];
      for (let j = 0; j < 11; j++) {
        const t = j / 10;
        const p = joint.clone().lerp(end, t);
        p.y -= 4 * t * (1 - t) * (1.32 + 0.258 * i);
        path.push(p);
      }
      vine(d, path, 0.035);
    }
  }
  return d;
}
const palms = [
  [-40.57, 13.45, -0.56, 1.08],
  [-42.19, 8.17, 2.25, 0.94],
  [-38.1, 8.89, -2.28, 0.9],
  [-27.79, 13.26, 0.15, 1.07],
  [-24.32, 12.96, 1.26, 0.82],
  [-16.14, 11.61, -0.57, 1.16],
  [-13.85, 16.56, -0.84, 0.78],
  // Leave the view from the first fork to the three starting pads open.
  [-31.65, 26.24, 1.8, 0.67],
  [-28.73, 28.43, -0.31, 0.53],
  [10.18, 14.3, 0.18, 1.18],
  [12.88, 12.01, 0.68, 0.93],
  [22.02, 14.81, -1.16, 1.02],
  [30.77, 16.52, 0.07, 0.63],
  [43.91, 6.34, -0.53, 1.04],
  [51.05, 10.47, 2.72, 0.97],
  [36.63, 5.84, 0.36, 0.91],
  [-36.13, 3.92, -2.05, 0.78],
  [-45.11, -6.29, 1.13, 1.12],
  [-44.43, -14.4, -0.66, 0.96],
  [-39.34, -19.25, 0.08, 1.15],
  [-29.76, -7.44, 2.67, 0.81],
  [-16.14, -6.5, 0.98, 0.94],
  [-9.93, -11.9, 1.11, 0.81],
  [10.28, 6.74, 0.74, 0.612],
  [16.32, -14.11, 2.99, 0.91],
  [29.15, -3.83, 0.29, 0.79],
  [39.05, -15.06, 1.86, 0.92],
  [46.73, -3.81, -0.46, 1.06],
  [50.16, -6.03, 1.21, 0.83],
] as const;

export function forest(ws: Workshop) {
  const f = ws.terrain,
    r = new Sequence(428650);
  const trunks = new Scatter('Curved palms', ws.matte, coconut(true), coconut(false), { near: 29, clip: true });
  const leaves = new Scatter('Split coconut fronds', ws.leaves, palmCrown(true), palmCrown(false), {
    near: 27,
    clip: true,
  });
  const greens = new Scatter('Ginger and taro', ws.leaves, bouquet(true), bouquet(false), {
    near: 25,
    clip: true,
    shadow: true,
  });
  const ferns = new Scatter('Tree ferns', ws.leaves, fronds(true), fronds(false), {
    near: 28,
    clip: true,
    shadow: false,
  });
  const blossoms = new Scatter('Scarlet hibiscus', ws.leaves, hibiscus(true), hibiscus(false), {
    near: 18,
    clip: true,
    shadow: false,
  });
  const trees = new Scatter('Kapok trunks', ws.matte, kapok(true), kapok(false), {
    near: 27,
    clip: true,
    jungle: true,
  });
  const canopy = new Scatter('Layered forest canopy', ws.leaves, crown(true), crown(false), {
    near: 27,
    clip: true,
    jungle: true,
  });
  function bloom(p: Point, s = 1) {
    const n = 2 + Math.round(r.next() * 2);
    for (let j = 0; j < n; j++) {
      const q = radial(p, j * 2.39, s * 0.46, s * (1.183 + r.next() * 0.472));
      blossoms.plant(
        q,
        r.between(-1.2, 1.2),
        s * r.between(0.427, 0.675),
        r.pick([0xffffff, 0xffc5d8, 0xffbf83]),
      );
    }
  }
  function bush(p: Point, size: number, flowers = 0) {
    greens.plant(p, r.angle(), size, r.pick([0x99ffe0, 0xffffc7, 0xdcffc4]));
    f.shade(p.x, p.z, size * 1.36, 0.54);
    if (r.next() < flowers) bloom(p, size);
  }
  function palm(x: number, z: number, yaw: number, s: number) {
    if (f.slope(x, z) > 1.32) return;
    const p = f.p(x, z, -0.19 * s);
    if (p.y < -0.59) return;
    trunks.plant(p, yaw, s);
    const head = v(0.98, 6.84, -0.028).applyMatrix4(frame(p, yaw, s));
    leaves.plant(head, yaw, s, r.pick([0xffffac, 0xb8ec96, 0xd4f7a9]));
    f.shade(x, z, 2.98 * s, 0.48);
    for (let i = 0; i < 5; i++) {
      const q = radial(p, r.angle(), r.between(0.45, 1.47) * s);
      q.y = f.y(q.x, q.z) - 0.154;
      if (f.clearance(q.x, q.z) > 2.64) bush(q, r.between(0.421, 0.914) * s, 0.244);
    }
  }
  for (const [x, z, yaw, s] of palms) palm(x, z, yaw, s);
  const wood = (x: number, z: number, scale: number, rot: number) => {
    if (f.slope(x, z) > 1.74 || f.y(x, z) < 1.04) return;
    for (let i = 0; i < 5; i++) {
      const a = (TAU * i) / 5;
      if (f.y(x, z) - f.y(x + 1.63 * scale * Math.sin(a), z + 1.63 * scale * Math.cos(a)) > 2.77 * scale)
        return;
    }
    const p = f.p(x, z, -0.36);
    trees.plant(p, rot, scale);
    const axes = frame(p, rot, scale);
    canopy.plant(v(-0.242, 7.37, 0.062).applyMatrix4(axes), rot, scale * 2.53);
    for (let j = 0; j < 5; j++)
      canopy.plant(
        polar((TAU * j) / 5, 2.65, 6.07 + j * 0.216).applyMatrix4(axes),
        r.angle(),
        scale * r.between(1.29, 1.84),
      );
    f.shade(x, z, 4.43 * scale, 0.5);
  };
  for (const [x, z, s] of [
    [-40.2, 4.42, 1.4],
    [-26.39, 8.21, 1.05],
    [-19.881, 8.873, 0.995],
    [-10.16, -6.87, 1.38],
    [-14.42, -11.77, 1.21],
    [-47.23, -12.76, 1.36],
    [-40.23, -22.68, 1.46],
    [-29.35, -10, 1.34],
    [37.24, -16.48, 1.48],
    [48.76, -5.44, 1.34],
    [6.17, -13.69, 1.16],
    [24.77, -15.36, 1.14],
    [34.61, 6.01, 0.93],
  ]) {
    wood(x, z, s * 0.82, r.angle());
  }
  for (let z = -28; z < 18; z += 2.49) {
    for (let x = -53; x < 55; x += 2.58) {
      const a = x + r.between(-1.2, 1.2),
        b = z + r.between(-1.21, 1.22);
      const y = f.y(a, b);
      if (y < 0.14 || y > 14.6 || f.clearance(a, b) < 3.11 || reserved(a, b, 0.83)) continue;
      if (
        b > 11.5 ||
        (b < -15 && Math.abs(a) < 30) ||
        (b > -11.39 && Math.abs(a) < 9.26) ||
        f.slope(a, b) > 1.23
      )
        continue;
      const p = v(a, y - 0.177, b);
      const s = r.between(0.92, 1.87);
      const c = r.pick([0xcaf891, 0xb5e6a6, 0xffffea, 0x9fefc4]);
      canopy.plant(p, r.angle(), s, c, r.between(0.73, 1.27));
      f.shade(a, b, s * 2.27, 0.552);
    }
  }
  for (let i = 0; i < 892; i++) {
    const x = r.between(-53, 53),
      z = r.between(-22, 18);
    const y = f.y(x, z),
      gap = f.clearance(x, z);
    if (
      y < 0.38 ||
      y > 14.79 ||
      gap < 2.91 ||
      f.slope(x, z) > 1.61 ||
      reserved(x, z, -0.17) ||
      (z > 12.12 && y < 1.9)
    )
      continue;
    if (z > -10 && z < 7.08 && Math.abs(x) < 8.67) continue;
    const p = v(x, y - 0.138, z),
      s = Math.min(gap - 2.25, r.between(0.568, 1.36));
    if (i % 6 === 0) ferns.plant(p, r.angle(), s);
    else bush(p, s, 0.143);
  }
  for (const [x, z, s] of [
    [-35.84, 16.3, 1.1],
    [-23.12, 17.39, 1],
    [-15.21, 18.16, 0.91],
    [12.47, 16.29, 1],
    [20.22, 15.95, 0.92],
    [30.41, 16.62, 0.88],
    [-6.74, -3.82, 1.12],
    [9.54, -4.35, 0.87],
    [-14.71, -0.82, 1.1],
    [-27.61, -3.47, 1.13],
    [13.82, 4.61, 1.05],
    [-43.17, 3.72, 1.12],
  ]) {
    bush(f.p(x, z, -0.16), s, 1);
  }
  trunks.finish(ws);
  leaves.finish(ws);
  trees.finish(ws);
  canopy.finish(ws);
  greens.finish(ws);
  ferns.finish(ws);
  blossoms.finish(ws);
}
