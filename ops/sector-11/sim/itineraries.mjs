// Exact combinatorial coverage of every placement in the authored pool.
// Distances here are graph estimates between legal hand-reach points. They
// omit chases, tactical manoeuvres, searching, door waits and player error.
import assert from 'node:assert/strict';
import { buildMap } from '../../../sector-11/world/map.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { createNavigation } from '../../../sector-11/sim/navigation.js';
import { searcher } from '../../../sector-11/sim/search.js';
import { distance, PLAYER } from '../../../sector-11/sim/tuning.js';
import { verifySites } from '../../../sector-11/sim/placement.js';

const map = buildMap(), space = createSpace(map);
const { groups, approaches } = verifySites(map);
const start = space.ground({...map.spawn},PLAYER);
const byType = key => map.sites.find(q=>q.type===key).id;
const key = byType('key'), gear = byType('gear'), lever = byType('lever');
const altar = byType('altar'), dial = byType('dial'), exit = byType('exit');
const locks = ['key','lever','altar','dial'];

function stage(count) {
  const open = new Set(locks.slice(0,count));
  const nav = createNavigation(map,space);
  nav.refresh(map.doors.map(d=>({ ...d, angle:0, locked:!!d.lock&&!open.has(d.lock) })),
    map.gates.map(g=>({ ...g, progress:Number(open.has(g.lock)) })));
  const origin = nav.cell(start);
  const field = nav.flood(origin);
  const route = searcher(nav), cache = new Map();
  return (from,to) => {
    const a = from ? approaches.get(from).id : origin;
    const b = approaches.get(to).id;
    if (field.dist[a] < 0 || field.dist[b] < 0) return Infinity;
    const pair = Math.min(a,b) * nav.count + Math.max(a,b);
    if (!cache.has(pair)) {
      const steps = route.path(a,b);
      assert(steps.length > 0);
      let metres=0;
      for (let i=1; i<steps.length; i++) metres+=distance(steps[i-1],steps[i]);
      cache.set(pair,metres);
    }
    return cache.get(pair);
  };
}

const walk=[0,1,2,3,4].map(stage);
const finalLegs = walk[3](altar,dial) + walk[4](dial,exit);
function itinerary(sites) {
  const tasks=[key,gear,lever,...sites.map(q=>q.id)];
  const full=(1 << tasks.length) - 1;
  const memory = new Map();
  function next(last,have) {
    if (have===full) return walk[2](tasks[last],altar) + finalLegs;
    const name = (have << 4) | (last + 1);
    if (memory.has(name)) return memory.get(name);
    const phase = have&4 ? 2 : have&1 ? 1 : 0;
    let shortest=Infinity;
    for (let i=0; i<tasks.length; i++) {
      if (have & (1 << i)) continue;
      if (i===1 && !(have&1) || i===2 && !(have&2)) continue;
      const leg=walk[phase](tasks[last],tasks[i]);
      if (!Number.isFinite(leg)) continue;
      shortest=Math.min(shortest,leg+next(i,have | (1 << i)));
    }
    memory.set(name,shortest);
    return shortest;
  }
  return next(-1,0);
}
const sample=[];
function check(sites) {
  if (sites.length===groups.length) {
    assert.deepEqual(new Set(sites.map(q => q.y<0?'below':q.y>5?'upper':'ground')),
      new Set(['below','upper','ground']));
    const metres = itinerary(sites);
    assert(Number.isFinite(metres));
    sample.push(metres);
  } else {
    for (const q of groups[sites.length]) check([...sites,q]);
  }
}
check([]);
assert.equal(sample.length,groups.reduce((n,list)=>n*list.length,1));
sample.sort((a,b)=>a-b);
console.log('PASS',sample.length,'complete staged combinations across all floors');
console.log('Graph metres with one hand-reach anchor per site',
  { shortest:sample[0], median:sample[sample.length>>1], longest:sample.at(-1), finalLegs });
