import { visible, opacity } from './layout.js?v=20261220';

function upholstery(T, [w, h, d]) {
  const radius = Math.min(0.063, w * 0.36, h * 0.36, d * 0.36);
  const core = new T.Vector3(w * 0.5 - radius, h * 0.5 - radius, d * 0.5 - radius);
  const g = new T.BoxGeometry(w, h, d, 5, 5, 5),
    { position, normal } = g.attributes;
  const p = new T.Vector3(),
    q = p.clone(),
    min = core.clone().negate();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    // The middle span is flat. Reserve two rings around each edge.
    for (const k of ['x', 'y', 'z']) {
      const extent = core[k] + radius,
        sign = Math.sign(p[k]);
      if (Math.abs(p[k]) < extent * 0.9)
        p[k] = sign * (core[k] + (Math.abs(p[k]) > extent * 0.4 ? radius * 0.37 : 0));
    }
    q.copy(p).clamp(min, core);
    p.sub(q).normalize();
    normal.setXYZ(i, p.x, p.y, p.z);
    q.addScaledVector(p, radius);
    position.setXYZ(i, q.x, q.y, q.z);
  }
  return g;
}
function plant(T, batch, center) {
  const b = batch.space(center);
  b.lathe(
    '#c25c41',
    [0, 0, 0],
    [
      [0, 0],
      [0.14, 0],
      [0.154, 0.023],
      [0.202, 0.28],
      [0.2, 0.304],
      [0.17, 0.307],
      [0.17, 0.277],
      [0, 0.277],
    ],
    20,
  );
  b.lathe(
    '#ffe2a2',
    [0, 0, 0],
    [
      [0.19, 0.221],
      [0.201, 0.246],
      [0.204, 0.262],
      [0.199, 0.269],
    ],
    20,
  );
  b.lathe(
    '#4a3324',
    [0, 0, 0],
    [
      [0.167, 0.279],
      [0, 0.279],
    ],
    18,
  );
  const leaf = new T.SphereGeometry(1, 9, 6),
    p = new T.Vector3();
  // Fold each leaf along its midrib.
  for (let i = 0; i < leaf.attributes.position.count; i++) {
    p.fromBufferAttribute(leaf.attributes.position, i);
    p.z += 1.65 * p.y * p.y + 0.34 * Math.abs(p.x);
    leaf.attributes.position.setXYZ(i, p.x, p.y, p.z);
  }
  leaf.computeVertexNormals();
  const norm = leaf.attributes.normal;
  // A sphere has one unused UV vertex per pole and a split meridian.
  for (let y = 0; y <= 6; y++) {
    const i = y * 10;
    if (y === 0 || y === 6) {
      for (let j = 0; j <= 9; j++) norm.setXYZ(i + j, 0, y ? -1 : 1, 0);
    } else {
      p.fromBufferAttribute(norm, i)
        .add(new T.Vector3().fromBufferAttribute(norm, i + 9))
        .normalize();
      norm.setXYZ(i, p.x, p.y, p.z);
      norm.setXYZ(i + 9, p.x, p.y, p.z);
    }
  }
  for (let j = 0; j < 16; j++) {
    const theta = j * 2.4,
      high = 0.65 + j * 0.043,
      reach = 0.28 - j * 0.011;
    const x = reach * Math.sin(theta),
      z = reach * Math.cos(theta);
    b.tube(
      '#376850',
      [
        [0, 0.264, 0],
        [x * 0.28, high * 0.64, z * 0.28],
        [x, high, z],
      ],
      0.006,
      5,
      4,
    );
    const yTilt = 0.27 + (15 - j) * 0.073;
    b.add(
      leaf,
      ['#297453', '#67a05e', '#377f68', '#81b25a'][j % 4],
      [x, high, z],
      [yTilt, theta, 0, 'YXZ'],
      [0.077 + 0.016 * Math.sin(j * 1.8), 0.18 + j * 0.004, 0.023],
    );
  }
  b.space();
}

export function furnish(T, Batch, root, room, tex, lowPower) {
  const sets = new Map(),
    nodes = [];
  function group(surface, edge, ghost, cast = false) {
    const key = [surface, edge?.side, edge?.limit, ghost, +cast].join('/');
    if (!sets.has(key)) sets.set(key, { surface, edge, ghost, cast, batch: new Batch() });
    return sets.get(key).batch;
  }
  const plane = new T.PlaneGeometry();
  const drop = (x, y, z, w, d) =>
    group('contact').add(plane, 0xffffff, [x, y, z], [-Math.PI * 0.5, 0, 0], [w, d, 1]);
  let art = 0;
  for (const item of room.objects) {
    const { kind, center, size, rotation, edge, ghost, material, cast } = item;
    const [x, y, z] = center;
    switch (kind) {
      case 'plant':
        plant(T, group('paint', null, null, true), center);
        drop(x, y + 0.004, z, 0.81, 0.81);
        break;
      case 'print': {
        const frame = group('wood', edge);
        const face = item.sign > 0 ? -1 : 1;
        const offset = (dx) => [x + dx * face, y, z];
        frame.box('#775237', center, [0.04, 0.767, 0.628]);
        group('paint', edge).box('#fffae9', offset(0.022), [0.014, 0.729, 0.59]);
        group('art' + (art++ % 3), edge).add(
          plane,
          0xffffff,
          offset(0.031),
          [0, (face * Math.PI) / 2, 0],
          [0.51, 0.645, 1],
        );
        break;
      }
      case 'washer': {
        const front = [-Math.PI * 0.5, 0, 0];
        group('steel').lathe(
          '#d6e3e7',
          center,
          [
            [0.19, 0],
            [0.225, 0.01],
            [0.218, 0.034],
            [0.204, 0.043],
            [0.169, 0.043],
            [0.168, 0.011],
          ],
          24,
          front,
        );
        group('paint').lathe(
          '#184856',
          center,
          [
            [0.172, 0.01],
            [0.136, 0.036],
            [0, 0.04],
          ],
          24,
          front,
        );
        group('steel').lathe(
          '#8baca5',
          [x + 0.19, y + 0.314, z],
          [
            [0.043, 0],
            [0.038, 0.028],
            [0, 0.028],
          ],
          14,
          front,
        );
        break;
      }
      case 'shade': {
        const r = item.r;
        group('paint', null, null, true).lathe(
          '#388583',
          center,
          [
            [r * 0.95, -0.11],
            [r, -0.1],
            [r * 0.56, 0.094],
            [r * 0.45, 0.123],
            [0, 0.123],
          ],
          24,
        );
        group('steel').lathe(
          '#e6b375',
          center,
          [
            [r, -0.117],
            [r * 1.01, -0.11],
            [r, -0.092],
          ],
          24,
        );
        group('lamp').lathe(
          0xffffff,
          center,
          [
            [0, -0.13],
            [r * 0.96, -0.111],
          ],
          24,
        );
        break;
      }
      default: {
        const mat = material.surface;
        const b = group(mat, edge, ghost, cast);
        if (mat === 'cloth') b.add(upholstery(T, size), material.color, center, rotation);
        else b.box(mat === 'rug' ? 0xffffff : material.color, center, size, rotation);
        const [w, h, d] = size;
        if (y - h * 0.5 < 0.15 && h > 0.23 && d > 0.32 && w > 0.25) drop(x, 0.018, z, w * 1.52, d * 1.64);
      }
    }
  }
  for (const { batch, edge, ghost, surface, cast } of sets.values()) {
    const map = tex[surface] || null;
    const settings = {
      map,
      roughness: { wood: 0.59, cloth: 0.94, steel: 0.26, rug: 0.98 }[surface] ?? 0.79,
      metalness: surface === 'steel' ? 0.71 : 0,
    };
    const contact = surface === 'contact';
    let material;
    if (contact || surface === 'window' || surface === 'lamp')
      material = new T.MeshBasicMaterial({
        map,
        transparent: contact,
        opacity: contact ? 0.65 : 1,
        depthWrite: !contact,
        toneMapped: false,
      });
    else material = new T.MeshStandardMaterial(settings);
    const mesh = batch.mesh(root, material);
    mesh.receiveShadow = !material.isMeshBasicMaterial;
    // Fine wall mouldings don't need their own shadow draw on phones.
    mesh.castShadow = cast && !(lowPower && edge);
    nodes.push({ mesh, edge, ghost, shaded: mesh.castShadow });
  }
  return (eye, firstPerson) => {
    for (const { mesh, edge, ghost, shaded } of nodes) {
      mesh.visible = visible(edge, eye);
      if (!ghost) continue;
      const alpha = opacity(ghost, eye, firstPerson);
      const m = mesh.material;
      if (m.opacity !== alpha) {
        m.opacity = alpha;
        m.transparent = alpha < 1;
        m.depthWrite = alpha === 1;
        m.needsUpdate = true;
        mesh.castShadow = shaded && alpha === 1;
      }
    }
  };
}
