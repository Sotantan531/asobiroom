// Culling must not turn a light off when crossing an arbitrary room seam.
import assert from 'node:assert/strict';
import * as T from '../../../sector-11/engine/three.js';
import {Volumes,REACH} from '../../../sector-11/engine/volumes.js';
import {buildMap} from '../../../sector-11/world/map.js';
import {beam} from '../../../sector-11/world/moon.js';

const map=buildMap(),v=new Volumes(map);
assert.equal(map.shafts.length,9);
const windows=map.walls.flatMap(w=>w.cuts).filter(c=>c.type==='glass');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,[a,b]);
for(const p of map.shafts){
  const glass=windows.find(w=>w.room===p.room&&w.z===p.z&&Math.abs(p.x-w.x)<.35);
  assert(glass);
  close(p.y,glass.y+glass.h*.5);
  close(p.w,glass.w);
  close(p.h,glass.h);
  close(p.rise??beam.rise,glass.rise);
  close(Math.sin(glass.rot),-1);
  // A beam tilted toward the sanctuary crosses the north end of its
  // source bay before hitting stone. Both outer corners must stay in it.
  if(p.room==='nave'){
    for(const dz of [-p.w/2,p.w/2])for(const dx of [0,4,8,12,13.64]){
      const end=new T.Vector3(p.x+dx,p.y+p.h/2+beam.rise-dx*p.fall,p.z+dz+dx*p.drift);
      if(end.y>.032)assert(v.extents[0].containsPoint(end),end.toArray().join(','));
    }
  }
}
const c=new T.PerspectiveCamera(68,1.778,.035,120),ray=new T.Ray();
const t=new T.Vector3(),p=new T.Vector3();
let scans=0,inBounds=0,none=0,max=0,combined=0;
function sweep(x,y,z,yaw,pitch,aspect=1.778){
  c.aspect=aspect;
  c.updateProjectionMatrix();
  c.position.set(x,y,z);
  c.rotation.set(pitch,-yaw,0,'YXZ');
  c.updateMatrixWorld();
  const count=v.select(c),active=v.low.slice(0,count).map(u=>u.w);
  max=Math.max(max,count);
  if(!count)none++;
  if(count>1)combined++;
  ray.origin.copy(c.position);
  for(let i=0;i<=15;i++)for(let j=0;j<=10;j++){
    ray.direction.set(2*i/15-1,.2*j-1,.5).unproject(c).sub(c.position).normalize();
    for(let k=0;k<v.extents.length;k++){
      const b=v.extents[k];
      scans++;
      if(!b.containsPoint(ray.origin)){
        if(!ray.intersectBox(b,t)||t.distanceTo(c.position)>REACH)continue;
        p.copy(t).project(c);
        if(p.z< -1)continue;
      }
      inBounds++;
      assert(active.includes(k+1),'missing bounds '+[k+1,x,y,z,yaw,pitch]);
    }
  }
  return active;
}
for(const f of map.floors){
  for(const aspect of [4/3,16/9,812/375]){
    for(let k=0;k<12;k++)sweep(f.x,f.y+1.62,f.z,k*Math.PI/6,.57*Math.sin(k*.81),aspect);
  }
}
for(const dx of [-.06,-.001,.001,.06]){
  assert(sweep(-11.14+dx,1.62,3,-1.472,.043).includes(4));
  assert(sweep(17.6+dx,1.62,4.14,1.217,.116).includes(2));
  assert(sweep(17.6+dx,7.62,-3,1.55,-.1).includes(2));
}
assert(combined>0&&none>0);
console.log('PASS',{glazing:map.shafts.length,scans,inBounds,none,combined,max});
