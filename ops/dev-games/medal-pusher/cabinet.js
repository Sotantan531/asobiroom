import {
  panels,
  checkerCenters,
  checkerZ,
  rampAngle,
  surface,
  rampEnd,
  checkerHalfX,
  checkerHalfZ,
  rails,
  fences,
} from './layout.js';
import { surface as art, brushed, gradient, stroke, glow, disk } from './art.js';

// Combine fixed pieces with the same finish. Keep the moving platform, the two
// swivels, LEDs and LCD in separate local spaces. No engine extension is needed.
function batch(T, group) {
  const by = new Map(),
    matrix = new T.Matrix3(),
    v = new T.Vector3();
  for (const obj of group.children) {
    if (!obj.isMesh || obj.userData.moving) continue;
    if (!by.has(obj.material)) by.set(obj.material, []);
    by.get(obj.material).push(obj);
  }
  for (const [surface, objects] of by) {
    if (objects.length < 2) continue;
    const points = [],
      uvs = [],
      normals = [],
      faces = [];
    for (const obj of objects) {
      obj.updateMatrix();
      matrix.getNormalMatrix(obj.matrix);
      const { attributes, index } = obj.geometry;
      const offset = points.length / 3;
      for (let i = 0; i < attributes.position.count; i++) {
        v.fromBufferAttribute(attributes.position, i).applyMatrix4(obj.matrix);
        points.push(v.x, v.y, v.z);
        v.fromBufferAttribute(attributes.normal, i).applyNormalMatrix(matrix);
        normals.push(v.x, v.y, v.z);
        uvs.push(attributes.uv.getX(i), attributes.uv.getY(i));
      }
      if (index) {
        for (let i = 0; i < index.count; i++) faces.push(offset + index.getX(i));
      } else for (let i = 0; i < attributes.position.count; i++) faces.push(offset + i);
      obj.removeFromParent();
      obj.geometry.dispose();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    g.setIndex(faces);
    g.computeBoundingSphere();
    group.add(new T.Mesh(g, surface));
  }
}
function faceTexture() {
  const c = art(1024, 128);
  c.fillStyle = gradient(c, 0, 128, '#760c34', '#c92041', '#68112c');
  c.fillRect(0, 0, 1024, 128);
  for (const y of [8, 120]) {
    c.fillStyle = '#ffbc55';
    c.fillRect(0, y, 1024, 4);
  }
  c.font = '900 italic 64px sans-serif';
  c.textAlign = 'center';
  c.fillStyle = '#ffd27b';
  c.fillText('M E D A L   P U S H E R', 512, 86, 689);
  for (const x of [96, 928]) {
    glow(c, x, 64, 76, '#ffae36');
    c.save();
    c.translate(x, 64);
    stroke(c, 'M-53 -22L0 6L53 -22M-53 4L0 32L53 4', null, '#fff0a5', 13);
    c.restore();
  }
  return c.canvas;
}
function accentTexture() {
  const c = art(256);
  disk(c, 128, 128, 124, '#361547', '#ffcc5b', 8);
  disk(c, 128, 128, 109, '#ad0f38', '#ffd676', 5);
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * 0.2 * i,
      r = i % 2 ? 45 : 93;
    p.lineTo(128 + Math.sin(a) * r, 128 - Math.cos(a) * r);
  }
  p.closePath();
  c.fillStyle = gradient(c, 42, 173, '#ffffb6', '#f09421', '#fff9a7');
  c.fill(p);
  c.strokeStyle = '#ffdb69';
  c.lineWidth = 7;
  c.stroke(p);
  return c.canvas;
}
export function cabinet(T, scene, texture, lcdCanvas) {
  const frame = new T.Group(),
    move = new T.Group(),
    display = new T.Group();
  scene.add(frame, move, display);
  const steel = (color, metalness, roughness, opt = {}) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, ...opt });
  const fixed = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
  const brass = steel(0xffba5b, 0.74, 0.24),
    chrome = steel(0xb0d9ff, 0.78, 0.22),
    black = steel(0x100f25, 0.27, 0.38),
    navy = steel(0x2d2955, 0.56, 0.31),
    wine = steel(0xa91238, 0.42, 0.24),
    teal = fixed(0x6ffafb),
    amber = fixed(0xffcd6d),
    ivory = fixed(0xfff8c8),
    felt = steel(0x321221, 0.02, 0.85);
  const seeThrough = new T.MeshStandardMaterial({
    color: 0x9de7f9,
    metalness: 0.24,
    roughness: 0.18,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
  });
  const grain = texture(brushed());
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(2, 2);
  const mat = {
    deck: steel(0x7188aa, 0.68, 0.38, { map: grain }),
    slope: steel(0x6f748c, 0.7, 0.3, { map: grain }),
    nose: chrome,
    glass: seeThrough,
    wall: navy,
  };
  const mesh = (group, shape, material, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(shape, material);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  function box(g, m, x, y, z, w, h, d) {
    return mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z);
  }
  function badge(g, m, x, y, z, w, h, depth, r = 0.05) {
    const corner = Math.min(r, h * 0.46, w * 0.46);
    const r2 = Math.min(corner * 0.35, depth * 0.27);
    const a = w * 0.5 - r2,
      b = h * 0.5 - r2,
      d = depth - 2 * r2,
      k = corner - r2;
    const s = new T.Shape();
    s.moveTo(a - k, b);
    s.lineTo(-a + k, b);
    s.quadraticCurveTo(-a, b, -a, b - k);
    s.lineTo(-a, -b + k);
    s.quadraticCurveTo(-a, -b, -a + k, -b);
    s.lineTo(a - k, -b);
    s.quadraticCurveTo(a, -b, a, -b + k);
    s.lineTo(a, b - k);
    s.quadraticCurveTo(a, b, a - k, b);
    s.closePath();
    const geo = new T.ExtrudeGeometry(s, {
      depth: d,
      bevelSize: r2,
      bevelThickness: r2,
      bevelSegments: 2,
      curveSegments: 4,
    });
    geo.translate(0, 0, -d * 0.5);
    return mesh(g, geo, m, x, y, z);
  }
  function rod(g, m, a, b, r) {
    const v = new T.Vector3().subVectors(b, a);
    const o = mesh(g, new T.CylinderGeometry(r, r, v.length(), 10), m);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
    return o;
  }
  function ring(group, m, x, y, z, r, w, tilt = 0) {
    const o = mesh(group, new T.TorusGeometry(r, w, 8, 48), m, x, y, z);
    o.rotation.x = tilt;
    return o;
  }
  for (const [pieces, group] of [
    [panels.fixed, frame],
    [panels.sliding, move],
  ])
    for (const { x, y, z, w, h, d, finish, yaw = 0, tilt = 0 } of pieces)
      box(group, mat[finish], x, y, z, w, h, d).rotation.set(tilt, yaw, 0);
  const sides = [-1, 1],
    toVec = (a) => new T.Vector3(...a);
  for (const [a, b] of fences) {
    for (const y of [0.29, 0.46]) rod(frame, brass, toVec(a).setY(y), toVec(b).setY(y), 0.023);
    for (const [x, , z] of [a, b]) {
      mesh(frame, new T.CylinderGeometry(0.037, 0.052, 0.39, 10), brass, x, 0.195, z);
      mesh(frame, new T.SphereGeometry(0.052, 10, 7), brass, x, 0.456, z);
    }
  }
  // Drop tray, metal threshold and two open side gutters.
  badge(frame, navy, 0, -1, -0.42, 6.76, 0.57, 8.06, 0.2);
  box(frame, black, 0, -0.78, -0.45, 6.55, 0.12, 7.8);
  box(frame, felt, 0, -0.5, 3.14, 5.05, 0.14, 0.92);
  badge(frame, brass, 0, -0.515, 3.6, 5.65, 0.45, 0.2, 0.14);
  badge(frame, wine, 0, -0.52, 3.68, 5.39, 0.33, 0.068, 0.095);
  box(frame, teal, 0, -0.75, 3.68, 5.77, 0.037, 0.05);
  box(frame, amber, 0, -0.08, 2.682, 4.88, 0.06, 0.012);
  for (let i = 0; i < 5; i++) {
    for (const side of sides)
      box(frame, amber, 0.94 * (i - 2) + side * 0.076, -0.422, 3.13, 0.19, 0.012, 0.049).rotation.y = 0.51 * side;
  }
  const label = new T.MeshBasicMaterial({ map: texture(faceTexture()), toneMapped: false });
  mesh(frame, new T.PlaneGeometry(4.98, 0.508), label, 0, -1.033, 3.62);
  const lid = texture(accentTexture());
  const plaque = new T.MeshBasicMaterial({ map: lid, toneMapped: false });
  for (const s of sides) {
    box(frame, black, s * 2.7, -0.38, 1.02, 0.61, 0.12, 3.63);
    badge(frame, navy, s * 3.14, -0.037, -0.48, 0.45, 1.32, 7.86, 0.185);
    badge(frame, brass, s * 3.146, -0.205, -0.44, 0.45, 0.175, 7.93, 0.07);
    badge(frame, wine, s * 3.155, 0.31, -0.46, 0.46, 0.65, 7.88, 0.115);
    box(frame, brass, s * 3.13, 0.625, -0.47, 0.51, 0.078, 7.86);
    box(frame, s < 0 ? amber : teal, s * 3.14, 0.675, -0.46, 0.27, 0.025, 7.68);
    box(frame, seeThrough, s * 3.275, 1.03, -0.52, 0.047, 0.7, 7.85);
    box(frame, chrome, s * 3.275, 1.379, -0.52, 0.065, 0.065, 7.85);
    for (const z of [-3.83, 0.02, 3.34]) {
      box(frame, brass, s * 3.275, 1.03, z, 0.095, 0.706, 0.066);
      mesh(frame, new T.SphereGeometry(0.066, 10, 8), chrome, s * 3.275, 1.368, z);
    }
    box(frame, brass, s * 2.755, 1.244, -2.17, 0.2, 0.047, 3.8);
    box(frame, brass, s * 2.85, 0.634, 0.83, 0.165, 0.054, 3.9);
    badge(frame, navy, s * 3.082, -0.19, 3.5, 0.71, 1.64, 0.24, 0.2);
    badge(frame, brass, s * 3.085, -0.19, 3.64, 0.556, 1.49, 0.098, 0.19);
    badge(frame, wine, s * 3.085, -0.19, 3.7, 0.444, 1.38, 0.052, 0.17);
    mesh(frame, new T.CircleGeometry(0.208, 28), plaque, s * 3.085, 0.225, 3.736);
    for (let j = 0; j < 6; j++) box(frame, black, s * 3.085, -0.14 - j * 0.109, 3.731, 0.34, 0.04, 0.012);
    box(frame, navy, s * 2.985, -0.88, 3.664, 0.76, 0.31, 0.067);
    box(frame, brass, s * 2.985, -0.86, 3.705, 0.62, 0.042, 0.026);
    for (const z of [-0.12, 1.28, 2.4]) {
      const top = z >= 0.2 ? 1.72 + (0.26 * (z - 0.2)) / 2.25 : 1.49 + (0.23 * (z + 1.48)) / 1.68;
      const peak = top - 0.031;
      mesh(frame, new T.CylinderGeometry(0.102, 0.121, peak - 0.65, 16), chrome, s * 3.05, (peak + 0.65) / 2, z);
      mesh(frame, new T.CylinderGeometry(0.17, 0.138, 0.097, 16), brass, s * 3.05, peak - 0.05, z);
      mesh(frame, new T.CylinderGeometry(0.156, 0.16, 0.19, 16), brass, s * 3.05, 0.76, z);
    }
    box(move, brass, s * 2.54, 0.7, -2.13, 0.07, 0.1, 3.44);
    box(move, brass, s * 2.54, 0.438, 0.15, 0.07, 0.07, 1.24).rotation.x = rampAngle;
  }
  box(move, brass, 0, 0.2, rampEnd + 0.031, 4.87, 0.035, 0.014);
  box(move, teal, 0, 0.09, rampEnd + 0.031, 4.8, 0.025, 0.014);
  const pockets = checkerCenters.map((x) => {
    const y = surface(checkerZ),
      turn = -Math.PI / 2 + rampAngle;
    const light = fixed(0xff345d);
    const w = checkerHalfX,
      h = checkerHalfZ / Math.cos(rampAngle);
    function aperture(path, a, b, r) {
      path.moveTo(-a + r, b);
      path.lineTo(a - r, b);
      path.quadraticCurveTo(a, b, a, b - r);
      path.lineTo(a, -b + r);
      path.quadraticCurveTo(a, -b, a - r, -b);
      path.lineTo(-a + r, -b);
      path.quadraticCurveTo(-a, -b, -a, -b + r);
      path.lineTo(-a, b - r);
      path.quadraticCurveTo(-a, b, -a + r, b);
      path.closePath();
      return path;
    }
    function recess(m, gap, band, depth, height, r) {
      const a = w - gap,
        b = h - gap;
      const outer = aperture(new T.Shape(), a + band, b + band, r + band);
      outer.holes.push(aperture(new T.Path(), a, b, r));
      const geo = new T.ExtrudeGeometry(outer, { depth: height, bevelEnabled: false, curveSegments: 5 });
      const o = mesh(move, geo, m, x, y + Math.cos(rampAngle) * depth, checkerZ + Math.sin(rampAngle) * depth);
      o.rotation.x = turn;
    }
    // Pixel highlights live just outside each physical cutout. The dark
    // liner extends below the opening, not across the rolling surface.
    recess(brass, -0.046, 0.027, 0.007, 0.021, 0.137);
    recess(light, 0.004, 0.05, 0.009, 0.028, 0.087);
    recess(black, 0.019, 0.022, -0.164, 0.177, 0.078);
    recess(light, 0.028, 0.009, -0.133, 0.014, 0.071);
    mesh(move, new T.PlaneGeometry(w * 2, h * 2), black, x, y - 0.153, checkerZ - 0.058).rotation.x = turn;
    for (const s of [-1, 1])
      for (const dz of [-0.446, 0.446]) {
        const at = checkerZ + dz;
        mesh(
          move,
          new T.CylinderGeometry(0.036, 0.038, 0.014, 12),
          chrome,
          x + s * 0.494,
          surface(at) + 0.012,
          at,
        ).rotation.x = rampAngle;
      }
    return light;
  });

  // Deep red cabinet, satin brass linework, chasing lamps and recessed LCD.
  display.position.set(0, 2.2, -3.86);
  display.rotation.x = -0.4;
  const matte = new T.MeshBasicMaterial({ map: texture(lcdCanvas), toneMapped: false });
  matte.map.generateMipmaps = false;
  matte.map.minFilter = T.LinearFilter;
  const bulbA = fixed(0xffeb99),
    bulbB = fixed(0xff7559),
    bulbC = fixed(0xa5fdff),
    lamps = [bulbA, bulbB, bulbC];
  badge(display, navy, 0, 0.02, -0.12, 6.16, 2.68, 0.48, 0.35);
  badge(display, brass, 0, 0.04, 0.102, 6.02, 2.56, 0.17, 0.34);
  badge(display, wine, 0, 0.031, 0.2, 5.84, 2.394, 0.13, 0.296);
  badge(display, brass, 0, 0.026, 0.27, 5.028, 2.088, 0.14, 0.182);
  badge(display, black, 0, 0.025, 0.348, 4.86, 1.941, 0.098, 0.097);
  mesh(display, new T.PlaneGeometry(4.736, 1.85), matte, 0, 0.025, 0.403);
  for (const s of sides) {
    badge(display, navy, s * 2.698, 0.056, 0.28, 0.316, 2.017, 0.074, 0.158);
    for (let i = 0; i < 6; i++) {
      mesh(
        display,
        new T.CylinderGeometry(0.13, 0.15, 0.067, 14),
        brass,
        s * 2.698,
        -0.74 + i * 0.319,
        0.327,
      ).rotation.x = Math.PI / 2;
      mesh(display, new T.SphereGeometry(0.105, 12, 8), lamps[i % 3], s * 2.698, -0.74 + i * 0.319, 0.368);
    }
    badge(display, navy, s * 2.705, 1.12, -0.03, 0.588, 0.815, 0.188, 0.25);
    badge(display, brass, s * 2.705, 1.213, 0.047, 0.438, 0.752, 0.139, 0.218);
    badge(display, wine, s * 2.705, 1.22, 0.12, 0.325, 0.67, 0.086, 0.16);
    mesh(display, new T.SphereGeometry(0.169, 14, 10), lamps[0], s * 2.705, 1.45, 0.214);
  }
  for (let i = 0; i < 3; i++)
    badge(display, brass, 0, 1.28 + i * 0.143, 0.056, 4.84 - i * 1.1, 0.136, 0.117, 0.066);
  ring(display, brass, 0, 1.536, 0.145, 0.504, 0.049);
  mesh(display, new T.CircleGeometry(0.5, 48), plaque, 0, 1.537, 0.152);
  for (let j = 0; j < 27; j++)
    mesh(display, new T.SphereGeometry(0.037, 7, 6), ivory, (j - 13) * 0.18, -1.07, 0.294);
  // Track direction and the token's visual curve are derived from the same
  // endpoints the simulation uses for the transition from rail to free flight.
  function track(g, a, b, color) {
    const q = b.clone().sub(a);
    const slab = box(g, navy, 0, 0, 0, 0.49, 0.045, q.length());
    slab.position.copy(a).add(b).multiplyScalar(0.5);
    slab.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), q.clone().normalize());
    const v = new T.Vector3(q.z, 0, -q.x).normalize();
    for (const s of sides) {
      const led = v.clone().multiplyScalar(0.244 * s);
      led.y += 0.07;
      rod(g, brass, a.clone().add(led), b.clone().add(led), 0.035);
      led.y += 0.027;
      rod(g, color, a.clone().add(led), b.clone().add(led), 0.012);
    }
  }
  const launchers = rails.map((rail, i) => {
    const path = rail.map(toVec),
      color = i ? teal : amber;
    for (let j = 1; j < 4; j++) track(frame, path[j - 1], path[j], color);
    for (let j = 0; j < 7; j++) {
      const u = j / 7 + 1 / 14;
      const sample = path[0].clone().lerp(path[1], u);
      for (const s of [-1, 1]) {
        const start = sample.clone().add(new T.Vector3(s * 0.106, 0.031, 0.062)),
          end = sample.clone().add(new T.Vector3(0, 0.027, -0.048));
        rod(frame, j < 3 ? color : chrome, start, end, 0.014);
      }
    }
    const inlet = path[0],
      rim = frame;
    badge(rim, brass, inlet.x, 1.993, 2.485, 0.619, 0.198, 0.121, 0.079);
    badge(rim, navy, inlet.x, 1.992, 2.545, 0.533, 0.132, 0.046, 0.04);
    box(rim, color, inlet.x, 2.002, 2.572, 0.421, 0.045, 0.016);
    const pivot = new T.Group();
    scene.add(pivot);
    pivot.position.copy(path[3]);
    track(pivot, new T.Vector3(), new T.Vector3(0, -0.04, 0.43), color);
    mesh(pivot, new T.CylinderGeometry(0.312, 0.33, 0.1, 24), navy, 0, -0.064, 0);
    ring(pivot, brass, 0, -0.027, 0, 0.321, 0.031, Math.PI / 2);
    const grip = badge(pivot, i ? navy : wine, 0, 0.117, 0.367, 0.64, 0.15, 0.228, 0.065);
    grip.userData.moving = true;
    for (let side of sides) {
      box(pivot, color, side * 0.095, 0.2, 0.362, 0.201, 0.018, 0.049).rotation.y = side * 0.45;
      box(pivot, color, side * 0.292, 0.069, 0.363, 0.043, 0.203, 0.219);
    }
    const lengths = path.slice(1).map((p, j) => p.distanceTo(path[j]));
    lengths.push(Math.hypot(0.43, 0.04));
    const total = lengths.reduce((a, b) => a + b, 0);
    path.push(new T.Vector3());
    batch(T, pivot);
    return { path, lengths, total, grip, pivot };
  });
  for (const group of [frame, move, display]) batch(T, group);
  return { move, display, launchers, screen: matte.map, pockets, lamps };
}
