import { meshTools, disposeModel } from '../asobi-mesh.js?v=20261220';
import { POST_H, PITCH, TOP } from './assembly.js?v=20261220';
import { buildPilot } from './pilot.js?v=20261220';
const tau = 2 * Math.PI;
const sky = 0x0c192f,
  steel = 0x364668,
  shade = 0x142437,
  glow = 0x7cefff,
  gold = 0xffb53c;
export const colors = ['#d63451', '#2479d6', '#dd8915', '#119673'];
function paintCanvas(T, w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'));
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
function arrayOfPosts(T, Batch, root) {
  // The number atlas and the 64 boxes live for the whole session. Only write
  // the height of a moving support, never recreate a texture on a turn.
  const map = paintCanvas(T, 1024, 1024, (c) => {
    for (let i = 0; i < 64; i++) {
      const row = i >> 3,
        col = i % 8,
        color = colors[(row < 4 ? 0 : 2) + (col < 4 ? 0 : 1)];
      c.save();
      c.translate(col * 128, row * 128);
      c.fillStyle = '#0f1e34';
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(4, 4, 120, 120, 14);
      c.fill();
      const g = c.createLinearGradient(0, 5, 0, 122);
      g.addColorStop(0, '#fff4');
      g.addColorStop(0.42, '#fff0');
      g.addColorStop(1, '#0d133b4d');
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = '#ffffff7a';
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = '#fff7';
      c.fillRect(28, 12, 72, 4);
      c.fillStyle = '#11244c72';
      c.fillRect(28, 112, 72, 4);
      c.lineWidth = 6;
      c.font = '900 76px Arial, sans-serif';
      c.fillStyle = 'white';
      c.strokeStyle = '#11244c88';
      c.textAlign = 'center';
      const label = String((row % 4) * 4 + (col % 4) + 1);
      c.strokeText(label, 64, 92, 104);
      c.fillText(label, 64, 92, 104);
      c.restore();
    }
  });
  map.anisotropy = 4;
  const b = new Batch(),
    box = new T.BoxGeometry(0.61, POST_H, 0.61),
    per = box.attributes.position.count;
  for (let i = 0; i < 64; i++) {
    const row = i >> 3,
      col = i % 8;
    b.add(box, 0xffffff, [(col - 3.5) * PITCH, 0, (row - 3.5) * PITCH]);
    for (let j = i * per * 2; j < (i + 1) * per * 2; j += 2) {
      b.uv[j] = (col + 0.014 + b.uv[j] * 0.972) / 8;
      b.uv[j + 1] = (7 - row + 0.014 + b.uv[j + 1] * 0.972) / 8;
    }
  }
  const mesh = b.mesh(
    root,
    new T.MeshStandardMaterial({ map, roughness: 0.52, metalness: 0.055, envMapIntensity: 0.18 }),
  );
  mesh.userData.supports = true;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  const geometry = mesh.geometry,
    attr = geometry.attributes.position,
    ys = new Float32Array(64).fill(-10);
  attr.setUsage(T.DynamicDrawUsage);
  geometry.boundingSphere.radius += 3;
  const line = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry(0.642, POST_H + 0.045, 0.642)),
    new T.LineBasicMaterial({ color: 0xfffbba, depthTest: false, transparent: true, toneMapped: false }),
  );
  line.renderOrder = 30;
  const halo = new T.Mesh(
    new T.PlaneGeometry(0.645, 0.645),
    new T.MeshBasicMaterial({
      color: 0xffea83,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.renderOrder = 29;
  root.add(halo, line);
  return (posts, index, t) => {
    let changed = false;
    for (const p of posts) {
      const y = p.g.visible ? p.g.position.y : -2.4;
      if (Math.abs(ys[p.i] - y) < 1e-6) continue;
      ys[p.i] = y;
      changed = true;
      const k = p.i * per;
      for (let j = k; j < k + per; j++) attr.setY(j, b.xyz[j * 3 + 1] + y);
    }
    if (changed) attr.needsUpdate = true;
    const p = posts[index];
    line.visible = halo.visible = !!p && !p.gone;
    if (p) {
      line.position.copy(p.g.position);
      halo.position.set(p.x, TOP + 0.014, p.z);
      halo.material.opacity = 0.34 + 0.14 * Math.cos(t * 0.009);
    }
  };
}
function fixture(T, Batch, root) {
  const b = new Batch(),
    lights = new Batch(),
    trim = new Batch();
  const xz = [-Math.PI / 2, 0, 0];
  const band = (r, w, color, y = -0.173) => trim.add(new T.RingGeometry(r - w, r, 112), color, [0, y, 0], xz);
  // Circular service floor and recessed lifting platform.
  b.box(0x213451, [0, -0.36, 0], [36, 0.35, 36]);
  b.lathe(
    shade,
    [0, -0.18, 0],
    [
      [4.49, 0],
      [4.45, 0.047],
      [4.36, 0.069],
      [4.24, 0.031],
      [0, 0.031],
    ],
    80,
  );
  band(4.465, 0.034, glow, -0.105);
  for (const [radius, width, c] of [
    [4.89, 0.028, steel],
    [5.12, 0.044, steel],
    [6.66, 0.053, 0x4b668a],
    [8.67, 0.02, glow],
    [8.76, 0.08, steel],
    [12.6, 0.18, steel],
    [13.25, 0.06, 0x4f6688],
    [15.93, 0.03, glow],
  ])
    band(radius, width, c);
  for (let k = 0; k < 120; k++) {
    const a = (k * tau) / 120;
    trim.space([0, 0, 0], [0, a, 0]);
    trim.box(k % 5 ? 0x476786 : glow, [0, -0.169, 4.68], [k % 5 ? 0.04 : 0.087, 0.009, k % 5 ? 0.108 : 0.24]);
    if (k % 5 === 0) trim.box(0x39536d, [0, -0.179, 10.23], [0.024, 0.008, 9.88]);
    if (k % 15 === 0) for (let s = 0; s < 3; s++) trim.box(gold, [0, -0.162, 7.3 + s * 0.31], [0.39, 0.009, 0.11]);
  }
  trim.space();
  const contour = (size, bite) => {
    const r = size / 2;
    return [
      [-r + bite, -r],
      [r - bite, -r],
      [r, -r + bite],
      [r, r - bite],
      [r - bite, r],
      [-r + bite, r],
      [-r, r - bite],
      [-r, -r + bite],
    ];
  };
  b.plate(0x111c33, [0, -0.115, 0], contour(6.32, 0.24), 0.483, 0.027, xz);
  b.plate(steel, [0, 0.411, 0], contour(6.06, 0.226), 0.101, 0.018, xz);
  for (let j = 0; j < 4; j++) {
    const a = (j * tau) / 4;
    b.space([0, 0, 0], [0, a, 0]);
    lights.space([0, 0, 0], [0, a, 0]);
    lights.box(j % 2 ? glow : gold, [0, 0.187, 3.197], [5.668, 0.061, 0.025]);
    b.box(0x637c98, [0, 0.074, 3.19], [5.571, 0.031, 0.02]);
    b.box(shade, [0, 0.533, 2.835], [4.993, 0.014, 0.195]);
    for (let i = -3; i <= 3; i++) {
      const x = i * PITCH;
      b.box(0x8ca3be, [x, 0.538, 2.835], [0.022, 0.014, 0.162]);
      for (let r = 0; r < 4; r++)
        b.box(
          i % 2 ? 0xe29c3b : 0xbb7321,
          [x + (r - 1.5) * 0.139, 0.544, 2.835],
          [0.076, 0.009, 0.128],
          [0, 0.4, 0],
        );
    }
    for (const x of [-2.763, 2.763]) {
      b.box(0x657c9b, [x, 0.24, 3.162], [0.242, 0.235, 0.102]);
      lights.box(glow, [x, 0.241, 3.22], [0.141, 0.055, 0.03]);
    }
  }
  b.space();
  lights.space();
  for (let i = 0; i < 64; i++)
    b.box(0x101c2e, [((i % 8) - 3.5) * PITCH, 0.534, ((i >> 3) - 3.5) * PITCH], [0.608, 0.013, 0.608]);
  // Cut away the service bays behind the orbiting camera. Keep the equipment
  // on all sides in first person, including the rumble strip and railings.
  const wall = new Batch(),
    lamps = new Batch(),
    rail = new Batch();
  const plane = new T.Plane(new T.Vector3(0, 0, -1), 7);
  for (let k = 0; k < 24; k++) {
    const a = (k * tau) / 24;
    for (const m of [wall, lamps, rail]) m.space([0, 0, 0], [0, a, 0]);
    wall.box(sky, [0, 6, -17.15], [4.6, 13, 0.3]);
    wall.box(0x1d2a47, [0, 2.4, -16.895], [4.24, 4.9, 0.326]);
    wall.box(shade, [0, 8.3, -16.94], [4.27, 5.71, 0.22]);
    wall.box(0x344865, [-2.117, 5.21, -16.386], [0.37, 11.3, 0.489]);
    rail.box(0x4b607f, [0, 4.94, -16.299], [4.465, 0.43, 0.682]);
    rail.box(steel, [0, 10.535, -16.288], [4.43, 0.354, 0.473]);
    lamps.box(0x72afcf, [0, 5.01, -15.949], [3.65, 0.046, 0.025]);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.75;
      wall.box(0x223952, [x, 6.76, -16.758], [0.653, 2.296, 0.209]);
      if ((k * 11 + i) % 5 > 1)
        lamps.box([0x345171, 0x426783, 0x547694][(i + k) % 3], [x, 6.79, -16.639], [0.548, 1.912, 0.061]);
    }
    if (k % 3 === 0) {
      wall.box(steel, [0, 5.11, -15.69], [0.858, 10.6, 0.913]);
      rail.box(0x51668c, [0, 2.325, -15.041], [1.205, 4.858, 0.434]);
      lamps.box(k % 2 ? gold : glow, [0, 7.3, -15.191], [0.142, 4.406, 0.078]);
      for (let i = 0; i < 3; i++)
        lamps.box(gold, [0, 2.92 + i * 0.286, -14.792], [0.57, 0.106, 0.08], [0, 0, 0.35]);
      for (const d of [-1, 1]) {
        rail.box(0x4a627e, [d * 1.139, 8.98, -16.258], [1.38, 0.86, 0.86], [-0.286, 0, 0]);
        lamps.box(0xcdeaff, [d * 1.139, 9.1, -15.8], [1.25, 0.41, 0.247], [-0.28, 0, 0]);
      }
    } else {
      for (let i = 0; i < 6; i++) wall.box(0x2d4360, [0, 1 + i * 0.467, -16.654], [3.56, 0.094, 0.103]);
      lamps.box(0x4e98bc, [0, 4.263, -16.571], [2.87, 0.103, 0.065]);
    }
    rail.box(0x2c4462, [0, 0.325, -12.621], [3.38, 0.981, 0.285]);
    rail.box(steel, [0, 1.572, -12.623], [3.38, 0.114, 0.145]);
    for (const x of [-1.657, 0, 1.657]) rail.box(steel, [x, 1.165, -12.613], [0.115, 1, 0.136]);
    lamps.box(k % 3 ? 0x3c8fb1 : gold, [0, 0.674, -12.459], [2.931, 0.045, 0.042]);
  }
  const mark = paintCanvas(T, 512, 128, (c) => {
    c.fillStyle = '#12243a';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#ffc254';
    for (let k = 0; k < 4; k++) c.fillRect(24 + k * 16, 19, 9, 91);
    c.font = '900 63px Arial,sans-serif';
    c.fillStyle = '#c5eeff';
    c.fillText('GRAVITY', 99, 88);
    c.font = '900 81px Arial,sans-serif';
    c.fillStyle = '#ffc960';
    c.fillText('01', 402, 92);
  });
  const signs = new Batch();
  for (let j = 0; j < 4; j++)
    signs
      .space([0, 0, 0], [0, Math.PI / 4 + (j * Math.PI) / 2, 0])
      .add(new T.PlaneGeometry(4.81, 1.2), 0xffffff, [0, 4.333, -14.15]);
  const planes = [plane];
  const basic = (opts) => new T.MeshBasicMaterial({ toneMapped: false, ...opts });
  const surface = new T.MeshStandardMaterial({ roughness: 0.66, metalness: 0.16 });
  const platform = b.mesh(root, surface);
  platform.receiveShadow = true;
  trim.mesh(root, basic({}));
  lights.mesh(root, basic({}));
  const wallFinish = new T.MeshStandardMaterial({ roughness: 0.78, metalness: 0.18, clippingPlanes: planes });
  wall.mesh(root, wallFinish);
  rail.mesh(root, wallFinish);
  lamps.mesh(root, basic({ clippingPlanes: planes }));
  signs.mesh(root, basic({ map: mark, clippingPlanes: planes }));
  return (camera, fp) => {
    const { x, z } = camera.position;
    plane.normal.set(-x, 0, -z).normalize();
    plane.constant = fp ? 40 : 6.85;
  };
}
export function buildVenue(T, renderer, mobile) {
  const Batch = meshTools(T),
    root = new T.Group();
  const cut = fixture(T, Batch, root);
  for (const surface of root.children) surface.userData.stageStatic = true;
  const updatePosts = arrayOfPosts(T, Batch, root);
  const horizon = paintCanvas(T, 256, 128, (c) => {
    c.fillStyle = '#394e77';
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#192944';
    c.fillRect(0, 69, 256, 59);
    c.fillStyle = '#aec4e2';
    c.fillRect(0, 0, 256, 31);
    for (let x = 0; x < 256; x += 64) {
      c.fillStyle = '#ffffff';
      c.fillRect(x, 24, 39, 19);
      c.fillStyle = '#ffe9c0';
      c.fillRect(x + 4, 44, 22, 12);
    }
  });
  horizon.mapping = T.EquirectangularReflectionMapping;
  const sun = new T.DirectionalLight(0xffedd9, 2.47);
  sun.position.set(-5.3, 12.6, 6.83);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(mobile ? 512 : 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 10, bottom: -5, near: 0.5, far: 38 });
  sun.shadow.normalBias = 0.019;
  sun.shadow.bias = -0.00019;
  sun.shadow.camera.updateProjectionMatrix();
  const rim = new T.DirectionalLight(0x82cdff, 2.59);
  rim.position.set(6, 6, -6);
  root.add(sun, rim, new T.HemisphereLight(0xe2eeff, 0x8a9bb8, 1.16));
  let expression;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  return {
    install(stage) {
      const { scene } = stage;
      scene.background = new T.Color(sky);
      scene.fog = new T.FogExp2(sky, 0.019);
      scene.environment = horizon;
      scene.add(root);
      expression = buildPilot(T, Batch, stage, mobile);
      renderer.shadowMap.needsUpdate = true;
    },
    update(camera, fp, posts, index, phase, t, quiet, moving) {
      cut(camera, fp);
      updatePosts(posts, index, quiet ? 0 : t);
      expression?.(phase, t, quiet);
      if (moving) renderer.shadowMap.needsUpdate = true;
    },
    detach() {
      root.removeFromParent();
      expression = null;
    },
    destroy() {
      root.removeFromParent();
      disposeModel(root);
      horizon.dispose();
    },
  };
}
