import { overlaps, shape } from './shapes.js';
import { terrain, heightAt, connects, materialAt } from './terrain.js';
import { neighborhood, rayIndex, trace } from './spatial.js';

const worlds = new WeakMap();
export function staticWorld(map, order) {
  if (worlds.has(map)) return worlds.get(map);
  const { surfaces, slabs } = terrain(map);
  const bodies = [...(map.boxes || []), ...(map.cylinders || [])].map(shape).concat(slabs);
  const bins = neighborhood(surfaces, bodies);
  const nodes = rayIndex(bodies,order);
  const world = { surfaces, bins, nodes };
  worlds.set(map, world);
  return world;
}

function touches(objects, x, y, z, r, h, out, ignore) {
  for (const o of objects)
    if (o !== ignore && overlaps(o, x, y, z, r, h, out)) return o;
  return null;
}

export function copyPosition(to, from) {
  to.x = from.x;
  to.y = from.y;
  to.z = from.z;
  to.floor = from.floor;
  return to;
}

export function createSpace(map, dynamic = []) {
  const { bins, surfaces, nodes } = staticWorld(map);
  const contact = { x: 0, z: 0 }, trial = {}, tmp = {};
  function collision(x, y, z, profile, out, moving = dynamic, ignore) {
    const { r, height } = profile;
    return touches(bins.at(x, z).bodies, x, y, z, r, height, out, ignore) ||
      (moving && touches(moving, x, y, z, r, height, out, ignore));
  }
  function describe(p) {
    const floor = surfaces[p.floor];
    p.room = floor.room;
    p.material = materialAt(map, p, floor);
    return p;
  }
  function ground(p, profile) {
    let best = Infinity, found = -1, y;
    for (const s of bins.at(p.x, p.z).floors) {
      const nextY = heightAt(s, p.x, p.z, profile.r);
      const cost = Math.abs(nextY - p.y);
      if (cost < best) {
        best = cost;
        found = s.id;
        y = nextY;
      }
    }
    if (best > 0.25 || collision(p.x, y, p.z, profile))
      throw Error('No clearance at (' + [p.x, p.y, p.z].join(', ') + ')');
    p.floor = found;
    p.y = y;
    return describe(p);
  }
  function support(p, x, z, r, out) {
    const prev = surfaces[p.floor];
    const gap = Math.hypot(x - p.x, z - p.z);
    let best = Infinity, found = -1, y;
    for (const f of bins.at(x, z).floors) {
      const nextY = heightAt(f, x, z, r);
      if (!Number.isFinite(nextY) || !connects(prev, f, p.y, nextY, gap)) continue;
      const cost = Math.abs(nextY - p.y) + (f.kind === 'floor' ? 0.4 : 0) + (prev === f ? 0 : 0.01);
      if (cost < best) {
        best = cost;
        found = f.id;
        y = nextY;
      }
    }
    if (found < 0) return false;
    out.x = x;
    out.y = y;
    out.z = z;
    out.floor = found;
    return true;
  }
  function project(p, dx, dz, profile, out, moving, slide) {
    const limit = dx * dx + dz * dz;
    let x = p.x + dx, z = p.z + dz;
    for (let i = 0; i <= (slide ? 3 : 0); i++) {
      if (!support(p, x, z, profile.r, out)) return false;
      const hit = collision(x, out.y, z, profile, contact, moving);
      if (!hit) return true;
      x += contact.x;
      z += contact.z;
      // A secondary contact can slide along a wall, never grant free travel.
      const u = x - p.x, v = z - p.z;
      if (u * dx + v * dz < 0) return false;
      if (u*u + v*v > limit + 1e-8) {
        // The rounded side of a first step turns into a vertical face
        // within a stride. Shorten and recheck the new contact against
        // the current budget, including at that change of tangent.
        if (hit.surface?.kind !== 'ramp') return false;
        const k = Math.sqrt(limit / (u*u + v*v));
        x = p.x + k*u;
        z = p.z + k*v;
      }
    }
    return false;
  }
  // Cap substeps far below a capsule radius, including at the fastest dash.
  // For walking diagonally along a stair, keep the tangential component
  // instead of stopping when a shoulder meets the outside of the rail.
  function move(p, dx, dz, profile) {
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.06));
    dx /= count;
    dz /= count;
    for (let i = 0; i < count; i++) {
      if (!project(p, dx, dz, profile, trial, dynamic, true)) {
        const prev = surfaces[p.floor];
        let tx, tz;
        if (prev.kind === 'ramp') {
          const v = dx * prev.ax + dz * prev.az;
          tx = v * prev.ax;
          tz = v * prev.az;
        } else if (prev.kind === 'spiral') {
          const nx = p.x - prev.x, nz = p.z - prev.z;
          const v = (dx * nx + dz * nz) / (nx * nx + nz * nz);
          tx = dx - nx * v;
          tz = dz - nz * v;
        } else {
          tx = Math.abs(dx) > Math.abs(dz) ? dx : 0;
          tz = tx ? 0 : dz;
        }
        if (!project(p, tx, tz, profile, trial, dynamic, true) &&
            !project(p, dx - tx, dz - tz, profile, trial, dynamic, true)) break;
      }
      copyPosition(p, trial);
    }
    return describe(p);
  }
  // Straight string-pulling and path attachment. Sampling the support
  // throughout prevents a shortcut across the nave void or a stairwell.
  function clear(a, b, profile, moving = dynamic) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.13));
    copyPosition(tmp, a);
    for (let j = 1; j <= n; j++) {
      if (!support(tmp, a.x + dx * j / n, a.z + dz * j / n, profile.r, trial) ||
          collision(trial.x, trial.y, trial.z, profile, null, moving)) return false;
      copyPosition(tmp, trial);
    }
    return Math.abs(tmp.y - b.y) < 0.08;
  }
  return {
    bins, surfaces, dynamic, ground, describe, collision, support, move, clear,
    probe: (p, dx, dz, profile, out) => project(p, dx, dz, profile, out, dynamic, false),
    hit: (a, b, solid = false, ignore, moving = dynamic) => trace(nodes, moving, a, b, solid, ignore),
    occluders: (a, b, w, h, d, out) => trace(nodes, dynamic, a, b, false, null, out, w, h, d),
  };
}
