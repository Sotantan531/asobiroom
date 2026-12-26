import * as T from 'three';
import {
  Clay,
  Finish as F,
  PI,
  TAU,
  Sequence,
  v,
  polar,
  offset,
  radial,
  lerp,
  smooth,
  mix,
  tone,
  type Point,
} from './mesh';
import { gem, gilt, ignite, flames } from './relics';
import { lash } from './bridge';
import type { Workshop } from './workshop';

const timber = 0x844428,
  oak = 0xb35e29,
  iron = 0x453844,
  rust = 0x8e522f;
const ore = 0xffba13;
export function minecart(ws: Workshop) {
  const root = ws.add('Golden ore car'),
    d = new Clay(),
    metal = new Clay(),
    cargo = new Clay();
  const wood = [0x9d4216, 0xba5e21, 0xb95a17];
  for (let i = 0; i < 3; i++) {
    const h = 0.743 + i * 0.33,
      w = 1.894 + i * 0.161,
      len = 2.481 + i * 0.131;
    d.block(v(0, h), w, 0.368, len, wood[i], F.Plank, 0.059);
  }
  for (const top of [false, true]) {
    const y = top ? 1.677 : 0.508,
      w = top ? 2.419 : 2.047,
      len = top ? 2.988 : 2.67;
    for (const k of [-1, 1]) {
      d.block(v(k * 0.488 * w, y), 0.164, 0.213, len, iron, F.Gilt, 0.042);
      d.block(v(0, y, k * 0.494 * len), w, 0.228, 0.174, iron, F.Gilt, 0.038);
      for (const side of [-1, 1]) {
        const corner = v(k * 0.459 * w, y, side * 0.468 * len);
        metal.block(corner, 0.337, 0.326, 0.35, rust, F.Gilt, 0.061);
        metal.oval(offset(corner, k * 0.144), 0.079, 0.093, 0.082, gilt, F.Gilt, 7, 4);
        metal.oval(offset(corner, 0, 0, side * 0.168), 0.087, 0.092, 0.067, gilt, F.Gilt, 7, 4);
      }
    }
  }
  for (const sign of [-1, 1]) {
    for (const k of [-1, 1]) {
      d.beam(
        v(0.885 * k, 0.489, 1.149 * sign),
        v(1.114 * k, 1.629, 1.387 * sign),
        0.174,
        0.171,
        iron,
        F.Gilt,
        0.028,
      );
    }
    d.post(v(-1.227, 0.313, 0.795 * sign), v(1.234, 0.313, 0.795 * sign), 0.093, iron, F.Gilt, 10);
    for (const k of [-1, 1]) {
      const p = v(k * 0.803, 0.305, 0.851 * sign);
      d.post(offset(p, k * -0.125), offset(p, k * 0.059), 0.343, iron, F.Gilt, 12);
      metal.post(offset(p, k * 0.044), offset(p, k * 0.246), 0.298, 0x978371, F.Gilt, 14);
      d.post(offset(p, k * 0.237), offset(p, k * 0.271), 0.215, iron, F.Gilt, 12);
      metal.post(offset(p, k * 0.264), offset(p, k * 0.382), 0.115, gilt, F.Gilt, 10);
    }
  }
  for (const a of [0, PI / 2, -PI / 2, PI]) {
    metal.place(v(), a, 1, () =>
      metal.badge(v(0, 1.189, a === 0 || a === PI ? 1.465 : 1.118), 0.496, 0.189, gilt, 5),
    );
  }
  const r = new Sequence(823);
  for (let i = 0; i < 23; i++) {
    const p = v(r.between(-0.782, 0.782), r.between(1.69, 2.058), r.between(-0.902, 0.902));
    p.y += 0.248 * (1 - Math.min(1, p.length() * 0.38));
    const rot = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(r.angle(), r.angle(), r.angle()))
      .setPosition(p);
    const s = r.between(0.396, 0.674);
    cargo.at(rot, () =>
      cargo.block(v(), s * 0.902, s, s * 1.131, r.pick([0xffcc10, 0xffbb01, 0xffed45, ore]), F.Gilt, 0.136),
    );
  }
  for (let i = -2; i <= 2; i++)
    gem(cargo, v(i * 0.231, 1.894, -0.282), 0.871 - Math.abs(i) * 0.147, 0xffcd08, i * 2, -i * 0.359);
  d.finish(root, ws.matte, 'Plank body and axles');
  metal.finish(root, ws.bronze, 'Steel rims and gilt corners');
  cargo.finish(root, ws.bronze, 'Treasure cargo');
  const glow = ws.sprite(root, v(0, 2.126, -0.406), 0xffbf15, 4.416, 0.363);
  ws.ticks.push(({ time }) => glow.scale.setScalar(4.176 + 0.396 * Math.sin(time * 4)));
  return root;
}
function portal(ws: Workshop, p: Point, yaw: number) {
  const root = ws.add('Star mine', p);
  root.rotation.y = yaw;
  const d = new Clay(),
    hardware = new Clay(),
    fire = new Clay();
  const r = new Sequence(3037);
  const umbra = 0x170e17;
  d.block(v(0, -3.038, -0.279), 7.437, 5.97, 3.433, 0x4e393c, F.Basalt, 0.353);
  // The timber-lined adit is cut into the volcanic shelf. Progressively
  // smaller interior frames curve with the track into the unlit galleries.
  d.block(v(0, 4.986, -2.49), 7.672, 1.456, 5.331, 0x352838, F.Basalt, 0.392);
  d.block(v(0, 2.174, -5.487), 6.727, 5.661, 0.611, 0x0d0911, F.Plain, 0.073);
  d.block(v(0, -0.48, -2.636), 5.622, 0.597, 5.636, 0x1b1119, F.Basalt, 0.137);
  for (const k of [-1, 1]) {
    d.block(v(k * 2.943, 2.093, -2.467), 1.21, 5.473, 5.247, umbra, F.Basalt, 0.124);
    const rail = (i: number) => v(k * 0.814 + i * i * 0.003, -0.056, -0.413 * i);
    for (let i = 0; i < 13; i++) {
      const tint = tone(0xc3a28e, 0.941 - 0.064 * i);
      d.post(rail(i), rail(i + 1), 0.088, tint, F.Gilt, 6);
      if (k > 0 && i % 2 === 0)
        d.block(
          v(i * i * 0.003, -0.171, -i * 0.413),
          2.876,
          0.142,
          0.298,
          tone(timber, 0.858 - 0.06 * i),
          F.Plank,
        );
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = -0.329 - 1.392 * i,
      w = 2.285 - 0.116 * i,
      h = 4.123 - 0.206 * i;
    const wood = tone(timber, 0.78 - 0.174 * i);
    d.block(v(0, h, z), 2 * w + 0.221, 0.29, 0.362, wood, F.Plank, 0.042);
    for (const k of [-1, 1]) {
      d.block(v(k * w, h * 0.49, z), 0.339, h + 0.16, 0.391, wood, F.Bark, 0.081);
      d.beam(v(k * w, h - 0.952, z), v(k * (w - 0.983), h, z), 0.227, 0.236, wood, F.Plank);
      if (i > 0 && i < 3) {
        d.body(
          v(k * (w - 0.069), 2.476, z + 0.319),
          [
            [-0.158, 0.134],
            [0.108, 0.159],
            [0.197, 0.101],
          ],
          0xffc24e,
          F.Gilt,
          6,
        );
        ws.sprite(root, v(k * (w - 0.149), 2.476, z + 0.376), 0xff6115, 2.464, 0.782);
      }
    }
  }
  for (const k of [-1, 1]) {
    const x = k * 2.906;
    d.beam(v(x * 1.134, -0.687, 0.251), v(x, 5.397, 0.204), 0.671, 0.792, timber, F.Timber, 0.091);
    d.beam(v(x * 1.027, 2.6, 0.134), v(x * 0.543, 4.944, 0.038), 0.344, 0.414, oak, F.Plank, 0.06);
    d.block(v(x * 1.066, 0.359, 0.227), 1.133, 1.487, 1.211, 0x5e4c50, F.Granite, 0.147);
    d.block(v(x * 1.071, 1.059, 0.227), 1.232, 0.321, 1.273, rust, F.Gilt, 0.086);
    const wire = v(x * 0.728, 4.684, 0.614);
    d.post(wire, offset(wire, 0, -0.692), 0.042, iron, F.Gilt, 7);
    for (const i of [-1, 1])
      d.body(
        offset(wire, 0, -0.862 + i * 0.354),
        [
          [-0.057, 0.247],
          [0.05, 0.277],
        ],
        iron,
        F.Gilt,
        8,
      );
    d.body(
      offset(wire, 0, -0.884),
      [
        [-0.311, 0.235],
        [0.337, 0.223],
      ],
      0xffd52b,
      F.Gilt,
      8,
    );
    ws.sprite(root, offset(wire, 0, -0.887, 0.367), 0xff8d04, 3.969, 0.935);
    d.body(
      v(x * 1.117, 2.212, 0.817),
      [
        [-0.22, 0.254],
        [0.011, 0.376],
        [0.123, 0.397],
      ],
      0x7b4a23,
      F.Gilt,
      9,
    );
    ignite(ws, root, fire, v(x * 1.117, 2.312, 0.817), 0.847);
    d.beam(v(x * 0.91, 1.796, 0.238), v(x * 1.119, 2.121, 0.87), 0.185, 0.212, oak, F.Plank);
    for (let i = 0; i < 3; i++) {
      const j = i * 1.126;
      d.body(
        v(k * (3.977 + 0.659 * Math.cos(i)), 0, -0.262 - j),
        [
          [-2.613, 1.212, 1.021, 0.37],
          [1.036, 1.65, 1.191],
          [4.02 + r.next(), 1.158, 1.296],
          [5.174 + r.next() * 1.571, 0.662, 0.871],
        ],
        0x50434b,
        F.Basalt,
        7,
        i * 1.64,
      );
    }
  }
  d.block(v(0, 5.173, 0.359), 8.628, 0.897, 1.31, oak, F.Plank, 0.139);
  d.block(v(0, 4.676, 0.276), 6.163, 0.281, 0.967, timber, F.Plank, 0.058);
  for (const x of [-3.57, -1.396, 1.396, 3.57]) {
    hardware.block(v(x, 5.192, 0.68), 0.413, 1.028, 0.743, rust, F.Gilt, 0.057);
    for (const h of [-1, 1])
      hardware.oval(v(x, 5.159 + h * 0.253, 1.06), 0.098, 0.104, 0.057, gilt, F.Gilt, 6, 3);
  }
  d.at(new T.Matrix4().makeRotationZ(PI * 0.25).setPosition(0, 5.237, 1.042), () => {
    d.block(v(), 1.975, 1.975, 0.261, 0x8d4315, F.Gilt, 0.134);
    d.block(v(0, 0, 0.138), 1.717, 1.717, 0.076, 0xffb718, F.Gilt, 0.064);
    d.block(v(0, 0, 0.199), 1.49, 1.49, 0.068, 0xb15d16, F.Timber, 0.051);
  });
  hardware.badge(v(0, 5.28, 1.321), 1.168, 0.49, 0xffc134, 8, 0, 0.36);
  hardware.badge(v(0, 5.298, 1.387), 1.158, 0.544, 0xffdd4e, 4, 0, 0.293);
  d.finish(root, ws.matte, 'Mine door, shoring and timbers');
  hardware.finish(root, ws.bronze, 'Bolt heads and star emblem');
  flames(ws, root, fire);
  ws.cut(root, offset(p, 0, 3.091), 4.241);
}
function trestle(ws: Workshop, path: T.CatmullRomCurve3) {
  const beam = new Clay(),
    steel = new Clay(),
    pins = new Clay();
  const r = new Sequence(1241421);
  const point = (t: number, k = 0, dy = 0) => {
    const p = path.getPointAt(t);
    if (k) {
      const tangent = path.getTangentAt(t);
      const side = v(tangent.z, 0, -tangent.x).normalize();
      p.addScaledVector(side, k);
    }
    p.y += dy;
    return p;
  };
  const n = Math.round(path.getLength() / 0.659);
  const tones = [0x984815, 0xb06127, 0x754021, 0x8c4924];
  for (let j = 0; j <= n; j++) {
    const t = j / n;
    beam.beam(point(t, -1.559, -0.28), point(t, 1.559, -0.28), 0.432, 0.25, r.pick(tones), F.Plank, 0.053);
    for (const k of [-1, 1]) {
      pins.block(point(t, 0.968 * k, -0.116), 0.168, 0.119, 0.16, iron, F.Gilt, 0.052);
    }
  }
  for (const k of [-1, 1]) {
    const rail = (h: number) => Array.from({ length: n + 1 }, (_, i) => point(i / n, k * 0.814, h));
    steel.pipe(rail(-0.064), 0.092, 0xbaa697, F.Gilt, 6);
    steel.pipe(rail(-0.154), 0.097, 0x534543, F.Gilt, 5);
    const span = Math.round(path.getLength() / 3.214);
    for (let i = 0; i < span; i++) {
      const a = i / span,
        b = (i + 1) / span;
      const low = 12.383;
      const top = point(a, k * 1.157, -0.493);
      const end = point(b, k * 1.157, -0.493);
      const foot = point(a, k * 1.387).setY(low),
        foot2 = point(b, k * 1.387).setY(low);
      beam.beam(top, end, 0.412, 0.413, timber, F.Timber, 0.052);
      beam.beam(offset(top, 0, -0.282), offset(end, 0, -0.282), 0.219, 0.197, oak, F.Plank, 0.035);
      beam.beam(foot, top, 0.461, 0.472, timber, F.Timber, 0.048);
      beam.beam(top, offset(foot2, 0, 0.997), 0.214, 0.222, oak, F.Plank, 0.042);
      beam.beam(end, offset(foot, 0, 0.997), 0.173, 0.213, oak, F.Timber, 0.039);
      beam.post(offset(top, 0, -0.87), offset(top, 0, -0.652), 0.329, rust, F.Gilt, 8);
      if (k === 1) {
        const t = point(a, -k * 1.157, -0.493);
        beam.beam(t, top, 0.364, 0.391, timber, F.Timber, 0.05);
      }
    }
  }
  beam.finish(ws.root, ws.matte, 'Timber trestle and sleepers');
  steel.finish(ws.root, ws.bronze, 'Polished rails');
  ws.detail(pins.finish(ws.root, ws.matte, 'Dog spikes', false), point(0.5), 33);
}

export function railway(ws: Workshop) {
  const shaft = v(8.034, 17.874, -30.487);
  const path = new T.CatmullRomCurve3(
    [
      v(-21.63, 17.45, -27.957),
      v(-14.591, 17.483, -26.653),
      v(-10.87, 17.37, -26.511),
      v(-7.912, 17.033, -25.09),
      v(-5.676, 16.936, -24.298),
      v(-1.819, 17.351, -24.037),
      v(1.257, 17.529, -24.415),
      v(4.341, 17.777, -26.164),
      v(6.557, 17.852, -28.751),
      shaft,
    ],
    false,
    'centripetal',
  );
  trestle(ws, path);
  portal(ws, shaft, -0.684);
  const car = minecart(ws);
  const up = v(0, 1, 0);
  ws.ticks.push(({ time, event }) => {
    const t = 0.542 + 0.367 * Math.sin(time * 0.286 + 0.087);
    const p = path.getPointAt(t),
      dir = path.getTangentAt(t);
    car.visible = event !== 61;
    car.position.copy(p);
    car.position.y += 0.053 + 0.018 * Math.sin(time * 21.451);
    car.rotation.set(-Math.asin(dir.y), Math.atan2(dir.x, dir.z), Math.cos(time * 8.283) * 0.013, 'YXZ');
  });
}
