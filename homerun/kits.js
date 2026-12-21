import { meshTools } from '../asobi-mesh.js?v=20261220';

// Cut each garment along horizontal profiles [height, width, depth, x, z].
// The same profiles also anchor piping, button plackets, soles and decals.
export function uniformKit(T) {
  const Batch = meshTools(T);
  const cloth = new T.MeshStandardMaterial({ roughness: 0.87, vertexColors: true });
  const gloss = new T.MeshStandardMaterial({ roughness: 0.28, metalness: 0.17, vertexColors: true });
  const skin = 0xc88762,
    lips = 0x984435,
    hair = 0x40221f,
    crease = 0x161728;
  const navy = 0x112750,
    blue = 0x11448e,
    red = 0xed4026,
    gold = 0xffb821,
    cream = 0xfff1d7,
    grey = 0xd5dce8;
  const round = new T.SphereGeometry(1, 10, 7);
  const elbow = new T.SphereGeometry(1, 12, 8);
  function shape(rings, segments = 20) {
    const p = [],
      u = [],
      ix = [];
    for (let j = 0; j < rings.length; j++) {
      const [y, rx, rz, cx = 0, cz = 0] = rings[j];
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        p.push(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz);
        u.push(i / segments, j / (rings.length - 1));
        if (j < rings.length - 1) {
          const k = j * segments + i,
            n = j * segments + ((i + 1) % segments);
          ix.push(k, k + segments, n, k + segments, n + segments, n);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  }
  function face(g, hitter) {
    const head = new Batch(),
      shell = new Batch(),
      brow = 0x321c1b;
    head.add(
      shape(
        [
          [-0.065, 0.078, 0.075],
          [0.062, 0.079, 0.078],
          [0.095, 0.071, 0.069],
          [0.11, 0.063, 0.065],
        ],
        16,
      ),
      skin,
    );
    head.add(
      shape(
        [
          [0.051, 0.001, 0.001, 0, 0.066],
          [0.062, 0.06, 0.065, 0, 0.047],
          [0.094, 0.095, 0.1, 0, 0.02],
          [0.13, 0.11, 0.113, 0, 0.009],
          [0.18, 0.115, 0.121],
          [0.237, 0.112, 0.119, 0, -0.009],
          [0.274, 0.08, 0.091, 0, -0.007],
          [0.296, 0.001, 0.001],
        ],
        24,
      ),
      skin,
    );
    head.add(round, hair, [0, 0.161, -0.049], [0, 0, 0], [0.114, 0.112, 0.092]);
    for (const s of [-1, 1]) {
      head.add(round, skin, [0.111 * s, 0.144, 0.002], [0, 0, 0], [0.024, 0.036, 0.019]);
      head.add(round, lips, [0.118 * s, 0.143, 0.013], [0, 0, 0], [0.008, 0.02, 0.008]);
      head.add(round, crease, [s * 0.044, 0.165, 0.114], [0, 0.27 * s, 0], [0.013, 0.014, 0.006]);
      head.add(round, cream, [s * 0.042, 0.17, 0.12], [0, 0.27 * s, 0], [0.003, 0.003, 0.002]);
      head.tube(
        brow,
        [
          [s * 0.026, 0.186, 0.12],
          [s * 0.05, 0.19, 0.11],
          [s * 0.073, 0.19, 0.094],
        ],
        0.0055,
        5,
        4,
      );
      head.tube(
        crease,
        [
          [s * 0.038, 0.141, 0.117],
          [s * 0.057, 0.14, 0.109],
          [s * 0.079, 0.136, 0.091],
        ],
        0.006,
        5,
        4,
      );
    }
    head.add(
      shape(
        [
          [0.116, 0.002, 0.002, 0, 0.119],
          [0.121, 0.02, 0.014, 0, 0.12],
          [0.13, 0.017, 0.024, 0, 0.12],
          [0.162, 0.009, 0.014, 0, 0.117],
          [0.173, 0.002, 0.002, 0, 0.11],
        ],
        10,
      ),
      skin,
    );
    head.tube(
      lips,
      [
        [-0.029, 0.096, 0.114],
        [0, 0.094, 0.122],
        [0.029, 0.096, 0.114],
      ],
      0.0032,
      5,
      6,
    );
    head.mesh(g, cloth);
    const crown = hitter ? blue : navy;
    shell.add(
      shape(
        [
          [0.191, 0.123, 0.131, 0, -0.009],
          [0.2, 0.131, 0.141, 0, -0.012],
          [0.239, 0.128, 0.137, 0, -0.014],
          [0.277, 0.114, 0.129, 0, -0.014],
          [0.31, 0.075, 0.099, 0, -0.018],
          [0.325, 0.034, 0.04, 0, -0.02],
          [0.327, 0.001, 0.001, 0, -0.02],
        ],
        24,
      ),
      crown,
    );
    // Bowed visor and rolled contrasting edge
    const brim = new T.Shape();
    brim.moveTo(-0.115, 0.05);
    brim.quadraticCurveTo(-0.132, 0.158, -0.087, 0.209);
    brim.quadraticCurveTo(0, 0.25, 0.087, 0.209);
    brim.quadraticCurveTo(0.132, 0.158, 0.115, 0.05);
    brim.quadraticCurveTo(0, 0.105, -0.115, 0.05);
    shell.plate(hitter ? red : blue, [0, 0.224, 0], brim, 0.012, 0.003, [Math.PI / 2 + 0.045, 0, 0]);
    shell.tube(
      gold,
      [
        [-0.114, 0.206, 0.159],
        [-0.087, 0.207, 0.209],
        [0, 0.206, 0.229],
        [0.087, 0.207, 0.209],
        [0.114, 0.206, 0.159],
      ],
      0.0035,
      5,
      14,
    );
    shell.add(round, hitter ? red : cream, [0, 0.328, -0.02], [0, 0, 0], [0.019, 0.009, 0.019]);
    for (const s of [-1, 1]) {
      shell.tube(
        hitter ? 0x2559a1 : blue,
        [
          [0, 0.327, -0.02],
          [0.072 * s, 0.306, 0.037],
          [0.097 * s, 0.256, 0.071],
          [0.1 * s, 0.213, 0.074],
        ],
        0.0028,
        5,
        7,
      );
      if (!hitter) continue;
      shell.add(round, crown, [0.114 * s, 0.163, -0.004], [0, 0, 0], [0.032, 0.087, 0.083]);
      shell.add(new T.TorusGeometry(0.024, 0.005, 5, 12), navy, [0.146 * s, 0.152, 0.004], [0, Math.PI / 2, 0]);
      shell.add(round, crease, [0.146 * s, 0.152, 0.004], [0, 0, 0], [0.002, 0.02, 0.02]);
      for (let j = 0; j < 3; j++)
        shell.add(round, navy, [0.118 * s, 0.247, -0.04 + 0.026 * j], [0, 0, 0], [0.012, 0.005, 0.008]);
    }
    // Embossed A badge
    shell.tube(
      cream,
      [
        [-0.028, 0.232, 0.128],
        [0, 0.291, 0.115],
        [0.028, 0.232, 0.128],
      ],
      0.0068,
      6,
      6,
    );
    shell.box(cream, [0, 0.25, 0.124], [0.036, 0.009, 0.012]);
    shell.mesh(g, gloss);
  }
  const trunk = [
    [-0.077, 0.003, 0.003],
    [-0.037, 0.159, 0.125],
    [0.033, 0.185, 0.133],
    [0.119, 0.193, 0.139],
    [0.157, 0.202, 0.15],
    [0.175, 0.192, 0.143],
    [0.208, 0.199, 0.138],
    [0.32, 0.211, 0.145],
    [0.434, 0.244, 0.16],
    [0.55, 0.254, 0.14],
    [0.598, 0.224, 0.114],
    [0.641, 0.13, 0.109],
    [0.665, 0.09, 0.088],
    [0.668, 0.003, 0.003],
  ];
  function shirt(g, hitter) {
    const b = new Batch(),
      top = hitter ? blue : cream,
      mid = hitter ? cream : navy;
    b.add(shape(trunk, 24), top);
    b.add(
      shape([
        [0.598, 0.11, 0.106],
        [0.641, 0.118, 0.113],
        [0.663, 0.093, 0.095],
        [0.667, 0.074, 0.075],
      ]),
      navy,
    );
    for (const s of [-1, 1]) {
      const seam = trunk.slice(2, -3).map(([y, rx, rz]) => [s * rx * 0.941, y, rz * 0.34]);
      b.tube(hitter ? gold : red, seam, 0.006, 5, 14);
      b.tube(
        mid,
        [
          [s * 0.09, 0.638, 0.077],
          [s * 0.069, 0.61, 0.105],
          [s * 0.033, 0.578, 0.13],
          [s * 0.004, 0.54, 0.145],
        ],
        0.008,
        5,
        8,
      );
      const shoulder = trunk.slice(2, -2).map(([y, rx, rz]) => [s * rx * 0.72, y, -rz * 0.696]);
      b.tube(hitter ? 0x2c66a7 : grey, shoulder, 0.005, 4, 15);
    }
    const placket = trunk.slice(2, 10).map(([y, , rz]) => [0.005, y, rz + 0.001]);
    b.tube(mid, placket, 0.005, 6, 15);
    for (const [x, y, z] of placket.slice(2).filter((_, i) => i % 2 === 1))
      b.add(round, mid, [x, y, z + 0.001], [0, 0, 0], [0.009, 0.009, 0.006]);
    b.add(
      shape([
        [-0.012, 0.158, 0.125],
        [0.008, 0.183, 0.137],
        [0.043, 0.193, 0.14],
        [0.063, 0.192, 0.14],
      ]),
      navy,
    );
    b.box(gold, [0, 0.036, 0.143], [0.067, 0.038, 0.012]);
    b.add(
      shape([
        [-0.084, 0.005, 0.005],
        [-0.059, 0.143, 0.117],
        [-0.021, 0.183, 0.131],
        [0.018, 0.183, 0.131],
      ]),
      grey,
    );
    // Chest crest stitched into the fabric.
    b.tube(
      mid,
      [
        [0.072, 0.411, 0.155],
        [0.113, 0.512, 0.139],
        [0.155, 0.408, 0.125],
      ],
      0.01,
      5,
      7,
    );
    b.tube(
      gold,
      [
        [0.082, 0.438, 0.154],
        [0.108, 0.441, 0.15],
        [0.138, 0.444, 0.136],
      ],
      0.006,
      5,
      5,
    );
    b.mesh(g, cloth);
    const digits = document.createElement('canvas');
    digits.width = digits.height = 128;
    const c = digits.getContext('2d');
    c.font = '900 90px sans-serif';
    c.textAlign = 'center';
    c.strokeStyle = hitter ? '#0c1f42' : '#ddd';
    c.fillStyle = hitter ? '#fff3dc' : '#132c51';
    c.lineWidth = 7;
    c.strokeText('18', 64, 106);
    c.fillText('18', 64, 106);
    const map = new T.CanvasTexture(digits);
    map.colorSpace = T.SRGBColorSpace;
    const patch = new T.Mesh(
      new T.PlaneGeometry(0.231, 0.248),
      new T.MeshBasicMaterial({ map, alphaTest: 0.27, toneMapped: false }),
    );
    patch.rotation.y = Math.PI;
    patch.position.set(0, 0.399, -0.162);
    g.add(patch);
  }
  // Local Y is the long axis. The IK solver scales only the distance
  // between the two joints, keeping the thickness of cuffs and pads.
  function limbs(hitter) {
    const sleeve = new Batch(),
      fore = new Batch(),
      shin = new Batch(),
      thigh = new Batch(),
      shoe = new Batch();
    const stripe = hitter ? gold : red;
    sleeve.add(
      shape(
        [
          [-0.56, 0.05, 0.05],
          [-0.5, 0.065, 0.065],
          [-0.32, 0.077, 0.077],
          [-0.05, 0.083, 0.086],
          [0.27, 0.103, 0.105],
          [0.5, 0.104, 0.107],
          [0.65, 0.085, 0.084],
          [0.76, 0.018, 0.017],
        ],
        14,
      ),
      hitter ? blue : cream,
    );
    sleeve.add(new T.CylinderGeometry(0.08, 0.079, 0.105, 14), stripe, [0, -0.275, 0]);
    sleeve.add(new T.CylinderGeometry(0.074, 0.073, 0.036, 14), navy, [0, -0.392, 0]);
    fore.add(
      shape(
        [
          [-0.56, 0.032, 0.032],
          [-0.44, 0.043, 0.043],
          [-0.1, 0.057, 0.057],
          [0.18, 0.069, 0.069],
          [0.4, 0.063, 0.063],
          [0.52, 0.046, 0.046],
        ],
        14,
      ),
      hitter ? navy : skin,
    );
    fore.add(new T.CylinderGeometry(0.052, 0.05, 0.16, 14), stripe, [0, -0.39, 0]);
    thigh.add(
      shape(
        [
          [-0.54, 0.08, 0.078],
          [-0.34, 0.094, 0.088],
          [0.06, 0.109, 0.104],
          [0.38, 0.113, 0.117],
          [0.59, 0.083, 0.093],
        ],
        14,
      ),
      grey,
    );
    shin.add(
      shape(
        [
          [-0.55, 0.053, 0.057],
          [-0.39, 0.052, 0.061],
          [-0.13, 0.071, 0.074],
          [0.22, 0.083, 0.086],
          [0.46, 0.076, 0.081],
          [0.53, 0.071, 0.074],
        ],
        14,
      ),
      navy,
    );
    shin.add(
      shape(
        [
          [-0.06, 0.081, 0.08],
          [0.05, 0.083, 0.088],
          [0.15, 0.09, 0.092],
          [0.3, 0.086, 0.087],
          [0.45, 0.084, 0.082],
          [0.59, 0.074, 0.077],
        ],
        14,
      ),
      grey,
    );
    for (const y of [-0.125, -0.193]) shin.add(new T.CylinderGeometry(0.076, 0.073, 0.037, 14), stripe, [0, y, 0]);
    shoe.add(
      shape(
        [
          [0.018, 0.005, 0.008, 0, 0.069],
          [0.023, 0.083, 0.151, 0, 0.062],
          [0.05, 0.084, 0.158, 0, 0.063],
          [0.063, 0.077, 0.149, 0, 0.06],
        ],
        16,
      ),
      cream,
    );
    shoe.add(
      shape(
        [
          [0.046, 0.08, 0.155, 0, 0.061],
          [0.079, 0.081, 0.152, 0, 0.06],
          [0.1, 0.071, 0.124, 0, 0.045],
          [0.127, 0.069, 0.083, 0, 0.005],
          [0.162, 0.062, 0.071, 0, -0.006],
          [0.164, 0.038, 0.061],
        ],
        16,
      ),
      hitter ? red : navy,
    );
    for (let j = 0; j < 3; j++)
      shoe.box(cream, [0, 0.129 - j * 0.008, 0.08 + j * 0.022], [0.089, 0.007, 0.012], [-0.28, 0, 0]);
    for (const s of [-1, 1]) {
      shoe.tube(
        cream,
        [
          [s * 0.071, 0.101, -0.029],
          [s * 0.081, 0.071, 0.06],
          [s * 0.072, 0.093, 0.099],
        ],
        0.008,
        4,
        7,
      );
      for (const z of [-0.046, 0.075, 0.147]) shoe.box(navy, [s * 0.039, 0.013, z], [0.024, 0.022, 0.024]);
    }
    const list = [sleeve, fore, thigh, shin, shoe].map((v) => v.geometry());
    const [upper, lower, quad, calf, cleat] = list;
    const wrist = new Batch();
    wrist.add(round, hitter ? cream : skin, [0, 0, 0], [0, 0, 0], [0.059, 0.062, 0.058]);
    if (hitter) {
      wrist.box(navy, [0, -0.008, 0.044], [0.062, 0.046, 0.03]);
      wrist.box(red, [0, -0.008, 0.06], [0.041, 0.021, 0.008]);
      for (let k = 0; k < 4; k++) {
        wrist.add(round, 0xece1d1, [0.04, (k - 1.5) * 0.023, 0], [0, 0, 0], [0.024, 0.012, 0.043]);
      }
    }
    const palm = wrist.geometry();
    const joint = (color, x, y, z) => new Batch().add(elbow, color, [0, 0, 0], [0, 0, 0], [x, y, z]).geometry();
    return {
      upper,
      lower,
      quad,
      calf,
      cleat,
      palm,
      armJoint: joint(hitter ? navy : skin, 0.065, 0.064, 0.063),
      knee: joint(grey, 0.09, 0.089, 0.089),
    };
  }
  const glove = new Batch();
  glove.add(round, 0x894224, [0, -0.021, 0], [0, 0, 0], [0.145, 0.133, 0.065]);
  for (let k = 0; k < 5; k++) {
    const d = k - 2;
    glove.add(
      round,
      0xad6636,
      [d * 0.057, 0.066 - Math.abs(d) * 0.019, 0],
      [0, 0, -d * 0.22],
      [0.045, 0.117, 0.049],
    );
    glove.add(
      round,
      0xe3ae6c,
      [d * 0.058, 0.074 - Math.abs(d) * 0.018, 0.047],
      [0, 0, -d * 0.22],
      [0.029, 0.078, 0.007],
    );
  }
  const gloveGeo = glove.geometry();
  function player(parent, { helmet = false } = {}) {
    const trunk = new T.Group(),
      head = new T.Group();
    trunk.position.y = 0.762;
    head.position.y = 1.427;
    parent.add(trunk, head);
    shirt(trunk, helmet);
    face(head, helmet);
    parent.userData = { trunk, head, helmet };
  }
  function rig(g) {
    const group = new T.Group(),
      kit = limbs(g.userData.helmet);
    g.parent.add(group);
    const part = (geo) => {
      const m = new T.Mesh(geo, cloth);
      group.add(m);
      return m;
    };
    return {
      group,
      limbs: [0, 1].map(() => ({
        upper: part(kit.upper),
        lower: part(kit.lower),
        elbow: part(kit.armJoint),
        hand: part(kit.palm),
      })),
      legs: [0, 1].map(() => ({
        upper: part(kit.quad),
        lower: part(kit.calf),
        knee: part(kit.knee),
        shoe: part(kit.cleat),
      })),
    };
  }

  // Shared silhouettes, separate pivots for run cycle and glove reach.
  // One instanced mesh per moving part for the entire infield and outfield.
  function defense(scene, positions) {
    const body = new Batch(),
      leg = new Batch(),
      arm = new Batch(),
      glove = new Batch();
    body.add(shape(trunk, 10), cream, [0, 0.76, 0]);
    body.add(new T.CylinderGeometry(0.187, 0.18, 0.046, 10), navy, [0, 0.777, 0], [0, 0, 0], [1, 1, 0.84]);
    body.add(new T.SphereGeometry(1, 8, 6), skin, [0, 1.537, 0], [0, 0, 0], [0.123, 0.17, 0.12]);
    body.add(
      new T.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.53),
      navy,
      [0, 1.609, 0],
      [0, 0, 0],
      [0.14, 0.124, 0.138],
    );
    body.box(blue, [0, 1.611, 0.127], [0.192, 0.022, 0.164]);
    for (const s of [-1, 1]) {
      body.box(navy, [s * 0.05, 1.56, 0.111], [0.028, 0.012, 0.01]);
      body.box(blue, [s * 0.093, 1.12, -0.145], [0.012, 0.48, 0.012]);
    }
    leg.add(
      shape(
        [
          [-0.67, 0.062, 0.067],
          [-0.45, 0.085, 0.09],
          [-0.25, 0.095, 0.11],
          [0.04, 0.108, 0.112],
        ],
        9,
      ),
      grey,
    );
    leg.add(new T.CylinderGeometry(0.081, 0.073, 0.235, 9), navy, [0, -0.582, 0]);
    leg.add(new T.SphereGeometry(1, 8, 4), navy, [0, -0.699, 0.062], [0, 0, 0], [0.086, 0.06, 0.15]);
    arm.add(new T.CylinderGeometry(0.092, 0.078, 0.34, 9), cream, [0, -0.108, 0]);
    arm.add(new T.CylinderGeometry(0.085, 0.084, 0.036, 9), red, [0, -0.25, 0]);
    arm.add(new T.CylinderGeometry(0.061, 0.048, 0.28, 8), skin, [0, -0.345, 0.06], [-0.51, 0, 0]);
    arm.add(new T.SphereGeometry(0.062, 8, 4), skin, [0, -0.49, 0.129]);
    glove.add(gloveGeo, 0xffffff, [0, -0.46, 0.13], [0, 0, -0.13]);
    const count = positions.length;
    function section(batch, n) {
      const mesh = new T.InstancedMesh(batch.geometry(), cloth, n);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    }
    const torsos = section(body, count),
      legs = section(leg, count * 2),
      arms = section(arm, count * 2),
      gloves = section(glove, count);
    const temp = new T.Object3D(),
      m = new T.Matrix4();
    let dirty = true;
    const players = positions.map(([x, z], i) => {
      const g = new T.Group();
      g.position.set(x, 0, z);
      g.userData.index = i;
      g.userData.mitt = new T.Vector3();
      return g;
    });
    function pose(g, phase, strength = 0, catching = false) {
      const index = g.userData.index,
        k = Math.sin(phase) * strength;
      g.updateMatrix();
      torsos.setMatrixAt(index, g.matrix);
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1;
        temp.position.set(side * 0.113, 0.755, 0);
        temp.rotation.set(side * k * 0.68, 0, side * 0.045);
        temp.updateMatrix();
        legs.setMatrixAt(index * 2 + i, m.multiplyMatrices(g.matrix, temp.matrix));
        temp.position.set(side * 0.235, 1.323, 0);
        temp.rotation.set(catching && i === 1 ? -2.45 : -side * k * 0.85 - 0.24, 0, side * 0.19);
        temp.updateMatrix();
        arms.setMatrixAt(index * 2 + i, m.multiplyMatrices(g.matrix, temp.matrix));
        if (i === 1) {
          gloves.setMatrixAt(index, m);
          g.userData.mitt.set(0, -0.46, 0.13).applyMatrix4(m);
        }
      }
      dirty = true;
    }
    function sync() {
      if (!dirty) return;
      for (const mesh of [torsos, legs, arms, gloves]) mesh.instanceMatrix.needsUpdate = true;
      dirty = false;
    }
    return { players, pose, sync };
  }
  return { player, rig, gloveGeo, gloveMat: cloth, defense };
}
