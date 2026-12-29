import assert from 'node:assert/strict';
import {createSpace} from '../../../sector-11/sim/space.js';
import {createNavigation} from '../../../sector-11/sim/navigation.js';
import {searcher} from '../../../sector-11/sim/search.js';
import {STATUE, PLAYER, WALK, DASH, HZ} from '../../../sector-11/sim/tuning.js';
import { buildMap } from '../../../sector-11/world/map.js';
import { gateShape, shape } from '../../../sector-11/sim/shapes.js';
import { LIMBS } from '../../../sector-11/sim/bodies.js';
import { geometry } from './sculpture.mjs';

for(const dir of [1,-1]){
  const m={
    floors:[{x:0,y:0,z:0,w:12,d:12,room:'g'},{x:2.5,z:-1.7*dir,y:6,w:5,d:3.5,room:'upper'}],
    spirals:[{x:0,z:0,y1:0,y2:6,start:0,arc:dir*1.5*Math.PI,inner:.93,outer:2.6,room:'spiral'}],
    cylinders:[{x:0,y:0,z:0,r:.5,h:9}],
  };
  const t=createSpace(m), g=createNavigation(m,t);
  const a=t.ground({x:2,y:0,z:-dir},STATUE),b=t.ground({x:2,z:-dir,y:6},STATUE);
  const ia=g.cell(a),ib=g.cell(b),field=g.flood(ia),road=searcher(g).path(ia,ib);
  assert(field.dist[ib]>0);
  assert(road.length>30);
  for(let i=1;i<road.length;i++) assert(t.clear(road[i-1],road[i],STATUE));
  for(const profile of [PLAYER,STATUE]) for(const r of [1.4,1.75,2.1]) {
    const p=t.ground({x:r,y:0,z:-.75*dir},profile);
    t.move(p,0,.75*dir,profile);
    for(let i=0;i<=240;i++){
      const angle=i*dir*1.5*Math.PI/240;
      const at={x:r*Math.cos(angle),z:r*Math.sin(angle),y:i/240*6};
      assert(!t.collision(at.x,at.y,at.z,profile),JSON.stringify({r,dir,at,profile}));
      t.move(p,at.x-p.x,at.z-p.z,profile);
      assert(Math.abs(p.y-at.y)<.01,JSON.stringify({r,dir,at,profile,p}));
    }
    t.move(p,.5,0,profile);
    assert.equal(p.room,'upper');
  }
}
console.log('PASS reachable helical stair, both directions, three radii, all profile clearances');

const map = buildMap();
const unlocked = createSpace(map, map.gates.map(g => gateShape(g,1)));
const rampList = unlocked.surfaces.filter(s => s.kind === 'ramp');
for (const profile of [PLAYER, STATUE]) for (const dir of [-1,1]) {
  for (const ramp of rampList) {
    const x = dir > 0 ? ramp.startX : ramp.x2;
    const z = dir > 0 ? ramp.startZ : ramp.z2;
    const y = dir > 0 ? ramp.y1 : ramp.y2;
    const dx = ramp.ax * dir, dz = ramp.az * dir;
    const p = unlocked.ground({ x: x - dx * 0.08, y, z: z - dz * 0.08 }, profile);
    for (let i = 0; i < (ramp.length + 0.16) / 0.04; i++) {
      const u = p.x, v = p.z;
      unlocked.move(p, 0.04 * dx, 0.04 * dz, profile);
      assert(Math.hypot(p.x-u,p.z-v) > 0.035, 'stair blocked ' + [ramp.room,ramp.id,i,dir,profile.r]);
      assert(!unlocked.collision(p.x,p.y,p.z,profile));
    }
    assert(Math.abs(p.y - (dir > 0 ? ramp.y2 : ramp.y1)) < 0.05);
  }
  const spiral = map.spirals[0];
  // At the lip, a statue's shoulders used to clip 4–6 cm of the real oak
  // handrail on the two outermost paths. Check those contacts explicitly
  // and run all five paths from the nearest body-clear positions.
  const tight = profile === STATUE;
  const radii = tight ? [1.5, 1.72, 1.91, 2.12, 2.27] : [1.44, 1.72, 1.91, 2.12, 2.36];
  for (const edge of [1.44,2.36]) {
    const theta=spiral.start+spiral.arc*.5;
    const x=spiral.x+edge*Math.cos(theta),z=spiral.z+edge*Math.sin(theta);
    assert.equal(Boolean(unlocked.collision(x,3,z,profile)),tight);
  }
  assert.ok(unlocked.collision(25.242,0,-15.095,profile),'foot inside the lower newel');
  for (const radius of radii) {
    function position(t) {
      const a = spiral.start + t * spiral.arc;
      return {
        x: spiral.x + radius * Math.cos(a), z: spiral.z + radius * Math.sin(a),
        y: spiral.y1 + (spiral.y2 - spiral.y1) * Math.max(0,Math.min(1,t)),
      };
    }
    const p = unlocked.ground(position(dir === 1 ? -0.01 : 1.01), profile);
    for (let i = 0; i <= 244; i++) {
      const goal = position(dir === 1 ? i / 240 : 1 - i / 240);
      unlocked.move(p,goal.x-p.x,goal.z-p.z,profile);
      assert(Math.hypot(p.x-goal.x,p.z-goal.z) <= 0.04, 'library helix blocked');
      assert(Math.abs(p.y-goal.y) <= 0.05, 'library helix height');
      assert(!unlocked.collision(p.x,p.y,p.z,profile));
    }
  }
}
console.log('PASS',rampList.length,'actual stairs including altar both ways for both profiles and 20 library spiral traversals');
for (const profile of [PLAYER,STATUE]) {
  const p = unlocked.ground({x:-14.5,y:6,z:24.92},profile);
  for (let i=0;i<580;i++) {
    unlocked.move(p,0.05,0,profile);
    assert.equal(p.room,'entry','bridge room should remain the high entry vestibule');
  }
  assert(Math.abs(p.x-14.5)<1e-5,'organ bridge traversable');
}
console.log('PASS bridge behind organ, both capsules, constant room');

let extended = 0;
for (const kind of ['pose', 'smallpose', 'head', 'smallhead']) for (let i=0; i<4; i++) {
  const { vertices: v } = geometry(kind + i);
  for (let j = 0; j < v.length; j += 3) {
    const x = v[j], y = v[j+1], z = v[j+2];
    assert(y >= -0.005 && y < STATUE.height);
    if (Math.hypot(x,z) <= STATUE.r) continue;
    extended++;
    assert(LIMBS[i].some(b => {
      const dy = Math.max(0, b.y + b.r - y, y - b.y - b.height + b.r);
      return Math.hypot(x - b.x, dy, z - b.z) <= b.r;
    }), 'hand outside collision proxy');
  }
}
console.log('PASS', extended, 'extended vertices across all 16 original sculpture meshes');

// A high-speed move still stops at a paper-thin barrier. A clear line of
// sight through a glass partition is not permission to walk through it.
const testMap = {
  floors: [{ x:0,y:0,z:0,w:20,d:30,room:'hall' }],
  boxes: [{ x:0,y:0,z:0,w:10,h:4,d:0.005,opaque:false }],
};
const glass = createSpace(testMap);
for (const profile of [PLAYER, STATUE]) {
  const p = glass.ground({x:0, y:0,z:2},profile);
  glass.move(p,0,-18,profile);
  assert(p.z >= profile.r);
  const a = { x:0,y:1,z:1 }, b = { x:0,y:1,z:-1 };
  assert(!glass.hit(a,b));
  assert(glass.hit(a,b,true));
  const low = shape({ x:0,y:profile.height-0.02,z:0,w:12,d:8,h:2 });
  assert(glass.collision(2,0,1,profile,null,[low]));
}
console.log('PASS thin partition, glass and low ceiling');

// On the level floor beside the returning chapel stair, motion parallel to
// the stairs has to slide laterally as well. The first rounded contact must
// neither block the aisle nor add free movement to the step.
const sideWalk = createSpace(buildMap());
for (const profile of [PLAYER, STATUE]) for (const speed of [WALK, DASH]) {
  const p = sideWalk.ground({ x:profile===PLAYER ? 6.66591 : 6.728, y:-6, z:2.4968 }, profile);
  const step = speed/HZ;
  for (let i=0; i<24; i++) {
    const x=p.x, z=p.z;
    sideWalk.move(p,0,-step,profile);
    assert(Math.hypot(p.x-x,p.z-z)<=step+1e-6);
    assert(p.z<z-.21*step);
    assert.equal(p.y,-6);
    assert(!sideWalk.collision(p.x,p.y,p.z,profile));
  }
}
console.log('PASS level walk and sprint along the descending chapel flight');

let approaches=0;
// Start just outside the circular section of the toe. Test the left and
// right sides of both ascending and descending stairs at oblique angles.
for (const reverse of [false,true]) for (const yaw of [-2.1,-Math.PI/2,0,.721,Math.PI/2]) {
  const ax=Math.cos(yaw), az=Math.sin(yaw);
  const from=reverse ? {x1:5*ax,z1:5*az,y1:2,x2:0,z2:0,y2:0}
                     : {x2:5*ax,z2:5*az,y2:2,x1:0,z1:0,y1:0};
  const t=createSpace({floors:[{x:0,z:0,y:0,w:14,d:14,room:'level'}],
    ramps:[{...from,w:2,room:'stair'}]});
  for (const profile of [PLAYER,STATUE]) for (const speed of [WALK,DASH])
    for (const dir of [-1,1]) for (const depth of [.042,.083,.185,.55,.948]) {
      const side=dir*(1+profile.r*Math.sqrt(1-(1-depth)**2)+1e-4);
      const run=profile.r*depth/.4, step=speed/HZ;
      const p=t.ground({x:run*ax-side*az,y:0,z:run*az+side*ax},profile);
      for(let j=0;j<30;j++) {
        const x=p.x,z=p.z;
        t.move(p,step*ax,step*az,profile);
        assert(Math.hypot(p.x-x,p.z-z)<=step+1e-6);
        assert(!t.collision(p.x,p.y,p.z,profile));
        assert.equal(p.y,0);
        assert((p.x-x)*ax+(p.z-z)*az>0, [yaw,reverse,dir,depth,profile.r,j]);
      }
      assert((p.x*ax+p.z*az-run)>step*24);
      approaches++;
    }
}
console.log('PASS',approaches,'riser contact sweeps at varying depths and azimuths');
