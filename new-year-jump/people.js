// The moving skeleton uses metres. One baked mesh per rigid joint,
// shared between instances of each costume.
export function makePeople(T, bake) {
  const coat = 0xc22f2b,
    knit = 0xb72732,
    scarf = 0xffbb46,
    cuff = 0xffeace;
  const navy = 0x202c4a,
    night = 0x191427,
    skin = 0xf7b989,
    boot = 0x552833;
  const tops = [coat, 0x327588, 0xd6794e, 0x69724a, 0x6967ab];
  const costumes = new Map();
  const materials = new Map();
  function part(parent, g, color, x = 0, y = 0, z = 0) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.85 }));
    const mesh = new T.Mesh(g, materials.get(color));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function joint(parent, name, x, y, z) {
    const j = new T.Group();
    j.userData.joint = true;
    j.name = name;
    j.position.set(x, y, z);
    parent.add(j);
    return j;
  }
  function revolve(j, color, profile, depth = 1, z = 0, n = 16) {
    const pts = profile.map(([r, h]) => new T.Vector2(r, h));
    const o = part(j, new T.LatheGeometry(pts, n), color, 0, 0, z);
    o.scale.z = depth;
    return o;
  }
  function oval(j, color, x, y, z, a, b, c) {
    const o = part(j, new T.SphereGeometry(1, 12, 8), color, x, y, z);
    o.scale.set(a, b, c);
    return o;
  }
  function cord(j, color, r, coords) {
    const curve = new T.CatmullRomCurve3(coords.map((v) => new T.Vector3(...v)));
    return part(j, new T.TubeGeometry(curve, 8, r, 6), color);
  }
  function patch(j, c, x, y, z, w, h, d) {
    return part(j, new T.BoxGeometry(w, h, d), c, x, y, z);
  }
  function shoe(j, main) {
    // Rounded toe, heel and welt built from the side outline. The
    // underside of the sole is .12 m below its ankle joint.
    const s = new T.Shape();
    s.moveTo(-0.08, -0.095);
    s.lineTo(-0.08, 0.029);
    s.quadraticCurveTo(-0.08, 0.056, -0.04, 0.054);
    s.lineTo(0.057, 0.046);
    s.bezierCurveTo(0.087, -0.04, 0.19, 0.03, 0.194, -0.08);
    s.quadraticCurveTo(0.19, -0.098, 0.12, -0.098);
    s.lineTo(-0.08, -0.095);
    const upper = new T.ExtrudeGeometry(s, {
      depth: 0.122,
      bevelThickness: 0.014,
      bevelSize: 0.013,
      bevelSegments: 3,
      curveSegments: 5,
    });
    upper.translate(0, 0, -0.061);
    const body = part(j, upper, main ? boot : 0x35445b);
    body.rotation.y = -Math.PI / 2;
    const edge = new T.Shape();
    edge.moveTo(-0.078, 0.058);
    edge.lineTo(-0.078, -0.162);
    edge.quadraticCurveTo(-0.078, -0.215, 0, -0.215);
    edge.quadraticCurveTo(0.078, -0.215, 0.078, -0.162);
    edge.lineTo(0.078, 0.058);
    edge.quadraticCurveTo(0.078, 0.099, 0.041, 0.099);
    edge.lineTo(-0.041, 0.099);
    edge.quadraticCurveTo(-0.078, 0.099, -0.078, 0.058);
    const sole = new T.ExtrudeGeometry(edge, {
      depth: 0.024,
      bevelSegments: 2,
      bevelSize: 0.004,
      bevelThickness: 0.004,
      curveSegments: 4,
    });
    part(j, sole, main ? cuff : 0xc4b9a7, 0, -0.116, 0).rotation.x = -Math.PI / 2;
    for (const z of [0.075, 0.102]) patch(j, 0xffddb5, 0, 0.066 - 0.5 * z, z, 0.092, 0.011, 0.013);
  }
  function head(j, style) {
    const main = style === 0,
      hair = [0x3b2226, 0x30212a, 0x4b2b26, 0x3b3038, night][style];
    revolve(
      j,
      skin,
      [
        [0, -0.16],
        [0.06, -0.155],
        [0.128, -0.121],
        [0.159, -0.063],
        [0.166, 0.025],
        [0.151, 0.104],
        [0.098, 0.17],
        [0, 0.18],
      ],
      0.95,
      0.006,
      24,
    );
    for (const side of [-1, 1]) {
      oval(j, skin, side * 0.157, -0.032, 0.01, 0.035, 0.046, 0.024);
      oval(j, 0xf38664, side * 0.096, -0.062, 0.125, 0.03, 0.014, 0.009).rotation.y = side * 0.55;
      oval(j, night, side * 0.062, -0.014, 0.151, 0.016, 0.026, 0.01);
      oval(j, 0xfff5da, side * 0.062 + 0.003, -0.004, 0.16, 0.004, 0.006, 0.003);
      cord(j, hair, 0.006, [
        [side * 0.041, 0.034, 0.154],
        [side * 0.059, 0.041, 0.15],
        [side * 0.083, 0.037, 0.137],
      ]);
    }
    oval(j, 0xee975e, 0, -0.039, 0.166, 0.014, 0.011, 0.01);
    cord(j, 0x843d37, 0.005, [
      [-0.031, -0.075, 0.155],
      [0, -0.085, 0.155],
      [0.031, -0.075, 0.155],
    ]);
    // Short side locks leave the eyebrows and pupils visible.
    oval(j, hair, 0, 0.058, -0.049, 0.174, 0.17, 0.146);
    for (const s of [-1, 1]) oval(j, hair, s * 0.141, 0.052, 0.059, 0.028, 0.078, 0.038).rotation.z = -s * 0.25;
    for (const [x, y, a] of [
      [-0.064, 0.116, -0.6],
      [0.008, 0.112, -0.51],
      [0.087, 0.11, 0.46],
    ])
      oval(j, hair, x, y, 0.114, 0.059, 0.06, 0.04).rotation.z = a;
    if (main) {
      revolve(
        j,
        knit,
        [
          [0.184, 0.096],
          [0.181, 0.158],
          [0.16, 0.21],
          [0.115, 0.249],
          [0.049, 0.276],
          [0, 0.28],
        ],
        0.96,
        -0.008,
        24,
      );
      revolve(
        j,
        cuff,
        [
          [0.162, 0.063],
          [0.184, 0.063],
          [0.193, 0.075],
          [0.192, 0.121],
          [0.181, 0.137],
          [0.166, 0.137],
        ],
        0.96,
        0,
        24,
      );
      revolve(
        j,
        scarf,
        [
          [0.16, 0.159],
          [0.183, 0.159],
          [0.178, 0.17],
          [0.16, 0.17],
        ],
        0.96,
        -0.008,
        24,
      );
      oval(j, cuff, 0, 0.293, -0.026, 0.066, 0.064, 0.068);
      for (let k = 0; k < 15; k++) {
        const a = (k * Math.PI * 2) / 15;
        const mark = patch(j, knit, Math.sin(a) * 0.191, 0.1, Math.cos(a) * 0.184, 0.024, 0.024, 0.005);
        mark.rotation.order = 'YXZ';
        mark.rotation.y = a;
        mark.rotation.z = Math.PI / 4;
      }
    } else if (style === 2) {
      oval(j, hair, 0, 0.209, -0.057, 0.087, 0.09, 0.093);
      revolve(
        j,
        scarf,
        [
          [0.05, 0.18],
          [0.082, 0.182],
          [0.08, 0.197],
          [0.05, 0.197],
        ],
        1,
        -0.048,
      );
    } else if (style === 3) {
      for (const s of [-1, 1]) {
        const glasses = part(j, new T.TorusGeometry(0.038, 0.005, 5, 16), navy, s * 0.061, -0.011, 0.164);
        glasses.rotation.y = s * 0.27;
      }
      patch(j, navy, 0, -0.012, 0.168, 0.052, 0.007, 0.007);
    }
  }
  function costume(style) {
    const root = new T.Group(),
      main = style === 0;
    root.userData.joint = true;
    const hips = joint(root, 'pelvis', 0, 0.88, 0);
    const body = joint(hips, 'chest', 0, 0, 0);
    const top = tops[style],
      trim = main ? 0x912330 : navy;
    revolve(
      body,
      top,
      [
        [0, -0.025],
        [0.179, -0.025],
        [0.201, 0.007],
        [0.207, 0.12],
        [0.188, 0.26],
        [0.233, 0.412],
        [0.22, 0.468],
        [0.173, 0.5],
        [0.079, 0.524],
        [0, 0.525],
      ],
      0.724,
      0,
      20,
    );
    revolve(
      body,
      trim,
      [
        [0.16, -0.033],
        [0.204, -0.031],
        [0.211, 0.013],
        [0.193, 0.019],
      ],
      0.749,
    );
    revolve(
      body,
      skin,
      [
        [0.08, 0.469],
        [0.073, 0.615],
      ],
      0.96,
    );
    const face = joint(body, 'face', 0, 0.711, 0.008);
    head(face, style);
    if (main) {
      cord(body, 0xffdd8b, 0.008, [
        [0, 0.002, 0.146],
        [0, 0.15, 0.15],
        [0, 0.26, 0.14],
        [0, 0.41, 0.173],
        [0, 0.49, 0.12],
      ]);
      for (const s of [-1, 1]) {
        const x = s * 0.115;
        const p = patch(body, trim, x, 0.155, 0.124, 0.092, 0.032, 0.012);
        p.rotation.order = 'YXZ';
        p.rotation.y = s * 0.45;
        p.rotation.z = s * 0.46;
      }
      patch(body, cuff, -0.087, 0.376, 0.148, 0.051, 0.065, 0.012).rotation.y = -0.31;
      oval(body, coat, -0.086, 0.381, 0.159, 0.015, 0.015, 0.008);
      revolve(
        body,
        scarf,
        [
          [0.093, 0.47],
          [0.166, 0.465],
          [0.183, 0.504],
          [0.167, 0.579],
          [0.124, 0.59],
          [0.076, 0.556],
        ],
        0.97,
      );
      revolve(
        body,
        0xf59532,
        [
          [0.159, 0.487],
          [0.185, 0.498],
          [0.181, 0.511],
          [0.16, 0.513],
        ],
        0.97,
      );
      const end = joint(body, 'scarf', 0.108, 0.524, 0.1);
      patch(end, scarf, 0, -0.115, 0, 0.094, 0.235, 0.03);
      for (let i = 0; i < 2; i++) patch(end, knit, 0, -0.176 - i * 0.025, 0.002, 0.096, 0.011, 0.032);
      for (let i = 0; i < 5; i++) patch(end, scarf, -0.036 + i * 0.018, -0.245, 0, 0.012, 0.036, 0.025);
    } else
      revolve(
        body,
        trim,
        [
          [0.078, 0.481],
          [0.126, 0.504],
          [0.113, 0.525],
          [0.074, 0.539],
        ],
        0.9,
      );
    for (const side of [-1, 1]) {
      const leg = joint(hips, 'thigh' + side, side * 0.107, 0, 0);
      const calf = joint(leg, 'calf' + side, 0, -0.38, 0);
      const foot = joint(calf, 'shoe' + side, 0, -0.38, 0);
      revolve(leg, navy, [
        [0, -0.414],
        [0.061, -0.408],
        [0.079, -0.376],
        [0.098, -0.14],
        [0.099, -0.035],
        [0.075, 0.017],
        [0, 0.022],
      ]);
      revolve(calf, navy, [
        [0, -0.36],
        [0.066, -0.36],
        [0.082, -0.124],
        [0.077, 0.004],
        [0.053, 0.041],
        [0, 0.059],
      ]);
      revolve(calf, 0x35415d, [
        [0.064, -0.349],
        [0.074, -0.345],
        [0.075, -0.305],
        [0.062, -0.298],
      ]);
      shoe(foot, main);
      const arm = joint(body, 'arm' + side, side * 0.217, 0.42, 0);
      const elbow = joint(arm, 'elbow' + side, 0, -0.268, 0);
      revolve(arm, top, [
        [0, -0.31],
        [0.063, -0.294],
        [0.077, -0.261],
        [0.09, -0.078],
        [0.085, 0.006],
        [0.061, 0.049],
        [0, 0.065],
      ]);
      revolve(elbow, top, [
        [0, -0.23],
        [0.058, -0.229],
        [0.069, -0.193],
        [0.077, -0.013],
        [0.07, 0.012],
        [0, 0.061],
      ]);
      revolve(elbow, main ? cuff : trim, [
        [0.048, -0.238],
        [0.064, -0.236],
        [0.068, -0.196],
        [0.053, -0.193],
      ]);
      oval(elbow, main ? knit : skin, 0, -0.279, 0, 0.054, 0.077, 0.054);
      oval(elbow, main ? knit : skin, -side * 0.034, -0.267, 0.044, 0.031, 0.04, 0.024);
    }
    // Each branch is baked locally so the parent/child pivots stay intact.
    const joints = [];
    root.traverse((n) => {
      if (n.userData.joint) joints.push(n);
    });
    joints.forEach(bake);
    return root;
  }
  return function human(parent, x, z, style, scale = 1, rot = 0) {
    if (!costumes.has(style)) costumes.set(style, costume(style));
    const root = costumes.get(style).clone(true);
    root.position.set(x, 0, z);
    root.scale.setScalar(scale);
    root.rotation.y = rot;
    parent.add(root);
    const bone = (name) => root.getObjectByName(name);
    const limbs = [-1, 1].map((s) => ({
      s,
      thigh: bone('thigh' + s),
      calf: bone('calf' + s),
      foot: bone('shoe' + s),
      arm: bone('arm' + s),
      elbow: bone('elbow' + s),
    }));
    return { root, hips: bone('pelvis'), body: bone('chest'), face: bone('face'), scarf: bone('scarf'), limbs };
  };
}

export function pose(person, ground, height, u, breath = 0) {
  const { root, hips, body, face, scarf, limbs } = person;
  const airborne = u >= 0 && u <= 1 ? Math.sin(u * Math.PI) : 0;
  const compression = u > 1 && u < 1.45 ? Math.sin(((u - 1) * Math.PI) / 0.45) * Math.exp(-2.7 * (u - 1)) : 0;
  const bend = 0.15 + 0.37 * airborne + 0.61 * compression + breath * 0.019;
  root.position.y = ground + height;
  // Equal upper/lower links. Solve the hip height for the desired bend
  // so both soles touch the floor and the scoring parabola stays exact.
  hips.position.y = 0.12 + 2 * 0.38 * Math.cos(bend);
  body.rotation.x = 0.055 + 0.42 * compression - 0.15 * airborne + 0.014 * breath;
  face.rotation.x = -body.rotation.x * 0.7 - 0.13 * airborne;
  face.rotation.y = breath * 0.038 + 0.09 * airborne;
  for (const { s, thigh, calf, foot, arm, elbow } of limbs) {
    thigh.rotation.x = -bend;
    calf.rotation.x = 2 * bend;
    foot.rotation.x = -bend;
    foot.rotation.y = s * 0.095;
    arm.rotation.order = 'ZXY';
    arm.rotation.x = -0.09 - 2.31 * airborne + 0.67 * compression;
    arm.rotation.z = s * (0.155 - 0.65 * airborne + 0.089 * compression + 0.02 * breath);
    elbow.rotation.x = -0.245 - 0.27 * airborne - 0.18 * compression;
  }
  if (scarf) {
    scarf.rotation.x = -0.31 - 0.43 * compression - 0.45 * airborne;
    scarf.rotation.z = 0.138 + 0.12 * airborne;
  }
}
