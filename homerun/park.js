import { meshTools, disposeModel } from '../asobi-mesh.js?v=20261220';
import {
  setFieldConfig,
  fenceHeight,
  fenceDistance,
  makeStadiumCollision,
} from '../homerun-fielding.js?v=stands20261211';
import { createGallery, addBallparkDetails, fieldSurfaces } from './gallery.js?v=20261220';
// Each venue uses the same analytical fence curve for meshes and ball simulation.
export const VENUES = {
  classic: {
    name: 'GREEN PARK',
    center: 122,
    left: 100,
    right: 100,
    height: 3.5,
    sky: 0xa5cee5,
    ground: 0x52674c,
    turf: 0x327644,
    stripe: 0x429554,
    soil: 0xab6342,
    wall: 0x214838,
    seat: 0x34604c,
    trim: 0xe4d9c3,
    rows: 15,
  },
  dome: {
    name: 'SKY DOME',
    center: 122,
    left: 97,
    right: 97,
    height: 4.6,
    sky: 0x283b54,
    ground: 0x374348,
    turf: 0x32754b,
    stripe: 0x367c4c,
    soil: 0xb98561,
    wall: 0x213956,
    seat: 0x345178,
    trim: 0xc4d5df,
    rows: 20,
  },
  bay: {
    name: 'BAY FIELD',
    center: 116,
    left: 94,
    right: 98,
    height: 2.8,
    sky: 0xf1c6a0,
    ground: 0x51716c,
    turf: 0x407e4a,
    stripe: 0x4a8b54,
    soil: 0xb37c55,
    wall: 0x304e64,
    seat: 0x41677d,
    trim: 0xf2e0cb,
    rows: 10,
  },
};

export function dimensions(id, practice) {
  const { left, right, center, height } = VENUES[id];
  return practice ? { left, right, center, height } : { center: 122, left: 100, right: 100, height: 3.5 };
}
// Normalize the static parts to one geometry per finish. Dynamic sections,
// scoreboards, signs and instances stay separate for independent culling.
function batchStadium(T, Batch, root) {
  root.updateMatrixWorld(true);
  const batches = new Map(),
    meshes = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.material.isMeshStandardMaterial || o.material.transparent) return;
    const m = o.material;
    const key = [m.map?.uuid || '', Math.round(m.roughness * 4), Math.round(m.metalness * 4), m.side].join(':');
    if (!batches.has(key)) {
      const mat = m.clone();
      mat.color.set(0xffffff);
      batches.set(key, { batch: new Batch(), mat });
    }
    const pos = new T.Vector3(),
      scale = new T.Vector3(),
      q = new T.Quaternion();
    o.matrixWorld.decompose(pos, q, scale);
    const e = new T.Euler().setFromQuaternion(q);
    batches.get(key).batch.add(o.geometry, m.color, pos.toArray(), [e.x, e.y, e.z], scale.toArray());
    meshes.push(o);
  });
  for (const obj of meshes) {
    obj.removeFromParent();
    obj.geometry.dispose();
    obj.material.dispose();
  }
  for (const { batch, mat } of batches.values()) batch.mesh(root, mat);
}

export function openPark(T, scene, renderer, skyLight, sun, id, practice) {
  const v = VENUES[id],
    dim = dimensions(id, practice);
  const Batch = meshTools(T);
  let stadiumCollision;
  const stadiumGroup = new T.Group();
  setFieldConfig(dim);
  scene.add(stadiumGroup);
  const G = stadiumGroup;
  scene.background.setHex(v.sky);
  scene.fog.color.setHex(v.sky);
  scene.fog.near = id === 'dome' ? 200 : 160;
  scene.fog.far = id === 'dome' ? 380 : 340;
  skyLight.color.setHex(id === 'dome' ? 0xdce8ff : 0xeaf6ff);
  skyLight.intensity = id === 'dome' ? 1.98 : id === 'bay' ? 1.7 : 1.85;
  skyLight.groundColor.setHex(id === 'bay' ? 0xd6a184 : 0x959f89);
  sun.position.set(id === 'bay' ? 32 : -46, id === 'bay' ? 32 : 57, -24);
  sun.color.setHex(id === 'bay' ? 0xffc58a : 0xfff2dc);
  sun.intensity = id === 'dome' ? 1.85 : 2.5;
  const makeMat = (color, roughness = 0.85, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
  const turf = makeMat(v.turf),
    stripe = makeMat(v.stripe),
    soil = makeMat(v.soil),
    padding = makeMat(v.wall, 0.78),
    seat = makeMat(v.seat, 0.65),
    concrete = makeMat(0x879099),
    trim = makeMat(v.trim, 0.55),
    chalk = makeMat(0xf3efda),
    steel = makeMat(0x607281, 0.45, 0.4),
    dark = makeMat(0x17232a),
    gold = makeMat(0xf5d05d, 0.4);
  let seed = 3140312881;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Keep the original exterior layout, including the BAY FIELD buildings.

  if (!renderer.software) fieldSurfaces(T, renderer, turf, stripe, soil);
  function mesh(g, m, x = 0, y = 0, z = 0, parent = G) {
    const obj = new T.Mesh(g, m);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  const add = mesh;
  const cube = (w, h, d, x, y, z, m) => add(new T.BoxGeometry(w, h, d), m, x, y, z);
  const N = 96,
    A = Math.PI / 4,
    rad = (a, d = 0) => fenceDistance(a) + d;
  function point(a, r, y) {
    return [Math.sin(a) * r, y, -Math.cos(a) * r];
  }
  function geo(verts, indices) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(verts.flat(), 3));
    g.setAttribute(
      'uv',
      new T.Float32BufferAttribute(
        verts.flatMap((p) => [p[0] / 5, p[2] / 5]),
        2,
      ),
    );
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  function strip(material, from, to, steps, inner, outer) {
    const p = [],
      ix = [];
    for (let i = 0; i <= steps; i++) {
      const a = from + ((to - from) * i) / steps;
      p.push(inner(a), outer(a));
      if (i < steps) {
        const k = 2 * i;
        ix.push(k, k + 2, k + 3, k, k + 3, k + 1);
      }
    }
    return add(geo(p, ix), material);
  }
  function polygon(points, material, y) {
    const p = points.map(([x, z]) => [x, y, z]),
      ix = [];
    for (let i = 1; i < p.length - 1; i++) ix.push(0, i + 1, i);
    return add(geo(p, ix), material);
  }
  const ground = add(new T.PlaneGeometry(520, 520), makeMat(v.ground), 0, -0.06, -80);
  ground.rotation.x = -Math.PI / 2;
  // Short-cut grass outside the chalk (the concourse and sea stay separate).
  for (const side of [-1, 1]) {
    polygon(
      [
        [0, 2.91],
        [side * 3.1, 3.2],
        [side * 96, -68],
        [side * 73, -71],
        [0, -2],
      ],
      turf,
      -0.018,
    );
  }
  strip(
    turf,
    -A,
    A,
    N,
    (a) => point(a, 0.01, 0.002),
    (a) => point(a, rad(a, -3.4), 0.002),
  );
  for (let r = 7; r < dim.center - 3.4; r += 14)
    strip(
      stripe,
      -A,
      A,
      N,
      (a) => point(a, Math.min(r, rad(a, -3.4)), 0.008),
      (a) => point(a, Math.min(r + 7, rad(a, -3.4)), 0.008),
    );
  strip(
    soil,
    -A,
    A,
    N,
    (a) => point(a, rad(a, -3.4), 0.012),
    (a) => point(a, rad(a), 0.012),
  );
  const infield = [[0, 3]];
  for (let i = 0; i <= 48; i++) {
    const a = -A + (i * 2 * A) / 48;
    infield.push([Math.sin(a) * 43, -Math.cos(a) * 43]);
  }
  polygon(infield, soil, 0.018);
  polygon(
    [
      [0, -2],
      [17.4, -19.4],
      [0, -36.8],
      [-17.4, -19.4],
    ],
    turf,
    0.023,
  );
  for (const [x, z] of [
    [19.4, -19.4],
    [-19.4, -19.4],
    [0, -38.8],
  ]) {
    const cut = add(new T.CircleGeometry(2, 28), soil, x, 0.028, z);
    cut.rotation.x = -Math.PI / 2;
    const b = cube(0.45, 0.075, 0.45, x, 0.055, z, chalk);
    b.rotation.y = A;
  }
  const moundProfile = [
    [0, 0.255],
    [0.65, 0.255],
    [1.2, 0.22],
    [2, 0.09],
    [2.75, 0.014],
    [3, 0.005],
  ].map(([r, y]) => new T.Vector2(r, y));
  add(new T.LatheGeometry(moundProfile, 48), soil, 0, 0, -18.44);
  cube(0.61, 0.035, 0.15, 0, 0.273, -18.44, chalk);
  polygon(
    [
      [-0.216, -0.216],
      [0.216, -0.216],
      [0.216, 0],
      [0, 0.216],
      [-0.216, 0],
    ],
    chalk,
    0.036,
  );
  function paint(x1, z1, x2, z2, w = 0.075) {
    const d = Math.hypot(x2 - x1, z2 - z1),
      o = cube(w, 0.008, d, (x1 + x2) / 2, 0.04, (z1 + z2) / 2, chalk);
    o.rotation.y = Math.atan2(x2 - x1, z2 - z1);
  }
  for (const a of [-A, A]) {
    const [x, , z] = point(a, rad(a), 0);
    paint(0, 0, x, z, 0.085);
    add(new T.CylinderGeometry(0.075, 0.11, 19, 12), gold, x, 9.5, z);
  }
  for (const x of [-0.98, 0.98]) {
    for (const side of [-1, 1]) {
      paint(x - 0.61, side * 0.915, x + 0.61, side * 0.915, 0.055);
      paint(x + side * 0.61, -0.885, x + side * 0.61, 0.885, 0.055);
    }
  }
  // Continuous padded wall, top cap, concrete stepped grandstand shell and handrails.
  const H = fenceHeight();
  strip(
    padding,
    -A,
    A,
    N,
    (a) => point(a, rad(a), 0),
    (a) => point(a, rad(a), H),
  );
  strip(
    padding,
    -A,
    A,
    N,
    (a) => point(a, rad(a, 0.46), 0),
    (a) => point(a, rad(a, 0.46), H),
  );
  strip(
    trim,
    -A,
    A,
    N,
    (a) => point(a, rad(a), H),
    (a) => point(a, rad(a, 0.46), H),
  );
  const sections = 40,
    rows = practice ? v.rows : 15,
    span = (2 * A) / sections,
    dummy = new T.Object3D(),
    crowdDensity = matchMedia('(max-width: 760px)').matches ? 1 : 2;
  stadiumCollision = makeStadiumCollision({ rows, sections, span });
  const gallery = renderer.software
    ? null
    : createGallery(T, Batch, G, { v, id, rows, sections, span, rad, A, crowdDensity });
  function instance(o, i, a, r, y, sx = 1, sy = 1, sz = 1) {
    dummy.position.set(...point(a, r, y));
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    o.setMatrixAt(i, dummy.matrix);
  }
  for (let j = 0; j < rows; j++) {
    const r = 5 + j * 1.5,
      h = 1.8 + j * 0.8;
    strip(
      concrete,
      -A,
      A,
      N,
      (a) => point(a, rad(a, r), h),
      (a) => point(a, rad(a, r + 1.5), h),
    );
    strip(
      concrete,
      -A,
      A,
      N,
      (a) => point(a, rad(a, r + 1.5), h),
      (a) => point(a, rad(a, r + 1.5), h + 0.8),
    );
  }
  strip(
    trim,
    -A,
    A,
    N,
    (a) => point(a, rad(a, 5 + rows * 1.5), 1.8 + rows * 0.8),
    (a) => point(a, rad(a, 6 + rows * 1.5), 1.8 + rows * 0.8),
  );
  for (const side of [-1, 1]) {
    const frame = new T.Group();
    G.add(frame);
    frame.position.set(side * 25, 0, -10);
    frame.rotation.y = side * A;
    mesh(new T.BoxGeometry(13, 0.25, 4.3), trim, 0, 2.5, 0, frame);
    mesh(new T.BoxGeometry(13, 2.5, 0.25), padding, 0, 1.25, -2, frame);
    mesh(new T.BoxGeometry(12, 0.18, 0.65), concrete, 0, 0.65, -1, frame);
    for (const x of [-6.3, 0, 6.3]) mesh(new T.BoxGeometry(0.14, 2.5, 0.14), steel, x, 1.25, 1.9, frame);
    for (let j = 0; j < 7; j++) {
      const st = cube(57, 0.65 + j * 0.8, 3, side * (31 + j * 2.3), (0.65 + j * 0.8) / 2, -27 + j * 2.3, concrete);
      st.rotation.y = side * A;
      stadiumCollision.addBox(st.position.x, st.position.y, st.position.z, 57, 0.65 + j * 0.8, 3, st.rotation.y);
    }
  }
  function sign(text, w, h, x, y, z, rot = 0) {
    if (renderer.software) return;
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 192;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#14242d';
    ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = '#96b4bd';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 752, 176);
    ctx.fillStyle = '#f6f2e7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 62px sans-serif';
    ctx.fillText(text, 384, 96, 720);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const o = add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }), x, y, z);
    o.rotation.y = rot;
    return o;
  }
  const boardZ = -dim.center - 8;
  cube(24, 10, 1.1, 0, 15, boardZ, dark);
  stadiumCollision.addBox(0, 15, boardZ, 24, 10, 1.1);

  for (const a of [-A, 0, A]) {
    const [x, , z] = point(a, rad(a, -0.08), 0);
    sign(Math.round(rad(a)) + ' m', 5, 1.25, x, Math.min(H - 0.8, 2), z, -a);
  }
  if (id === 'dome') {
    // Enclosed arched roof: elliptical ring sections with structural ribs.
    const roofMat = makeMat(0x8898ad, 0.85),
      roofR = 170,
      roofZ = -70,
      roofY = 32;
    const verts = [],
      ix = [],
      n = 96,
      bands = 20;
    for (let j = 0; j <= bands; j++) {
      const u = j / bands,
        rr = roofR * (1 - u * 0.99),
        yy = roofY + 33 * Math.sin((u * Math.PI) / 2);
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        verts.push([Math.cos(a) * rr, yy, roofZ + Math.sin(a) * rr * 0.83]);
        if (j < bands && i < n) {
          const k = j * (n + 1) + i;
          ix.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1);
        }
      }
    }
    add(geo(verts, ix), roofMat);
    add(new T.CylinderGeometry(1.8, 1.8, 0.4, 24), roofMat, 0, 65, roofZ);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2,
        pts = [];
      for (let j = 0; j <= 24; j++) {
        const u = j / 24,
          rr = roofR * (1 - u * 0.99);
        pts.push(
          new T.Vector3(
            Math.cos(a) * rr,
            roofY + 33 * Math.sin((u * Math.PI) / 2) - 0.45,
            roofZ + Math.sin(a) * rr * 0.83,
          ),
        );
      }
      add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.22, 6, false), steel);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = Math.cos(a) * 136,
        z = roofZ + Math.sin(a) * 113;
      cube(7, 0.5, 2, x, 31, z, trim);
    }
  } else {
    for (const x of [-85, 85]) {
      add(new T.CylinderGeometry(0.35, 0.7, 35, 12), steel, x, 17.5, -65);
      cube(10, 3.2, 0.65, x, 35, -65, dark);
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 2; j++) cube(1.05, 1.05, 0.25, x + (i - 3) * 1.35, 34.35 + j * 1.3, -64.55, trim);
    }
    // Curved exterior facade, public concourse and perimeter road.
    const outer = 6 + rows * 1.5,
      top = 1.8 + rows * 0.8,
      facade = makeMat(id === 'bay' ? 0xd3c3a9 : 0xc2c8c9),
      glass = makeMat(0x416579, 0.28, 0.2),
      asphalt = makeMat(0x41484c),
      walk = makeMat(0xa6a59d),
      lane = makeMat(0xe7e2cb);
    strip(
      walk,
      -A,
      A,
      N,
      (a) => point(a, rad(a, outer), 0.035),
      (a) => point(a, rad(a, outer + 13), 0.035),
    );
    strip(
      asphalt,
      -A,
      A,
      N,
      (a) => point(a, rad(a, outer + 13), 0.036),
      (a) => point(a, rad(a, outer + 23), 0.036),
    );
    strip(
      walk,
      -A,
      A,
      N,
      (a) => point(a, rad(a, outer + 23), 0.034),
      (a) => point(a, rad(a, outer + 26), 0.034),
    );
    strip(
      trim,
      -A,
      A,
      N,
      (a) => point(a, rad(a, outer), top),
      (a) => point(a, rad(a, outer + 2.4), top),
    );
    strip(
      facade,
      -A,
      A,
      N,
      (a) => point(a, rad(a, outer), 5.4),
      (a) => point(a, rad(a, outer), top),
    );
    const bays = 32;
    for (let i = 0; i < bays; i++) {
      const aa = -A + ((i + 0.5) * 2 * A) / bays,
        gate = i % 8 === 3 || i % 8 === 4,
        rr = rad(aa, outer),
        [xx, , zz] = point(aa, rr, 0),
        w = (rr * 2 * A) / bays - 0.32,
        yaw = -aa;
      const col = cube(0.65, top, 0.8, xx, top / 2, zz, facade);
      col.rotation.y = yaw;
      stadiumCollision.addBox(xx, top / 2, zz, 0.65, top, 0.8, yaw);
      const left = aa - ((2 * A) / bays) * 0.45,
        right = aa + ((2 * A) / bays) * 0.45;
      if (!gate) {
        strip(
          glass,
          left,
          right,
          3,
          (a) => point(a, rad(a, outer + 0.035), 0.5),
          (a) => point(a, rad(a, outer + 0.035), 5.3),
        );
        stadiumCollision.addBox(xx, 2.9, zz, w, 4.8, 0.23, yaw);
      } else {
        strip(
          facade,
          left,
          right,
          3,
          (a) => point(a, rad(a, outer), 4.1),
          (a) => point(a, rad(a, outer), 5.4),
        );
        stadiumCollision.addBox(xx, 4.75, zz, w, 1.3, 0.35, yaw);
        if (i % 8 === 3)
          sign('GATE ' + (Math.floor(i / 8) + 1), Math.min(w, 7), 1.3, xx, 5.0, zz - 0.35, Math.PI - aa);
      }
      stadiumCollision.addBox(xx, (5.4 + top) / 2, zz, w, Math.max(0.2, top - 5.4), 0.5, yaw);
      if (i % 2 === 0) {
        const [lx, , lz] = point(aa, rad(aa, outer + 18), 0);
        const mark = cube(0.13, 0.013, 3.5, lx, 0.049, lz, lane);
        mark.rotation.y = Math.PI / 2 - aa;
      }
    }
    const trees = 24,
      treeM = new T.InstancedMesh(new T.CylinderGeometry(0.17, 0.34, 4.5, 8), makeMat(0x64503a), trees),
      crown = new T.InstancedMesh(
        new T.IcosahedronGeometry(2.9, 1),
        new T.MeshLambertMaterial({ color: id === 'bay' ? 0x526e54 : 0x426643 }),
        trees,
      );
    G.add(treeM, crown);
    for (let i = 0; i < trees; i++) {
      const aa = -A + ((i + 0.5) * 2 * A) / trees,
        rr = rad(aa, outer + 28 + rand() * 5);
      instance(treeM, i, aa, rr, 2.25);
      instance(crown, i, aa, rr, 5.2, 0.85, 1.2, 0.85);
    }
    const building = makeMat(id === 'bay' ? 0x8298a4 : 0x9da5a8),
      windowMat = makeMat(0x4d6877, 0.35, 0.1),
      parking = makeMat(0x565b5d);
    if (id === 'bay') {
      const sea = add(new T.PlaneGeometry(520, 175), makeMat(0x397f9d, 0.35, 0.2), 0, -0.035, -277.5);
      sea.rotation.x = -Math.PI / 2;
      cube(340, 1.25, 3, 0, 0.2, -189, concrete);
      stadiumCollision.addBox(0, 0.2, -189, 340, 1.25, 3);
      for (let i = 0; i < 17; i++) {
        const x = (i - 8) * 18,
          h = 11 + rand() * 23,
          z = -235 - rand() * 28;
        cube(12, h, 10, x, h / 2, z, building);
        cube(8, 1.4, 6, x, h + 0.68, z, building);
        cube(12.4, 0.45, 10.4, x, h, z, steel);
        for (let story = 2; story < h - 1; story += 3) {
          cube(10.9, 1.05, 0.07, x, story, z + 5.04, windowMat);
          if ((Math.floor(story) + i) % 4 === 0) cube(3.9, 0.63, 0.1, x - 2, story, z + 5.1, trim);
        }
        for (const dx of [-4, -1, 2, 5]) {
          cube(0.24, h, 0.2, x + dx, h / 2, z + 5.15, building);
        }
      }
    } else {
      for (const side of [-1, 1]) {
        cube(42, 0.06, 33, side * 94, 0.015, -158, parking);
        for (let i = 0; i < 10; i++) {
          cube(0.12, 0.015, 5, side * 94 + (i - 4.5) * 3.7, 0.06, -165, lane);
          cube(0.12, 0.015, 5, side * 94 + (i - 4.5) * 3.7, 0.06, -151, lane);
        }
      }
      for (let i = 0; i < 11; i++) {
        const x = (i - 5) * 20,
          h = 8 + rand() * 15,
          z = -208 - rand() * 18;
        cube(15, h, 11, x, h / 2, z, building);
        for (let j = 0; j < Math.floor(h / 3); j++) cube(12, 0.95, 0.07, x, 1.7 + j * 3, z + 5.55, windowMat);
      }
    }
  }

  let decor;
  if (!renderer.software) {
    batchStadium(T, Batch, G);
    decor = addBallparkDetails(T, Batch, G, { id, v, dim, rad, A, boardZ, rows, H });
  }
  return {
    group: G,
    collision: stadiumCollision,
    id,
    dim,
    simplified: renderer.software,
    update(camera, age) {
      decor?.update(camera, age);
      gallery?.update(camera, age);
    },
    board(info) {
      decor?.board(info);
    },
    close() {
      scene.remove(G);
      disposeModel(G);
    },
  };
}
