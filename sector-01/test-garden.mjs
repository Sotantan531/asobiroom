// node sector-01/test-garden.mjs
import assert from 'node:assert/strict';
import {
  levels,
  fitsAt,
  clearLine,
  spawn,
  shardSites,
  trapSites,
  gate,
  detectorSites,
  hunterSites,
  enemySpeed,
  enemyFootVolume,
  relativeSound,
  originalHedges,
  mapScale,
  gardenProps,
  propWalls,
  walls,
} from './layout.js?v=20261223garden';
import {
  navCount,
  navStep,
  navWidth,
  navDistances,
  navValid,
  walkLinks,
  cell,
  pathTo,
  clearPassage,
  chooseHunterRoles,
} from './hunt.js?v=20261223garden';
import { plates, trapPhase, tickTraps } from './traps.js?v=20261223garden';
import { switchesFor, expedition, ticker, HZ } from './simulation.js?v=20261223garden';
import { createVision, prepareVision } from './vision.js?v=20261223garden';

const prefs = { level: 'normal', bob: 1, invert: false, sensitivity: 100 };
const idle = { keys: {}, x: 0, y: 0 },
  forward = { ...idle, y: 1 };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);
const sites = (list) => list.map(([x, z]) => ({ x, z }));
const routeTo = (p) => pathTo(spawn, p);
const destinations = [...sites([...shardSites, ...detectorSites, ...hunterSites]), gate];
assert.equal(shardSites.length, 8);
assert.equal(hunterSites.length, 3);
assert.equal(detectorSites.length, 1);
assert.equal(originalHedges.length, 222);
assert.equal(navCount, 20672);
assert.equal(
  navValid.reduce((a, b) => a + b, 0),
  13118,
);
assert.equal(navDistances(cell(spawn)).n, 13118);
assert.deepEqual(
  sites(shardSites).map((p) => routeTo(p).length),
  [56, 135, 92, 86, 133, 86, 114, 151],
);
assert.equal(routeTo(gate).length, 159);
for (const site of [...destinations, ...trapSites]) {
  assert.ok(fitsAt(site.x, site.z, site === gate ? 0.18 : 0.55));
  const route = routeTo(site);
  assert.ok(route.length);
  let a = spawn;
  for (const b of route) {
    assert.ok(clearPassage(a, b, 0.18));
    a = b;
  }
  assert.ok(clearPassage(a, site, 0.18));
}

// All four courts have real walk-through arches. Their footings obstruct
// movement, but neither the overhead arch nor a decorative prop seals a lane.
const arches = new Map();
for (const [i, p] of gardenProps.entries()) {
  const [x, z, X, Z] = propWalls[i];
  assert.ok(!fitsAt(p.x * mapScale, p.z * mapScale, 0));
  for (const [a, b, c, d] of [...walls, ...propWalls.slice(i + 1)]) {
    assert.ok(Math.max(x, a) >= Math.min(X, c) || Math.max(z, b) >= Math.min(Z, d), p.kind + ' overlaps');
  }
  if (p.kind !== 'pier') continue;
  const prev = arches.get(p.arch);
  arches.set(p.arch, p);
  if (!prev) continue;
  const midX = ((prev.x + p.x) * mapScale) / 2,
    midZ = ((prev.z + p.z) * mapScale) / 2,
    dx = p.axis === 'z' ? 0.6 : 0,
    dz = p.axis === 'x' ? 0.6 : 0;
  assert.ok(clearPassage({ x: midX - dx, z: midZ - dz }, { x: midX + dx, z: midZ + dz }), p.arch);
}
assert.equal(arches.size, 8);

// Every seal, hunter start, the detector and the exit are reachable even
// if all ten plates are closed at once. Expand the exclusion by half a
// navigation step so even a diagonal cannot slip through a plate corner.
{
  const blocked = navValid.map((valid, id) => {
    const x = ((id % navWidth) + 0.5) * navStep,
      z = (Math.floor(id / navWidth) + 0.5) * navStep;
    return (
      !valid ||
      plates.some(
        (s) => Math.abs(x - s.x) <= s.halfX + navStep / 2 && Math.abs(z - s.z) <= s.halfZ + navStep / 2,
      )
    );
  });
  const seen = new Set([cell(spawn)]);
  for (const id of seen) {
    for (const { id: next } of walkLinks[id]) if (!blocked[next]) seen.add(next);
  }
  for (const p of destinations) assert.ok(seen.has(cell(p)), 'missing plate-free detour');
}
assert.deepEqual(
  switchesFor('easy').map((s) => [s.x, s.z]),
  [0, 1, 3, 5].map((i) => shardSites[i]),
);
for (const [key, spec] of Object.entries(levels)) {
  assert.equal(switchesFor(key).length, spec.count);
  near(enemySpeed(spec.accelStart, key), 2.4);
  near(enemySpeed(spec.accelFull, key), spec.farSpeed);
  near(enemySpeed((spec.accelStart + spec.accelFull) / 2, key), (spec.farSpeed + 2.4) / 2);
}
near(enemyFootVolume(0), 0.13);
near(enemyFootVolume(14), 0);
near(enemyFootVolume(20), 0);
near(relativeSound(2, 0, 0).right, 2);
near(relativeSound(0, 2, Math.PI / 2).right, -2);
assert.equal(plates.length, 10);
for (const s of plates) {
  // At each end and in the middle, the plate should meet the hedges with
  // just a narrow rim: no clipping and no player-sized sliver on the side.
  for (const side of [-1, 1])
    for (const t of [-1, 0, 1]) {
      const edge = (gap) =>
        fitsAt(
          s.x + (s.axis === 'x' ? t * s.halfX : side * (s.halfX + gap)),
          s.z + (s.axis === 'z' ? t * s.halfZ : side * (s.halfZ + gap)),
          0,
        );
      assert.ok(edge(0) && !edge(0.02));
    }
  for (const [at, expected] of [
    [4.79, 'safe'],
    [4.8, 'warning'],
    [6.23, 'warning'],
    [6.26, 'hit'],
    [7.7, 'warning'],
    [7.8, 'safe'],
  ]) {
    const t = 8 + at + 0.00001 - s.offset;
    assert.equal(tickTraps(s, t), expected);
    assert.equal(trapPhase(s, t + 8).dangerous, expected === 'hit');
  }
}

for (let i = 0; i < 4; i++) prepareVision(i);
const v = createVision(),
  model = { pose: 0, expression: 0, heading: 0, face: 0, x: 0, z: 2 };
for (const a of [390 / 844, 1366 / 768, 844 / 390]) {
  v.setCamera({ pos: [0, 0.74, 0], pitch: 0 }, 0, a);
  assert.ok(v.visible(model));
  assert.ok(!v.visible(model, 0, -1));
  assert.ok(!v.visible(model, 0, 41));
  assert.ok(v.visible(model, 0, 40.005));
  assert.ok(v.visible(model, (2 * a) / 1.48 + 0.05, 2)); // partial silhouette
  assert.ok(!v.visible(model, (2 * a) / 1.48 + 1, 2));
}
const actors = [{}, {}, {}];
const plan = (xs) =>
  chooseHunterRoles(
    xs.map((path, index) => ({ path, index, gap: path, h: actors[index] })),
    actors[0],
  );
assert.equal(plan([10, 9.6, 16]).primary, actors[0]);
assert.equal(plan([10, 9.4, 16]).primary, actors[1]);
assert.deepEqual(
  plan([9, 12, 20]).assignments.map((r) => r.role),
  ['chase', 'flank', 'ambush'],
);
assert.deepEqual(
  plan([2, 3, 4]).assignments.map((r) => r.role),
  ['chase', 'chase', 'chase'],
);
{
  const events = [],
    sim = expedition(prefs, (k) => events.push(k));
  const { g } = sim;
  const h = g.hunters[0];
  g.hunters.length = 1; // isolate the exact freeze rule
  assert.ok(!clearLine(g.p, h));
  sim.update(idle, 1366 / 768);
  assert.ok(h.frozen);
  assert.ok(!events.includes('freeze')); // no reveal through the hedge
  h.x = spawn.x;
  h.z = spawn.z + 2;
  h.frozen = false;
  for (let i = 0; i < 60; i++) sim.update(idle, 1366 / 768);
  assert.ok(h.frozen);
  near(h.z, spawn.z + 2);
  assert.equal(events.filter((k) => k === 'freeze').length, 1);
  sim.look(Math.PI / 0.004, 0);
  for (let i = 0; i < 90 && !g.outcome; i++) sim.update(idle, 1366 / 768);
  assert.ok(h.z < spawn.z + 2);
  assert.equal(g.outcome, 'caught');
  sim.act('run');
  assert.equal(g.dashReady, 0);
}
function fixture() {
  const sim = expedition(prefs);
  sim.g.hunters.length = 0;
  return sim;
}
for (const fps of [15, 30, 60, 90, 120, 144]) {
  const sim = fixture();
  sim.act('run');
  const timer = ticker(
    () => sim.update(forward, 1),
    () => assert.fail(),
  );
  timer.start(0);
  for (let i = 1; i <= fps; i++) timer.advance((i * 1000) / fps);
  near(sim.g.p.z, spawn.z + 4.5);
  assert.equal(sim.g.detector.status, 'ready', 'the entry arch leads to the scanner');
  assert.equal(sim.g.tick, HZ);
  for (let i = fps + 1; i <= fps * 9; i++) timer.advance((i * 1000) / fps);
  assert.ok(!sim.g.fast);
  assert.ok(fitsAt(sim.g.p.x, sim.g.p.z, 0.18));
  assert.ok(sim.g.p.z < spawn.z + 7.7);
  sim.act('run');
  assert.ok(sim.g.fast);
}
{
  const sim = fixture(),
    { g } = sim;
  sim.act('run');
  for (let i = 1; i <= 540; i++) {
    sim.update(idle, 1);
    assert.equal(g.fast, i < 180);
    if (i < 540) sim.act('run');
    assert.equal(g.dashReady, 540);
  }
  Object.assign(g.p, g.detector);
  sim.update(idle, 1);
  assert.equal(g.detector.status, 'ready');
  sim.act('detect');
  for (let i = 1; i <= 1800; i++) {
    sim.update(idle, 1);
    sim.act('detect');
    assert.equal(g.detector.status, i === 1800 ? 'spent' : 'active');
  }
  g.p = { ...gate };
  sim.act('use');
  assert.equal(g.outcome, null);
  for (const s of g.switches) {
    g.p = { x: s.x, z: s.z };
    sim.update(idle, 1);
    assert.ok(s.on);
  }
  assert.equal(g.found, 6);
  assert.ok(g.unlocked);
  g.p = { ...gate };
  sim.update(idle, 1);
  assert.equal(g.outcome, 'escape');
}
{
  const sim = fixture();
  sim.g.p = { ...plates[0] };
  for (let t = 0; t < 390; t++) sim.update(idle, 1);
  assert.equal(sim.g.outcome, 'spikes');
}
console.log('PASS garden graph, sight, pursuit, freeze, difficulty, hazards, rates, dash, detector and gate');

// Drive successful full runs with the public movement, look and action APIs.
// Seed just this simulation to make flanking routes and trap waits repeatable.
// No teleporting, bypassing walls, or disabling hazards.
function escape(level, visitOrder, bias) {
  const aspect = 1366 / 768;
  let random = 7;
  const saved = Math.random;
  Math.random = () => ((random = Math.imul(random, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  try {
    const sim = expedition({ ...prefs, level });
    const { g } = sim;
    const targets = visitOrder.map((i) => g.switches[i]).concat(gate);
    const route = (p) => [...pathTo(g.p, p), p];
    const inside = (p, s) => Math.abs(p.x - s.x) <= s.halfX && Math.abs(p.z - s.z) <= s.halfZ;
    const angleDiff = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    // Choose the heading that keeps the nearest pursuers inside the frustum.
    function facing() {
      const half = Math.atan(aspect / 1.48);
      const hunters = g.hunters.map((h) => ({
        yaw: Math.atan2(h.x - g.p.x, h.z - g.p.z),
        gap: Math.hypot(h.x - g.p.x, h.z - g.p.z),
      }));
      let best = Infinity,
        yaw = g.angle;
      const choices = hunters.flatMap((h) => [h.yaw, h.yaw - half * 0.93, h.yaw + half * 0.93]);
      for (const a of [g.angle, ...choices]) {
        let risk = 0.0001 * Math.abs(angleDiff(a - g.angle));
        for (const h of hunters) {
          const d = Math.abs(angleDiff(a - h.yaw));
          if (d > half) risk += 1 / Math.max(0.02, h.gap) ** bias;
          risk += (0.007 * d * d) / h.gap ** bias;
        }
        if (risk < best) {
          best = risk;
          yaw = a;
        }
      }
      return g.angle + Math.max(-0.17, Math.min(0.17, angleDiff(yaw - g.angle)));
    }
    let target = targets.shift(),
      nodes = route(target),
      wait = 0;
    while (!g.outcome && g.tick < 6000) {
      if (target.on) {
        target = targets.shift();
        nodes = route(target);
      }
      const yaw = facing();
      sim.look((yaw - g.angle) / 0.004, 0);
      if (g.tick >= g.dashReady) sim.act('run');
      if (g.detector.status === 'ready') sim.act('detect');
      if (!nodes.length) nodes = route(target);
      for (let i = Math.min(nodes.length - 1, 10); i > 0; i--)
        if (clearPassage(g.p, nodes[i], 0.182)) {
          nodes.splice(0, i);
          break;
        }
      const node = nodes[0],
        stride = (g.fast ? 4.5 : 2.4) / HZ;
      let dx = node.x - g.p.x,
        dz = node.z - g.p.z;
      const gap = Math.hypot(dx, dz);
      if (gap < stride) nodes.shift();
      dx /= Math.max(stride, gap);
      dz /= Math.max(stride, gap);
      const next = { x: g.p.x + dx * 0.13, z: g.p.z + dz * 0.13 };
      const unsafe = plates.some((s) => {
        if (inside(g.p, s) || !inside(next, s)) return false;
        const phase = trapPhase(s, g.clock);
        return phase.dangerous || phase.warning || phase.height > 0 || trapPhase(s, g.clock + 1.05).dangerous;
      });
      if (unsafe) wait++;
      sim.update(
        unsafe
          ? idle
          : { keys: {}, x: dx * Math.cos(yaw) - dz * Math.sin(yaw), y: dx * Math.sin(yaw) + dz * Math.cos(yaw) },
        aspect,
      );
    }
    assert.ok(wait > 0);
    assert.equal(g.hunters.length, 3);
    assert.equal(g.found, levels[level].count);
    assert.equal(g.outcome, 'escape', level);
  } finally {
    Math.random = saved;
  }
}
escape('easy', [1, 0, 2, 3], 2);
escape('normal', [5, 4, 0, 1, 2, 3], 2);
escape('hard', [5, 4, 0, 1, 2, 3, 6, 7], 2);
console.log('PASS escaping with all hunters and traps on all three difficulties');
