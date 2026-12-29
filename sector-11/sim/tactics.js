import { LEVELS, NAV, MECHANISM, distance, horizontal, randomStream } from './tuning.js';

// As in sector 01, assign the lead to the shortest *walk*, with hysteresis.
// A viewed pursuer can hand off the hunt without changing its frozen pose.
export function assignRoles(rows, incumbent) {
  const sorted = rows.slice().sort((a, b) => a.score - b.score || a.id - b.id);
  const current = sorted.find(v => v.id === incumbent);
  const lead = current && current.score <= sorted[0].score + 0.55 ? current : sorted[0];
  const support = sorted.filter(row => row !== lead);
  return { lead, flank: support[0], ambush: support[1] };
}

export function tactics(map, s, space, nav, minds) {
  const p = s.player, spec = LEVELS[s.level], random = randomStream(s.seed ^ 0x3b5ea041);
  const anchors = new Set(), crossroads = new Uint8Array(nav.count);
  let field = nav.flood(nav.cell(p, true)), spare = {}, pending = null;
  let fieldAt = 0.25, leader = -1, refresh = true;
  const exit = s.sites.find(q => q.type === 'exit');
  for (const point of [...(map.portals || []), ...s.doors, ...s.sites]) {
    if (point.id === 'postern') continue;
    const y = point.taken == null || point.type === 'record' ? point.y : point.y - 1;
    const id = nav.cell({ x: point.x, y, z: point.z }, true);
    if (id < 0) continue;
    const q = nav.points[id];
    anchors.add(q);
    nav.region(q.x, q.z, 1.2, 1.2, a => {
      if (Math.abs(a.y - q.y) < 1) crossroads[a.id] = 1;
    });
  }
  const routes = [...anchors];
  // The other side of the eastern gate is a real alternative to chasing up
  // the north stair. Send one support through the ossuary when the completed
  // seal sounds. No reservation can override a frozen body or nearby prey.
  const relief = s.gates.find(g => g.id === 'postern');
  const returning = s.gates.find(g => g.id === 'return');
  const approach = returning && { x:returning.x, y:returning.y, z:returning.z + 2.75 };
  const bend = relief && { x:relief.x - 1.84, y:relief.y, z:relief.z };
  const fork = relief && { x:relief.x + 5.18, y:relief.y, z:relief.z - 2.75 };
  let diversion, scout, passed = false;
  function detach(rows, lead) {
    if (!relief || !approach || !s.lever || s.found !== 5 || s.level === 'easy' || passed || scout) return;
    // Compare journey lengths on the current walkable graph over several
    // frames. Estimate from the accessible side, never through a grille.
    diversion ??= nav.beginFlood(nav.cell(approach, true));
    if (!nav.expandFlood(diversion, 7600)) return;
    let best = Infinity;
    for (const row of rows) {
      if (row === lead || row.m.lureUntil > s.time) continue;
      const steps = diversion.dist[nav.cell(row.h,true)];
      if (!(steps >= 0)) continue;
      const score = steps * NAV.step + (row.h.frozen ? 6 : 0);
      if (score < best) { best = score; scout = row.h; }
    }
    diversion = null;
  }
  function detour(row) {
    if (scout !== row.h || passed) return null;
    const { h, gap, path } = row;
    if (s.escape && (h.x > relief.x + 3 || s.time - s.escapeAt > 15.5 ||
        (p.room === 'escape' && path < 8))) {
      passed = true;
      return null;
    }
    if (gap < 5.25 && path < 6) return null;
    if (returning.progress < .8)
      return distance(h, approach) > 1.25 ? approach : null;
    return relief.progress < .8 ? bend : fork;
  }
  function remember(m, seconds) {
    m.last = { x: p.x, y: p.y, z: p.z, dirX: p.dirX, dirZ: p.dirZ };
    m.until = s.time + seconds;
  }
  function noise(kind, source) {
    if (kind === 'bell') {
      const h = s.hunters.slice().sort((a, b) => {
        const cost = h => distance(h, p) + (h.frozen ? 6 : 0);
        return cost(a) - cost(b);
      })[0];
      const m = minds[h.id];
      m.lure = { x: source.x, y: p.y, z: source.z };
      m.lureUntil = s.time + MECHANISM.lure;
      m.stopAt = -1;
    } else if (kind === 'door' && source.by === 'player') {
      for (const h of s.hunters)
        if (distance(h, p) <= Math.min(11, spec.notice * .68)) remember(minds[h.id], spec.memory);
    } else if (kind === 'shard' || kind === 'lever' || kind === 'altar' || kind === 'escape') {
      // The resonating seal gives a location, not a tracking beacon.
      const nearest = s.hunters.reduce((a, b) => distance(a, p) < distance(b, p) ? a : b);
      for (const h of s.hunters) {
        if (h === nearest || distance(h, p) < 15 || kind === 'escape' || kind === 'altar' || s.found === 5)
          remember(minds[h.id], spec.memory + 4);
      }
    } else return;
    refresh = true;
  }
  function awareness(h, m, gap) {
    if (s.escape) {
      m.lureUntil = -1;
      remember(m, spec.memory);
      return;
    }
    // The player can freeze a hand through a distant slit. The statue
    // needs its own clear view of the player to acquire a new pursuit.
    const range = Math.min(28, spec.notice + s.found * 2);
    const sight = gap <= range && !space.hit(
      { x: h.x, y: h.y + 1.71, z: h.z },
      { x: p.x, y: p.y + 1.29, z: p.z },
    );
    if (sight) m.seesAt ??= s.time;
    else m.seesAt = null;
    const recognised = sight && (gap < 6 || m.until >= s.time || s.time - m.seesAt >= spec.observe);
    const foot = p.material === 'carpet' ? 4 : p.material === 'stone' ? 8 : 10;
    const audible = p.speed > 0.2 && gap < (s.fast ? 1.65 : 1) * foot * (sight ? 1 : 0.52);
    if (recognised || audible) remember(m, spec.memory);
  }
  function patrol(h, m) {
    if (m.patrol && s.time < m.returnAt && !nav.blocked[m.patrol.id] && distance(h, m.patrol) > 0.75)
      return m.patrol;
    let best = Infinity, next = null;
    // Keep unalerted hunters wandering through meaningful thresholds in
    // their wing. They share the route graph, never a teleport or spawn.
    const offset = Math.floor(random() * routes.length);
    const rounds = s.found < spec.rounds && map.rounds?.[h.id];
    const recent = m.recent ??= [];
    for (let i = 0; i < routes.length; i++) {
      const q = routes[(i + offset) % routes.length];
      if (nav.blocked[q.id] || field.dist[q.id] < 0 || distance(q, exit) < 4) continue;
      const gap = distance(q, h);
      if (gap < 4.1) continue;
      const detour = rounds && !rounds.includes(space.surfaces[q.floor].room) ? 32 : 0;
      const score = detour + Math.abs(gap - 12) + Math.abs(h.y - q.y) * 2 +
        distance(q, map.hunters[h.id]) * 0.32 + random() * 6 + (recent.includes(q) ? 9 : 0);
      if (score < best) {
        best = score;
        next = q;
      }
    }
    recent.push(next);
    if (recent.length > 4) recent.shift();
    m.returnAt = s.time + 14;
    return m.patrol = next;
  }
  function canWait(q) {
    if (nav.degree[q.id] < 7 || space.surfaces[q.floor].kind !== 'floor') return false;
    for (const d of s.doors) if (distance(q,d) < d.w + 0.65) return false;
    for (const g of s.gates) if (distance(q,g) < g.w / 2 + 1) return false;
    return distance(q,exit) > 5;
  }
  function intercept(h, m, last, side) {
    const waiting = h.role === 'ambush';
    const along = (waiting ? 6.8 : 1.7) * spec.flank;
    const lateral = (waiting ? 1.9 : 4.2) * side;
    const x = last.x + last.dirX * along - last.dirZ * lateral;
    const z = last.z + last.dirZ * along + last.dirX * lateral;
    let best = Infinity, goal = null;
    nav.region(x, z, 4.25, 4.25, q => {
      if (nav.blocked[q.id] || field.dist[q.id] < 0 || Math.abs(q.y - last.y) > 2.3 ||
          distance(q, exit) < 3.2) return;
      const dx = q.x - last.x, dz = q.z - last.z;
      const ahead = dx * last.dirX + dz * last.dirZ;
      const lat = side * (-dx * last.dirZ + dz * last.dirX);
      const e = (x - q.x)**2 + (z - q.z)**2;
      const score = Math.sqrt(e) + Math.abs(q.y - last.y) * 1.5 +
        (waiting ? Math.max(0, 2 - ahead) : Math.max(0, 1 - lat)) +
        Math.max(0, field.dist[q.id] * NAV.step - 11) * 0.52 +
        (waiting ? -1.6 * crossroads[q.id] : 0) + distance(q, h) * 0.08;
      if (score < best) {
        best = score;
        goal = q;
      }
    });
    // Commit to a nearby intercept instead of oscillating between two
    // corners as the player turns. Never camp a portal, a stair or the exit.
    if (waiting && !s.escape) {
      if (m.intercept && m.interceptUntil > s.time && !nav.blocked[m.intercept.id] &&
          distance(m.intercept, last) < 13) goal = m.intercept;
      else if (goal && canWait(goal) && distance(goal, h) < 10.5) {
        m.intercept = goal;
        m.interceptUntil = s.time + 3.2;
      }
      if (goal && distance(goal, h) < 0.9 && canWait(goal)) {
        m.wait = s.time + 1.5 + random() * 1.4;
        m.force = m.wait + 4;
      }
    }
    return goal;
  }
  // A completed field guides role assignment. Spread its replacement over
  // several ticks. Door interlocks and actual paths use the current geometry
  // immediately, even while the team still remembers an earlier distance.
  function refreshDistances() {
    if (pending && pending.revision !== nav.revision) pending = null;
    if (!pending && (s.time >= fieldAt || nav.revision !== field.revision)) {
      const start = nav.cell(p, true);
      if (start !== field.start || nav.revision !== field.revision) pending = nav.beginFlood(start, spare);
      fieldAt = s.time + 0.34;
    }
    if (pending && nav.expandFlood(pending, 8000)) {
      spare = field;
      field = pending;
      pending = null;
    }
  }
  function update(awakened) {
    refreshDistances();
    if (!refresh && !awakened && s.tick % 12) return;
    refresh = false;
    const rows = s.hunters.map(h => {
      const m = minds[h.id], gap = distance(h, p), id = nav.cell(h, true);
      const path = field.dist[id] >= 0 ? Math.max(gap, field.dist[id] * NAV.step) : gap + 22;
      awareness(h, m, gap);
      const alert = m.until >= s.time;
      const score = path + (alert ? 0 : 24) + (h.frozen ? 4 : 0) + (m.lureUntil > s.time ? 40 : 0);
      return { h, m, path, gap, id: h.id, alert, score };
    });
    const assignment = assignRoles(rows, leader);
    const { lead } = assignment;
    detach(rows,lead);
    // Keep the two support assignments as a pair during a handoff.
    // A close-range threat can still take a direct final step immediately.
    const hold = assignment.ambush.h.role === 'flank' && assignment.ambush.m.roleAt > s.time;
    const flank = hold ? assignment.ambush : assignment.flank;
    const ambush = hold ? assignment.flank : assignment.ambush;
    leader = lead.id;
    const side = (flank.h.z - p.z) * p.dirX - (flank.h.x - p.x) * p.dirZ >= 0 ? 1 : -1;
    for (const row of rows) {
      const { h, m, alert, gap, path } = row;
      const role = row === lead ? 'chase' : row === flank ? 'flank' : 'ambush';
      if (h.role !== role) {
        h.role = role;
        m.side = row === ambush ? -side : side;
        m.roleAt = s.time + 1.15;
        m.next = 0;
        m.wait = 0;
        m.watch = 0;
        m.intercept = null;
      }
      if (h.frozen) continue;
      const reliefGoal = detour(row);
      if (m.lureUntil > s.time) {
        h.mode = 'lure';
        m.goal = m.lure;
      } else if (reliefGoal) {
        h.mode = 'intercept';
        m.wait = m.watch = 0;
        m.goal = reliefGoal;
      } else if (alert) {
        m.watch = 0;
        h.mode = 'hunt';
        if (path < 4.5 || gap < 2.3 || s.escape) m.wait = 0;
        if (s.time < m.wait) {
          h.mode = 'wait';
          continue;
        }
        const direct = h.role === 'chase' || s.time < m.force || gap < 3.8 ||
          (s.escape && path < 7);
        m.goal = (!direct && intercept(h, m, m.last, m.side)) || m.last;
      } else {
        if (h.role === 'ambush' && m.patrol && distance(h,m.patrol) < 0.75 &&
            canWait(m.patrol) && s.time < m.returnAt) {
          m.watch = s.time + 1.5 + 1.8 * random();
          m.patrol = null;
        }
        if (s.time < m.watch) {
          h.mode = 'wait';
          continue;
        }
        h.mode = 'patrol';
        m.goal = patrol(h, m);
      }
    }
  }
  return { noise, update };
}

// The shared corridor reservation in 01 becomes a route fee on the stacked
// graph. A frozen body is never crossed. A moving one can clear the way
// while a job runs, so its actual footprint is rechecked at the final step.
export function routeCost(m, h, s, nav, minds, camera) {
  const reserve = m.reserve;
  reserve.fill(0);
  const tactical = h.role !== 'chase';
  const factor = LEVELS[s.level].flank;
  for (const other of s.hunters) {
    if (other === h) continue;
    const o = minds[other.id];
    if (tactical) {
      const fee = (other.role === 'chase' ? 2.25 : 1.5) * factor;
      for (let i = o.at; i < Math.min(o.at + 68, o.route.length); i += 3) {
        const a = o.route[i];
        nav.region(a.x, a.z, 1.1, 1.1, q => {
          if (Math.abs(q.y - a.y) < 1.2) {
            const d = horizontal(q, a);
            reserve[q.id] = Math.max(reserve[q.id], fee * (1 - d / 1.3));
          }
        });
      }
    }
    nav.region(other.x, other.z, 1.45, 1.45, q => {
      if (Math.abs(q.y - other.y) >= 2) return;
      const gap = horizontal(q, other);
      if (gap < 0.85) reserve[q.id] = other.frozen ? 32 : 7;
      else reserve[q.id] = Math.max(reserve[q.id], (1.4 - gap) * 5);
    });
  }
  const sn = Math.sin(camera.yaw), c = Math.cos(camera.yaw);
  const tangent = Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
  return q => {
    let fee = reserve[q.id] + nav.doors[q.id] * 1.8;
    if (!tactical) return fee;
    // A cheap frustum prediction only biases routing. It has no part in
    // the exact freeze test and cannot authorise an illegal movement.
    const x = q.x - camera.x, z = q.z - camera.z;
    const front = x * sn - z * c;
    if (front > 0 && front < 12 && Math.abs(q.y + 1.5 - camera.y) < 2.3 &&
        Math.abs(x * c + z * sn) < front * tangent) fee += 1.45 * factor;
    return fee;
  };
}
