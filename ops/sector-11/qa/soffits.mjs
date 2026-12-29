// Check crossings in the actual world-space vertices of both render LODs.
// Structural walls on upper floors, vaults, stairs, columns and their
// mouldings can span floors by design. Beneath an intact slab the crypt
// meshes must stay under the paving. Props cannot straddle a higher floor.
import assert from 'node:assert/strict';
import {Vector3,Box3} from '../../../sector-11/engine/three.js';
import {makeScene} from './model.mjs';

const {yard,map}=await makeScene();
const point=new Vector3(), bounds=new Box3();
const lower=new Set(map.rooms.filter(z=>z.y2<=0).map(z=>z.id));
const props=new Set(map.props);
let count=0, checks=0, vertices=0;
const failures=[];
for(const {a,b,items} of yard.batches)for(const handle of items){
  const {room,p,matrix}=handle;
  if(!handle.active||handle.dynamic)continue;
  const sub=lower.has(room);
  const mounted=props.has(p)&&p.scale>0;
  if(!sub&&!mounted&&a.name!=='pentice')continue;
  for(const mesh of [a,b]){
    if(!mesh)continue;
    count++;
    const g=mesh.geometry;
    bounds.copy(g.boundingBox).applyMatrix4(matrix);
    const {min,max}=bounds;
    for(const f of map.floors){
      const x0=f.x-f.w/2,z0=f.z-f.d/2,x1=x0+f.w,z1=z0+f.d;
      const y=f.y;
      if(max.x<=x0||min.x>=x1||max.z<=z0||min.z>=z1)continue;
      if(max.y<=y+.007||min.y>=y-.035)continue;
      if(!((sub&&y===0)||(mounted&&p.y<y-.22)||(a.name==='pentice'&&y===6)))continue;
      checks++;
      let rise=0, location;
      const v=g.attributes.position;
      for(let j=0;j<v.count;j++){
        vertices++;
        point.fromBufferAttribute(v,j).applyMatrix4(matrix);
        if(point.x<=x0+.002||point.x>=x1-.002||point.z<=z0+.002||point.z>=z1-.002)continue;
        if(point.y-y>rise){rise=point.y-y;location=point.toArray();}
      }
      if(rise>.007)failures.push({room,model:mesh.name,deck:f.room,y,rise,location});
    }
  }
}
yard.dispose();
console.log({count,checks,vertices});
assert.deepEqual(failures,[],'Protrusions above floor levels: '+JSON.stringify(failures));
console.log('PASS basement, pentice and furnished floor crossings');
