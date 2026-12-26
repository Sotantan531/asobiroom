import { T, Batch } from './engine.js?v=kyudo20261227';
import { MODELS } from './bows.js?v=kyudo20261227';
import { yumiPath, crossSection, UPPER, LOWER } from './yumi.js?v=kyudo20261227';

// Each rack carries the playable bows, using their own braced centreline.
// A sparse extruded profile is sufficient at the back of the shooting hall.
function rack(b, x, soft) {
  const z = 4.072;
  for (const side of [-1, 1]) {
    const u = x + side * 0.763;
    b.box(0x603821, [u, 0.736, z + 0.12], [0.061, 1.472, 0.087]);
    b.box(0x4c3023, [u, 0.038, z + 0.105], [0.105, 0.076, 0.486]);
  }
  b.box(0x78452b, [x, 0.099, z + 0.102], [1.627, 0.084, 0.315]);
  b.box(0x322421, [x, 0.148, z + 0.162], [1.53, 0.019, 0.092]);
  b.box(0x8c5432, [x, 1.355, z + 0.084], [1.614, 0.085, 0.069]);
  Object.values(MODELS).forEach((model, i) => {
    const u = x + (i - 2) * 0.283;
    const bow = yumiPath(model, 0, 0, 0);
    const origin = 0.159 - bow.lower.tip.y;
    b.box(0x966941, [u + 0.022, 1.342, z - 0.01], [0.017, 0.027, 0.156]);
    const n = soft ? 10 : 21,
      outline = [];
    for (const side of [1, -1]) {
      for (let k = 0; k <= n; k++) {
        const t = (side > 0 ? k : n - k) / n;
        const p = crossSection(bow, -LOWER + t * (UPPER + LOWER));
        const r = side * (0.011 - Math.abs(t - 0.34) * 0.006);
        outline.push([p.z + r * p.c, p.y - r * p.s]);
      }
    }
    b.plate(model.color, [u + 0.011, origin, z], outline, 0.022, 0, [0, -Math.PI / 2, 0]);
    b.box(0x322225, [u, origin - 0.022, z], [0.025, 0.141, 0.026]);
    b.box(model.accent, [u, origin + 0.074, z + 0.001], [0.026, 0.06, 0.026]);
    const top = bow.upper.tip;
    const bot = bow.lower.tip;
    b.box(0xcfb287, [u, origin + (top.y + bot.y) / 2, z + top.z], [0.0019, top.y - bot.y, 0.0019]);
  });
  const q = x + Math.sign(x) * 1.14;
  b.lathe(
    0x543226,
    [q, 0, z],
    [
      [0, 0],
      [0.153, 0],
      [0.159, 0.053],
      [0.115, 0.085],
      [0.111, 0.504],
      [0.126, 0.517],
      [0.124, 0.54],
      [0.103, 0.54],
      [0.102, 0.291],
    ],
    12,
  );
  for (const h of [0.08, 0.46])
    b.lathe(
      0xc39158,
      [q, h, z],
      [
        [0.116, 0],
        [0.116, 0.024],
      ],
      12,
    );
  for (let i = 0; i < (soft ? 4 : 10); i++) {
    const a = i * 2.4,
      d = 0.034 + (i % 2) * 0.037;
    const px = q + d * Math.cos(a),
      pz = z + d * Math.sin(a),
      y = 0.996 + 0.04 * Math.sin(a);
    b.box(0x402724, [px, y - 0.225, pz], [0.009, 0.493, 0.009]);
    b.plate(
      i % 2 ? 0xf5efdf : 0xa48f70,
      [px, y - 0.175, pz],
      [
        [0, 0],
        [0.019, 0.052],
        [0.02, 0.125],
        [-0.019, 0.113],
        [-0.011, 0.065],
      ],
      0.002,
      0,
      [0, a, 0],
    );
  }
}

export function ledger(b, x, y, z, turn) {
  b.space([x, y, z], [0, turn, 0]);
  b.box(0x39352d, [0, 0.008, 0], [0.453, 0.014, 0.321]);
  for (const s of [-1, 1]) {
    b.box(0xf8eed8, [s * 0.107, 0.017, 0], [0.207, 0.006, 0.301]);
    for (let j = 0; j < 6; j++)
      b.box(0xa3a191, [s * 0.108, 0.0203, j * 0.035 - 0.074], [0.159, 0.0006, 0.002]);
  }
  b.box(0x2f2421, [0.279, 0.01, 0], [0.009, 0.01, 0.153], [0, -0.11, 0]);
  b.lathe(
    0x397376,
    [-0.331, 0.003, 0.081],
    [
      [0, 0],
      [0.031, 0],
      [0.046, 0.085],
      [0.042, 0.087],
      [0.038, 0.061],
      [0, 0.061],
    ],
    10,
  );
  b.space();
}

function benches(b, s) {
  // Record desk at the end of the shooting line and a separate waiting area.
  const x = s * 12.32;
  const wood = 0x77452c;
  b.box(wood, [x, 0.726, 0], [0.782, 0.066, 2.45]);
  b.box(0x43291f, [x, 0.657, 0], [0.674, 0.078, 2.26]);
  for (const z of [-1.079, 1.079])
    for (const dx of [-0.26, 0.26]) b.box(wood, [x + dx, 0.323, z], [0.071, 0.646, 0.071]);
  for (const z of [-0.596, 0.596]) {
    ledger(b, x, 0.759, z, Math.PI * s * 0.5);
    const u = x + s * 0.618;
    b.box(0x274242, [u, 0.436, z], [0.429, 0.079, 0.45]);
    b.box(0x274242, [u + s * 0.206, 0.785, z], [0.044, 0.232, 0.446]);
    for (const dz of [-0.195, 0.195]) {
      b.box(0x543424, [u + s * 0.2, 0.449, z + dz], [0.036, 0.898, 0.036]);
      b.box(0x543424, [u - s * 0.184, 0.211, z + dz], [0.036, 0.422, 0.036]);
    }
  }
  b.box(wood, [x, 0.351, 2.956], [0.592, 0.062, 1.98]);
  for (const z of [2.12, 3.79]) b.box(wood, [x, 0.16, z], [0.491, 0.32, 0.083]);
  for (const z of [2.327, 2.95, 3.573]) {
    b.box(0x394d57, [x, 0.406, z], [0.495, 0.049, 0.516]);
    b.box(0x4d6470, [x, 0.438, z], [0.472, 0.017, 0.496]);
  }
}

export function equipmentRoom(scene, soft) {
  const m = new T.MeshStandardMaterial({ roughness: 0.74 });
  for (const side of [-1, 1]) {
    const b = new Batch();
    rack(b, side * 8.27, soft);
    benches(b, side);
    b.mesh(scene, m).name = 'equipment-rack';
  }
}
