// Exercise the real clock and camera against the loaded map with irregular
// frame arrival and an interruption. Compare every fixed step, including AI
// pursuit, stamina, frozen gestures, doors and gameplay events.
import assert from 'node:assert/strict';
import { buildMap } from '../../../sector-11/world/map.js';
import { createSimulation, prewarm, ticker } from '../../../sector-11/sim/index.js';
import { monitor } from './monitor.mjs';
import { geometry } from './packed.mjs';

const map=buildMap(), level='normal', seed=9511;
for(const v of prewarm(map,geometry))assert(v<=1);
const script = [
  [311,'look',22,93],[1140,'move',0,1],[1999,'run'],
  [2374,'look',157,34],[2747,'look',-189,-7],[3487,'look',410,195],
  [3875,'look',-605,-277],[4241,'move',.46,.85],[4584,'look',200,76],
  [5200,'move',0,0],[5323,'look',784,61],[5547,'use'],[5802,'look',-704,-43],
  [6164,'move',-.62,.66],[7042,'move',0,0],[7432,'look',-646,-185],
  [7812,'move',.25,.98],[8112,'look',421,168],[8411,'look',371,76],
  [8999,'move',0,0],[9213,'look',85,-179],[9400,'move',.15,.87],
  [9833,'look',-165,21],[10483,'look',-48,-22],[11784,'run'],[12988,'move',0,0],
];
const total=13200;
function playback(intervals, aspect, strict) {
  const events=[];
  const emit=(kind,data,s)=>events.push([s.tick,kind,data.id]);
  const sim=createSimulation(map,{seed,level,geometry,emit});
  const s=sim.state, states=[];
  const audit=monitor(map,sim,geometry,strict,aspect);
  let paused=0, controls={}, next=0;
  const clock=ticker(()=>{
    sim.step(controls,aspect);
    audit.check();
    if(s.tick===1) {
      assert.equal(s.hunters.filter(h=>h.visible).length,1,'opening should show one statue');
      assert(s.hunters[0].frozen);
    }
    const p=s.player;
    states.push([s.tick,p.x,p.y,p.z,p.yaw,p.pitch,p.floor,p.room,s.fast,s.stamina,s.dashWait,
      ...s.hunters.flatMap(h=>[h.x,h.y,h.z,h.floor,h.pose,h.expression,h.yaw,h.role,h.visible,h.frozen]),
      ...s.doors.map(d=>d.angle),...s.gates.map(g=>g.progress),s.outcome]);
    return !s.outcome;
  },()=>paused++);
  function settle(t) {
    while(next<script.length && script[next][0]<=t) {
      const [at,kind,x,y]=script[next++];
      clock.advance(at);
      if(s.outcome)break;
      if(kind==='move')controls={x,y};
      else if(kind==='look')sim.look(x,y);
      else sim.act(kind);
    }
    if(!s.outcome)clock.advance(t);
  }
  clock.start(0);
  for(let i=0,t=0;t<total && !s.outcome;i++) {
    t=Math.min(total,t+intervals[i%intervals.length]);
    settle(t);
  }
  assert(s.tick>=640,'sequence too short');
  assert.equal(audit.stats.overStride,0);
  assert(audit.stats.visible>30 && audit.stats.freeze>=2);
  const snapshot=s.tick;
  clock.advance(total+4200);
  assert.equal(s.tick,snapshot);
  assert.equal(paused,1);
  return {states,events};
}

const schedules = [[1000/12],[1000/24],[1000/30],[1000/120],
  [9,18,79,6,214,33,7,162,42,316,55,11,16,1004,58,6]];
let comparisons=0;
for(const aspect of [16/9,812/375,4/3]) {
  const reference=playback([1000/60],aspect,true);
  for(const times of schedules) {
    const job=playback(times,aspect,false);
    assert.equal(job.states.length,reference.states.length);
    for(let k=0;k<job.states.length;k++){
      assert.deepEqual(job.states[k],reference.states[k],'different tick '+k);
      comparisons++;
    }
    assert.deepEqual(job.events,reference.events);
  }
  console.log({aspect,ticks:reference.states.length,events:reference.events.length});
}
console.log('PASS',comparisons,'gameplay ticks, 12/24/30/60/120 Hz and irregular 6–1004 ms, interrupted after 4200 ms');
