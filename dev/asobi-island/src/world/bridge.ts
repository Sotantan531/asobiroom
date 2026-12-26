import * as T from 'three';
import {
  Clay,
  Finish as F,
  Sequence,
  v,
  offset,
  midway,
  lerp,
  smooth,
  tone,
  mix,
  frame,
  type Point,
  type Tint,
  PI,
  TAU,
} from './mesh';
import { boardCurve } from './route';
import { shadow, type Workshop } from './workshop';

const timber = 0x91502d,
  hemp = 0xe8ad60,
  twine = 0xffda8c;
const gold = 0xffbd34,
  nails = 0x765345;
const at = (x: number, y: number, z: number) => v(x, y, z);
const row = (count: number, fn: (t: number) => Point) =>
  Array.from({ length: count + 1 }, (_, i) => fn(i / count));

export function lash(d: Clay, p: Point, r: number, loops = 3, thread = 0.05, col: Tint = hemp) {
  // A continuous helix, including the turns on the reverse side.
  const n = 8 * loops;
  const pts = row(n, (t) =>
    offset(p, Math.sin(t * loops * TAU) * r, (t - 0.5) * loops * thread * 1.77, Math.cos(t * loops * TAU) * r),
  );
  d.pipe(pts, thread, col, F.Cord, 5);
}
export function bollard(d: Clay, p: Point, h: number, r = 0.225, cap = true) {
  d.body(
    p,
    [
      [-0.37, r * 1.05, r * 1.05, 0.35],
      [0.05, r * 1.03, r * 1.03, 0.63],
      [h - 0.047, r],
      [h, r * 0.92],
    ],
    timber,
    F.Timber,
    9,
  );
  d.body(
    p,
    [
      [h - 0.003, r * 0.86],
      [h + 0.015, r * 0.76],
    ],
    0xe1a66e,
    F.Plank,
    9,
  );
  if (cap) {
    lash(d, offset(p, 0, h - 0.31), r + 0.024, 3, r * 0.178, hemp);
    lash(d, offset(p, 0, 0.31), r + 0.026, 2, r * 0.176, hemp);
  }
}
export function swag(a: Point, b: Point, drop: number, t: number) {
  const p = midway(a, b, t);
  p.y -= 4 * drop * t * (1 - t);
  return p;
}
export function bunting(d: Clay, a: Point, b: Point, drop: number, count: number, colours: number[]) {
  d.pipe(
    row(count * 2, (t) => swag(a, b, drop, t)),
    0.034,
    0xd8b282,
    F.Cord,
    5,
  );
  for (let i = 0; i < count; i++) {
    const left = swag(a, b, drop, (i + 0.065) / count);
    const right = swag(a, b, drop, (i + 0.935) / count);
    const mid = offset(midway(left, right), 0, -0.072, 0.084);
    const bottom = offset(mid, 0, (-a.distanceTo(b) / count) * 1.13, 0.068);
    const c = colours[i % colours.length];
    const n = d.vertex(left, c, F.Canvas, 0, 1);
    d.vertex(right, c, F.Canvas, 1, 1);
    d.vertex(mid, c, F.Canvas, 0.5, 0.88, 1.09);
    d.vertex(bottom, c, F.Canvas, 0.5, 0, 0.86);
    d.tri(n, n + 2, n + 1);
    d.tri(n, n + 3, n + 2);
    d.tri(n + 2, n + 3, n + 1);
    d.tri(n, n + 1, n + 2);
    d.tri(n, n + 2, n + 3);
    d.tri(n + 2, n + 1, n + 3);
  }
}
export function medallion(d: Clay, p: Point, r: number, tint = 0x075776) {
  const m = new T.Matrix4().makeRotationX(PI / 2).setPosition(p);
  d.at(m, () => {
    d.body(
      v(),
      [
        [-r * 0.07, r * 0.97],
        [0, r],
        [r * 0.09, r * 0.98],
        [r * 0.13, r * 0.9],
      ],
      0xef8520,
      F.Gilt,
      18,
    );
    d.body(
      v(),
      [
        [0.125 * r, 0.855 * r],
        [0.148 * r, 0.826 * r],
      ],
      tint,
      F.Moss,
      18,
    );
    for (let j = 0; j < 8; j++) {
      const a = (TAU * j) / 8;
      d.oval(
        at(Math.sin(a) * 0.909 * r, r * 0.137, Math.cos(a) * 0.909 * r),
        0.052 * r,
        0.04 * r,
        0.052 * r,
        0xffe881,
        F.Gilt,
        5,
        2,
      );
    }
  });
  d.badge(offset(p, 0, 0, 0.149 * r), r * 1.04, r * 0.267, 0xee8a19, 8, 0, 0.46);
  d.badge(offset(p, 0, 0, 0.19 * r), r * 0.954, r * 0.28, 0xffce32, 8, 0, 0.43);
  d.badge(offset(p, 0, 0, 0.29 * r), r * 0.878, r * 0.296, 0xffed69, 4, 0, 0.32);
}

function pier(ws: Workshop) {
  const root = ws.add('Harbour • Start jetty');
  const deck = new Clay(),
    details = new Clay();
  const rand = new Sequence(786829);
  const c = ws.spots[0];
  // Local X runs along the line of the four adventurers. The raised
  // hardwood launch blocks coincide with their pre-departure positions.
  const axis = -0.465;
  const wharf = offset(c, 0, -0.414);
  deck.place(wharf, axis, 1, () => {
    for (let i = 0; i < 10; i++) {
      const z = 0.723 - 0.677 * i,
        x = 1.832;
      const w = 14.711 + rand.between(-0.17, 0.106);
      deck.block(
        v(x, -0.119, z),
        w,
        0.238,
        0.693,
        rand.pick([0xbe7134, 0xb2642f, 0xc37533, 0xda974a, 0xd38b45]),
        F.Plank,
        0.047,
      );
      for (const dx of [-5.087, -0.127, 4.142, 8.566])
        deck.body(
          v(dx, 0.014, z),
          [
            [0, 0.076],
            [0.017, 0.063],
          ],
          nails,
          F.Gilt,
          6,
        );
    }
    for (const k of [-1, 1, 2]) {
      const p = v(k * 3.72, 0, -0.64 - 1.46 * Math.abs(k));
      deck.body(
        p,
        [
          [-0.063, 1.617, 1.617, 0.41],
          [0.141, 1.671, 1.671, 0.711],
          [0.301, 1.656],
          [0.376, 1.612],
        ],
        0x8d4724,
        F.Timber,
        22,
      );
      deck.body(
        p,
        [
          [0.307, 1.647],
          [0.359, 1.662],
          [0.382, 1.599],
        ],
        gold,
        F.Gilt,
        22,
      );
      deck.body(
        p,
        [
          [0.337, 1.551],
          [0.401, 1.491],
          [0.414, 1.418],
        ],
        0xd09b5c,
        F.Plank,
        22,
      );
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        deck.oval(
          offset(p, 1.579 * Math.sin(a), 0.38, 1.579 * Math.cos(a)),
          0.046,
          0.038,
          0.046,
          0x7d431f,
          F.Gilt,
          5,
          2,
        );
      }
    }
    for (const x of [-5.241, -2.119, 1.519, 5.484, 8.839]) {
      deck.beam(v(x, -0.336, -5.691), v(x, -0.336, 1.072), 0.39, 0.442, timber, F.Plank);
      for (const z of [-5.251, 0.87]) {
        if (x < 2 && x > -3) continue;
        const q = v(x, 0, z);
        deck.post(offset(q, 0, -2.14), q, 0.283, timber, F.Plank, 7);
        bollard(deck, q, z < 0 ? 1.12 : 0.847, 0.287);
      }
    }
    for (const z of [-5.41, 0.979])
      deck.beam(v(-5.36, -0.549, z), v(9.037, -0.549, z), 0.381, 0.378, 0x763f21, F.Timber);
  });
  const local = (t: number, side = 0, h = 0) => {
    const n = t >= 1 ? 1 : 0;
    const a = ws.spots[n],
      b = ws.spots[n + 1];
    const p = t < 0 ? midway(a, b, t) : boardCurve(ws.spots, n, t - n);
    const yaw = lerp(
      Math.atan2(ws.spots[1].x - c.x, ws.spots[1].z - c.z),
      Math.atan2(ws.spots[2].x - ws.spots[1].x, ws.spots[2].z - ws.spots[1].z),
      smooth(0.45, 1.7, t),
    );
    return { p: offset(p, Math.cos(yaw) * side, h - 0.45, -Math.sin(yaw) * side), yaw };
  };
  const plankCount = 17,
    start = -0.69;
  for (let i = 0; i < plankCount; i++) {
    const t = lerp(start, 2, (i + 0.5) / plankCount);
    const { p, yaw } = local(t, 0, -0.14);
    const deckTint = mix(0xae5c29, 0xe9a661, rand.next());
    deck.place(p, yaw + rand.between(-0.012, 0.012), 1, () => {
      deck.block(v(), 5.54 + rand.between(-0.12, 0.16), 0.31, 0.747, deckTint, F.Plank, 0.057);
      details.place(p, yaw, 1, () => {
        for (const side of [-1, 1])
          details.body(
            v(2.09 * side, 0.158),
            [
              [0, 0.067],
              [0.021, 0.054],
            ],
            nails,
            F.Gilt,
            6,
          );
      });
    });
  }
  for (const k of [-1, 1]) {
    for (const t of k < 0 ? [-0.58, 1.67] : [1.67]) {
      const { p } = local(t, k * 2.69);
      const h = rand.between(1.08, 1.46);
      deck.post(offset(p, 0, -2), p, 0.31, timber, F.Timber, 9);
      bollard(deck, p, h, 0.314, false);
      lash(details, offset(p, 0, h - 0.39), 0.328, 4, 0.059, hemp);
      lash(details, offset(p, 0, 0.055), 0.342, 3, 0.059, hemp);
    }
    const a = local(start, k * 2.22, -0.34),
      b = local(2, k * 2.22, -0.34);
    deck.beam(a.p, b.p, 0.31, 0.48, timber, F.Plank);
  }
  deck.finish(root, ws.matte, 'Larch planks and tide-darkened moorings');
  ws.detail(details.finish(root, ws.matte, 'Rope lashings and rivets'), c, 32);
  const crest = ws.add('Start arch', v(), root);
  const origin = v(-0.512, 0, -5.136).applyMatrix4(frame(wharf, axis));
  // Banner is parallel with the back of the pier. The nearest team remains in front.
  const arch = new Clay(),
    gilt = new Clay();
  arch.at(frame(origin, axis).scale(v(1.393, 1, 1)), () => {
    for (const k of [-1, 1]) {
      const base = v(k * 3.49, 0, 0);
      arch.post(offset(base, 0, -2.45), offset(base, 0, 6.49), 0.235, timber, F.Timber, 9, 0.211);
      for (const h of [0.28, 4.83, 5.86]) lash(arch, offset(base, 0, h), 0.253, 3, 0.059);
      arch.beam(offset(base, 0, 4.08), offset(base, -k * 1.56, 5.91), 0.27, 0.34, 0xae6230, F.Plank);
      arch.post(offset(base, 0, 5.85), offset(base, 0, 7), 0.074, timber, F.Bark);
      arch.oval(offset(base, 0, 7.06), 0.126, 0.14, 0.126, gold, F.Gilt, 7, 3);
      // Swallow-tail race flags, double-faced.
      for (let j = 0; j < 5; j++) {
        const flag = (s: number, u: number) =>
          offset(base, k * s * 1.36, 6.96 - u * 0.7 - 0.25 * s * 0.6, 0.15 * Math.sin(s * 5));
        const a = flag(j / 5, 0),
          b = flag((j + 1) / 5, 0),
          m = flag(j / 5, 0.5),
          n = flag((j + 1) / 5, 0.5);
        const x = flag(j / 5, 1),
          y = flag((j + 1) / 5, 1);
        const light = 0xfff5d6,
          red = 0xef2433;
        arch.sheet(x, y, n, m, j % 2 ? light : red, F.Canvas);
        arch.sheet(y, x, m, n, j % 2 ? light : red, F.Canvas);
        arch.sheet(m, n, b, a, j % 2 ? red : light, F.Canvas);
        arch.sheet(n, m, a, b, j % 2 ? red : light, F.Canvas);
      }
    }
    for (let j = 0; j < 4; j++) {
      const top = (i: number) => v(-3.89 + 1.945 * i, 5.45 + 0.96 * Math.sin((i * PI) / 4));
      arch.beam(top(j), top(j + 1), 0.48, 0.51, timber, F.Plank, 0.086);
    }
    bunting(arch, v(-3.32, 5.35), v(3.32, 5.35), 0.4, 11, [0xee2735, 0xffeeb1, 0xf7be2f, 0x16bfd2, 0x45bc5b]);
  });
  gilt.place(origin, axis, 1, () => medallion(gilt, v(0, 6.34, 0.33), 1.025, 0x8a2d12));
  arch.finish(crest, ws.matte, 'Checkers and departure pennants');
  gilt.finish(crest, ws.bronze, 'Lodestar crest');
  ws.cut(crest, offset(origin, 0, 4.372), 5.946);
  ws.ticks.push(({ active, overview }) => {
    if (!overview && active >= 1 && active < 4) crest.visible = false;
  });
}

function bridge(ws: Workshop) {
  const rand = new Sequence(38211);
  const root = ws.add('Hanging bridge • 44–46');
  const center = ws.spots[45];
  const wood = new Clay(),
    cord = new Clay(),
    bands = new Clay(),
    occ = new Clay();
  const breakages = [new Clay(), new Clay(), new Clay()];
  const pos = (t: number, side = 0, h = 0) => {
    const u = 45 + 2 * t;
    const n = Math.min(46, Math.max(43, Math.floor(u)));
    const f = u - n;
    const p = boardCurve(ws.spots, n, f);
    // The deck itself hangs in a continuous sag under the level pads.
    p.y = ws.spots[45].y + (ws.spots[43].y - ws.spots[45].y) * t * t;
    const dir = boardCurve(ws.spots, n, f + 0.001).sub(boardCurve(ws.spots, n, f - 0.001));
    // X points along the deck, local Z toward the audience.
    const angle = Math.atan2(dir.z, -dir.x);
    return { p: offset(p, Math.sin(angle) * side, h - 0.45, Math.cos(angle) * side), angle };
  };
  const count = 32;
  for (let j = 0; j < count; j++) {
    const t = ((j + 0.5) * 2) / count - 1;
    const { p, angle } = pos(t, 0, -0.153);
    const w = pos(t - 1 / count).p.distanceTo(pos(t + 1 / count).p);
    const colour = rand.pick([0xaa5a2c, 0xcf833c, 0xc77939, 0xbf642a, 0xc87138, 0xe2974b]);
    const bevel = t > 0 ? -0.05 : 0.05;
    const group =
      Math.abs(t) < 0.175 || Math.abs(t) > 0.786 || Math.abs(Math.abs(t) - 0.5) < 0.13
        ? wood
        : breakages[j % 3];
    group.place(p, angle + rand.between(-0.011, 0.011), 1, () => {
      const m = new T.Matrix4().makeRotationZ(-t * 0.23);
      group.at(m, () => {
        group.block(v(), w - 0.007, 0.327, 4.93 + rand.between(-0.105, 0.105), colour, F.Timber, 0.064);
        for (const side of [-1, 1]) {
          group.body(
            v(bevel, 0.167, 2.062 * side),
            [
              [0, 0.075],
              [0.029, 0.06],
            ],
            nails,
            F.Gilt,
            6,
          );
          if (j % 4 === 1)
            group.block(v(0, 0.012, side * 2.39), w * 0.56, 0.373, 0.262, 0x875034, F.Gilt, 0.044);
        }
      });
    });
    if ([4, 11, 20, 27].includes(j)) {
      group.place(offset(p, 0, 0.255), angle, 1, () => {
        for (const side of [-1, 1])
          for (const q of [-0.21, 0.21]) {
            const a = v(q - 0.23, 0, 0),
              b = v(q, 0, 0.37 * side),
              c = v(q + 0.17, 0, 0.37 * side),
              d = v(q - 0.06, 0, 0);
            if (side > 0) group.sheet(a, b, c, d, 0xfff3d5);
            else group.sheet(d, c, b, a, 0xfff3d5);
          }
      });
    }
  }
  const rail = (t: number, k: number, broken = false) => {
    const height = k < 0 ? 1.48 : 0.58;
    return pos(t, k * 2.33, height + (k > 0 ? 0.39 : 1.25) * t * t - (broken ? 2.27 * (1 - t * t) : 0)).p;
  };
  const broken = new Clay();
  for (const k of [-1, 1]) {
    for (const end of [-1, 1]) {
      const post = pos(end * 0.99, k * 2.43).p;
      const height = k > 0 ? 1.191 : 3.15;
      bollard(wood, post, height, 0.28);
      lash(wood, offset(post, 0, height - 0.823), 0.301, 4, 0.069);
      const foot = offset(post, 0, -4.27);
      wood.post(foot, post, 0.33, timber, F.Bark, 8, 0.3);
      wood.beam(offset(post, 0, -3), pos(end * 0.76, k * 2.24, -0.37).p, 0.24, 0.27, timber, F.Bark);
    }
    wood.pipe(
      row(25, (a) => pos(a * 2 - 1, k * 2.04, -0.337).p),
      0.106,
      0x582913,
      F.Cord,
      6,
    );
    const ropes = row(32, (a) => rail(a * 2 - 1, k));
    cord.pipe(ropes, 0.098, hemp, F.Cord, 7);
    broken.pipe(
      row(31, (a) => rail(a * 2 - 1, k, true)),
      0.087,
      tone(hemp, 0.89),
      F.Cord,
      6,
    );
    for (let j = 1; j < 16; j++) {
      const t = j / 8 - 1;
      const r = rail(t, k);
      const lower = pos(t, k * 2.362, -0.29).p;
      cord.post(r, lower, 0.043, 0xd0974f, F.Cord, 6);
      bands.oval(r, 0.127, 0.128, 0.121, twine, F.Cord, 6, 3);
      if (j % 2 === 0) lash(bands, lower, 0.138, 2, 0.036);
      if (j % 3 === 0) {
        const root = rail(t, k, true);
        broken.post(root, offset(root, 0.12, -0.82, 0.047), 0.053, hemp, F.Cord, 5);
      }
    }
  }
  shadow(occ, offset(center, 0, -0.423), 2.21, 2.12);
  occ.finish(root, ws.contact, 'Bridge contact', false, false);
  wood.finish(root, ws.matte, 'Moorings and footrests');
  const rails = cord.finish(root, ws.matte, 'Hemp handrail');
  const bindings = bands.finish(root, ws.matte, 'Knots and rigging');
  const hanging = broken.finish(root, ws.matte, 'Broken handrail');
  const planks = breakages.map((d, i) => d.finish(root, ws.matte, 'Deck slats ' + (i + 1)));
  let last = 3,
    changed = -10;
  ws.ticks.push(({ bridge, time, camera }) => {
    if (last !== bridge) {
      last = bridge;
      changed = time;
    }
    const t = time - changed;
    const gone = bridge <= 0;
    const shake = 0.14 * Math.sin(t * 32) * Math.exp(-5 * t);
    rails.visible = !gone;
    rails.position.y = shake;
    bindings.visible = rails.visible && camera.position.distanceToSquared(center) < 1250;
    bindings.position.y = shake;
    hanging.visible = gone;
    for (let i = 0; i < planks.length; i++) {
      const p = planks[i];
      const u = Math.max(0, t - i * 0.075);
      const falling = bridge <= i;
      p.position.y = falling ? -10.5 * u * u : shake;
      p.rotation.x = falling ? u * 0.09 : 0;
      p.visible = p.position.y > -10;
    }
  });
}

export function timberWorks(ws: Workshop) {
  pier(ws);
  bridge(ws);
}
