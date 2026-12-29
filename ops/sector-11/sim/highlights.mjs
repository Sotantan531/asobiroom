// Locate reproducible moments in an input tape. Numbers refer to simulation
// ticks after the ordinary intro. This tool does not capture or synthesize
// screenshots. Sight and distances here are measurements from live state.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildMap } from '../../../sector-11/world/map.js';
import { createSimulation, prewarm } from '../../../sector-11/sim/index.js';
import { distance, horizontal } from '../../../sector-11/sim/tuning.js';
import { replayFrame } from './tape.mjs';
import { geometry } from './packed.mjs';
import { monitor } from './monitor.mjs';

const files=process.argv.slice(2);
assert(files.length,'Pass one or more --verify input tapes');
const map=buildMap();
for(const v of prewarm(map,geometry))assert(v<=1);
const point=(h,y=1.23)=>({x:h.x,y:h.y+y,z:h.z});
const round=x=>Number(x.toFixed(2));

for (const file of files) {
  const tape=JSON.parse(readFileSync(file,'utf8'));
  const found=new Map();
  const emit=(kind,q,s) => {
    const label=kind==='door'?'door-'+q.by:kind==='ambient'?q.kind:'';
    if (label && !found.has(label))
      found.set(label,{tick:s.tick,room:s.player.room,subject:q.id||q.room});
  };
  const sim=createSimulation(map,{...tape.options,geometry,emit}), s=sim.state;
  const audit=monitor(map,sim,geometry,true,tape.aspect);
  function best(name,a,b) {
    const p=s.player;
    const d=b?Math.max(distance(a,p),distance(b,p)):distance(a,p);
    if ((found.get(name)?.metric??Infinity)<=d) return;
    found.set(name,{
      tick:s.tick,room:p.room,subject:b?a.id+'/'+b.id:a.id,
      floor:round(p.y),actorHeight:round(a.y),metric:d,
    });
  }
  let at=0;
  for(const input of tape.frames) {
    replayFrame(sim,input,tape.aspect);
    audit.check();
    if(tape.checkpoints[at]?.tick===s.tick) {
      const q=tape.checkpoints[at++];
      for(const key of ['x','y','z','yaw','pitch','room'])assert.equal(s.player[key],q[key]);
      assert.deepEqual(s.hunters.map(h=>[h.x,h.y,h.z,h.yaw,h.pose,h.expression,h.frozen]),q.hunters);
    }
    if(s.outcome)break;
    const p=s.player,eye=sim.camera(tape.aspect), actors=s.hunters;
    for (const h of actors) {
      if(h.mode==='lure' && h.speed>0)best('lure',h);
      if(h.visible){
        best('near',h);
        if(p.y-h.y>=3)best('view down',h);
        if(h.y-p.y>=3)best('view up',h);
        if([.23,1.12,1.71].every(v=>sim.blocked(eye,point(h,v))))best('partially occluded',h);
      }
      for(let j=h.id+1;j<actors.length;j++){
        const k=actors[j];
        if(h.visible && k.visible)best('two observed',h,k);
        if(Math.max(distance(h,p),distance(k,p))>10 ||
            Math.max(Math.abs(h.y-p.y),Math.abs(k.y-p.y))>1.5)continue;
        const dot=(h.x-p.x)*(k.x-p.x)+(h.z-p.z)*(k.z-p.z);
        if(dot<=-.5*horizontal(h,p)*horizontal(k,p) &&
          !sim.blocked(point(p),point(h)) && !sim.blocked(point(p),point(k)))best('opposite sides',h,k);
      }
    }
  }
  assert.equal(s.tick,tape.frames.length);
  assert.equal(at,tape.checkpoints.length);
  assert.equal(s.outcome,'escape');
  assert.equal(audit.stats.overStride,0);
  console.log(file,{level:s.level,ticks:s.tick,visited:s.visited.size,records:s.records.size,
    fragments:s.found,dashes:s.dashCount,stepsMetres:round(audit.stats.distance),...audit.summary()});
  console.table([...found].sort((a,b)=>a[1].tick-b[1].tick).map(([kind,q])=>({
    kind,tick:q.tick,seconds:round(q.tick/60),room:q.room,subject:q.subject,
    playerY:q.floor??'',actorY:q.actorHeight??'',metres:q.metric?round(q.metric):'',
  })));
}
