// A repeatable short route from the doorway, using only headings and
// actions a player can reproduce. No hidden route graph, enemy information,
// item locations, or rearward inputs. At the first visible door turn right,
// go through the arcade and investigate any visible stone fragment.
import assert from 'node:assert/strict';
import { buildMap } from '../../../sector-11/world/map.js';
import { createSimulation, prewarm, HZ } from '../../../sector-11/sim/index.js';
import { clamp, angle } from '../../../sector-11/sim/tuning.js';
import { geometry } from './packed.mjs';
import { senses } from './senses.mjs';
import { monitor } from './monitor.mjs';

const map=buildMap(), aspect=16/9;
for (const x of prewarm(map,geometry)) assert(x<=1);
const rows=[];
for(const level of ['normal','easy']) for(const seed of [1,2,3,4,5,6]) for(const dash of [false,true]) {
  const sim=createSimulation(map,{level,seed,geometry}), s=sim.state;
  const eye=senses(map,sim,aspect,false), audit=monitor(map,sim,geometry);
  let turn=false,step=0,desired=0,pitch=0,keys={},go=false;
  while(!s.outcome && s.tick<30*HZ && !s.found) {
    if(s.tick%10===0) {
      const v=eye.observe();
      if(v.focus?.type==='shard' && v.focus.available)sim.act('use');
      keys={};
      const closed=v.targets.find(q=>q.type==='door' && q.gap<3.28);
      if(closed && !turn) { turn=true;step=v.time; }
      const item=v.targets.find(q=>q.type==='shard');
      desired=item?item.heading:turn?0:-Math.PI/2;
      pitch=item?item.pitch:-.06;
      if(v.time<.5){desired=0;pitch=.08;}
      else if(Math.abs(angle(desired-v.yaw))<.18) {
        if(dash && v.ready && (!go || turn))sim.act('run');
        go=true;
        if(!item || item.gap>1.65)keys.KeyW=true;
        const fear=v.threats.find(h=>h.gap<3.6 && Math.abs(angle(h.heading-v.yaw))<.38);
        if(fear)keys[angle(fear.heading-v.yaw)<0?'KeyD':'KeyA']=true;
      }
    }
    if(s.found)break;
    const limit=2.65/HZ;
    sim.look(clamp(angle(desired-s.player.yaw),-limit,limit)/.004,
      -clamp(pitch-s.player.pitch,-limit,limit)/.002);
    sim.step({keys},aspect);
    audit.check();
    if(process.env.TRACE&&s.tick%60===0)console.log(
      seed,level,dash,s.tick/HZ,s.player.room,s.player.x.toFixed(1),s.player.z.toFixed(1),s.focus?.type);
  }
  assert.equal(audit.stats.overStride,0);
  rows.push({seed,level,dash,turn:+step.toFixed(2),result:s.found?'fragment':s.outcome||'limit',
    time:+s.time.toFixed(2),room:s.player.room,areas:s.visited.size,metres:+audit.stats.distance.toFixed(2)});
}
console.table(rows);
