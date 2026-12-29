// Perspective shadow volumes for the gaze rule, independent of scene light.
// Work in statue-local coordinates so the immutable sculpture hierarchy from
// the garden can be shared by all three bodies. A plane's inside is >= 0.
const EPS = 1e-9;
const TAU = Math.PI * 2;
const circle = 48;
const unit = TAU / circle;
const ring = Array.from({ length: circle }, (_, i) => [
  -Math.cos((i + 0.5) * unit), -Math.sin((i + 0.5) * unit), Math.cos(unit / 2),
]);

function pushPlane(out, x, y, z, d) {
  const l = Math.sqrt(x * x + y * y + z * z);
  if (l > 1e-12) out.push(x / l, y / l, z / l, d / l);
}

// Box face pairs are ordered bottom/top, -u/+u, -v/+v. For a round pier,
// use a close inscribed section, inserting the two *exact* tangents from
// the eye. The curved vertical silhouette is therefore exact. Between cap
// samples an inscribed approximation can only err in favour of freezing.
export function projector() {
  const faces = [];
  const put = (nx, ny, nz, span) => faces.push(nx, ny, nz, span, 0);
  function arc(a, b, r) {
    if (b - a < 1e-12) return;
    const t = (a + b) / 2;
    put(-Math.cos(t), 0, -Math.sin(t), r * Math.cos((b - a) / 2));
  }
  function round(o, eye) {
    const u = eye.x - o.x, v = eye.z - o.z;
    const r = o.r, distance = Math.hypot(u, v);
    let first = TAU, second = TAU;
    if (distance > r) {
      const a = Math.atan2(v, u), b = Math.acos(r / distance);
      const t = (a + b + TAU) % TAU, w = (a - b + TAU) % TAU;
      first = Math.min(t, w);
      second = Math.max(t, w);
    }
    for (let i = 0; i < circle; i++) {
      const a = i * unit, b = (i + 1) * unit;
      if (first >= b) {
        const q = ring[i];
        put(q[0], 0, q[1], r * q[2]);
        continue;
      }
      arc(a, first, r);
      if (second < b) {
        arc(first, second, r);
        first = second;
        second = TAU;
      }
      arc(first, b, r);
      first = second;
      second = TAU;
    }
  }
  return function project(out, o, eye, actor, c, s, bounds) {
    out.length = faces.length = 0;
    // For eye and subject inside the height of a column, the silhouette
    // beyond the tangent chord is exactly the wedge of two vertical planes.
    // The same wedge rejects irrelevant columns even if a cap is in view.
    if (o.r && bounds) {
      const x = o.x - eye.x, z = o.z - eye.z;
      const chord = x * x + z * z - o.r * o.r;
      if (chord > 1e-9) {
        const d = o.r / Math.sqrt(chord);
        const a = actor.x - eye.x, b = actor.z - eye.z;
        for (let sign = -1; sign <= 1; sign += 2) {
          const u = d * x - sign * z, v = d * z + sign * x;
          pushPlane(out, u * c + v * s, 0, v * c - u * s, a * u + b * v);
        }
        if (classify(out, bounds) < 0) {
          out.length = 0;
          return 0;
        }
        const localX = x * c + z * s, localZ = z * c - x * s;
        if (!o.facets) {
          // The tangent points form a chord at t=(L²-r²)/dot(ray,axis).
          // If the entire subject lies beyond it, and the segment heights
          // there are between both caps, only the two lateral planes can
          // matter. This also handles a subject below or above the column.
          const dot = a * x + b * z, y = (actor.y - eye.y) * chord;
          const lo = eye.y - o.y, hi = o.y1 - eye.y;
          if (minimum(localX, 0, localZ, dot - chord, bounds) >= 0 &&
              minimum(localX * lo, chord, localZ * lo, dot * lo + y, bounds) >= 0 &&
              minimum(localX * hi, -chord, localZ * hi, dot * hi - y, bounds) >= 0) return out.length;
        }
        out.length = 0;
      }
    }
    put(-o.rise * o.c, 1, o.rise * o.s, 0);
    put(o.rise * o.c, -1, -o.rise * o.s, o.h);
    if (o.facets) {
      const span=o.r*o.facets.span;
      for (const n of o.facets.planes)
        put(-o.c*n.x-o.s*n.z,0,o.s*n.x-o.c*n.z,span);
    } else if (o.r) round(o, eye);
    else {
      put(o.c, 0, -o.s, o.u);
      put(-o.c, 0, o.s, o.u);
      put(o.s + o.flare * o.c, 0, o.c - o.flare * o.s, o.v);
      put(-o.s + o.flare * o.c, 0, -o.c - o.flare * o.s, o.v);
    }
    const ax = actor.x - o.x, ay = actor.y - o.y, az = actor.z - o.z;
    const ex = eye.x - o.x, ey = eye.y - o.y, ez = eye.z - o.z;
    for (let i = 0; i < faces.length; i += 5) {
      const x = faces[i], y = faces[i + 1], z = faces[i + 2], d = faces[i + 3];
      faces[i] = x * c + z * s;
      faces[i + 2] = z * c - x * s;
      faces[i + 3] = x * ax + y * ay + z * az + d;
      faces[i + 4] = x * ex + y * ey + z * ez + d;
    }
    for (let i = 0; i < faces.length; i += 5) {
      const a = faces[i + 4];
      if (a >= 0) continue;
      // Near faces exclude anything closer than the occluder even when
      // projected outlines happen to overlap (a hand around a jamb).
      pushPlane(out, faces[i], faces[i + 1], faces[i + 2], faces[i + 3]);
      const lateral = o.r && i >= 10;
      const end = lateral ? 20 : faces.length;
      for (let k = 0; k < end; k += 5) {
        // A ring face touches just its two neighbours and both caps.
        const j = !lateral || k < 10 ? k : k === 10 ?
          (i === 10 ? faces.length - 5 : i - 5) : (i + 5 === faces.length ? 10 : i + 5);
        const b = faces[j + 4];
        if (b < 0) continue;
        if (!lateral && Math.floor(i / 10) === Math.floor(j / 10)) continue;
        // Adjacent front/back faces share a silhouette edge. Eliminate
        // depth to form the plane through that edge and the viewer.
        pushPlane(out,
          b * faces[i] - a * faces[j],
          b * faces[i + 1] - a * faces[j + 1],
          b * faces[i + 2] - a * faces[j + 2],
          b * faces[i + 3] - a * faces[j + 3]);
      }
    }
    return out.length;
  };
}

// -1 outside, 0 crossing, +1 entirely within all planes.
export function classify(planes, node) {
  let within = 1;
  for (let i = 0; i < planes.length; i += 4) {
    const x = planes[i], y = planes[i + 1], z = planes[i + 2];
    const d = x * node.x + y * node.y + z * node.z + planes[i + 3];
    const r = Math.abs(x) * node.w + Math.abs(y) * node.h + Math.abs(z) * node.d;
    if (d + r < -EPS) return -1;
    if (d - r < -EPS) within = 0;
  }
  return within;
}

// Within this sculpture's root bounds, most faces of a curved pier impose
// no constraint at all. Discard those planes once, before visiting any
// limbs. The remaining half-spaces cut the enclosed triangles identically.
export function restrict(planes, node) {
  let length = 0;
  for (let i = 0; i < planes.length; i += 4) {
    const x = planes[i], y = planes[i + 1], z = planes[i + 2], w = planes[i + 3];
    const d = x * node.x + y * node.y + z * node.z + w;
    const r = Math.abs(x) * node.w + Math.abs(y) * node.h + Math.abs(z) * node.d;
    if (d + r < -EPS) return -1;
    if (d - r >= EPS) continue;
    planes[length++] = x;
    planes[length++] = y;
    planes[length++] = z;
    planes[length++] = w;
  }
  planes.length = length;
  return length ? 0 : 1;
}

function value(p, k, poly, i) {
  return p[k] * poly[i] + p[k + 1] * poly[i + 1] + p[k + 2] * poly[i + 2] + p[k + 3] + EPS;
}

// Sutherland–Hodgman split. Called only at the leaves where neither the
// sample rays nor a whole-branch rejection settled visibility. Clipping a
// triangle matters for seeing through a gap smaller than its vertex spacing.
function half(poly, planes, k, inside) {
  let count = 0;
  for (let i = 0; i < poly.length; i += 3)
    if ((value(planes, k, poly, i) >= 0) === inside) count += 3;
  if (!count) return [];
  if (count === poly.length) return poly;
  let start = poly.length - 3, v = value(planes, k, poly, start);
  const out = [];
  for (let i = 0; i < poly.length; i += 3) {
    const w = value(planes, k, poly, i);
    if ((w >= 0) !== (v >= 0)) {
      const t = v / (v - w);
      for (let j = 0; j < 3; j++) out.push(poly[start + j] + (poly[i + j] - poly[start + j]) * t);
    }
    if ((w >= 0) === inside) out.push(poly[i], poly[i + 1], poly[i + 2]);
    start = i;
    v = w;
  }
  return out;
}

function exposed(poly, volumes, from) {
  let split = -1;
  next: for (let i = from; i < volumes.length; i++) {
    const p = volumes[i];
    let all = true;
    for (let k = 0; k < p.length; k += 4) {
      let outside = 0;
      for (let j = 0; j < poly.length; j += 3)
        if (value(p, k, poly, j) < 0) outside += 3;
      if (outside === poly.length) continue next;
      if (outside) all = false;
    }
    if (all) return false;
    // Test the other casters first. If one covers the entire triangle,
    // there is no need to split it against several intervening banisters.
    if (split < 0) split = i;
  }
  if (split >= 0) {
    const p = volumes[split];
    // Subtract this entire convex shadow, not just one ray. Only disjoint
    // outside pieces need to be tested against the remaining occluders.
    for (let k = 0; k < p.length; k += 4) {
      const side = half(poly, p, k, false);
      if (side.length && exposed(side, volumes, split + 1)) return true;
      poly = half(poly, p, k, true);
      if (!poly.length) break;
    }
    return false;
  }
  return true;
}

export function clipped(mesh, node, frustum, volumes) {
  const { vertices, index, stride, order } = mesh;
  next: for (let i = node.start; i < node.end; i += 3) {
    let poly = [];
    const at = order ? order[i / 3] : i;
    for (let j = at; j < at + 3; j++) {
      const k = index[j] * stride;
      poly.push(vertices[k], vertices[k + 1], vertices[k + 2]);
    }
    if (frustum) {
      for (let k = 0; k < frustum.length; k += 4) {
        poly = half(poly, frustum, k, true);
        if (!poly.length) continue next;
      }
    }
    if (exposed(poly, volumes, 0)) return true;
  }
  return false;
}

// A wall and its closed door commonly cover a statue together. Avoid
// descending thousands of triangles along their perfectly aligned seam.
// To be visible a point would need to lie outside some plane of each
// volume at once. A non-negative blend whose minimum over the box is >= 0
// proves this impossible. The minimum is piecewise linear in the blend,
// changing slope only where one of its axis coefficients changes sign.
function minimum(x, y, z, d, n) {
  return x * n.x + y * n.y + z * n.z + d - Math.abs(x) * n.w - Math.abs(y) * n.h - Math.abs(z) * n.d;
}
export function jointlyCover(a, b, n) {
  for (let i = 0; i < a.length; i += 4) {
    if (minimum(a[i], a[i + 1], a[i + 2], a[i + 3], n) >= -EPS) continue;
    next: for (let j = 0; j < b.length; j += 4) {
      if (minimum(b[j], b[j + 1], b[j + 2], b[j + 3], n) >= -EPS) continue;
      for (let k = 0; k < 3; k++) {
        if (a[i + k] * b[j + k] >= 0) continue;
        const t = b[j + k] / (b[j + k] - a[i + k]);
        const v = 1 - t;
        if (minimum(
          a[i] * t + b[j] * v, a[i + 1] * t + b[j + 1] * v,
          a[i + 2] * t + b[j + 2] * v, a[i + 3] * t + b[j + 3] * v, n,
        ) >= -EPS) continue next;
      }
      return false;
    }
  }
  return true;
}
