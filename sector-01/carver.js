// Parametric stone carving kit. Positions, unit normals and material indices
// use the same seven floats as the rest of the garden and the sight test.
// An extra byte of occlusion per vertex stays out of the collision stream.
export const TAU = Math.PI * 2;
export const clamp = (t) => Math.min(1, Math.max(0, t));
export const mix = (a, b, t) => a + (b - a) * t;
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export function unit(p) {
  const d = Math.sqrt(dot(p, p)) || 1;
  return [p[0] / d, p[1] / d, p[2] / d];
}
// Uniform cubic, with extrapolated end tangents. Used both along the
// centre of a lock or arm, and for its independently varying sections.
export function spline(knots, t) {
  const end = knots.length - 1,
    f = clamp(t) * end,
    k = Math.min(Math.floor(f), end - 1);
  const a = knots[k - 1],
    b = knots[k],
    c = knots[k + 1],
    d = knots[k + 2],
    v = f - k;
  const point = [];
  for (let i = 0; i < b.length; i++) {
    const slope = c[i] - b[i],
      u = a ? (c[i] - a[i]) * 0.5 : slope,
      w = d ? (d[i] - b[i]) * 0.5 : slope;
    point.push(b[i] + v * (u + v * (3 * slope - 2 * u - w + v * (u + w - 2 * slope))));
  }
  return point;
}

export function carver(small) {
  const vertices = [],
    indices = [],
    shade = [];
  const steps = (n, minimum = 3) => (small ? Math.max(minimum, Math.round(n * 0.465)) : n);
  const tone = (p) => Math.round(255 * clamp(p[3] ?? 1));
  // Normal orientation is provided by the caller for rolled/undercut
  // surfaces. A vector callback also works for convex sweeps.
  function grid(U, V, mat, point, out, join = false) {
    const base = vertices.length / 7,
      W = U + 1;
    const samples = [],
      normals = [],
      hints = [];
    const axis = typeof out === 'function';
    for (let j = 0; j <= V; j++) {
      for (let i = 0; i <= U; i++) {
        const p = point(i / U, j / V, i, j);
        samples.push(p);
        normals.push([0, 0, 0]);
        if (axis) hints.push(out(p, i / U, j / V, i, j));
      }
    }
    function face(i, j, k) {
      const a = samples[i],
        b = samples[j],
        c = samples[k];
      let n = cross(sub(b, a), sub(c, a));
      const l2 = dot(n, n);
      if (l2 < 1e-21) return;
      const sign = axis ? (dot(n, hints[i]) + dot(n, hints[j]) + dot(n, hints[k]) < 0 ? -1 : 1) : out;
      const factor = sign / Math.sqrt(l2);
      const x = n[0] * factor,
        y = n[1] * factor,
        z = n[2] * factor;
      let t = normals[i];
      t[0] += x;
      t[1] += y;
      t[2] += z;
      t = normals[j];
      t[0] += x;
      t[1] += y;
      t[2] += z;
      t = normals[k];
      t[0] += x;
      t[1] += y;
      t[2] += z;
      indices.push(base + i, base + j, base + k);
    }
    for (let j = 0; j < V; j++)
      for (let i = 0; i < U; i++) {
        const a = j * W + i,
          b = a + 1,
          c = a + W,
          d = c + 1;
        if (((i + j) & 1) === 0) {
          face(a, b, d);
          face(a, d, c);
        } else {
          face(a, b, c);
          face(b, d, c);
        }
      }
    if (join)
      for (let j = 0; j <= V; j++) {
        const a = j * W,
          b = a + U;
        const seam = sub(samples[a], samples[b]);
        if (dot(seam, seam) > 1e-13) continue;
        const r = sub(samples[a], samples[a + (U >> 1)]);
        if (dot(r, r) < 1e-14) {
          let n = [0, 0, 0];
          for (let i = a; i <= b; i++) n = add(n, normals[i]);
          for (let i = a; i <= b; i++) normals[i] = n;
        } else normals[a] = normals[b] = add(normals[a], normals[b]);
      }
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      let n = normals[i];
      if (dot(n, n) < 1e-12) n = hints[i] || [0, 0, -1];
      if (dot(n, n) < 1e-12) n = [0, 1, 0];
      n = unit(n);
      vertices.push(p[0], p[1], p[2], n[0], n[1], n[2], mat);
      shade.push(tone(p));
    }
  }
  function patch(U, V, mat, fn, axis, wrap = false) {
    grid(steps(U, wrap ? 6 : 2), steps(V), mat, fn, axis, wrap);
  }
  // Parallel transport keeps the flutes on a curl or finger continuous,
  // including where the tangent passes through the vertical.
  function sweep(knots, mat = 7, U = 12, V = 16, opts = {}) {
    const rows = steps(V, Math.max(3, knots.length - 1));
    const centers = [],
      planes = [];
    let ref = opts.ref;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows,
        p = spline(knots, t);
      const tangent = unit(sub(spline(knots, t + 0.001), spline(knots, t - 0.001)));
      if (!ref || Math.abs(dot(ref, tangent)) > 0.997)
        ref = Math.abs(tangent[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1];
      const side = unit(cross(tangent, ref));
      ref = cross(side, tangent);
      centers.push(p);
      planes.push([ref, side]);
    }
    grid(
      steps(U, 5),
      rows,
      mat,
      (u, v, i, j) => {
        const p = centers[j],
          [a, b] = planes[j],
          t = u * TAU + (opts.twist || 0) * v;
        const flutes = opts.flutes || 0;
        const f = flutes ? 0.5 + 0.5 * Math.cos(flutes * t + (opts.phase || 0) + v * 2) : 1;
        const rad = Math.max(0, p[3]) * (1 - (opts.depth || 0.12) * (1 - f) ** 2);
        const g = rad * Math.cos(t),
          h = rad * Math.sin(t) * (p[4] ?? 1);
        const pt = add(add(p, a, g), b, h);
        pt[3] = (opts.shade ?? 1) * (p[5] ?? 1) * (flutes ? 0.67 + 0.33 * f : 1);
        if (opts.adjust) opts.adjust(pt, u, v, p, a, b);
        return pt;
      },
      (q, u, v, i, j) => sub(q, centers[j]),
      true,
    );
  }
  function finish(scale, roll = 0, pivot = 1.586) {
    if (vertices.length / 7 > 65535) throw Error('Sculpture exceeds the 16-bit mesh budget');
    const v = new Float32Array(vertices),
      idx = new Uint16Array(indices);
    const sn = Math.sin(roll),
      cs = Math.cos(roll);
    for (let i = 0; i < v.length; i += 7) {
      const x = v[i],
        y = v[i + 1] - pivot,
        nx = v[i + 3],
        ny = v[i + 4];
      v[i] = (x * cs - y * sn) * scale;
      v[i + 1] = (pivot + x * sn + y * cs) * scale;
      v[i + 2] *= scale;
      v[i + 3] = nx * cs - ny * sn;
      v[i + 4] = nx * sn + ny * cs;
    }
    let n = 0;
    // Recheck at Float32 precision. The poles, corners of eye slits and
    // tapering tips share vertices and must not leave collapsed triangles.
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 7,
        b = idx[i + 1] * 7,
        c = idx[i + 2] * 7;
      const ax = v[b] - v[a],
        ay = v[b + 1] - v[a + 1],
        az = v[b + 2] - v[a + 2];
      const bx = v[c] - v[a],
        by = v[c + 1] - v[a + 1],
        bz = v[c + 2] - v[a + 2];
      const x = ay * bz - az * by,
        y = az * bx - ax * bz,
        z = ax * by - ay * bx;
      if (x * x + y * y + z * z <= 1.01e-22) continue;
      const reverse =
        x * (v[a + 3] + v[b + 3] + v[c + 3]) +
          y * (v[a + 4] + v[b + 4] + v[c + 4]) +
          z * (v[a + 5] + v[b + 5] + v[c + 5]) <
        0;
      idx[n++] = a / 7;
      idx[n++] = (reverse ? c : b) / 7;
      idx[n++] = (reverse ? b : c) / 7;
    }
    const index = idx.subarray(0, n);
    return { vertices: v, index, shade: relief(v, index, new Uint8Array(shade), scale, small) };
  }
  return { small, steps, patch, grid, sweep, finish };
}

// Bake local accessibility once, before uploading a sculpture. Orthographic
// depth samples from the sphere catch the undersides of curls, carved leaves,
// the rolled mantle and the inside of sleeves. Only a single byte per vertex
// survives the bake. No per-frame SSAO or sampling of the screen buffer.
function relief(v, idx, tint, scale, small) {
  const n = tint.length;
  const ambient = new Float32Array(n),
    total = new Float32Array(n);
  const coords = new Int32Array(n),
    depth = new Float32Array(n);
  let yMin = Infinity,
    yMax = -Infinity;
  for (let p = 1; p < v.length; p += 7) {
    yMin = Math.min(yMin, v[p]);
    yMax = Math.max(yMax, v[p]);
  }
  const cy = (yMin + yMax) * 0.5,
    head = yMin > scale;
  const size = small ? 50 : 90,
    mid = size * 0.5;
  const map = new Float32Array(size * size);
  const unitSize = ((head ? 0.79 : 2.21) * scale) / size;
  const passes = small ? 9 : 15;
  for (let i = 0; i < passes; i++) {
    const ny = 1 - (2 * (i + 0.5)) / passes,
      th = i * 2.399963;
    const lateral = Math.sqrt(1 - ny * ny),
      s = Math.sin(th),
      c = Math.cos(th);
    const nx = lateral * s,
      nz = lateral * c;
    map.fill(-Infinity);
    for (let j = 0, k = 0; j < n; j++, k += 7) {
      const x = v[k],
        y = v[k + 1] - cy,
        z = v[k + 2];
      const u = (mid + (c * x - s * z) / unitSize) | 0;
      const w = (mid + (lateral * y - ny * (s * x + c * z)) / unitSize) | 0;
      const a = u < 0 || u >= size || w < 0 || w >= size ? -1 : u + size * w;
      const d = nx * x + ny * y + nz * z;
      depth[j] = d;
      coords[j] = a;
      if (a >= 0 && d > map[a]) map[a] = d;
    }
    for (let j = 0, k = 3; j < n; j++, k += 7) {
      const cosine = nx * v[k] + ny * v[k + 1] + nz * v[k + 2];
      if (cosine <= 0 || coords[j] < 0) continue;
      const weight = cosine * (1 + 0.28 * ny);
      total[j] += weight;
      const d = map[coords[j]] - depth[j];
      const gap = d - unitSize * (1.35 - 0.93 * cosine);
      if (gap > 0) ambient[j] += (weight * Math.min(1, gap / (unitSize * 0.77))) / (1 + d / (0.39 * scale));
    }
  }
  // A short area filter prevents isolated stippling in dense recesses.
  const sum = new Float32Array(n),
    weights = new Uint16Array(n);
  for (let i = 0; i < n; i++) ambient[i] /= total[i] || 1;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i],
      b = idx[i + 1],
      c = idx[i + 2];
    const f = (ambient[a] + ambient[b] + ambient[c]) / 3;
    sum[a] += f;
    sum[b] += f;
    sum[c] += f;
    weights[a]++;
    weights[b]++;
    weights[c]++;
  }
  for (let i = 0; i < n; i++) {
    const occlusion = mix(ambient[i], sum[i] / (weights[i] || 1), 0.83);
    tint[i] = Math.round(tint[i] * (1 - 0.893 * occlusion));
  }
  return tint;
}
