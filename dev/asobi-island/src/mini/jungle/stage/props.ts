import * as T from 'three';
import {
  Clay,
  Finish as F,
  PI,
  TAU,
  v,
  offset,
  polar,
  radial,
  type Point,
  type Tint,
} from '../../../world/mesh';
import { brass, gem, gilt, sunMask } from '../../../world/relics';
import { lash } from '../../../world/bridge';
import { slots } from '../rules/base';
import { hibiscus } from './grove';

export const wood = 0x914621,
  hemp = 0xedb962;
export function hoop(d: Clay, p: Point, r: number, girth: number, c: Tint, detail = 24) {
  d.pipe(
    slots(detail + 1, (k) => radial(p, (k * TAU) / detail, r)),
    girth,
    c,
    F.Gilt,
    5,
    false,
  );
}
export function plinthDisc(d: Clay, p: Point, r: number, c: Tint) {
  d.place(p, 0, r, () => {
    d.body(
      v(),
      [
        [-0.34, 0.82, 0.82, 0.4],
        [-0.21, 1],
        [-0.09, 1],
        [-0.02, 0.94],
      ],
      0xffdcaf,
      F.Granite,
      24,
    );
    d.body(
      v(),
      [
        [-0.061, 0.89],
        [0, 0.82],
      ],
      c,
      F.Marble,
      24,
    );
    hoop(d, v(0, -0.02), 0.89, 0.044, gilt);
  });
}
export function idol(d: Clay, p: Point, r: number, watch = false) {
  d.place(p, 0, r, () => {
    const dark = 0x5d361e,
      cream = 0xffe0af;
    d.block(v(0, 0.22), 1.15, 0.45, 1.02, 0xa87244, F.Granite, 0.07);
    d.block(v(0, 0.98), 1.08, 1.38, 0.98, 0xc58f59, F.Granite, 0.12);
    d.block(v(0, 1.64), 1.21, 0.24, 1.08, 0xe0b374, F.Granite, 0.052);
    d.block(v(0, 1.82), 1.03, 0.21, 0.91, 0xbd864f, F.Granite, 0.046);
    d.badge(v(0, 1.65, 0.59), 0.23, 0.066, gilt, 5);
    d.block(v(0, 0.52, 0.481), 0.85, 0.34, 0.12, dark, F.Plain, 0.035);
    for (let i = -2; i <= 2; i++) {
      d.block(v(i * 0.144, 0.58, 0.562), 0.129, 0.113, 0.068, cream, F.Plain, 0.022);
      d.block(v(i * 0.144, 0.43, 0.562), 0.129, 0.087, 0.068, cream, F.Plain, 0.017);
    }
    for (const k of [-1, 1]) {
      d.oval(v(0.285 * k, 1.075, 0.472), 0.214, 0.221, 0.091, dark);
      d.oval(v(0.285 * k, 1.081, 0.509), 0.152, 0.165, 0.115, watch ? 0xff3826 : cream);
      d.oval(v(0.285 * k, 1.09, 0.617), 0.069, 0.084, 0.047, 0x261c19);
      d.beam(v(0.089 * k, 1.245, 0.623), v(0.479 * k, 1.41, 0.512), 0.136, 0.13, dark, F.Timber, 0.036);
      d.oval(v(0.589 * k, 0.92), 0.117, 0.308, 0.132, gilt, F.Gilt);
    }
    d.body(
      v(0, 0.73, 0.507),
      [
        [0, 0.154],
        [0.102, 0.205],
        [0.41, 0.095],
      ],
      0xddaa72,
      F.Granite,
      5,
    );
  });
}
export function bananas(d: Clay, p: Point, r: number, gold = false) {
  d.place(p, 0, r, () => {
    for (const k of [-1, 0, 1]) {
      const path = slots(8, (j) => {
        const t = j / 7,
          s = Math.sin(t * PI);
        return v((t - 0.46) * 1.16, 0.55 - 0.426 * s + k * 0.076, (0.15 * k + 0.106) * s + k * 0.081);
      });
      d.pipe(
        path,
        [0.036, 0.116, 0.156, 0.165, 0.17, 0.152, 0.13, 0.09],
        gold ? 0xffa300 : 0xffd719,
        F.Gilt,
        8,
      );
      const end = path[0];
      d.post(end, offset(end, -0.054, 0.06), 0.038, 0x603210, F.Bark, 5);
    }
    d.post(v(0.626, 0.541), v(0.693, 0.83, 0.018), 0.128, 0xb69e22, F.Bark, 7, 0.085);
    d.post(v(0.693, 0.822, 0.018), v(0.708, 0.884, 0.018), 0.085, 0x53320e, F.Bark, 7);
    if (gold) d.badge(v(0.08, 0.45, 0.54), 0.242, 0.072, 0xfff5a4);
  });
}
export function hive(d: Clay, p: Point, s: number) {
  d.place(p, 0, s, () => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * PI;
      const r = 0.328 + 0.342 * Math.sin(a);
      d.body(
        v(0, 0.186 * i + 0.116),
        [
          [-0.133, 0.83 * r],
          [-0.071, r],
          [0.065, r],
          [0.122, 0.86 * r],
        ],
        i % 2 === 0 ? 0xeb8613 : 0xffb114,
        F.Thatch,
        14,
      );
    }
    d.oval(v(0, 0.537, 0.61), 0.257, 0.27, 0.112, 0xffd648);
    d.oval(v(0, 0.524, 0.68), 0.178, 0.208, 0.09, 0x44210a);
    d.post(v(0, 1.16), v(0, 1.49), 0.093, 0x966532, F.Bark, 6);
  });
}
export function bee(d: Clay) {
  d.oval(v(0, 0, -0.19), 0.46, 0.476, 0.664, 0xffcc1b);
  for (const z of [-0.6, -0.19, 0.18]) {
    const r = 0.49 * (Math.abs(z + 0.2) < 0.21 ? 1 : 0.85);
    d.oval(v(0, 0, z), r, r, 0.19, 0x282137);
  }
  d.oval(v(0, 0.12, 0.42), 0.482, 0.45, 0.49, 0xffc71d);
  for (const k of [-1, 1]) {
    d.oval(v(0.16 * k, 0.11, 0.833), 0.091, 0.139, 0.093, 0x302319);
    d.oval(v(0.172 * k, 0.151, 0.905), 0.035, 0.032, 0.035, 0xfffee1);
    d.pipe([v(0.127 * k, 0.52, 0.45), v(0.183 * k, 0.739, 0.38), v(0.314 * k, 0.815, 0.35)], 0.031, 0x342428);
    d.oval(v(0.325 * k, 0.812, 0.353), 0.072, 0.072, 0.072, 0x4b312b);
    d.beam(v(0.088 * k, 0.25, 0.883), v(0.324 * k, 0.385, 0.759), 0.079, 0.086, 0x342018, F.Plain, 0.017);
    d.oval(v(0.42 * k, 0.475, -0.223), 0.384, 0.196, 0.418, 0xb7fdff, F.Plain, 8, 4);
  }
}
export function urn(d: Clay, p: Point, s: number, c = 0x0a87ab) {
  d.place(p, 0, s, () => {
    d.body(
      v(),
      [
        [0, 0.343],
        [0.128, 0.403],
        [0.53, 0.566],
        [0.924, 0.532],
        [1.141, 0.285],
        [1.302, 0.334],
      ],
      c,
      F.Marble,
      18,
    );
    hoop(d, v(0, 1.31), 0.329, 0.069, 0xffda61);
    d.body(
      v(),
      [
        [1.302, 0.279],
        [1.324, 0.281],
      ],
      0x4f2a18,
      F.Plain,
      12,
    );
    for (const y of [0.55, 0.87]) hoop(d, v(0, y), 0.553, 0.045, gilt);
    for (const k of [-1, 1])
      d.pipe(
        [v(0.47 * k, 0.645), v(0.71 * k, 0.776), v(0.73 * k, 1.068), v(0.57 * k, 1.144), v(0.3 * k, 1.105)],
        0.083,
        brass,
        F.Gilt,
        7,
      );
  });
}
export function chest(d: Clay, p: Point, s: number) {
  d.place(p, 0, s, () => {
    d.block(v(0, 0.39), 1.38, 0.79, 1.06, 0xb41a14, F.Timber, 0.087);
    d.oval(v(0, 0.797), 0.72, 0.375, 0.542, 0xd6290b, F.Marble);
    for (const y of [0.104, 0.735]) d.block(v(0, y), 1.435, 0.128, 1.134, gilt, F.Gilt, 0.037);
    for (const k of [-1, 1]) {
      d.block(v(k * 0.472, 0.412), 0.126, 0.697, 1.153, gilt, F.Gilt, 0.026);
      d.pipe(
        slots(12, (j) => v(k * 0.472, 0.78 + 0.37 * Math.sin((PI * j) / 11), 0.548 * Math.cos((PI * j) / 11))),
        0.079,
        gilt,
        F.Gilt,
        7,
      );
    }
    d.badge(v(0, 0.68, 0.62), 0.312, 0.133, 0xffd929);
  });
}
export function trophy(d: Clay, p: Point, s: number, type: number) {
  d.place(p, 0, s, () => {
    if (type === 0) {
      d.body(
        v(),
        [
          [0, 0.332],
          [0.077, 0.314],
          [0.181, 0.142],
          [0.315, 0.098],
          [0.537, 0.115],
          [0.62, 0.31],
          [0.941, 0.437],
          [1, 0.427],
        ],
        0xd4f2ff,
        F.Marble,
        16,
      );
      hoop(d, v(0, 0.972), 0.42, 0.043, gilt);
      for (const k of [-1, 1])
        d.pipe(
          [v(0.341 * k, 0.66), v(0.571 * k, 0.733), v(0.586 * k, 0.931), v(0.412 * k, 0.93)],
          0.054,
          gilt,
          F.Gilt,
          7,
        );
    } else if (type === 1) {
      for (const k of [-1, 1]) {
        d.block(v(k * 0.282, 0.17), 0.54, 0.335, 0.934, 0xffab04, F.Gilt, 0.06);
      }
      d.block(v(0, 0.486), 0.52, 0.339, 0.932, 0xffcf16, F.Gilt, 0.053);
      d.badge(v(0, 0.504, 0.477), 0.143, 0.06, 0xffeb70);
    } else {
      d.body(
        v(),
        [
          [0, 0.22],
          [0.719, 0.665],
          [0.981, 0.381],
        ],
        0xff163d,
        F.Gilt,
        7,
        0.13,
      );
      d.oval(v(0.27, 0.883, 0.403), 0.125, 0.086, 0.05, 0xffdcd9, F.Plain, 6, 3);
    }
  });
}
export function offering(d: Clay, p: Point, id: number) {
  switch (id) {
    case 0:
      idol(d, p, 0.83);
      break;
    case 1:
      hive(d, p, 1.1);
      break;
    case 2:
      urn(d, p, 1.17);
      break;
    case 3:
      sunMask(d, offset(p, 0, 0.792), 0.702);
      break;
    case 4:
      bananas(d, offset(p, 0, 0.32), 1.27);
      break;
    case 5:
      for (const k of [-1, 0, 1])
        gem(d, offset(p, 0.278 * k), k === 0 ? 1.68 : 1.11, 0x0eaaff, 0.08, -0.32 * k);
      break;
    case 6: {
      urn(d, p, 0.65, 0xff9b2b);
      for (const k of [-1, 0, 1])
        hibiscus(
          d,
          offset(p, k * 0.331, k === 0 ? 1.32 : 1.107, 0.12 * k),
          1.04,
          k === 0 ? 0xff102a : 0xff708f,
          0.43 * k,
        );
      break;
    }
    default:
      chest(d, p, 1.1);
      break;
  }
}
export function log(d: Clay, radius: number, length: number, rings = true) {
  d.at(new T.Matrix4().makeRotationZ(-PI / 2), () => {
    const h = length * 0.5,
      r = radius;
    d.body(
      v(),
      [
        [-h, r * 0.94],
        [-h + 0.07, r],
        [-h * 0.27, r * 1.017],
        [h - 0.055, r],
        [h, r * 0.92],
      ],
      0x974b21,
      F.Bark,
      14,
    );
    for (const k of [-1, 1]) {
      if (rings) lash(d, v(0, k * (h - r * 0.79)), r * 1.027, 3, 0.042, hemp);
      for (let i = 0; i < 5; i++) {
        const a = k * (h + 0.009 * i);
        d.body(
          v(0, a),
          [
            [-0.011, r * (0.87 - i * 0.16)],
            [0.011, r * (0.87 - i * 0.16)],
          ],
          i % 2 === 0 ? 0xe4ac64 : 0xc37732,
          F.Plank,
          14,
        );
      }
    }
    for (let i = 0; i < 11; i++) {
      const a = (i * TAU) / 11;
      const path = slots(6, (j) =>
        polar(a + 0.022 * Math.sin(j * 1.53 + i), r * 1.012, (j / 5 - 0.5) * length * 0.93),
      );
      d.pipe(path, 0.013 * r, i % 2 === 0 ? 0x5f310f : 0xc06726, F.Bark, 4);
    }
  });
}
