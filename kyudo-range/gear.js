import { T, Batch, TAU, pigment, vec, sequence } from './engine.js?v=20261224r1';
import { THREADS, FEATHERS } from './flight.js?v=20261224r1';
import { makeBow, otherBow } from './stave.js?v=20261224r1';
import { MODELS } from './bows.js?v=20261224r1';

export const FORWARD = vec(0, 0, -1);
export { LENGTH } from './anchor.js?v=20261224r1';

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
  // The review must leave the actual shaft in the target and leave the
  // circular pool intact even in a six-person, four-arrow team match.
  const replayArrow = new T.Object3D();
  const all = arrowPool.concat(npcPool, replayArrow),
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
    threadMat.color.set((THREADS[c.thread] || THREADS.red).color);
    const key = Object.hasOwn(FEATHERS, c.feather) ? c.feather : 'white';
    if (key === feather) return;
    feather = key;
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
  return { ...yumi, arrowPool, npcPool, replayArrow, set, sync };
}


export function supportingGear(soft = true) {
  const bows = Object.fromEntries(Object.values(MODELS).map((model) => [
    'yumi-' + model.id, otherBow(model, soft),
  ]));
  const shaft = new Batch();
  shaft.add(new T.CylinderGeometry(0.0046, 0.0046, 0.99, 6), 0x999693, [0, 0, -0.496], [Math.PI / 2, 0, 0]);
  shaft.add(vane(), 0xf5ebce);
  shaft.add(new T.CylinderGeometry(0.006, 0.006, 0.025, 6), 0xc9422b, [0, 0, -0.035], [Math.PI / 2, 0, 0]);
  return { ...bows, shaft: shaft.geometry() };
}
