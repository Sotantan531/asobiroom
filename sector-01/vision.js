// Visibility is a rule here. Use the actual drawing camera (including bob),
// the *rendered* poses and the same clip volume. Hedge occlusion is deliberately
// irrelevant. Only sounds and chips from a visible arrest use line of sight.
import { stone } from './stone.js?v=20261220';

export const FOCAL = 1.48,
  NEAR = 0.032,
  FAR = 40;
export function playCamera(p, angle, pitch, weight, phase, bob) {
  const w = bob * weight,
    side = 0.014 * w * Math.sin(phase * 0.5);
  return {
    pos: [p.x + side * Math.cos(angle), 0.74 + Math.sin(phase) * 0.022 * w, p.z - side * Math.sin(angle)],
    pitch: pitch + 0.004 * w * Math.sin(phase),
  };
}

// Each patch of the sculpture is emitted in strips. Retaining vertex order
// gives a compact binary hierarchy without sorting or duplicating vertices.
const trees = new Map();
function bounds(key) {
  if (trees.has(key)) return trees.get(key);
  const { vertices: v, index: i } = stone(key);
  function tree(start, end) {
    let loX = Infinity,
      loY = Infinity,
      loZ = Infinity,
      hiX = -Infinity,
      hiY = -Infinity,
      hiZ = -Infinity;
    let left = null,
      right = null;
    if (end - start > 36) {
      const mid = start + Math.floor((end - start) / 6) * 3;
      left = tree(start, mid);
      right = tree(mid, end);
      loX = Math.min(left.loX, right.loX);
      hiX = Math.max(left.hiX, right.hiX);
      loY = Math.min(left.loY, right.loY);
      hiY = Math.max(left.hiY, right.hiY);
      loZ = Math.min(left.loZ, right.loZ);
      hiZ = Math.max(left.hiZ, right.hiZ);
    } else {
      for (let j = start; j < end; j++) {
        const k = i[j] * 7;
        loX = Math.min(loX, v[k]);
        hiX = Math.max(hiX, v[k]);
        loY = Math.min(loY, v[k + 1]);
        hiY = Math.max(hiY, v[k + 1]);
        loZ = Math.min(loZ, v[k + 2]);
        hiZ = Math.max(hiZ, v[k + 2]);
      }
    }
    return { loX, loY, loZ, hiX, hiY, hiZ, start, end, left, right };
  }
  const t = { v, i, root: tree(0, i.length) };
  trees.set(key, t);
  return t;
}

// Also called between title frames to keep first contact hitch-free.
export function prepareVision(i) {
  bounds('smallpose' + i);
  bounds('smallhead' + i);
}

export function createVision() {
  const world = new Float64Array(24),
    local = new Float64Array(24);
  let from = new Float64Array(36),
    to = new Float64Array(36);
  function setCamera({ pos, pitch }, yaw, aspect) {
    const sn = Math.sin(yaw),
      cs = Math.cos(yaw),
      st = Math.sin(pitch),
      ct = Math.cos(pitch);
    function plane(k, a, b, c, d) {
      const f = c * ct - b * st,
        x = a * cs + f * sn,
        y = b * ct + c * st,
        z = f * cs - a * sn;
      world[k] = x;
      world[k + 1] = y;
      world[k + 2] = z;
      world[k + 3] = d - x * pos[0] - y * pos[1] - z * pos[2];
    }
    plane(0, 0, 0, 1, -NEAR);
    plane(4, 0, 0, -1, FAR);
    plane(8, FOCAL / aspect, 0, 1, 0);
    plane(12, -FOCAL / aspect, 0, 1, 0);
    plane(16, 0, FOCAL, 1, 0);
    plane(20, 0, -FOCAL, 1, 0);
  }
  // Only triangles intersecting a clip plane get here. A hand can be
  // between the eye and near plane, or cross the corner with no vertex inside.
  function clipped(mesh, start, end, mask) {
    const { i, v } = mesh;
    for (let j = start; j < end; j += 3) {
      for (let k = 0; k < 3; k++) {
        const a = i[j + k] * 7;
        from[k * 3] = v[a];
        from[k * 3 + 1] = v[a + 1];
        from[k * 3 + 2] = v[a + 2];
      }
      let size = 9;
      for (let bit = 1, k = 0; size && bit <= mask; bit <<= 1, k += 4) {
        if (!(mask & bit)) continue;
        let n = 0;
        const a = local[k],
          b = local[k + 1],
          c = local[k + 2],
          d = local[k + 3];
        let l = size - 3;
        let u = a * from[l] + b * from[l + 1] + c * from[l + 2] + d;
        for (let m = 0; m < size; m += 3) {
          const f = a * from[m] + b * from[m + 1] + c * from[m + 2] + d;
          if (u >= 0 !== f >= 0) {
            const t = u / (u - f);
            for (let axis = 0; axis < 3; axis++) to[n++] = from[l + axis] + (from[m + axis] - from[l + axis]) * t;
          }
          if (f >= 0) {
            to[n++] = from[m];
            to[n++] = from[m + 1];
            to[n++] = from[m + 2];
          }
          u = f;
          l = m;
        }
        const swap = from;
        from = to;
        to = swap;
        size = n;
      }
      if (size) return true;
    }
    return false;
  }
  function hits(mesh, t, mask) {
    for (let k = 0, bit = 1; bit <= mask; k += 4, bit <<= 1) {
      if (!(mask & bit)) continue;
      const a = local[k],
        b = local[k + 1],
        c = local[k + 2],
        d = local[k + 3];
      if (a * (a < 0 ? t.loX : t.hiX) + b * (b < 0 ? t.loY : t.hiY) + c * (c < 0 ? t.loZ : t.hiZ) + d < 0)
        return false;
      if (a * (a < 0 ? t.hiX : t.loX) + b * (b < 0 ? t.hiY : t.loY) + c * (c < 0 ? t.hiZ : t.loZ) + d >= 0)
        mask ^= bit;
    }
    if (!mask) return true;
    return t.left ? hits(mesh, t.left, mask) || hits(mesh, t.right, mask) : clipped(mesh, t.start, t.end, mask);
  }
  function part(key, x, z, rot) {
    const mesh = bounds(key),
      sn = Math.sin(rot),
      cs = Math.cos(rot);
    for (let k = 0; k < 24; k += 4) {
      local[k] = world[k] * cs - world[k + 2] * sn;
      local[k + 1] = world[k + 1];
      local[k + 2] = world[k] * sn + world[k + 2] * cs;
      local[k + 3] = world[k + 3] + world[k] * x + world[k + 2] * z;
    }
    return hits(mesh, mesh.root, 63);
  }
  function visible(h, x = h.x, z = h.z, heading = h.heading, face = h.face) {
    return part('smallpose' + h.pose, x, z, heading) || part('smallhead' + h.expression, x, z, face);
  }
  return { setCamera, visible };
}
