// Two-sided triangle/edge tests on the opaque near mesh. Endpoint-only
// contacts are treated as touching rather than interpenetrating.
import * as T from '../../../sector-11/engine/three.js';
const worldBounds=new T.Box3(),hit=new T.Vector3(),ray=new T.Ray();
function facets(e,bounds){
  const {position}=e.mesh.geometry.attributes,I=e.mesh.geometry.index.array;
  const v=[];
  for(let i=0;i<position.count;i++)
    v.push(new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(e.t.matrix));
  const result=[];
  for(let j=0;j<I.length;j+=3){
    const f=[v[I[j]],v[I[j+1]],v[I[j+2]]];
    const box=new T.Box3().setFromPoints(f);
    if(bounds.intersectsBox(box))result.push({f,box});
  }
  return result;
}
function across(a,b){
  for(let j=0;j<3;j++){
    ray.origin.copy(a[j]);
    ray.direction.subVectors(a[(j+1)%3],a[j]);
    const length=ray.direction.length();
    if(length<.00002)continue;
    ray.direction.divideScalar(length);
    if(ray.intersectTriangle(...b,false,hit)){
      const d=hit.distanceTo(a[j]);
      if(d>.00001&&d<length-.00001)return true;
    }
  }
  return false;
}
export function collision(a,b,point){
  const common=worldBounds.copy(a.t.box).intersect(b.t.box);
  if(common.isEmpty())return false;
  for(const k of ['x','y','z'])if(common.max[k]-common.min[k]<.00001)return false;
  const aa=facets(a,common),bb=facets(b,common);
  for(const {f:u,box:m} of aa)for(const {f:v,box:n} of bb){
    if(m.intersectsBox(n)&&(across(u,v)||across(v,u))){
      point?.copy(hit);
      return true;
    }
  }
  return false;
}
