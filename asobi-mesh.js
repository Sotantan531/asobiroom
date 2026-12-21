// Static scenery for games that already load Three.js. Pass the scene's
// own Three namespace so all builders use the same revision and types.
// Build once per finish. Keep animated pieces in separate local batches.
export function meshTools(T) {
  const cube = new T.BoxGeometry();
  const origin = [0, 0, 0],
    unit = [1, 1, 1],
    white = 0xffffff;
  const v = new T.Vector3(),
    n = new T.Vector3(),
    c = new T.Color();
  const at = new T.Matrix4(),
    rot = new T.Euler(),
    quaternion = new T.Quaternion(),
    normal = new T.Matrix3();
  function transform(m, position, angles, scale) {
    return m.compose(v.fromArray(position), quaternion.setFromEuler(rot.fromArray(angles)), n.fromArray(scale));
  }
  class Batch {
    constructor() {
      this.base = new T.Matrix4();
      this.xyz = [];
      this.normals = [];
      this.uv = [];
      this.colors = [];
      this.indices = [];
    }
    space(position = origin, angles = origin, scale = unit) {
      transform(this.base, position, angles, scale);
      return this;
    }
    // Preserve per-vertex shading and UVs. Reverse triangles for a mirror.
    add(geometry, color = white, position = origin, angles = origin, scale = unit) {
      const a = geometry.attributes;
      const start = this.xyz.length / 3;
      c.set(color);
      transform(at, position, angles, scale).premultiply(this.base);
      normal.getNormalMatrix(at);
      for (let i = 0; i < a.position.count; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(at);
        this.xyz.push(v.x, v.y, v.z);
        n.fromBufferAttribute(a.normal, i).applyNormalMatrix(normal);
        this.normals.push(n.x, n.y, n.z);
        if (a.color) this.colors.push(a.color.getX(i) * c.r, a.color.getY(i) * c.g, a.color.getZ(i) * c.b);
        else this.colors.push(c.r, c.g, c.b);
        if (a.uv) this.uv.push(a.uv.getX(i), a.uv.getY(i));
        else this.uv.push(0, 0);
      }
      const index = geometry.index,
        flip = at.determinant() < 0;
      for (let i = 0, count = index?.count ?? a.position.count; i < count; i += 3) {
        const a1 = start + (index ? index.getX(i) : i),
          b = start + (index ? index.getX(i + 1) : i + 1),
          d = start + (index ? index.getX(i + 2) : i + 2);
        if (!hasArea(this.xyz, a1 * 3, b * 3, d * 3)) continue;
        this.indices.push(a1, flip ? d : b, flip ? b : d);
      }
      return this;
    }
    box(color, position, size, angles = origin) {
      return this.add(cube, color, position, angles, size);
    }
    lathe(color, position, profile, segments = 20, angles = origin) {
      return this.add(
        new T.LatheGeometry(
          profile.map((p) => new T.Vector2(...p)),
          segments,
        ),
        color,
        position,
        angles,
      );
    }
    tube(color, points, radius, sides = 8, steps = 18, closed = false) {
      const path = new T.CatmullRomCurve3(
        points.map((p) => new T.Vector3(...p)),
        closed,
      );
      return this.add(new T.TubeGeometry(path, steps, radius, sides, closed), color);
    }
    // Input contour lies in local XY. The front faces positive Z.
    plate(color, position, contour, depth, bevel = 0, angles = origin) {
      const shape = contour instanceof T.Shape ? contour : new T.Shape(contour.map((p) => new T.Vector2(...p)));
      return this.add(
        new T.ExtrudeGeometry(shape, {
          depth,
          bevelEnabled: !!bevel,
          bevelSize: bevel,
          bevelThickness: bevel,
          bevelSegments: 2,
          curveSegments: 6,
        }),
        color,
        position,
        angles,
      );
    }
    geometry() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
      g.setIndex(this.indices);
      g.computeBoundingSphere();
      return g;
    }
    mesh(parent, material) {
      material.vertexColors = true;
      const mesh = new T.Mesh(this.geometry(), material);
      parent.add(mesh);
      return mesh;
    }
  }
  return Batch;
}
function hasArea(p, a, b, c) {
  const x = p[b] - p[a],
    y = p[b + 1] - p[a + 1],
    z = p[b + 2] - p[a + 2];
  const u = p[c] - p[a],
    v = p[c + 1] - p[a + 1],
    w = p[c + 2] - p[a + 2];
  return (y * w - z * v) ** 2 + (z * u - x * w) ** 2 + (x * v - y * u) ** 2 > 1e-24;
}

// Dispose only objects owned by this model. Caller-managed shared textures
// or render targets can be kept alive when a venue or level is replaced.
export function disposeModel(root, keep = new Set()) {
  const all = new Set();
  root.traverse((o) => {
    if (o.isInstancedMesh) all.add(o);
    if (o.geometry) all.add(o.geometry);
    if (o.shadow) all.add(o.shadow);
    if (o.material)
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m || keep.has(m)) continue;
        all.add(m);
        for (const t of Object.values(m)) if (t?.isTexture) all.add(t);
        for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture) all.add(u.value);
      }
  });
  for (const item of all) if (!keep.has(item)) item.dispose();
  root.clear();
}
