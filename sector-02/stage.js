// A snapshot contains only what the player is entitled to see. The camera,
// overlays, worker and audio never receive a hidden enemy transform.
import { Forms, frame, point, clamp, smooth, mix, MAT } from './forms.js?v=20261220';
import { lens } from './lens.js?v=20261220';
import { house } from './manor.js?v=20261220';
import { drive, moon } from './drive.js?v=20261220';
import { head } from './hollow.js?v=20261220b';
import { wardrobe } from './wardrobe.js?v=20261220';
import { actor } from './motion.js?v=20261220';
import { FLASH_TIME } from './rules.js?v=20261220';

export function snapshot(s, yaw, motion, aspect) {
  const f = { eye: [0, 1.68, 2.5], pitch: -0.037, yaw, fov: 73, progress: 0, flash: 0 };
  if (s.phase === 'menu') {
    const tall = aspect < 0.97;
    f.portrait = true;
    f.yaw = 0;
    f.pitch = tall ? 0.006 : -0.098;
    f.eye[1] = tall ? 1.925 : 1.79;
    f.shift = tall ? 0.075 : 0.134;
    f.rise = tall ? -0.197 : 0.047;
    f.fov = tall ? 62 : 58;
    f.model = {
      distance: tall ? 2.6 : 2.54,
      side: 1,
      poster: true,
      reach: 0.18,
      offset: tall ? 0.18 : Math.min(0.59, aspect * 0.267),
    };
    return f;
  }
  if (s.phase === 'scare') {
    // The head moves with the shoulders. Keep its eyes inside the narrow
    // portrait frustum through the full rush and the recoil.
    const age = Math.max(0, s.scare - 0.0001),
      rush = Math.exp(-age * 10);
    const shake = Math.exp(-age * 5) * 0.03 * motion;
    const zoom = mix(1.16, 1.033, clamp((aspect - 0.5) * 1.5));
    f.eye = [Math.sin(age * 70) * shake, 2.061 + Math.cos(age * 83) * shake, 2.5];
    f.pitch = -0.025;
    f.yaw = 0;
    f.attack = 1 - 0.58 * rush;
    f.flash = 0.37 + 0.12 * rush;
    f.model = { distance: zoom + rush * 0.94, attack: f.attack };
    return f;
  }
  if (s.phase === 'escape' || (s.phase === 'end' && s.success)) {
    const t = clamp(s.escape / 5.5),
      walk = clamp((t - 0.28) / 0.72),
      move = smooth(walk);
    f.exit = true;
    f.pitch += 0.084 * move;
    f.yaw = 0;
    f.eye = [0, 1.68 + Math.sin(walk * 32) * 0.035 * motion, 2.5 - 9 * move];
    f.open = smooth(t / 0.3) * 1.9;
    f.skylight = smooth(t / 0.257);
    return f;
  }
  if (s.phase === 'end') {
    f.yaw = 0;
    return f;
  }
  f.progress = yaw === 0 ? 0 : s.progress;
  if (s.look === 0) return f;
  const flash = s.flashSide === s.look && s.flashTime > 0.06;
  const e = s.enemies[0],
    back = e?.retreat;
  if (flash) f.flash = 0.32 + 0.72 * smooth((s.flashTime - 0.06) / (FLASH_TIME - 0.06));
  if (e?.side === s.look && (flash || back)) {
    f.model = {
      distance: back ? back.from : e.reveal,
      side: s.look,
      age: back?.age || 0,
      travel: back ? back.to - back.from : 4,
      shake: motion,
    };
    // Preserve a short, continuous trail of light as it runs away.
    if (back) f.flash = Math.max(f.flash, 0.35 * (1 - smooth((back.age - 0.41) / 1.24)));
  }
  return f;
}

export function assets() {
  const seam = new Forms();
  seam.box([0, 0.505, 0], [0.014, 1, 0.033], MAT.glow, 0xd9c7ff);
  return {
    hall: house(),
    road: drive(),
    seam: seam.build(),
    body: { close: head(true), far: head(false), ...wardrobe() },
  };
}

export function stage(set, f, aspect) {
  const c = lens(f, aspect),
    objects = [],
    lights = [];
  const { hall, road } = set;
  const projected = { lights, night: !f.exit, cover: !!f.portrait };
  if (f.model) {
    const { distance, side, poster, attack } = f.model;
    // On the archive plate the figure stands just to one side of the
    // real locked door. Its hallway position is never used for the title.
    const base = poster
      ? frame([f.model.offset ?? 0, 0, 2.5 - distance], -0.073)
      : attack
        ? frame([-0.061, 0, 2.5 - distance])
        : frame([side * distance, 0, 2.5], (-side * Math.PI) / 2);
    const rig = actor(objects, set.body, base, { ...f.model, direction: attack ? 1 : -side }, poster || !!attack);
    projected.face = c.project(point(base, rig.head.slice(9)));
    if (!poster && !attack) f.feet = rig.feet.map((a) => point(base, a.p));
  }
  if (!f.attack) {
    const turn = f.open || 0;
    const panel = frame([-0.82, 0, -1.49], turn);
    const box = [0.87 * Math.abs(Math.cos(turn)) + 0.308, 1.14, 0.87 * Math.abs(Math.sin(turn)) + 0.308];
    if (c.sees(point(panel, [0.82, 1.107, 0]), box)) {
      objects.push({ mesh: hall.door, matrix: panel });
      if (!f.portrait && !f.exit && f.yaw === 0) {
        projected.seam = [c.project([0.804, 0.008, -1.353]), c.project([0.804, 2.15, -1.353])];
      }
      if (f.progress > 0) {
        const line = frame([0.804, 0.008, -1.353]);
        line[4] = 2.14 * (0.15 + 0.85 * clamp(f.progress / 100));
        objects.push({ mesh: set.seam, matrix: line });
        projected.key = c.project(point(line, [0, 1, 0]));
      }
    }
    for (const item of hall.groups) if (c.sees(item.center, item.extent)) objects.push({ mesh: item.mesh });
    for (const p of hall.lamps) {
      const q = c.project(p);
      if (q && q.x > -0.1 && q.x < 1.1 && q.y > -0.1 && q.y < 1.1) lights.push(q);
    }
    if (f.exit) {
      for (const item of road.groups) if (c.sees(item.center, item.extent)) objects.push({ mesh: item.mesh });
      for (const p of road.lamps) {
        const q = c.project(p);
        if (!q) continue;
        // Reveal the lamps through the opening only, from right to left.
        const u = Math.max(0, (f.eye[2] + 1.49) / (f.eye[2] - p[2]));
        const edge = point(panel, [1.64, 0, 0]);
        const limit = (edge[0] * (f.eye[2] + 1.49)) / Math.max(0.01, f.eye[2] - edge[2]);
        if (u === 0 || u * p[0] > limit) lights.push(q);
      }
      if (f.eye[2] < -0.04) projected.moon = c.project(moon);
    }
  }
  return { frame: { ...f, objects }, camera: c, projected };
}
