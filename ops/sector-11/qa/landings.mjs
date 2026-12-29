// Reproducible off-axis views for sight.py --points. Include high, low
// and transverse views past the stair spindles as well as both approaches.
import assert from 'node:assert/strict';
import {buildMap} from '../../../sector-11/world/map.js';
import {createSpace} from '../../../sector-11/sim/space.js';
import {gateShape,doorShape} from '../../../sector-11/sim/shapes.js';
import {PLAYER} from '../../../sector-11/sim/tuning.js';

const map=buildMap(),space=createSpace(map),points={};
const orientations=[[0,-.22],[Math.PI,.17],[-.63,.67],[1.41,.27],[-1.88,.1],[.62,.71]];
for(const f of space.surfaces){
  if(f.kind==='floor')continue;
  const openAltar=f.room==='seal';
  const moving=[...map.doors.map(d=>doorShape(d)),...map.gates.map(g=>
    gateShape(g,Number(openAltar&&['mensa','predella'].includes(g.id))))];
  const before=Object.keys(points).length;
  for(let i=1;i<=9;i++){
    const t=.03+.093*i,y=f.y1+(f.y2-f.y1)*t;
    for(const [j,[yaw,pitch]] of orientations.entries()){
      let x,z;
      const lateral=(i+j)%2?.64:-.601;
      if(f.kind==='ramp'){
        x=f.startX+t*f.length*f.ax+lateral*f.az;
        z=f.startZ+t*f.length*f.az-lateral*f.ax;
      }else{
        const r=.5*(f.inner+f.outer)+lateral*.42;
        const theta=f.start+f.dir*t*f.span;
        x=f.x+r*Math.cos(theta);z=f.z+r*Math.sin(theta);
      }
      if(space.collision(x,y,z,PLAYER,null,moving))continue;
      points[[f.room,f.id,i,j].join('-')]={room:f.room,x,y:y+PLAYER.eye,z,yaw,pitch,fov:68,openAltar};
    }
  }
  assert.ok(Object.keys(points).length>before,'missing stair '+f.id);
}
console.log(JSON.stringify(points));
