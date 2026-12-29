import assert from 'node:assert/strict';
import { buildMap } from '../../../sector-11/world/map.js';
import { createSimulation, prewarm } from '../../../sector-11/sim/index.js';
import { pilot } from './pilot.mjs';
import { monitor } from './monitor.mjs';
import { geometry } from './packed.mjs';

const map = buildMap();
const seed = Number(process.argv[2] || 1);
const level = process.argv[3] || 'normal';
const verbose = !!process.env.VERBOSE, trace = !!process.env.TRACE;
const show = q => q ? [q.x,q.y,q.z].map(v=>v.toFixed(2)).join(',') : '-';
const events = new Map();
function emit(kind, data, s) {
  const event = kind === 'door' ? kind + '-' + data.by : kind;
  events.set(event, 1 + (events.get(event) || 0));
  if (verbose && !['step','stoneFoot','ambient','recharged','freeze'].includes(kind)) {
    console.log(s.time.toFixed(2),kind, data.id || '',data.by || '',show(s.player),s.player.room,s.found);
  }
}
assert.equal([...prewarm(map,geometry)].at(-1), 1);
const sim = createSimulation(map, { seed, level, geometry, emit });
const s = sim.state;
const opts = {
  noDash: !!process.env.WALK, forward: !!process.env.FORWARD,
  full: !!process.env.FULL, survey: !!(process.env.SURVEY || process.env.FULL),
  turn: Number(process.env.TURN), aspect: Number(process.env.ASPECT) || 16/9,
};
const audit = monitor(map, sim, geometry, !!process.env.STRICT, opts.aspect);
const times = [];
const driver = pilot(map, { ...sim, step(...args) {
  const t = performance.now();
  sim.step(...args);
  times.push(performance.now() - t);
} }, opts);
console.log(seed, level, driver.trip.map(q => q.id ?? q).join(' > '));
while (!s.outcome && s.tick < 60 * 900) {
  if (!driver.decide()) break;
  audit.check();
  const d = driver.status();
  if (trace && s.tick % 120 === 0 || d.stuck === 240 || s.outcome) {
    console.log(s.time.toFixed(2), d.target,d.left,d.attention,d.stuck,show(s.player),show(d.waypoint),
      s.hunters.map(h=>show(h)+' '+h.mode+' '+h.role+' '+(h.frozen?'F':h.speed.toFixed(1))).join(' / '));
    if (d.stuck > 0 && trace) console.log(s.focus);
  }
  if (d.stuck > 600) break;
}
times.sort((a,b)=>a-b);
const stats = audit.stats;
console.log({
  seed, level, outcome:s.outcome,survived:s.time,found:s.found,visited:s.visited.size,turns:s.turns,
  records:s.records.size,killer:s.killer?.id,meters:driver.status().pass,dashes:s.dashCount,
  stepMs: {max:times.at(-1),p95:times[Math.floor(times.length*.95)],median:times[Math.floor(times.length*.5)]},
  close:stats.closest,overStride:stats.overStride,traveledByHunter:stats.travel,
  missing:map.rooms.map(q=>q.id).filter(id=>!s.visited.has(id)),
  phases:[...stats.phases],roles:[...stats.roles],poses:[...stats.poses],
  observedTicks:stats.visible, nearTicks:stats.closeTicks, events:Object.fromEntries(events),
  separation:audit.summary(),
});
if (process.env.FILES) for (const {rooms,...row} of stats.fileSegments) {
  if(row.ticks>=60) console.log('Alignment',JSON.stringify({...row,rooms:[...rooms]}));
}
if (stats.overStride) console.log('Excess speed',stats.jumps);
assert(s.outcome, 'controller stuck ' + JSON.stringify(driver.status()));
assert.equal(stats.overStride,0);
assert.equal(events.get('finish'),1);
if (process.env.EXPECT) assert.equal(s.outcome,process.env.EXPECT);
if (s.outcome === 'escape') {
  assert(s.key && s.gear && s.lever && s.altar && s.escape);
  assert.equal(s.turns,3);
  assert.equal(s.found,5);
  assert.equal(events.get('dial'),3);
  for (const name of ['key','gear','lever','altar','escape']) assert.equal(events.get(name),1);
  if (opts.noDash) assert.equal(s.dashCount,0);
  if (opts.survey) assert.equal(s.records.size,map.sites.filter(q=>q.type==='record').length);
  if (opts.full) assert.equal(s.visited.size,map.rooms.length);
} else assert.equal(s.outcome,'caught');
const retry = createSimulation(map,{ seed,level,geometry });
assert.equal(retry.state.tick,0);
assert.equal(retry.state.outcome,null);
assert.deepEqual(retry.state.sites.map(q=>q.id),s.sites.map(q=>q.id));
assert(!retry.state.sites.some(q=>q.taken));
const end = structuredClone(s);
sim.step({ y:1 }); sim.act('run'); sim.look(8,8);
assert.deepEqual(s,end);
