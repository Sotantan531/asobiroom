// Geometry budget and identity checks for the auto renderer on touch.
// No WebGL or live service connection. GPU pixel checks use sight.py.
import assert from 'node:assert/strict';
import * as T from '../../../sector-11/engine/three.js';
import {makeScene} from './model.mjs';
import {roomSelection} from '../../../sector-11/scene/rooms.js';
import {createSimulation} from '../../../sector-11/sim/index.js';

const lite=await makeScene(true);
const {yard,geometry,map,updateHunters,updateDoors,updateSites,updateMachines}=lite;
// Only live meshes and their restoration data belong in the scene. CPU
// templates for the merged parts used to stay alive alongside the pages.
let released=0,placements=0;
const live=new Set();
for(const {name,a,b,items,geo,merged} of yard.batches){
  if(merged){
    assert.ok(!a&&!b&&!geo&&!yard.templates.has(name),name);
    for(const t of items){
      assert.ok(t.slice?.indices?.length&&t.box&&t.sphere,name);
      assert.ok(!t.dynamic&&!t.transparent&&!t.always&&name!=='link',name);
    }
    released++;placements+=items.length;
  }else{
    assert.ok(a&&a.geometry===geo&&yard.templates.has(name),name);
    live.add(a);
    if(b)live.add(b);
  }
}
assert.ok(released>0&&placements>released);
assert.deepEqual(new Set(yard.scene.children),new Set([...live,...yard.pages.map(p=>p.mesh)]));
console.log({released,placements,live:live.size,pages:yard.pages.length});
const state=createSimulation(map,{seed:1,geometry}).state;
const scene=new T.PerspectiveCamera(68,844/390,.035,120);
const visible=roomSelection(map);
const views=[
  ['entry',0,1.62,21.7,0,.092],['nave',0,1.62,12.1,0,.092],
  ['altar',1.35,1.62,-6.67,0,.014],['westLoft',-7.31,7.62,10.6,.493,-.329],
  ['library',24.07,1.62,3.18,.019,.072],['procession',-14.02,1.62,12.6,0,.051],
  ['ossuary',3.2,-2.38,15.75,.124,-.124],['works',16.63,-2.38,18.64,3.11,.027],
];
updateHunters(state);updateDoors(state,{});updateSites(state);updateMachines(state,2,{});
function view([room,x,y,z,yaw,pitch]){
  scene.position.set(x,y,z);scene.rotation.set(pitch,-yaw,0,'YXZ');scene.updateMatrixWorld();
  yard.select(scene,0,false,visible(room,scene,state));
  const stats={calls:0,tri:0};
  const buckets=new Map();
  function add(id,tri){
    const key=id.startsWith('#')?'static':id.split(/[ /0-9:-]/)[0];
    buckets.set(key,(buckets.get(key)||0)+tri);
  }
  for(const {name,a,b,items} of yard.batches){
    for(const t of items)if(t.slice?.last)add(name,t.slice.submitted/3);
    for(const mesh of [a,b])if(mesh?.visible){
      stats.calls++;const n=mesh.count||1;
      stats.tri+=mesh.geometry.index.count/3*n;
      add(mesh.name,mesh.geometry.index.count/3*n);
    }
  }
  for(const {mesh} of yard.pages)if(mesh.visible){
    stats.calls++;stats.tri+=mesh.geometry.drawRange.count/3;
  }
  if(process.env.TRACE){
    console.log([...buckets].sort((a,b)=>b[1]-a[1]).slice(0,21).map(a=>a.join(':')).join(' '));
  }
  return stats;
}
for(const p of views){
  const stats=view(p);
  const version=yard.pages.map(a=>a.mesh.geometry.index.version);
  assert.deepEqual(view(p),stats);
  assert.deepEqual(yard.pages.map(a=>a.mesh.geometry.index.version),version,'stationary uploads');
  console.log(p[0],stats);
  assert.ok(stats.calls<80&&stats.tri<285000);
}
if(process.argv.includes('--verify')){
  const full=await makeScene();
  const describe=y=>y.batches.map(({name,items})=>[name,items.map(t=>[
    t.room,t.dynamic,t.always,t.transparent,t.lamps.length,t.matrix.toArray()])]);
  full.updateHunters(state);full.updateDoors(state,{});full.updateSites(state);full.updateMachines(state,2,{});
  const desktop=describe(full.yard),mobile=describe(yard);
  assert.equal(desktop.length,mobile.length);
  for(let i=0;i<desktop.length;i++)assert.deepEqual(mobile[i],desktop[i],desktop[i][0]);
  for(const key of ['head','pose','smallhead','smallpose'])for(let i=0;i<4;i++){
    const id=key+i;
    assert.deepEqual(geometry(id),full.geometry(id),id);
    const a=yard.templates.get(id).g,b=full.yard.templates.get(id).g;
    assert.equal(a.attributes.position.array,geometry(id).vertices);
    assert.equal(a.index.array,geometry(id).index);
    for(const k of ['normal','position','uv','finish']){
      const src=b.attributes[k].array,dst=a.attributes[k].array;
      const mismatch=dst.findIndex((v,j)=>!Object.is(v,src[j]));
      assert.equal(mismatch,-1,id+' '+k+' '+mismatch+' '+dst[mismatch]+' or '+src[mismatch]);
      assert.equal(dst.length,src.length);
    }
    assert.deepEqual(a.index.array,b.index.array,id);
  }
  console.log('Identical transforms, controls, wicks and 16 statue streams');
  full.yard.dispose();
}
yard.dispose();
