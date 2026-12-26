import {
  J,
  Kai,
  Luna,
  Marine,
  Roy,
  brass,
  bronze,
  brown,
  dark,
  designs,
  gold,
  goldEdge,
  ivory,
} from './design';
import {
  ENAMEL,
  FABRIC,
  LEATHER,
  MATTE,
  METAL,
  SIDES,
  SKIN,
  Surface,
  TAU,
  blend,
  mix,
  smooth,
  stain,
} from './geometry';
import type { Knot, Paint, RGB, V } from './geometry';

/** Lobed, faceted, gilt compass rose common to the clothing, backpacks and belt tabs. */
export function compass(g: Surface, r = 0.065) {
  const previous = g.finish;
  g.finish = METAL;
  const z = 0.15 * r;
  const ring = (u: number, v: number): V => {
    const a = u * TAU,
      b = v * TAU;
    const d = (0.894 + 0.113 * Math.sin(b)) * r;
    return [Math.sin(a) * d, Math.cos(a) * d, z + 0.12 * r * Math.cos(b)];
  };
  g.patch(28, 7, ring, (_, v) => blend(bronze, goldEdge, 0.54 + 0.46 * Math.cos(v * TAU)));
  g.orb([0, 0, 0], [r * 0.924, r * 0.924, r * 0.145], 0xb8650e, 18, 7);
  const point = (i: number, reach: number, offset: number): V => [
    Math.sin((i * TAU) / 16) * reach * r,
    Math.cos((i * TAU) / 16) * reach * r,
    offset * r,
  ];
  for (let i = 0; i < 8; i++) {
    const a = point(i * 2 - 1, 0.375, 0.208),
      b = point(i * 2, i % 2 ? 0.696 : 1.109, 0.33),
      c = point(i * 2 + 1, 0.375, 0.208);
    for (const s of SIDES) {
      const darkSide = i > 3 === s > 0;
      const p0 = g.vertex([0, 0, r * 0.603], darkSide ? gold : 0xffffae);
      const p1 = g.vertex(s < 0 ? b : c, darkSide ? 0xe9830b : goldEdge);
      const p2 = g.vertex(s < 0 ? a : b, darkSide ? 0xb9650c : gold);
      g.tri(p0, p1, p2);
    }
  }
  g.orb([0, r * 1.054, 0], [r * 0.187, r * 0.226, r * 0.154], gold, 8, 5);
  g.finish = previous;
}

export function buckle(g: Surface, w = 0.073, h = 0.055) {
  const previous = g.finish;
  g.finish = METAL;
  g.case([0, 0, 0], [w, h, 0.012], 0.008, 0xeeb569);
  g.finish = LEATHER;
  g.case([0, 0, 0.007], [w - 0.017, h - 0.014, 0.01], 0.005, 0x4b271a);
  g.finish = METAL;
  g.case([w * 0.26, 0, 0.013], [w * 0.55, 0.007, 0.007], 0.003, 0xf9c677, 1);
  g.finish = previous;
}
export function pocket(g: Surface, w: number, h: number, color: number, edge: number) {
  const prev = g.finish;
  g.finish = FABRIC;
  g.case([0, 0, 0], [w, h, 0.027], 0.014, edge);
  g.case([0, 0, 0.009], [w - 0.009, h - 0.008, 0.029], 0.013, color);
  g.case([0, h * 0.273, 0.024], [w + 0.008, h * 0.354, 0.017], 0.009, edge);
  g.case([0, h * 0.315, 0.026], [w + 0.007, h * 0.324, 0.02], 0.009, stain(color, 1.12));
  if (g.detail) {
    g.sweep(
      [
        [-w * 0.383, h * 0.068, 0.024],
        [-w * 0.39, -h * 0.31, 0.024],
        [-w * 0.321, -h * 0.4, 0.024],
        [w * 0.33, -h * 0.4, 0.024],
        [w * 0.39, -h * 0.31, 0.024],
        [w * 0.39, h * 0.07, 0.024],
      ],
      0.0018,
      blend(color, 0xffddaf, 0.43),
      4,
      1,
    );
  }
  g.finish = METAL;
  g.orb([0, h * 0.275, 0.036], [0.012, 0.011, 0.005], gold, 8, 5);
  g.finish = prev;
}

export function costume(g: Surface, id: number) {
  const c = designs[id];
  const broad = c.breadth;
  const hip = 0.213 * broad;
  const marine = id === Marine,
    green = id === Roy,
    orange = id === Luna;
  g.bone = J.Spine;
  g.finish = SKIN;
  g.loft(
    [
      [0.894, 0.098, 0.093],
      [0.96, 0.094, 0.09],
      [1.05, 0.116, 0.107],
    ],
    blend(c.tone, c.shade, 0.36),
    16,
  );
  const cloth = green ? 0xb5c591 : id === Kai ? ivory : c.coat;
  // A shaped base garment weighted into the belt. Collar and shoulders are outer layers.
  g.finish = FABRIC;
  g.loft(
    [
      [0.585, 0.18 * broad, 0.139],
      [0.62, hip, 0.15],
      [0.665, 0.213 * broad, 0.155],
      [0.738, 0.2 * broad, 0.156, 0, 0.004],
      [0.838, 0.208 * broad, 0.15, 0, 0.01],
      [0.88, 0.22 * broad, 0.141],
      [0.916, 0.185 * broad, 0.131, 0, -0.011],
      [0.951, 0.121, 0.108, 0, -0.013],
      [0.958, 0.089, 0.093, 0, -0.009],
    ],
    (u, v) => stain(cloth, 0.8 + 0.26 * Math.sin(Math.PI * v) - 0.14 * Math.cos(u * TAU * 5) ** 18),
    24,
    [
      J.Pelvis,
      [J.Pelvis, J.Spine, 0.23],
      [J.Pelvis, J.Spine, 0.76],
      J.Spine,
      J.Spine,
      J.Spine,
      J.Spine,
      J.Spine,
      J.Spine,
    ],
  );
  if (!orange && !marine) {
    // Separate open vest, with a seam at the back and a generous rolled lower edge.
    for (const sign of SIDES) {
      const arc = (u: number, v: number, offset = 0): V => {
        const t = sign > 0 ? u : 1 - u;
        const f = green
          ? 0.154 + v * 0.058 + 0.131 * smooth((v - 0.711) * 3.48)
          : 0.369 + v * 0.107 + 0.104 * Math.sin(v * Math.PI);
        const a = sign * mix(f, 3.144, t);
        const width =
          broad * (0.247 - 0.014 * v - 0.017 * Math.sin(v * 3.14) - 0.072 * smooth((v - 0.81) * 5)) + offset;
        return [
          width * Math.sin(a),
          0.571 + v * 0.384 + 0.013 * Math.cos(a * 3) * (0.5 - v),
          (0.184 - 0.062 * v ** 6 + offset) * Math.cos(a),
        ];
      };
      g.patch(
        14,
        11,
        arc,
        (u, v) => {
          const t = sign > 0 ? u : 1 - u;
          return blend(c.welt, c.coat, Math.min(1, t * 22, smooth(v * 13)) * 0.98);
        },
        false,
        (_, v) => (v < 0.27 ? [J.Pelvis, J.Spine, 0.08 + v * 3.4] : J.Spine),
      );
      const inner = sign > 0 ? 0 : 1;
      g.sweep(
        Array.from({ length: 11 }, (_, j) => arc(inner, j / 10)),
        0.01,
        c.coat,
        6,
        1,
      );
      if (g.detail)
        for (let i = 0; i < 22; i++) {
          const u = sign > 0 ? 0.015 : 0.985;
          g.sweep(
            [arc(u, 0.017 + i * 0.044, 0.002), arc(u, 0.043 + i * 0.044, 0.002)],
            0.00186,
            blend(c.welt, c.cuff, 0.31),
            4,
            1,
          );
        }
      g.bind(J.Pelvis, () => {
        g.sweep(
          Array.from({ length: 10 }, (_, j) => arc(j / 9, 0)),
          0.011,
          c.coat,
          6,
          1,
        );
      });
      g.at(
        [sign * (green ? 0.132 : 0.157) * broad, 0.689, green ? 0.168 : 0.151],
        [0, sign * 0.479, -sign * 0.093],
        () => {
          pocket(g, green ? 0.128 : 0.112, green ? 0.123 : 0.109, c.coat, c.welt);
        },
      );
    }
  }
  for (const a of SIDES) {
    if (marine) {
      const open: Knot[] = [
        [a * 0.037, 0.85, 0.158, 0.031, 0.022],
        [a * 0.069, 0.917, 0.133, 0.04, 0.031],
        [a * 0.173, 0.954, 0.064, 0.06, 0.069],
        [a * 0.184, 0.943, -0.057, 0.072, 0.089],
        [a * 0.11, 0.91, -0.139, 0.085, 0.087],
        [0, 0.875, -0.177, 0.073, 0.067],
      ];
      g.sweep(open, 0.046, (u) => (u < 0.37 ? c.trim : c.welt), 10, 3);
      g.sweep(
        [
          [a * 0.091, 0.914, 0.162],
          [a * 0.101, 0.867, 0.169],
          [a * 0.106, 0.812, 0.163],
        ],
        0.0049,
        ivory,
        6,
      );
      g.orb([a * 0.106, 0.809, 0.163], [0.006, 0.013, 0.007], c.trim, 8, 5);
    } else {
      const collarColor = green ? 0xdcdea0 : stain(c.coat, 1.22);
      g.sweep(
        [
          [0, 0.947, -0.102, 0.05, 0.025],
          [a * 0.097, 0.948, -0.075, 0.052, 0.023],
          [a * 0.123, 0.954, 0.038, 0.048, 0.033],
          [a * 0.092, 0.91, 0.119, 0.04, 0.019],
          [a * 0.065, 0.871, 0.169, 0.003, 0.01],
        ],
        0.033,
        collarColor,
        8,
        3,
      );
    }
    g.sweep(
      [
        [0, 0.854, 0.176],
        [a * 0.064, 0.891, 0.148],
        [a * 0.105, 0.943, 0.053],
        [a * 0.103, 0.967, -0.057],
      ],
      0.007,
      c.leather,
      6,
    );
  }
  if (marine) {
    g.sweep(
      [
        [0.011, 0.632, 0.155],
        [0.015, 0.75, 0.17],
        [0.021, 0.879, 0.154],
      ],
      0.0075,
      ivory,
      6,
    );
    g.sweep(
      [
        [-0.19, 0.723, 0.077, 0.003],
        [-0.118, 0.75, 0.14, 0.012],
        [-0.08, 0.741, 0.163, 0.012],
        [-0.075, 0.712, 0.158, 0.007],
        [-0.095, 0.72, 0.152, 0.002],
      ],
      0.008,
      c.trim,
      6,
      2,
    );
    g.sweep(
      [
        [-0.147, 0.713, 0.117, 0.002],
        [-0.114, 0.692, 0.142, 0.012],
        [-0.061, 0.698, 0.16, 0.009],
        [-0.041, 0.715, 0.162, 0.002],
      ],
      0.008,
      c.trim,
      6,
    );
  } else if (orange) {
    for (const a of SIDES)
      g.at([a * 0.106, 0.803, 0.135], [0, a * 0.399, -a * 0.048], () =>
        pocket(g, 0.109, 0.111, c.coat, c.welt),
      );
  }
  if (green)
    g.at([-0.106, 0.779, 0.168], [0, -0.6, -0.702], () => {
      g.orb([0, 0, 0.019], [0.018, 0.04, 0.009], 0xabc72a, 9, 5);
      g.sweep(
        [
          [0, -0.027, 0.028],
          [0.001, 0.021, 0.028],
        ],
        0.002,
        c.welt,
        5,
      );
    });
  g.bone = J.Compass;
  g.at([0, 0.813, 0.184], [-0.045, 0, -0.04], () => compass(g, 0.057));
  // Raised waisted shorts, belt and buckle. Leg sections continue on the thigh bones.
  g.bone = J.Pelvis;
  g.finish = FABRIC;
  g.loft(
    [
      [0.466, 0.147 * broad, 0.112],
      [0.483, 0.203 * broad, 0.128],
      [0.534, 0.222 * broad, 0.148],
      [0.614, hip, 0.145],
      [0.636, 0.181, 0.12],
    ],
    (_, v) => stain(c.trouser, 0.74 + v * 0.23),
    20,
  );
  g.finish = LEATHER;
  g.loft(
    [
      [0.568, hip, 0.142],
      [0.572, hip + 0.006, 0.158],
      [0.623, hip + 0.008, 0.161],
      [0.631, hip, 0.151],
    ],
    marine ? dark : brown,
    24,
  );
  for (const a of SIDES) {
    g.at([a * 0.118 * broad, 0.601, 0.141], [0, a * 0.397, 0], () => {
      g.case([0, 0, 0], [0.035, 0.082, 0.022], 0.005, c.trouser);
      g.case([0, 0.029, 0.012], [0.021, 0.004, 0.003], 0.001, stain(c.cuff, 1.15), 1);
    });
    if (!marine)
      for (let i = 0; i < 2; i++)
        g.orb([a * (0.064 + i * 0.017), 0.598, 0.158 - i * 0.005], [0.0051, 0.0051, 0.004], 0x341d19, 6, 4);
  }
  g.at([marine ? 0.068 : 0, 0.598, 0.162], [0, 0, 0], () => buckle(g, 0.089, 0.07));
  if (id === Kai || green) {
    g.bone = J.Pack;
    g.at([0, 0.766, -0.181], [0, Math.PI, 0], () => {
      g.finish = LEATHER;
      g.case([0, 0, 0.033], [0.412 * broad, 0.423, 0.2], 0.071, 0x915b31, 4);
      g.case([0, 0.091, 0.109], [0.423 * broad, 0.188, 0.078], 0.046, 0xb87a47, 4);
      g.case([0, 0.032, 0.148], [0.36 * broad, 0.018, 0.009], 0.005, 0xd79c61);
      for (const a of SIDES) {
        g.case([a * 0.109, 0.035, 0.144], [0.042, 0.257, 0.034], 0.009, 0x744021);
        g.at([a * 0.109, -0.017, 0.16], [0, 0, 0], () => buckle(g, 0.063, 0.052));
      }
      g.at([0, -0.109, 0.116], [0, 0, 0], () => pocket(g, 0.17, 0.119, 0x9d6137, 0x59361d));
      g.finish = FABRIC;
      const roll = green ? 0xac873d : 0xbe8d55;
      g.along([-0.268, 0.185, 0.049], [0.268, 0.185, 0.049], (length) => {
        g.loft(
          [
            [0, 0.066, 0.066],
            [0.011, 0.083, 0.083],
            [0.042, 0.085, 0.085],
            [0.174, 0.089, 0.089],
            [0.459, 0.088, 0.088],
            [length - 0.012, 0.084, 0.084],
            [length, 0.068, 0.068],
          ],
          roll,
          16,
        );
        for (const t of [0.095, 0.435])
          g.loft(
            [
              [t - 0.021, 0.087, 0.087],
              [t, 0.091, 0.091],
              [t + 0.021, 0.087, 0.087],
            ],
            brown,
            13,
          );
        for (const t of [-0.002, length + 0.002]) {
          const knots: Knot[] = Array.from({ length: 28 }, (_, i) => {
            const r = 0.054 - i * 0.0018;
            return [r * Math.cos(i * 0.483), t, r * Math.sin(i * 0.483)];
          });
          g.sweep(knots, 0.0069, 0x765028, 5, 1, [0, 1, 0]);
        }
      });
    });
    g.bone = J.Spine;
    for (const a of SIDES) {
      g.finish = LEATHER;
      g.sweep(
        [
          [a * 0.198, 0.683, -0.01, 0.023, 0.019],
          [a * 0.177, 0.756, 0.117, 0.032, 0.019],
          [a * 0.151, 0.861, 0.142, 0.036, 0.019],
          [a * 0.156, 0.934, 0.071, 0.033, 0.028],
          [a * 0.16, 0.942, -0.035, 0.037, 0.028],
          [a * 0.164, 0.899, -0.153, 0.032, 0.029],
        ],
        0.021,
        0x884727,
        8,
        3,
      );
      g.at([a * 0.152, 0.85, 0.157], [0, a * 0.296, a * 0.167], () => buckle(g, 0.074, 0.067));
    }
  }
  if (id === Kai || orange || marine) {
    g.bone = J.Satchel;
    g.at(
      marine ? [-0.092, 0.614, 0.155] : [-0.204, 0.529, 0.069],
      [0, marine ? -0.23 : -0.94, marine ? -0.144 : -0.191],
      () => {
        const w = marine ? 0.224 : 0.141;
        g.finish = LEATHER;
        g.case([0, 0, 0], [w, 0.151, 0.102], 0.037, c.leather);
        g.case([0, 0.03, 0.052], [w - 0.022, 0.074, 0.022], 0.018, marine ? c.coat : 0x9d5b33);
        g.case([0, 0.021, 0.064], [w - 0.037, 0.016, 0.012], 0.004, marine ? c.trim : brass);
        if (marine) g.case([-0.071, 0.003, 0.075], [0.014, 0.042, 0.012], 0.004, gold);
        else g.at([0, -0.009, 0.062], [0, 0, 0], () => buckle(g, 0.044, 0.034));
      },
    );
  }
  if (marine || orange) {
    g.bone = J.Satchel;
    g.at(marine ? [-0.236, 0.539, -0.016] : [-0.23, 0.518, -0.091], [0.12, -0.16, -0.28], () => {
      g.finish = METAL;
      const ink = orange ? gold : 0x13b9e7;
      g.loft(
        [
          [-0.108, 0.037, 0.037],
          [-0.1, 0.052, 0.052],
          [-0.077, 0.056, 0.056],
          [0.044, 0.056, 0.056],
          [0.069, 0.039, 0.039],
          [0.075, 0.024, 0.024],
          [0.115, 0.022, 0.022],
        ],
        (_, v) => (v > 0.76 ? dark : v < 0.18 ? 0x564035 : ink),
        14,
      );
      g.loft(
        [
          [0.043, 0.056, 0.056],
          [0.066, 0.056, 0.056],
          [0.072, 0.041, 0.041],
        ],
        orange ? brass : 0xe6e2cf,
        14,
      );
      if (orange)
        for (let j = 0; j < 6; j++) {
          const x = 0.056 * Math.cos((j * Math.PI) / 3),
            z = 0.056 * Math.sin((j * Math.PI) / 3);
          g.sweep(
            [
              [x, 0.05, z],
              [x, -0.087, z],
            ],
            0.004,
            0x985220,
            5,
            1,
          );
        }
    });
  }
  if (orange) {
    g.bone = J.Pelvis;
    for (let i = 0; i < 2; i++) {
      const rope: Knot[] = Array.from({ length: 19 }, (_, j) => [
        0.18 + 0.041 * Math.cos((j * TAU) / 18),
        0.512 + 0.084 * Math.sin((j * TAU) / 18),
        0.136 + i * 0.015,
      ]);
      g.sweep(rope, 0.01, ivory, 6, 1);
    }
    g.case([0.181, 0.587, 0.147], [0.034, 0.062, 0.055], 0.014, brown);
  }
  if (green) {
    g.bone = J.Pelvis;
    for (const a of SIDES)
      g.at([0.085, 0.521, 0.171], [0.19, 0.15, a * 0.48], () => {
        g.orb([0, 0, 0], [0.025, 0.052, 0.012], 0x83b92a, 9, 6);
        g.sweep(
          [
            [0, 0.051, 0.016],
            [0.001, -0.035, 0.014],
          ],
          0.0025,
          0xc1d963,
          5,
        );
      });
  }
}
