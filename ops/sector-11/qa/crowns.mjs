// Check adjacent groins at the spring of every walkable portal. A
// keystone can fall into the opening, above the head of the walking
// capsule but still below the top edge of a raised gate.
import assert from 'node:assert/strict';
import {Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Vector3} from '../../../sector-11/engine/three.js';
import {makeScene} from './model.mjs';

const {yard,map}=await makeScene();
const mat=new MeshBasicMaterial({side:DoubleSide}),bays=[];
for(const {a,b,items} of yard.batches){
  if(!a.name.startsWith('bay'))continue;
  for(const t of items)for(const lod of [a,b]){
    if(!lod)continue;
    const o=new Mesh(lod.geometry,mat);
    const box=lod.geometry.boundingBox.clone().applyMatrix4(t.matrix);
    o.matrixWorld.copy(t.matrix);
    bays.push({o,box,id:lod.name,room:t.room,t});
  }
}
const dir=new Vector3(0,1,0),p=new Vector3(),hits=[],cast=new Raycaster();
const types=new Set(['arc','door','iron','books','stone','exit']);
let openings=0,checks=0,blocked=0;
for(const {cuts} of map.walls)for(const gap of cuts){
  if(!types.has(gap.type))continue;
  const {x,y,z,w,h,d,rot}=gap,c=Math.cos(rot),s=Math.sin(rot);
  const tag=[gap.room,gap.id||gap.type,x,y,z].join(' ');
  openings++;
  const samples=2*Math.ceil(w/.121);
  let max=0,area=0,where;
  for(let n=0;n<=samples;n++)for(const side of [-1,1])for(const k of [.052,.187,.306]){
    const u=(w-.32)*(n/samples-.5),v=side*(d*.5+k);
    p.set(x+u*c+v*s,y+1.884,z-u*s+v*c);
    cast.set(p,dir);
    cast.far=h-1.884;
    checks++;
    for(const q of bays){
      if(!cast.ray.intersectsBox(q.box))continue;
      hits.length=0;
      cast.intersectObject(q.o,false,hits);
      if(!hits.length)continue;
      const below=h-hits[0].distance-1.884;
      if(below>.055)area++;
      if(below>max){
        max=below;
        where=[q.room,q.id,p.x.toFixed(2),p.z.toFixed(2)].join(' ');
      }
    }
  }
  if(area>0){
    blocked++;
    console.log(tag,'lower by',max.toFixed(3),area,where);
  }
}
mat.dispose();yard.dispose();
console.log({openings,checks,blocked});
assert(openings>=74&&checks>10000);
assert.equal(blocked,0);
console.log('PASS vault clearances above doorways, both LODs');
