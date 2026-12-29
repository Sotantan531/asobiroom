// The sightline of every open arch reaches the court, but only three
// of the bays physically lead there. Exercise the actual swept collision
// both ways, from the western arm of the crossing to behind the fountain.
import assert from 'node:assert/strict';
import {buildMap} from '../../../sector-11/world/map.js';
import {createSpace} from '../../../sector-11/sim/space.js';
import {DASH, HZ, PLAYER, STATUE, horizontal} from '../../../sector-11/sim/tuning.js';

const map=buildMap(),space=createSpace(map);
const bays=map.portals.filter(p=>p.a==='procession'&&p.b==='court');
assert.equal(bays.length,9);
assert.deepEqual(bays.filter(p=>p.gardenStep).map(p=>p.z),[-7,1,13]);
assert.equal(map.props.filter(p=>p.room==='procession'&&/^saint\d+$/.test(p.id)).length,18);

for(const profile of [PLAYER,STATUE]){
  const rate=(profile===PLAYER?DASH:3.5)/HZ;
  let passages=0,steps=0;
  function run(path){
    const [[x,z],...rest]=path;
    const p=space.ground({x,z,y:0},profile),room=p.room;
    for(const [x,z] of rest){
      const goal={x,y:0,z};
      assert(space.clear(p,goal,profile),JSON.stringify({from:p,goal,profile}));
      const count=Math.ceil(horizontal(p,goal)/rate);
      const dx=(x-p.x)/count,dz=(z-p.z)/count;
      for(let k=0;k<count;k++){
        space.move(p,dx,dz,profile);
        assert.equal(p.y,0);
        assert(!space.collision(p.x,p.y,p.z,profile));
        steps++;
      }
      assert(horizontal(p,goal)<.000001,'should clear the posts without sliding');
    }
    assert.equal(p.room,room==='court'?'procession':'court');
    passages++;
  }
  for(const {gardenStep,z} of bays){
    if(!gardenStep){
      const a=space.ground({x:-14,y:0,z},profile);
      assert(!space.clear(a,{x:-18.6,y:0,z},profile),'carved rail must obstruct bodies');
      continue;
    }
    // An oblique dash should not clip a plinth on either side of the
    // painted gap. The larger body has to be able to follow it.
    for(const delta of [-1.1,-.58,-.25,0,.25,.58,1.1]){
      const cross=z+delta;
      const by=z<0?-4:z>10?10:3.25;
      const path=[[-11.8,3],[-14,3],[-14,cross],[-18.6,cross],
        [-18.6,by],[-27,by],[-27,0]];
      run(path);
      run(path.reverse());
    }
  }
  console.log('PASS',profile===PLAYER?'player':'statue',passages,'crossings',steps,'steps');
}
