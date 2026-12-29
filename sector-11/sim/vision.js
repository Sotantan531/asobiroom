import { intersection } from './shapes.js';
import { classify, clipped, jointlyCover, projector, restrict } from './shadow.js';

// Keep the sculpture supplied by the renderer as the single source of
// anatomy. Nothing here depends on pixel readback, brightness or draw LOD.
const parts = new WeakMap();

// Morton-sort triangle centroids, keeping the original geometry intact.
// Contiguous carver strips run all the way around a sleeve or neck. A narrow
// slit should require clipping a small patch, not every triangle of a strip.
const spread = Uint16Array.from({ length: 32 }, (_, v) =>
  (v & 1) | (v & 2) << 2 | (v & 4) << 4 | (v & 8) << 6 | (v & 16) << 8);
function spatialOrder(vertices, index, stride) {
  if (index.length < 768) return null;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let j = 0; j < vertices.length; j += stride) {
    const x = vertices[j], y = vertices[j + 1], z = vertices[j + 2];
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    z0 = Math.min(z0, z);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
    z1 = Math.max(z1, z);
  }
  const count = index.length / 3;
  const order = new Uint32Array(count), keys = new Uint16Array(count), bins = new Uint32Array(32768);
  const scale = d => 31.999 / (3 * (d || 1));
  const sx = scale(x1 - x0), sy = scale(y1 - y0), sz = scale(z1 - z0);
  for (let i = 0; i < count; i++) {
    const a = index[3 * i] * stride, b = index[3 * i + 1] * stride, c = index[3 * i + 2] * stride;
    const x = (vertices[a] + vertices[b] + vertices[c] - 3 * x0) * sx;
    const y = (vertices[a + 1] + vertices[b + 1] + vertices[c + 1] - 3 * y0) * sy;
    const z = (vertices[a + 2] + vertices[b + 2] + vertices[c + 2] - 3 * z0) * sz;
    const key = spread[x | 0] | (spread[z | 0] << 1) | (spread[y | 0] << 2);
    keys[i] = key;
    bins[key]++;
  }
  let offset = 0;
  for (let i = 0; i < bins.length; i++) {
    const size = bins[i];
    bins[i] = offset;
    offset += size;
  }
  for (let i = 0; i < count; i++) order[bins[keys[i]]++] = i * 3;
  return {order, keys, bins};
}

function part(source) {
  const { vertices, index, stride = 7 } = source;
  if (parts.has(vertices)) return parts.get(vertices);
  const samples = [], extremes = [], sorted = spatialOrder(vertices, index, stride);
  const order = sorted?.order || null;
  function partition(start, end) {
    // Split at the next spatial octant boundary. A median cut can put
    // opposite sleeves in the same leaf when a Morton run wraps a corner.
    if (sorted) {
      const lo = sorted.keys[order[start / 3] / 3];
      const hi = sorted.keys[order[end / 3 - 1] / 3];
      if (lo !== hi) {
        const bit = 31 - Math.clz32(lo ^ hi);
        return sorted.bins[((hi >> bit) << bit) - 1] * 3;
      }
    }
    return start + 3 * Math.floor((end - start) / 6);
  }
  function build(start, end) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    let a = null, b = null;
    if (end - start > 72) {
      const cut = partition(start, end);
      a = build(start, cut);
      b = build(cut, end);
      x0 = Math.min(a.x - a.w, b.x - b.w);
      y0 = Math.min(a.y - a.h, b.y - b.h);
      z0 = Math.min(a.z - a.d, b.z - b.d);
      x1 = Math.max(a.x + a.w, b.x + b.w);
      y1 = Math.max(a.y + a.h, b.y + b.h);
      z1 = Math.max(a.z + a.d, b.z + b.d);
    } else for (let i = start; i < end; i++) {
      const j = index[order ? order[(i / 3) | 0] + i % 3 : i] * stride;
      const x = vertices[j], y = vertices[j + 1], z = vertices[j + 2];
      x0 = Math.min(x, x0);
      y0 = Math.min(y, y0);
      z0 = Math.min(z, z0);
      x1 = Math.max(x, x1);
      y1 = Math.max(y, y1);
      z1 = Math.max(z, z1);
    }
    return {
      x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2,
      w: (x1 - x0) / 2, h: (y1 - y0) / 2, d: (z1 - z0) / 2,
      a, b, start, end,
    };
  }
  // Hit often-visible vertices first, including the more extreme hands
  // and folds of each pose. Misses are never used to infer invisibility.
  function prefer(i, k, score) {
    if (extremes[i] === undefined || extremes[i] < score) {
      samples[i] = k;
      extremes[i] = score;
    }
  }
  for (let i = 0; i < index.length; i++) {
    const j = index[i] * stride, x = vertices[j], y = vertices[j + 1], z = vertices[j + 2];
    const group = y > 1.5 ? 0 : y > 1.15 ? 1 : y > 0.75 ? 2 : y > 0.24 ? 3 : 4;
    prefer(0, j, -Math.abs(x) - z - Math.abs(y - 1.7) * 0.3);
    prefer(1, j, y);
    prefer(2, j, -y);
    prefer(3 + group * 3, j, x);
    prefer(4 + group * 3, j, -x);
    prefer(5 + group * 3, j, -z);
  }
  const mesh = {
    vertices, index, stride, order, root: build(0, index.length),
    samples: [...new Set(samples.filter(k => k !== undefined))],
  };
  parts.set(vertices, mesh);
  return mesh;
}

export function* prepareStatues(geometry) {
  for (const name of ['smallhead', 'smallpose', 'head', 'pose']) {
    for (let i = 0; i < 4; i++) {
      const src = geometry(name + i);
      if (src) part(src);
      yield;
    }
  }
}

function frustum(planes, eye) {
  const s = Math.sin(eye.yaw), c = Math.cos(eye.yaw);
  const t = Math.sin(eye.pitch), u = Math.cos(eye.pitch);
  const x = s * u, y = t, z = -c * u;
  const v = Math.tan(eye.fov * Math.PI / 360), h = v * eye.aspect;
  planes.length = 0;
  planes.push(x, y, z, -eye.near, -x, -y, -z, eye.far);
  for (const sign of [-1, 1]) {
    planes.push(x * h + sign * c, y * h, z * h + sign * s, 0);
    planes.push(x * v - sign * s * t, y * v + sign * u, z * v + sign * c * t, 0);
  }
}

export function createVision(space, geometry) {
  const eye = {}, ray = {}, target = {}, cameraPlanes = [], local = [];
  const project = projector(), candidates = [], pool = [], casters = [], subsets = [];
  const stable = [];
  let c, s, epoch = 0, revision;
  function setCamera(camera, aspect, blockers) {
    if (blockers != null && blockers === revision && aspect === eye.aspect &&
        camera.x === eye.x && camera.y === eye.y && camera.z === eye.z &&
        camera.yaw === eye.yaw && camera.pitch === eye.pitch && camera.fov === eye.fov &&
        camera.near === eye.near && camera.far === eye.far) return;
    epoch++;
    // Retain likely blockers only while the exact set of opaque
    // objects remains current. No hit result or distance survives.
    if (blockers == null || blockers !== revision) first = second = third = null;
    revision = blockers;
    Object.assign(eye, camera, { aspect });
    frustum(cameraPlanes, eye);
  }
  function transform(h) {
    c = Math.cos(h.yaw);
    s = Math.sin(h.yaw);
    const dx = h.x - eye.x, dy = h.y - eye.y, dz = h.z - eye.z;
    for (let i = 0; i < cameraPlanes.length; i += 4) {
      const a = cameraPlanes[i], b = cameraPlanes[i + 1], d = cameraPlanes[i + 2];
      local[i] = a * c + d * s;
      local[i + 1] = b;
      local[i + 2] = d * c - a * s;
      local[i + 3] = a * dx + b * dy + d * dz + cameraPlanes[i + 3];
    }
  }
  // Rays to adjacent folds frequently hit the same wall. Test the last
  // few convex bodies directly before walking the entire hierarchy. The
  // actual segment is intersected afresh, even for an adjacent vertex.
  let first, second, third;
  function blocker(to) {
    if (first && intersection(first, eye, to) <= 1) return first;
    if (second && intersection(second, eye, to) <= 1) return second;
    if (third && intersection(third, eye, to) <= 1) return third;
    const hit = space.hit(eye, to);
    if (hit) {
      third = second;
      second = first;
      first = hit;
    }
    return hit;
  }
  function anyRay(h, mesh, within) {
    const v = mesh.vertices;
    points: for (const j of mesh.samples) {
      const x = v[j], y = v[j + 1], z = v[j + 2];
      if (!within)
        for (let i = 0; i < local.length; i += 4)
          if (local[i] * x + local[i + 1] * y + local[i + 2] * z + local[i + 3] < 0) continue points;
      ray.x = h.x + x * c - z * s;
      ray.y = h.y + y;
      ray.z = h.z + x * s + z * c;
      if (!blocker(ray)) return true;
    }
    return false;
  }
  function covered(o, h, b) {
    // A convex occluder's shadow is convex. Eight blocked corners suffice
    // only when the *same* solid cuts all eight sightlines.
    for (let i = 0; i < 8; i++) {
      const x = b.x + (i & 1 ? b.w : -b.w), z = b.z + (i & 2 ? b.d : -b.d);
      ray.x = h.x + x * c - z * s;
      ray.y = h.y + b.y + (i & 4 ? b.h : -b.h);
      ray.z = h.z + x * s + z * c;
      if (intersection(o, eye, ray) > 1) return false;
    }
    return true;
  }
  function traverse(mesh, n, clip, shadows, depth) {
    if (clip) {
      const side = classify(local, n);
      if (side < 0) return false;
      clip = side === 0;
    }
    const active = subsets[depth] ??= [];
    active.length = 0;
    for (const planes of shadows) {
      const side = classify(planes, n);
      if (side === 1) return false;
      if (!side) active.push(planes);
    }
    if (!active.length && !clip) return true;
    if (depth && active.length > 1 && active.length <= 4)
      for (let i = 1; i < active.length; i++)
        for (let j = 0; j < i; j++) if (jointlyCover(active[i], active[j], n)) return false;
    if (n.a)
      return traverse(mesh, n.a, clip, active, depth + 1) || traverse(mesh, n.b, clip, active, depth + 1);
    return clipped(mesh, n, clip ? local : null, active);
  }
  function inView(h, mesh) {
    const b = mesh.root;
    const side = classify(local, b);
    if (side < 0) return false;
    target.x = h.x + b.x * c - b.z * s;
    target.y = h.y + b.y;
    target.z = h.z + b.x * s + b.z * c;
    const solid = blocker(target);
    if (solid && covered(solid, h, b)) return false;
    if (anyRay(h, mesh, side === 1)) return true;
    candidates.length = casters.length = 0;
    space.occluders(eye, target,
      Math.abs(c) * b.w + Math.abs(s) * b.d, b.h, Math.abs(s) * b.w + Math.abs(c) * b.d, candidates);
    for (const o of candidates) {
      const p = pool[casters.length] ??= [];
      if (!project(p, o, eye, h, c, s, b)) continue;
      const relation = restrict(p, b);
      if (relation > 0) return false;
      if (relation === 0) {
        for (const other of casters) if (jointlyCover(p, other, b)) return false;
        casters.push(p);
      }
    }
    if (casters.length > 1) casters.sort((a, b) => a.length - b.length);
    return traverse(mesh, b, side === 0, casters, 0);
  }
  function test(h) {
    if (revision == null) first = second = third = null;
    transform(h);
    // Conservatively include the two real LODs near a silhouette. Loading
    // a higher resolution stone must never make a visible statue move.
    for (const name of ['head' + h.expression, 'pose' + h.pose]) {
      const small = geometry('small' + name);
      const full = geometry(name);
      if (!small && !full) throw Error('Missing Sector 01 sculpture geometry ' + name);
      if (small && inView(h, part(small))) return true;
      if (full && full.vertices !== small?.vertices && inView(h, part(full))) return true;
    }
    return false;
  }
  function visible(h) {
    // Reuse only when the viewer, sculpture and ALL moving occluders stayed
    // exactly still. Proposed steps and independent world queries have no id
    // or revision and always use the complete geometric test.
    if (h.id == null || revision == null) return test(h);
    const saved = stable[h.id] ??= {};
    if (saved.epoch === epoch && saved.x === h.x && saved.y === h.y && saved.z === h.z &&
        saved.yaw === h.yaw && saved.pose === h.pose && saved.expression === h.expression)
      return saved.visible;
    saved.epoch = epoch;
    saved.x = h.x;
    saved.y = h.y;
    saved.z = h.z;
    saved.yaw = h.yaw;
    saved.pose = h.pose;
    saved.expression = h.expression;
    return saved.visible = test(h);
  }
  return { setCamera, visible };
}
