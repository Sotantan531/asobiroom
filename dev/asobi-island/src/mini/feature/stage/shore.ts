import { Batch, Skin, tau, v, type V } from './mesh';
import {
  at,
  barrel,
  bush,
  crab,
  crown,
  hibiscus,
  hut,
  palm,
  parasol,
  pennants,
  pick,
  post,
  sag,
  stone,
  woods,
} from './island';
import { waterfall } from './weather';
import type { Stage } from './common';
import { applyLight } from './light';

export function cone(b: Batch, o: V, r: number, h: number, tint = 0x554342) {
  const seg = 53,
    rings = 11;
  const p = (u: number, w: number, lift = 0) => {
    const a = u * tau;
    const spurs =
      1 + 0.093 * Math.sin(a * 8 + w * 1.7) + 0.065 * Math.sin(a * 21 - w * 6) - 0.04 * Math.sin(a * 3 + w * 4);
    const jag = Math.sin(a * 13 + 2) * 0.034 + Math.cos(a * 21 + w * 9) * 0.018;
    const d = (0.174 + 0.82 * (1 - w) ** 1.42) * r * spurs + lift;
    return at(o, d * Math.sin(a) + r * w * 0.056, h * (w + jag), d * Math.cos(a));
  };
  const face = (u: number, i: number) => p((u % seg) / seg, i / rings);
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < rings; j++) {
      const shade = 0.5 + (j / rings) * 0.55 + b.random() * 0.32;
      b.quad(
        face(i, j),
        face(i + 1, j),
        face(i + 1, j + 1),
        face(i, j + 1),
        tint,
        Skin.Crags,
        shade,
        shade * 1.23,
      );
    }
  for (let i = 0; i < seg; i++) {
    const a = face(i, rings),
      c = face(i + 1, rings);
    b.tri(a, c, at(o, r * 0.056, h, 0), 0xff6d08, Skin.Melt, 1.95);
  }
  for (const start of [-0.15, -0.035, 0.062, 0.22]) {
    for (let j = 4; j < rings; j++) {
      const t = j / rings,
        t2 = (j + 1) / rings;
      const k = (w: number) => start + Math.sin(w * 12 + start * 76) * 0.012;
      b.quad(
        p(k(t) - 0.006, t, 0.09),
        p(k(t) + 0.006, t, 0.09),
        p(k(t2) + 0.006, t2, 0.09),
        p(k(t2) - 0.006, t2, 0.09),
        0xff5711,
        Skin.Melt,
      );
    }
  }
}
export function shoreline() {
  const b = new Batch(541485);
  // The shoal tapers underwater at both ends, including behind the palms.
  const land = (x: number, z: number) => {
    const edge = -(z + 10.3 - x * 0.112 + 0.59 * Math.cos(x * 0.641) + 0.47 * Math.sin(x * 0.37));
    const thickness = Math.min((edge - 1.6) * 0.43, 1.17 + 0.065 * Math.cos(x * 0.73) * Math.sin(z * 0.49));
    return thickness - Math.max(0, x + 2.8) * 0.46;
  };
  b.grid(
    143,
    107,
    0xffd48a,
    Skin.Sand,
    (u, w) => {
      const x = -30 + 36 * u,
        z = -9 - w * 29;
      return v(x, land(x, z), z);
    },
    (u, w) => 1.15 + Math.sin(59 * u + w * 28) * 0.15,
  );
  // Dense ridges and multiple stratified crowns avoid a flat jungle silhouette.
  for (let j = 0; j < 28; j++) {
    const x = b.random() * 25 - 26,
      z = -23 - b.random() * 11;
    const h = 1.4 + b.random() * 2.73;
    b.rock(v(x, -0.43, z), 3.6, h, 3.62, pick(b, stone), Skin.Crags, 8, 0x509a18);
    crown(b, v(x, h - 0.5, z), 2.3 + b.random() * 0.93, 6, j % 4 === 0);
  }
  for (const [x, z, h, lean] of [
    [-19, -12, 6.78, 0.31],
    [-14.64, -19, 7.66, -0.14],
    [-10, -20, 6.31, 0.24],
    [-6, -21, 6.82, -0.11],
    [-2.6, -22, 6.05, 0.24],
    [-2, -24, 6.6, -0.29],
  ]) {
    const y = land(x, z);
    palm(b, v(x, y - 0.31, z), h, lean, 1.26);
    bush(b, v(x, y - 0.12, z + 0.24), 1.32);
  }
  for (let i = 0; i < 18; i++) {
    const x = -18 + b.random() * 16.7,
      z = -20 - b.random() * 5;
    const point = v(x, land(x, z), z);
    crown(b, point, 1.3 + b.random() * 0.75, 6, i % 2 === 0);
    bush(b, at(point, 0, 0, 1.6), 1.46);
  }
  const lodge = (x: number, z: number, size: number) => hut(b, v(x, land(x, z) - 0.11, z), size);
  lodge(-14.1, -18.8, 1.21);
  lodge(-6.23, -19.2, 1.04);
  parasol(b, v(-3.4, land(-3.4, -18.5), -18.5), 1.53);
  for (const x of [-3.96, -2.93]) {
    const o = v(x, land(x, -17.7), -17.7);
    for (const k of [-1, 1]) {
      b.beam(at(o, k * 0.4, 0, 0.63), at(o, k * 0.4, 0.67, -0.79), 0.075, 0.065, 0xe39538);
      b.beam(at(o, k * 0.4, 0, -0.5), at(o, k * 0.4, 0.94, -0.33), 0.075, 0.065, 0xffbe54);
    }
    b.box(at(o, 0, 0.35, 0), 0.8, 0.09, 1.31, 0xffeed8, Skin.Cloth);
    b.beam(at(o, 0, 0.35, -0.26), at(o, 0, 1.03, -0.74), 0.78, 0.07, 0xf13225, Skin.Cloth);
  }
  const where = (x: number, z: number) => v(x, land(x, z) - 0.05, z);
  crab(b, where(-5.68, -14.98), 0.82);
  for (let i = 0; i < 3; i++) {
    const o = at(where(-10.72 + i * 0.69, -16.95), 0, 1.19, 0),
      c = [0x0085fa, 0xffd816, 0xf81d19][i];
    b.ball(o, 0.339, 1.34, 0.167, c, Skin.Cloth, 14, 14);
    b.beam(at(o, 0, -1.17, 0.16), at(o, 0, 1.16, 0.16), 0.14, 0.048, 0xffffff, Skin.Plain);
    b.beam(at(o, -0.27, 0.2, 0.17), at(o, 0.27, 0.45, 0.17), 0.16, 0.039, 0xffe89e, Skin.Cloth);
  }
  for (let i = 0; i < 14; i++) {
    const p = where(-13 + b.random() * 5, -14.7 - b.random() * 1.39);
    bush(b, p, 0.67 + b.random() * 0.64);
    if (i % 3) hibiscus(b, at(p, 0, 0.43, 0.36), 0.31);
  }
  // Pier leading in from the left. Its posts extend below the troughs.
  const pier = (u: number, side: number, y: number) =>
    v(-7.63 - u * 5.04 + side * 1.24, y, -6.54 - u * 11.02 - side * 0.55);
  for (let i = 0; i < 24; i++) {
    const point = pier(i / 24, 0, 1.06);
    b.box(point, 2.74, 0.22, 0.49, pick(b, woods), Skin.Wood, 0.036, 0.427);
  }
  for (const sign of [-1, 1]) {
    let prev: V | undefined;
    b.beam(pier(0, sign, 0.77), pier(1, sign, 0.77), 0.25, 0.35, 0x713525, Skin.Bark, 0.028);
    for (let i = 0; i <= 5; i++) {
      const p = pier(i / 5, sign, -1.7);
      post(b, p, 3.44, 0.17);
      const point = at(p, 0, 3.31, 0);
      if (prev) sag(b, prev, point, 0.29, 0.042);
      prev = point;
    }
  }
  barrel(b, pier(0.17, -0.39, 1.14));
  barrel(b, pier(0.42, 0.44, 1.14), 1.25);
  for (const dir of [-1, 1]) post(b, pier(0.67, dir, 1.1), 2.51, 0.105);
  pennants(b, pier(0.67, -1, 3.51), pier(0.67, 1, 3.51), 0.27, 8, [0xff3825, 0xfffbda, 0xfbba24], 0.44);
  for (let i = 0; i < 34; i++) {
    const x = -11.3 - b.random() * 7,
      z = -5.02 - b.random() * 7;
    const point = v(x, -1.05, z);
    const h = b.random() * 1.82 + 1.28;
    b.rock(point, 1.24, h, 1.21, pick(b, stone), Skin.Crags);
    if (i % 4 === 0) bush(b, at(point, 0, h * 0.86, 0), 1.52);
  }
  return b;
}

function distant() {
  const b = new Batch(3797);
  const core = v(31, -2.3, -73.5);
  cone(b, at(core, 0, 4.0, 0), 22, 11.69, 0x6f4751);
  b.rock(core, 19.6, 7.2, 16, 0x594350, Skin.Crags, 23, 0x336a16);
  for (let j = 0; j < 46; j++) {
    const theta = (j * tau) / 46;
    const x = Math.sin(theta),
      z = Math.cos(theta);
    const radius = 14 + b.random() * 4.73;
    const h = 3.85 + b.random() * 5.17;
    const p = at(core, radius * x, 0, radius * 0.86 * z);
    b.rock(p, 3.9, h, 3.45, pick(b, stone), Skin.Crags, 8, 0x5cb02a);
    if (z < -0.33) continue;
    crown(b, at(p, 0, h - 0.52, 0), 2.52 + b.random() * 1.06, 6, j % 3 !== 1);
    const q = at(p, x * 3.34, 0, z * 3.34);
    b.rock(q, 3.75, h * 0.68, 3.41, pick(b, stone), Skin.Crags);
    if (j % 4 === 0) palm(b, at(p, 0, h - 0.9, 0), 4.6, x * 0.42, 1.16, 0);
  }
  const lip = v(26, -1.67, -53);
  b.rock(lip, 6.69, 8.71, 2.16, 0x5d5055, Skin.Crags, 14, 0x469523);
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const q = at(lip, dir * (3.5 + b.random() * 3.1), 0, b.random() * 3.1);
      const h = 3.4 + b.random() * 5.13;
      b.rock(q, 1.68, h, 1.7, pick(b, stone), Skin.Crags);
      if (i % 2) crown(b, at(q, 0, h - 0.5, 0), 1.42 + b.random(), 5, i % 3 === 1);
    }
  }
  for (let j = 0; j < 37; j++) {
    const x = 10 + b.random() * 33,
      z = -47 - b.random() * 28;
    if (x >= 14 && x < 34) continue;
    b.rock(v(x, -1.61, z), 2.02, 2.9 + b.random() * 2.96, 2.3, 0x725a52, Skin.Crags, 7, 0x3d8623);
  }
  return b;
}

export class Shore {
  private fall;
  constructor(private readonly stage: Stage) {
    const beach = shoreline().mesh(stage.root, stage.material, false, false);
    applyLight(beach.geometry, new URL('./shore.bin', import.meta.url).href);
    distant().mesh(stage.root, stage.material, false, false);
    this.fall = waterfall(stage.root, v(26, -0.65, -49.35), 7.68, 4.24, -0.12);
  }
  update(t: number) {
    this.fall.value = t;
    for (let i = 0; i < 28; i++) {
      const age = (i * 0.618033 + t * 0.23) % 1;
      const size = 2.83 + age * 4.2;
      this.stage.spray.add(
        33 + age * 7.13 + Math.sin(i * 4.8),
        13 + age * 9.4,
        -73 + Math.sin(i) * 2.3,
        size,
        size * 1.3,
        i % 2 ? 0xffeddc : 0xe6f6ff,
        0.37 * (1 - age) ** 2,
        0,
      );
    }
    for (let i = 0; i < 26; i++) {
      const d = (t * 0.89 + i * 0.713) % 1;
      this.stage.spray.add(
        26 + Math.sin(i * 4.72) * 3.59,
        d * 2.47,
        -48 - d * 2.1,
        2.4 + d,
        1.47 + d,
        0xf9fbff,
        0.62 * (1 - d),
        0,
      );
    }
  }
}
