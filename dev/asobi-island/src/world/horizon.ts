import { Clay, Finish as F, Sequence, TAU, v, offset, polar, radial, smooth, mix, tone } from './mesh';
import type { Workshop } from './workshop';

/** Distant stacks framing the approach to the summit. The small island
 * silhouettes sit behind the explorable terrain and pick up its fog. */
export function horizon(ws: Workshop) {
  const headlands = new Clay(),
    r = new Sequence(767254);
  const landforms = [
    [-88, -82, 21, 18],
    [-52, -112, 16, 15],
    [-33, -137, 13, 21],
    [-14, -143, 16, 12],
    [17, -148, 14, 12],
    [31, -104, 11, 14],
    [52, -114, 19, 23],
    [77, -87, 19, 12],
    [113, -58, 11, 12],
    [103, 12, 18, 17],
    [-107, -4, 9, 13],
    [-106, -45, 12, 17],
  ];
  for (const [x, z, w, h] of landforms) {
    const p = v(x, 0, z);
    for (let i = 0; i < 14; i++) {
      const t = i / 14,
        a = i * 2.398;
      const q = radial(p, a, t * w);
      const size = (1 - t * 0.67) * w * r.between(0.314, 0.59);
      const height = h * (1 - 0.761 * t) * r.between(0.716, 1.13);
      const c = mix(0x48405b, 0x796f7c, r.next());
      headlands.body(
        q,
        [
          [-2, size * 1.43],
          [height * 0.27, size * 1.13],
          [height * 0.616, size * 0.811],
          [height * 0.94, size * 0.646],
          [height, size * 0.477],
        ],
        c,
        F.Basalt,
        6,
        a,
      );
      headlands.body(
        offset(q, 0, height * 0.918),
        [
          [-0.101, 0.57 * size],
          [0.554, 0.718 * size],
          [1.23, 0.496 * size],
          [1.57, 0.279 * size],
        ],
        0x436c55,
        F.Moss,
        6,
        a + 0.096,
      );
      if (i % 3 === 0)
        for (let j = 0; j < 3; j++) {
          const b = radial(q, 1.247 * j, 0.34 * size, height + 0.461);
          const end = radial(b, j, 0.571, 2.711 + 1.133 * j);
          headlands.post(b, end, 0.433, 0x643831, F.Bark, 4, 0.247);
          headlands.oval(end, 2.21, 1.13, 2.07, 0x457347, F.Moss, 5, 2);
        }
    }
  }
  const islands = headlands.finish(ws.root, ws.matte, 'Beyond the reef', false, false);
  ws.ticks.push(({ active, overview }) => (islands.visible = !overview && active >= 55));
}
