import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import { row, radius, outline, thickness, taper, uvIndex, front, surface, half } from './craft.js?v=20261220';
import { pieceAt } from './movement.js?v=20261220';
import { types } from './rules.js?v=20261220';

// Each piece is a tapered pentagonal wedge with matching polished faces.
// Mirroring the underside UV along X keeps the engraving upright after
// a physical half turn around the spine. The thin rings model the bevel.
function piece(code) {
  const top = uvIndex(code),
    back = uvIndex('+' + code);
  const pos = [],
    tex = [],
    shade = [],
    ix = [];
  for (const [k, sign, inset, tile, tint] of [
    [0.938, 1, 0, top, 0xffffff],
    [0.978, 1, 0.008, top, 0xffedc0],
    [1, 1, 0.025, top, 0xdcae78],
    [1, -1, 0.025, back, 0xdcae78],
    [0.978, -1, 0.008, back, 0xffedc0],
    [0.938, -1, 0, back, 0xffffff],
  ]) {
    for (const [u, v] of outline) {
      const x = u * k,
        z = v * k;
      pos.push(x, (thickness + taper * z - inset) * sign, z);
      tex.push(((tile % 4) + 0.5 + x * sign) / 4, 1 - (Math.floor(tile / 4) + 0.5 + 0.93 * z) / 4);
      const c = new T.Color(tint);
      shade.push(c.r, c.g, c.b);
    }
  }
  for (let i = 1; i <= 3; i++) {
    ix.push(0, i + 1, i);
    ix.push(25, 25 + i, 25 + i + 1);
  }
  for (let i = 0; i < 25; i++) {
    const j = i % 5 === 4 ? i - 4 : i + 1;
    ix.push(i, j, i + 5, i + 5, j, j + 5);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(shade, 3));
  g.setIndex(ix);
  const g2 = g.toNonIndexed();
  g2.computeVertexNormals();
  // The end grain samples a clean strip of maple, never a row of text
  // between two glyphs in the atlas.
  for (let p = 18 + 10 * 6; p < 18 + 15 * 6; p++) {
    const { position, uv } = g2.attributes;
    uv.setXY(p, (position.getX(p) + 0.5) / 4, 1 - (position.getZ(p) + 0.5) / 4);
  }
  return g2;
}
function tableShape() {
  const v = [],
    uv = [],
    ix = [],
    shade = [];
  const tiers = [
    [0, 0, 0xffffff],
    [0.023, -0.013, 0xfff4cd],
    [0.045, -0.041, 0xf2c898],
    [0.045, -0.416, 0xe9b275],
    [0.034, -0.438, 0xd4a06d],
    [0.015, -0.453, 0xc8a670],
    [-0.074, -0.455, 0x89633c],
    [-0.09, -0.493, 0x926540],
    [-0.115, -0.51, 0x68452b],
  ];
  for (const [offset, y, tint] of tiers) {
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      v.push((radius + offset) * a, y, (radius * row + offset) * b);
      uv.push(0.5 + a * 0.5, 0.5 - b * 0.5);
      const color = new T.Color(tint);
      shade.push(color.r, color.g, color.b);
    }
  }
  ix.push(0, 2, 1, 0, 3, 2);
  for (let i = 0; i < 4 * (tiers.length - 1); i++) {
    const j = i % 4 === 3 ? i - 3 : i + 1;
    ix.push(i, j, i + 4, i + 4, j, j + 4);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(shade, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
function shadow(a, w, h) {
  a.translate(w / 2, h / 2);
  a.scale(w * 0.68, h * 0.68);
  for (let i = 11; i >= 0; i--) {
    const ratio = 1 + i * 0.033;
    a.beginPath();
    for (const [x, z] of outline) a.lineTo(x * ratio, z * ratio);
    a.closePath();
    a.fillStyle = i < 3 ? '#31180643' : '#48210610';
    a.fill();
  }
}
export function createBoard(canvas, art, fallback) {
  const gl =
    canvas.getContext('webgl2', { antialias: true, alpha: true }) ||
    canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) throw Error('WebGL unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const camera = new T.PerspectiveCamera(24, 1, 0.1, 76),
    scene = new T.Scene(),
    table = new T.Group();
  scene.add(table, new T.HemisphereLight(0xfffaf0, 0xcfac89, 2.08));
  const key = new T.DirectionalLight(0xfff9f3, 1.48);
  key.position.set(-6, 12, -4);
  scene.add(key);
  const rim = new T.DirectionalLight(0xc9e6ff, 0.54);
  rim.position.set(4, 2, 4);
  scene.add(rim);
  const textures = [];
  function texture(image) {
    const t = new T.CanvasTexture(image);
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    t.colorSpace = T.SRGBColorSpace;
    textures.push(t);
    return t;
  }
  const tray = new T.Mesh(
    tableShape(),
    new T.MeshStandardMaterial({ map: texture(art.board), vertexColors: true, roughness: 0.65 }),
  );
  table.add(tray);
  const tiles = new Map();
  const material = new T.MeshStandardMaterial({ map: texture(art.chips), vertexColors: true, roughness: 0.41 });
  const penumbra = new T.MeshBasicMaterial({
    map: texture(surface(128, 140, shadow)),
    transparent: true,
    depthWrite: false,
  });
  const contact = new T.InstancedMesh(new T.PlaneGeometry(1.47, 1.47), penumbra, 40);
  contact.frustumCulled = false;
  table.add(contact);
  for (const code of ['O', 'K', ...types]) {
    const group = new T.InstancedMesh(piece(code), material, 40);
    group.frustumCulled = false;
    group.instanceMatrix.setUsage(T.DynamicDrawUsage);
    tiles.set(code, group);
    table.add(group);
  }
  let width,
    height,
    disposed = false;
  const transform = new T.Object3D();
  function draw(view, b, anim, t, selected, lift) {
    if (disposed) return;
    const { w, h, distance: d, s, c, cx, cy, scale, yaw } = view;
    if (w !== width || height !== h) {
      width = w;
      height = h;
      renderer.setSize(w, h, false);
    }
    if (material.map.image !== art.chips) {
      material.map.image = art.chips;
      material.map.needsUpdate = true;
    }
    camera.position.set(0, s * d, c * d);
    camera.up.set(0, c, -s);
    camera.lookAt(0, 0, 0);
    camera.fov = (2 * Math.atan((h * 0.5) / (d * scale)) * 180) / Math.PI;
    camera.setViewOffset(w, h, w * 0.5 - cx, h * 0.5 - cy, w, h);
    table.rotation.y = yaw;
    contact.count = 0;
    for (const unit of tiles.values()) unit.count = 0;
    for (let i = 0; i < 81; i++) {
      const item = b[i];
      if (!item) continue;
      const unit = tiles.get(front(item));
      const p = pieceAt(item, i, anim, t, i === selected ? lift : 0);
      const angle = p.side === 1 ? 0 : Math.PI;
      transform.position.set(p.x, p.y, p.z);
      transform.scale.setScalar(p.size);
      transform.rotation.set(p.tilt, angle, p.roll, 'YXZ');
      transform.updateMatrix();
      unit.setMatrixAt(unit.count++, transform.matrix);
      const height = p.y - half * p.size;
      transform.position.set(p.x + 0.04 + height * 0.13, 0.003, p.z + 0.05 + height * 0.18);
      transform.rotation.set(-Math.PI / 2, angle, 0, 'YXZ');
      transform.scale.setScalar(p.size * (1 - height * 0.29));
      transform.updateMatrix();
      contact.setMatrixAt(contact.count++, transform.matrix);
    }
    contact.instanceMatrix.needsUpdate = true;
    for (const unit of tiles.values()) {
      unit.visible = unit.count > 0;
      if (unit.visible) unit.instanceMatrix.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }
  canvas.addEventListener('webglcontextlost', fallback);
  function dispose() {
    disposed = true;
    canvas.removeEventListener('webglcontextlost', fallback);
    for (const t of textures) t.dispose();
    for (const o of table.children) {
      o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
    }
    material.dispose();
    penumbra.dispose();
    tray.material.dispose();
    renderer.dispose();
  }
  return { draw, dispose };
}
