import {openSync,writeSync,writeFileSync,closeSync} from 'node:fs';
import {join} from 'node:path';
import {makeScene} from './model.mjs';
import {createNavigation} from '../../../sector-11/sim/navigation.js';
import {createSpace} from '../../../sector-11/sim/space.js';
import {PLAYER} from '../../../sector-11/sim/tuning.js';
import * as T from '../../../sector-11/engine/three.js';
const dir=process.argv[2],lod=Number(process.argv[3])||0,skip=Number(process.argv[4])||11;
const {map,yard,updateDoors}=await makeScene();
updateDoors({doors:map.doors.map(q=>({...q,angle:0})),gates:map.gates.map(q=>({...q,progress:0}))},{});
// Closed main entrance and stationary structure alone must enclose
// the building. Interior leaves and moving furniture should not hide a
// gap. Sample the shared navigation lattice and all nodes on stairs.
const space=createSpace(map),graph=createNavigation(map,space);
const selected=[];
for(const q of graph.points){
  const f=space.surfaces[q.floor];
  if(graph.home[q.id]<0||space.collision(q.x,q.y,q.z,PLAYER))continue;
  if(f.kind==='floor' && q.id%skip!==0)continue;
  selected.push([q.x,q.y+PLAYER.eye,q.z,f.room,f.kind,q.floor,q.id]);
}
console.log('origins',selected.length);
const pos=openSync(join(dir,'v.bin'),'wx'),faces=openSync(join(dir,'i.bin'),'wx');
let base=0,offset=0;
const v=new T.Vector3();
for(const {items,a,b} of yard.batches){
  const model=lod&&b?b:a;
  const g=model.geometry,attr=g.attributes.position;
  const pts=new Float32Array(attr.count*3),ids=new Uint32Array(g.index.count);
  for(const t of items){
    if((t.dynamic&&a.name!=='great doors')||!t.active)continue;
    for(let i=0;i<attr.count;i++){
      v.fromBufferAttribute(attr,i).applyMatrix4(t.matrix);
      pts[3*i]=v.x;pts[3*i+1]=v.y;pts[3*i+2]=v.z;
    }
    for(let i=0;i<ids.length;i++)ids[i]=g.index.array[i]+base;
    writeSync(pos,pts);
    writeSync(faces,ids);
    base+=attr.count;
    offset+=ids.length/3;
  }
}
closeSync(pos);closeSync(faces);yard.dispose();
writeFileSync(join(dir,'sites.json'),JSON.stringify(selected));
console.log('mesh',lod,base,offset);
