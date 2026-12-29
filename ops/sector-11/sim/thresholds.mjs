// Every real leaf, pivot and frame. Verify camera rays and capsule passage
// during an actual hinge cycle, including a crack too small to walk through.
import assert from 'node:assert/strict';
import { buildMap } from '../../../sector-11/world/map.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { createNavigation } from '../../../sector-11/sim/navigation.js';
import { mechanisms } from '../../../sector-11/sim/mechanisms.js';
import { createVision } from '../../../sector-11/sim/vision.js';
import { DT, MECHANISM as M, STATUE, PLAYER, facing } from '../../../sector-11/sim/tuning.js';
import { geometry } from './packed.mjs';

const map=buildMap();
let poses=0, previews=0, hidden=0, frames=0, passes=0, arrivals=0;
for(const source of map.doors) for(const sign of [-1,1]) {
  const space=createSpace(map);
  const nav=createNavigation(map,space);
  const a=Math.cos(source.rot), b=Math.sin(source.rot);
  const local=(u,v,y=0)=>({
    x:source.x+u*a+v*b*sign, y:source.y+y, z:source.z-u*b+v*a*sign,
  });
  const half=source.w/2;
  const me=space.ground(local(half,.8),PLAYER);
  const state={time:0,key:true,player:me,hunters:[]};
  const machine=mechanisms(map,state,space,nav,()=>{});
  const d=state.doors.find(q=>q.id===source.id);
  const leaf=machine.body(d);
  const view=createVision(space,geometry);
  const pane=(u)=>!!space.hit(local(u,-.8,1.5),local(u,.8,1.5));
  const latch=d.w-.015;
  function traverse(expected) {
    for(const profile of [PLAYER,STATUE]) {
      const start=space.ground(local(half,.8),profile), end=space.ground(local(half,-.8),profile);
      assert.equal(space.clear(start,end,profile),expected,'passage '+d.id);
      // The same capsule tries to cross in one large move. Subdivision
      // should still stop it before the leaf, even during a preview.
      space.move(start,end.x-start.x,end.z-start.z,profile);
      const residual=Math.hypot(start.x-end.x,start.z-end.z);
      assert(expected?residual<.001:residual>.35,'stride through door '+d.id);
      passes++;
    }
  }
  // Stand at the latch with the other body beyond the sweep. Some doorways
  // have return walls or piers, so use the nearest clear stance from a fixed
  // list. Stance selection never reads the visibility result.
  function stance(profile,side,depths) {
    const clear=depths.map(t=>local(latch,t*side))
      .find(p=>!space.collision(p.x,p.y,p.z,profile));
    assert(clear,'no clear latch-side position '+d.id);
    return space.ground(clear,profile);
  }
  Object.assign(me,stance(PLAYER,1,[.69,.72,.77,.84,.91,1.1]));
  const camera={x:me.x,y:me.y+PLAYER.eye,z:me.z};
  const opponent=stance(STATUE,-1,[1.54,1.6,1.7,1.84,2.12,2.38,2.54,2.68,2.87,3]);
  Object.assign(camera,{pitch:0,yaw:facing(camera,opponent),fov:68,near:.035,far:120});
  Object.assign(opponent,{yaw:facing(opponent,camera),pose:0,expression:1,id:0});
  state.hunters.push(opponent);
  function seen() {
    view.setCamera(camera,16/9,machine.opticalRevision);
    return view.visible(opponent);
  }
  function cycle(kind,ticks) {
    machine.request(d,me,kind);
    for(let i=0;i<ticks;i++){
      const previous=d.angle, rev=machine.opticalRevision;
      state.time+=DT;
      machine.tick();
      assert(Math.abs(d.angle-previous)<=M.speed*DT+1e-9,'angular jump');
      assert.equal(machine.opticalRevision-rev,Number(d.angle!==previous));
      assert(Math.abs(leaf.x-(d.x+Math.cos(d.rot+d.angle)*half))<1e-8);
      assert(Math.abs(leaf.z-(d.z-Math.sin(d.rot+d.angle)*half))<1e-8);
      assert(!space.collision(me.x,me.y,me.z,PLAYER));
      assert(!space.collision(opponent.x,opponent.y,opponent.z,STATUE));
      frames++;
    }
  }
  assert(pane(half) && pane(latch));
  traverse(false);
  assert(!seen(),'closed leaf failed to cover GLB '+d.id);
  hidden++;
  cycle('peek',36);
  assert.equal(d.angle,sign*M.crack);
  assert(pane(half),'peek exposed entire centre '+d.id);
  assert(!pane(latch),'missing latch crack '+d.id);
  traverse(false);
  assert(seen(),'statue missed in latch gap '+d.id);
  previews++;
  cycle('use',64);
  assert.equal(d.angle,sign*M.swing);
  assert(!pane(half));
  traverse(true);
  assert(seen(),'statue missed at open leaf '+d.id);
  arrivals++;
  cycle('use',64);
  assert.equal(d.angle,0);
  assert(!seen(),'stale door sight '+d.id);
  assert(pane(half)&&pane(latch));
  traverse(false);
  poses++;
}
assert.equal(poses,map.doors.length*2);
assert.equal(previews,poses);
assert.equal(arrivals,hidden);
console.log('PASS hinge cycles, sealed, peek, open, resealed',{poses,frames,passes,hidden,previews,arrivals});
