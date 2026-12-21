// The three hunters share the original, immutable eight-way navigation graph.
// A search can span multiple simulation ticks. Only one route job per hunter
// exists at a time. Its large frontier and cost arrays survive replans.
import {
  gardenSize,
  gardenDepth,
  hunterSites,
  clearLine,
  enemySpeed,
  fitsAt,
  distance,
  levels,
} from './layout.js?v=20261220';
import { createVision } from './vision.js?v=20261220';
const navStep = 0.3,
  navWidth = Math.ceil(gardenSize / navStep),
  navHeight = Math.ceil(gardenDepth / navStep),
  navCount = navWidth * navHeight;

const tileCenter = (id) => ({
  x: ((id % navWidth) + 0.5) * navStep,
  z: (Math.floor(id / navWidth) + 0.5) * navStep,
});
const navCenters = Array.from({ length: navCount }, (_, id) => tileCenter(id));
const center = (id) => navCenters[id];
const navValid = new Uint8Array(navCount);
for (let i = 0; i < navCount; i++) {
  const p = center(i);
  navValid[i] = fitsAt(p.x, p.z, 0.19);
}
function clearPassage(a, b, r = 0.19) {
  const steps = Math.max(1, Math.ceil(distance(a, b) / 0.075));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!fitsAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, r)) return false;
  }
  return true;
}
function cell(o) {
  const x = Math.floor(o.x / navStep),
    z = Math.floor(o.z / navStep);
  let best = -1,
    d = Infinity;
  for (let dz = -3; dz <= 3; dz++)
    for (let dx = -3; dx <= 3; dx++) {
      const i = x + dx,
        j = z + dz,
        id = j * navWidth + i;
      if (i < 0 || i >= navWidth || j < 0 || j >= navHeight || !navValid[id]) continue;
      const p = center(id),
        gap = distance(o, p);
      if (gap < d && clearPassage(o, p, 0.18)) {
        d = gap;
        best = id;
      }
    }
  return best;
}
// Eight-neighbour graph; every diagonal is tested against the actual hedge geometry.
const navDirections = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const walkLinks = Array.from({ length: navCount }, (_, id) => {
  const links = [];
  if (!navValid[id]) return links;
  const x = id % navWidth,
    z = Math.floor(id / navWidth);
  for (const [dx, dz] of navDirections) {
    const i = x + dx,
      j = z + dz,
      n = j * navWidth + i;
    if (i < 0 || i >= navWidth || j < 0 || j >= navHeight || !navValid[n]) continue;
    if (dx && dz && (!navValid[z * navWidth + i] || !navValid[j * navWidth + x])) continue;
    if (clearPassage(center(id), center(n))) links.push({ id: n, cost: navStep * (dx && dz ? Math.SQRT2 : 1) });
  }
  return links;
});
// Min heap avoids quadratic scans on the reference maze's fine navigation mesh.
function pathTo(a, b) {
  const first = cell(a),
    last = cell(b);
  if (first < 0 || last < 0) return [];
  if (first === last) return clearPassage(a, b, 0.18) ? [b] : [center(first)];
  const costs = new Float64Array(navCount).fill(Infinity),
    parents = new Int32Array(navCount).fill(-1),
    heap = [];
  const push = (node) => {
    let i = heap.length;
    heap.push(node);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent][1] <= node[1]) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = node;
  };
  const pop = () => {
    let root = heap[0],
      end = heap.pop();
    if (heap.length) {
      let i = 0;
      while (i * 2 + 1 < heap.length) {
        let child = i * 2 + 1;
        if (child + 1 < heap.length && heap[child + 1][1] < heap[child][1]) child++;
        if (heap[child][1] >= end[1]) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = end;
    }
    return root;
  };
  const target = center(last),
    heuristic = (id) => distance(center(id), target);
  costs[first] = 0;
  push([first, heuristic(first), 0]);
  while (heap.length) {
    const [id, , cost] = pop();
    if (cost !== costs[id]) continue;
    if (id === last) break;
    for (const link of walkLinks[id]) {
      const next = cost + link.cost;
      if (next >= costs[link.id]) continue;
      costs[link.id] = next;
      parents[link.id] = id;
      push([link.id, next + heuristic(link.id), next]);
    }
  }
  if (parents[last] === -1) return [];
  const route = [];
  for (let id = last; id !== first; id = parents[id]) route.push(center(id));
  route.reverse();
  if (!clearPassage(a, route[0], 0.18)) route.unshift(center(first));
  if (distance(route[route.length - 1], b) > 0.025 && clearPassage(route[route.length - 1], b, 0.18))
    route.push({ x: b.x, z: b.z });
  return route;
}
function navDistances(start, maxSteps = Infinity, scratch) {
  const d = (scratch?.d ?? new Int32Array(navCount)).fill(-1),
    q = scratch?.q ?? new Int32Array(navCount);
  if (start < 0) return { d, q, n: 0 };
  let n = 1;
  d[start] = 0;
  q[0] = start;
  for (let i = 0; i < n; i++) {
    const id = q[i];
    if (d[id] >= maxSteps) continue;
    for (const { id: j } of walkLinks[id])
      if (d[j] < 0) {
        d[j] = d[id] + 1;
        q[n++] = j;
      }
  }
  return { d, q, n };
}
// Reassign tactical jobs by remaining navigable distance, not statue identity.
const roleNear = 4.8,
  roleRelease = 7.2;
function chooseHunterRoles(rows, previous) {
  const sorted = [...rows].sort((a, b) => a.path - b.path || a.gap - b.gap || a.index - b.index);
  const best = sorted[0];
  if (!best) return { primary: null, assignments: [] };
  const incumbent = sorted.find((r) => r.h === previous);
  const primary = incumbent && incumbent.path <= best.path + 0.55 ? incumbent : best;
  const assignments = sorted.map((r) => {
    const committed =
      r.path <= roleNear ||
      (r.gap <= 3.2 && r.path <= 5.8) ||
      (r.arrived && r.path <= 7.2) ||
      (r.committed && r.path < roleRelease);
    return { ...r, committed, role: r === primary || committed ? 'chase' : null };
  });
  const free = assignments.filter((r) => !r.role);
  if (free.length === 1) {
    free[0].role = free[0].path >= 8 ? 'ambush' : 'flank';
  } else if (free.length > 1) {
    free[0].role = 'flank';
    for (let i = 1; i < free.length; i++) free[i].role = 'ambush';
  }
  return { primary: primary.h, assignments };
}

function newPlanner() {
  return {
    cache: new Uint8Array(navCount),
    reserve: new Float32Array(navCount),
    parents: new Int32Array(navCount),
    depth: new Float32Array(navCount),
    costs: new Float64Array(navCount),
    closed: new Uint8Array(navCount),
    nodes: new Int32Array(256),
    priorities: new Float64Array(256),
  };
}
function beginSearch(planner, links, seeds, allowed, edgeAllowed, score, edgeCost) {
  const job = {
    parents: planner.parents.fill(-1),
    depth: planner.depth.fill(0),
    costs: planner.costs.fill(Infinity),
    closed: planner.closed.fill(0),
    planner,
    size: 0,
    best: -1,
    bestScore: Infinity,
    links,
    allowed,
    edgeAllowed,
    score,
    edgeCost,
  };
  function push(id, cost) {
    if (job.size === planner.nodes.length) {
      const values = new Int32Array(job.size * 2),
        weights = new Float64Array(job.size * 2);
      values.set(planner.nodes);
      weights.set(planner.priorities);
      planner.nodes = values;
      planner.priorities = weights;
    }
    const { nodes, priorities } = planner;
    let i = job.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (priorities[p] <= cost) break;
      nodes[i] = nodes[p];
      priorities[i] = priorities[p];
      i = p;
    }
    nodes[i] = id;
    priorities[i] = cost;
  }
  job.push = push;
  for (const id of seeds)
    if (job.parents[id] === -1) {
      job.parents[id] = -2;
      job.costs[id] = 0;
      push(id, 0);
    }
  return job;
}
function advanceSearch(job, budget) {
  let work = 0;
  while (job.size && work++ < budget) {
    const { nodes, priorities } = job.planner;
    const id = nodes[0],
      cost = priorities[0],
      size = --job.size;
    if (size) {
      let i = 0;
      while (i * 2 + 1 < size) {
        let j = i * 2 + 1;
        if (j + 1 < size && priorities[j + 1] < priorities[j]) j++;
        if (priorities[j] >= priorities[size]) break;
        nodes[i] = nodes[j];
        priorities[i] = priorities[j];
        i = j;
      }
      nodes[i] = nodes[size];
      priorities[i] = priorities[size];
    }
    if (job.closed[id] || cost !== job.costs[id]) continue;
    job.closed[id] = 1;

    const score = job.score(id, job.depth[id], cost);
    if (score < job.bestScore) {
      job.bestScore = score;
      job.best = id;
    }
    for (const { id: j, cost: step = navStep } of job.links[id]) {
      if (job.closed[j] || !job.allowed(j) || !job.edgeAllowed(id, j)) continue;
      const next = cost + step + job.edgeCost(id, j, step);
      if (next >= job.costs[j]) continue;

      job.parents[j] = id;
      job.depth[j] = job.depth[id] + step / navStep;
      job.costs[j] = next;
      job.push(j, next);
    }
  }
  return job.size === 0;
}
function searchRoute(job) {
  const out = [];
  for (let id = job.best; id >= 0; id = job.parents[id]) out.push(id);
  return out.reverse();
}

export function newHunters() {
  return hunterSites.map(([x, z], i) => ({
    x,
    z,
    role: 'chase',
    nearCommit: false,
    closeUntil: 0,
    planUntil: 0,
    heading: 0,
    face: 0,
    expression: i,
    pose: 0,
    frozen: false,
    route: [],
    goalCell: -1,
    heard: 0,
    frozenAt: -Infinity,
  }));
}
export function createHunt({ level, hunters, onFoot, onFreeze }) {
  const vision = createVision(),
    scratch = { d: new Int32Array(navCount), q: new Int32Array(navCount) };
  const planners = new WeakMap();
  let p, angle, pitch, clock, travelHeading, view, screenAspect, dead;
  let tacticalPlayerField = null,
    tacticalAt = -1,
    roleCheckAt = -1,
    primaryHunter = null;
  function playerField() {
    if (!tacticalPlayerField || clock >= tacticalAt) {
      const id = cell(p);
      if (!tacticalPlayerField || tacticalPlayerField.start !== id) {
        tacticalPlayerField = navDistances(id);
        tacticalPlayerField.start = id;
      }
      tacticalAt = clock + 0.35;
    }
    return tacticalPlayerField;
  }
  // Trace a cheap predicted approach using the shared player distance field.
  function predictedApproach(h, field) {
    let id = cell(h);
    const route = [];
    if (id < 0 || field.d[id] < 0) return { route, entry: null };
    for (let i = 0; i < 180; i++) {
      route.push(navCenters[id]);
      if (field.d[id] <= 0) break;
      let best = -1,
        cost = Infinity;
      for (const e of walkLinks[id])
        if (field.d[e.id] < field.d[id] && field.d[e.id] >= 0) {
          const v = field.d[e.id] + (e.cost / navStep) * 0.18;
          if (v < cost) {
            best = e.id;
            cost = v;
          }
        }
      if (best < 0) break;
      id = best;
    }
    return { route, entry: route[Math.max(0, route.length - 10)] || null };
  }
  function updateHunterRoles(force = false) {
    if (!p || !hunters.length || (!force && clock < roleCheckAt)) return;
    roleCheckAt = clock + 0.2;
    const field = playerField();
    const rows = hunters.map((h, index) => {
      const id = cell(h),
        gap = distance(h, p),
        reachable = id >= 0 && field.d[id] >= 0;
      const path = reachable ? Math.max(gap, field.d[id] * navStep) : gap + 12;
      return {
        h,
        index,
        gap,
        path,
        committed: !!h.nearCommit,
        arrived: h.role !== 'chase' && !!h.tacticalGoal && distance(h, h.tacticalGoal) < 0.7,
      };
    });
    const plan = chooseHunterRoles(rows, primaryHunter);
    primaryHunter = plan.primary;
    const approaches = new Map(hunters.map((h) => [h, predictedApproach(h, field)]));
    const primaryEntry = approaches.get(primaryHunter)?.entry;
    // Do not send a second nearby attacker down the same approach when it is
    // still separated by hedges. A genuinely close, unobstructed attacker keeps chasing.
    for (const row of plan.assignments) {
      const h = row.h,
        entry = approaches.get(h)?.entry;
      const shared = primaryEntry && entry && distance(entry, primaryEntry) < 1.45;
      const canBranch = row.path > 3.4 && row.gap > 1.6 && !clearPassage(h, p, 0.18);
      if (h !== primaryHunter && row.role === 'chase' && shared && canBranch) {
        row.role = 'flank';
        row.committed = false;
        row.divert = true;
      }
      h.approach = approaches.get(h);
      h.divert = !!row.divert;
    }
    for (const { h, role, committed, path } of plan.assignments) {
      h.nearCommit = committed;
      h.playerPath = path;
      if (h.role === role) continue;
      // Tactical changes are rate-limited, but genuine close pursuit is immediate.
      if (role !== 'chase' && clock < (h.roleHoldUntil || 0)) continue;
      h.role = role;
      h.roleHoldUntil = clock + 1.15;
      // Never follow the old long detour after becoming an attacker.
      h.route = role === 'chase' ? [] : h.route.slice(0, 2);
      h.search = null;
      h.tacticalGoal = null;
      h.nextPlan = 0;
      h.minPlan = 0;
      h.smoothAt = 0;
      h.stuckFor = 0;
      if (role === 'flank') h.flankSide = 0;
    }
  }
  // Fast broad-phase bounds for path planning. Exact mesh clipping is used only
  // for the actual statue and the final movement, never across the entire graph.
  function hiddenPoseAt(h, at) {
    const facing = Math.atan2(at.x - p.x, at.z - p.z);
    return !vision.visible(h, at.x, at.z, facing, facing);
  }

  function roleSide(at, px, pz, dir) {
    return (at.x - px) * dir.z - (at.z - pz) * dir.x;
  }
  function startHiddenPlanner(h) {
    const cam = view,
      aspect = screenAspect;
    if (!planners.has(h)) planners.set(h, newPlanner());
    const planner = planners.get(h);
    const sn = Math.sin(angle),
      cs = Math.cos(angle),
      st = Math.sin(cam.pitch),
      ct = Math.cos(cam.pitch),
      kx = 1.48 / aspect;
    const px = p.x,
      pz = p.z,
      dir = { ...travelHeading },
      hx = h.x,
      hz = h.z;
    const field = playerField(),
      cache = planner.cache.fill(0),
      others = hunters.filter((o) => o !== h).map((o) => ({ x: o.x, z: o.z, goal: o.tacticalGoal || null }));
    // The flanker retains its own side. The ambusher takes the opposite side.
    const flanker = hunters.find((o) => o.role === 'flank');
    if (flanker && !flanker.flankSide)
      flanker.flankSide = (flanker.x - px) * dir.z - (flanker.z - pz) * dir.x >= 0 ? 1 : -1;
    let side = h.role === 'ambush' ? -(flanker?.flankSide || 1) : h.flankSide || 1;
    const primaryEntry = primaryHunter?.approach?.entry;
    if (h !== primaryHunter && primaryEntry && roleSide(primaryEntry, px, pz, dir) * side > 0) side = -side;
    const role = h.role,
      nearGoal = distance(h, p) < 1.5 || (h.nearCommit && !h.divert);
    const startCell = cell(h),
      initialDistance = startCell >= 0 && field.d[startCell] >= 0 ? field.d[startCell] * navStep : distance(h, p);
    const pursueDirect = role === 'chase' || nearGoal;
    const forward = role === 'ambush' ? 4.5 : 0.65,
      lateral = role === 'ambush' ? 1.8 : 3.0;
    const target = {
      x: px + dir.x * forward + dir.z * side * lateral,
      z: pz + dir.z * forward - dir.x * side * lateral,
    };
    // Central sample plus a small buffer; exact movement check prevents entry.
    const hidden = (x, z) => {
      const dx = x - cam.pos[0],
        dz = z - cam.pos[2],
        dy = 0.62 - cam.pos[1],
        front = dx * sn + dz * cs;
      const Z = front * ct + dy * st,
        X = (dx * cs - dz * sn) * kx,
        Y = (dy * ct - front * st) * 1.48;
      return Z < -0.08 || Z > 40.15 || Math.abs(X) > Z + 0.1 || Math.abs(Y) > Z + 0.1;
    };
    // Statues are not obstacles in the navigation graph; even an occupied
    // bottleneck remains passable. Only the wall and view constraints are hard.
    const allowed = (id) => {
      if (cache[id]) return cache[id] === 1;
      const at = navCenters[id],
        yes = hidden(at.x, at.z);
      cache[id] = yes ? 1 : 2;
      return yes;
    };
    const edgeAllowed = (a, b) => {
      const u = navCenters[a],
        v = navCenters[b];
      return hidden((u.x + v.x) / 2, (u.z + v.z) / 2);
    };
    const x = Math.floor(hx / navStep),
      z = Math.floor(hz / navStep),
      seeds = [];
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const ix = x + dx,
          iz = z + dz,
          id = iz * navWidth + ix;
        if (ix < 0 || ix >= navWidth || iz < 0 || iz >= navHeight || !navValid[id]) continue;
        const at = navCenters[id];
        if (
          distance(h, at) > 0.48 ||
          !allowed(id) ||
          !clearPassage(h, at, 0.18) ||
          !hiddenPoseAt(h, at) ||
          !hiddenPoseAt(h, { x: (hx + at.x) / 2, z: (hz + at.z) / 2 })
        )
          continue;
        seeds.push(id);
      }
    seeds.sort((a, b) => distance(h, navCenters[a]) - distance(h, navCenters[b]));
    // Mark the primary and teammates' forecast corridors with a soft cost.
    // Nearby cells are marked as well, so taking the adjacent grid lane is
    // not mistaken for a different corridor. Shared bottlenecks remain legal.
    const reserve = planner.reserve.fill(0);
    if (!pursueDirect) {
      for (const o of hunters) {
        if (o === h) continue;
        const route =
          o === primaryHunter ? o.approach?.route || [] : o.route?.length ? o.route : o.approach?.route || [];
        for (let i = 0; i < Math.min(route.length, 110); i += 2) {
          const at = route[i],
            ix = Math.floor(at.x / navStep),
            iz = Math.floor(at.z / navStep);
          for (let dz = -3; dz <= 3; dz++)
            for (let dx = -3; dx <= 3; dx++) {
              const x = ix + dx,
                z = iz + dz,
                j = z * navWidth + x;
              if (x < 0 || x >= navWidth || z < 0 || z >= navHeight || !navValid[j]) continue;
              const gap = Math.hypot(dx, dz) * navStep;
              if (gap > 0.92) continue;
              reserve[j] = Math.max(reserve[j], (o === primaryHunter ? 1.6 : 1.0) * (1 - gap / 1.05));
            }
        }
      }
    }
    const score = (id, steps, cost) => {
      if (field.d[id] < 0) return Infinity;
      const at = navCenters[id],
        dx = at.x - px,
        dz = at.z - pz,
        ahead = dx * dir.x + dz * dir.z,
        lat = (dx * dir.z - dz * dir.x) * side,
        routeDist = steps * navStep,
        playerDist = field.d[id] * navStep;
      let crowd = 0;
      for (const o of others) {
        const gap = distance(at, o);
        if (gap < 2.1) crowd += (2.1 - gap) * 1.2;
        if (o.goal) {
          const goalGap = distance(at, o.goal);
          if (goalGap < 2.6) crowd += (2.6 - goalGap) * 1.65;
        }
      }
      if (pursueDirect) return playerDist + routeDist * 0.15 + crowd * 0.08;
      // A tactical destination is not the player's cell. Favor parallel or ahead
      // positions, but also keep a finite walking distance back to the player.
      const desiredDistance = role === 'ambush' ? 6.0 : 4.1;
      const headingPenalty = role === 'ambush' ? Math.max(0, 1.2 - ahead) * 1.6 : Math.max(0, 1.1 - lat) * 1.7;
      const targetError = distance(at, target);
      const mazePenalty = Math.max(0, playerDist - desiredDistance - 3) * 0.85;
      const progressBonus = Math.max(0, initialDistance - playerDist) * 0.1;
      const sharedEntry = primaryEntry ? Math.max(0, 2.8 - distance(at, primaryEntry)) * 1.7 : 0;
      const sharedCost = Math.max(0, cost - routeDist);
      const startPenalty = routeDist < 0.5 && initialDistance > 3 ? 3.2 : 0;
      return (
        targetError * 0.85 +
        Math.abs(playerDist - desiredDistance) * 0.42 +
        headingPenalty +
        mazePenalty +
        routeDist * 0.12 +
        sharedCost * 0.42 +
        crowd +
        sharedEntry +
        startPenalty -
        progressBonus
      );
    };
    return beginSearch(planner, walkLinks, seeds, allowed, edgeAllowed, score, (_a, b, step) => reserve[b] * step);
  }
  let planBudget = 0;
  // Shortcut grid paths into arbitrary-angle straight segments. The live
  // movement check still runs at every step, including the precise frustum test.
  function smoothHiddenRoute(h) {
    if (h.route.length < 2 || clock < (h.smoothAt || 0)) return;
    h.smoothAt = clock + 0.16;
    for (let i = Math.min(6, h.route.length - 1); i > 0; i--) {
      const at = h.route[i],
        gap = distance(h, at);
      if (gap > 1.65 || !clearPassage(h, at, 0.18)) continue;
      const n = Math.max(2, Math.ceil(gap / 0.28));
      let safe = true;
      for (let j = 1; j <= n; j++) {
        const t = j / n;
        if (!hiddenPoseAt(h, { x: h.x + (at.x - h.x) * t, z: h.z + (at.z - h.z) * t })) {
          safe = false;
          break;
        }
      }
      if (safe) {
        h.route.splice(0, i);
        return;
      }
    }
  }
  function nextHiddenWaypoint(h) {
    // A close attacker with an open corridor takes the straight route. The live
    // movement function still checks the exact visible frustum and collisions.
    if (h.role === 'chase' && distance(h, p) <= 5.5 && clearPassage(h, p, 0.18)) {
      const gap = distance(h, p),
        t = Math.min(1, 0.16 / Math.max(0.001, gap)),
        probe = { x: h.x + (p.x - h.x) * t, z: h.z + (p.z - h.z) * t };
      if (hiddenPoseAt(h, probe)) {
        h.search = null;
        h.route = [];
        h.tacticalGoal = { x: p.x, z: p.z };
        return p;
      }
    }
    while (h.route.length && distance(h, h.route[0]) < 0.035) h.route.shift();
    const turn = Math.abs(
      Math.atan2(Math.sin(angle - (h.planAngle ?? angle)), Math.cos(angle - (h.planAngle ?? angle))),
    );
    const changed =
      turn > 0.25 ||
      Math.abs(pitch - (h.planPitch ?? pitch)) > 0.2 ||
      !h.planPlayer ||
      distance(p, h.planPlayer) > 0.7;
    if (h.route.length && (!clearPassage(h, h.route[0], 0.18) || !hiddenPoseAt(h, h.route[0]))) {
      h.route = [];
      h.nextPlan = 0;
    }
    // Keep walking the previous legal route while the next search runs.
    // Do not restart on every camera twitch; reject stale route prefixes instead.
    if (!h.search && (!h.route.length || clock >= (h.nextPlan || 0) || (changed && clock >= (h.minPlan || 0)))) {
      h.search = startHiddenPlanner(h);
      h.planAngle = angle;
      h.planPitch = pitch;
      h.planPlayer = { x: p.x, z: p.z };
      h.nextPlan = clock + 0.62;
      h.minPlan = clock + 0.3;
    }
    if (h.search && planBudget > 0) {
      const quota = Math.min(planBudget, 320);
      planBudget -= quota;
      const complete = advanceSearch(h.search, quota);
      if (complete || (!h.route.length && h.search.best >= 0)) {
        const route = searchRoute(h.search).map((id) => navCenters[id]);
        if (complete) h.search = null;
        if (route.length) h.tacticalGoal = { ...route[route.length - 1] };
        // The hunter may have moved while the search was running. Attach only
        // to a nearby waypoint with a clear, off-screen connecting segment.
        let attach = -1;
        for (let k = Math.min(7, route.length - 1); k >= 0; k--) {
          const at = route[k];
          if (
            distance(h, at) < 1.05 &&
            clearPassage(h, at, 0.18) &&
            hiddenPoseAt(h, at) &&
            hiddenPoseAt(h, { x: (h.x + at.x) / 2, z: (h.z + at.z) / 2 })
          ) {
            attach = k;
            break;
          }
        }
        if (attach >= 0) {
          const rest = route.slice(attach);
          if (rest.some((at) => distance(h, at) > 0.08)) {
            h.route = rest;
            h.smoothAt = 0;
          }
        } else if (!h.route.length) h.nextPlan = clock + 0.12;
      }
    }
    while (h.route.length && distance(h, h.route[0]) < 0.035) h.route.shift();
    smoothHiddenRoute(h);
    // When there is no path yet, take a safe direct step toward the player if possible.
    if (!h.route.length && h.role === 'chase' && distance(h, p) < 1.5 && clearPassage(h, p, 0.18)) return p;
    return h.route[0] || null;
  }
  // Ghost-through teammates while moving. Prefer a little separation and
  // following at a modestly slower pace, but never reject a valid step for overlap.
  function hunterStep(h, target, step) {
    if (!target || step <= 0) return null;
    const dx = target.x - h.x,
      dz = target.z - h.z,
      l = Math.hypot(dx, dz);
    if (l < 0.001) return null;
    const ux = dx / l,
      uz = dz / l,
      others = hunters.filter((o) => o !== h && distance(h, o) < 1.25 && clearLine(h, o));
    let pace = 1;
    for (const o of others) {
      const ax = o.x - h.x,
        az = o.z - h.z,
        ahead = ax * ux + az * uz,
        side = Math.abs(ax * uz - az * ux);
      // A follower slows gently, never queues at a standstill. Use stable order
      // for exactly coincident hunters so they can separate again.
      if (
        (ahead > 0 || (Math.hypot(ax, az) < 0.05 && hunters.indexOf(h) > hunters.indexOf(o))) &&
        ahead < 0.72 &&
        side < 0.42
      )
        pace = Math.min(pace, 0.66 + 0.34 * Math.min(1, Math.max(0, ahead) / 0.72));
    }
    const amount = Math.min(step * pace, l);
    const candidates = [
      0,
      Math.PI / 9,
      -Math.PI / 9,
      Math.PI / 5,
      -Math.PI / 5,
      Math.PI / 3,
      -Math.PI / 3,
      Math.PI / 2,
      -Math.PI / 2,
    ];
    let best = null,
      bestScore = -Infinity;
    for (const a of candidates) {
      const cs = Math.cos(a),
        sn = Math.sin(a),
        v = { x: h.x + amount * (ux * cs - uz * sn), z: h.z + amount * (uz * cs + ux * sn) };
      if (
        !clearPassage(h, v, 0.18) ||
        !hiddenPoseAt(h, v) ||
        !hiddenPoseAt(h, { x: (h.x + v.x) / 2, z: (h.z + v.z) / 2 })
      )
        continue;
      const progress = l - distance(v, target);
      if (progress <= 0.000001) continue;
      let cost = 0;
      for (const o of others) {
        const before = distance(h, o),
          after = distance(v, o);
        const weight = o.frozen ? 0.48 : 0.22;
        // Bounded soft steering; no hard collision even at zero separation.
        cost +=
          (weight * Math.max(0, 0.55 - after)) / 0.55 +
          (Math.max(0, before - after) / Math.max(amount, 0.001)) * 0.08;
      }
      const score = progress / Math.max(0.001, amount) - Math.min(0.48, cost);
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  }
  // Continue making legal local progress while the full route is being searched.
  // The exact screen freeze and wall tests are still mandatory for every step.
  function recoveryTarget(h) {
    const id = cell(h);
    if (id < 0) return null;
    const field = playerField(),
      base = field.d[id],
      { q, n } = navDistances(id, 5, scratch);
    let best = null,
      bestScore = -Infinity;
    for (let i = 0; i < n; i++) {
      const j = q[i],
        at = center(j),
        gap = distance(h, at);
      if (
        gap < 0.13 ||
        gap > 1.1 ||
        field.d[j] < 0 ||
        !clearPassage(h, at, 0.18) ||
        !hiddenPoseAt(h, at) ||
        !hiddenPoseAt(h, { x: (h.x + at.x) / 2, z: (h.z + at.z) / 2 })
      )
        continue;
      const progress = (base - field.d[j]) * navStep;
      const goal = h.tacticalGoal,
        goalProgress = goal ? distance(h, goal) - distance(at, goal) : 0;
      const inertia = h.lastMove ? ((at.x - h.x) * h.lastMove.x + (at.z - h.z) * h.lastMove.z) / gap : 0;
      const score = progress * 1.7 + goalProgress * 0.35 + inertia * 0.2 + gap * 0.15;
      if (score > bestScore) {
        bestScore = score;
        best = at;
      }
    }
    // No aimless backwards shuffling while a genuine bottleneck is being searched.
    return bestScore > -0.18 ? best : null;
  }
  function pursue(monster, dt) {
    if (distance(monster, p) < 0.4 && clearLine(monster, p)) {
      dead = true;
      return;
    }
    // Check the pose actually drawn. A pose change at an edge must not leave a
    // statue frozen outside the rendered frustum.
    if (vision.visible(monster)) {
      if (!monster.frozen) {
        const oldPose = monster.pose,
          oldExpression = monster.expression;
        monster.pose = (oldPose + 1 + Math.floor(Math.random() * 3)) % 4;
        monster.expression = (oldExpression + 1 + Math.floor(Math.random() * 3)) % 4;
        if (!vision.visible(monster)) {
          monster.pose = oldPose;
          monster.expression = oldExpression;
        }
        // Only an actual, nearby sighting reveals a burst on the mesh.
        if (distance(monster, p) < levels[level].fog && clearLine(p, monster)) {
          monster.frozenAt = clock;
          onFreeze(monster);
        }
      }
      monster.frozen = true;
      monster.motion = 'VIEW';
      monster.stuckFor = 0;
      monster.search = null;
      monster.nextPlan = 0;
      return;
    }
    monster.frozen = false;
    monster.motion = 'MOVE';
    const step = dt * enemySpeed(distance(monster, p), level);
    let target = nextHiddenWaypoint(monster),
      next = hunterStep(monster, target, step);
    if (!next) {
      const alternate = recoveryTarget(monster);
      if (alternate) {
        target = alternate;
        next = hunterStep(monster, target, step);
      }
    }
    const moved = next ? distance(monster, next) : 0;
    monster.stuckFor = moved > 0.0001 ? 0 : (monster.stuckFor || 0) + dt;
    if (monster.stuckFor > 0.45) {
      monster.nextPlan = 0;
      monster.stuckFor = 0;
      // Retain an in-flight search rather than repeatedly starting over.
      if (monster.route.length) monster.route = [];
    }
    if (!next || moved < 0.0001) {
      monster.motion = 'REPLAN';
      return;
    }
    monster.lastMove = { x: (next.x - monster.x) / moved, z: (next.z - monster.z) / moved };
    monster.x = next.x;
    monster.z = next.z;
    if (monster.route.length && distance(monster, monster.route[0]) < 0.025) monster.route.shift();
    monster.heading = monster.face = Math.atan2(monster.x - p.x, monster.z - p.z);
    monster.heard -= moved;
    if (monster.heard <= 0) {
      onFoot(monster);
      monster.heard = 0.9;
    }
    if (distance(monster, p) < 0.52 && clearLine(monster, p)) dead = true;
  }

  return function pursueAll(game, dt, aspect) {
    p = game.p;
    angle = game.angle;
    pitch = game.pitch;
    clock = game.clock;
    travelHeading = game.travelHeading;
    view = game.camera;
    screenAspect = aspect;
    dead = false;
    vision.setCamera(view, angle, aspect);
    updateHunterRoles();
    planBudget = 960;
    for (const h of hunters) {
      pursue(h, dt);
      if (dead) return true;
    }
    return false;
  };
}
export {
  navCount,
  navValid,
  navStep,
  navWidth,
  walkLinks,
  cell,
  pathTo,
  clearPassage,
  navDistances,
  chooseHunterRoles,
};
