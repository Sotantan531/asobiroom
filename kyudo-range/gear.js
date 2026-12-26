import { T, Batch, TAU, pigment, vec, sequence } from './engine.js?v=kyudo20261227';
import { THREADS, FEATHERS } from './flight.js?v=kyudo20261227';
import { makeBow, otherBow } from './stave.js?v=kyudo20261227';
import { MODELS } from './bows.js?v=kyudo20261227';

export const FORWARD = vec(0, 0, -1);
export { LENGTH } from './anchor.js?v=kyudo20261227';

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
function vanes(bakeBackFaces = false) {
  const g = new T.BufferGeometry();
  // A 15 cm fletching leaves the mouth visible around the anchor. Looking
  // from the nock down -Z, the upper vane of the haya curls clockwise (+X).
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
    const u = (z - 0.047) / 0.15;
    // Keep the quill embedded even in the six-sided fallback shaft.
    // The web bows more at its free edge and twists gently along the shaft.
    for (let k = 0; k < 3; k++) {
      const rise = (h - 0.0038) * k / 2;
      const y = 0.0038 + rise;
      const x = 0.005 * (rise / 0.0142) ** 2 + 0.16 * (u - 0.5) * y;
      const j = p.length / 3;
      p.push(x, y, -z);
      uv.push(u, k / 2);
      if (i && k) idx.push(j - 4, j - 3, j - 1, j - 1, j - 3, j);
    }
  });
  // Supporting arrows share the single-sided uniform material. Give the
  // underside its own winding and normals without changing every uniform.
  if (bakeBackFaces) {
    const offset = p.length / 3;
    p.push(...p);
    uv.push(...uv);
    for (let i = idx.length - 1; i >= 0; i--) idx.push(offset + idx[i]);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const b = new Batch();
  for (let i = 0; i < 3; i++) b.add(g, 0xffffff, undefined, [0, 0, (i * TAU) / 3]);
  return b.geometry();
}

// Batch reverses the winding too. Keep instance matrices right-handed so
// the WebGL and software renderers agree on face culling and lighting.
function mirror(g) {
  return new Batch().add(g, 0xffffff, undefined, undefined, [-1, 1, 1]).geometry();
}

function shaftTube(sides) {
  return new T.CylinderGeometry(0.0045, 0.0045, 0.947, sides).rotateX(Math.PI / 2).translate(0, 0, -0.482);
}

function bindings(thread, color, sides) {
  thread.add(new T.CylinderGeometry(0.006, 0.006, 0.025, sides), color, [0, 0, -0.035], [Math.PI / 2, 0, 0]);
  thread.add(new T.CylinderGeometry(0.006, 0.006, 0.016, sides), color, [0, 0, -0.204], [Math.PI / 2, 0, 0]);
}

function fittings(steel, compact) {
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
    compact ? 6 : 10,
    [-Math.PI / 2, 0, 0],
  );
  for (const s of [-1, 1])
    steel.tube(
      0xfffde2,
      [
        [0, 0, -0.023],
        [0.0005 * s, 0, -0.012],
        [0.0042 * s, 0, 0.003],
      ],
      0.0034,
      compact ? 4 : 5,
      compact ? 2 : 5,
    );
}

export function buildGear(scene, soft) {
  const yumi = makeBow(scene, soft);
  const arrowPool = Array.from({ length: 24 }, () => new T.Object3D()),
    npcPool = arrowPool.map(() => new T.Object3D());
  // The review must leave the actual shaft in the target and leave the
  // circular pool intact even in a six-person, four-arrow team match.
  const replayArrow = new T.Object3D(), spareArrow = new T.Object3D();
  const all = arrowPool.concat(npcPool, replayArrow, spareArrow),
    batches = [];
  for (const a of all) {
    a.visible = false;
    a.otoya = a === spareArrow;
  }
  function batch(geo, mat, otoya) {
    const m = new T.InstancedMesh(geo, mat, all.length);
    m.count = 0;
    m.frustumCulled = false;
    m.userData.arrowBatch = true;
    m.userData.otoya = otoya;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.push(m);
    scene.add(m);
    return mat;
  }
  const steel = new Batch(),
    thread = new Batch();
  fittings(steel, false);
  bindings(thread, 0xffffff, 8);
  const shaftMat = batch(
    shaftTube(9),
    new T.MeshStandardMaterial({ roughness: 0.5 }),
  );
  const haya = vanes();
  const featherMat = batch(haya, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.87 }), false);
  batch(mirror(haya), featherMat, true);
  const threadMat = batch(thread.geometry(), new T.MeshStandardMaterial({ roughness: 0.73 }));
  batch(steel.geometry(), new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.44, roughness: 0.39 }));
  let feather;
  function set(c) {
    yumi.set(c);
    shaftMat.color.set(c.arrow === 'carbon' ? '#30343a' : c.arrow === 'bamboo' ? '#c9955a' : '#bcc6d4');
    shaftMat.metalness = c.arrow === 'dural' ? 0.4 : 0;
    threadMat.color.set((THREADS[c.thread] || THREADS.red).color);
    const key = Object.hasOwn(FEATHERS, c.feather) ? c.feather : 'white';
    if (key === feather) return;
    feather = key;
    const old = featherMat.map;
    featherMat.map = feathers(feather);
    if (!old) featherMat.needsUpdate = true;
    old?.dispose();
  }
  // Only the vanes split by hand. All other parts share one batch each.
  function sync() {
    for (const b of batches) b.count = 0;
    for (const a of all)
      if (a.visible) {
        a.updateMatrix();
        for (const b of batches) {
          const hand = b.userData.otoya;
          if (hand === undefined || hand === a.otoya) b.setMatrixAt(b.count++, a.matrix);
        }
      }
    for (const b of batches) {
      b.visible = b.count > 0;
      b.instanceMatrix.needsUpdate = b.visible;
    }
  }
  return { ...yumi, arrowPool, npcPool, replayArrow, spareArrow, set, sync };
}

export function supportingGear(soft = true) {
  const bows = Object.fromEntries(Object.values(MODELS).map((model) => [
    'yumi-' + model.id, otherBow(model, soft),
  ]));
  const arrow = new Batch();
  arrow.add(shaftTube(6), 0x999693);
  fittings(arrow, true);
  arrow.add(vanes(true), 0xf5ebce);
  bindings(arrow, 0xc9422b, 6);
  const shaft = arrow.geometry();
  return { ...bows, shaft, otoya: mirror(shaft) };
}
