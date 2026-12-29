// Take a real sighting in the aisle and turn away using the same input
// units as the browser. Interrupt the blind interval twice before allowing
// the first hunter to move.
import assert from 'node:assert/strict';
import {createSimulation,prewarm} from '../../../sector-11/sim/index.js';
import {buildMap} from '../../../sector-11/world/map.js';
import {geometry} from './packed.mjs';

const map=buildMap();
assert.equal([...prewarm(map,geometry)].at(-1),1);
const stance=h=>[h.x,h.y,h.z,h.yaw,h.pose,h.expression];
for(const [level,delay] of Object.entries({normal:5,easy:14,hard:5,nightmare:5})){
  for(const aspect of [16/9,812/375]){
    const sim=createSimulation(map,{level,seed:1,geometry});
    const s=sim.state,h=s.hunters[0],start=stance(h);
    assert.equal(s.hunters.length,3);
    const tick=()=>sim.step({},aspect);
    const turn=()=>sim.look(Math.PI/.004,0);
    for(let glance=0;glance<3;glance++){
      for(let i=0;i<18;i++){
        tick();
        assert(h.frozen&&h.visible&&!h.speed);
        assert.deepEqual(stance(h),start);
      }
      turn();
      for(let i=1;i<delay;i++){
        tick();
        assert(!h.visible&&h.frozen&&!h.speed);
        assert.deepEqual(stance(h),start);
      }
      if(glance<2)turn();
    }
    tick();
    assert(!h.visible&&!h.frozen);
    for(let k=0;k<24;k++)tick();
    assert.notDeepEqual(stance(h),start);
    turn();
    tick();
    assert(h.frozen&&h.visible&&!h.speed);
    const after=stance(h);
    for(let k=0;k<14;k++)tick();
    assert.deepEqual(stance(h),after);
  }
  console.log('PASS',level,delay,'unseen ticks, uninterrupted and reset, two ratios');
}
