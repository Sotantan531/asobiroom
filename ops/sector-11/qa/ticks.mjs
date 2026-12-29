// A fixed input stream measures only player, world and pursuit CPU time.
// No planning by the QA pilot, rendering or score service runs in this test.
// The identity of the complete trajectory is more stringent than a clear.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createSimulation,prewarm} from '../../../sector-11/sim/index.js';
import {buildMap} from '../../../sector-11/world/map.js';
import {geometry} from '../sim/packed.mjs';
import {replayFrame} from '../sim/tape.mjs';

const tape=JSON.parse(readFileSync(process.argv[2],'utf8'));
const map=buildMap();
assert.equal([...prewarm(map,geometry)].at(-1),1);
const micros=()=>{const q=process.threadCpuUsage();return q.user+q.system;};
function summary(measurements){
  const a=measurements.slice().sort((a,b)=>a-b);
  const sum=a.reduce((x,y)=>x+y,0);
  return Object.fromEntries(Object.entries({mean:sum/a.length,
    ...Object.fromEntries([.5,.95,.99,.999,1].map(k=>[k, a[Math.ceil(k*a.length)-1]]))
  }).map(([k,v])=>[k,+v.toFixed(4)]));
}
let previous;
for(let run=1;run<=Number(process.argv[3]||1);run++){
  const trace=createHash('sha256');
  const sim=createSimulation(map,{...tape.options,geometry,emit(kind,item,s){
    trace.update(JSON.stringify([kind,item.id,s.tick]));
  }});
  const s=sim.state,wall=[],cpu=[],over=[];
  for(const frame of tape.frames){
    const start=performance.now(),us=micros();
    replayFrame(sim,frame,tape.aspect);
    const cost=(micros()-us)*.001;
    cpu.push(cost);
    wall.push(performance.now()-start);
    if(cost>=5)over.push([+cost.toFixed(3),s.tick,s.player.room,s.hunters.map(h=>h.mode)]);
    trace.update(JSON.stringify([s.tick,s.found,s.stamina,s.turns,s.player.x,s.player.y,s.player.z,
      ...s.hunters.map(h=>[h.x,h.y,h.z,h.yaw,h.pose,h.expression,h.visible,h.frozen,h.role,h.mode])]));
  }
  const hash=trace.digest('hex');
  console.log(JSON.stringify({run,level:s.level,seed:s.seed,ticks:s.tick,outcome:s.outcome,
    cpuMs:summary(cpu),wallMs:summary(wall),over5:over.length,
    spikes:over.sort((a,b)=>b[0]-a[0]).slice(0,8),hash}));
  assert.equal(s.outcome,tape.outcome);
  assert.equal(s.tick,tape.frames.length);
  if(previous)assert.equal(hash,previous);
  if(process.env.EXPECT_HASH)assert.equal(hash,process.env.EXPECT_HASH);
  previous=hash;
}
