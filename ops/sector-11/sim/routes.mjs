import assert from 'node:assert/strict';
import { buildMap } from '../../../sector-11/world/map.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { createNavigation } from '../../../sector-11/sim/navigation.js';
import { STATUE, PLAYER, randomStream } from '../../../sector-11/sim/tuning.js';
import { verifySites, reachable, placeSites } from '../../../sector-11/sim/placement.js';
import { doorShape, gateShape } from '../../../sector-11/sim/shapes.js';

const map = buildMap();
const space = createSpace(map);
const nav = createNavigation(map, space);
const spawn = space.ground({ ...map.spawn }, PLAYER);
const proof = verifySites(map);
const rooms = new Set(map.rooms.map(q => q.id));
const gates = new Set();
const next = [
  ['key', ['archive', 'ossuary', 'chapel', 'seal', 'escape']],
  ['lever', ['ossuary', 'chapel', 'seal', 'escape']],
  ['altar', ['seal', 'escape']],
  ['dial', ['escape']],
  ['end', []],
];

// Independent flood on player-sized capsules. No dependency on the coarser
// hunter graph. The temporarily open doorways deliberately omit the leaf
// to catch any possible shortcut around a lock, even with a door held ajar.
function walk(resolution, moving) {
  const stage = createSpace(map, moving);
  const stride = 2 ** Math.ceil(Math.log2(
    Math.max(stage.bins.x1 - stage.bins.x0, stage.bins.z1 - stage.bins.z0) / resolution + 8));
  const width = stride * stride;
  const a = Math.floor(stage.bins.x0 / resolution) - 2;
  const b = Math.floor(stage.bins.z0 / resolution) - 2;
  const seen = new Uint8Array(width * 12);
  const queue = [{ ...spawn }];
  const places = new Set();
  const trial = {};
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    places.add(stage.surfaces[p.floor].room);
    const x = Math.round(p.x / resolution) - a;
    const z = Math.round(p.z / resolution) - b;
    const level = Math.floor((p.y + 9) / 1.6);
    const ground = stage.surfaces[p.floor].kind === 'floor';
    for (let j = 0; j < 4; j++) {
      const dx = (j === 0 ? 1 : j === 1 ? -1 : 0);
      const dz = (j === 2 ? 1 : j === 3 ? -1 : 0);
      const slot = x + dx + (z + dz) * stride;
      if (ground && seen[slot + level * width]) continue;
      if (!stage.probe(p, dx * resolution, dz * resolution, PLAYER, trial)) continue;
      const key = slot + Math.floor((trial.y + 9) / 1.6) * width;
      if (seen[key]) continue;
      seen[key] = 1;
      queue.push({ x: trial.x, y: trial.y, z: trial.z, floor: trial.floor });
    }
  }
  return { count: queue.length, places, queue };
}

assert.deepEqual(proof.missing, []);
assert.deepEqual(proof.invalid, []);
assert.equal(proof.groups.length, 5);
assert.equal(proof.groups.flat().length, map.sites.filter(q => q.type === 'shard').length);
for (const h of map.hunters) space.ground({ ...h }, STATUE);
for (const [label, forbidden] of next) {
  const doors = map.doors.map(d => ({ ...d, locked: !!d.lock && !gates.has(d.lock), angle: 0 }));
  const barriers = map.gates.map(g => ({ ...g, progress: Number(gates.has(g.lock)) }));
  const moving = [...doors.filter(q => q.locked).map(d => doorShape(d)), ...barriers.map(g => gateShape(g))];
  nav.refresh(doors, barriers);
  const field = nav.flood(nav.cell(spawn));
  const found = new Set();
  for (let i = 0; i < field.count; i++) found.add(space.surfaces[nav.points[field.queue[i]].floor].room);
  const expected = new Set([...rooms].filter(q => !forbidden.includes(q)));
  assert.deepEqual(found, expected, 'hunter rooms before ' + label);
  const foot = walk(0.12, moving);
  console.log('Before', label, 'hunter cells', field.count, 'player samples', foot.count,
    'inaccessible', [...rooms].filter(q => !foot.places.has(q)));
  assert.deepEqual(foot.places, expected, 'player rooms before ' + label);
  for (const q of map.sites) {
    let visits = 0;
    nav.region(q.x, q.z, 2, 2, p => {
      if (field.dist[p.id] >= 0 && reachable(space, { x: p.x, y: p.y + PLAYER.eye, z: p.z }, q, moving)) visits++;
    });
    assert.equal(visits > 0, expected.has(q.room), label + '/' + q.id);
  }
  gates.add(label);
}

let edges = 0;
for (const p of nav.points) {
  for (let j = 0; j < nav.degree[p.id]; j++) {
    const q = nav.points[nav.links[p.id * 8 + j]];
    assert(space.clear(p, q, STATUE), 'bad traversal ' + p.id + ' to ' + q.id);
    edges++;
  }
}
console.log('Static hunter nodes', nav.count, 'checked directed advances', edges);

// Both extreme swing directions plus 78 deterministic independent mixes.
// Keep the leaves themselves in the clearance and hand-reach checks.
const random = randomStream(299);
const openGates = map.gates.map(g => ({ ...g, progress:1 }));
const field = {};
for (let i = 0; i < 80; i++) {
  const leaves = map.doors.map(d => ({
    ...d, locked:false,
    angle:(i === 0 ? 1 : i === 1 ? -1 : random() < 0.5 ? 1 : -1) * Math.PI / 2,
  }));
  nav.refresh(leaves,openGates);
  const moving = [...leaves.map(d => doorShape(d)), ...openGates.map(g => gateShape(g))];
  nav.flood(nav.cell(spawn),field);
  for (const q of map.sites) {
    let ok=false;
    nav.region(q.x,q.z,1.9,1.9,p => {
      if (!ok && field.dist[p.id] >= 0 && reachable(space,{x:p.x,y:p.y+PLAYER.eye,z:p.z},q,moving)) ok=true;
    });
    assert(ok, q.id + ' blocked in combination ' + i);
  }
}
let seams = 0;
for (const d of map.doors) {
  const leaf = doorShape(d), { c, s } = leaf;
  const face = (u, v, y) => ({ x:leaf.x + u*c + v*s, y:d.y+y, z:leaf.z - u*s + v*c });
  for (let i=0; i<=340; i++) {
    const u = (i/340-0.5) * (d.w + 0.0298);
    assert(space.hit(face(u,-0.8,1.4),face(u,0.8,1.4),false,null,[leaf]), 'unsealed jamb ' + d.id);
    seams++;
  }
  for (const profile of [PLAYER,STATUE]) for (const sign of [-1,1]) {
    const opened = createSpace(map,[doorShape(d,sign * Math.PI / 2)]);
    const a = opened.ground(face(0,-0.8,0),profile);
    const b = opened.ground(face(0,0.8,0),profile);
    assert(opened.clear(a,b,profile), 'passage blocked at ' + d.id);
    assert(!space.clear(a,b,profile,[leaf]), 'passed through ' + d.id);
  }
}
console.log('PASS 80 open-leaf combinations,',seams,'closed jamb sight lines and all bidirectional clearances');

// The player can hug a wall more closely than a statue. Verify a pursuit
// target on its connected component within the actual search radius, even
// behind balconies, between piers, or near a low under-stair passage.
for (const direction of [1,-1]) {
  const openDoors = map.doors.map(d => ({ ...d, locked:false, angle:direction*Math.PI / 2 }));
  nav.refresh(openDoors,openGates);
  nav.flood(nav.cell(spawn),field);
  const samples = walk(0.16,[...openDoors.map(q=>doorShape(q)),...openGates.map(q=>gateShape(q))]).queue;
  let farthest = 0, near = 0, remote = 0, extreme;
  const misses = new Map();
  for (const p of samples) {
    const id=nav.cell(p,true);
    assert(id>=0 && field.dist[id]>=0, 'no pursuit target at ' + [p.x,p.y,p.z]);
    const q=nav.points[id], gap=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z);
    const location=()=>[space.surfaces[p.floor].room,...[p.x,p.y,p.z,gap].map(n=>+n.toFixed(3))];
    if (gap>farthest) { farthest=gap;extreme=location(); }
    if (gap<0.52) near++;
    if (gap>1.2) {
      remote++;
      const sector=space.surfaces[p.floor].room;
      if (gap>(misses.get(sector)?.at(-1)??0)) misses.set(sector,location());
    }
  }
  console.log({direction,positions:samples.length,near,remote,farthest,extreme});
  if (misses.size) console.log('Inspect constrictions', [...misses.values()]);
  if (process.env.MARGIN_LIMIT)
    assert(farthest<=Number(process.env.MARGIN_LIMIT),'pursuit target too far: '+extreme);
}
for (const level of ['easy', 'normal', 'hard', 'nightmare']) {
  const configurations = new Set();
  let risk = 0;
  for (let i = 0; i < 10000; i++) {
    const sites = placeSites(map, i, level).filter(q => q.type === 'shard');
    assert.deepEqual(new Set(sites.map(q => q.group)), new Set([0, 1, 2, 3, 4]));
    for (const q of sites) assert(proof.approaches.has(q.id));
    risk += sites.reduce((sum, q) => sum + (q.risk || 0), 0);
    configurations.add(sites.map(q => q.id).join('/'));
  }
  console.log(level, '10000 seeds, unique layouts', configurations.size, 'mean total risk', risk / 10000);
  if (level === 'normal' || level === 'hard') assert.equal(configurations.size, proof.groups.reduce((t, q) => t * q.length, 1));
}
