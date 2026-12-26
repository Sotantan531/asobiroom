import { T, Batch, sequence, surface } from './engine.js?v=kyudo20261227';
import { backstop } from './azuchi.js?v=kyudo20261227';
import { plantGarden } from './garden.js?v=kyudo20261227';

import { cypressDeck, furnishings } from './fittings.js?v=kyudo20261227';
import { equipmentRoom } from './equipment-room.js?v=kyudo20261227';

function tiledRoof(b, w, y, z, tone, soft) {
  const pitch = 0.27;
  for (const s of [1, -1]) {
    b.box(0x624329, [0, y - 0.05, z + s * 0.87], [w, 0.16, 2.13], [pitch * s, 0, 0]);
    b.box(tone, [0, y + 0.06, z + s * 0.87], [w + 0.19, 0.13, 2.24], [pitch * s, 0, 0]);
    b.box(0x34434b, [0, y - 0.23, z + s * 1.941], [w + 0.27, 0.123, 0.16]);
    b.box(0x6d7975, [0, y - 0.177, z + s * 1.971], [w + 0.33, 0.036, 0.153]);
    for (let x = -w * 0.5; x < w * 0.5; x += soft ? 0.88 : 0.37) {
      b.box(0x59656b, [x, y + 0.13, z + s * 0.96], [0.064, 0.043, 2], [pitch * s, 0, 0]);
      if (!soft) b.box(0x8f6d54, [x, y - 0.215, z + s * 1.426], [0.063, 0.072, 0.874], [pitch * s, 0, 0]);
    }
  }
  b.box(0x303a44, [0, y + 0.447, z], [w + 0.31, 0.19, 0.34]);
  for (const s of [1, -1]) {
    b.box(0x7a856f, [0, y + 0.44, z + s * 0.168], [w + 0.314, 0.029, 0.036]);
    b.lathe(
      0x303a44,
      [s * w * 0.5, y + 0.38, z],
      [
        [0.21, 0],
        [0.191, 0.1],
        [0.106, 0.24],
        [0.087, 0.33],
        [0, 0.36],
      ],
      10,
    );
  }
}
export function pavilion(scene, autumn, soft) {
  const b = new Batch();
  const roof = new Batch();
  const beam = autumn ? 0x9e3423 : 0x613c2d,
    accent = autumn ? 0xebb25c : 0xb38551;
  const wood = autumn ? 0xc44126 : 0x85513b;
  // The platform's Y=0 plane is also the archer's stance.
  b.box(0x683f2e, [0, -0.14, 0.8], [28, 0.268, 8]);
  surface(
    scene,
    new T.PlaneGeometry(27.98, 7.99, 8, 4),
    cypressDeck(autumn, soft),
    [0, 0, 0.8],
    [-Math.PI / 2, 0, 0],
  ).name = 'sanded-boards';
  b.box(0xb5875b, [0, -0.038, -3.22], [28, 0.075, 0.072]);
  b.box(0xded3b9, [0, 1.958, 4.74], [27.96, 3.949, 0.13]);
  for (const x of [-13.5, -10.6, 10.6, 13.5])
    for (const z of [-2.85, 4.47]) {
      b.box(wood, [x, 1.96, z], [0.188, 3.92, 0.188]);
      b.box(0x333235, [x, 0.16, z], [0.21, 0.32, 0.21]);
      for (const h of [0.318, 3.077, 3.31]) b.box(accent, [x, h, z], [0.23, 0.035, 0.23]);
      for (let j = 0; j < 4; j++)
        b.box(j % 2 ? beam : wood, [x, 3.35 + j * 0.12, z], [0.38 + j * 0.122, 0.13, 0.385 + j * 0.14]);
    }
  for (let x = -13.5; x <= 13.5; x += 1.5) {
    b.box(wood, [x, 1.89, 4.625], [0.095, 3.78, 0.12]);
    roof.box(0x492d28, [x, 3.926, 0.83], [0.098, 0.192, 8.55]);
  }
  roof.box(0x60392c, [0, 4.04, 0.82], [28, 0.113, 8.7]);
  for (let z = -3.3; z <= 4.88; z += 0.36) roof.box(0x9e6b48, [0, 3.963, z], [28, 0.05, 0.328]);
  for (const z of [-3.207, 4.496]) {
    roof.box(beam, [0, 3.67, z], [28, 0.214, 0.232]);
    roof.box(accent, [0, 3.564, z], [28, 0.035, 0.254]);
  }
  for (const side of [-1, 1]) {
    roof.box(0x292831, [0, 4.54, 0.8 + side * 2.11], [28.6, 0.207, 4.7], [0.189 * side, 0, 0]);
    roof.box(0x3a4347, [0, 4.08, 0.8 + side * 4.45], [28.86, 0.183, 0.21]);
  }
  roof.box(0x434855, [0, 5.074, 0.81], [28.95, 0.36, 0.33]);
  scene.userData.roof = roof.mesh(scene, new T.MeshStandardMaterial({ roughness: 0.82 }));
  scene.userData.roof.name = 'pavilion-roof';
  furnishings(scene, autumn);
  equipmentRoom(scene, soft);
  b.mesh(scene, new T.MeshStandardMaterial({ roughness: 0.7 })).name = 'shooting-hall';
  return { wood, accent, beam };
}

function shelter(scene, wood, accent, beam, soft) {
  const b = new Batch();
  // A freestanding open-sided yatori shelter behind the bank.
  b.box(0x3b332f, [0, 1.238, -30.7], [27, 2.84, 0.14]);
  for (const x of [-13, -10.5, 0, 10.5, 13]) {
    b.box(wood, [x, 1.244, -29.55], [0.142, 2.8, 0.142]);
    b.box(wood, [x, 2.29, -29.55], [0.34, 0.117, 1.62]);
    b.box(accent, [x, 2.18, -29.55], [0.27, 0.117, 0.34]);
  }
  b.box(beam, [0, 2.418, -28.562], [26.96, 0.212, 0.16]);
  tiledRoof(b, 27.61, 2.82, -29.78, 0x303941, soft);
  backstop(scene, b, false, soft);
  b.mesh(scene, new T.MeshStandardMaterial({ roughness: 0.81 })).name = 'dojo';
}

export function buildDojo(scene, autumn, soft) {
  plantGarden(scene, autumn, soft);
  const { wood, accent, beam } = pavilion(scene, autumn, soft);
  shelter(scene, wood, accent, beam, soft);
}

export function windPetals(parent, autumn) {
  const n = 96;
  const path = new T.Shape();
  path.moveTo(0, -0.029);
  path.quadraticCurveTo(-0.037, 0.008, -0.006, 0.027);
  path.lineTo(0, 0.02);
  path.lineTo(0.007, 0.026);
  path.quadraticCurveTo(0.037, 0, 0, -0.029);
  const mesh = new T.InstancedMesh(
    new T.ShapeGeometry(path, 4),
    new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }),
    n,
  );
  const random = sequence(941);
  const items = Array.from({ length: n }, (_, i) => {
    const palette = autumn ? [0xffc881, 0xff772d, 0xff974b] : [0xffeded, 0xffcbda, 0xffaabc];
    mesh.setColorAt(i, new T.Color(palette[i % 3]));
    return [random() * 36, random() * 7, -3 - random() * 24, 0.6 + random()];
  });
  mesh.frustumCulled = false;
  parent.add(mesh);
  mesh.userData.petals = true;
  const anchor = new T.Object3D();
  return (clock, wind, aim) => {
    mesh.visible = !aim;
    if (aim) return;
    for (let i = 0; i < n; i++) {
      const [x, y, z, k] = items[i],
        t = clock * k;
      anchor.position.set(
        ((x + t * 0.23) % 36) - 18 + Math.sin(t * 0.46) * wind,
        7 - ((t * 0.47 + y) % 7),
        z + Math.sin(t) * 0.38,
      );
      anchor.rotation.set(t, t * 0.53, i + Math.sin(t));
      anchor.scale.setScalar(k);
      anchor.updateMatrix();
      mesh.setMatrixAt(i, anchor.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}
