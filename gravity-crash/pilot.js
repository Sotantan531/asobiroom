// The shell moves with the original lock-constrained body. All dimensions here
// are in its local, pre-fit space. No mesh contributes mass or changes collisions.
const navy = 0x14243f,
  rubber = 0x132038,
  joint = 0x485b76,
  chrome = 0xacc5dd,
  enamel = 0xfff6dd,
  gold = 0xffb125,
  brass = 0xbc5a1e,
  ice = 0x63f6ff,
  blue = 0x168cc6,
  red = 0xe64c4b;
const tau = 2 * Math.PI,
  front = [Math.PI / 2, 0, 0],
  alongX = [0, 0, -Math.PI / 2];
const sides = [-1, 1];
function chamfer(w, h, r) {
  w /= 2;
  h /= 2;
  return [
    [-w + r, -h],
    [w - r, -h],
    [w, -h + r],
    [w, h - r],
    [w - r, h],
    [-w + r, h],
    [-w, h - r],
    [-w, -h + r],
  ];
}
// A stack of rounded rectangular cross-sections. Keep the same vertex
// at the seam so smooth normals match, even in the high-contrast rim light.
function shell(T, rows, n = 20, power = 0.73) {
  const xyz = [],
    indices = [],
    signed = (x) => Math.sign(x) * Math.abs(x) ** power;
  for (const [y, w, d, z = 0] of rows)
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n;
      xyz.push(w * signed(Math.sin(a)), y, z + d * signed(Math.cos(a)));
    }
  const offset = (rows.length - 1) * n;
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    for (let j = 0; j < offset; j += n) {
      const a = j + i,
        b = j + next;
      indices.push(a, b, a + n, b, b + n, a + n);
    }
    if (i > 0 && i < n - 1) indices.push(0, next, i, offset, offset + i, offset + next);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function solid(T, shape) {
  // Contact pads and shaft ends follow the actual Cannon convex hull, including
  // the toe taper, heel cut and horizontal end faces of the oblique rods.
  const vs = [],
    tri = [];
  for (const face of shape.faces) {
    const start = vs.length / 3;
    for (const j of face) vs.push(...shape.vertices[j].toArray());
    for (let j = 1; j < face.length - 1; j++) tri.push(start, start + j, start + j + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vs, 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}
export function buildPilot(T, Batch, stage, mobile) {
  const { robot, deckShape } = stage;
  const paint = new T.MeshStandardMaterial({ metalness: 0.28, roughness: 0.33 });
  const alloy = new T.MeshStandardMaterial({ metalness: 0.55, roughness: 0.32 });
  const glass = new T.MeshBasicMaterial({ toneMapped: false });
  const orb = new T.SphereGeometry(1, mobile ? 12 : 18, mobile ? 8 : 12);
  const ring = new T.CylinderGeometry(1, 1, 1, mobile ? 12 : 18);
  const geometry = shell(
    T,
    [
      [-0.5, 0.36, 0.36],
      [-0.42, 0.44, 0.43],
      [-0.06, 0.49, 0.5],
      [0.31, 0.5, 0.5],
      [0.445, 0.47, 0.47],
      [0.5, 0.38, 0.38],
    ],
    mobile ? 12 : 16,
    0.79,
  );
  const panels = shell(
    T,
    [
      [-0.5, 0.32, 0.31],
      [-0.43, 0.455, 0.44],
      [-0.25, 0.493, 0.497],
      [0.26, 0.5, 0.5],
      [0.43, 0.45, 0.45],
      [0.5, 0.32, 0.32],
    ],
    mobile ? 16 : 24,
    0.66,
  );
  const faces = [];
  for (const r of robot) {
    const b = new Batch(),
      metal = new Batch(),
      emit = new Batch();
    const [w, h, d] = r.original || r.size;
    const paintColor = r.red ? red : blue,
      trim = r.red ? 0xff9477 : 0x50cde4;
    const blob = (batch, c, x, y, z, rx, ry = rx, rz = rx) =>
      batch.add(orb, c, [x, y, z], [0, 0, 0], [rx, ry, rz]);
    const cap = (batch, c, pos, r, h, angle) => batch.add(ring, c, pos, angle, [r, h, r]);
    const face = (batch, c, pos, w, h, d, bevel = 0.018) =>
      batch.plate(c, pos, chamfer(w, h, Math.min(w, h) * 0.16), d, bevel);
    for (const { p, r: rad } of r.joints || []) {
      if (['chest', 'pelvis', 'armor'].includes(r.style)) {
        blob(metal, chrome, ...p, rad * 1.08);
        for (const s of sides) {
          cap(metal, navy, [p[0] + s * rad * 0.79, p[1], p[2]], rad * 0.72, rad * 0.35, alongX);
          cap(metal, gold, [p[0] + s * rad, p[1], p[2]], rad * 0.43, rad * 0.12, alongX);
        }
      } else blob(metal, joint, ...p, rad);
    }
    if (r.deckPost !== undefined) {
      b.add(solid(T, r.b.shapes[0]), chrome);
      const base = r.baseOffset,
        axis = r.axis;
      for (const f of [0.055, 0.16, 0.84, 0.945]) {
        const p = base.vadd(axis.scale(f));
        cap(b, f < 0.1 || f > 0.9 ? rubber : gold, p.toArray(), 0.131, f < 0.1 || f > 0.9 ? 0.14 : 0.055);
      }
    } else if (r.style === 'board') {
      if (deckShape === 2) {
        b.lathe(
          joint,
          [0, 0, 0],
          [
            [0, -0.12],
            [w / 2 - 0.08, -0.12],
            [w / 2, -0.065],
            [w / 2, 0.07],
            [w / 2 - 0.05, 0.12],
            [0, 0.12],
          ],
          40,
        );
        for (const y of [-0.04, 0.04]) b.add(new T.TorusGeometry(w / 2, 0.017, 5, 40), gold, [0, y, 0], front);
        for (let i = 0; i < 16; i++) {
          const a = (tau * i) / 16;
          b.box(
            chrome,
            [Math.sin(a) * (w / 2 - 0.18), 0.122, Math.cos(a) * (w / 2 - 0.18)],
            [0.05, 0.008, 0.18],
            [0, a, 0],
          );
        }
      } else {
        b.plate(joint, [0, 0.083, 0], chamfer(w - 0.07, d - 0.07, 0.15), 0.17, 0.034, front);
        for (const s of sides) {
          b.box(gold, [0, 0, s * (d / 2 + 0.003)], [w - 0.48, 0.066, 0.008]);
          b.box(gold, [s * (w / 2 + 0.003), 0, 0], [0.008, 0.066, d - 0.48]);
        }
      }
    } else if (r.style === 'foot') {
      for (const [i, { shape, offset }] of r.contact.entries())
        b.add(solid(T, shape), i ? rubber : paintColor, offset.toArray());
      b.add(
        shell(
          T,
          [
            [0.04, 0.53, 0.76],
            [0.16, 0.54, 0.745],
            [0.23, 0.475, 0.63, -0.01],
            [0.31, 0.39, 0.45, -0.09],
            [0.39, 0.32, 0.32, -0.12],
          ],
          16,
        ),
        paintColor,
      );
      cap(metal, navy, [0, 0.39, -0.12], 0.31, 0.11);
      cap(metal, chrome, [0, 0.429, -0.12], 0.295, 0.05);
      for (const s of sides) {
        b.box(enamel, [s * 0.225, 0.072, 0.82], [0.35, 0.097, 0.052], [0, s * 0.07, 0]);
        for (let k = 0; k < 3; k++)
          b.box(gold, [s * 0.53, 0.115, -0.2 + 0.108 * k], [0.042, 0.102, 0.053], [0.22, 0, 0]);
        for (const z of [-0.5, 0.48])
          b.box(chrome, [s * (z < 0 ? 0.445 : 0.511), -0.108, z], [0.033, 0.046, 0.36]);
      }
      emit.box(ice, [0, 0.068, 0.852], [0.23, 0.05, 0.018]);
    } else if (r.style === 'hand' || r.style === 'shoe') {
      b.add(solid(T, r.contact[0].shape), rubber);
      b.add(panels, paintColor, [0, 0.093, -0.045], [0, 0, 0], [w * 0.99, h * 0.74, d * 0.87]);
      for (let k = 0; k < 3; k++)
        b.add(geometry, enamel, [(k - 1) * 0.176, -0.025, 0.295], [0.15, 0, 0], [0.157, 0.292, 0.178]);
      for (let k = 0; k < 2; k++) cap(metal, k ? chrome : joint, [0, 0.16 + 0.05 * k, -0.156], 0.212, 0.074);
      blob(b, gold, r.name[0] === '左' ? 0.275 : -0.275, 0.023, 0.173, 0.088, 0.118, 0.13);
    } else if (r.style === 'armor') {
      // Split enamel cowling, elastic gasket and contrast band at each joint.
      b.add(geometry, paintColor, [0, 0, 0], [0, 0, 0], [w, h, d]);
      for (const s of sides) cap(metal, navy, [0, s * h * 0.46, 0], w * 0.38, 0.1);
      if (h > 0.35) {
        b.add(geometry, enamel, [0, -h * 0.28, 0], [0, 0, 0], [w * 0.965, h * 0.15, d * 0.966]);
        face(b, trim, [0, 0.076, d * 0.45], w * 0.4, h * 0.34, 0.032, 0.014);
      }
    } else if (r.style === 'pelvis') {
      b.add(panels, paintColor, [0, 0, 0], [0, 0, 0], [w, h, d]);
      b.add(panels, navy, [0, 0.022, 0], [0, 0, 0], [w * 1.022, h * 0.47, d * 1.04]);
      face(metal, gold, [0, 0.026, 0.405], 0.45, 0.289, 0.072, 0.025);
      face(b, navy, [0, 0.025, 0.481], 0.27, 0.135, 0.025, 0.008);
      emit.box(ice, [0, 0.025, 0.512], [0.16, 0.061, 0.016]);
      if (stage.contestTorsos.length > 1) {
        face(b, r.red ? brass : navy, [0, -0.26, 0.404], 0.47, 0.38, 0.037);
        for (let i = -1; i <= 1; i++)
          b.box(gold, [i * 0.176, -0.49, 0.423], [0.042, 0.213, 0.034], [0, 0, i * 0.23]);
      }
    } else if (r.style === 'chest') {
      b.add(
        shell(
          T,
          [
            [-0.65, 0.39, 0.31],
            [-0.47, 0.54, 0.352],
            [-0.205, 0.675, 0.433],
            [0.18, 0.816, 0.484],
            [0.35, 0.795, 0.475],
            [0.515, 0.685, 0.418],
            [0.6, 0.418, 0.31],
          ],
          mobile ? 16 : 24,
        ),
        paintColor,
      );
      cap(metal, navy, [0, 0.594, 0], 0.34, 0.089);
      cap(metal, chrome, [0, 0.642, 0], 0.304, 0.06);
      for (const s of sides) {
        // Swept shoulder guard and rear service panel.
        blob(b, enamel, s * 0.744, 0.31, -0.036, 0.281, 0.258, 0.323);
        for (let k = 0; k < 3; k++)
          b.box(joint, [s * 0.404, 0.135 - 0.11 * k, -0.431], [0.296, 0.043, 0.087], [0.09, -s * 0.268, 0]);
        b.box(enamel, [s * 0.407, 0.209, 0.404], [0.475, 0.124, 0.093], [-0.06, s * 0.28, s * 0.275]);
      }
      cap(metal, navy, [0, 0.071, 0.466], 0.335, 0.117, front);
      cap(metal, chrome, [0, 0.071, 0.523], 0.278, 0.056, front);
      cap(b, gold, [0, 0.071, 0.562], 0.236, 0.047, front);
      b.plate(
        navy,
        [0, 0.065, 0.588],
        [
          [-0.138, 0.092],
          [0.138, 0.092],
          [0.073, -0.052],
          [0, -0.147],
          [-0.073, -0.052],
        ],
        0.015,
        0.005,
      );
      emit.plate(
        ice,
        [0, 0.082, 0.607],
        [
          [-0.078, 0.049],
          [0.078, 0.049],
          [0, -0.064],
        ],
        0.008,
      );
      face(metal, navy, [0, -0.012, -0.525], 0.466, 0.708, 0.114);
      for (let k = 0; k < 4; k++) emit.box(ice, [0, 0.186 - k * 0.124, -0.547], [0.325, 0.044, 0.02]);
    } else if (r.style === 'head') {
      // Off-centre aerial, recessed ivory visor, ceramic ear covers and cheek lamps.
      b.add(panels, paintColor, [0, 0, -0.014], [0, 0, 0], [1.129, 0.897, 0.916]);
      b.add(panels, navy, [0, -0.028, 0.285], [0, 0, 0], [1.065, 0.738, 0.43]);
      b.add(panels, enamel, [0, -0.027, 0.334], [0, 0, 0], [1.016, 0.693, 0.407]);
      for (const s of sides) {
        cap(metal, navy, [s * 0.548, -0.008, 0.014], 0.215, 0.111, alongX);
        cap(b, trim, [s * 0.604, -0.008, 0.014], 0.177, 0.105, alongX);
        cap(metal, enamel, [s * 0.662, -0.008, 0.014], 0.119, 0.039, alongX);
        cap(emit, ice, [s * 0.685, -0.008, 0.014], 0.068, 0.013, alongX);
        blob(b, r.red ? gold : 0xf2885c, s * 0.316, -0.103, 0.505, 0.065, 0.031, 0.013);
        b.box(enamel, [s * 0.218, 0.028, -0.468], [0.152, 0.128, 0.032]);
      }
      metal.tube(
        chrome,
        [
          [0.21, 0.377, -0.12],
          [0.264, 0.524, -0.137],
          [0.345, 0.686, -0.157],
        ],
        0.036,
        7,
        5,
      );
      cap(metal, navy, [0.219, 0.433, -0.12], 0.096, 0.063);
      blob(b, gold, 0.348, 0.707, -0.154, 0.118);
      blob(emit, 0xffebaf, 0.328, 0.768, -0.087, 0.033);
      const eyes = new Batch(),
        mouth = new Batch();
      for (const s of sides) {
        blob(eyes, 0x101d37, s * 0.179, 0, 0, 0.069, 0.127, 0.03);
        blob(eyes, 0xfcffff, s * 0.179 + 0.012, 0.048, 0.027, 0.02, 0.022, 0.009);
      }
      blob(mouth, navy, 0, 0, 0, 0.073, 0.067, 0.013);
      const blink = eyes.mesh(r.g, glass),
        jaw = mouth.mesh(r.g, glass);
      blink.position.set(0, 0.009, 0.534);
      jaw.position.set(0, -0.158, 0.535);
      faces.push({ blink, jaw });
    } else if (r.style === 'prop') {
      const shape = r.prop;
      switch (shape) {
        case 'orb':
        case 'ball': {
          const rad = shape === 'orb' ? 0.64 : 0.31;
          metal.add(new T.SphereGeometry(rad, 32, 20), gold);
          // Captive gyroscope markings follow the ball's curvature.
          for (const axis of [
            [0.52, 0, 0.72],
            [0.52, 0, 2.29],
          ]) {
            metal.add(new T.TorusGeometry(rad, 0.018, 6, 32), brass, [0, 0, 0], axis);
          }
          const ringRadius = rad * 0.45;
          cap(metal, brass, [0, 0, rad * 0.907], ringRadius, 0.057, front);
          cap(metal, enamel, [0, 0, rad * 0.951], ringRadius * 0.86, 0.046, front);
          cap(b, navy, [0, 0, rad * 0.988], ringRadius * 0.72, 0.044, front);
          emit.add(new T.TorusGeometry(ringRadius * 0.459, 0.028, 7, 22), 0xffcf4b, [0, 0, rad * 1.032]);
          break;
        }
        case 'pillar':
        case 'leanPillar':
        case 'barrel': {
          const rad = w / 2;
          metal.lathe(
            shape === 'barrel' ? brass : chrome,
            [0, 0, 0],
            [
              [0, -h / 2],
              [rad * 0.956, -h / 2],
              [rad, -h * 0.447],
              [rad, h * 0.447],
              [rad * 0.956, h / 2],
              [0, h / 2],
            ],
            24,
          );
          for (let i = 0; i < 12; i++) {
            const a = (i * tau) / 12;
            b.box(
              shape === 'barrel' ? 0x90431b : joint,
              [rad * Math.sin(a), 0, rad * Math.cos(a)],
              [0.04, h * 0.9, 0.028],
              [0, a, 0],
            );
          }
          for (const s of sides)
            for (const k of [0.325, 0.466]) cap(b, k < 0.44 ? navy : gold, [0, h * s * k, 0], rad * 1.025, 0.081);
          break;
        }
        case 'barbell':
        case 'mallet':
        case 'weight': {
          const small = shape === 'weight';
          cap(metal, chrome, [0, 0, 0], small ? 0.095 : 0.14, w, alongX);
          for (const sign of shape === 'mallet' ? [1] : sides) {
            const x = w * 0.4 * sign,
              R = small ? 0.21 : shape === 'barbell' ? 0.49 : 0.58,
              H = small ? 0.2 : shape === 'barbell' ? 0.31 : 0.62;
            b.lathe(
              shape === 'mallet' ? gold : navy,
              [x, 0, 0],
              [
                [0, -H / 2],
                [R * 0.9, -H / 2],
                [R, -H * 0.34],
                [R, H * 0.34],
                [R * 0.91, H / 2],
                [0, H / 2],
              ],
              22,
              alongX,
            );
            for (const i of sides)
              cap(metal, i === sign ? gold : chrome, [x + i * H * 0.519, 0, 0], R * 0.55, 0.04, alongX);
            cap(b, red, [x, 0, 0], R * 1.007, 0.046, alongX);
          }
          break;
        }
        case 'gear': {
          const tooth = chamfer(0.28, 0.3, 0.035);
          const cut = new T.Shape();
          cut.absarc(0, 0, 0.95, 0, tau);
          for (let i = 0; i < 6; i++) {
            const a = (i * tau) / 6,
              bore = new T.Path();
            bore.absarc(Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.175, 0, tau, true);
            cut.holes.push(bore);
          }
          metal.plate(gold, [0, 0, -0.222], cut, 0.444, 0.018);
          for (let i = 0; i < 10; i++) {
            const a = (tau * i) / 10;
            metal.plate(brass, [0.98 * Math.cos(a), 0.98 * Math.sin(a), -0.223], tooth, 0.45, 0.02, [0, 0, a]);
          }
          cap(b, navy, [0, 0, 0], 0.35, 0.51, front);
          cap(metal, chrome, [0, 0, 0], 0.216, 0.54, front);
          break;
        }
        case 'trophy':
          face(b, navy, [0, -0.84, -0.512], 1.032, 0.258, 1.024, 0.034);
          face(metal, gold, [0, -0.84, 0.53], 0.605, 0.184, 0.041);
          metal.lathe(
            gold,
            [0, 0, 0],
            [
              [0, -0.693],
              [0.376, -0.693],
              [0.354, -0.558],
              [0.14, -0.406],
              [0.135, 0.035],
              [0.184, 0.111],
              [0.296, 0.19],
              [0.45, 0.36],
              [0.509, 0.691],
              [0.55, 0.875],
              [0.511, 0.895],
              [0.451, 0.796],
              [0.395, 0.404],
              [0.194, 0.221],
              [0, 0.207],
            ],
            25,
          );
          for (const s of sides)
            metal.tube(
              gold,
              [
                [s * 0.43, 0.754, 0],
                [s * 0.774, 0.719, 0],
                [s * 0.69, 0.306, 0],
                [s * 0.322, 0.208, 0],
              ],
              0.064,
            );
          break;
        case 'hammer':
        case 'umbrella':
        case 'wrench': {
          const y = h * 0.38;
          cap(metal, chrome, [0, 0, 0], w / 2, h);
          for (let k = 0; k < 4; k++) cap(b, k % 2 ? gold : navy, [0, -h * 0.36 + k * 0.108, 0], w * 0.53, 0.109);
          if (shape === 'umbrella') {
            b.lathe(
              blue,
              [0, y, 0],
              [
                [0.943, -0.087],
                [0.946, 0.016],
                [0.815, 0.144],
                [0.524, 0.267],
                [0.137, 0.357],
                [0, 0.357],
              ],
              16,
            );
            b.lathe(
              navy,
              [0, y, 0],
              [
                [0, 0.32],
                [0.137, 0.32],
                [0.5, 0.236],
                [0.792, 0.11],
                [0.908, -0.02],
                [0.943, -0.087],
              ],
              16,
            );
            for (let k = 0; k < 8; k++) {
              const a = (tau * k) / 8;
              b.tube(
                enamel,
                [
                  [0, 0.356],
                  [0.528, 0.267],
                  [0.821, 0.147],
                  [0.95, 0.016],
                ].map(([r, t]) => [r * Math.sin(a), y + t, r * Math.cos(a)]),
                0.013,
                5,
                7,
              );
            }
          } else if (shape === 'hammer') {
            face(b, gold, [0, y, -0.312], 1.056, 0.47, 0.624, 0.041);
            for (const s of sides) b.box(navy, [s * 0.444, y, 0], [0.106, 0.542, 0.722]);
          } else {
            metal.plate(
              chrome,
              [0, y, -0.311],
              [
                [-0.566, -0.071],
                [-0.344, -0.256],
                [0.344, -0.256],
                [0.566, -0.071],
                [0.566, 0.478],
                [0.346, 0.478],
                [0.268, 0.045],
                [-0.268, 0.045],
                [-0.346, 0.478],
                [-0.566, 0.478],
              ],
              0.622,
              0.038,
            );
            cap(b, navy, [0, y - 0.115, 0], 0.08, 0.728, front);
          }
          break;
        }
        case 'staff':
          face(metal, joint, [0, 0, -0.21], 0.428, 2.54, 0.42, 0.026);
          for (const s of sides) cap(b, gold, [0, s * 1.214, 0], 0.338, 0.158);
          cap(emit, ice, [0, 1.369, 0], 0.174, 0.168);
          break;
        case 'shield':
          metal.plate(
            chrome,
            [0, 0, -0.264],
            [
              [-0.548, 1.014],
              [0.548, 1.014],
              [0.548, -0.665],
              [0.233, -1.017],
              [-0.233, -1.017],
              [-0.548, -0.665],
            ],
            0.53,
            0.035,
          );
          face(b, blue, [0, 0.02, 0.302], 0.93, 1.725, 0.052);
          b.box(gold, [0, 0.122, 0.395], [0.202, 1.309, 0.103]);
          b.box(gold, [0, 0.381, 0.394], [0.851, 0.224, 0.097]);
          break;
        case 'beam':
          for (const s of sides) metal.box(gold, [0, s * 0.334, 0], [w, 0.129, d]);
          metal.box(joint, [0, 0, 0], [w, 0.548, 0.198]);
          for (let k = 0; k < 8; k++) metal.box(chrome, [(k - 3.5) * 0.46, 0, 0], [0.052, 0.538, 0.51]);
          break;
        default: {
          const pairs = shape === 'stack' ? 3 : 1,
            dy = h / pairs;
          for (let i = 0; i < pairs; i++) {
            const y = dy * (i + 0.5) - h / 2;
            face(
              b,
              shape === 'chest' ? 0x913925 : i % 2 ? blue : joint,
              [0, y, -d / 2 + 0.04],
              w - 0.077,
              dy - 0.09,
              d - 0.08,
              0.035,
            );
            for (const k of sides) metal.box(gold, [k * w * 0.35, y, 0], [0.112, dy * 0.975, d + 0.02]);
            metal.box(chrome, [0, y + 0.074, d * 0.51], [w - 0.114, 0.07, 0.031]);
            face(metal, gold, [0, y + 0.06, d * 0.527], 0.237, 0.182, 0.065);
            cap(b, navy, [0, y + 0.078, d * 0.527 + 0.068], 0.044, 0.03, front);
          }
        }
      }
    }
    for (const [batch, material] of [
      [b, paint],
      [metal, alloy],
      [emit, glass],
    ])
      if (batch.indices.length) {
        const mesh = batch.mesh(r.g, material);
        mesh.castShadow = batch !== emit;
        mesh.receiveShadow = true;
      }
  }
  return (phase, t, quiet) => {
    const safe = phase === 'safe',
      danger = phase === 'crash';
    const look = quiet ? 0 : Math.sin(t * 0.00164) * 0.018;
    for (const { blink, jaw } of faces) {
      blink.scale.y = safe ? 0.19 : danger ? 1.18 : !quiet && t % 4070 < 120 ? 0.19 : 1;
      blink.position.x = look;
      jaw.scale.y = safe ? 0.32 : danger ? 1.58 : 0.79;
      jaw.scale.x = safe ? 1.43 : 1;
    }
  };
}
