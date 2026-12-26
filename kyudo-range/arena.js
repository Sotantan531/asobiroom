// The university championship keeps the four-field geometry, stool and
// officials' rows, straw backstop, crested curtain, two decks and domed truss.
import { T, Batch, pigment, sequence } from './engine.js?v=kyudo20261227';
import { printSigns } from './signs.js?v=kyudo20261227';
import { ledger } from './equipment-room.js?v=kyudo20261227';
import { backstop } from './azuchi.js?v=kyudo20261227';

import { gallery, hallFloor } from './gallery.js?v=kyudo20261227';

const geos = new Map(),
  materials = new Map();
function mat(color, roughness = 0.85) {
  const key = color + ':' + roughness;
  if (!materials.has(key))
    materials.set(key, new T.MeshStandardMaterial({ color, roughness, flatShading: true }));
  return materials.get(key);
}
function boxGeo(w, h, d) {
  const key = [w, h, d].join(':');
  if (!geos.has(key)) geos.set(key, new T.BoxGeometry(w, h, d));
  return geos.get(key);
}
function mesh(g, m, x = 0, y = 0, z = 0, parent) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function box(w, h, d, x, y, z, m, parent) {
  return mesh(boxGeo(w, h, d), m, x, y, z, parent);
}
const tempObject = new T.Object3D();
function batch(g, m, items, parent, colors = null) {
  const o = new T.InstancedMesh(g, m, items.length);
  for (let i = 0; i < items.length; i++) {
    let a = items[i];
    tempObject.position.set(a[0], a[1], a[2]);
    tempObject.rotation.set(0, a[6] || 0, 0);
    tempObject.scale.set(a[3] ?? 1, a[4] ?? 1, a[5] ?? 1);
    tempObject.updateMatrix();
    o.setMatrixAt(i, tempObject.matrix);
    if (colors) o.setColorAt(i, new T.Color(colors[i % colors.length]));
  }
  o.computeBoundingSphere();
  parent.add(o);
  return o;
}
function beamBatch(items, material, parent) {
  const geo = geos.get('beam6') || new T.CylinderGeometry(1, 1, 1, 6, 1);
  geos.set('beam6', geo);
  const o = new T.InstancedMesh(geo, material, items.length),
    a = new T.Vector3(),
    b = new T.Vector3(),
    dir = new T.Vector3();
  for (let i = 0; i < items.length; i++) {
    const v = items[i];
    a.set(v[0], v[1], v[2]);
    b.set(v[3], v[4], v[5]);
    dir.subVectors(b, a);
    tempObject.position.copy(a).add(b).multiplyScalar(0.5);
    tempObject.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize());
    tempObject.scale.set(v[6], dir.length(), v[6]);
    tempObject.updateMatrix();
    o.setMatrixAt(i, tempObject.matrix);
  }
  o.computeBoundingSphere();
  o.userData.essentialBeam = true;
  parent.add(o);
  return o;
}
function arenaFlagTexture() {
  const map = pigment(512, 128, (x) => {
    x.fillStyle = '#f4f4e9';
    x.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 4; i++) {
      x.save();
      x.translate(i * 128 + 64, 64);
      x.scale(0.44, 0.66);
      x.translate(-i * 128 - 64, -64);
      x.strokeStyle = i % 2 ? '#71647c' : '#4d5f77';
      x.fillStyle = x.strokeStyle;
      x.lineWidth = 4;
      x.beginPath();
      x.arc(64 + i * 128, 64, 27, 0, Math.PI * 2);
      x.stroke();
      for (let j = 0; j < 5; j++) {
        const a = (j * Math.PI * 2) / 5;
        x.beginPath();
        x.arc(64 + i * 128 + Math.cos(a) * 11, 64 + Math.sin(a) * 11, 8, 0, 7);
        x.fill();
      }
      x.restore();
    }
    x.fillStyle = '#aea687';
    x.fillRect(0, 2, 512, 3);
    x.fillRect(0, 123, 512, 3);
  });
  map.wrapS = T.RepeatWrapping;
  map.repeat.set(8, 1);
  return map;
}
// Separate 1×2 m mats with dark woven hems. A single instanced strip
// contains three mats from the front to the back of the raised platform.
function matCover() {
  const random = sequence(888);
  const map = pigment(240, 648, (c, w, h) => {
    c.fillStyle = '#abaf89';
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      c.fillStyle = random() < 0.5 ? '#5447302b' : '#fff6cb40';
      c.fillRect(0, y, w, 1);
      for (let x = 0; x < w; x += 13) {
        c.fillStyle = random() < 0.5 ? '#53433629' : '#fff2c92c';
        c.fillRect(x + (y % 4), y, 2, 2);
      }
    }
    for (let x = 0; x < w; x += 120) {
      c.fillStyle = '#38483a';
      c.fillRect(x, 0, 5, h);
      c.fillStyle = '#677556';
      c.fillRect(x + 1, 0, 2, h);
    }
    for (let y = 0; y < h; y += h / 3) {
      c.fillStyle = '#514730';
      c.fillRect(0, y, w, 1);
      c.fillStyle = '#d1cdb1';
      c.fillRect(0, y + 1, w, 1);
    }
  });
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, roughness: 0.937 });
}

function curtain() {
  const g = new T.PlaneGeometry(58, 1.25, 348, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    const wave = Math.sin(x * Math.PI * 2);
    p.setZ(i, wave * (0.043 - 0.026 * y));
    p.setY(i, y - (1 + Math.cos((Math.PI * x) / 1.45)) * 0.022);
  }
  g.computeVertexNormals();
  return g;
}

export function buildArena(g, soft) {
  const signs = [];
  const trim = new Batch();
  g.name = 'sage-arena';
  const wood = mat('#a58b67'),
    blue = mat('#4a6b88');
  box(90, 0.13, 82, 0, -0.17, -12, hallFloor(), g).name = 'sage-floor-sheet';
  const lines = [];
  for (const x of [-28, -14, 0, 14, 28]) lines.push([x, -0.098, -13, 0.045, 0.006, 41]);
  for (const z of [-33, -28, -3, 1.9, 6.5]) lines.push([0, -0.098, z, 58, 0.006, 0.045]);
  batch(boxGeo(1, 1, 1), mat('#edf1e6'), lines, g);
  box(56, 0.23, 5.8, 0, 0.025, 0.15, wood, g).name = 'raised-shooting-platform';
  const tatami = [];
  for (let i = 0; i < 28; i++) tatami.push([-27 + i * 2, 0.15, 0.155, 1.997, 0.02, 5.6]);
  batch(boxGeo(1, 1, 1), matCover(), tatami, g).name = 'tatami';
  for (const z of [-2.7, 3.05]) box(56, 0.06, 0.09, 0, 0.17, z, mat('#6b6d50'), g);
  const chairs = [],
    chairBeams = [];
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 36; i++) {
      const x = -26.3 + i * 1.5,
        z = 3.8 + row * 1.25;
      chairs.push([x, 0.359, z, 0.48, 0.055, 0.46], [x, 0.682, z + 0.196, 0.48, 0.263, 0.056]);
      for (const dx of [-0.2, 0.2]) {
        chairBeams.push(
          [x + dx, -0.105, z - 0.19, x + dx, 0.36, z + 0.156, 0.012],
          [x + dx, -0.105, z + 0.2, x + dx, 0.36, z - 0.15, 0.012],
          [x + dx, 0.36, z + 0.156, x + dx, 0.801, z + 0.2, 0.012],
        );
      }
    }
  batch(boxGeo(1, 1, 1), mat('#4e6c73'), chairs, g);
  beamBatch(chairBeams, mat('#9ea9a7'), g);
  const desk = new Batch();
  for (const x of [-10, 10]) {
    desk.box(0xa58b67, [x, 0.574, 6.2], [4.5, 0.089, 0.95]);
    desk.box(0xf5f2e7, [x, 0.634, 6.2], [4.62, 0.031, 1.03]);
    for (const s of [-1, 1]) {
      desk.box(0xe2e1d9, [x, 0.324, 6.2 + s * 0.502], [4.62, 0.59, 0.023]);
      for (const end of [-1.896, 1.896])
        desk.box(0x4b6068, [x + end, 0.232, 6.2 + s * 0.351], [0.058, 0.672, 0.058]);
    }
    for (const k of [-1, 0, 1]) ledger(desk, x + k * 1.486, 0.654, 6.2, Math.PI);
    signs.push(['記録・審判', 1.71, 0.256, x, 0.343, 5.682, '#324c51', '#edece2', Math.PI]);
  }
  desk.mesh(g, new T.MeshStandardMaterial({ roughness: 0.76 })).name = 'officials-table';
  // Temporary backstop has timber frames and layered straw pads, no earth bank.
  const frames = [];
  for (let i = 0; i < 30; i++) {
    const x = -27.55 + i * 1.9;
    trim.box(0xb5996b, [x, 0.682, -28.56], [1.82, 1.575, 0.754]);
    frames.push([x - 0.94, 0.71, -28.243, 0.07, 1.5, 0.1], [x + 0.94, 0.71, -28.243, 0.07, 1.5, 0.1]);
  }
  backstop(g, trim, true, soft);
  batch(boxGeo(1, 1, 1), wood, frames, g);
  box(58, 0.08, 0.13, 0, 1.52, -28.23, wood, g);
  mesh(
    curtain(),
    new T.MeshStandardMaterial({ map: arenaFlagTexture(), side: T.DoubleSide, roughness: 1 }),
    0,
    2.24,
    -29.05,
    g,
  ).name = 'white-mon-curtain';
  trim.box(0x383e4a, [0, 2.865, -29.08], [58.2, 0.057, 0.074]);
  for (let x = -29; x <= 29; x += 2.9) trim.box(0x4a555c, [x, 1.427, -29.244], [0.066, 3.049, 0.067]);
  gallery(g, trim, signs, soft);
  const flags = ['青葉', '白樺', '若葉', '明星', '清流', '暁'];
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.4) / 12) * Math.PI * 2,
      x = Math.cos(a) * 37.925,
      z = -12 + Math.sin(a) * 30.925;
    signs.push([
      flags[i % 6] + '大学',
      1.7,
      1.05,
      x,
      4.25,
      z,
      '#f4f0db',
      ['#384e7b', '#62456f', '#3f6a62'][i % 3],
      Math.atan2(-x, -(z + 12)),
    ]);
  }
  const domeGeo = new T.BufferGeometry(),
    dp = [],
    di = [];
  for (let j = 0; j <= 10; j++)
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI;
      dp.push(43 * Math.cos(a), 8 + 7.2 * Math.sin(a), -49 + j * 7.4);
    }
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 24; i++) {
      const k = j * 25 + i;
      di.push(k, k + 1, k + 25, k + 1, k + 26, k + 25);
    }
  domeGeo.setAttribute('position', new T.Float32BufferAttribute(dp, 3));
  domeGeo.setIndex(di);
  domeGeo.computeVertexNormals();
  const dome = mesh(
    domeGeo,
    new T.MeshStandardMaterial({ color: '#6e86a1', side: T.DoubleSide, roughness: 1 }),
    0,
    0,
    0,
    g,
  );
  dome.name = 'blue-truss-dome';
  const trusses = [];
  for (let z = -43; z <= 19; z += 6.2)
    for (let i = 0; i < 16; i++) {
      const x1 = -42 + i * 5.25,
        x2 = x1 + 5.25,
        y1 = 8.1 + 6.9 * Math.sqrt(Math.max(0, 1 - (x1 / 42) ** 2)),
        y2 = 8.1 + 6.9 * Math.sqrt(Math.max(0, 1 - (x2 / 42) ** 2));
      trusses.push(
        [x1, y1, z, x2, y2, z, 0.055],
        [x1, y1 - 0.55, z, x2, y2 - 0.55, z, 0.038],
        [x1, y1, z, x2, y2 - 0.55, z, 0.025],
      );
    }
  for (const x of [-38, -26, -13, 0, 13, 26, 38]) {
    const y = 8.1 + 6.9 * Math.sqrt(1 - (x / 42) ** 2);
    for (let z = -43; z < 19; z += 6.2) trusses.push([x, y, z, x, y, z + 6.2, 0.04]);
  }
  beamBatch(trusses, blue, g);
  const lights = [];
  for (const x of [-32, -16, 0, 16, 32])
    for (let z = -37; z <= 12; z += 7) {
      const y = 8 + 6.9 * Math.sqrt(1 - (x / 42) ** 2) - 0.8;
      lights.push([x, y, z, 1.0, 0.045, 0.5]);
    }
  batch(boxGeo(1, 1, 1), new T.MeshBasicMaterial({ color: '#fffbe6' }), lights, g).name = 'high-bay-lights';
  signs.push(['大学選手権　特設弓道会場', 14, 1.7, 0, 6.3, -43, '#253e69', '#eeefe6']);
  signs.push(['一射、一心。', 5, 0.7, 0, 4.7, -43, '#ecebdc', '#4b627d']);

  // Acoustic baffles at the ends of the hall prevent exterior light leaking
  // through the stands. The existing championship colors stay on the roof.
  trim.box(0x485f80, [0, 7, -44], [85, 14, 0.4]);
  trim.box(0x485f80, [0, 7, 21], [85, 14, 0.4]);
  for (const x of [-42, 42]) trim.box(0x506b87, [x, 4, -12], [0.44, 8, 68]);
  for (let x = -40; x <= 40; x += 4) trim.box(0x708db1, [x, 6, -43.7], [0.2, 12, 0.24]);
  trim.mesh(g, new T.MeshStandardMaterial({ roughness: 0.77 }));
  printSigns(g, signs);
}
