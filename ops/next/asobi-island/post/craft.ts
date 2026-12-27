import * as T from 'three';
import { v, Clay, TAU, offset, Finish as F } from '../world/mesh';
import { Kit, group, letter, gold, honey, red, navy, ivory, white, wood } from './sculpt';
import type { flight } from './flight.mjs';

type Airframe = ReturnType<typeof flight>;
const sides = [-1, 1],
  marine = 0x137590;

function hull(c: Clay) {
  const profile = new T.Matrix4().makeRotationX(Math.PI / 2);
  c.at(profile, () => {
    c.body(
      v(),
      [
        [-0.821, 0.111, 0.125],
        [-0.769, 0.18, 0.189],
        [-0.594, 0.201, 0.214],
        [-0.22, 0.203, 0.205],
        [0.168, 0.173, 0.172],
        [0.678, 0.077, 0.076],
        [0.81, 0.051, 0.053],
        [0.87, 0.018, 0.017],
      ],
      red,
      F.Canvas,
      16,
    );
    c.body(
      v(),
      [
        [-0.816, 0.125, 0.133],
        [-0.777, 0.189, 0.195],
        [-0.625, 0.215, 0.224],
        [-0.605, 0.2, 0.22],
      ],
      navy,
      F.Gilt,
      16,
    );
    for (const y of [-0.777, -0.655])
      c.body(
        v(0, y),
        [
          [0, 0.218, 0.223],
          [0.024, 0.218, 0.225],
        ],
        gold,
        F.Gilt,
        16,
      );
    c.body(
      v(),
      [
        [0.285, 0.169, 0.168],
        [0.38, 0.158, 0.161],
        [0.508, 0.124, 0.13],
      ],
      ivory,
      F.Canvas,
      16,
    );
  });
  c.oval(v(0, 0.176, -0.012), 0.164, 0.113, 0.28, honey, F.Gilt, 17, 8);
  c.oval(v(0, 0.217, -0.055), 0.149, 0.151, 0.224, marine, F.Gilt, 17, 9);
  c.oval(v(-0.052, 0.313, -0.119), 0.037, 0.048, 0.098, 0x92eee4, F.Gilt, 10, 5);
  c.oval(v(0, 0.268, 0.707), 0.038, 0.26, 0.205, red, F.Canvas, 15, 10);
  c.oval(v(0, 0.26, 0.723), 0.041, 0.116, 0.132, ivory, F.Canvas, 12, 6);
  c.oval(v(0, 0.26, 0.723), 0.053, 0.063, 0.07, marine);
  c.oval(v(0, 0.128, 0.614), 0.482, 0.041, 0.193, red, F.Canvas, 20, 7);
  for (const s of sides) {
    c.oval(v(0.381 * s, 0.128, 0.617), 0.088, 0.043, 0.117, white);
    c.post(v(0.19 * s, -0.024, -0.587), v(0.103 * s, -0.026, 0.552), 0.022, ivory, F.Gilt, 6);
    c.oval(v(0.327 * s, -0.426, -0.177), 0.092, 0.098, 0.48, marine, F.Gilt, 16, 7);
    c.oval(v(0.327 * s, -0.418, -0.18), 0.094, 0.062, 0.491, ivory, F.Canvas, 14, 6);
    for (const z of [-0.352, 0.119])
      c.post(v(0.208 * s, -0.066, z), v(0.328 * s, -0.42, z), 0.021, navy, F.Gilt, 6);
  }
  c.post(v(-0.355, -0.445, -0.043), v(0.355, -0.445, -0.043), 0.027, marine, F.Gilt, 6);
  c.oval(v(0, 0, -0.823), 0.088, 0.09, 0.145, gold);
}

// A continuous cambered aerofoil, flared at the root and narrowing to
// rounded tips. Embossed stripe, service envelope and thread bracing.
function wing(c: Clay, upper: boolean, color: number) {
  const y = upper ? 0.394 : -0.074;
  const width = upper ? 1.147 : 1.079;
  const z = upper ? -0.288 : -0.132;
  const m = new T.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(v(0, y, z));
  const profile: [number, number, number][] = [
    [-width, 0.013, 0.055],
    [-width * 0.973, 0.031, 0.167],
    [-width * 0.818, 0.05, 0.214],
    [-width * 0.445, 0.052, 0.261],
    [0, 0.061, 0.276],
    [width * 0.461, 0.053, 0.261],
    [width * 0.812, 0.05, 0.219],
    [width * 0.974, 0.03, 0.169],
    [width, 0.012, 0.053],
  ];
  c.at(m, () => c.body(v(), profile, upper ? color : ivory, F.Canvas, 12));
  for (const s of sides) {
    for (const u of [0.626, 0.842]) {
      const w = upper ? 0.063 : 0.058;
      c.oval(v(s * u * width, y, z), w, 0.058, 0.267 - (u - 0.5) * 0.137, upper ? ivory : red, F.Canvas, 11, 6);
    }
    if (!upper) continue;
    c.post(v(0.258 * s, -0.047, -0.19), v(0.407 * s, 0.374, -0.334), 0.019, navy);
    for (const a of [-1, 1]) {
      c.post(
        v(0.801 * s, -0.071, -0.101 + a * 0.106),
        v(0.862 * s, 0.388, -0.28 + a * 0.101),
        0.019,
        honey,
        F.Timber,
        6,
      );
      c.post(
        v(0.77 * s, -0.049, -0.141 + a * 0.112),
        v(0.469 * s, 0.371, -0.28 - a * 0.096),
        0.008,
        navy,
        F.Cord,
        4,
      );
    }
  }
  c.pipe(
    [
      v(-width, y, z + 0.047),
      v(-width * 0.92, y, z + 0.203),
      v(-width * 0.382, y, z + 0.267),
      v(0, y, z + 0.282),
      v(width * 0.382, y, z + 0.267),
      v(width * 0.92, y, z + 0.203),
      v(width, y, z + 0.047),
    ],
    0.024,
    navy,
    F.Canvas,
    5,
  );
  if (upper) {
    const sticker = new T.Matrix4().makeRotationX(-1.092).setPosition(v(0, y + 0.061, z + 0.051));
    c.at(sticker, () => letter(c, v(), 0.538));
    c.pipe(
      [
        v(-1.065, y + 0.054, z + 0.111),
        v(-0.397, y + 0.054, z + 0.224),
        v(0, y + 0.067, z + 0.241),
        v(0.397, y + 0.054, z + 0.224),
        v(1.065, y + 0.054, z + 0.111),
      ],
      0.012,
      gold,
      F.Gilt,
      5,
    );
  }
}

export function craft(kit: Kit, owner: T.Group, color: number, ghost = false) {
  const rig = group(owner, ghost ? 'Your record' : 'Island Courier');
  const root = group(rig, 'Airframe');
  root.scale.setScalar(1.104);
  const paint = ghost
    ? kit.own(
        new T.MeshBasicMaterial({
          color: 0xc2fff3,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
    : kit.gloss;
  kit.sculpt(
    root,
    'Hydroplane',
    (c) => {
      hull(c);
      wing(c, true, color);
      wing(c, false, color);
    },
    paint,
  );
  if (ghost)
    return {
      rig,
      roll(bank: number, pitch: number) {
        root.rotation.set(pitch, 0, bank);
      },
    };
  const screw = group(root, 'Brass propeller', 0, 0, -0.837);
  kit.sculpt(
    screw,
    'Propeller blades',
    (c) => {
      for (let n = 0; n < 3; n++)
        c.at(new T.Matrix4().makeRotationZ((n * TAU) / 3), () => {
          c.oval(v(0, 0.248), 0.052, 0.245, 0.016, wood);
          c.oval(v(0, 0.447), 0.044, 0.059, 0.018, ivory);
        });
    },
    kit.gloss,
  );
  const flare = kit.sculpt(
    root,
    'Pressure lights',
    (c) => {
      for (const s of sides)
        c.oval(v(s * 1.12, 0.401, -0.242), 0.049, 0.044, 0.041, s < 0 ? 0xff5134 : 0x24ffbf);
    },
    kit.lamp,
  );
  const trail = kit.sculpt(
    root,
    'Wingtip vapour',
    (c) => {
      for (const s of sides) {
        const p = v(s * 1.056, 0.405, -0.137);
        c.pipe(
          [
            p,
            offset(p, 0.064 * s, 0.014, 0.88),
            offset(p, 0.162 * s, 0.042, 1.508),
            offset(p, 0.25 * s, 0.069, 2.318),
          ],
          [0.031, 0.024, 0.019, 0.001],
          ivory,
          F.Canvas,
          5,
        );
      }
    },
    kit.own(new T.MeshBasicMaterial({ color: 0xf1ffff, transparent: true, opacity: 0.56, depthWrite: false })),
  );
  return {
    rig,
    roll(bank: number, pitch: number, state?: Airframe, motion = true) {
      root.rotation.set(pitch, 0, bank);
      if (!state) return;
      flare.visible = state.boost || state.lift > 0.87;
      trail.visible = state.boost && motion;
      screw.rotation.z = motion ? state.at * 5.79 : 0;
    },
  };
}
