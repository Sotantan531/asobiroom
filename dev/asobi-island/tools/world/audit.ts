import * as T from 'three';
import type { Island } from '../../src/contracts';

/** End-of-session assertion, intentionally destroys the diagnostic scene. */
export function audit(island: Island, scene: T.Scene) {
  const geometry = new Set<T.BufferGeometry>();
  const material = new Set<T.Material>();
  const texture = new Set<T.Texture>();
  const instanced = new Set<T.InstancedMesh>();
  const violations: string[] = [];
  let objects = 0;
  island.root.traverse((o) => {
    objects++;
    if (o instanceof T.InstancedMesh) instanced.add(o);
    if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Sprite) {
      if (!(o instanceof T.Sprite)) geometry.add(o.geometry);
      if (Array.isArray(o.material)) o.material.forEach((m) => material.add(m));
      else material.add(o.material);
    }
    if (!o.matrixWorld.elements.every(Number.isFinite)) violations.push(o.name + ' transform');
  });
  for (const m of material) {
    if ('map' in m && m.map instanceof T.Texture) texture.add(m.map);
    if (m instanceof T.ShaderMaterial)
      for (const { value } of Object.values(m.uniforms)) {
        if (value instanceof T.Texture) texture.add(value);
      }
  }
  for (const geo of geometry) {
    const n = geo.getAttribute('position').count;
    if (geo.index) {
      for (const i of geo.index.array) {
        if (i < 0 || i >= n) {
          violations.push('out-of-range index ' + i + ' / ' + n);
          break;
        }
      }
    }
    for (const [key, a] of Object.entries(geo.attributes)) {
      if (!a.array.every(Number.isFinite)) violations.push('nonfinite ' + key);
    }
  }
  const counts = [objects, geometry.size, material.size, texture.size, instanced.size];
  for (const g of geometry) g.addEventListener('dispose', () => geometry.delete(g));
  for (const m of material) m.addEventListener('dispose', () => material.delete(m));
  for (const t of texture) t.addEventListener('dispose', () => texture.delete(t));
  for (const mesh of instanced) mesh.addEventListener('dispose', () => instanced.delete(mesh));
  island.dispose();
  if (island.root.children.length || scene.children.includes(island.root))
    violations.push('island root retained');
  if (geometry.size || material.size || texture.size || instanced.size)
    violations.push('GPU resources retained');
  return { counts, violations };
}
