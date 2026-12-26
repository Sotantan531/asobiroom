import {
  J,
  Kai,
  Luna,
  Marine,
  Roy,
  brass,
  brown,
  dark,
  designs,
  digit,
  gold,
  ivory,
  joints,
  legsAndArms,
  thumb,
} from './design';
import { SIDES, ENAMEL, FABRIC, LEATHER, METAL, SKIN, Surface, TAU, blend, signed, stain } from './geometry';
import type { Knot } from './geometry';
import { pocket } from './costume';

function boot(g: Surface, id: number) {
  const c = designs[id];
  const sea = id === Marine,
    sun = id === Luna,
    olive = id === Roy;
  const toe = sun ? ivory : olive ? 0x715935 : sea ? 0x1457bf : 0xdf3028;
  const trim = sea ? 0x3bc3ef : sun ? 0xffbe21 : olive ? 0xe9be48 : 0xf45a41;
  const body = olive ? 0x596230 : sea ? 0x1553b7 : sun ? 0xf7d981 : 0xbc2122;
  const laces = sun ? 0xffae13 : olive ? 0xf4c229 : ivory;
  // Tread blocks and a rounded last, broader at the toe.
  g.finish = LEATHER;
  const tread = [
    [-0.11, 0.117],
    [0.012, 0.146],
    [0.111, 0.15],
    [0.213, 0.158],
    [0.297, 0.119],
  ];
  for (const [i, [z, w]] of tread.entries()) {
    if (g.detail)
      for (const k of [-1, 0, 1]) {
        g.at([k * w * 0.68, 0.026, z - (i === 4 ? 0.028 * k * k : 0)], [0, k * 0.161, 0], () => {
          g.case([0, 0, 0], [w * 0.585, 0.051, i > 3 ? 0.072 : 0.091], 0.011, c.rubber, 2);
        });
      }
    else g.case([0, 0.024, z], [w * 2, 0.047, i > 3 ? 0.069 : 0.081], 0.009, c.rubber, 2);
  }
  g.loft(
    [
      [0.023, 0.153, 0.239, 0, 0.089, 0.72],
      [0.033, 0.169, 0.25, 0, 0.092, 0.702],
      [0.049, 0.171, 0.256, 0, 0.094, 0.69],
      [0.062, 0.168, 0.252, 0, 0.094, 0.678],
    ],
    c.rubber,
    20,
  );
  g.loft(
    [
      [0.045, 0.166, 0.251, 0, 0.093, 0.706],
      [0.057, 0.174, 0.258, 0, 0.093, 0.71],
      [0.085, 0.175, 0.257, 0, 0.093, 0.718],
      [0.099, 0.171, 0.251, 0, 0.094, 0.73],
      [0.11, 0.162, 0.243, 0, 0.092, 0.76],
    ],
    (_, v) => blend(c.sole, 0xac7558, 0.27 * (1 - v)),
    20,
  );
  g.finish = FABRIC;
  g.loft(
    [
      [0.087, 0.161, 0.239, 0, 0.093, 0.766],
      [0.125, 0.166, 0.24, 0, 0.095, 0.75],
      [0.158, 0.164, 0.226, 0, 0.089, 0.75],
      [0.198, 0.145, 0.211, 0, 0.078, 0.86],
      [0.217, 0.139, 0.179, 0, 0.053, 0.88],
      [0.247, 0.134, 0.149, 0, 0.026, 0.9],
      [0.283, 0.126, 0.119, 0, 0.001],
    ],
    (u, v) => stain(body, 0.76 + 0.19 * v + 0.09 * Math.sin(4 * TAU * u)),
    18,
  );
  // Continuous lower toe panels seat into the sole and slope across the vamp.
  g.loft(
    [
      [0.083, 0.136, 0.09, 0, 0.215, 0.771],
      [0.099, 0.154, 0.116, 0, 0.215, 0.779],
      [0.119, 0.163, 0.123, 0, 0.214, 0.75],
      [0.147, 0.165, 0.121, 0, 0.21, 0.77],
      [0.177, 0.156, 0.117, 0, 0.204, 0.799],
      [0.204, 0.139, 0.109, 0, 0.188, 0.822],
      [0.217, 0.104, 0.092, 0, 0.185, 0.889],
      [0.221, 0.054, 0.061, 0, 0.181, 0.953],
    ],
    (_u, v) => stain(toe, 0.755 + 0.282 * v),
    22,
  );
  if (g.detail) {
    const knot = (t: number, y: number): Knot => [
      0.17 * signed(Math.sin(t), 0.715),
      y,
      0.094 + 0.255 * signed(Math.cos(t), 0.714),
    ];
    g.sweep(
      Array.from({ length: 29 }, (_, i) => knot((i * TAU) / 28, 0.053)),
      0.004,
      c.sole,
      5,
      1,
      [0, 1, 0],
    );
    for (let i = 0; i < 13; i++) {
      const a = (i - 6) * 0.143;
      const stitch = (n: number): Knot => [
        0.161 * signed(Math.sin(n), 0.764),
        0.14,
        0.21 + 0.127 * signed(Math.cos(n), 0.773),
      ];
      g.sweep([stitch(a), stitch(a + 0.086)], 0.0019, blend(toe, c.sole, 0.425), 4, 1, [0, 1, 0]);
    }
  }
  g.finish = LEATHER;
  for (const a of SIDES) {
    g.sweep(
      [
        [a * 0.12, 0.144, -0.074, 0.017, 0.015],
        [a * 0.153, 0.153, 0.018, 0.043, 0.014],
        [a * 0.164, 0.169, 0.095, 0.032, 0.015],
        [a * 0.135, 0.204, 0.173, 0.031, 0.016],
        [a * 0.091, 0.224, 0.232, 0.006, 0.004],
      ],
      0.01,
      sea ? 0x52ceff : trim,
      7,
      2,
      [a, 0, 0],
    );
    g.sweep(
      [
        [a * 0.123, 0.253, -0.074, 0.022, 0.008],
        [a * 0.144, 0.187, -0.033, 0.028, 0.012],
        [a * 0.153, 0.118, 0.032, 0.023, 0.013],
      ],
      0.01,
      body,
      7,
      2,
      [a, 0, 0],
    );
  }
  g.finish = FABRIC;
  g.loft(
    [
      [0.222, 0.126, 0.127],
      [0.24, 0.143, 0.132],
      [0.27, 0.142, 0.135],
      [0.292, 0.133, 0.128],
      [0.303, 0.103, 0.105],
    ],
    (_, v) => blend(c.welt, body, v),
    16,
  );
  g.at([0, 0.247, 0.121], [0.211, 0, 0], () => {
    g.case([0, 0, 0], [0.156, 0.128, 0.081], 0.031, body);
    g.case([0, 0.027, 0.044], [0.079, 0.036, 0.015], 0.007, trim);
  });
  g.finish = LEATHER;
  for (const a of SIDES) {
    const tongue: Knot[] = [
      [a * 0.086, 0.267, 0.074, 0.026, 0.021],
      [a * 0.104, 0.252, 0.136, 0.026, 0.019],
      [a * 0.124, 0.216, 0.188, 0.024, 0.02],
      [a * 0.132, 0.184, 0.232, 0.016, 0.017],
    ];
    g.sweep(tongue, 0.01, body, 8);
  }
  g.finish = FABRIC;
  for (let i = 0; i < 3; i++) {
    const h = 0.282 - i * 0.026;
    const z = 0.162 + i * 0.039;
    const w = 0.095 + i * 0.011;
    g.sweep(
      [
        [-w, h - 0.013, z],
        [-w * 0.4, h + 0.011, z + 0.026],
        [w * 0.3, h + 0.004, z + 0.026],
        [w, h - 0.018, z],
      ],
      0.0098,
      laces,
      7,
      2,
    );
    if (g.detail) for (const a of SIDES) g.orb([a * w, h - 0.018, z], [0.015, 0.012, 0.016], brass, 7, 4);
  }
  for (const a of SIDES) {
    g.sweep(
      [
        [0, 0.279, 0.155],
        [a * 0.06, 0.305, 0.147],
        [a * 0.091, 0.298, 0.17],
        [a * 0.081, 0.284, 0.18],
        [0, 0.276, 0.179],
        [a * 0.061, 0.254, 0.211],
      ],
      0.0092,
      laces,
      6,
    );
  }
  g.orb([0, 0.278, 0.179], [0.023, 0.018, 0.019], laces, 8, 5);
}

/** Palm and individually weighted proximal and distal phalanges. In bind pose the
 * palm faces +Z, digits point down the -Y axis. Their bend and spread are animated. */
function hand(g: Surface, id: number, sign: number) {
  const c = designs[id],
    gloves = id === Luna;
  g.finish = gloves ? LEATHER : SKIN;
  const palm = gloves ? brown : c.tone;
  g.loft(
    [
      [-0.089, 0.043, 0.028, 0, -0.001, 0.88],
      [-0.078, 0.064, 0.041, 0, -0.002, 0.83],
      [-0.051, 0.069, 0.047],
      [-0.023, 0.068, 0.051],
      [0.004, 0.059, 0.05],
      [0.031, 0.052, 0.048],
    ],
    (_, v) => stain(palm, 0.93 + 0.08 * Math.sin(Math.PI * v)),
    14,
  );
  if (gloves) {
    g.loft(
      [
        [-0.013, 0.068, 0.057],
        [0.009, 0.071, 0.061],
        [0.018, 0.07, 0.061],
        [0.029, 0.063, 0.057],
      ],
      0x5d301f,
      14,
    );
    g.case([0, -0.031, -0.046], [0.071, 0.038, 0.009], 0.009, c.leather);
    for (const a of SIDES) g.orb([a * 0.026, -0.031, -0.052], [0.005, 0.006, 0.005], brass, 6, 4);
  }
  const parent = g.bone as number;
  for (let i = 0; i < 4; i++) {
    const { x, y, bone, length: h } = digit(sign, i);
    const r = i === 3 ? 0.0185 : 0.0215;
    g.at([x, y, -0.008], [0, 0, 0], () => {
      const tip = bone + 1;
      g.loft(
        [
          [-h, r * 0.16, r * 0.16],
          [-h + 0.003, r * 0.54, r * 0.54],
          [-h + 0.011, r * 0.909, r * 0.907],
          [-h * 0.72, r, r],
          [-h * 0.58, r * 0.977, r],
          [-h * 0.488, r * 0.991, r],
          [-h * 0.411, r * 0.975, r * 0.98],
          [-h * 0.23, r, r],
          [0, r, r],
          [0.017, r * 0.9, r * 0.88],
        ],
        (_, v) => (gloves && v > 0.63 ? c.leather : blend(c.tone, c.blush, 0.164 * (1 - v))),
        9,
        [
          tip,
          tip,
          tip,
          tip,
          [tip, bone, 0.12],
          [tip, bone, 0.51],
          [tip, bone, 0.9],
          bone,
          [bone, parent, 0.17],
          parent,
        ],
      );
    });
  }
  // A padded thenar base stays seated in the palm as the two thumb
  // segments oppose the fingers. The ends of Luna's half gloves stay open.
  const { base, tip, bone } = thumb(sign);
  g.along(base, tip, (l) => {
    g.loft(
      [
        [-0.021, 0.012, 0.012],
        [-0.009, 0.027, 0.026],
        [0.005, 0.035, 0.032],
        [0.023, 0.034, 0.033],
        [0.041, 0.029, 0.028],
        [l - 0.009, 0.0265, 0.026],
        [l, 0.0275, 0.027],
        [l + 0.01, 0.026, 0.025],
        [l + 0.021, 0.025, 0.024],
        [l + 0.034, 0.023, 0.022],
        [l + 0.043, 0.018, 0.017],
        [l + 0.05, 0.01, 0.01],
        [l + 0.052, 0.002, 0.002],
      ],
      (_, v) => (gloves && v < 0.51 ? c.leather : blend(c.tone, c.blush, 0.14 * v)),
      11,
      [
        parent,
        [parent, bone, 0.23],
        [parent, bone, 0.61],
        bone,
        bone,
        [bone, bone + 1, 0.11],
        [bone, bone + 1, 0.49],
        [bone, bone + 1, 0.89],
        bone + 1,
        bone + 1,
        bone + 1,
        bone + 1,
        bone + 1,
      ],
    );
  });
}

function chart(g: Surface) {
  g.bone = J.Chart;
  g.finish = FABRIC;
  g.at(joints[J.Chart][1], [0, 0, 0], () => {
    const h = 0.316;
    g.loft(
      [
        [-h * 0.5, 0.034, 0.034],
        [-h * 0.5 + 0.005, 0.042, 0.042],
        [-h * 0.5 + 0.019, 0.041, 0.041],
        [0.065, 0.039, 0.039],
        [h * 0.5 - 0.012, 0.043, 0.043],
        [h * 0.5, 0.039, 0.039],
      ],
      (u, v) => stain(0xffd294, 0.85 + 0.14 * Math.sin(v * Math.PI) - 0.089 * Math.sin(u * TAU * 5)),
      18,
    );
    for (const a of SIDES) {
      const start = a * (h * 0.5 + 0.001);
      const path: Knot[] = Array.from({ length: 30 }, (_, j) => {
        const r = 0.034 - j * 0.00105;
        return [Math.cos(j * 0.544) * r, start, Math.sin(j * 0.544) * r];
      });
      g.sweep(path, 0.0037, 0xb97a35, 5, 1, [0, 1, 0]);
    }
    g.sweep(
      [
        [0, -0.157, 0.04],
        [0.006, 0, 0.039],
        [0.016, 0.156, 0.038],
      ],
      0.0037,
      0xb6773b,
      6,
    );
    g.loft(
      [
        [-0.022, 0.042, 0.042],
        [0.013, 0.042, 0.042],
      ],
      brown,
      14,
    );
    g.loft(
      [
        [-0.021, 0.043, 0.043],
        [-0.015, 0.043, 0.043],
      ],
      brass,
      14,
    );
  });
}

export function limbs(g: Surface, id: number) {
  const c = designs[id],
    male = id === Kai || id === Roy,
    wide = id === Roy,
    sea = id === Marine,
    sun = id === Luna;
  if (wide) chart(g);
  for (const { s, thigh, knee, shoe, upper, elbow, hand: handBone } of legsAndArms) {
    const span = c.size;
    // Skin and cuffs are weighted across joints, accessories follow one bone.
    g.bone = thigh;
    g.finish = SKIN;
    g.loft(
      [
        [0.235, 0.063, 0.073, s * 0.178],
        [0.304, 0.076, 0.088, s * 0.162, 0.005],
        [0.363, 0.083 * span, 0.092, s * 0.155, 0.014],
        [0.399, 0.09 * span, 0.097, s * 0.148, 0.02],
        [0.454, 0.099 * span, 0.105, s * 0.139, 0.013],
        [0.529, 0.088, 0.099, s * 0.121],
      ],
      (_, v) => blend(c.shade, c.tone, 1 - 0.32 * Math.abs(v * 2 - 1)),
      13,
      [knee, knee, [knee, thigh, 0.22], [knee, thigh, 0.77], thigh, thigh],
    );
    const hem = wide ? 0.359 : male ? 0.376 : 0.454;
    const r = wide ? 0.147 : male ? 0.136 : 0.117;
    g.finish = FABRIC;
    g.loft(
      [
        [hem + 0.002, r * 0.916, r * 0.94, s * 0.151, 0.017],
        [hem + 0.043, r, r * 1.031, s * 0.143, 0.021],
        [hem + 0.082, r * 0.941, r, s * 0.126, 0.019],
        [0.551, r * 0.94, r * 1.019, s * 0.117, 0.008],
        [0.595, r * 0.819, r * 0.955, s * 0.106, 0],
      ],
      (u, v) => stain(c.trouser, 0.841 + 0.18 * Math.sin(TAU * (u - 0.056)) + 0.12 * v),
      14,
      [thigh, thigh, [thigh, J.Pelvis, 0.17], [thigh, J.Pelvis, 0.56], J.Pelvis],
    );
    g.at([0.147 * s, hem + 0.012, 0.019], [0, 0, 0.111 * s], () => {
      g.loft(
        [
          [-0.018, r * 0.98, r * 0.971],
          [-0.009, r * 1.04, r * 1.036],
          [0.014, r * 1.04, r * 1.036],
          [0.022, r, r * 0.98],
        ],
        c.cuff,
        14,
      );
    });
    if (male)
      g.at([s * (wide ? 0.269 : 0.245), hem + 0.083, 0.068], [0, s * 1.131, 0], () => {
        pocket(g, 0.083, 0.074, c.trouser, c.welt);
      });
    g.bone = knee;
    const sock = male ? 0.331 : 0.346;
    g.loft(
      [
        [0.229, 0.081, 0.095, s * 0.181],
        [0.277, 0.092, 0.097, s * 0.168],
        [sock - 0.025, 0.101, 0.109, s * 0.167, 0.008],
        [sock - 0.011, 0.102, 0.108, s * 0.164, 0.012],
        [sock, 0.094, 0.103, s * 0.161, 0.011],
      ],
      (u, v) => stain(wide ? 0x546637 : ivory, (0.84 + 0.147 * Math.cos(TAU * u * 12)) * (0.79 + v * 0.24)),
      24,
      [shoe, [shoe, knee, 0.53], [shoe, knee, 0.86], knee, knee],
    );
    g.bone = shoe;
    g.at([s * 0.181, 0, 0], [0, s * 0.135, 0], () => boot(g, id));
    g.bone = upper;
    g.finish = SKIN;
    const a = joints[upper][1],
      b = joints[elbow][1],
      d = joints[handBone][1];
    g.loft(
      [
        [0.534, 0.033, 0.033, s * 0.308, 0.05],
        [0.552, 0.051, 0.049, s * 0.305, 0.046],
        [0.587, 0.061, 0.06, s * 0.297, 0.038],
        [0.645, 0.076 * span, 0.075 * span, s * 0.286, 0.024],
        [0.682, 0.081 * span, 0.082 * span, s * 0.28, 0.018],
        [0.706, 0.082 * span, 0.084 * span, s * 0.274, 0.013],
        [0.728, 0.079 * span, 0.08 * span, s * 0.265, 0.01],
        [0.757, 0.074 * span, 0.074 * span, s * 0.253, 0.008],
        [0.808, 0.078 * span, 0.075 * span, s * 0.236, 0.006],
        [0.863, 0.077, 0.074, s * 0.21],
        [0.901, 0.066, 0.063, s * 0.199],
        [0.925, 0.035, 0.043, s * 0.197],
      ],
      (_, v) => blend(c.shade, c.tone, 0.96 - 0.235 * Math.abs(2 * v - 1)),
      16,
      [
        elbow,
        elbow,
        elbow,
        elbow,
        [upper, elbow, 0.81],
        [upper, elbow, 0.51],
        [upper, elbow, 0.212],
        [upper, elbow, 0.056],
        upper,
        upper,
        upper,
        upper,
      ],
    );
    g.finish = FABRIC;
    g.along(a, b, () => {
      const cloth = wide ? 0xc7d69f : c.coat;
      const sleeve = sea ? 0.029 : wide ? 0.17 : 0.141;
      g.loft(
        [
          [-0.044, 0.039, 0.055],
          [-0.028, 0.075, 0.079],
          [0.005, 0.091 * span, 0.094 * span],
          [sleeve, 0.094 * span, 0.09 * span],
          [sleeve + 0.006, 0.082 * span, 0.079 * span],
        ],
        cloth,
        14,
      );
      g.loft(
        [
          [sleeve - 0.027, 0.093 * span, 0.09 * span],
          [sleeve - 0.019, 0.099 * span, 0.096 * span],
          [sleeve, 0.096 * span, 0.096 * span],
          [sleeve + 0.003, 0.09, 0.09],
        ],
        wide ? 0xe3dfa7 : sea ? c.trim : blend(c.coat, c.trim, 0.4),
        13,
      );
    });
    g.bone = elbow;
    g.along(b, d, (length) => {
      const ink = wide ? 0xf4bc59 : sea ? 0x145b94 : id === Kai && s < 0 ? 0xd6251c : sun ? brown : dark;
      g.finish = id === Kai && s < 0 ? FABRIC : LEATHER;
      if (s < 0 || !wide) {
        const start = length - 0.047;
        g.loft(
          [
            [start - 0.017, 0.069, 0.069],
            [start - 0.012, 0.079, 0.079],
            [start + 0.029, 0.079, 0.079],
            [start + 0.041, 0.065, 0.065],
          ],
          ink,
          13,
        );
        g.loft(
          [
            [start - 0.008, 0.08, 0.08],
            [start + 0.001, 0.08, 0.08],
          ],
          sea ? c.trim : wide ? gold : stain(ink, 1.3),
          13,
        );
        if (sea && s < 0)
          for (let i = 0; i < 11; i++) {
            const theta = (i * TAU) / 11;
            g.orb(
              [0.073 * Math.sin(theta), start - 0.01, 0.073 * Math.cos(theta)],
              [0.012, 0.015, 0.014],
              i % 3 === 0 ? ivory : c.trim,
              7,
              4,
            );
          }
        if (wide)
          for (let i = 0; i < 2; i++) {
            const cords: Knot[] = Array.from({ length: 19 }, (_, j) => {
              const t = (j * TAU) / 18;
              return [
                0.077 * Math.cos(t),
                start + 0.011 + 0.012 * Math.cos(t * 6 + i * Math.PI),
                0.077 * Math.sin(t),
              ];
            });
            g.sweep(cords, 0.006, ivory, 5, 1, [0, 1, 0]);
          }
      }
    });
    if (s > 0 && (sea || id === Kai)) {
      g.finish = ENAMEL;
      g.at([s * 0.338, 0.622, 0.093], [0.184, 0.397, 0], () => {
        g.orb([0, 0, 0], [0.047, 0.048, 0.026], dark, 11, 7);
        g.orb([0, 0, 0.019], [0.037, 0.038, 0.008], 0x46505e, 14, 8);
        g.sweep(
          [
            [-0.021, 0.011, 0.027],
            [0.001, -0.001, 0.029],
            [0.006, -0.012, 0.027],
          ],
          0.0036,
          0xe1e9f5,
          5,
        );
        if (g.detail)
          for (let i = 0; i < 12; i++)
            g.orb(
              [0.029 * Math.sin((i * TAU) / 12), 0.029 * Math.cos((i * TAU) / 12), 0.026],
              [0.0029, 0.0029, 0.0016],
              ivory,
              5,
              4,
            );
      });
    }
    if (sea) {
      g.bone = J.Head;
      g.finish = METAL;
      g.at([s * 0.273, 1.065, 0.227], [0.08, s * 0.222, 0], () => {
        g.sweep(
          Array.from({ length: 17 }, (_, i) => [
            0.032 * Math.sin((TAU * i) / 16),
            0.039 * Math.cos((TAU * i) / 16),
            0,
          ]),
          0.009,
          gold,
          7,
          1,
        );
        g.orb([0, 0.043, 0], [0.014, 0.016, 0.012], gold, 7, 4);
      });
    }
    g.bone = handBone;
    g.at(d, [0, 0, 0], () => hand(g, id, s));
  }
}
