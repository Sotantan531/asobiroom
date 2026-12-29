// Verify two physical routes off the previously blind end of the high walk.
// Keep the archive accessible only from the intended side of the key.
import assert from 'node:assert/strict';
import {buildMap} from '../../../sector-11/world/map.js';
import {setbacks} from '../../../sector-11/world/moon.js';
import {STATUE,PLAYER,distance,facing} from '../../../sector-11/sim/tuning.js';
import {createSpace} from '../../../sector-11/sim/space.js';
import {createVision} from '../../../sector-11/sim/vision.js';
import {createNavigation} from '../../../sector-11/sim/navigation.js';
import {doorShape,gateShape} from '../../../sector-11/sim/shapes.js';
import {searcher} from '../../../sector-11/sim/search.js';
import {geometry} from './packed.mjs';

const map=buildMap(), doors=map.doors.map(d=>({...d,locked:true,angle:0}));
const gates=map.gates.map(g=>({...g,progress:0}));
const space=createSpace(map,[...doors.map(o=>doorShape(o)),...gates.map(o=>gateShape(o))]);
const nav=createNavigation(map,space),view=createVision(space,geometry);
nav.refresh(doors,gates);
const run=searcher(nav);
const z=-21.46,look=(a,b)=>{
  const eye={x:a.x,y:a.y+PLAYER.eye,z:a.z,pitch:0,yaw:facing(a,b),near:.035,far:120,fov:68};
  view.setCamera(eye,16/9);
  return view.visible({...b,yaw:facing(b,a),expression:1,pose:1});
};
const point=(x,z0=z,y=6)=>space.ground({x,y,z:z0},STATUE);
const left=point(9.53),right=point(20.67);
assert.equal(left.room,'eastLoft');
assert.equal(right.room,'abbot');
const blocked=nav.blocked.slice();
for(const [a,b] of [[left,right],[right,left]]){
  for(const body of [PLAYER,STATUE]){
    // Two shoulder widths, including the near side of both jambs.
    for(let shift=-.72;shift<.74;shift+=.12){
      const p=space.ground({...a,z:z+shift},body);
      const dest=space.ground({...b,z:z+shift},body);
      assert(space.clear(p,dest,body));
      for(let i=0;i<280;i++){
        space.move(p,(b.x-a.x)/280,0,body);
        assert.equal(p.y,6);
      }
      assert(distance(p,dest)<1e-6);
      assert(look(p,a));
    }
  }
  // Now force the stair-landing route by barring only this vault, with
  // the book switch and all crossing gates still in their initial states.
  for(const detour of [false,true]){
    nav.blocked.set(blocked);
    if(detour)for(const p of nav.points){
      if(p.y===6&&p.x>12&&p.x<14&&p.z<-19&&p.z>-24)nav.blocked[p.id]=1;
    }
    const path=run.path(nav.cell(a),nav.cell(b));
    const rooms=[...new Set(path.map(p=>space.surfaces[p.floor].room))];
    assert(path.length>1 && path.every(p=>p.y===6));
    assert.equal(rooms.includes('reading'),detour);
    const metres=path.slice(1).reduce((d,q,i)=>d+distance(path[i],q),0);
    console.log(detour?'detour':'direct',rooms,metres.toFixed(2),'m');
  }
}
for(let x=11.8;x<15.25;x+=.125){
  const u=point(x),v=point(x,z,0);
  assert.equal(u.room,'abbot');
  assert.equal(v.room,'east');
  const upper={...u,y:u.y+1.6},lower={...v,y:v.y+1.6};
  assert(space.hit(upper,lower)&&space.hit(lower,upper));
}
console.log('PASS upper passage, capsule clearance, low-gallery separation, second exit');

// The shortened west gallery retains a continuous walking line, even
// beside the stone responds. The recessed rail stops both bodies. A
// clear vertical sight line at that lip closes again over the landing.
let checks=0;
for(const body of [PLAYER,STATUE]){
  const north=space.ground({x:-9.73,y:6,z:-17.34},body);
  const south=space.ground({...north,z:17.34},body);
  assert(space.clear(north,south,body),'west arcade link');
  for(const start of setbacks.starts){
    const z=start+setbacks.length/2;
    const player=space.ground({...north,z},body);
    space.move(player,3,0,body);
    assert(player.x<setbacks.lip-body.r&&player.x>setbacks.lip-body.r-.32);
    assert.equal(player.y,6);
    const ray=(x,z)=>space.hit({x,y:7.6,z},{x,y:1.6,z});
    assert(!ray(-8.26,z));
    assert(ray(-8.26,start+.32));
    assert(ray(-9.73,z));
    checks++;
  }
}
console.log('PASS west gallery through-route, open light wells, curb and solid landings',checks);
