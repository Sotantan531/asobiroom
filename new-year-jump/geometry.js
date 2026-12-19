// Combine the rigid parts of each joint or set. All vertex colours are
// already linear. Keep normals, seams, indices and material response.
export function createBaker(T) {
  const surfaces = new Map();
  const m = new T.Matrix4();
  const n = new T.Matrix3();
  const v = new T.Vector3();

  function surface(source) {
    const key = [source.type, source.roughness, source.metalness, source.side].join('/');
    if (!surfaces.has(key)) {
      const mat = source.clone();
      mat.vertexColors = true;
      mat.color.set(0xffffff);
      surfaces.set(key, mat);
    }
    return surfaces.get(key);
  }

  return function bake(root) {
    const batches = new Map();
    function visit(item) {
      if (item.userData.joint || item.userData.packed) return;
      if (!item.isMesh) {
        for (const child of item.children) visit(child);
        return;
      }
      const mat = item.material;
      if ((!mat.isMeshStandardMaterial && !mat.isMeshBasicMaterial) || mat.map || mat.transparent) return;
      const merged = surface(mat);
      if (!batches.has(merged)) batches.set(merged, []);
      batches.get(merged).push(item);
    }
    for (const child of root.children) visit(child);
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    for (const [material, items] of batches) {
      let vertices = 0,
        indices = 0;
      for (const { geometry: g } of items) {
        vertices += g.attributes.position.count;
        indices += g.index?.count ?? g.attributes.position.count;
      }
      const pos = new Float32Array(vertices * 3),
        normal = new Float32Array(pos.length);
      const color = new Float32Array(pos.length);
      const triangles = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
      let offset = 0,
        idx = 0;
      for (const item of items) {
        m.multiplyMatrices(inverse, item.matrixWorld);
        n.getNormalMatrix(m);
        const { position: p, normal: q } = item.geometry.attributes;
        for (let i = 0; i < p.count; i++) {
          const j = (offset + i) * 3;
          v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, j);
          v.fromBufferAttribute(q, i).applyNormalMatrix(n).toArray(normal, j);
          item.material.color.toArray(color, j);
        }
        const a = item.geometry.index;
        if (a) for (let i = 0; i < a.count; i++) triangles[idx++] = offset + a.getX(i);
        else for (let i = 0; i < p.count; i++) triangles[idx++] = offset + i;
        offset += p.count;
        item.removeFromParent();
        item.geometry.dispose();
      }
      const g = new T.BufferGeometry();
      g.setIndex(new T.BufferAttribute(triangles, 1));
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.BufferAttribute(normal, 3));
      g.setAttribute('color', new T.BufferAttribute(color, 3));
      const mesh = new T.Mesh(g, material);
      mesh.castShadow = mesh.receiveShadow = material.isMeshStandardMaterial === true;
      mesh.userData.packed = true;
      root.add(mesh);
    }
  };
}
