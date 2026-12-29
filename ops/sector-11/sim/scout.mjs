// Deliberately map-blind policy for a complementary difficulty probe. This
// is a deterministic stress test, never a substitute for a human playtest.
// There is no route oracle, future knowledge or movement while looking back.
import assert from 'node:assert/strict';
import { createSimulation, prewarm } from '../../../sector-11/sim/index.js';
import { angle, clamp, HZ } from '../../../sector-11/sim/tuning.js';
import { buildMap } from '../../../sector-11/world/map.js';
import { geometry } from './packed.mjs';
import { senses } from './senses.mjs';
import { monitor } from './monitor.mjs';

import { walker } from './walker.mjs';

const radians=Math.PI/180;
const period=12; // make decisions at 5 Hz
const aspect=16/9;
const fmt=x=>Number(x.toFixed(2));

const level=process.argv[2]||'normal';
const seeds=process.argv.length>3?process.argv.slice(3).map(Number):[1,2,3];
const duration=Number(process.env.SECONDS_MAX)||180;
const map=buildMap();
for(const value of prewarm(map,geometry))assert(value<=1);
const logs=[];
const modes=process.env.POLICY?[process.env.POLICY]:['forward','listen','sidestep'];
for(const seed of seeds) for(const mode of modes) {
  const brain=walker(seed,mode);
  const cues=[], rolls=[];
  let env, touches=0;
  const emit=(kind,data,s)=>{
    env?.note(kind,data);
    if(kind==='door'&&data.by==='player') touches++;
    if(['area','dash','shard','record','finish'].includes(kind))cues.push([fmt(s.time),kind,data.id||'']);
  };
  const sim=createSimulation(map,{seed,level,geometry,emit});
  const s=sim.state,p=s.player;
  env=senses(map,sim,aspect,mode!=='forward');
  const audit=monitor(map,sim,geometry,false,aspect);
  let task;
  const turn=156*radians/HZ,pitch=87*radians/HZ;
  while(!s.outcome && s.time<duration) {
    if(s.tick%period===0) {
      const view=env.observe();
      task=brain.choose(view);
      if(task.run)sim.act('run');
      if(task.use)sim.act('use');
      if(process.env.TRACE && s.tick%60===0)
        rolls.push([fmt(s.time),fmt(p.x),fmt(p.y),fmt(p.z),p.room,fmt(p.yaw),view.focus?.type,fmt(task.walk)]);
    }
    assert(task.walk>=0 && task.walk<=1);
    sim.look(clamp(angle(task.heading-p.yaw),-turn,turn)/.004,-clamp(task.pitch-p.pitch,-pitch,pitch)/.002);
    const side = task.go==null ? 0 : clamp(angle(task.go-p.yaw),-1.47,1.47);
    const input = {x:task.walk*Math.sin(side),y:task.walk*Math.cos(side)};
    assert(input.y>=0);
    sim.step(input,aspect);
    audit.check();
  }
  const log={
    seed,mode,result:s.outcome??'timeout',seconds:fmt(s.time),room:s.player.room,areas:s.visited.size,
    metres:fmt(audit.stats.distance),glances:brain.state.glances,doors:touches,runs:s.dashCount,
    seen:fmt(brain.state.views*period/HZ),shards:s.found,notes:s.records.size,freezes:audit.stats.freeze,
  };
  if(process.env.TRACE)console.table(rolls);
  if(process.env.VERBOSE)console.log(cues);
  if(process.env.EACH)console.log(log);
  logs.push(log);
  assert.equal(audit.stats.overStride,0);
  assert.equal(s.hunters.length,3);
}
console.table(logs);
for(const mode of modes) {
  const group=logs.filter(q=>q.mode===mode), numbers=group.map(q=>q.seconds).sort((a,b)=>a-b);
  const avg=key=>fmt(group.reduce((a,v)=>a+v[key],0)/group.length);
  const n=numbers.length;
  console.log({level,mode,n,median:fmt((numbers[(n-1)>>1]+numbers[n>>1])*.5),
    meanSeconds:avg('seconds'),meanMetres:avg('metres'),meanAreas:avg('areas'),
    meanRuns:avg('runs'),captures:group.filter(q=>q.result==='caught').length});
}
