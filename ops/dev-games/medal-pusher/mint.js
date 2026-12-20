import { R, T, MAX, BALL, rampStart, rampEnd, rampAngle, surface, checkerZ, checkerCenters } from './layout.js';
import { stride } from './engine.js';
import { coinArt, ballArt, contactArt } from './art.js';

// Indexed revolution. Separate the UV seam and the two faces from the reeded
// edge, and round the two raised lips without changing the collision envelope.
export function mint(THREE) {
  const xyz = [],
    normals = [],
    uv = [],
    faces = [],
    n = 32;
  const profile = [
    [0.0, 0.43, 0, 1],
    [0.78, 0.43, 0, 1],
    [0.83, 0.45, -0.13, 0.99],
    [0.86, 0.5, -0.1, 1],
    [0.935, 0.5, 0.15, 1],
    [0.982, 0.434, 0.53, 0.84],
    [1, 0.33, 1, 0.1],
  ];
  for (const side of [1, -1]) {
    const center = xyz.length / 3;
    xyz.push(0, side * 0.43 * T, 0);
    normals.push(0, side, 0);
    uv.push(0.5, 0.5625);
    for (let j = 1; j < profile.length; j++) {
      const [r, h, nr, ny] = profile[j],
        k = 1 / Math.hypot(nr, ny);
      for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n,
          x = Math.cos(a),
          z = -Math.sin(a) * side;
        const index = xyz.length / 3,
          next = i < n - 1 ? index + 1 : index - n + 1;
        xyz.push(R * r * x, h * side * T, R * r * z);
        normals.push(nr * k * x, ny * k * side, nr * k * z);
        uv.push(0.5 + x * r * 0.48, 0.5625 - z * r * 0.418 * side);
        if (j === 1) faces.push(center, index, next);
        else faces.push(index - n, index, next, index - n, next, next - n);
      }
    }
  }
  const offset = xyz.length / 3;
  for (let j = 0; j <= n; j++) {
    const a = (2 * Math.PI * j) / n,
      x = Math.cos(a),
      z = Math.sin(a);
    for (const side of [-1, 1]) {
      xyz.push(R * x, 0.33 * T * side, R * z);
      normals.push(x, 0, z);
      uv.push(j / n, side > 0 ? 0.11 : 0.016);
    }
    const i = offset + 2 * j;
    if (j < n) faces.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, array, count] of [
    ['position', xyz, 3],
    ['normal', normals, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(name, new THREE.Float32BufferAttribute(array, count));
  geo.setIndex(faces);
  geo.computeBoundingSphere();
  return geo;
}

export function pieces(T3, scene, texture) {
  const geo = mint(T3);
  const imprints = [0, 1].map((i) => texture(coinArt(i)));
  const relief = texture(coinArt(false, true), false);
  const alloys = imprints.map(
    (map, i) =>
      new T3.MeshStandardMaterial({
        color: i ? 0xffc765 : 0xeaf4ff,
        map,
        bumpMap: relief,
        bumpScale: 0.012,
        metalness: i ? 0.75 : 0.69,
        roughness: i ? 0.24 : 0.31,
        envMapIntensity: i ? 1.26 : 1.06,
      }),
  );
  function pool(g, m, limit) {
    const mesh = new T3.InstancedMesh(g, m, limit);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T3.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }
  const banks = alloys.map((m) => pool(geo, m, MAX));
  const cast = pool(
    new T3.PlaneGeometry(1, 1),
    new T3.MeshBasicMaterial({
      map: texture(contactArt()),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      toneMapped: false,
    }),
    MAX + 3,
  );
  const spheres = [0, 1, 2].map((i) => {
    const b = new T3.Mesh(
      new T3.SphereGeometry(BALL, 36, 24),
      new T3.MeshPhysicalMaterial({
        color: 0xffffff,
        map: texture(ballArt(i)),
        roughness: 0.22,
        metalness: i ? 0.22 : 0.51,
        clearcoat: 1,
        clearcoatRoughness: 0.19,
      }),
    );
    scene.add(b);
    return b;
  });
  const bot = new T3.Object3D(),
    shadow = new T3.Object3D(),
    delta = new T3.Quaternion();
  const horizontal = -Math.PI / 2;
  function occlusion(position, zShift, isBall) {
    const { x, y, z } = position;
    let tilt = 0,
      level = 0;
    const local = z - zShift;
    if (Math.abs(x) > 2.56 || z > 2.7 || z < -3.87 || y < 0) return;
    if (local < rampEnd && y > surface(local) - 0.02 && local >= rampStart) {
      if (Math.abs(local - checkerZ) < 0.365 && checkerCenters.some((dx) => Math.abs(x - dx) < 0.43)) return;
      level = surface(local);
      tilt = rampAngle;
    } else if (local < rampStart && y > 0.5) level = z < -2.81 ? 0.682 : 0.65;
    else if (z < -1.15) return;
    const r = isBall ? BALL : R;
    const distance = y - level - (isBall ? r : 0.5 * T);
    if (distance > 0.57 || distance < -0.06) return;
    const size = r * (isBall ? 2.26 : 2.82) * Math.min(1, 1.15 - distance * 1.68);
    shadow.position.set(x, level + 0.003, z);
    shadow.scale.set(size, size, 1);
    shadow.rotation.x = horizontal + tilt;
    shadow.updateMatrix();
    cast.setMatrixAt(cast.count++, shadow.matrix);
  }
  function sync(frame, alpha, shift) {
    cast.count = banks[0].count = banks[1].count = 0;
    for (const b of spheres) b.visible = false;
    const data = frame.body;
    for (let i = 0; i < frame.count * stride; i += stride) {
      const kind = data[i],
        ball = kind >= 2,
        o = ball ? spheres[kind - 2] : bot;
      const u = 1 - alpha;
      o.position.set(
        u * data[i + 1] + alpha * data[i + 8],
        u * data[i + 2] + alpha * data[i + 9],
        u * data[i + 3] + alpha * data[i + 10],
      );
      o.quaternion.fromArray(data, i + 4).slerp(delta.fromArray(data, i + 11), alpha);
      if (ball) o.visible = true;
      else {
        o.updateMatrix();
        const a = banks[kind];
        a.setMatrixAt(a.count++, o.matrix);
      }
      occlusion(o.position, shift, ball);
    }
    for (const b of [cast, ...banks]) b.instanceMatrix.needsUpdate = true;
  }
  const feeds = [0, 1].map(() => {
    const m = new T3.Mesh(geo, alloys[0]);
    m.visible = false;
    scene.add(m);
    return m;
  });
  return { sync, feeds };
}
