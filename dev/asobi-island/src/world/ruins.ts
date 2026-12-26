import * as T from 'three';
import {
  Clay,
  Finish as F,
  TAU,
  PI,
  Sequence,
  v,
  polar,
  radial,
  offset,
  lerp,
  tone,
  mix,
  frame,
  type Point,
} from './mesh';
import { blade, vine } from './forest';
import { banner, brazier, flames, gem, plinth, stone, sunStone, shade, sunMask, gilt } from './relics';
import type { Workshop } from './workshop';

function growth(d: Clay, p: Point, r: Sequence, s = 1) {
  for (let j = 0; j < 8; j++) {
    const c = r.pick([0x28871c, 0x7dba19, 0x8cc226, 0x2eab38]);
    blade(
      d,
      p,
      2.39 * j,
      r.between(0.45, 1.32) * s,
      r.between(0.16, 0.31) * s,
      r.between(0.273, 0.88) * s,
      r.between(0.39, 0.746) * s,
      c,
      5,
      r.next() * 0.34,
    );
  }
  for (let k = 0; k < 2; k++) {
    const line = [];
    const count = r.between(6, 13);
    for (let i = 0; i < count; i++) {
      line.push(
        offset(
          p,
          s * (0.136 * Math.cos(i * 0.692 + k) - k * 0.311),
          -i * 0.193 * s,
          0.191 + 0.149 * Math.sin(i * 0.573),
        ),
      );
    }
    vine(d, line, 0.056 * s, r.pick([0x66bc14, 0x328822]));
  }
}
/**
 * The two temples share stepped jambs and a relief sun. One is tucked into
 * an earthen shelf, the other has a free-standing lintel and a broken court.
 */
function shrine(ws: Workshop, x: number, y: number, z: number, yaw: number, s: number, open: boolean) {
  const root = ws.add(open ? 'Eastern gate • Three Doors' : 'Sanctuary of the falls', v(x, y, z));
  root.rotation.y = yaw;
  root.scale.setScalar(s);
  const sand = new Clay(),
    cloth = new Clay(),
    metal = new Clay(),
    fire = new Clay(),
    r = new Sequence(338 + s * 426);
  const wall = [0xb4996b, 0xcfb47d, 0xaa956d, 0xc4b08e];
  for (let j = 0; j < 5; j++) {
    const w = 6.11 - 0.321 * j;
    sand.block(v(0, j * 0.19 - 0.139, 1.716 - j * 0.448), w, 0.346, 1.131, r.pick(wall), F.Granite, 0.091);
  }
  sand.block(v(0, -0.573, -0.411), 8.316, 2.329, 2.836, 0x8a734c, F.Granite, 0.203);
  sand.block(v(0, -2.89, 0.29), 7.491, 5.34, 3.972, 0x78664f, F.Basalt, 0.251);
  sand.block(v(0, -0.558, 1.282), 7.427, 0.469, 2.487, stone, F.Limestone, 0.11);
  for (let i = -3; i <= 3; i++)
    sand.block(v(1.043 * i, -1.219, 2.469), 1.071, 0.934, 0.37, r.pick(wall), F.Granite, 0.096);
  if (open)
    for (let j = 0; j < 3; j++)
      sand.block(
        v(0, -0.409 - 0.24 * j, 2.672 + 0.446 * j),
        5.99,
        0.959,
        0.765,
        r.pick(wall),
        F.Granite,
        0.079,
      );
  sand.block(v(0, 2.59, -0.807), 6.051, 4.698, 1.112, 0x51361d, F.Timber, 0.142);
  // Individual timber doors alternating with gold posts.
  for (let j = 0; j < 3; j++) {
    const dx = (j - 1) * 1.42;
    sand.block(
      v(dx, 2.453, -0.066),
      1.324,
      3.69,
      0.278,
      r.pick([0x623315, 0x77431f, 0x68462b]),
      F.Timber,
      0.136,
    );
    for (const h of [1.39, 3.584]) {
      sand.block(v(dx, h, 0.058), 1.31, 0.225, 0.144, 0x8d671c, F.Gilt, 0.046);
    }
    metal.oval(v(dx + 0.378, 2.28, 0.162), 0.111, 0.132, 0.084, gilt, F.Gilt, 7, 4);
    if (open) {
      const tint = [0x32c6f5, 0xff4738, 0x8cdf2a][j];
      gem(metal, v(dx, 2.56, 0.217), 0.671, tint, -0.21);
    }
  }
  for (const k of [-1, 1]) {
    for (const j of [0, 1]) {
      const dx = k * (2.472 + j * 0.846);
      const depth = j === 0 ? 0.21 : -0.067;
      const base = v(dx, 0.41, depth);
      plinth(sand, base, j === 0 ? 1.504 : 1.316, 0.917, 1.654, sunStone);
      for (let i = 0; i < 5; i++) {
        const c = r.pick(wall);
        const h = i * 0.723 + 1.618;
        sand.block(v(dx, h, depth), 1.071, 0.742, 1.29, c, F.Limestone, 0.098);
        // Sunken square motifs.
        if (i % 2 === 1) {
          sand.block(v(dx, h, depth + 0.663), 0.585, 0.497, 0.091, shade, F.Moss, 0.055);
          sand.block(v(dx, h, depth + 0.726), 0.371, 0.292, 0.081, c, F.Granite, 0.04);
        }
      }
      plinth(sand, v(dx, 4.688, depth), 1.379, 0.659, 1.514, sunStone);
    }
    const dx = 3.343 * k;
    cloth.place(v(dx, 4.81, 0.911), 0, 1, () => banner(cloth, v(), 0.87));
    sand.post(v(dx - 0.598, 4.853, 1.037), v(dx + 0.598, 4.853, 1.037), 0.059, 0xffcd38, F.Gilt, 6);
    growth(cloth, v(dx + 0.342 * k, 5.912, 0.992), r, 1.016);
    brazier(ws, root, sand, fire, v(k * 2.59, 0.12, 1.854), 1.083);
  }
  sand.block(v(0, 4.59, 0.111), 4.553, 0.916, 1.431, stone, F.Limestone, 0.14);
  for (let j = 0; j < 7; j++) {
    const dx = (j - 3) * 1.22;
    sand.block(v(dx, 5.632, 0.027), 1.246, 0.804, 1.992, r.pick(wall), F.Limestone, 0.136);
    sand.block(v(dx, 6.068, 0.053), 1.267, 0.215, 2.087, sunStone, F.Limestone, 0.094);
  }
  for (const h of [6.297, 6.638, 6.94]) {
    const w = 4.89 - (h - 6.297) * 3.2;
    sand.block(v(0, h, -0.076), w, 0.37, 1.784, stone, F.Granite, 0.103);
  }
  sand.block(v(0, 5.379, 0.948), 2.163, 2.067, 0.438, sunStone, F.Granite, 0.126);
  sunMask(metal, v(0, 5.555, 1.279), 1.287);
  for (let j = 0; j < 9; j++) {
    const p = v((j < 5 ? -1 : 1) * r.between(2.41, 4.16), r.between(5.81, 6.197), r.between(-0.941, 0.69));
    growth(cloth, p, r, r.between(0.548, 0.89));
  }
  sand.finish(root, ws.matte, 'Step pyramid, masonry and doors');
  cloth.finish(root, ws.leaves, 'Ceremonial banners and hanging gardens');
  metal.finish(root, ws.bronze, 'Lost sun medallion');
  flames(ws, root, fire);
  ws.terrain.shade(x, z, 5.442 * s, 0.56);
  ws.cut(root, offset(root.position, 0, 3.181 * s), 4.16 * s);
}
function grotto(ws: Workshop, x: number, y: number, z: number, yaw: number, s: number) {
  const cave = ws.add('Crystal cavern', v(x, y, z));
  cave.rotation.y = yaw;
  cave.scale.setScalar(s);
  const geo = new Clay(),
    gems = new Clay(),
    growths = new Clay(),
    r = new Sequence(13964);
  const n = 13;
  geo.block(v(0, 0.77, -1.256), 7.531, 4.13, 2.437, 0x35313d, F.Basalt, 0.473);
  geo.oval(v(0, 0.78, -0.09), 3.23, 2.214, 0.595, 0x0c1024, F.Granite, 16, 8);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.51) / n - 0.5) * PI;
    const p = v(Math.sin(a) * 3.222, Math.cos(a) * 3.016, 0.412);
    const tint = r.pick([0x776963, 0x687577, 0x978e7c, 0x565462]);
    const m = new T.Matrix4().makeRotationZ(-a).setPosition(p);
    geo.at(m, () => {
      geo.body(
        v(),
        [
          [-0.581, 0.571, 0.844, 0.49],
          [-0.372, 0.682, 1.036, 0.751],
          [0.356, 0.77, 1.214],
          [r.between(0.79, 1.41), 0.527, 0.849],
        ],
        tint,
        F.Basalt,
        7,
        r.next() * 0.7,
      );
    });
    if (i % 3 === 0) growth(growths, offset(p, 0, 0.818, 0.496), r, 0.884);
  }
  for (const k of [-1, 1]) {
    geo.block(v(k * 3, -0.681, 0.496), 1.492, 1.794, 1.874, 0x695957, F.Basalt, 0.23);
  }
  geo.block(v(0, -0.662, 0.94), 7.2, 1.062, 2.459, 0x413c4c, F.Basalt, 0.13);
  for (let i = -4; i <= 4; i++) {
    const color = i % 2 ? 0x2186fe : 0x16ddff;
    const size = (1 - Math.abs(i) / 5) * 2.3 * (i === 0 ? 1 : 0.756);
    gem(gems, v(i * 0.291, -0.128, 0.724 + Math.abs(i) * 0.141), size, color, r.angle(), -i * 0.193);
  }
  for (let i = 0; i < 13; i++)
    gem(
      gems,
      v(r.between(-2, 2), -0.126, r.between(0.94, 1.78)),
      r.between(0.232, 0.834),
      r.pick([0x70e8ff, 0x0246ff, 0x2387fb]),
      r.angle(),
      r.between(-0.64, 0.64),
    );
  geo.finish(cave, ws.matte, 'Basalt vault');
  gems.finish(cave, ws.unlit, 'Luminous crystal bed', false, false);
  growths.finish(cave, ws.leaves, 'Overhanging foliage');
  const glow = ws.sprite(cave, v(0, 0.613, 1.624), 0x048eff, 6.978, 0.874);
  ws.ticks.push(({ time }) => glow.scale.setScalar(6.81 + 0.49 * Math.sin(time * 1.596)));
  ws.cut(cave, offset(cave.position, 0, 1.58), 3.52 * s);
}
function idol(ws: Workshop) {
  const base = v(-33.12, 13.504, -20.673);
  const root = ws.add('Watcher of the ridge', base);
  root.rotation.y = 0.226;
  const d = new Clay(),
    g = new Clay(),
    m = new Clay(),
    fire = new Clay();
  const l = 0xc6b081,
    mid = 0x9f8a68,
    b = 0x634837,
    deep = 0x331f11;
  plinth(d, v(0, -1.037), 6.133, 1.332, 3.301, mid);
  plinth(d, v(0, 0.248), 5.446, 0.733, 2.886, l);
  d.block(v(0, 2.989), 4.119, 4.969, 2.733, mid, F.Limestone, 0.34);
  d.block(v(0, 5.177), 4.781, 3.782, 3.02, l, F.Granite, 0.375);
  d.block(v(0, 6.917), 5.086, 0.814, 3.445, l, F.Granite, 0.148);
  for (const k of [-1, 1]) {
    const x = k * 1.129;
    d.block(v(x, 1.757, 1.146), 1.67, 1.481, 1.289, l, F.Granite, 0.196);
    d.block(v(x, 2.51, 1.398), 1.644, 0.386, 1.067, b, F.Granite, 0.132);
    d.block(v(k * 2.337, 4.728, 0.252), 0.828, 2.216, 1.348, mid, F.Granite, 0.241);
    d.block(v(k * 2.379, 4.933, 0.878), 0.43, 0.944, 0.311, b, F.Basalt, 0.118);
    d.block(v(x, 5.289, 1.455), 1.534, 1.489, 0.635, b, F.Moss, 0.231);
    d.at(new T.Matrix4().makeRotationX(PI / 2).setPosition(x, 5.269, 1.719), () => {
      d.body(
        v(),
        [
          [-0.173, 0.73],
          [0.176, 0.698],
          [0.246, 0.532],
        ],
        l,
        F.Granite,
        12,
      );
      d.body(
        v(),
        [
          [0.194, 0.417],
          [0.273, 0.359],
        ],
        deep,
        F.Basalt,
        10,
      );
      d.body(
        v(),
        [
          [0.277, 0.192],
          [0.332, 0.157],
        ],
        gilt,
        F.Gilt,
        8,
      );
    });
    d.beam(v(k * 0.11, 6.003, 1.866), v(k * 1.982, 6.396, 1.866), 0.441, 0.512, l, F.Granite, 0.098);
    d.block(v(k * 2.173, 2.744, 1.44), 1.022, 1.861, 0.961, mid, F.Granite, 0.263);
    for (let j = 0; j < 3; j++)
      d.block(v(k * (1.791 + 0.335 * j), 2.879, 1.97), 0.357, 0.95, 0.37, l, F.Granite, 0.146);
    brazier(ws, root, d, fire, v(k * 3.393, 0.151, 1.81), 0.993);
  }
  d.body(
    v(0, 5.073, 1.91),
    [
      [-0.838, 0.622, 0.768, 0.68],
      [-0.474, 0.544, 0.611],
      [0.92, 0.364, 0.449],
    ],
    mid,
    F.Limestone,
    5,
  );
  d.block(v(0, 3.721, 1.864), 2.667, 1.055, 0.528, deep, F.Basalt, 0.192);
  for (let i = -2; i <= 2; i++)
    for (const k of [-1, 1]) {
      d.block(v(i * 0.474, 3.74 + k * 0.262, 2.118), 0.434, 0.345, 0.247, l, F.Limestone, 0.067);
    }
  d.block(v(0, 7.587), 2.084, 0.667, 3.27, mid, F.Limestone, 0.203);
  g.badge(v(0, 7.166, 1.809), 0.819, 0.372, gilt, 8);
  const r = new Sequence(731);
  for (let i = 0; i < 7; i++)
    growth(m, v(i % 2 ? -1.988 : 2.067, 7.24, r.between(-1.4, 1.5)), r, r.between(0.59, 1.01));
  d.finish(root, ws.matte, 'Guardian of the jungle');
  g.finish(root, ws.bronze, 'Gleaming eyes');
  m.finish(root, ws.leaves, 'Stonecap ferns');
  flames(ws, root, fire);
  ws.cut(root, offset(base, 0, 3.747), 3.971);
}
function columns(ws: Workshop) {
  const f = ws.terrain;
  const r = new Sequence(48213);
  for (const [x, z, s] of [
    [-29.04, -5.19, 0.971],
    [-16.816, -4.37, 1.182],
    [44.19, -4.84, 0.933],
    [42.16, -13.15, 0.971],
    [33.43, -3.967, 0.882],
    [17.34, -3.127, 0.777],
    [25.654, -14.242, 1.03],
    [-43.487, -16.245, 1.115],
  ]) {
    const d = new Clay(),
      m = new Clay();
    const p = f.p(x, z, -0.211);
    const root = ws.add('Ancient forest obelisk', p);
    root.rotation.y = r.between(-0.72, 0.756);
    root.scale.setScalar(s);
    const count = Math.floor(r.between(3, 6));
    d.block(v(0, -2.613), 1.891, 4.864, 1.863, 0x77604e, F.Basalt, 0.142);
    plinth(d, v(0, -0.311), 1.936, 1.111, 1.934, sunStone);
    for (let i = 0; i < count; i++) {
      const hand = i % 2 ? 0.087 : -0.101;
      d.place(v(hand, i * 0.9 + 1.166), hand, 1, () => {
        d.block(v(), 1.241, 0.954, 1.267, r.pick([stone, sunStone]), F.Limestone, 0.139);
        if (i % 2 === 0) d.block(v(0, 0, 0.643), 0.672, 0.48, 0.132, shade, F.Granite, 0.086);
      });
    }
    plinth(d, v(0, count * 0.9 + 0.672), 1.611, 0.671, 1.616, stone);
    for (const k of [-1, 1]) growth(m, v(k * 0.662, count * 0.9 + 1.301, 0.61), r, 0.674);
    d.finish(root, ws.matte, 'Masonry');
    m.finish(root, ws.leaves, 'Jungle creepers');
    ws.cut(root, offset(p, 0, s * 2.241), 2.158 * s);
  }
}

export function ruins(ws: Workshop) {
  shrine(ws, 9.313, 9.37, -9.471, -0.176, 0.961, false);
  shrine(ws, 22.583, 8.371, -4.577, -0.196, 0.807, true);
  shrine(ws, -23.551, 10.031, -7.396, 0.279, 1.145, false);
  grotto(ws, 15.597, 9.657, -13.174, -0.26, 0.873);
  grotto(ws, 27.486, 7.728, -3.579, 0.183, 0.676);
  idol(ws);
  columns(ws);
}
