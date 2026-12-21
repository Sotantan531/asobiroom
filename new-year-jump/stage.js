import { createBaker } from './geometry.js?v=bell1';
import { makePeople, pose } from './people.js?v=bell1';
import { decorate } from './town.js?v=bell2';

export function theatre(T, scene, jumpHeight) {
  const bake = createBaker(T),
    human = makePeople(T, bake);
  const rand = (a, b) => a + Math.random() * (b - a);
  const hemi = new T.HemisphereLight(0xfff5ef, 0x929bc7, 1.65);
  const key = new T.DirectionalLight(0xffdfbd, 2.7);
  key.position.set(-4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 0.1, far: 30 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00016;
  key.shadow.normalBias = 0.025;
  scene.add(hemi, key);
  const fill = new T.DirectionalLight(0x90b5ff, 1.0);
  fill.position.set(4, 4, -5);
  scene.add(fill);
  const paints = new Map();
  function M(c, r = 0.75, m = 0) {
    const id = [c, r, m].join('/');
    if (!paints.has(id)) paints.set(id, new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));
    return paints.get(id);
  }
  const colors = {
    wood: M(0x754038),
    darkwood: M(0x492833),
    wall: M(0xc9a682),
    tatami: M(0x9b9b62),
    white: M(0xe8dfcb),
    red: M(0xc53228),
    dark: M(0x1a2140),
    stone: M(0x53617d),
    snow: M(0xdde7f0),
    gold: M(0xbca062, 0.32, 0.6),
    glass: M(0x526c82, 0.18, 0.2),
    metal: M(0x77818b, 0.32, 0.65),
    green: M(0x1b4a44),
  };
  const emit = (c) => new T.MeshBasicMaterial({ color: c });
  const warm = emit(0xffbf62),
    cool = emit(0xcee7ff),
    grp = new T.Group();
  scene.add(grp);
  let stageRoot = new T.Group();
  scene.add(stageRoot);
  function mesh(g, m, x, y, z, p = stageRoot) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    p.add(o);
    return o;
  }
  function box(w, h, d, m, x, y, z, p = stageRoot) {
    return mesh(new T.BoxGeometry(w, h, d), m, x, y, z, p);
  }
  function lathe(points, m, x, y, z, p = stageRoot) {
    return mesh(
      new T.LatheGeometry(
        points.map((v) => new T.Vector2(...v)),
        32,
      ),
      m,
      x,
      y,
      z,
      p,
    );
  }
  function sphere(r, m, x, y, z, p = stageRoot) {
    return mesh(new T.SphereGeometry(r, 24, 16), m, x, y, z, p);
  }
  function cyl(r, h, m, x, y, z, p = stageRoot) {
    return mesh(new T.CylinderGeometry(r, r, h, 24), m, x, y, z, p);
  }
  function rounded(w, h, d, m, x, y, z, p = stageRoot) {
    const r = Math.min(w, h) * 0.18,
      s = new T.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r);
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r);
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const g = new T.ExtrudeGeometry(s, {
      depth: d * 0.85,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: Math.min(0.025, d * 0.075),
      bevelThickness: d * 0.075,
      curveSegments: 6,
    });
    g.translate(0, 0, -d * 0.425);
    return mesh(g, m, x, y, z, p);
  }
  const player = human(grp, 0, 0, 0);
  const shirts = [0x259f96, 0xca3353, 0x33569b, 0xf9a633, 0x86ae49].map((c) => M(c));
  let npcs = [];
  function floor(m = colors.wood) {
    box(35, 0.22, 35, m, 0, -0.11, 0);
  }
  function plankFloor() {
    floor(colors.wood);
    for (let i = -7; i <= 7; i++) box(0.018, 0.008, 15, colors.darkwood, i * 0.65, 0.005, 0);
  }
  function lamp(x, y, z) {
    cyl(0.045, y, colors.darkwood, x, y / 2, z);
    lathe(
      [
        [0.23, 0],
        [0.3, 0.04],
        [0.22, 0.35],
        [0.18, 0.37],
        [0.18, 0.34],
        [0.26, 0.04],
      ],
      warm,
      x,
      y,
      z,
    );
  }
  function kadomatsu(x, z) {
    const g = new T.Group();
    stageRoot.add(g);
    g.position.set(x, 0, z);
    lathe(
      [
        [0, 0],
        [0.2, 0],
        [0.24, 0.09],
        [0.23, 0.39],
        [0.2, 0.4],
      ],
      colors.darkwood,
      0,
      0,
      0,
      g,
    );
    for (let i = 0; i < 3; i++) {
      const h = 0.48 + i * 0.13;
      cyl(0.066, h, colors.green, (i - 1) * 0.12, 0.37 + h / 2, 0, g);
      const cut = cyl(0.057, 0.015, colors.tatami, (i - 1) * 0.12, 0.37 + h, 0, g);
      cut.rotation.z = 0.25;
    }
    for (let i = 0; i < 7; i++) {
      const f = mesh(
        new T.ConeGeometry(0.13, 0.48, 8),
        colors.green,
        Math.sin(i * 0.9) * 0.18,
        0.48,
        Math.cos(i * 0.9) * 0.18,
        g,
      );
      f.rotation.z = Math.sin(i * 0.9) * 0.8;
    }
  }
  function bowl(x, y, z) {
    lathe(
      [
        [0, 0],
        [0.09, 0],
        [0.13, 0.025],
        [0.19, 0.09],
        [0.19, 0.105],
        [0.174, 0.105],
        [0.16, 0.064],
        [0.075, 0.018],
        [0, 0.018],
      ],
      colors.red,
      x,
      y,
      z,
    );
    cyl(0.16, 0.008, colors.tatami, x, y + 0.082, z);
  }
  function tv(x, y, z) {
    rounded(1.6, 0.92, 0.12, colors.dark, x, y, z);
    box(1.47, 0.8, 0.02, emit(0x425b76), x, y, z + 0.074);
    for (let i = 0; i < 3; i++) box(0.4, 0.028, 0.01, emit(0xa8b7c5), x - 0.39, y - 0.19 + i * 0.07, z + 0.09);
    box(0.25, 0.12, 0.28, colors.dark, x, y - 0.51, z);
  }
  function room(i) {
    plankFloor();
    const plaster = i === 4 ? M(0x637a87) : i === 8 ? M(0xc7dce1) : colors.wall;
    box(13, 4.3, 0.18, plaster, 0, 2.15, -5);
    box(13, 0.16, 13, colors.darkwood, 0, 4.3, -1);
    box(0.18, 4.3, 12, plaster, -6.4, 2.15, 0);
    box(0.18, 4.3, 12, plaster, 6.4, 2.15, 0);
    for (let x = -6; x <= 6; x += 2) box(0.065, 4.3, 0.05, colors.wood, x, 2.15, -4.86);
    box(13, 0.13, 0.13, colors.darkwood, 0, 0.12, -4.82);
    box(3, 1.65, 0.08, colors.glass, -3, 2.45, -4.85);
    for (let x = -4.5; x <= -1.5; x += 0.75) box(0.055, 1.7, 0.09, colors.white, x, 2.45, -4.77);
    box(3, 0.055, 0.09, colors.white, -3, 2.45, -4.77);
    lamp(4.4, 1.8, -3.8);
    if (i === 8) {
      for (let j = 0; j < 4; j++) {
        box(1.2, 2.05, 0.5, colors.white, -4.6 + j * 1.4, 1.05, -4.35);
        for (let k = 0; k < 4; k++) {
          box(1.15, 0.055, 0.6, colors.metal, -4.6 + j * 1.4, 0.45 + k * 0.44, -4.1);
          for (let q = 0; q < 5; q++) {
            const px = -5.05 + j * 1.4 + q * 0.2,
              py = 0.6 + k * 0.44;
            const bottle = shirts[(j + k + q) % 5];
            if (k % 2 === 0) {
              lathe(
                [
                  [0, 0],
                  [0.07, 0],
                  [0.07, 0.19],
                  [0.035, 0.24],
                  [0.033, 0.28],
                  [0, 0.28],
                ],
                bottle,
                px,
                py - 0.122,
                -3.98,
              );
              cyl(0.037, 0.027, colors.red, px, py + 0.158, -3.98);
              cyl(0.071, 0.066, colors.white, px, py, -3.98);
            } else {
              box(0.136, 0.27, 0.13, bottle, px, py, -3.98);
              box(0.125, 0.055, 0.01, colors.white, px, py, -3.911);
            }
          }
        }
      }
      rounded(2.4, 0.95, 0.85, colors.wood, 3, 0.48, -2);
      box(0.45, 0.32, 0.28, colors.dark, 2.5, 1.12, -2);
      box(10, 0.2, 0.6, cool, 0, 3.7, -1);
      npcs.push(human(stageRoot, 3.5, -2.7, 1, 1, 0));
      return;
    }
    const small = i === 7;
    box(small ? 3.2 : 5.6, 0.025, 3.0, colors.tatami, 0, 0.014, -2);
    if (!small) {
      box(2.65, 0.32, 1.42, i === 4 ? M(0x237682) : colors.red, 0, 0.33, -2.55);
      rounded(2.85, 0.13, 1.65, colors.wood, 0, 0.56, -2.55);
      for (let j = 0; j < 4; j++) bowl(-0.9 + j * 0.6, 0.64, -2.45);
      for (let j = 0; j < 5; j++) sphere(0.085, M(0xe39535), -0.35 + j * 0.16, 0.72, -2.9);
      npcs.push(
        human(stageRoot, -2.2, -1.5, 1, 0.99, 0.35),
        human(stageRoot, 2.25, -1.65, 2, 0.96, -0.55),
        human(stageRoot, 0, -3.72, 3, 0.95, 0),
      );
    } else {
      box(2.3, 0.12, 0.8, colors.wood, 0, 0.68, -3.1);
      for (const x of [-1, 1]) box(0.12, 0.66, 0.12, colors.darkwood, x, 0.33, -3.1);
      bowl(0.45, 0.76, -3.1);
      rounded(0.6, 0.04, 0.4, colors.dark, -0.4, 0.76, -3.1);
      box(0.6, 0.4, 0.04, colors.glass, -0.4, 0.96, -3.28);
    }
    box(2.05, 0.48, 0.62, colors.darkwood, 3.4, 0.24, -4.36);
    tv(3.4, 1, -4.3);
    kadomatsu(-5, -3.8);
  }
  function roof(x, z, w, d, h) {
    const s = new T.Shape();
    s.moveTo(-w / 2, 0);
    s.quadraticCurveTo(-w * 0.22, 0.35, 0, h);
    s.quadraticCurveTo(w * 0.22, 0.35, w / 2, 0);
    s.lineTo(w / 2, -0.1);
    s.quadraticCurveTo(0, h - 0.13, -w / 2, -0.1);
    s.closePath();
    let g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 16 });
    g.translate(0, 0, -d / 2);
    mesh(g, colors.dark, x, 2.8, z);
    for (let j = -Math.floor(d / 0.25 / 2); j <= Math.floor(d / 0.25 / 2); j++)
      box(w, 0.08, 0.08, colors.darkwood, x, 2.76, z + j * 0.25);
  }
  function shrine(i) {
    floor(colors.stone);
    for (let n = -8; n <= 8; n++)
      for (let j = -5; j <= 4; j++) box(0.984, 0.025, 0.984, (n + j) % 2 ? M(0x6d7791) : M(0x78839a), n, 0.015, j);
    for (const x of [-2.25, 2.25]) {
      cyl(0.21, 3.4, colors.red, x, 1.7, -2.8);
      cyl(0.28, 0.2, colors.dark, x, 0.1, -2.8);
      box(0.28, 0.25, 1.1, colors.red, x, 3.3, -2.8);
    }
    box(5.8, 0.26, 0.45, colors.red, 0, 2.75, -2.8);
    box(6.2, 0.21, 0.57, colors.dark, 0, 3.48, -2.8);
    box(5.4, 2.7, 2.8, colors.wood, 0, 1.36, -6.4);
    roof(0, -6.4, 6.7, 4.1, 1.1);
    for (const x of [-3.3, 3.3]) {
      box(0.7, 0.2, 0.7, colors.stone, x, 0.1, -1);
      cyl(0.12, 1.2, colors.stone, x, 0.7, -1);
      rounded(0.48, 0.56, 0.45, warm, x, 1.53, -1);
      box(0.62, 0.12, 0.62, colors.dark, x, 1.87, -1);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) box(0.044, 0.6, 0.044, colors.dark, x + 0.207 * a, 1.54, -1 + 0.204 * b);
      box(0.58, 0.08, 0.56, colors.dark, x, 1.24, -1);
      cyl(0.09, 0.16, colors.gold, x, 1.98, -1);
      kadomatsu(x, -3.8);
    }
    if (i === 2) {
      box(3.6, 0.25, 0.3, colors.darkwood, 0, 2.65, -4.45);
      lathe(
        [
          [0, 0],
          [0.6, 0],
          [0.65, 0.06],
          [0.56, 0.15],
          [0.47, 0.7],
          [0.37, 1.05],
          [0.18, 1.22],
          [0, 1.26],
        ],
        colors.gold,
        0,
        0.92,
        -4.5,
      );
      for (let k = 0; k < 3; k++) {
        const r = 0.52 - k * 0.043;
        for (let j = 0; j < 12; j++)
          sphere(0.038, colors.gold, Math.cos(j * 0.524) * r, 1.3 + k * 0.22, -4.5 + Math.sin(j * 0.524) * r);
      }
    } else {
      box(1.6, 0.75, 0.8, colors.darkwood, 0, 0.38, -4.65);
      for (let j = 0; j < 7; j++) box(0.12, 0.07, 0.8, colors.wood, -0.66 + j * 0.22, 0.8, -4.65);
      npcs.push(human(stageRoot, -2.1, -0.8, 1, 1, 0.5), human(stageRoot, 2.05, -1, 2, 0.95, -0.5));
    }
  }
  function skyline() {
    for (let j = 0; j < 30; j++) {
      const x = -45 + j * 3.1,
        h = rand(3, 18),
        z = rand(-38, -23),
        depth = rand(2, 5);
      box(rand(2, 3), h, depth, colors.dark, x, h / 2 - 1, z);
      for (let f = 1; f < h - 1; f += 1.05)
        for (let k = -1; k <= 1; k++)
          if (Math.random() > 0.4)
            box(0.34, 0.43, 0.025, Math.random() > 0.25 ? warm : cool, x + k * 0.64, f, z + depth / 2 + 0.01);
    }
  }
  function outdoor(i) {
    floor(i === 5 ? colors.snow : colors.stone);
    skyline();
    if (i === 3) {
      box(16, 0.78, 0.3, colors.stone, 0, 0.39, -4.6);
      for (let x = -8; x <= 8; x += 1.4) box(0.08, 0.53, 0.09, colors.metal, x, 1.03, -4.6);
      box(16, 0.08, 0.1, colors.metal, 0, 1.3, -4.6);
      for (let x of [-4, 4]) {
        box(1.6, 0.8, 1, colors.metal, x, 0.4, -3.2);
        for (let j = 0; j < 6; j++) box(0.065, 0.44, 0.02, colors.dark, x - 0.6 + j * 0.24, 0.48, -2.69);
      }
    } else if (i === 5) {
      box(5, 0.02, 24, colors.stone, 0, 0.015, -1);
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const x = s * (5 + j * 0.2),
            z = -2 - j * 5;
          box(4, 3, 4, colors.wall, x, 1.5, z);
          const roof = mesh(new T.ConeGeometry(3.66, 1.3, 4), colors.snow, x, 3.63, z);
          roof.rotation.y = Math.PI / 4;
          box(0.8, 0.8, 0.025, warm, x, 1.7, z + 2.015);
        }
      for (const x of [-3, 3]) {
        cyl(0.06, 4, colors.metal, x, 2, -4);
        sphere(0.16, warm, x, 4, -4);
      }
    } else {
      const center = new T.Vector3(0, 7.1, -11),
        wheel = new T.Group();
      wheel.position.copy(center);
      stageRoot.add(wheel);
      mesh(new T.TorusGeometry(6, 0.055, 8, 80), warm, 0, 0, 0, wheel);
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8;
        const bar = cyl(0.035, 6, colors.metal, Math.cos(a) * 3, Math.sin(a) * 3, 0, wheel);
        bar.rotation.z = a - Math.PI / 2;
        rounded(0.8, 0.65, 0.65, shirts[k % 5], Math.cos(a) * 6, Math.sin(a) * 6, 0, wheel);
        sphere(0.095, k % 2 ? warm : cool, Math.cos(a) * 6, Math.sin(a) * 6, 0.4, wheel);
        box(0.56, 0.24, 0.02, k % 2 ? cool : warm, Math.cos(a) * 6, Math.sin(a) * 6 + 0.094, 0.35, wheel);
        box(0.9, 0.06, 0.72, colors.dark, Math.cos(a) * 6, Math.sin(a) * 6 + 0.34, 0, wheel);
        for (let m = 1; m < 5; m++)
          cyl(
            0.065,
            0.12,
            m % 2 ? warm : cool,
            Math.cos(a + m * 0.0785) * 5.99,
            Math.sin(a + m * 0.0785) * 5.99,
            0.03,
            wheel,
          );
      }
      mesh(new T.TorusGeometry(4.95, 0.067, 6, 72), cool, 0, 0, -0.22, wheel);
      for (const s of [-1, 1]) {
        const b = box(0.25, 7.65, 0.25, colors.metal, s * 1.2, 3.55, -11);
        b.rotation.z = s * 0.32;
      }
      npcs.push(human(stageRoot, -2.2, -1.1, 1, 1, 0.4), human(stageRoot, 2.2, -1, 2, 0.95, -0.4));
    }
  }
  function moon() {
    floor(M(0x777b80));
    for (let j = 0; j < 40; j++) {
      let x = rand(-15, 15),
        z = rand(-18, -1);
      if (Math.abs(x) < 2 && z > -3) continue;
      let r = sphere(rand(0.13, 0.6), colors.stone, x, 0.05, z);
      r.scale.y = 0.36;
    }
  }

  let ground = 0,
    tatami = false,
    poseKey = '';
  function dispose() {
    const remove = (node) => {
      if (node.userData.joint) return; // costume buffers are shared
      if (node.geometry) {
        node.geometry.dispose();
        if (!node.userData.packed || node.userData.own) node.material.dispose();
      }
      for (const child of node.children) remove(child);
    };
    remove(stageRoot);
    stageRoot.removeFromParent();
  }
  function build(i) {
    dispose();
    stageRoot = new T.Group();
    scene.add(stageRoot);
    npcs = [];
    const indoors = [0, 4, 7, 8].includes(i);
    scene.background = new T.Color(indoors ? 0x251e30 : i === 9 ? 0x04091e : 0x172547);
    scene.fog = indoors ? null : new T.FogExp2(i === 9 ? 0x192445 : 0x323465, i === 9 ? 0.008 : 0.024);
    const shop = i === 8;
    hemi.intensity = indoors ? 1.53 : 1.22;
    hemi.color.set(indoors && !shop ? 0xffd9b8 : 0xd2d7ff);
    hemi.groundColor.set(indoors && !shop ? 0xcc948d : 0x909ac9);
    if (indoors) key.position.set(-2.65, 3.68, 3.84);
    else key.position.set(-4, 7, 5);
    key.intensity = indoors ? 2.03 : 2.6;
    key.color.set(shop || i === 9 ? 0xfff9ee : 0xffce9f);
    fill.intensity = indoors ? 1.32 : 2.6;
    ground = [1, 2].includes(i) ? 0.0275 : i === 5 ? 0.025 : 0;
    if (indoors) room(i);
    else if (i === 1 || i === 2) shrine(i);
    else if (i === 9) moon();
    else outdoor(i);
    tatami = i === 0 || i === 4;
    decorate(i, { T, root: stageRoot, colors, M, emit, warm, cool, mesh, box, cyl, lathe, sphere });
    bake(stageRoot);
    player.root.rotation.y = 0.18;
    place(0, -1, 0, false);
  }
  function place(h, u, breath, cheer) {
    poseKey = [h, u, breath, cheer].join('/');
    pose(player, ground, h, u, breath);
    for (let k = 0; k < npcs.length; k++) {
      const guest = npcs[k];
      const floorHeight = guest.root.position.z > -3.5 && tatami ? 0.0265 : ground;
      guest.floor = floorHeight;
      const s = cheer ? 0.3 + k * 0.035 : 0;
      const y = cheer ? jumpHeight(s) : 0;
      pose(guest, floorHeight, y, cheer ? s / 0.6 : -1, breath * (k % 2 ? -0.66 : 0.57));
    }
  }
  return {
    player,
    key,
    get guests() {
      return npcs;
    },
    get poseKey() {
      return poseKey;
    },
    get set() {
      return stageRoot;
    },
    build,
    place,
    get ground() {
      return ground;
    },
  };
}
