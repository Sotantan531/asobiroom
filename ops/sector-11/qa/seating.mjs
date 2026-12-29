// Check every pickup candidate in the built scene, regardless of seed.
// Work in metres using the rendered near mesh, not simulation bounds.
import assert from 'node:assert/strict';
import * as T from '../../../sector-11/engine/three.js';
import {probes} from './probes.mjs';
import {collision} from './facets.mjs';

const {entries,dispose}=await probes({allSites:true});
const ray=new T.Raycaster(),q=new T.Vector3(),down=new T.Vector3(0,-1,0);
const portable=new Set(['shard','gear','key','record']);
const seat=new Set(['shard cradles','spare wheel axle']);
const summary={},mm=v=>+(v*1000).toFixed(3);
function measured(label,gap,low,high,name=''){
  const row=summary[label]??={count:0,minMm:Infinity,maxMm:-Infinity};
  row.count++;
  row.minMm=Math.min(row.minMm,mm(gap));
  row.maxMm=Math.max(row.maxMm,mm(gap));
  assert(gap>=low&&gap<=high,`${name} ${label} has ${mm(gap)} mm clearance`);
}
// The spare gear hangs from the spindle. Probe the full bearing surface
// from inside, at the front, midplane and back of the unchamfered bore.
function bearing(wheel,axle){
  const M=wheel.t.matrix;
  const rotation=new T.Matrix4().extractRotation(M);
  const origin=new T.Vector3().setFromMatrixPosition(M),v=new T.Vector3();
  const dir=new T.Vector3();
  for(const z of [-.028,0,.028]){
    const start=v.set(0,0,z).applyMatrix4(rotation).add(origin);
    for(let i=0;i<144;i++){
      const u=Math.PI*(i+.317)/72;
      ray.set(start,dir.set(Math.cos(u),Math.sin(u),0).transformDirection(rotation));
      ray.far=.035;
      const rim=ray.intersectObject(wheel.mesh,false)[0]?.distance;
      const pin=ray.intersectObject(axle.mesh,false)[0]?.distance;
      measured('hub',rim-pin,.00045,.00145);
    }
  }
}
function gapToSurface(e,candidates){
  const pts=e.mesh.geometry.attributes.position,by=[];
  for(let i=0;i<pts.count;i++)
    by.push(new T.Vector3().fromBufferAttribute(pts,i).applyMatrix4(e.t.matrix));
  by.sort((a,b)=>a.y-b.y);
  let best=Infinity,surface;
  const poses=new Set();
  for(const v of by){
    if(v.y>by[0].y+.024||poses.size>=351)break;
    const k=Math.round(v.x*540)+' '+Math.round(v.z*540);
    if(poses.has(k))continue;
    poses.add(k);
    ray.set(q.copy(v).addScaledVector(down,-.025),down);
    ray.far=.233;
    for(const o of candidates)if(ray.ray.intersectsBox(o.t.box)){
      const hit=ray.intersectObject(o.mesh,false)[0];
      if(hit&&hit.distance-.025<best){
        best=hit.distance-.025;
        surface=o;
      }
    }
  }
  return {best,surface};
}
for(const e of entries){
  if(!e.p.id||!portable.has(e.p.type))continue;
  const pedestal=seat.has(e.id),type=pedestal?'stand':e.p.type;
  const box=e.t.box.clone().expandByScalar(.195);
  const accepts=o=>{
    if(o===e||o.t.dynamic||!box.intersectsBox(o.t.box))return false;
    if(pedestal)return o.id==='reliquary';
    if(type==='gear'||type==='shard')return seat.has(o.id)&&o.p.id===e.p.id;
    if(type==='key')return o.id==='abbey drawing';
    return !portable.has(o.p.type);
  };
  const {best,surface}=gapToSurface(e,entries.filter(accepts));
  if(type==='gear'){
    measured('teeth',best,.024,.032,e.p.id);
    bearing(e,surface);
  }else measured(type,best,-.0001,.003,e.p.id);
  const point=new T.Vector3();
  assert(!collision(e,surface,point),`${e.p.id} ${e.id} penetrates ${surface.id} at ${point.toArray()}`);
}
dispose();
assert.deepEqual(Object.fromEntries(Object.entries(summary).map(([k,r])=>[k,r.count])),
  {stand:16,shard:15,key:1,record:10,teeth:1,hub:432});
console.log(JSON.stringify(summary));
