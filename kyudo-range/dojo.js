import { T, Batch, pigment, sequence, surface } from './engine.js?v=20261220';
import { plantGarden } from './garden.js?v=20261220';

function deck(autumn) {
  const random = sequence(82);
  return pigment(1536, 512, (c, w, h) => {
    const row = 512 / 25;
    for (let j = 0; j < 25; j++) {
      const y = j * row;
      c.fillStyle = ['#b57547', '#cf8854', '#cb8856', '#bd7444'][j % 4];
      c.fillRect(0, y, w, row + 1);
      for (let k = 0; k < 50; k++) {
        c.beginPath();
        const x = random() * w,
          t = y + random() * row;
        c.strokeStyle = k % 4 ? '#7a3e242b' : '#ffe99835';
        c.moveTo(x, t);
        c.bezierCurveTo(x + random() * 255, t + 2, x + random() * 300, t - 1.2, x + random() * 329, t);
        c.stroke();
      }
      c.fillStyle = '#623322';
      c.fillRect(0, y, w, 1);
      c.fillRect(random() * w, y, 1, row);
      c.fillStyle = '#fac384';
      c.fillRect(0, y + 1.4, w, 0.9);
    }
    const light = c.createLinearGradient(0, 0, 30, h);
    light.addColorStop(0, autumn ? '#ffd692d2' : '#ffe8b9b9');
    light.addColorStop(0.23, '#f4d9a361');
    light.addColorStop(0.24, '#5430394f');
    light.addColorStop(0.71, '#22172291');
    light.addColorStop(1, '#221b2fc2');
    c.fillStyle = light;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 130; i++) {
      c.fillStyle = autumn ? '#f4a436a8' : '#ffdcd481';
      const x = random() * w,
        y = random() * 121;
      c.fillRect(x, y, 2 + random(), 1.6);
    }
  });
}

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
function pavilion(scene, b, autumn, soft) {
  const roof = new Batch();
  const beam = autumn ? 0x9e3423 : 0x613c2d,
    accent = autumn ? 0xebb25c : 0xb38551;
  const wood = autumn ? 0xc44126 : 0x85513b;
  // The platform's Y=0 plane is also the archer's stance.
  b.box(0x683f2e, [0, -0.14, 0.8], [28, 0.268, 8]);
  surface(
    scene,
    new T.PlaneGeometry(27.98, 7.99, 8, 4),
    new T.MeshStandardMaterial({ map: deck(autumn), roughness: 0.71 }),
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
    if (Math.abs(x) > 1.5)
      for (let h = 0.28; h <= 2.28; h += 0.39) b.box(0xb68e62, [x + 0.69, h, 4.64], [1.38, 0.028, 0.034]);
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
  // A freestanding open-sided yatori shelter behind the bank.
  b.box(0x3b332f, [0, 1.238, -30.7], [27, 2.84, 0.14]);
  for (const x of [-13, -10.5, 0, 10.5, 13]) {
    b.box(wood, [x, 1.244, -29.55], [0.142, 2.8, 0.142]);
    b.box(wood, [x, 2.29, -29.55], [0.34, 0.117, 1.62]);
    b.box(accent, [x, 2.18, -29.55], [0.27, 0.117, 0.34]);
  }
  b.box(beam, [0, 2.418, -28.562], [26.96, 0.212, 0.16]);
  tiledRoof(b, 27.61, 2.82, -29.78, 0x303941, soft);
}

export function backstop(scene, b, arena) {
  const random = sequence(88);
  const map = pigment(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, arena ? '#88683f' : '#574234');
    g.addColorStop(0.45, arena ? '#c7a261' : '#93674a');
    g.addColorStop(0.85, arena ? '#d5b472' : '#bb9063');
    g.addColorStop(1, '#634534');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 22000; i++) {
      c.fillStyle = i % 2 ? '#3e240f45' : '#ffe39944';
      c.fillRect(random() * w, random() * h, arena ? random() * 18 : random() * 3, 1 + random() * 1.8);
    }
  });
  map.wrapS = T.RepeatWrapping;
  map.repeat.set(arena ? 22 : 10, 1);
  const geo = new T.PlaneGeometry(arena ? 57 : 26.2, 1.72, arena ? 32 : 20, 5);
  surface(
    scene,
    geo,
    new T.MeshStandardMaterial({ map, roughness: 1 }),
    [0, 0.548, arena ? -28.762 : -28.61],
    arena ? [0, 0, 0] : [-0.485, 0, 0],
  ).name = arena ? 'straw-weave' : 'azuchi-bank';
  if (!arena) {
    b.box(0x6a4533, [0, 0.473, -29.78], [26.1, 1.6, 1.39]);
    b.box(0x62402f, [0, -0.076, -27.941], [26.19, 0.079, 0.073]);
    b.box(0xa07751, [0, -0.122, -28.23], [26.08, 0.053, 0.48]);
    for (let j = 0; j < 134; j++) {
      const x = 26 * random() - 13;
      b.box(
        j % 3 === 0 ? 0x896249 : 0x825138,
        [x, -0.081, -28.08 - random() * 0.058],
        [random() * 0.061 + 0.005, 0.037, 0.033],
        [0, random(), 0.2 + random()],
      );
    }
  }
}
export function buildDojo(scene, autumn, soft) {
  const b = new Batch();
  plantGarden(scene, b, autumn, soft);
  pavilion(scene, b, autumn, soft);
  backstop(scene, b, false);
  b.mesh(scene, new T.MeshStandardMaterial({ roughness: 0.81 })).name = 'dojo';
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
