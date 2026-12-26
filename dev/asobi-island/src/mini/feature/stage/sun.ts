import { Batch, Skin, tau, type V, axisZ } from './mesh';
import { at } from './island';
import type { Spray } from './common';

// Hammered gold solar relief. Each ray has a lit ridge, a recessed bronze
// bevel, and a separate foot where it disappears under the annular mask.
export function solar(b: Batch, origin: V, r: number, detailed = true) {
  const p = (x: number, y: number, z: number) => at(origin, x * r, y * r, z * r);
  const ring = (angle: number, radius: number, height: number) =>
    p(Math.sin(angle) * radius, Math.cos(angle) * radius, height);
  const n = detailed ? 12 : 8;
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n;
    const top = ring(a, i % 2 ? 0.86 : 1, 0.059);
    const left = ring(a - 0.198, 0.466, 0.05),
      right = ring(a + 0.198, 0.466, 0.05);
    const ridge = ring(a, 0.49, 0.148);
    const foot = ring(a, i % 2 ? 0.84 : 0.98, 0.005);
    b.tri(top, left, ridge, 0xffdd64, Skin.Steel, 1.36, 1.91);
    b.tri(top, right, ridge, 0xe88c20, Skin.Steel, 1.15, 0.66);
    b.tri(foot, right, top, 0x983614, Skin.Steel);
    b.tri(top, left, foot, 0xb24e14, Skin.Steel);
    if (detailed)
      b.rod(ring(a + 0.26, 0.627, 0.037), ring(a + 0.26, 0.627, 0.078), r * 0.042, 0xffcd49, Skin.Steel, 7);
  }
  b.rod(p(0, 0, 0), p(0, 0, 0.113), r * 0.526, 0xae5718, Skin.Steel, 36);
  b.rod(p(0, 0, 0.108), p(0, 0, 0.128), r * 0.455, 0xffb630, Skin.Steel, 36);
  b.ring(p(0, 0, 0.14), r * 0.501, r * 0.033, 0xffe075, Skin.Steel, 32, axisZ);
  b.ring(p(0, 0, 0.145), r * 0.42, r * 0.017, 0xfcde5f, Skin.Steel, 29, axisZ);
  for (const d of [-1, 1]) {
    b.ball(p(d * 0.193, 0.051, 0.136), r * 0.145, r * 0.086, r * 0.034, 0x6f2c0c, Skin.Grit, 10, 6);
    b.ball(p(d * 0.185, 0.077, 0.159), r * 0.098, r * 0.051, r * 0.025, 0xffcc39, Skin.Steel, 10, 5);
    const brow = [
      p(0.045 * d, 0.085, 0.163),
      p(0.105 * d, 0.165, 0.189),
      p(0.239 * d, 0.186, 0.183),
      p(0.326 * d, 0.133, 0.169),
    ];
    b.sweep(brow, r * 0.039, 0xffdb56, Skin.Steel, 6);
    b.rod(p(0.08 * d, -0.185, 0.175), p(0.236 * d, -0.209, 0.171), r * 0.024, 0x733510, Skin.Grit, 6);
  }
  b.beam(p(0, 0.12, 0.16), p(0, -0.103, 0.213), r * 0.112, r * 0.079, 0xffcc38, Skin.Steel, 0.021 * r, axisZ);
  b.rod(p(-0.103, -0.186, 0.171), p(0.103, -0.186, 0.171), r * 0.024, 0x71310b, Skin.Grit, 6);
  b.rod(p(-0.137, -0.263, 0.142), p(0.137, -0.263, 0.142), r * 0.035, 0xffd455, Skin.Steel, 6);
}

export function torch(b: Batch, o: V, r: number) {
  b.rod(at(o, 0, -0.34 * r, 0), o, r * 0.19, 0x64424b, Skin.Steel, 8, r * 0.41);
  b.rod(at(o, 0, -0.084 * r, 0), o, r * 0.43, 0xffc347, Skin.Steel, 12);
  b.rod(o, at(o, 0, r * 0.094, 0), r * 0.37, 0xff7615, Skin.Melt, 11, r * 0.34);
  for (let i = 0; i < 5; i++) {
    const theta = (tau * i) / 5;
    const point = (radius: number, h: number) =>
      at(o, r * Math.sin(theta) * radius, h * r, r * Math.cos(theta) * radius);
    b.sweep(
      [point(0.24, 0.08), point(0.207, 0.28), point(0.27, 0.54), point(0.16, 0.68 + i * 0.043)],
      [0.115 * r, 0.11 * r, 0.055 * r, 0.002],
      i % 2 ? 0xff9404 : 0xff5710,
      Skin.Melt,
      5,
      false,
    );
  }
  b.rod(o, at(o, 0, 0.76 * r, 0), r * 0.25, 0xffce27, Skin.Melt, 10, 0.034 * r, false);
}
export function fire(spray: Spray, x: number, y: number, z: number, r: number, t: number) {
  const d = t + x * 0.117 + z * 0.193;
  const life = 1 + 0.114 * Math.sin(13.4 * d) + 0.075 * Math.sin(26.1 * d);
  spray.add(x, y + r * 0.42, z, r * 2.83, r * 2.75 * life, 0xff9a07, 0.37);
  spray.add(x, y + r * 0.38, z + r * 0.2, 1.14 * r, r * 1.88 * life, 0xffad08, 0.77);
  spray.add(x, y + r * 0.41, z + r * 0.31, 0.56 * r, 1.12 * r * life, 0xffef54, 0.97);
  spray.add(x, y + r * 0.24, z + r * 0.34, 0.29 * r, 0.51 * r * life, 0xfffed7, 0.95, 1);
  for (let i = 0; i < 8; i++) {
    const age = (100 + d * 0.88 + i * 0.618) % 1;
    spray.add(
      x + r * (0.28 + age * 0.29) * Math.sin(d * 4 + i * 3),
      y + r * (0.51 + age * 1.41),
      z + 0.16 * r,
      0.058 * r,
      0.139 * r,
      0xffdc2e,
      1 - age,
      4,
      0.55 * Math.sin(d + i),
    );
  }
}

export function banner(b: Batch, center: V, w: number, h: number, crimson = true) {
  const red = crimson ? 0xdc1616 : 0x095496;
  const p = (x: number, y: number) =>
    at(
      center,
      x * w,
      y * h + 0.18 * h * Math.abs(x * 2),
      w * (0.12 * Math.sin(x * 6) + 0.17 * Math.cos(y * 7)),
    );
  b.grid(
    10,
    10,
    red,
    Skin.Cloth,
    (u, q) => p(u - 0.5, q * 0.87),
    (u, q) => 0.95 + 0.42 * Math.cos(u * 6) + q * 0.18,
  );
  for (const side of [-1, 1])
    b.grid(1, 10, 0xffc13b, Skin.Steel, (u, q) => p(side * (0.51 + u * 0.037), q * 0.87));
  for (const side of [-1, 1])
    b.grid(5, 1, 0xffd139, Skin.Steel, (u, q) => p(side * u * 0.5, -0.018 + q * 0.022));
  b.beam(
    at(center, -0.65 * w, 1.015 * h, 0),
    at(center, 0.65 * w, 1.015 * h, 0),
    w * 0.19,
    h * 0.045,
    0xffb73f,
    Skin.Steel,
    0.022 * w,
  );
  b.seal(at(center, 0, 0.54 * h, w * 0.13), w * 0.47, 8);
}
