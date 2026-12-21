// Eightfold brilliant cut. Each main kite lies in the plane through the
// girdle and the table (or culet). Share corners within a facet only, so
// neither the normal nor the reflection bleeds into its neighbours.
export function brilliant(T) {
  const positions = [],
    colors = [],
    normals = [],
    indices = [];
  const ring = (n, r, y, start = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + start) * 2 * Math.PI) / n;
      return new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    });
  const edge = 0.034,
    crown = 0.38,
    cut = 0.552,
    depth = 0.874;
  const c = Math.cos(Math.PI / 8);
  const lower = ring(16, 1, 0),
    upper = ring(16, 1, edge);
  const table = ring(8, cut, crown);
  const stars = ring(8, 0.815, edge + ((crown - edge) * (1 - 0.815 * c)) / (1 - cut), 0.5);
  const pavilion = ring(8, 0.261, -depth * (1 - 0.261 * c), 0.5);
  const point = new T.Vector3(0, -depth, 0);
  const normal = new T.Vector3(),
    delta = new T.Vector3(),
    tint = new T.Color();
  function facet(rgb, points) {
    tint.set(rgb);
    normal.subVectors(points[1], points[0]).cross(delta.subVectors(points[2], points[0])).normalize();
    if (normal.dot(points[0]) < 0) {
      normal.negate();
      points.reverse();
    }
    const first = positions.length / 3;
    for (const p of points) {
      positions.push(p.x, p.y, p.z);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(tint.r, tint.g, tint.b);
    }
    for (let i = 2; i < points.length; i++) indices.push(first, first + i - 1, first + i);
  }
  // Bright and dark returns from the pavilion, with two faint dispersive
  // highlights. The actual moving highlights come from the room lights.
  const bright = [0xf3ffff, 0xadf6ff, 0xffedfb, 0xccedff];
  const shade = [0x82b8e5, 0x7898cf, 0x668fc7, 0x64c5db];
  facet(0xc2e3ff, table.slice());
  for (let i = 0; i < 8; i++) {
    const prev = (i + 7) % 8,
      next = (i + 1) % 8;
    const a = i * 2,
      b = a + 1,
      d = next * 2,
      k = i % 4;
    facet(bright[(k + 1) % 4], [table[i], table[next], stars[i]]);
    facet(i % 2 ? 0x93d9f9 : 0x6498cb, [table[i], stars[i], upper[a], stars[prev]]);
    facet(shade[k], [stars[i], upper[b], upper[a]]);
    facet(bright[k], [stars[i], upper[d], upper[b]]);
    for (const j of [a, b]) {
      const end = (j + 1) % 16;
      facet(j % 2 ? 0xd6f8ff : 0x89b7d9, [upper[j], lower[j], lower[end], upper[end]]);
    }
    facet(shade[(k + 1) % 4], [point, pavilion[i], lower[a], pavilion[prev]]);
    facet(bright[k], [pavilion[i], lower[b], lower[a]]);
    facet(i % 2 ? 0x7fc7e9 : 0xb2efff, [pavilion[i], lower[d], lower[b]]);
  }
  const geo = new T.BufferGeometry();
  for (const [name, data] of [
    ['position', positions],
    ['normal', normals],
    ['color', colors],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, 3));
  geo.setIndex(indices);
  const jewel = new T.Mesh(
    geo,
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      metalness: 0.21,
      roughness: 0.097,
      clearcoat: 1,
      ior: 2.42,
    }),
  );
  jewel.rotation.set(0.192, -0.179, -0.119);
  return jewel;
}
