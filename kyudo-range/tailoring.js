// Mesh patterns in metres. A row of a woven surface may include a fourth
// component for occlusion in the folds, applied before the team's dye.
import { T, TAU, vec, lerp } from './engine.js?v=kyudo20261227';

export const skin = 0xe7af8c;

export function weave(rows, columns, vertex, closed = true) {
  const p = [], uv = [], color = [], index = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < columns; j++) {
      const u = j / (columns - Number(!closed));
      const [x, y, z, shade = 1] = vertex(i, u * TAU, j);
      p.push(x, y, z);
      uv.push(u, i / (rows - 1));
      color.push(shade, shade, shade);
      if (i && (closed || j < columns - 1)) {
        const l = (i - 1) * columns + j, r = (i - 1) * columns + (j + 1) % columns;
        index.push(l, l + columns, r, r, l + columns, r + columns);
      }
    }
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  mesh.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  mesh.setIndex(index);
  mesh.computeVertexNormals();
  return mesh;
}

// [height, depth, width, offset X, offset Z, shade]. A continuous profile
// can turn back on itself for the thickness of an empty cuff or folded hem.
export function knit(rows, n, bend) {
  return weave(rows.length, n, (i, a, j) => {
    const [y, x, z, dx = 0, dz = 0, shade = 1] = rows[i];
    const p = [dx + x * Math.cos(a), y, dz + z * Math.sin(a), shade];
    return bend ? bend(p, a, i, j) : p;
  });
}

// Transport a variable elliptical section along a curved centreline. Section
// axes are perpendicular to the tangent, including around a finger joint.
// Rows are [x, y, z, halfWidth, halfThickness, occlusion].
export function sweep(rows, sides, axis, steps = rows.length - 1) {
  const points = rows.map((p) => vec().fromArray(p));
  const path = steps > rows.length - 1 ? new T.CatmullRomCurve3(points) : null;
  const width = vec().fromArray(axis), along = vec(), across = vec();
  let center, w, h, shade;
  return weave(steps + 1, sides, (i, a, j) => {
    if (!j) {
      const t = i / steps;
      const k = Math.min(rows.length - 2, Math.floor(t * (rows.length - 1)));
      const f = t * (rows.length - 1) - k;
      const p = rows[k], q = rows[k + 1];
      w = lerp(p[3], q[3], f);
      h = lerp(p[4] ?? p[3], q[4] ?? q[3], f);
      shade = lerp(p[5] ?? 1, q[5] ?? 1, f);
      center = path ? path.getPoint(t) : points[i];
      if (path) path.getTangent(t, along);
      else along.subVectors(points[Math.min(i + 1, steps)], points[Math.max(i - 1, 0)]).normalize();
      across.crossVectors(width, along).normalize();
      width.crossVectors(along, across).normalize();
    }
    const du = w * Math.cos(a), dv = h * Math.sin(a);
    return [center.x + du * width.x + dv * across.x, center.y + du * width.y + dv * across.y,
      center.z + du * width.z + dv * across.z, shade];
  });
}

// Morph positions are absolute, including in the compatibility rasterizer.
// Recompute normals once, at tailoring time, not on each animation frame.
export function deform(geometry, transform) {
  const other = geometry.clone(), p = other.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...transform(p.getX(i), p.getY(i), p.getZ(i)));
  other.computeVertexNormals();
  geometry.morphAttributes.position = [p];
  geometry.morphAttributes.normal = [other.attributes.normal];
  return geometry;
}

export function cut(parts) {
  return Object.fromEntries(Object.entries(parts).map(([id, part]) => [id, part.geometry()]));
}
