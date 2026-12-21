// In local bow coordinates the bow hand is at the origin, the nock is
// (25, 60, 180..830) mm and the arrow flies along -Z. Do not move the
// nock to fit a hand. Both actors and the flight solver follow this joint.
import { T, Batch, TAU, pigment, vec, sequence, surface } from './engine.js?v=20261220';
import { THREADS, FEATHERS, GRIPS } from './flight.js?v=20261220';

export const FORWARD = vec(0, 0, -1);
export const LENGTH = 0.995;
export function bowZ(y, d) {
  const q = (y + 0.72) / 2.2,
    qg = 0.72 / 2.2;
  const natural = (q) => 0.11 * Math.sin(q * TAU) - 0.045 * Math.sin(q * 2 * TAU);
  const u = y < 0 ? -y / 0.72 : y / 1.48;
  return natural(q) - natural(qg) + (0.18 + d * 0.3) * Math.pow(Math.abs(u), 1.7);
}

function stave(fine) {
  const rings = fine ? 72 : 24,
    n = fine ? 16 : 8;
  const p = [],
    uv = [],
    idx = [],
    color = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings,
      y = -0.72 + t * 2.2,
      r = 0.01 + 0.008 * Math.sin(t * Math.PI),
      k = 1 - 0.18 * t;
    for (let j = 0; j <= n; j++) {
      const a = (j * TAU) / n,
        x = Math.cos(a),
        z = Math.sin(a);
      const shape = (v) => Math.sign(v) * Math.sqrt(Math.abs(v));
      p.push(r * shape(x) * k, y, r * 0.65 * shape(z));
      uv.push(j / n, t);
      const band = Math.abs(z) < 0.25 ? 0.59 : Math.abs(z) < 0.6 ? 1.26 : 0.99;
      color.push(band, band, band);
      if (i && j < n) {
        const l = (i - 1) * (n + 1) + j,
          u = l + n + 1;
        idx.push(l, u, l + 1, l + 1, u, u + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function bend(geo, draw) {
  const p = geo.attributes.position;
  const neutral = (geo.userData.rest ??= new Float32Array(p.array));
  for (let i = 0; i < p.count; i++) p.setZ(i, neutral[3 * i + 2] + bowZ(p.getY(i), draw));
  p.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

function spiral(y, h, r, turns, width, steps = 18) {
  const path = [];
  for (let i = 0; i <= turns * steps; i++) {
    const t = i / steps;
    path.push([Math.cos(TAU * t) * r, y + (t * h) / turns, Math.sin(TAU * t) * r]);
  }
  return new Batch().tube(0xffffff, path, width, 5, path.length - 1).geometry();
}

function makeBow(scene, soft) {
  const bow = new T.Group();
  scene.add(bow);
  const wood = new T.MeshStandardMaterial({
    roughness: 0.35,
    vertexColors: true,
    map: pigment(64, 256, (c) => {
      c.fillStyle = '#f8eeda';
      c.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 45; i++) {
        c.strokeStyle = i % 3 ? '#aa734338' : '#fffdfd90';
        c.beginPath();
        c.moveTo(i * 1.5, 0);
        c.bezierCurveTo(i * 1.5 + 4, 90, i * 1.5 - 3, 190, i * 1.5 + 1, 256);
        c.stroke();
      }
    }),
  });
  const grip = new T.MeshStandardMaterial({ roughness: 0.91 });
  const binding = grip.clone(),
    winding = grip.clone();
  const fittings = new T.MeshStandardMaterial({ metalness: 0.42, roughness: 0.38 });
  // Only the stave and its bindings change shape, on a draw step. Preserve
  // the 2.20 m asymmetry and the reference edge above the arrow pass.
  const parts = [];
  const attach = (g, m, name) => {
    m.vertexColors = true;
    const part = surface(bow, g, m, [0, 0, 0]);
    part.name = name;
    parts.push(part);
  };
  attach(stave(!soft), wood, 'yumi');
  const cord = new Batch();
  for (const y of [-0.65, -0.37, -0.13, 0.073, 0.339, 0.54, 1.1, 1.425])
    cord.add(new T.CylinderGeometry(0.019, 0.019, 0.027, 10, 2), 0xffffff, [0, y, 0]);
  const metal = new Batch();
  for (const y of [-0.704, 1.46]) {
    metal.lathe(
      0xbf8c46,
      [0, y, 0],
      [
        [0, -0.017],
        [0.014, -0.017],
        [0.015, 0],
        [0.01, 0.017],
        [0, 0.017],
      ],
      10,
    );
  }
  for (const y of [-0.126, 0.056, 0.324, 0.349])
    metal.add(new T.CylinderGeometry(y > 0.2 ? 0.033 : 0.023, y > 0.2 ? 0.033 : 0.023, 0.004, 12), 0xd5a34c, [
      0,
      y,
      0,
    ]);
  attach(cord.geometry(), binding, 'silk-bindings');
  attach(metal.geometry(), fittings, 'nocks');
  const leather = new Batch(),
    cane = new Batch();
  leather.add(new T.CylinderGeometry(0.023, 0.026, 0.153, 16, 7), 0xffffff, [0, -0.032, 0]);
  if (!soft) leather.add(spiral(-0.109, 0.149, 0.0248, 9, 0.0014), 0xb2b4ad);
  cane.add(new T.CylinderGeometry(0.032, 0.029, 0.238, 16, 12), 0xd3ad73, [0, 0.204, 0]);
  cane.add(spiral(0.088, 0.23, 0.031, soft ? 12 : 25, 0.0024, soft ? 8 : 16), 0xf6daa1);
  attach(leather.geometry(), grip, 'grip');
  attach(cane.geometry(), winding, 'yazurito');
  const cordPoints = new T.BufferGeometry().setFromPoints([vec(), vec(), vec()]);
  const string = new T.Line(cordPoints, new T.LineBasicMaterial({ color: 0xffefc5, transparent: true }));
  bow.add(string);
  let last = -1;
  function draw(d, snap = 0, nocked = 1) {
    if (Math.abs(last - d) > 0.0001) {
      for (const p of parts) bend(p.geometry, d);
      last = d;
    }
    const points = cordPoints.attributes.position;
    points.setXYZ(0, 0, 1.48, bowZ(1.48, d));
    points.setXYZ(1, 0.025 * nocked + snap, 0.06, 0.18 + 0.65 * d + snap * 0.54);
    points.setXYZ(2, 0, -0.72, bowZ(-0.72, d));
    points.needsUpdate = true;
    cordPoints.computeBoundingSphere();
  }
  draw(0, 0, 0);
  let fading = false;
  function fade(amount) {
    const next = amount > 0;
    if (!next && !fading) return;
    for (const { material: m } of parts) {
      if (next !== fading) {
        m.transparent = next;
        m.depthWrite = !next;
        m.needsUpdate = true;
      }
      m.opacity = 1 - amount * 0.72;
    }
    string.material.opacity = 1 - amount * 0.52;
    fading = next;
  }
  function set(c) {
    const paint = {
      urushi: c.bow === 'bamboo' ? '#842d25' : c.bow === 'carbon' ? '#18212b' : '#45242b',
      smoked: '#8b6541',
      natural: '#ceb179',
    };
    wood.color.set(paint[c.finish]);
    wood.roughness = c.finish === 'urushi' ? 0.24 : 0.76;
    grip.color.set(GRIPS[c.grip].color);
    binding.color.set(THREADS[c.thread].color);
  }
  return { bow, set, draw, fade };
}

function feathers(key) {
  const random = sequence(164);
  return pigment(256, 64, (c) => {
    c.fillStyle = FEATHERS[key].color;
    c.fillRect(0, 0, 256, 64);
    if (key === 'hawk' || key === 'eagle')
      for (let i = -25; i < 256; i += 51) {
        c.fillStyle = key === 'hawk' ? '#382723db' : '#14110fbb';
        c.beginPath();
        c.moveTo(i, 64);
        c.quadraticCurveTo(i + 23, 30, i + 44, 0);
        c.lineTo(i + 65, 0);
        c.lineTo(i + 16, 64);
        c.fill();
      }
    for (let i = -64; i < 300; i += 3) {
      c.strokeStyle = i % 2 ? '#3e2c341a' : '#fff6e47f';
      c.beginPath();
      c.moveTo(i, 64);
      c.quadraticCurveTo(i + 17, 30, i + 45 + 3 * random(), 0);
      c.stroke();
    }
    c.fillStyle = '#7d623d77';
    c.fillRect(0, 61, 256, 3);
  });
}
function vane() {
  const g = new T.BufferGeometry();
  // A 15 cm fletching leaves the mouth visible around the anchor.
  const rows = [
    [0.047, 0.005],
    [0.056, 0.012],
    [0.071, 0.017],
    [0.106, 0.018],
    [0.141, 0.017],
    [0.177, 0.013],
    [0.197, 0.005],
  ];
  const p = [],
    uv = [],
    idx = [];
  rows.forEach(([z, h], i) => {
    p.push(0, 0.004, -z, 0.003, h, -z);
    const u = (z - 0.047) / 0.15;
    uv.push(u, 0, u, h / 0.018);
    if (i) {
      const j = 2 * i;
      idx.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
  });
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const b = new Batch();
  for (let i = 0; i < 3; i++) b.add(g, 0xffffff, undefined, [0, 0, (i * TAU) / 3]);
  return b.geometry();
}
export function buildGear(scene, soft) {
  const yumi = makeBow(scene, soft);
  const arrowPool = Array.from({ length: 24 }, () => new T.Object3D()),
    npcPool = arrowPool.map(() => new T.Object3D());
  const all = arrowPool.concat(npcPool),
    batches = [];
  for (const a of all) a.visible = false;
  function batch(geo, mat) {
    const m = new T.InstancedMesh(geo, mat, all.length);
    m.count = 0;
    m.frustumCulled = false;
    m.userData.arrowBatch = true;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.push(m);
    scene.add(m);
    return mat;
  }
  const steel = new Batch(),
    thread = new Batch();
  // The tip, not the centre of the shaft, lies at the integrated point.
  steel.lathe(
    0xd2d4dd,
    [0, 0, -0.951],
    [
      [0, -0.002],
      [0.006, -0.002],
      [0.006, 0.03],
      [0.004, 0.039],
      [0, 0.044],
    ],
    10,
    [-Math.PI / 2, 0, 0],
  );
  thread.add(new T.CylinderGeometry(0.006, 0.006, 0.025, 8), 0xffffff, [0, 0, -0.035], [Math.PI / 2, 0, 0]);
  thread.add(new T.CylinderGeometry(0.006, 0.006, 0.016, 8), 0xffffff, [0, 0, -0.204], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1])
    steel.tube(
      0xfffde2,
      [
        [0, 0, -0.023],
        [0.0005 * s, 0, -0.012],
        [0.0042 * s, 0, 0.003],
      ],
      0.0034,
      5,
      5,
    );
  const shaftMat = batch(
    new T.CylinderGeometry(0.0045, 0.0045, 0.947, 9).rotateX(Math.PI / 2).translate(0, 0, -0.482),
    new T.MeshStandardMaterial({ roughness: 0.5 }),
  );
  const featherMat = batch(vane(), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.87 }));
  const threadMat = batch(thread.geometry(), new T.MeshStandardMaterial({ roughness: 0.73 }));
  batch(steel.geometry(), new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.44, roughness: 0.39 }));
  let feather;
  function set(c) {
    yumi.set(c);
    shaftMat.color.set(c.arrow === 'carbon' ? '#30343a' : c.arrow === 'bamboo' ? '#c9955a' : '#bcc6d4');
    shaftMat.metalness = c.arrow === 'dural' ? 0.4 : 0;
    threadMat.color.set(THREADS[c.thread].color);
    if (c.feather === feather) return;
    feather = c.feather;
    const old = featherMat.map;
    featherMat.map = feathers(feather);
    if (!old) featherMat.needsUpdate = true;
    old?.dispose();
  }
  // Compact the pool. Avoid dispatching 48 invisible shafts, tips and vanes.
  function sync() {
    let n = 0;
    for (const a of all)
      if (a.visible) {
        a.updateMatrix();
        for (const b of batches) b.setMatrixAt(n, a.matrix);
        n++;
      }
    for (const b of batches) {
      b.count = n;
      b.visible = n > 0;
      b.instanceMatrix.needsUpdate = n > 0;
    }
  }
  return { ...yumi, arrowPool, npcPool, set, sync };
}

// A lighter yumi for the starting line. Tension is selected per competitor.
function otherBow(draw) {
  const y = new Batch();
  y.add(stave(false), 0x58352b);
  y.add(new T.CylinderGeometry(0.027, 0.025, 0.232, 7, 3), 0xe5c28d, [0, 0.2, 0]);
  for (const h of [-0.1, 0.063, 0.341]) y.add(new T.CylinderGeometry(0.024, 0.024, 0.035, 7), 0x872622, [0, h, 0]);
  const g = y.geometry();
  bend(g, draw);
  const t = [0.025 * draw, 0.06, 0.18 + 0.65 * draw],
    b = new Batch();
  b.add(g);
  for (const end of [1.48, -0.72]) b.tube(0xece2ce, [t, [0, end, bowZ(end, draw)]], 0.0025, 3, 1);
  return b.geometry();
}

// The bow's deformation between brace and full draw is linear in draw.
// Keep one instanced mesh and one scalar per archer. Both the string and
// the drawing hand use this local nock, including at release.
export function supportingGear() {
  const yumi = otherBow(0),
    full = otherBow(1);
  for (const k of ['position', 'normal']) yumi.morphAttributes[k] = [full.getAttribute(k)];
  yumi.computeBoundingSphere();
  const shaft = new Batch();
  shaft.add(new T.CylinderGeometry(0.005, 0.005, 0.99, 6), 0x999693, [0, 0, -0.496], [Math.PI / 2, 0, 0]);
  shaft.add(vane(), 0xf5ebce);
  shaft.add(new T.CylinderGeometry(0.006, 0.006, 0.025, 6), 0xc9422b, [0, 0, -0.035], [Math.PI / 2, 0, 0]);
  return { yumi, shaft: shaft.geometry() };
}
