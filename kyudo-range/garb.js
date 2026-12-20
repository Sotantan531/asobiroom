// The player and competitors share the same skeleton. Build the silhouettes
// twice, with finer tailoring on the foreground archer. Dimensions in metres.
import { T, Batch, TAU } from './engine.js?v=20261220';

// Horizontal patterns [height, depth, width, offset X, offset Z] in local space.
// Cosine pleats run down the fabric, including the folded edge at the hem.
function knit(rows, n, folds = 0) {
  const p = [],
    uv = [],
    index = [];
  for (let i = 0; i < rows.length; i++) {
    const [y, x, z, dx = 0, dz = 0] = rows[i];
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU,
        k = 1 + folds * Math.cos((n / 4) * a);
      p.push(dx + x * Math.cos(a) * k, y, dz + z * Math.sin(a) * k);
      uv.push(j / n, i / (rows.length - 1));
      if (i) {
        const l = (i - 1) * n + j,
          r = (i - 1) * n + ((j + 1) % n);
        index.push(l, l + n, r, r, l + n, r + n);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const skin = 0xe6ac81,
  gold = 0xd8ad67,
  glove = 0xb4793d,
  ink = 0x192236,
  shadow = 0x9e6751;
export function tailor(detail) {
  const mid = detail ? 20 : 9,
    sheet = detail ? 16 : 8;
  const oval = new T.SphereGeometry(1, detail ? 14 : 7, detail ? 9 : 5);
  const ball = (part, color, pos, size, rotation) => part.add(oval, color, pos, rotation, size);
  const top = new Batch(),
    inner = new Batch(),
    pants = new Batch(),
    neck = new Batch();
  // The lapels cross right under left. Both sides continue around the neck.
  top.add(
    knit(
      [
        [0.878, 0.087, 0.11, 0, -0.027],
        [0.96, 0.122, 0.132, 0, -0.021],
        [0.985, 0.125, 0.137, 0, -0.013],
        [1.025, 0.136, 0.165, 0, -0.009],
        [1.08, 0.132, 0.18],
        [1.21, 0.139, 0.193, -0.006],
        [1.32, 0.13, 0.219],
        [1.386, 0.111, 0.22],
        [1.43, 0.079, 0.164],
        [1.459, 0.062, 0.069],
      ],
      detail ? 28 : 12,
      0.02,
    ),
  );
  for (const s of [-1, 1]) {
    const a = s === 1 ? 0.012 : 0;
    inner.tube(
      0xe9eef7,
      [
        [0.063, 1.461, 0],
        [-0.006, 1.465, s * 0.09],
        [-0.108, 1.385, s * 0.079],
        [-0.143, 1.292, s * 0.012],
      ],
      0.018,
      6,
      detail ? 12 : 5,
    );
    top.tube(
      s === 1 ? 0xf8fcff : 0xd3d8e0,
      [
        [0.075, 1.442, 0],
        [-0.018, 1.444, s * 0.117],
        [-0.104, 1.366, s * 0.12],
        [-0.136 - a, 1.222, s * 0.017],
        s === 1 ? [-0.104, 1.105, -0.085] : [-0.076, 1.176, -0.039],
      ],
      0.024,
      6,
      detail ? 14 : 6,
    );
  }
  if (detail) {
    top.tube(
      0xb3bbc2,
      [
        [-0.083, 1.395, 0.128],
        [-0.14, 1.31, 0.088],
        [-0.166, 1.223, 0.035],
        [-0.118, 1.116, -0.083],
        [-0.077, 1.055, -0.092],
      ],
      0.004,
      5,
      15,
    );
    for (const side of [1, -1]) {
      top.tube(
        0xc5cbd2,
        [
          [0.104, 1.28, side * 0.02],
          [0.115, 1.23, side * 0.065],
          [0.081, 1.05, side * 0.117],
          [0.099, 0.98, side * 0.071],
        ],
        0.009,
        6,
        12,
      );
    }
  }
  neck.add(
    knit(
      [
        [1.356, 0.082, 0.093],
        [1.46, 0.061, 0.059, 0.023, 0.002],
        [1.54, 0.055, 0.051, 0.036, 0.004],
        [1.6, 0.049, 0.049, 0.039, 0.002],
      ],
      mid,
    ),
    skin,
  );
  // Pleated, flared hakama with a separate stiffened back, ties and split tabi.
  pants.add(
    knit(
      [
        [0.091, 0.128, 0.332],
        [0.083, 0.16, 0.36],
        [0.092, 0.166, 0.374],
        [0.18, 0.162, 0.36],
        [0.44, 0.159, 0.297],
        [0.704, 0.155, 0.244],
        [0.84, 0.159, 0.197],
        [0.94, 0.137, 0.173],
        [1, 0.113, 0.149],
      ],
      detail ? 48 : 24,
      0.055,
    ),
  );
  pants.add(
    knit(
      [
        [0.872, 0.153, 0.198],
        [0.899, 0.153, 0.194],
        [0.932, 0.151, 0.19],
        [0.948, 0.142, 0.183],
        [0.962, 0.113, 0.143],
      ],
      mid,
    ),
    0xc5ccd5,
  );
  if (detail) {
    pants.add(
      knit(
        [
          [0.932, 0.157, 0.2],
          [0.992, 0.158, 0.198],
          [1.002, 0.119, 0.162],
        ],
        24,
      ),
      0xfaffff,
    );
    pants.plate(
      0xe9edff,
      [0.135, 0.91, 0],
      [
        [-0.127, 0],
        [0.127, 0],
        [0.105, 0.105],
        [-0.105, 0.105],
      ],
      0.012,
      0.003,
      [0, Math.PI / 2, 0],
    );
    for (const s of [-1, 1]) {
      ball(pants, 0xd5dce6, [-0.154, 0.915, 0.047 * s], [0.03, 0.017, 0.065], [s * 0.19, 0, 0]);
      pants.tube(
        0xc8cfe4,
        [
          [-0.161, 0.927, 0],
          [-0.172, 0.887, 0.019 * s],
          [-0.165, 0.814, 0.049 * s],
        ],
        0.013,
        5,
        6,
      );
    }
  }
  const foot = new Batch();
  ball(foot, 0xf9f4e6, [-0.036, 0.047, 0], [0.134, 0.046, 0.056]);
  foot.add(
    knit(
      [
        [0.033, 0.084, 0.055],
        [0.073, 0.078, 0.057],
        [0.111, 0.05, 0.044],
        [0.195, 0.048, 0.044],
      ],
      sheet,
    ),
    0xfffbee,
  );
  if (detail) {
    ball(foot, 0xe3dbca, [-0.15, 0.033, 0.002], [0.039, 0.027, 0.054]);
    foot.tube(
      0xb9b6b4,
      [
        [-0.12, 0.066, 0.014],
        [-0.16, 0.061, 0.014],
        [-0.18, 0.043, 0.014],
      ],
      0.002,
      4,
      5,
    );
  }
  // The competition patch sits on the right thigh, with an inset white border.
  const patch = new Batch(),
    patchRim = new Batch();
  patch.plate(
    0xffffff,
    [0.07, 0.644, 0.245],
    [
      [-0.041, -0.033],
      [0.041, -0.033],
      [0.041, 0.033],
      [-0.041, 0.033],
    ],
    0.006,
    0,
    [-0.15, 0.46, 0],
  );
  patchRim.plate(
    0xfff7e8,
    [0.068, 0.643, 0.241],
    [
      [-0.046, -0.038],
      [0.046, -0.038],
      [0.046, 0.038],
      [-0.046, 0.038],
    ],
    0.006,
    0,
    [-0.15, 0.46, 0],
  );
  // The N college's left shoulder is uncovered.
  const exposure = new Batch();
  ball(exposure, skin, [0.061, 1.331, -0.134], [0.078, 0.11, 0.104]);
  const face = new Batch(),
    hair = new Batch(),
    band = new Batch(),
    embroidery = new Batch();
  face.add(
    knit(
      [
        [-0.12, 0.00001, 0.00001, 0, -0.052],
        [-0.116, 0.032, 0.039, 0, -0.055],
        [-0.105, 0.053, 0.061, 0, -0.032],
        [-0.09, 0.07, 0.074, 0, -0.018],
        [-0.056, 0.083, 0.087, 0, -0.018],
        [-0.017, 0.092, 0.101, 0, -0.005],
        [0.014, 0.089, 0.104],
        [0.065, 0.088, 0.099, 0, 0.001],
        [0.094, 0.063, 0.074],
        [0.108, 0.005, 0.01],
      ],
      mid,
    ),
    skin,
  );
  // Sculpted bridge and angled brows. Eyes look downrange when the chin turns.
  face.add(
    knit(
      [
        [-0.041, 0.004, 0.006, 0, -0.096],
        [-0.033, 0.013, 0.013, 0, -0.103],
        [-0.028, 0.013, 0.019, 0, -0.105],
        [0.006, 0.006, 0.01, 0, -0.099],
        [0.014, 0.005, 0.007, 0, -0.094],
      ],
      8,
    ),
    0xe4a17c,
  );
  for (const s of [-1, 1]) {
    ball(face, 0xda9570, [s * 0.086, -0.026, 0.012], [0.014, 0.027, 0.02], [-0.25, 0, 0]);
    if (detail) {
      ball(face, 0x9a5e4b, [s * 0.097, -0.025, 0.01], [0.004, 0.014, 0.013]);
      face.tube(
        ink,
        [
          [s * 0.012, 0.027, -0.105],
          [s * 0.041, 0.037, -0.095],
          [s * 0.065, 0.034, -0.077],
        ],
        0.004,
        5,
        7,
      );
      ball(face, 0xf7f2eb, [s * 0.041, 0.001, -0.095], [0.018, 0.007, 0.004], [0, -s * 0.53, s * 0.12]);
      ball(face, 0x2f212a, [s * 0.041 - 0.004, 0.001, -0.099 + s * -0.002], [0.0065, 0.0075, 0.004]);
      ball(face, 0xeeeeee, [s * 0.041 - 0.005, 0.003, -0.102 - s * 0.002], [0.0015, 0.0015, 0.0015]);
      face.tube(
        ink,
        [
          [s * 0.023, 0.004, -0.103],
          [s * 0.04, 0.01, -0.099],
          [s * 0.063, 0.007, -0.083],
        ],
        0.0025,
        5,
        8,
      );
      face.tube(
        0xb9745c,
        [
          [s * 0.004, -0.036, -0.113],
          [s * 0.009, -0.035, -0.115],
          [s * 0.014, -0.035, -0.11],
        ],
        0.0015,
        4,
        4,
      );
    } else ball(face, ink, [s * 0.04, 0.002, -0.095], [0.017, 0.006, 0.007], [0, -s * 0.6, 0.1]);
  }
  face.tube(
    0x8b4e46,
    [
      [-0.023, -0.062, -0.097],
      [0, -0.063, -0.104],
      [0.023, -0.062, -0.097],
    ],
    0.0027,
    5,
    6,
  );
  hair.add(
    knit(
      [
        [0.051, 0.083, 0.095],
        [0.071, 0.102, 0.119, 0, 0.008],
        [0.113, 0.091, 0.097, 0, 0.013],
        [0.137, 0.046, 0.057, 0, 0.018],
        [0.148, 0.00001, 0.00001, 0, 0.016],
      ],
      mid,
    ),
    ink,
  );
  ball(hair, ink, [0, 0.017, 0.064], [0.095, 0.124, 0.081]);
  for (const s of [-1, 1]) {
    hair.add(
      knit(
        [
          [-0.041, 0.00001, 0.00001, s * 0.085, -0.045],
          [0.011, 0.011, 0.021, s * 0.086, -0.052],
          [0.049, 0.016, 0.034, s * 0.082, -0.044],
          [0.087, 0.029, 0.042, s * 0.066, -0.034],
        ],
        sheet,
      ),
      ink,
    );
    hair.add(
      knit(
        [
          [0.004, 0.0001, 0.0001, s * 0.076, -0.079],
          [0.055, 0.013, 0.015, s * 0.071, -0.077],
          [0.1, 0.018, 0.027, s * 0.057, -0.063],
        ],
        sheet,
      ),
      ink,
    );
    hair.add(
      knit(
        [
          [0.043, 0.0001, 0.0001, s * 0.059, -0.093],
          [0.065, 0.023, 0.012, s * 0.034, -0.09],
          [0.082, 0.034, 0.013, s * 0.021, -0.084],
          [0.098, 0.016, 0.023, s * 0.012, -0.071],
        ],
        sheet,
      ),
      ink,
    );
    if (detail) {
      for (let i = 0; i < 5; i++) {
        const offset = i * 0.014;
        hair.tube(
          i % 2 ? 0x343746 : 0x24283a,
          [
            [s * (0.002 + offset), 0.075, -0.1 + offset * 0.44],
            [s * (0.036 + offset * 0.5), 0.123 - offset * 0.7, -0.056],
            [s * (0.065 + offset * 0.5), 0.125 - offset * 0.9, 0.012],
            [s * (0.063 + offset * 0.45), 0.086 - offset * 0.9, 0.089],
            [s * 0.012, 0.079, 0.137],
          ],
          0.006,
          5,
          16,
        );
      }
    }
  }
  // Knotted hair, two narrow red ties and a ribbon animated separately.
  ball(hair, 0x14192b, [0, 0.099, 0.137], [0.064, 0.061, 0.062]);
  hair.add(new T.TorusGeometry(0.045, 0.007, 5, 12), 0x8f2a2f, [0, 0.075, 0.109], [-0.48, 0, 0]);
  band.add(
    knit(
      [
        [0.04, 0.104, 0.118, 0, 0.009],
        [0.043, 0.11, 0.124, 0, 0.009],
        [0.067, 0.11, 0.129, 0, 0.009],
        [0.072, 0.105, 0.124, 0, 0.01],
      ],
      mid,
    ),
    0xfffde9,
  );
  embroidery.box(0xffffff, [0, 0.056, -0.12], [0.039, 0.015, 0.005]);
  const tie = new Batch();
  tie.tube(
    0xa4343e,
    [
      [0, 0, 0],
      [0.025, -0.051, 0.025],
      [0.025, -0.14, 0.037],
      [0.017, -0.225, 0.064],
    ],
    0.007,
    5,
    detail ? 10 : 5,
  );
  tie.tube(
    0xe45634,
    [
      [0, 0, 0],
      [-0.017, -0.077, 0.036],
      [-0.02, -0.195, 0.051],
    ],
    0.005,
    5,
    6,
  );
  // Canonical arm meshes point along +Y. Joint transforms scale that axis only.
  const sleeve = new Batch(),
    cuff = new Batch(),
    upper = new Batch(),
    arm = new Batch();
  sleeve.add(
    knit(
      [
        [-0.16, 0.00001, 0.00001],
        [-0.067, 0.073, 0.067],
        [0.055, 0.091, 0.089],
        [0.2, 0.089, 0.084],
        [0.64, 0.083, 0.09],
        [0.72, 0.093, 0.089],
        [0.89, 0.091, 0.099],
        [0.9, 0.067, 0.076],
        [0.86, 0.044, 0.043],
      ],
      sheet,
      0.03,
    ),
  );
  if (detail) {
    sleeve.add(
      knit(
        [
          [0.788, 0.094, 0.096],
          [0.814, 0.093, 0.095],
        ],
        16,
        0.03,
      ),
      0xdbdfe5,
    );
  }
  cuff.add(
    knit(
      [
        [0.8, 0.066, 0.071],
        [0.95, 0.064, 0.065],
        [0.969, 0.051, 0.053],
        [0.966, 0.00001, 0.00001],
      ],
      sheet,
    ),
  );
  upper.add(
    knit(
      [
        [-0.165, 0.00001, 0.00001],
        [-0.112, 0.021, 0.021],
        [0.032, 0.065, 0.064],
        [0.42, 0.059, 0.055],
        [0.85, 0.045, 0.048],
        [1.14, 0.044, 0.041],
      ],
      sheet,
    ),
    skin,
  );
  arm.add(
    knit(
      [
        [-0.146, 0.00001, 0.00001],
        [-0.129, 0.022, 0.021],
        [-0.07, 0.04, 0.04],
        [0.052, 0.049, 0.045],
        [0.331, 0.05, 0.042],
        [0.83, 0.031, 0.03],
        [1.014, 0.032, 0.03],
        [1.04, 0.007, 0.007],
      ],
      sheet,
    ),
    skin,
  );
  // Left fingers turn around the leather grip. The right thumb of the yugake
  // sits just under the nock, in the groove of the string.
  const hand = new Batch(),
    drawHand = new Batch();
  ball(hand, skin, [-0.039, -0.009, 0.013], [0.029, 0.048, 0.049], [-0.25, 0.11, 0.08]);
  ball(hand, skin, [-0.026, -0.015, 0.05], [0.04, 0.032, 0.031]);
  if (detail) {
    for (let i = 0; i < 4; i++) {
      const y = 0.025 - i * 0.021,
        r = 0.012 - i * 0.00065;
      hand.tube(
        i === 3 ? 0xdca078 : skin,
        [
          [-0.048, y + 0.004, 0.004],
          [-0.036, y, -0.027],
          [-0.019, y, -0.036],
          [0.011, y - 0.003, -0.035],
          [0.031, y - 0.006, -0.022],
          [0.035, y - 0.007, 0.004],
        ],
        r,
        8,
        13,
      );
      ball(hand, skin, [0.035, y - 0.007, 0.004], [r, r, r]);
      ball(hand, 0xf4c49e, [0.042, y - 0.006, -0.003], [0.004, 0.007, 0.009]);
      hand.tube(
        shadow,
        [
          [-0.043, y - 0.009, -0.006],
          [-0.036, y - 0.01, -0.024],
          [-0.027, y - 0.011, -0.032],
        ],
        0.0016,
        4,
        5,
      );
    }
  } else ball(hand, skin, [0.006, -0.008, -0.025], [0.04, 0.049, 0.02]);
  hand.tube(
    0xe8b081,
    [
      [-0.044, 0.002, 0.045],
      [-0.032, 0.026, 0.028],
      [-0.022, 0.034, 0.019],
      [0.029, 0.036, 0.019],
    ],
    0.015,
    detail ? 10 : 5,
    8,
  );
  ball(hand, skin, [0.028, 0.036, 0.019], [0.015, 0.014, 0.014]);
  if (detail) ball(hand, 0xf0c5aa, [0.029, 0.041, 0.031], [0.01, 0.008, 0.003]);
  ball(drawHand, glove, [0.014, -0.041, 0.039], [0.043, 0.038, 0.069], [-0.15, 0.12, 0.3]);
  drawHand.tube(
    0xd7a561,
    [
      [0.033, -0.04, 0.05],
      [0.027, -0.015, 0.023],
      [0.012, -0.019, -0.026],
    ],
    0.015,
    8,
    8,
  );
  for (let i = 0; i < 3; i++) {
    const y = 0.018 * i;
    drawHand.tube(
      i === 0 ? 0xe4ac68 : glove,
      [
        [0.022, -0.027 - y, 0.028],
        [0.022, -0.011 - y, -0.006],
        [-0.003, -0.011 - y, -0.021],
        [-0.021, -0.018 - y, -0.013],
        [-0.022, -0.024 - y, 0.008],
      ],
      0.01,
      7,
      detail ? 12 : 5,
    );
  }
  drawHand.add(
    knit(
      [
        [-0.037, 0.0001, 0.0001],
        [-0.033, 0.037, 0.039],
        [-0.029, 0.043, 0.046],
        [0.03, 0.046, 0.043],
        [0.038, 0.034, 0.036],
        [0.04, 0.0001, 0.0001],
      ],
      sheet,
    ),
    0x784832,
    [0.023, -0.046, 0.102],
    [Math.PI / 2 - 0.12, 0, 0],
  );
  for (const z of [0.081, 0.104, 0.122])
    drawHand.add(
      new T.TorusGeometry(0.0435, 0.003, 5, detail ? 18 : 8),
      gold,
      [0.023, -0.046 + (z - 0.102) * 0.12, z],
      [-0.12, 0, 0],
    );
  const meshes = {
    top,
    inner,
    pants,
    neck,
    foot,
    patch,
    patchRim,
    exposure,
    face,
    hair,
    tie,
    band,
    embroidery,
    sleeve,
    cuff,
    upper,
    arm,
    hand,
    drawHand,
  };
  return Object.fromEntries(Object.entries(meshes).map(([key, b]) => [key, b.geometry()]));
}
