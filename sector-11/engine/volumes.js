import * as T from './three.js';
import {beam,burial} from '../world/moon.js';

// World-space bounds of the light paths, not the observer's room. Several
// can be visible together through an arcade, a stair or an open gate.
export const REACH=36;
export function envelopes(map){
  const {shafts:s}=map;
  const limits=(x,y,z,u,v,w)=>new T.Box3(new T.Vector3(x,y,z),new T.Vector3(u,v,w));
  const library=new T.Box3();
  for(const i of [6,7,8]){
    const {x,y,z,w,h,rise,depth,drift}=s[i];
    library.union(limits(x,0,z-w*.5,x+depth,y+h*.5+rise,z+w*.5+depth*drift));
  }
  return [
    limits(beam.wall,.032,-18+Math.min(0,14*beam.drift),
      beam.wall+14,beam.sill+beam.height+beam.rise,18+Math.max(0,14*beam.drift)),
    library,
    limits(burial.x-2.58,-6.3,burial.z-3.51,burial.x+1.24,-.69,burial.z+.94),
    limits(-16.87,.08,-17,-10.87,5.51,19),
    limits(16.78,-4.1,-13.95,27,-.7,-2.14),
  ];
}

export class Volumes {
  constructor(map){
    this.extents=envelopes(map);
    this.low=this.extents.map(()=>new T.Vector4());
    this.high=this.extents.map(()=>new T.Vector3());
    this.frustum=new T.Frustum();
    this.matrix=new T.Matrix4();
  }
  select(camera){
    const {frustum,matrix,low,high,extents}=this;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let count=0;
    for(let i=0;i<extents.length;i++){
      const b=extents[i];
      if(!frustum.intersectsBox(b)||b.distanceToPoint(camera.position)>REACH)continue;
      low[count].set(b.min.x,b.min.y,b.min.z,i+1);
      high[count].copy(b.max);
      count++;
    }
    return count;
  }
}
