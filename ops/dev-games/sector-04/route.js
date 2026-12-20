// Coordinates, velocities and seconds are shared by the ward and controller.
// The 4 × 4 m refuges are NOT additional walls or circles of invulnerability.
export const rooms = Array.from({ length: 10 }, (_, i) => ({ left: i % 2 === 0, z: 4 + i * 11, index: i + 1 }));
export const configs = {
  easy: { cut: 6, dark: 4, speed: 5.2, enemies: 2, glitch: 0.12 },
  normal: { cut: 4.5, dark: 6, speed: 7.5, enemies: 3, glitch: 0.32 },
  hard: { cut: 3, dark: 8, speed: 10.5, enemies: 4, glitch: 0.55 },
};
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const pad = (value) => String(value).padStart(2, '0');
export const isHall = (x, z) => x >= 5 && x < 10 && z >= 1 && z < 112;
export const refuge = (x, z) => {
  const room = rooms[Math.floor((z - 4) / 11)];
  return room && z < room.z + 4 && (room.left ? x >= 1 && x < 5 : x >= 10 && x < 14) ? room : null;
};
export const open = (x, z) => isHall(x, z) || !!refuge(x, z);
export const exit = (x, z) => Math.floor(x) === 7 && Math.floor(z) === 110;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const delta = (t) => Math.atan2(Math.sin(t), Math.cos(t));
const cells = [];
for (let z = 1; z < 112; z++) for (let x = 5; x < 10; x++) cells.push({ x: x + 0.5, z: z + 0.5 });
function fits(x, z) {
  return (
    open(x - 0.19, z - 0.19) && open(x - 0.19, z + 0.19) && open(x + 0.19, z - 0.19) && open(x + 0.19, z + 0.19)
  );
}

export function createCycle(start, cfg, random) {
  const cut = cfg.cut + random() * 2 - 1,
    dark = cfg.dark + random() * 2 - 1;
  const flash = random() < cfg.glitch;
  const events = [];
  let cursor = 0;
  while (cursor < 2) {
    const duration = 0.07 + random() * 0.23;
    events.push({ at: cursor, end: cursor + duration, level: random() < 0.55 ? 0.03 : 0.22 + random() * 0.45 });
    cursor += duration + 0.08 + random() * 0.26;
  }
  return { start, cut, dark, flash, at: cut + dark * 0.58, events };
}
export function energy(cycle, t) {
  const at = t - cycle.start;
  const dark = at >= cycle.cut;
  const warn = at - (cycle.cut - 2);
  const index = warn >= 0 && !dark ? cycle.events.findIndex((event) => warn >= event.at && warn < event.end) : -1;
  const fake = dark && cycle.flash && at >= cycle.at && at < cycle.at + 0.24;
  const power = dark ? (fake ? 0.88 : 0) : index >= 0 ? cycle.events[index].level : 1;
  return { dark, warning: warn >= 0 && !dark, fake, flicker: index, power };
}

// A compass rotates the view only. It never moves the player or checks
// future enemy spawns. A dark corridor points back to the closest shelter.
const door = (r, z) => ({
  x: r.left ? 4.64 : 10.36,
  z: clamp(z, r.z + 0.37, r.z + 3.63),
  name: pad(r.index) + ' 安全室',
  room: r.index,
});
export function direction(g) {
  const { player: p, room: r } = g;
  if (r) {
    const edge = r.left ? 5.65 : 9.35;
    return { x: edge, z: clamp(p.z + 0.42, r.z + 0.48, r.z + 3.5), name: '廊下へ', room: 0 };
  }
  const end = { x: 7.5, z: 110.5, name: '出口', room: 11 };
  if (p.z >= 107) return end;
  if (!g.power.dark) {
    const target = rooms.find((a) => a.z + 3.58 > p.z && a.index > g.lastRoom);
    if (!target) return end;
    return door(target, p.z + 0.86);
  }
  let target = end;
  for (const room of rooms) {
    const next = door(room, p.z);
    if (dist(next, p) < dist(target, p)) target = next;
  }
  return target;
}
export function steering(g, target = direction(g)) {
  return delta(Math.atan2(g.player.x - target.x, g.player.z - target.z) - g.yaw);
}

// Timestep supplied by the driver. This module is deterministic given the
// input stream and a random source. Presentation does not consume this RNG.
export function mission(level, emit = () => {}, random = Math.random) {
  const cfg = configs[level];
  const p = { x: 3.5, z: 5.5 };
  const g = {
    level,
    cfg,
    player: p,
    yaw: Math.PI,
    pitch: 0,
    energy: 1,
    time: 0,
    walk: 0,
    room: refuge(p.x, p.z),
    lastRoom: 1,
    visited: new Set([1]),
    end: null,
    attacker: 0,
    enemies: [],
    danger: Infinity,
    nearest: 0,
    cuts: 0,
    escapes: 0,
    nearAt: -10,
    enterAt: -10,
    doorAt: -10,
    cycle: null,
    power: null,
    moving: false,
    furthest: p.z,
    turn: 0,
    depth: 0,
  };
  function spawn() {
    const pool = cells.filter((cell) => dist(cell, p) > 7);
    g.enemies = [];
    for (let i = 0; i < cfg.enemies && pool.length; i++) {
      const [q] = pool.splice(Math.floor(random() * pool.length), 1);
      g.enemies.push({ ...q });
    }
  }
  spawn();
  g.cycle = createCycle(0, cfg, random);
  g.power = energy(g.cycle, 0);

  function closeCall() {
    if (g.time - g.nearAt < 1) return;
    g.escapes++;
    g.nearAt = g.time;
    emit('save', g);
  }
  function lights() {
    const old = g.power;
    while (g.time >= g.cycle.start + g.cycle.cut + g.cycle.dark)
      g.cycle = createCycle(g.cycle.start + g.cycle.cut + g.cycle.dark, cfg, random);
    const power = (g.power = energy(g.cycle, g.time));
    if (power.flicker !== -1 && old.flicker !== power.flicker) emit('flicker', g);
    if (!old.warning && power.warning) emit('warning', g);
    if (old.dark !== power.dark) {
      if (power.dark) {
        g.cuts++;
        spawn();
        emit('cut', g);
      } else emit('return', g);
    }
    if (!old.fake && power.fake) emit('fake', g);
    return power.dark && !old.dark;
  }
  function chase(dt) {
    g.danger = Infinity;
    if (!g.power.dark) return;
    for (let i = 0; i < g.enemies.length; i++) {
      const e = g.enemies[i];
      if (!g.room) {
        const dx = p.x - e.x,
          dz = p.z - e.z,
          d = Math.hypot(dx, dz),
          step = Math.min(d, dt * cfg.speed);
        if (d > 0.001) {
          e.x += (dx / d) * step;
          e.z += (dz / d) * step;
        }
      }
      const gap = dist(p, e);
      if (gap < g.danger) {
        g.nearest = i;
        g.danger = gap;
      }
      if (!g.room && gap < 0.48) {
        g.attacker = i;
        g.end = 'caught';
        break;
      }
    }
  }
  function tick(dt, f = 0, s = 0, turn = 0) {
    if (g.end) return;
    g.time += dt;
    const cut = lights();
    g.yaw += turn * dt * 2;
    const moving = (g.moving = Math.hypot(f, s) > 0.12);
    const energy = (g.energy = clamp(g.energy + dt * (moving ? -0.035 : 0.24)));
    const v = (dt * (1.65 + 0.65 * Math.min(1, energy * 1.25))) / Math.max(1, Math.hypot(f, s));
    const dx = (-Math.sin(g.yaw) * f + Math.cos(g.yaw) * s) * v;
    const dz = (-Math.cos(g.yaw) * f - Math.sin(g.yaw) * s) * v;
    const x = p.x,
      z = p.z;
    if (fits(p.x + dx, p.z)) p.x += dx;
    if (fits(p.x, p.z + dz)) p.z += dz;
    g.walk += Math.hypot(x - p.x, z - p.z);
    g.furthest = Math.max(g.furthest, p.z);
    const previous = g.room;
    g.room = refuge(p.x, p.z);
    const gap = g.danger;
    chase(dt);
    if (previous !== g.room) {
      g.doorAt = g.time;
      if (g.room) {
        g.lastRoom = g.room.index;
        g.enterAt = g.time;
        const first = !g.visited.has(g.lastRoom);
        g.visited.add(g.lastRoom);
        if (g.power.dark && gap < 3.2) closeCall();
        else emit(first ? 'newRoom' : 'enter', g);
      } else emit('leave', g);
    }
    if (cut && g.room && g.time - g.enterAt <= 0.48) closeCall();
    if (exit(p.x, p.z)) g.end = 'clear';
    if (g.end) emit(g.end, g);
  }
  return Object.assign(g, { tick });
}
