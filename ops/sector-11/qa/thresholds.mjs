// The map may declare a clear opening while a mesh from the adjoining
// room still crosses it. For every passable lane cast through both printed
// LODs at foot, torso and eye heights. Sliding and hinged bodies are
// checked separately. A false wall can be just one face thick.
import assert from 'node:assert/strict';
import {Box3,Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Vector3} from '../../../sector-11/engine/three.js';
import {createSpace} from '../../../sector-11/sim/space.js';
import {heightAt} from '../../../sector-11/sim/terrain.js';
import {PLAYER} from '../../../sector-11/sim/tuning.js';
import {makeScene} from './model.mjs';

const {yard,map}=await makeScene(),space=createSpace(map);
const mat=new MeshBasicMaterial({side:DoubleSide});
function ground(p){
  let closest=Infinity,level;
  for(const floor of space.bins.at(p.x,p.z).floors){
    const h=heightAt(floor,p.x,p.z,PLAYER.r),d=Math.abs(h-p.y);
    // Behind the altar the old floor is still present beneath the
    // stairs. A lane cannot start inside the inclined slab.
    if(d<closest&&!space.collision(p.x,h,p.z,PLAYER)){closest=d;level=h;}
  }
  if(closest>.64)return;
  return space.ground({...p,y:level},PLAYER);
}
const objects=[];
for(const {a,b,items} of yard.batches)for(const t of items){
  if(t.dynamic||!t.active||t.transparent)continue;
  for(const g of [a,b]){
    if(!g)continue;
    const m=new Mesh(g.geometry,mat);
    m.matrixWorld.copy(t.matrix);
    const box=g.geometry.boundingBox.clone().applyMatrix4(t.matrix);
    objects.push({m,box,id:g.name,lod:g===a?'near':'far'});
  }
}
const caster=new Raycaster(),origin=new Vector3(),dir=new Vector3(),hits=[];
let openings=0,lanes=0,tests=0;
const skipped=[],issues=new Map(),types=new Set(['arc','door','iron','books','stone','exit']);
for(const {cuts} of map.walls)for(const gap of cuts){
  if(!types.has(gap.type))continue;
  const {x,y,z,w,d,rot}=gap, c=Math.cos(rot),s=Math.sin(rot);
  const width=w/2-PLAYER.r-.034, depth=d/2+.524, n=Math.ceil(width/.145);
  const end=(u,v)=>({x:x+u*c+v*s,y,z:z-u*s+v*c});
  const bounds=new Box3().setFromPoints([end(-width,-depth),end(width,depth)]);
  bounds.max.y+=PLAYER.height+.64;
  bounds.min.y-=.64;
  const near=objects.filter(o=>o.box.intersectsBox(bounds));
  let count=0;
  for(let i=-n;i<=n;i++){
    const u=i*width/n;
    const a=ground(end(u,-depth)),b=ground(end(u,depth));
    if(!a||!b||!space.clear(a,b,PLAYER))continue;
    count++;
    // Only three lower jambs are also the bottom of a flight. Follow
    // the grade and allow the height of the nosing at the riser.
    dir.set(b.x-a.x,b.y-a.y,b.z-a.z);
    caster.far=dir.length();
    dir.normalize();
    for(const h of [.164,.29,.457,.643,.818,.943,1.093,1.256,1.441,1.625,1.732]){
      if(h<.205&&Math.abs(a.y-b.y)>.01)continue;
      origin.set(a.x,a.y+h,a.z);
      caster.set(origin,dir);
      tests++;
      for(const o of near){
        hits.length=0;
        if(!caster.ray.intersectsBox(o.box))continue;
        caster.intersectObject(o.m,false,hits);
        if(!hits.length)continue;
        const tag=[gap.room,gap.id||gap.type,x,y,z,o.id,o.lod].join(' ');
        const note=issues.get(tag)||{rays:0,low:h,high:h};
        note.rays++;
        note.low=Math.min(note.low,h);
        note.high=Math.max(note.high,h);
        issues.set(tag,note);
      }
    }
  }
  if(!count)skipped.push([gap.id||gap.room,gap.type,x,y,z]);
  else openings++;
  lanes+=count;
}
mat.dispose();
yard.dispose();
for(const [id,p] of issues)console.log(id,p);
console.log({openings,lanes,tests,skipped});
assert.deepEqual(skipped,[]);
assert(openings>70&&lanes>1000);
assert.equal(issues.size,0,'static triangles crossing a clear doorway');
console.log('PASS rendered passages, both LODs');
