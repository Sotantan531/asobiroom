// Beyond the hinged door. The same nine-metre walk ends on the stones just
// before the open gates. All points share the manor's world coordinates.
import { Forms, MAT as M, TAU, frame, blend, rng, mix, smooth } from './forms.js?v=20261220';
import { chunk } from './manor.js?v=20261220';

export const moon = [5.7, 12.7, -47];
const wrought = 0x252632,
  slate = 0x444c61;
function heavens(random) {
  const m = new Forms();
  // The backdrop is a cylindrical segment. The moon, stars and silhouettes
  // all have a depth, so their alignment changes as the player steps outside.
  m.grid(
    40,
    10,
    (u, v) => {
      const a = (u - 0.5) * 3.27,
        y = -4 + 48 * v;
      const sky = blend(0x91a9bd, 0x393c78, smooth((y + 1) / 17));
      return {
        p: [Math.sin(a) * 54, y, -3 - Math.cos(a) * 54],
        uv: [u * 5, v * 5],
        color: blend(sky, 0x181530, smooth((y - 12) / 16)),
      };
    },
    M.sky,
    0x344066,
  );
  for (let i = 0; i < 198; i++) {
    const a = (random() - 0.5) * 2.31,
      x = Math.sin(a) * 49,
      z = -3 - Math.cos(a) * 49;
    const y = random() * 34 + 4,
      r = 0.008 + random() ** 3 * 0.044;
    m.space(frame([x, y, z], -a, 0, Math.PI / 4), () => {
      m.grid(
        1,
        1,
        (u, v) => [(u - 0.5) * 2 * r, (v - 0.5) * 2 * r, 0],
        M.moon,
        blend(0x624992, 0xdbeaf0, random()),
      );
    });
  }
  m.space(frame(moon, -0.125, 0.245), () => {
    m.grid(
      76,
      1,
      (u, v) => ({
        p: [2.83 * v * Math.cos(TAU * u), 2.83 * v * Math.sin(TAU * u), 0],
        uv: [0.5 + 0.5 * v * Math.cos(TAU * u), 0.5 + 0.5 * v * Math.sin(TAU * u)],
      }),
      M.moon,
      0xfdfee9,
      { wrap: true, reverse: true },
    );
  });
  // A line of chimneys and a narrow bell tower, well behind the fog bank.
  m.box([-5.11, 1.76, -25.5], [5.07, 4.08, 2.79], M.stone, 0x17212f);
  for (const sign of [-1, 1]) {
    m.space(frame([-5.11, 3.8, -25.5], 0, sign * 0.73), () =>
      m.box([0, 0.69, sign * 1.25], [5.55, 0.127, 2.37], M.iron, 0x1a1529),
    );
  }
  m.box([-4.67, 4.54, -25.5], [1.31, 4.71, 1.46], M.stone, 0x24303c);
  m.box([-4.67, 6.78, -25.5], [1.58, 0.151, 1.63], M.iron, 0x171822);
  m.space(frame([-4.67, 6.76, -25.5], Math.PI / 4), () =>
    m.turn(
      [0, 0, 0],
      [
        [1.298, 0],
        [0.847, 0.41],
        [0.083, 2.41],
        [0, 3.21],
      ],
      M.iron,
      0x211b28,
      4,
    ),
  );
  for (const x of [-4.85, -4.49]) m.box([x, 6.124, -24.764], [0.138, 0.427, 0.035], M.glow, 0xc37639);
  for (const x of [-7.18, -6.89, -3.14]) m.box([x, 4, -25.47], [0.206, 3.23, 0.33], M.stone, 0x282738);
  for (let j = 0; j < 3; j++) {
    const offset = random() * 9;
    const wave = (x) => Math.sin(x * 9.2 + offset) + Math.cos(x * 24.31 - offset) * 0.38;
    const heights = Array.from({ length: 201 }, (_, i) => 3.14 + j * 0.6 + 1.73 * wave(i / 200) + random() * 0.68);
    m.grid(200, 1, (u, v, i) => [(u - 0.5) * 98, mix(-2, heights[i], v), -23 - 6 * j], M.foliage, 0x12212f);
  }
  return chunk(m);
}
function branch(m, random, start, angle, length, r, depth) {
  const d = Math.sin(angle) * length,
    h = Math.cos(angle) * length;
  const drift = (random() - 0.5) * length * 0.7;
  const points = [start];
  for (let j = 1; j <= 4; j++) {
    const t = j * 0.25,
      w = (random() - 0.5) * length * 0.157;
    points.push([start[0] + t * d + w, start[1] + t * h + Math.abs(w) * 0.28, start[2] + t * drift + w]);
  }
  m.tube(points, (t) => r * (1 - t * (depth ? 0.51 : 0.958)), M.wood, 0x32262e, depth >= 2 ? 6 : 4);
  if (!depth) return;
  const s = random() < 0.5 ? -1 : 1;
  branch(
    m,
    random,
    points[2 + (random() < 0.6 ? 0 : 1)],
    angle + s * (0.45 + random() * 0.67),
    length * (0.38 + random() * 0.29),
    r * 0.51,
    depth - 1,
  );
  branch(
    m,
    random,
    points[4],
    angle - s * (random() - 0.19) * 0.81,
    length * (0.63 + random() * 0.18),
    r * 0.6,
    depth - 1,
  );
}
function hedge(m, random, side) {
  for (let i = 0; i < 57; i++) {
    const d = random() * 2.46,
      a = side * (d + 1.65),
      b = -1.93 - random() * 15,
      h = 0.17 + random() * 0.58 + d * 0.22;
    m.ellipsoid(
      [a, h * 0.15, b],
      [0.18 + random() * 0.51, h, 0.22 + random() * 0.49],
      M.foliage,
      blend(0x163036, 0x59745e, random()),
      7,
      4,
    );
  }
  for (let i = 0; i < 156; i++) {
    const x = side * (1.17 + random() * 0.57),
      y = random() * 0.2 + 0.11,
      z = -2.41 - random() * 12;
    const dx = (random() - 0.47) * 0.17,
      w = 0.014 + 0.06 * random();
    m.grid(
      1,
      1,
      (u, v) => [x + (u - 0.5) * w * (1 - v) + dx * v, v * y - 0.031, z + u * 0.018 - v * 0.075],
      M.foliage,
      blend(0x2f413d, 0x7a906d, random()),
    );
  }
}
function briars(m, side, random) {
  for (let j = 0; j < 19; j++) {
    const t = -3.115 - 0.68 * j,
      z = t + 0.29 * random(),
      x = side * (1.58 + random() * 0.37);
    const h = 0.29 + random() * 0.62;
    for (let k = 0; k < 9; k++) {
      const a = (k * TAU) / 9,
        c = Math.cos(a),
        s = Math.sin(a);
      const l = (0.69 + random() * 0.51) * h;
      const leaf = blend(0x274341, 0x789375, random() * 0.73);
      m.grid(
        1,
        4,
        (u, v) => {
          const w = 0.182 * (u - 0.5) * Math.sin(Math.PI * v),
            r = 0.026 + l * v * 0.57;
          return [x + c * r - s * w, l * (v * 0.75 + 0.25 * Math.sin(3.72 * v)) - 0.03, z + s * r + c * w];
        },
        M.foliage,
        leaf,
        { reverse: c < 0 },
      );
    }
    if (j % 3 !== 2) {
      const white = random() > 0.34;
      for (let k = 0; k < 5; k++) {
        const p = [x + (random() - 0.5) * 0.35, h * (random() * 0.33 + 0.52), z + (random() - 0.5) * 0.41];
        m.tube([[x, 0.084, z], p], 0.014, M.foliage, 0x466148, 4);
        m.ellipsoid(p, [0.054, 0.049, 0.059], M.cloth, white ? 0xebdfcd : 0xbb6f63, 6, 4);
      }
    }
  }
}
function gate(m, side) {
  for (const [y, w, h, c] of [
    [0.089, 0.63, 0.178, slate],
    [0.226, 0.573, 0.105, 0x696877],
    [1.203, 0.482, 1.86, slate],
    [2.102, 0.52, 0.06, 0x696877],
    [2.172, 0.606, 0.089, slate],
    [2.259, 0.539, 0.086, 0x696877],
  ]) {
    m.box([0, y, 0], [w, h, w], M.stone, c);
  }
  m.turn(
    [0, 2.29, 0],
    [
      [0.163, 0],
      [0.19, 0.048],
      [0.124, 0.078],
      [0.127, 0.137],
      [0.181, 0.166],
      [0.162, 0.22],
    ],
    M.iron,
    wrought,
    8,
  );
  m.turn(
    [0, 2.5, 0],
    [
      [0.109, 0],
      [0.172, 0.371],
      [0.11, 0.407],
    ],
    M.glow,
    0xff9951,
    6,
  );
  m.turn(
    [0, 2.5, 0],
    [
      [0.18, 0.365],
      [0.189, 0.405],
      [0.079, 0.491],
      [0.043, 0.583],
      [0, 0.676],
    ],
    M.iron,
    wrought,
    6,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6,
      x = Math.sin(a),
      z = Math.cos(a);
    m.tube(
      [
        [0.124 * x, 2.479, 0.124 * z],
        [0.182 * x, 2.903, 0.182 * z],
      ],
      0.014,
      M.iron,
      wrought,
      4,
    );
  }
  m.space(frame([0, 0, 0], side < 0 ? Math.PI : 0), () => {
    for (const h of [0.293, 1.935]) {
      m.box([0, h, 0.245], [0.427, 0.048, 0.029], M.iron, 0x503d35);
    }
    m.box([0, 1.114, 0.244], [0.405, 1.52, 0.02], M.stone, 0x333442);
    m.box([0, 1.114, 0.257], [0.371, 1.49, 0.012], M.stone, 0x565064);
    m.space(frame([0, 1.564, 0.276], 0, 0, Math.PI * 0.25), () =>
      m.box([0, 0, 0], [0.224, 0.224, 0.043], M.brass, 0xb8894b),
    );
    m.space(frame([0, 1.564, 0.309], 0, 0, Math.PI * 0.25), () =>
      m.box([0, 0, 0], [0.164, 0.164, 0.031], M.iron, wrought),
    );
    for (let s of [-1, 1]) {
      m.tube(
        [
          [0, 1.54, 0.339],
          [s * 0.128, 1.341, 0.319],
          [s * 0.039, 1.261, 0.319],
          [0, 0.581, 0.315],
        ],
        0.012,
        M.brass,
        0xba9858,
        5,
      );
    }
  });
  for (let y of [0.189, 0.398, 1.54, 1.73]) m.box([4.35, y, 0], [8.35, 0.05, 0.052], M.iron, wrought);
  for (let i = 0; i < 41; i++) {
    const x = 0.35 + 0.199 * i;
    m.turn(
      [x, 0, 0],
      [
        [0.019, 0],
        [0.019, 1.77],
        [0.056, 1.856],
        [0.01, 2.023],
      ],
      M.iron,
      wrought,
      4,
    );
  }
}
function path(m, random) {
  m.box([0, -0.175, -17.26], [66, 0.237, 31], M.foliage, 0x253633);
  m.box([0, -0.042, -11.7], [2.93, 0.056, 19.956], M.stone, 0x1b1a28);
  for (let j = 0; j < 51; j++) {
    const d = -1.722 - j * 0.54,
      sx = -4 * smooth((j - 28) / 24),
      c = (j % 2) * 0.23;
    for (let i = -2; i <= 2; i++) {
      let a = (i - 0.5) * 0.547 + c,
        b = a + 0.547;
      if (i === -2) a = -1.31;
      if (i === 2) b = 1.31;
      m.box(
        [sx + (a + b) * 0.5, -0.029 - random() * 0.006, d - 0.27],
        [b - a - 0.011, 0.053, 0.529],
        M.slate,
        blend(0x364253, 0x767883, random()),
      );
    }
    for (const side of [-1, 1])
      m.box([sx + side * 1.359, 0.011, d - 0.27], [0.091, 0.095, 0.537], M.stone, 0x565360);
  }
}
export function drive() {
  const random = rng(4798),
    groups = [],
    lamps = [];
  const stones = new Forms();
  path(stones, random);
  groups.push(chunk(stones));
  for (let side of [-1, 1]) {
    const m = new Forms();
    m.space(frame([side * 1.79, 0, -9.06], side < 0 ? Math.PI : 0), () => gate(m, side));
    lamps.push([side * 1.79, 2.68, -9.06]);
    hedge(m, random, side);
    briars(m, side, rng(9801 + side));
    for (const [x, z, l, n] of [
      [2.71, -5.6, 2.6, 4],
      [2.81, -11.54, 2.16, 5],
      [3.7, -15.11, 2.68, 4],
      [6.6, -13, 3.36, 4],
      [7.8, -22, 3.02, 4],
      [3.26, -22, 2.38, 3],
      [12, -18, 3.49, 3],
    ]) {
      branch(m, random, [x * side, -0.081, z], (random() - 0.46) * 0.38, l, 0.126 + l * 0.051, n);
    }
    groups.push(chunk(m));
  }
  groups.push(heavens(random));
  return { lamps, groups };
}
