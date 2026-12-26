import * as T from 'three';
import { v } from './mesh';
import type { Workshop } from './workshop';

/**
 * Keep the continuous terrain in one draw. Coarse sectors share their edge
 * vertices and normals. Only the indices of sectors touching the frustum are
 * submitted. Reuse the same GPU buffer as the camera moves between sectors.
 * Geometry must be indexed, in untransformed island coordinates.
 */
export function cullGround(ws: Workshop, mesh: T.Mesh, step: number, pad: number) {
  const geometry = mesh.geometry,
    pos = geometry.getAttribute('position'),
    index = geometry.index!;
  const cells = new Map<number, { box: T.Box3; triangles: number[] }>();
  const point = v();
  const row = 8192;
  for (let i = 0; i < index.count; i += 3) {
    point.fromBufferAttribute(pos, index.getX(i));
    const id = Math.floor(point.x / step) * row + Math.floor(point.z / step);
    let cell = cells.get(id);
    if (!cell) {
      cell = { box: new T.Box3(), triangles: [] };
      cells.set(id, cell);
    }
    for (let j = i; j < i + 3; j++) {
      const k = index.getX(j);
      cell.triangles.push(k);
      cell.box.expandByPoint(point.fromBufferAttribute(pos, k));
    }
  }
  const sectors = Array.from(cells, ([, { box, triangles }]) => ({
    box: box.expandByScalar(pad),
    indices: index.array instanceof Uint16Array ? new Uint16Array(triangles) : new Uint32Array(triangles),
    visible: true,
  }));
  cells.clear();
  index.setUsage(T.DynamicDrawUsage);
  const frustum = new T.Frustum(),
    projection = new T.Matrix4();
  ws.ticks.push(({ camera, overview }) => {
    if (!overview) {
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projection);
    }
    let changed = false;
    for (const s of sectors) {
      const show = overview || frustum.intersectsBox(s.box);
      if (show !== s.visible) {
        changed = true;
        s.visible = show;
      }
    }
    if (!changed) return;
    let cursor = 0;
    for (const s of sectors) {
      if (!s.visible) continue;
      index.array.set(s.indices, cursor);
      cursor += s.indices.length;
    }
    geometry.setDrawRange(0, cursor);
    index.clearUpdateRanges();
    if (cursor > 0) {
      index.addUpdateRange(0, cursor);
      index.needsUpdate = true;
    }
  });
}
