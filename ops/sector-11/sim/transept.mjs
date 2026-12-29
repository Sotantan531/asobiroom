// Normal play, starting on the threshold. Hold forward, then either
// strafe key or full stick without taking the camera off the chancel.
// Vary the decision by ±0.4 s from the axis of the two arches. Permit
// the first statue to move again when a pier hides it, but never let
// the player cross a bench, teleport past a jamb or die in this test.
import assert from 'node:assert/strict';
import {buildMap} from '../../../sector-11/world/map.js';
import {createSimulation,prewarm} from '../../../sector-11/sim/index.js';
import {WALK,HZ,PLAYER,STATUE,horizontal} from '../../../sector-11/sim/tuning.js';
import {createSpace} from '../../../sector-11/sim/space.js';
import {geometry} from './packed.mjs';

const map=buildMap(),space=createSpace(map);
assert.equal(map.benches.filter(b=>b.room==='nave').length,24);
for(const type of [PLAYER,STATUE]){
  const open=[];
  for(let j=0;j<=600;j++){
    const z=j/100,a=space.ground({x:0,y:0,z},type);
    if([-1,1].every(sign=>space.clear(a,{x:sign*11.8,y:0,z},type)))open.push(j);
  }
  assert(open.includes(300));
  assert.equal(open.at(-1)-open[0],open.length-1,'split lane');
  const width=(open.at(-1)-open[0])/100;
  assert(width>=(type===PLAYER?2.25:1.85),'no room to strafe');
  console.log('Straight crossing, m',type===PLAYER?'player':'statue',open[0]/100,open.at(-1)/100,width);
}
for(const _ of prewarm(map,geometry)){}
for(const aspect of [16/9,812/375]){
  let n=0,earliest=Infinity,latest=0;
  for(let offset=-24;offset<=24;offset+=6)for(const sign of [-1,1]){
    const sim=createSimulation(map,{seed:47,level:'normal',geometry});
    const s=sim.state,p=s.player;
    const change=Math.round((p.z-3)/WALK*HZ)+offset;
    const start={...s.hunters[0]};
    for(let frame=0;frame<14*HZ&&!s.outcome&&Math.abs(p.x)<11.55;frame++){
      const x=frame<change?0:sign,y=frame<change?1:0;
      const before={x:p.x,z:p.z};
      sim.step(aspect===16/9?{keys:{KeyW:y,KeyD:x>0,KeyA:x<0}}:{x,y},aspect);
      assert(horizontal(before,p)<=WALK/HZ+.0001);
      assert(!space.collision(p.x,p.y,p.z,PLAYER));
      if(frame<=change){
        assert(s.hunters[0].frozen);
        assert.equal(horizontal(start,s.hunters[0]),0);
      }
    }
    assert(!s.outcome);
    assert.equal(p.room,sign<0?'procession':'east');
    assert(p.x*sign>=11.55);
    earliest=Math.min(earliest,s.tick);
    latest=Math.max(latest,s.tick);
    n++;
  }
  console.log('PASS',aspect,n,'lateral turns, first and last arrival ticks',earliest,latest);
}
