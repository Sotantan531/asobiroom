// Compose a single culled frame for both the WebGL and software paths.
import { gate, levels, walls, originalHedges } from './layout.js?v=20261220';
import { plates, trapPhase } from './traps.js?v=20261220';
import { FOCAL, NEAR, FAR } from './vision.js?v=20261220';
import { stone } from './stone.js?v=20261220';
import { garden } from './garden.js?v=20261220';
import { relics, trapMeshes, gateHalf, gateZ } from './relics.js?v=20261220';
import { materials } from './materials.js?v=20261220';

export function coverFrame(aspect) {
  const tall = aspect < 0.92,
    yaw = -0.42,
    dist = tall ? 1.33 : 0.99;
  const eye = tall ? 1.292 : 1.47;
  const shift = ((tall ? 0.025 : 0.231) * 2 * dist * aspect) / FOCAL;
  const sn = Math.sin(yaw),
    cs = Math.cos(yaw),
    x = 22.59,
    z = 18.71;
  const actor = {
    x: x + sn * dist + cs * shift,
    z: z + cs * dist - sn * shift,
    heading: yaw + 0.34,
    face: yaw + (tall ? 0.21 : 0.52),
    pose: 0,
    expression: 0,
  };
  return {
    pos: [x, eye, z],
    pitch: tall ? 0.109 : 0.14,
    yaw,
    time: 0,
    actors: [actor],
    fog: 12,
    portrait: true,
    cover: true,
  };
}
export function scareFrame(t, shake) {
  const rush = 0.24 + 0.94 * Math.exp(-t * 10),
    x = 15.5 + Math.sin(t * 70) * 0.03 * Math.exp(-t * 5) * shake;
  return {
    pos: [x, 1.76, 6 - rush - 0.15],
    yaw: 0,
    pitch: -0.025,
    fog: 12,
    time: t,
    studio: true,
    portrait: true,
    actors: [{ x: 15.5, z: 6, heading: 0, pose: 2, face: 0, expression: 2, jumpscare: true }],
  };
}
export function playFrame(g) {
  return {
    ...g.camera,
    yaw: g.angle,
    time: g.clock,
    actors: g.hunters,
    items: g.switches,
    detector: g.detector,
    unlocked: g.unlocked,
    unlockedAt: g.unlockedAt,
    fog: levels[g.level].fog,
  };
}

export function lens(frame, aspect) {
  const { pos, yaw, pitch } = frame,
    sn = Math.sin(yaw),
    cs = Math.cos(yaw),
    st = Math.sin(pitch),
    ct = Math.cos(pitch);
  const tx = aspect / FOCAL,
    ty = 1 / FOCAL,
    range = frame.fog * 2.58;
  // Conservative AABB projection. Reject entire chunks before uploading.
  function seen(x, y, z, w, h, d, limit = range) {
    const dx = x - pos[0],
      dz = z - pos[2],
      dy = y - pos[1];
    if (Math.abs(dx) > w + limit || Math.abs(dz) > d + limit) return false;
    const f = dx * sn + dz * cs,
      front = f * ct + dy * st;
    const r = Math.abs(sn) * w + Math.abs(cs) * d,
      dr = r * ct + h * Math.abs(st);
    if (front + dr < NEAR || front - dr > FAR) return false;
    if (Math.abs(dx * cs - dz * sn) > (front + dr) * tx + Math.abs(cs) * w + Math.abs(sn) * d) return false;
    return Math.abs(dy * ct - f * st) <= (front + dr) * ty + h * ct + r * Math.abs(st);
  }
  function project(x, y, z) {
    const dx = x - pos[0],
      dz = z - pos[2],
      dy = y - pos[1],
      f = dx * sn + dz * cs,
      depth = f * ct + dy * st;
    if (depth < NEAR || depth > FAR) return null;
    return {
      x: 0.5 + ((dx * cs - dz * sn) * 0.5) / (depth * tx),
      y: 0.5 - ((dy * ct - f * st) * 0.5) / (depth * ty),
      depth,
    };
  }
  return { sn, cs, st, ct, tx, ty, seen, project, range };
}
// For a convex opaque core, the shadow cast from one point is convex too.
// Reject only if *all four* corners cross the same solid hedge early enough
// that even the top of the target is below the clipped shoulder. This never
// participates in hunter logic. A gap between two hedges stays visible.
const cores = walls
  .slice(0, originalHedges.length)
  .map(([x, z, X, Z]) => ({ a: x + 0.046, b: z + 0.046, c: X - 0.046, d: Z - 0.046 }));
export function occlusion(pos) {
  const x = pos[0],
    z = pos[2];
  const close = cores.filter((t) => Math.max(t.a - x, x - t.c, t.b - z, z - t.d) < 6.5);
  function shadow(t, dx, dz, limit) {
    let start = 0,
      end = limit;
    if (Math.abs(dx) < 1e-9) {
      if (x <= t.a || x >= t.c) return false;
    } else {
      const l = (t.a - x) / dx,
        r = (t.c - x) / dx;
      start = Math.max(start, Math.min(l, r));
      end = Math.min(end, Math.max(l, r));
    }
    if (Math.abs(dz) < 1e-9) {
      if (z <= t.b || z >= t.d) return false;
    } else {
      const l = (t.b - z) / dz,
        r = (t.d - z) / dz;
      start = Math.max(start, Math.min(l, r));
      end = Math.min(end, Math.max(l, r));
    }
    return end > start + 0.00001;
  }
  return function hidden(u, v, w, d, top) {
    if (pos[1] >= 1.41 || pos[1] < 0.2) return false;
    const limit = top <= 1.415 ? 0.996 : (1.415 - pos[1]) / (top - pos[1]);
    const a = u - w - x,
      b = v - d - z,
      c = u + w - x,
      e = v + d - z;
    for (const t of close) {
      if (shadow(t, a, b, limit) && shadow(t, c, e, limit) && shadow(t, a, e, limit) && shadow(t, c, b, limit))
        return true;
    }
    return false;
  };
}

export function scenery() {
  const park = garden(),
    parts = relics(),
    traps = plates.map(trapMeshes);
  const maps = materials(park.lamps);
  const visible = [];
  function paint(frame, camera, draw) {
    const { actors, portrait, cover, studio, time, items, detector, unlocked, unlockedAt } = frame;
    const { seen } = camera;
    const hidden = studio ? null : occlusion(frame.pos);
    if (!studio) {
      visible.length = 0;
      for (const chunk of park.walls) {
        if (!seen(chunk.x, chunk.y, chunk.z, chunk.w, chunk.h, chunk.d)) continue;
        if (hidden(chunk.x, chunk.z, chunk.w, chunk.d, chunk.y + chunk.h)) continue;
        chunk.depth = (chunk.x - frame.pos[0]) ** 2 + (chunk.z - frame.pos[2]) ** 2;
        visible.push(chunk);
      }
      visible.sort((a, b) => a.depth - b.depth);
      for (const c of visible) draw(c.mesh);
      draw(park.floor);
      for (const c of park.detail) {
        if (
          seen(c.x, c.y, c.z, c.w, c.h, c.d, Math.min(10, camera.range)) &&
          !hidden(c.x, c.z, c.w, c.d, c.y + c.h)
        )
          draw(c.mesh);
      }
      if (seen(gate.x, 1, gateZ, 1.08, 1.6, 1.05)) {
        const t = unlocked ? Math.min(1, Math.max(0, (time - unlockedAt) / 1.1)) : 0;
        const open = t * t * (3 - 2 * t) * 1.38;
        draw(parts.left, gate.x - gateHalf, 0, gateZ, open);
        draw(parts.right, gate.x + gateHalf, 0, gateZ, -open);
        if (!unlocked) draw(parts.lock, gate.x, 0, gateZ);
      }
      if (!cover) {
        for (let k = 0; k < plates.length; k++) {
          const p = plates[k],
            { x, z } = p;
          if (
            !seen(x, 0.4, z, p.halfX, 0.44, p.halfZ, 12) ||
            Math.hypot(x - frame.pos[0], z - frame.pos[2]) > 12 ||
            hidden(x, z, p.halfX, p.halfZ, 0.84)
          )
            continue;
          const phase = trapPhase(p, time);
          draw(traps[k][0], x, 0, z, 0, 1, Number(phase.warning || phase.dangerous));
          if (phase.height > 0) draw(traps[k][1], x, (phase.height - 1) * 0.79, z);
        }
        if (
          detector?.status === 'ground' &&
          seen(detector.x, 0.42, detector.z, 0.24, 0.53, 0.24) &&
          !hidden(detector.x, detector.z, 0.27, 0.27, 0.93)
        ) {
          draw(parts.detector, detector.x, 0, detector.z, 0.26);
        }
        for (const s of items) {
          if (s.on || !seen(s.x, 0.42, s.z, 0.2, 0.37, 0.2) || hidden(s.x, s.z, 0.2, 0.2, 0.8)) continue;
          draw(parts.shard, s.x, 0.426 + Math.sin(time * 2.59 + s.x) * 0.033, s.z, time * 1.29 + s.z);
        }
      }
    }
    for (const s of actors) {
      if (!portrait && (!seen(s.x, 0.56, s.z, 0.49, 0.65, 0.49, FAR) || hidden(s.x, s.z, 0.49, 0.49, 1.21)))
        continue;
      const elapsed = time - s.frozenAt,
        freeze = elapsed >= 0 && elapsed < 0.43 ? elapsed / 0.43 : 1;
      draw(stone((portrait ? 'pose' : 'smallpose') + s.pose), s.x, 0, s.z, s.heading, freeze);
      draw(
        stone(s.jumpscare ? 'scarehead' : (portrait ? 'head' : 'smallhead') + s.expression),
        s.x,
        0,
        s.z,
        s.face,
        freeze,
      );
    }
  }
  const groups = [park.walls.filter((c) => c.mesh.solid), park.walls.filter((c) => !c.mesh.solid), park.detail];
  return { maps, paint, groups, lamps: park.lamps };
}
