import { createSpace } from './space.js';
import { createNavigation } from './navigation.js';
import { gateShape, doorShape } from './shapes.js';
import { PLAYER, REACH, horizontal, randomStream } from './tuning.js';

// Reach is horizontal, but the hand must have a clear segment from eye
// height. Trim only the last few millimetres at a flush-mounted mechanism.
export function reachable(space, eye, site, moving, ignore) {
  const d = horizontal(eye, site);
  if (d > REACH.use || Math.abs(eye.y - site.y) > 1.85) return false;
  // The bell target lies on the rope's axis; reach its facing surface.
  const inset = site.type === 'bell' ? 0.05 / Math.max(0.05, d) : 0.009;
  const end = {
    x: site.x + (eye.x - site.x) * inset,
    y: site.y + (eye.y - site.y) * inset,
    z: site.z + (eye.z - site.z) * inset,
  };
  return !space.hit(eye, end, true, ignore, moving);
}

const proven = new WeakMap();
const before = {
  key: [], gear: ['key'], lever: ['key'], shard: ['key', 'lever'], altar: ['key', 'lever'],
  dial: ['key', 'lever', 'altar'], exit: ['key', 'lever', 'altar', 'dial'],
};

// Flood before each dependency, not just after unlocking everything. Each
// approved fragment can be reached without touching either final lock or
// knowing the optional secret passages. Cache the proof for this exact map.
export function verifySites(map) {
  if (proven.has(map)) return proven.get(map);
  const space = createSpace(map), nav = createNavigation(map, space);
  const spawn = space.ground({ ...map.spawn }, PLAYER);
  const groups = Array.from({ length: 5 }, () => []);
  const approaches = new Map(), missing = [], invalid = [];
  let stage = null, moving = [], field = {};
  for (const [type, opened] of Object.entries(before)) {
    if (stage !== opened.length) {
      stage = opened.length;
      const doors = (map.doors || []).map(d => ({ ...d, locked: !!d.lock && !opened.includes(d.lock) }));
      const gates = (map.gates || []).map(g => ({ ...g, progress: Number(opened.includes(g.lock)) }));
      moving = [
        ...doors.filter(o => o.locked).map(d => doorShape(d)),
        ...gates.map(g => gateShape(g)),
      ];
      nav.refresh(doors, gates);
      nav.flood(nav.cell(spawn), field);
    }
    const choices = map.sites.filter(q => q.type === type);
    if (!choices.length) missing.push(type);
    for (const q of choices) {
      let best = Infinity, point = null;
      nav.region(q.x, q.z, REACH.use, REACH.use, p => {
        if (field.dist[p.id] < 0) return;
        const gap = horizontal(p, q);
        if (type === 'exit' && gap >= REACH.exit) return;
        const cost = Math.abs(gap - 1.1) + Math.abs(q.y - p.y - 1) * 0.25;
        if (cost >= best || gap < 0.1 ||
            !reachable(space, { x: p.x, y: p.y + PLAYER.eye, z: p.z }, q, moving)) return;
        point = p;
        best = cost;
      });
      if (point) {
        approaches.set(q.id, point);
        if (type === 'shard') groups[q.group].push(q);
      } else {
        invalid.push(q.id);
        if (type !== 'shard') missing.push(q.id);
      }
    }
  }
  for (let i = 0; i < groups.length; i++) if (!groups[i].length) missing.push('shard group ' + i);
  const result = { groups, approaches, invalid, missing };
  proven.set(map, result);
  return result;
}

export function placeSites(map, seed, level) {
  const { groups, approaches, missing } = verifySites(map);
  if (missing.length) throw Error('Unreachable ritual sites: ' + missing.join(', '));
  const random = randomStream(seed ^ 0x34d278af);
  const chosen = new Set();
  for (const group of groups) {
    const weights = group.map(q => {
      const risk = q.risk || 0;
      return level === 'nightmare' ? 4 ** risk : level === 'easy' ? 0.45 ** risk : 1;
    });
    let draw = random() * weights.reduce((sum, w) => sum + w, 0);
    let index = 0;
    while (index < group.length - 1 && (draw -= weights[index]) >= 0) index++;
    const site = group[index];
    if (!approaches.has(site.id)) throw Error('Missing approach to ' + site.id);
    chosen.add(site);
  }
  return map.sites
    .filter(q => q.type !== 'shard' || chosen.has(q))
    .map(q => ({ ...q, taken: false }));
}
