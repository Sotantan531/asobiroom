// A stage is built without GPU resources. The 24-rod search can reject
// a candidate without allocating or compiling its scenery.
export const POST_H = 0.95,
  TOP = 1.48,
  PITCH = 0.65;
export const NORMAL_BASE = [0, 1, 2, 3, 4, 5, 6, 7, 6, 4, 4, 0, 6, 5, 4, 0, 6, 5, 4, 0];
export const NORMAL_NAMES = [
  '大玉を掲げる',
  'ロッド支持',
  '大型シールド',
  '重量カーゴ',
  '巨大ハンマー',
  'バーベル挙げ',
  '宝箱運び',
  'ロッド立ち',
  '相撲・四つ組み',
  '相撲・押し合い',
  '巨大柱を支える',
  '斜めの大柱',
  '大樽を抱える',
  '大きな傘',
  '大歯車を支える',
  '大槌を担ぐ',
  '積み荷タワー',
  '巨大スパナ',
  '長い梁を支える',
  '大きなトロフィー',
];
export const DECK_BASE = [0, 4, 5, 6];
export const DECK_COUNT = 24;
function gcRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function assemble(T, C, n, stageVariant, seed) {
  const V = (x, y, z) => new C.Vec3(x, y, z),
    tv = (x, y, z) => new T.Vector3(x, y, z),
    clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    gcStageRand = gcRandom(seed);
  let scene, world, torso, baseQ, postMaterial, robotMaterial;
  const robot = [],
    posts = [],
    links = [];
  function body(shape, p, mass, mat, group = 1, mask = -1) {
    const b = new C.Body({
      mass,
      shape,
      position: V(p.x, p.y, p.z),
      material: mat,
      collisionFilterGroup: group,
      collisionFilterMask: mask,
    });
    world.addBody(b);
    return b;
  }
  function sync(o, b) {
    o.position.copy(b.position);
    o.quaternion.copy(b.quaternion);
  }
  function soleShape(w, h, d, hand = false) {
    const outline = hand
      ? [
          [-0.39, -0.5],
          [0.3, -0.5],
          [0.49, -0.27],
          [0.49, 0.24],
          [0.3, 0.5],
          [-0.32, 0.5],
          [-0.49, 0.29],
          [-0.49, -0.23],
        ]
      : [
          [-0.35, -0.5],
          [0.14, -0.5],
          [0.36, -0.4],
          [0.49, -0.13],
          [0.5, 0.24],
          [0.37, 0.49],
          [-0.33, 0.5],
          [-0.49, 0.24],
          [-0.46, -0.2],
        ];
    const vs = [],
      fs = [],
      N = outline.length;
    for (const [y, s] of [
      [-0.5, 0.88],
      [-0.22, 1],
      [0.18, 1],
      [0.5, 0.72],
    ])
      for (const [x, z] of outline) vs.push(V(x * w * s, y * h, z * d * s));
    fs.push(Array.from({ length: N }, (_, i) => i));
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < N; i++) {
        let k = (i + 1) % N;
        fs.push([j * N + i, (j + 1) * N + i, (j + 1) * N + k, j * N + k]);
      }
    fs.push(Array.from({ length: N }, (_, i) => 4 * N - 1 - i));
    return new C.ConvexPolyhedron({ vertices: vs, faces: fs });
  }
  function splitFoot(b, g, w, h, d) {
    const padH = h * 0.39,
      upperH = h * 0.65,
      upperY = h * 0.175,
      padY = -h * 0.5 + padH * 0.5;
    const upper = soleShape(w, upperH, d);
    b.shapes = [];
    b.shapeOffsets = [];
    b.shapeOrientations = [];
    b.addShape(upper, V(0, upperY, 0));
    for (const s of [-1, 1]) {
      const pw = w * (s < 0 ? 0.83 : 0.95),
        pd = d * 0.38,
        z = s * d * 0.29,
        shape = soleShape(pw, padH, pd);
      b.addShape(shape, V(0, padY, z));
    }
    b.updateMassProperties();
    b.updateBoundingRadius();
    b.aabbNeedsUpdate = true;
  }
  function part(name, p, size, mass, q = new T.Quaternion(), style = 'armor') {
    const [w, h, d] = size,
      g = new T.Group();
    scene.add(g);
    g.position.copy(p);
    g.quaternion.copy(q);
    const sole = style === 'foot' || style === 'hand' || style === 'shoe',
      shape = sole ? soleShape(w, h, d, style === 'hand') : new C.Box(V(w / 2, h / 2, d / 2));
    const b = body(shape, p, mass, robotMaterial, 2, 1);
    b.quaternion.copy(q);
    b.linearDamping = 0.15;
    b.angularDamping = 0.28;
    b.allowSleep = false;
    if (style === 'foot') splitFoot(b, g, w, h, d);
    const contact = sole ? b.shapes.map((shape, i) => ({ shape, offset: b.shapeOffsets[i].clone() })) : null;
    const r = {
      name,
      b,
      g,
      initialY: p.y,
      initialQ: q.clone(),
      size,
      original: size.slice(),
      style,
      joints: [],
      contact,
    };
    robot.push(r);
    return r;
  }
  let contestTorsos = [];
  function alterStageConfig(config, platform) {
    const v = stageVariant;
    if (platform) {
      const group = Math.floor(v / 4),
        side = group % 2 ? 0 : 1;
      if (group) {
        config.hands[side][1] += [0, 0.28, -0.22, 0.35, -0.32][group];
        config.hands[side][2] += [0, 0.15, 0.24, -0.14, 0.12][group];
        config.elbows[side][1] += [0, 0.12, -0.1, 0.18, -0.15][group];
        config.elbows[side][2] += 0.06 * group;
      }
      return;
    }
    const prop = {
      0: ['orb', [0, 3.3, 1.04], [-0.57, 3.12, 1.04], [0.57, 3.12, 1.04]],
      4: ['hammer', [1.45, 1.28, 1.6], [1.42, 1.76, 1.6]],
      5: ['barbell', [0, 3.5, 0.8], [-1.08, 3.5, 0.8], [1.08, 3.5, 0.8]],
      6: ['chest', [0, 0.6, 1.65], [-0.73, 0.86, 1.65], [0.73, 0.86, 1.65]],
      10: ['pillar', [0, 1.75, 1.7], [-0.58, 2.15, 1.7], [0.58, 2.15, 1.7]],
      11: ['leanPillar', [0, 1.88, 1.55], [-0.59, 2.5, 1.55], [0.59, 2.5, 1.55]],
      12: ['barrel', [0, 0.7, 1.64], [-0.65, 1.15, 1.64], [0.65, 1.15, 1.64]],
      13: ['umbrella', [1.5, 2.15, 1.3], [1.5, 1.95, 1.3]],
      14: ['gear', [0, 1.1, 1.66], [-0.72, 1.65, 1.66], [0.72, 1.65, 1.66]],
      15: ['mallet', [0, 3.35, 1.03], [-0.8, 3.35, 1.03], [0.8, 3.35, 1.03]],
      16: ['stack', [0, 1.0, 1.65], [-0.72, 1.12, 1.65], [0.72, 1.12, 1.65]],
      17: ['wrench', [1.46, 2.2, 1.18], [1.46, 2.16, 1.18]],
      18: ['beam', [0, 0.4, 1.67], [-1.0, 0.75, 1.67], [1.0, 0.75, 1.67]],
      19: ['trophy', [0, 1.0, 1.64], [-0.58, 1.36, 1.64], [0.58, 1.36, 1.64]],
    }[v];
    if (!prop) return;
    config.sceneProp = prop;
    config.prop = null;
    if (prop.length === 4) {
      config.hands = [prop[2], prop[3]];
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        config.elbows[i] = [s * 1.2, (config.chest[1] + prop[i + 2][1]) * 0.5, prop[i + 2][2] * 0.55];
      }
    } else {
      config.hands[1] = prop[2];
      config.elbows[1] = [1.6, (config.chest[1] + prop[2][1]) * 0.5, prop[2][2] * 0.55];
    }
  }
  function transformContestPart(r, scale, yaw, zoff, red) {
    const b = r.b,
      q = new T.Quaternion().setFromAxisAngle(tv(0, 1, 0), yaw),
      cq = new C.Quaternion(q.x, q.y, q.z, q.w),
      p = tv(b.position.x * scale, TOP + (b.position.y - TOP) * scale, b.position.z * scale).applyQuaternion(q);
    p.z += zoff;
    b.position.set(p.x, p.y, p.z);
    b.quaternion.copy(cq.mult(b.quaternion));
    for (let k = 0; k < b.shapes.length; k++) {
      let sh = b.shapes[k];
      b.shapeOffsets[k].scale(scale, b.shapeOffsets[k]);
      if (sh instanceof C.Box) {
        sh.halfExtents.scale(scale, sh.halfExtents);
        sh.updateConvexPolyhedronRepresentation();
        sh.updateBoundingSphereRadius();
      } else if (sh.vertices) {
        b.shapes[k] = new C.ConvexPolyhedron({
          vertices: sh.vertices.map((v) => v.scale(scale)),
          faces: sh.faces.map((f) => f.slice()),
        });
        b.shapes[k].body = b;
      }
    }
    b.mass *= scale * scale * scale;
    b.updateMassProperties();
    b.updateBoundingRadius();
    b.aabbNeedsUpdate = true;
    r.size = r.size.map((x) => x * scale);
    r.g.scale.setScalar(scale);
    r.red = !!red;
    sync(r.g, b);
  }
  function createSumo(n) {
    const arr = [],
      red = true;
    for (let k = 0; k < 2; k++) {
      const i = robot.length,
        j = links.length;
      buildSingleRobot(n, true);
      const chest = torso,
        parts = robot.slice(i),
        ls = links.slice(j);
      for (const l of ls) world.removeConstraint(l.j);
      for (const r of parts) transformContestPart(r, 0.67, k ? Math.PI : 0, k ? 1.1 : -1.1, k ? red : null);
      for (const l of ls) {
        l.j = new C.LockConstraint(l.a.b, l.b.b, { maxForce: 1e6, collideConnected: false });
        world.addConstraint(l.j);
      }
      arr.push({ chest, hands: parts.filter((r) => r.name === '左手' || r.name === '右手') });
    }
    for (let i = 0; i < 2; i++) {
      const a = arr[0].hands[i],
        b = arr[1].hands[1 - i];
      joint(a, b, a.g.position.clone().lerp(b.g.position, 0.5), 0.11);
    }
    torso = arr[0].chest;
    contestTorsos = arr.map((x) => x.chest);
    world.broadphase.dirty = true;
    baseQ = torso.b.quaternion.clone();
  }
  function addSceneProp(spec, pos, hands) {
    const [id, center] = spec,
      p0 = pos(center),
      dimensions = {
        orb: [1.28, 1.28, 1.28],
        hammer: [0.42, 2.56, 0.42],
        barbell: [3.35, 0.28, 0.28],
        chest: [1.58, 1.2, 0.9],
        pillar: [1.03, 3.5, 1.03],
        leanPillar: [0.94, 3.6, 0.94],
        barrel: [1.38, 1.4, 1.38],
        umbrella: [0.22, 3.6, 0.22],
        gear: [1.75, 2.2, 0.48],
        mallet: [3.1, 0.4, 0.4],
        stack: [1.42, 2.0, 0.85],
        wrench: [0.48, 2.7, 0.48],
        beam: [3.85, 0.8, 0.74],
        trophy: [1.1, 2.0, 1.1],
      }[id],
      mass = {
        orb: 4,
        hammer: 5,
        barbell: 6,
        chest: 9,
        pillar: 12,
        leanPillar: 9,
        barrel: 10,
        umbrella: 3,
        gear: 8,
        mallet: 6,
        stack: 11,
        wrench: 4,
        beam: 12,
        trophy: 7,
      }[id],
      q = id === 'leanPillar' ? new T.Quaternion().setFromAxisAngle(tv(0, 0, 1), 0.12) : new T.Quaternion(),
      r = part(NORMAL_NAMES[stageVariant], p0, dimensions, mass, q, 'prop'),
      [w, h, d] = dimensions,
      g = r.g,
      b = r.b;
    r.prop = id;
    const reset = () => {
        b.shapes = [];
        b.shapeOffsets = [];
        b.shapeOrientations = [];
      },
      shape = (sh, o = V(0, 0, 0), rot = new C.Quaternion()) => b.addShape(sh, o, rot),
      horizontal = new C.Quaternion();
    horizontal.setFromAxisAngle(V(0, 0, 1), Math.PI / 2);
    const disk = (rad, len, offset, rot) => {
      shape(new C.Cylinder(rad, rad, len, 16), V(offset.x, offset.y, offset.z), rot);
    };
    if (id === 'orb') {
      reset();
      shape(new C.Sphere(0.64));
    } else if (['pillar', 'leanPillar', 'barrel'].includes(id)) {
      reset();
      disk(w / 2, h, tv(0, 0, 0), new C.Quaternion());
    } else if (id === 'barbell' || id === 'mallet') {
      reset();
      disk(0.14, w, tv(0, 0, 0), horizontal);
      for (const x of id === 'barbell' ? [-w * 0.4, w * 0.4] : [w * 0.4])
        disk(id === 'barbell' ? 0.49 : 0.58, id === 'barbell' ? 0.31 : 0.62, tv(x, 0, 0), horizontal);
    } else if (id === 'hammer' || id === 'wrench' || id === 'umbrella') {
      reset();
      disk(w * 0.5, h, tv(0, 0, 0), new C.Quaternion());
      const y = h * 0.38;
      if (id === 'umbrella') {
        shape(new C.Cylinder(0.95, 0.95, 0.18, 16), V(0, y, 0));
      } else {
        shape(new C.Box(V(0.57, 0.27, 0.36)), V(0, y, 0));
      }
    } else if (id === 'gear') {
      reset();
      let rot = new C.Quaternion();
      rot.setFromAxisAngle(V(1, 0, 0), Math.PI / 2);
      disk(0.95, 0.48, tv(0, 0, 0), rot);
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5,
          x = Math.cos(a) * 0.98,
          y = Math.sin(a) * 0.98;
        const cq = new C.Quaternion();
        cq.setFromAxisAngle(V(0, 0, 1), a);
        shape(new C.Box(V(0.15, 0.145, 0.245)), V(x, y, 0), cq);
      }
    } else if (id === 'trophy') {
      reset();
      shape(new C.Box(V(0.55, 0.16, 0.55)), V(0, -0.84, 0));
      disk(0.14, 1, tv(0, -0.25, 0), new C.Quaternion());
      disk(0.5, 0.68, tv(0, 0.55, 0), new C.Quaternion());
    }
    b.updateMassProperties();
    b.updateBoundingRadius();
    b.aabbNeedsUpdate = true;
    if (spec.length === 4) {
      joint(hands[0], r, hands[0].g.position.clone(), 0.14);
      joint(hands[1], r, hands[1].g.position.clone(), 0.14);
    } else joint(hands[1], r, hands[1].g.position.clone(), 0.14);
  }
  let deckRods = [],
    deckBoard = null,
    deckPose = 0,
    deckRodMaterial;
  let DECK_W = 5.15,
    DECK_D = 2.525,
    deckShape = 0;
  let deckYaw = 0;
  function deckLocal(x, z) {
    const c = Math.cos(deckYaw),
      s = Math.sin(deckYaw);
    return [c * x - s * z, s * x + c * z];
  }
  function deckInside(x, z, margin = 0.13) {
    const [u, v] = deckLocal(x, z);
    return deckShape === 2
      ? Math.hypot(u, v) <= DECK_W / 2 - margin
      : Math.abs(u) <= DECK_W / 2 - margin && Math.abs(v) <= DECK_D / 2 - margin;
  }
  function randomDeckLayout(n) {
    return posts
      .map((p) => {
        const [u, v] = deckLocal(p.x, p.z),
          d =
            deckShape === 2
              ? Math.max(0, Math.hypot(u, v) - DECK_W / 2 + 0.13)
              : Math.hypot(
                  Math.max(0, Math.abs(u) - DECK_W / 2 + 0.13),
                  Math.max(0, Math.abs(v) - DECK_D / 2 + 0.13),
                );
        return { p, d, score: d * 3 + gcStageRand() * 0.55 };
      })
      .filter((a) => a.d < 0.55)
      .sort((a, b) => a.score - b.score)
      .slice(0, DECK_COUNT)
      .map((a) => a.p.i);
  }
  function deckTopPoint(x, z, tops) {
    const rise = 1.92,
      min = rise * Math.tan((12 * Math.PI) / 180),
      max = rise * Math.tan((18 * Math.PI) / 180);
    let best = null,
      bestGap = -Infinity;
    for (let k = 0; k < 360; k++) {
      const a = gcStageRand() * Math.PI * 2,
        d = min + gcStageRand() * (max - min),
        u = x + Math.cos(a) * d,
        v = z + Math.sin(a) * d;
      if (!deckInside(u, v)) continue;
      const gap = tops.length
        ? Math.min(
            ...tops.map((t) => {
              const ax = x - t[2],
                az = z - t[3],
                dx = u - t[0] - ax,
                dz = v - t[1] - az,
                k = clamp(-(ax * dx + az * dz) / Math.max(1e-9, dx * dx + dz * dz), 0, 1);
              return Math.hypot(ax + k * dx, az + k * dz);
            }),
          )
        : 10;
      if (gap > 0.34) return [u, v];
      if (gap > 0.255 && gap > bestGap) {
        bestGap = gap;
        best = [u, v];
      }
    }
    return best;
  }
  function deckShaft(a, top, mid, radius) {
    const vertices = [],
      faces = [],
      N = 16;
    for (const end of [a, top])
      for (let i = 0; i < N; i++) {
        const t = (i * 2 * Math.PI) / N;
        vertices.push(
          V(end.x - mid.x + radius * Math.cos(t), end.y - mid.y, end.z - mid.z + radius * Math.sin(t)),
        );
      }
    faces.push(Array.from({ length: N }, (_, i) => i));
    for (let i = 0; i < N; i++) {
      const k = (i + 1) % N;
      faces.push([i, i + N, k + N, k]);
    }
    faces.push(Array.from({ length: N }, (_, i) => 2 * N - 1 - i));
    return new C.ConvexPolyhedron({ vertices, faces });
  }

  function buildPlatform(n) {
    const lift = 2.16,
      boardP = tv(0, TOP + lift - 0.12, 0),
      board = part(
        '支持デッキ',
        boardP,
        [DECK_W, 0.24, DECK_D],
        5.5,
        new T.Quaternion().setFromAxisAngle(tv(0, 1, 0), deckYaw),
        'board',
      );
    if (deckShape === 2) {
      board.b.shapes = [];
      board.b.shapeOffsets = [];
      board.b.shapeOrientations = [];
      board.b.addShape(new C.Cylinder(DECK_W / 2, DECK_W / 2, 0.24, 32));
      board.b.updateMassProperties();
      board.b.updateBoundingRadius();
    }
    deckBoard = board;
    board.b.collisionFilterGroup = 4;
    board.b.collisionFilterMask = 8 | 16 | 1 | 2 | 32;
    board.b.linearDamping = 0.17;
    board.b.angularDamping = 0.22;
    const ids = randomDeckLayout(n).sort(
        (a, b) =>
          Math.max(Math.abs(posts[b].x), Math.abs(posts[b].z)) -
          Math.max(Math.abs(posts[a].x), Math.abs(posts[a].z)),
      ),
      tops = [];
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k],
        post = posts[i],
        x = post.x,
        z = post.z;
      const dest = deckTopPoint(x, z, tops);
      if (!dest) continue;
      const [u, v] = dest;
      tops.push([u, v, x, z]);
      const a = tv(x, TOP, z),
        top = tv(u, TOP + lift - 0.24, v),
        mid = a.clone().lerp(top, 0.12),
        len = a.distanceTo(top),
        g = new T.Group();
      scene.add(g);
      g.position.copy(mid);
      const b = new C.Body({
        mass: 2.2,
        position: V(mid.x, mid.y, mid.z),
        material: deckRodMaterial,
        collisionFilterGroup: 8,
        collisionFilterMask: 4 | 1 | 16 | 32 | 8,
        linearDamping: 0.34,
        angularDamping: 0.68,
        allowSleep: false,
      });
      world.addBody(b);
      const shaft = deckShaft(a, top, mid, 0.12);
      b.addShape(shaft);
      b.updateMassProperties();
      b.updateBoundingRadius();
      b.aabbNeedsUpdate = true;
      const r = {
        name: '独立斜材 ' + (k + 1),
        b,
        g,
        initialY: mid.y,
        initialQ: new T.Quaternion(),
        size: [0.24, len, 0.24],
        baseOffset: V(a.x - mid.x, a.y - mid.y, a.z - mid.z),
        axis: V(top.x - a.x, top.y - a.y, top.z - a.z),
        deckPost: i,
        originY: mid.y,
        released: false,
      };
      post.rod = r;
      deckRods.push(r);
      robot.push(r);
    }
    return { lift, board };
  }
  function joint(a, b, p, r = 0.14) {
    const j = new C.LockConstraint(a.b, b.b, { maxForce: 1e6, collideConnected: false });
    world.addConstraint(j);
    const anchor = a.g.worldToLocal(p.clone());
    a.joints.push({ p: anchor.toArray(), r });
    links.push({ a, b, j, anchor, broken: false });
    return j;
  }
  function limb(name, a, b, w, d, mass) {
    const mid = a.clone().add(b).multiplyScalar(0.5),
      len = a.distanceTo(b),
      q = new T.Quaternion().setFromUnitVectors(tv(0, 1, 0), b.clone().sub(a).normalize());
    return part(name, mid, [w, Math.max(0.18, len - 0.14), d], mass, q);
  }
  // Enlarge physical geometry and rendering together, keeping the support deck unchanged.
  function resizeAssembly(parts, joints, factor, baseY, yaw = 0, dx = 0, dz = 0, massPower = 0.65) {
    const q = new T.Quaternion().setFromAxisAngle(tv(0, 1, 0), yaw),
      cq = new C.Quaternion(q.x, q.y, q.z, q.w);
    for (const l of joints) if (!l.broken) world.removeConstraint(l.j);
    for (const r of parts) {
      const b = r.b,
        p = tv(b.position.x * factor, (b.position.y - baseY) * factor, b.position.z * factor).applyQuaternion(q);
      b.position.set(p.x + dx, p.y + baseY, p.z + dz);
      b.quaternion.copy(cq.mult(b.quaternion));
      b.previousPosition.copy(b.position);
      b.interpolatedPosition.copy(b.position);
      for (let k = 0; k < b.shapes.length; k++) {
        let sh = b.shapes[k];
        b.shapeOffsets[k].scale(factor, b.shapeOffsets[k]);
        if (Math.abs(factor - 1) < 1e-8) continue;
        if (sh instanceof C.Box) {
          sh.halfExtents.scale(factor, sh.halfExtents);
          sh.updateConvexPolyhedronRepresentation();
          sh.updateBoundingSphereRadius();
        } else if (sh instanceof C.Sphere) {
          sh.radius *= factor;
          sh.updateBoundingSphereRadius();
        } else if (sh.vertices && sh.faces) {
          const next = new C.ConvexPolyhedron({
            vertices: sh.vertices.map((v) => v.scale(factor)),
            faces: sh.faces.map((f) => f.slice()),
            material: sh.material,
            collisionResponse: sh.collisionResponse,
          });
          next.body = b;
          b.shapes[k] = next;
        }
      }
      b.mass *= Math.pow(factor, massPower);
      b.updateMassProperties();
      b.updateBoundingRadius();
      b.updateInertiaWorld(true);
      b.aabbNeedsUpdate = true;
      r.size = r.size.map((x) => x * factor);
      r.g.scale.multiplyScalar(factor);
      sync(r.g, b);
    }
    for (const l of joints)
      if (!l.broken) {
        l.j = new C.LockConstraint(l.a.b, l.b.b, { maxForce: 1e6, collideConnected: false });
        world.addConstraint(l.j);
      }
    world.broadphase.dirty = true;
  }
  function fitAssembly(parts, joints, baseY, platform = false, sumo = false) {
    const grounded = parts.filter((r) => {
      r.b.updateAABB();
      return r.b.aabb.lowerBound.y <= baseY + 0.16 && r.b.aabb.upperBound.y >= baseY - 0.1;
    });
    const contact = grounded.length ? grounded : parts.filter((r) => r.name.endsWith('足'));
    if (!contact.length) return;
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const r of contact) {
      const a = r.b.aabb;
      minX = Math.min(minX, a.lowerBound.x);
      maxX = Math.max(maxX, a.upperBound.x);
      minZ = Math.min(minZ, a.lowerBound.z);
      maxZ = Math.max(maxZ, a.upperBound.z);
    }
    const cx = (minX + maxX) / 2,
      cz = (minZ + maxZ) / 2,
      spanX = Math.max(0.01, maxX - minX),
      spanZ = Math.max(0.01, maxZ - minZ),
      edge = 3.5 * PITCH + 0.305 - 0.045;
    let factor = Math.min(1.58, (2 * edge) / spanX, (2 * edge) / spanZ),
      dx = -cx * factor,
      dz = -cz * factor;
    if (platform) {
      const rx = Math.max(0.01, Math.abs(minX), Math.abs(maxX)),
        rz = Math.max(0.01, Math.abs(minZ), Math.abs(maxZ));
      const limit =
        deckShape === 2
          ? (DECK_W / 2 - 0.05) / Math.hypot(rx, rz)
          : Math.min((DECK_W / 2 - 0.05) / rx, (DECK_D / 2 - 0.05) / rz);
      factor = Math.max(1, Math.min(1.19, limit));
      dx = 0;
      dz = 0;
    }
    resizeAssembly(parts, joints, factor, baseY, 0, dx, dz, platform ? 0 : sumo ? 2 : 0.65);
  }
  function buildRobot(n) {
    contestTorsos = [];
    if (n < 8 && (stageVariant === 8 || stageVariant === 9)) {
      createSumo(n);
      resizeAssembly(robot, links, 1, TOP, stageVariant === 8 ? Math.PI / 4 : -Math.PI / 4, 0, 0, 0);
      fitAssembly(robot, links, TOP, false, true);
      baseQ = torso.b.quaternion.clone();
      return;
    }
    buildSingleRobot(n, false);
    contestTorsos = [torso];
  }
  function buildSingleRobot(n, sumo = false) {
    let platform = n >= 8 ? buildPlatform(n) : null,
      configIndex = n >= 8 ? deckPose : n;
    const config = [
      {
        hip: [0, 2.22, 0],
        chest: [0.1, 3.22, 0.15],
        feet: [
          [-1.08, -0.13],
          [1.1, 0.12],
        ],
        knees: [
          [-0.87, 1.28, 0.22],
          [0.92, 1.28, 0.33],
        ],
        hands: [
          [-1.72, 3.8, 0.45],
          [1.5, 2.12, 0.37],
        ],
        elbows: [
          [-1.72, 3.15, 0.13],
          [1.86, 2.68, 0.12],
        ],
      },
      {
        hip: [0.13, 1.65, -0.22],
        chest: [0.23, 2.61, 0.11],
        feet: [
          [-1.22, -0.4],
          [1.21, 0.22],
        ],
        knees: [
          [-1.01, 0.89, 0.29],
          [1.03, 0.88, 0.63],
        ],
        hands: [
          [-1.7, 1.58, 1.65],
          [1.29, 1.94, 0.94],
        ],
        elbows: [
          [-1.5, 2.19, 0.81],
          [1.75, 2.37, 0.57],
        ],
        prop: 'staff',
      },
      {
        hip: [-0.3, 1.66, -0.33],
        chest: [-0.37, 2.6, -0.04],
        feet: [
          [-1.26, -0.48],
          [1.18, 0.38],
        ],
        knees: [
          [-1.08, 0.93, 0.08],
          [0.91, 0.91, 0.72],
        ],
        hands: [
          [-1.51, 2.83, 0.68],
          [1.12, 1.3, 1.71],
        ],
        elbows: [
          [-1.68, 2.35, 0.35],
          [1.2, 2.06, 1.04],
        ],
        prop: 'shield',
      },
      {
        hip: [0.05, 1.64, -0.3],
        chest: [0.1, 2.62, 0.05],
        feet: [
          [-1.21, -0.47],
          [1.21, 0.13],
        ],
        knees: [
          [-1.05, 0.91, 0.2],
          [0.99, 0.9, 0.57],
        ],
        hands: [
          [-0.74, 0.72, 1.45],
          [0.99, 0.72, 1.45],
        ],
        elbows: [
          [-1.27, 1.62, 0.87],
          [1.32, 1.64, 0.87],
        ],
        prop: 'cargo',
      },
      {
        hip: [0.16, 1.94, -0.24],
        chest: [0.3, 2.85, 0.28],
        feet: [
          [-1.2, -0.47],
          [1.24, 0.4],
        ],
        knees: [
          [-1.02, 1.03, 0.3],
          [1.01, 1.04, 0.82],
        ],
        hands: [
          [-1.43, 2.43, 1.4],
          [1.63, 2.47, 1.38],
        ],
        elbows: [
          [-1.37, 2.69, 0.67],
          [1.58, 2.69, 0.7],
        ],
      },
      {
        hip: [-0.17, 2.1, 0.12],
        chest: [-0.29, 3.1, 0.05],
        feet: [
          [-1.05, -0.3],
          [1.18, 0.25],
        ],
        knees: [
          [-0.86, 1.2, 0.18],
          [0.98, 1.22, 0.54],
        ],
        hands: [
          [-1.58, 2.34, 0.35],
          [1.41, 3.98, 0.44],
        ],
        elbows: [
          [-1.78, 2.62, 0.12],
          [1.63, 3.43, 0.11],
        ],
      },
      {
        hip: [0.14, 1.18, -0.52],
        chest: [0.24, 2.04, 0.02],
        feet: [
          [-1.33, -0.55],
          [1.33, 0.22],
        ],
        knees: [
          [-1.03, 0.73, 0.28],
          [1.07, 0.74, 0.9],
        ],
        hands: [
          [-1.19, 1.12, 0.64],
          [1.29, 1.16, 1.03],
        ],
        elbows: [
          [-1.5, 1.77, 0.32],
          [1.57, 1.8, 0.57],
        ],
      },
      {
        hip: [-0.19, 1.96, -0.12],
        chest: [-0.27, 2.97, 0.12],
        feet: [
          [-1.23, -0.33],
          [1.2, 0.29],
        ],
        knees: [
          [-0.97, 1.09, 0.29],
          [0.93, 1.1, 0.68],
        ],
        hands: [
          [-1.7, 1.58, 1.65],
          [1.36, 2.84, 0.94],
        ],
        elbows: [
          [-1.61, 2.25, 0.87],
          [1.6, 2.63, 0.48],
        ],
        prop: 'staff',
      },
    ][configIndex];
    if (sumo) {
      Object.assign(config, {
        hip: [0, 1.5, -0.25],
        chest: [0, 2.4, 0.12],
        feet: [
          [-1.16, -0.48],
          [1.16, 0.1],
        ],
        knees: [
          [-1.01, 0.82, 0.25],
          [1.01, 0.82, 0.52],
        ],
        hands: [
          [-0.63, 2.26, 1.63],
          [0.63, 2.26, 1.63],
        ],
        elbows: [
          [-1.05, 2.3, 0.94],
          [1.05, 2.3, 0.94],
        ],
        prop: null,
      });
      if (stageVariant === 9) {
        config.hip[2] = -0.42;
        config.chest[2] = 0.32;
        config.hands[0][1] = 2.03;
        config.hands[1][1] = 2.03;
      }
    } else alterStageConfig(config, platform);
    // Raise the body above the existing, unchanged foot contact patches.
    const heightFactor = platform ? 1.21 : 1.1;
    config.hip[1] *= heightFactor;
    config.chest[1] *= heightFactor;
    for (const k of config.knees) k[1] *= heightFactor;
    for (const e of config.elbows) e[1] *= 1.06;
    if (!sumo && !config.prop && !config.sceneProp && !config.extraProp)
      for (const hand of config.hands) hand[1] *= 1.07;
    const firstRobot = robot.length,
      firstJoint = links.length;
    const pos = (a) =>
        tv(a[0], TOP + (platform?.lift || 0) + a[1], a[2] * (platform ? (deckShape === 0 ? 0.72 : 0.88) : 1)),
      pelvisP = pos(config.hip),
      chestP = pos(config.chest);
    const qChest = new T.Quaternion().setFromUnitVectors(tv(0, 1, 0), chestP.clone().sub(pelvisP).normalize());
    let pelvis = part('腰', pelvisP, [1.36, 0.6, 0.8], 4.8, new T.Quaternion(), 'pelvis');
    torso = part('胸部', chestP, [1.65, 1.28, 0.9], 11.2, qChest, 'chest');
    joint(pelvis, torso, pelvisP.clone().lerp(chestP, 0.42), 0.24);
    const headP = chestP.clone().add(tv(0, 1.04, 0.13));
    let head = part('頭', headP, [1.06, 0.86, 0.89], 4.6, new T.Quaternion(), 'head');
    joint(torso, head, chestP.clone().lerp(headP, 0.62), 0.19);
    const hands = [];
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1,
        label = i === 0 ? '左' : '右',
        shoulder = chestP.clone().add(tv(s * 0.88, 0.26, 0)),
        elbow = pos(config.elbows[i]),
        hp = pos(config.hands[i]),
        wrist = hp.clone().add(tv(0, 0.18, -0.08));
      let ua = limb(label + '上腕', shoulder, elbow, 0.57, 0.6, 2.1),
        fa = limb(label + '前腕', elbow, wrist, 0.53, 0.57, 1.9),
        hand = part(label + '手', hp, [0.66, 0.44, 0.75], 0.85, new T.Quaternion(), 'hand');
      hands.push(hand);
      joint(torso, ua, shoulder, 0.25);
      joint(ua, fa, elbow, 0.19);
      joint(fa, hand, wrist, 0.15);
      const hip = pelvisP.clone().add(tv(s * 0.47, -0.16, 0)),
        [fx, fz] = config.feet[i],
        ankle = pos([fx, 0.41, fz]),
        knee = pos(config.knees[i]);
      const thigh = limb(label + '太腿', hip, knee, 0.67, 0.68, 3.4),
        shin = limb(label + 'すね', knee, ankle, 0.6, 0.6, 2.8),
        foot = part(
          label + '足',
          pos([fx, 0.25, fz]),
          [1.18, 0.5, 1.72],
          2.15,
          new T.Quaternion().setFromAxisAngle(tv(0, 1, 0), s * (n % 2 ? 0.34 : 0.22)),
          'foot',
        );
      joint(pelvis, thigh, hip, 0.23);
      joint(thigh, shin, knee, 0.2);
      joint(shin, foot, ankle, 0.19);
    }
    if (config.prop === 'staff') {
      const p = part('支持ロッド', pos([-1.7, 1.3, 1.65]), [0.48, 2.6, 0.48], 5.4, new T.Quaternion(), 'prop');
      p.prop = 'staff';
      joint(hands[0], p, hands[0].g.position.clone(), 0.14);
    }
    if (config.prop === 'shield') {
      const p = part('大型シールド', pos([1.27, 1.05, 1.78]), [1.18, 2.1, 0.61], 8.0, new T.Quaternion(), 'prop');
      p.prop = 'shield';
      joint(hands[1], p, hands[1].g.position.clone(), 0.16);
    }
    if (config.prop === 'cargo') {
      const p = part('荷物ユニット', pos([0.13, 0.48, 1.65]), [1.72, 0.96, 1.05], 11, new T.Quaternion(), 'prop');
      p.prop = 'cargo';
      joint(hands[0], p, tv(-0.74, TOP + 0.39, 1.65), 0.13);
      joint(hands[1], p, tv(0.99, TOP + 0.39, 1.65), 0.13);
    }
    if (config.sceneProp) addSceneProp(config.sceneProp, pos, hands);
    if (config.extraProp) {
      const hand = hands[config.extraSide],
        hp = hand.g.position.clone(),
        p0 = hp.clone().add(tv(0, 0, 0.4)),
        kind = config.extraProp,
        pr = part(
          kind === 'ball' ? 'ボール' : kind === 'weight' ? 'ダンベル' : '工具ケース',
          p0,
          kind === 'ball' ? [0.6, 0.6, 0.6] : kind === 'weight' ? [0.79, 0.35, 0.37] : [0.65, 0.48, 0.46],
          kind === 'ball' ? 1.05 : kind === 'weight' ? 2.1 : 1.5,
          new T.Quaternion(),
          'prop',
        );
      pr.prop = kind;
      joint(hand, pr, hp, 0.13);
    }
    if (!sumo)
      fitAssembly(robot.slice(firstRobot), links.slice(firstJoint), TOP + (platform?.lift || 0), !!platform);
    if (platform) {
      const yaw = new T.Quaternion().setFromAxisAngle(tv(0, 1, 0), deckYaw),
        cq = new C.Quaternion(yaw.x, yaw.y, yaw.z, yaw.w);
      for (const r of robot.slice(firstRobot)) {
        const p = tv(r.b.position.x, r.b.position.y, r.b.position.z).applyQuaternion(yaw);
        r.b.position.set(p.x, p.y, p.z);
        r.b.quaternion.copy(cq.mult(r.b.quaternion));
        r.b.aabbNeedsUpdate = true;
        sync(r.g, r.b);
      }
      world.broadphase.dirty = true;
    }
    baseQ = torso.b.quaternion.clone();
  }
  function makePosts() {
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        const i = r * 8 + c,
          color = (r < 4 ? 0 : 2) + (c < 4 ? 0 : 1),
          num = (r % 4) * 4 + (c % 4) + 1,
          x = (c - 3.5) * PITCH,
          z = (r - 3.5) * PITCH,
          g = new T.Group();
        scene.add(g);
        g.position.set(x, TOP - POST_H / 2, z);
        let b = body(new C.Box(V(0.305, POST_H / 2, 0.305)), g.position, 0, postMaterial);
        posts.push({ i, color, num, g, b, gone: false, x, z });
      }
  }
  if (n >= 8) {
    deckPose = DECK_BASE[stageVariant % 4];
    deckShape = stageVariant % 3;
    DECK_W = [5.15, 3.9, 4.35][deckShape];
    DECK_D = deckShape === 0 ? 2.525 : DECK_W;
    deckYaw = (gcStageRand() < 0.5 ? -1 : 1) * (Math.PI / 4 + (gcStageRand() - 0.5) * 0.12);
  }
  scene = new T.Scene();
  world = new C.World({ gravity: V(0, -9.82, 0) });
  world.broadphase = new C.SAPBroadphase(world);
  world.solver.iterations = n >= 8 ? 55 : 45;
  world.solver.tolerance = 0.001;
  world.allowSleep = false;
  postMaterial = new C.Material('support');
  robotMaterial = new C.Material('robot');
  deckRodMaterial = new C.Material('deck rod rubber');
  world.addContactMaterial(
    new C.ContactMaterial(deckRodMaterial, postMaterial, {
      friction: 4.5,
      restitution: 0,
      contactEquationStiffness: 1e8,
      contactEquationRelaxation: 4,
    }),
  );
  world.addContactMaterial(
    new C.ContactMaterial(deckRodMaterial, robotMaterial, {
      friction: 4.5,
      restitution: 0,
      contactEquationStiffness: 1e8,
      contactEquationRelaxation: 4,
    }),
  );
  world.addContactMaterial(
    new C.ContactMaterial(postMaterial, robotMaterial, {
      friction: 0.6,
      restitution: 0.04,
      contactEquationStiffness: 1e7,
      contactEquationRelaxation: 4,
    }),
  );
  world.addContactMaterial(
    new C.ContactMaterial(robotMaterial, robotMaterial, { friction: 0.4, restitution: 0.13 }),
  );
  body(new C.Box(V(17.5, 0.175, 17.5)), tv(0, -0.36, 0), 0, postMaterial);
  body(new C.Box(V(3.05, 0.07, 3.05)), tv(0, 0.46, 0), 0, postMaterial);
  if (n >= 8)
    for (const b of world.bodies) {
      b.collisionFilterGroup = 16;
      b.collisionFilterMask = -1;
    }
  makePosts();
  buildRobot(n);
  if (n >= 8)
    for (const r of robot) if (r !== deckBoard && r.deckPost === undefined) r.b.collisionFilterMask = 1 | 16 | 4;
  if (n >= 8) for (const p of posts) if (!p.rod) p.b.collisionFilterMask = 0;
  return {
    world,
    scene,
    robot,
    posts,
    torso,
    links,
    baseQ,
    contestTorsos,
    deckRods,
    deckBoard,
    deckPose,
    deckShape,
    deckYaw,
    DECK_W,
    DECK_D,
  };
}
