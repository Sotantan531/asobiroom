import * as T from './vendor/three.module.min.js';
import { TABLE, POCKETS, POCKET_SPEC } from './physics.js?v=20261220';
import { clothOutline, pocketOutline, pocketMetalLip } from './plan.js?v=20261220';
import { Craft, map } from './craft.js?v=20261220';

function makeCloth() {
  return map(512, 1024, (a, w, h, rnd) => {
    // A brushed cloth under three shades. Bake the nap, light fall-off
    // and the narrow rail occlusion into one texture.
    const pixels = a.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const z = (y / h - 0.5) * 2;
      const light = Math.exp(-z * z * 5) + Math.exp(-((z - 0.56) ** 2) * 6) + Math.exp(-((z + 0.56) ** 2) * 6);
      for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4;
        const u = (x / w) * 2 - 1;
        const shade = Math.min(x, w - x, y, h - y);
        const v = 0.62 + 0.38 * light * (1 - u * u * 0.42) - 0.42 * Math.exp(-shade / 4.2) + (rnd() - 0.5) * 0.13;
        pixels.data[k] = 14 * v;
        pixels.data[k + 1] = 137 * v;
        pixels.data[k + 2] = 130 * v;
        pixels.data[k + 3] = 255;
      }
    }
    a.putImageData(pixels, 0, 0);
    a.fillStyle = '#e4ffe52b';
    a.fillRect(0, h * 0.75, w, 1);
    for (const y of [0.25, 0.5, 0.75]) {
      a.beginPath();
      a.arc(w / 2, y * h, 2.9, 0, 2 * Math.PI);
      a.fillStyle = y === 0.25 ? '#062b30ad' : '#ccf0ea65';
      a.fill();
    }
  });
}
function makeWood() {
  return map(512, 256, (a, w, h, rnd) => {
    a.fillStyle = '#6f3929';
    a.fillRect(0, 0, w, h);
    for (let j = 0; j < 700; j++) {
      const y = rnd() * h;
      a.lineWidth = 0.4 + rnd() * 1.6;
      a.strokeStyle = (j % 2 ? 'rgba(255,197,115,' : 'rgba(27,4,0,') + rnd() * 0.18 + ')';
      a.beginPath();
      a.moveTo(0, y);
      a.bezierCurveTo(100, y + 5 * rnd(), 340, y - 6 * rnd(), w, y);
      a.stroke();
    }
  });
}
export function buildTable(scene) {
  const w = TABLE.halfW,
    l = TABLE.halfL,
    c = POCKET_SPEC.cornerReach,
    s = POCKET_SPEC.sideHalf;
  const base = new Craft(),
    wood = new Craft(),
    band = new Craft(),
    metal = new Craft(),
    leather = new Craft();
  const shape = new T.Shape(clothOutline().map(([x, z]) => new T.Vector2(x, -z)));
  const surface = new T.ShapeGeometry(shape);
  const pos = surface.attributes.position,
    uv = surface.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w) / (2 * w), (pos.getY(i) + l) / (2 * l));
  const baize = new T.Mesh(surface, new T.MeshStandardMaterial({ map: makeCloth(), roughness: 1 }));
  baize.rotation.x = -Math.PI / 2;
  scene.add(baize);
  // Apron and machined, stepped pedestals. The top sits 78 cm off the floor.
  base.box(0x211612, 0, -0.455, 0, 2 * w + 0.34, 0.16, 2 * l + 0.34);
  base.box(0x39211a, 0, -0.537, 0, 2 * w + 0.21, 0.067, 2 * l + 0.21);
  for (const sign of [-1, 1]) {
    for (const x of [-1, 1]) {
      base.turned(
        0x553024,
        x,
        -1.56,
        sign * 2.16,
        [
          [0.195, 0],
          [0.205, 0.05],
          [0.189, 0.105],
          [0.135, 0.16],
          [0.098, 0.35],
          [0.118, 0.58],
          [0.18, 0.71],
          [0.16, 0.77],
          [0.205, 0.79],
          [0.205, 1.1],
        ],
        12,
      );
      metal.turned(
        0xb38b50,
        x,
        -1.56,
        sign * 2.16,
        [
          [0.2, 0.027],
          [0.211, 0.034],
          [0.211, 0.076],
          [0.202, 0.082],
        ],
        16,
      );
    }
  }
  // Local +Z is the outside of each rail. The rubber has a rounded
  // nose at the reference boundary, then tapers away into the cheek.
  function rail(x, z, angle, distance) {
    const len = distance / 2;
    for (const group of [base, wood, metal, band]) group.space(x, 0, z, angle);
    base.box(0x3e241a, 0, -0.208, 0.134, distance, 0.344, 0.287);
    base.box(0x2b1711, 0, -0.077, 0.143, distance, 0.108, 0.298);
    wood.add(new T.BoxGeometry(1, 1, 1), 0xffffff, 0, 0.025, 0.18, 0, 0, 0, distance, 0.105, 0.211);
    metal.box(0xc6a269, 0, -0.049, 0.29, distance, 0.013, 0.012);
    metal.box(0xd2b37c, 0, 0.077, 0.256, distance, 0.003, 0.005);
    metal.box(0xc29b5f, 0, 0.077, 0.104, distance, 0.003, 0.004);
    const section = [
      [0.071, -0.019],
      [0.013, 0.04],
      [0.001, 0.061],
      [0, 0.071],
      [0.006, 0.081],
      [0.019, 0.087],
      [0.046, 0.084],
      [0.081, 0.076],
      [0.082, 0],
    ];
    for (let i = 1; i < section.length; i++) {
      const [d1, y1] = section[i - 1],
        [d2, y2] = section[i];
      band.quad(0x0b6868, [-len, y1, d1], [-len, y2, d2], [len, y2, d2], [len, y1, d1]);
    }
    for (const side of [-1, 1]) {
      band.add(
        new T.ShapeGeometry(new T.Shape(section.map(([d, y]) => new T.Vector2(d, y)))),
        0x0c5656,
        side * len,
        0,
        0,
        0,
        -Math.PI / 2,
      );
    }
    for (const u of [-0.635, 0, 0.635]) {
      metal.shape(
        0xffedc6,
        [
          [u - 0.017, 0.183],
          [u, 0.157],
          [u + 0.017, 0.183],
          [u, 0.209],
        ],
        0.078,
        0.001,
        0.0007,
      );
    }
    for (const group of [base, wood, metal, band]) group.space();
  }
  for (const sign of [-1, 1]) {
    rail(0, sign * l, sign === 1 ? 0 : Math.PI, 2 * w - 2 * c);
    for (const n of [-1, 1]) rail(sign * w, (n * (l - c + s)) / 2, (sign * Math.PI) / 2, l - c - s);
  }
  // Recessed pocket wells, lining and nickel-plated lips follow the same
  // mouth plan as the software renderer. No opaque bed below the opening.
  for (const p of POCKETS) {
    const m = pocketOutline(p);
    const sx = Math.sign(p.x),
      sz = Math.sign(p.z);
    for (let i = 0; i < m.length; i++) {
      const [x1, z1] = m[i],
        [x2, z2] = m[(i + 1) % m.length];
      const high = i === m.length - 1 ? -0.003 : 0.065;
      leather.quad(
        i === m.length - 1 ? 0x112320 : 0x1d1815,
        [x1, high, z1],
        [x2, high, z2],
        [x2, -0.39, z2],
        [x1, -0.39, z1],
      );
    }
    leather.shape(0x050302, m, -0.393, 0.005, 0);
    const lip = pocketMetalLip(p);
    leather.tube(
      0x382321,
      lip.map(([x, z]) => [x, 0.059, z]),
      0.027,
      10,
      28,
    );
    metal.tube(
      0xc6baa0,
      lip.map(([x, z]) => [x, 0.084, z]),
      0.013,
      10,
      28,
    );
    // Fitted metal cap wraps the outside of the curved leather seat.
    const outer = sz
      ? [
          [w + 0.272, l - c],
          [w + 0.272, l + 0.09],
          [w + 0.22, l + 0.22],
          [w + 0.09, l + 0.272],
          [w - c, l + 0.272],
        ]
      : [
          [w + 0.29, s],
          [w + 0.302, s * 0.55],
          [w + 0.302, -s * 0.55],
          [w + 0.29, -s],
        ];
    const cap = outer.map(([x, z]) => [sx * x, sz ? sz * z : z]);
    const ring = [...lip, ...cap];
    leather.shape(0x271e18, ring, -0.374, 0.401, 0.005);
    metal.shape(0xa99168, ring, 0.034, 0.034, 0.007);
  }
  // Two chalk blocks on the long-rail shelf.
  for (const [z, angle] of [
    [0.31, 0.18],
    [0.39, -0.11],
  ]) {
    base.box(0x223644, -w - 0.162, 0.106, z, 0.054, 0.056, 0.054, angle);
    metal.box(0xdcc391, -w - 0.162, 0.108, z, 0.055, 0.022, 0.055, angle);
    band.box(0x5587ab, -w - 0.162, 0.137, z, 0.053, 0.009, 0.053, angle);
  }
  base.finish(scene, new T.MeshStandardMaterial({ roughness: 0.65 }));
  const rails = wood.finish(scene, new T.MeshStandardMaterial({ map: makeWood(), roughness: 0.32 }));
  band.finish(scene, new T.MeshStandardMaterial({ roughness: 0.96, side: T.DoubleSide }));
  metal.finish(scene, new T.MeshStandardMaterial({ metalness: 0.39, roughness: 0.31 }));
  leather.finish(scene, new T.MeshStandardMaterial({ roughness: 0.86, side: T.DoubleSide }));
  return { baize, rails };
}
