// No camera pose may discard an exterior face of a box. Test both
// independent UV seams and stale cuts after a step through a boundary.
import assert from 'node:assert/strict';
import {Mason} from '../../../sector-11/engine/mason.js';
import {orient,Yard} from '../../../sector-11/engine/yard.js';
import * as T from '../../../sector-11/engine/three.js';
import {stonework} from '../../../sector-11/engine/stonework.js';
import {enclosures} from '../art/enclosures.mjs';

const m=new Mason(true);
m.box(0,-1,0,2,2,2);
m.paint('velvet').face([2.,0.,-.7],[2.,1.,-.7],[2.,0.,.7]);
const g=m.bake(),ix=g.index.array,p=g.attributes.position.array;
const box=ix.slice(0,36),n=box.length;
assert.deepEqual(enclosures(p,box),[0,12]);
assert.deepEqual(enclosures(p,ix),[0,12]);
for(const damaged of [box.slice(3),box.slice().reverse(),[...box,...box]])assert.deepEqual(enclosures(p,damaged),[]);
const reversed=ix.slice();[reversed[0],reversed[1]]=[reversed[1],reversed[0]];
assert.deepEqual(enclosures(p,reversed),[]);
const cracked=p.slice();
cracked[0]+=1e-7;
assert.deepEqual(enclosures(cracked,ix),[]);
g.userData.closed=enclosures(p,ix);

const scene=new T.Scene(),material=new T.MeshBasicMaterial({side:T.DoubleSide});
const yard={batches:[],pages:[],scene,material};
let tests=0,removed=0;
for(const yaw of [0,.276,-.62]){
  const matrix=orient(new T.Matrix4(),1,.4,-2,yaw,1,.111,.04);
  const t={room:'bay',matrix,box:g.boundingBox.clone().applyMatrix4(matrix)};
  yard.batches=[{merged:true,items:[t],geo:g}];
  for(const stage of stonework(yard))void stage;
  const page=yard.pages.pop(),geo=page.mesh.geometry,v=geo.attributes.position;
  const eye=new T.Vector3(),P=new T.Vector3(),Q=P.clone(),R=P.clone(),V=P.clone();
  const active={};
  function select(rooms){
    t.slice.show=true;
    page.submit(null,rooms,eye);
    return geo.index.array.subarray(0,geo.drawRange.count);
  }
  function check(){
    const out=select(active);
    let j=0;
    for(let i=0;i<ix.length;i+=3){
      if(ix[i]===out[j]&&ix[i+1]===out[j+1]&&ix[i+2]===out[j+2]){
        j+=3;continue;
      }
      assert.ok(i<n,'open triangle');
      P.fromBufferAttribute(v,ix[i]);
      Q.fromBufferAttribute(v,ix[i+1]).sub(P);
      R.fromBufferAttribute(v,ix[i+2]).sub(P);
      assert.ok(Q.cross(R).dot(V.copy(eye).sub(P))<0,'front face');
      removed++;
    }
    assert.equal(j,out.length,'preserve triangle order');
    const version=geo.index.version;
    select(active);
    assert.equal(geo.index.version,version,'stationary uploads');
    tests++;
  }
  for(let i=0;i<=720;i++){
    const r=2.7+2.69*Math.sin(i*.031);
    eye.set(1+Math.sin(i*.057)*r,.4+Math.sin(i*.063)*r,-2+Math.cos(i*.057)*r);
    check();
    if(i%11===0){
      assert.deepEqual(select(null),ix);
      check();
    }
  }
  page.dispose();
}
assert.ok(tests>2300&&removed>4000,JSON.stringify({tests,removed}));
assert.equal(scene.children.length,0);
// Emulate a driver retaining the previous index buffer. Interleave
// occlusion changes, steps and multiple selections before one upload.
const build=new Mason(true);
for(let i=0;i<22;i++)build.box(i*.5,0,0,.3,1,.3);
const wall=build.bake();
wall.name='#wall';
const {position}=wall.attributes;
wall.userData.closed=enclosures(position.array,wall.index.array);
assert.deepEqual(wall.userData.closed,[0,22*12]);
const items=Array.from({length:7},(_,i)=>{
  const matrix=orient(new T.Matrix4(),0,0,i*2);
  return {room:'bay',matrix,box:wall.boundingBox.clone().applyMatrix4(matrix)};
});
yard.batches=[{merged:true,items,geo:wall}];
for(const stage of stonework(yard))void stage;
const page=yard.pages.pop(),geo=page.mesh.geometry;
const stored=new Uint16Array(geo.index.count);
const eye=new T.Vector3(),f={intersectsBox:()=>true};
let cycle=0,committed=0,partial=0,omitted=0;
const rooms={occluded(part){
  const {min}=part.box;
  return (Math.round(min.x*5)+Math.round(min.z*4)+cycle)%7===0;
}};
for(cycle=0;cycle<361;cycle++){
  eye.set(4*Math.sin(cycle*.181),cycle%19?.63:1.4,6+7*Math.cos(cycle*.06));
  const filter=cycle%41?rooms:null;
  const expected=[];
  for(const [i,t] of items.entries()){
    t.slice.show=i<3||(i+cycle)%5!==0;
  }
  page.submit(f,filter,eye);
  for(const {slice:s} of items){
    if(!s.last)continue;
    for(const part of s.parts){
      if(filter&&rooms.occluded(part))continue;
      const first=(part.indices.byteOffset-s.indices.byteOffset)/6;
      for(let i=0;i<part.indices.length;i+=3){
        if(filter&&s.filter&&s.back[first+i/3]){omitted++;continue;}
        expected.push(part.indices[i],part.indices[i+1],part.indices[i+2]);
      }
    }
  }
  assert.equal(geo.drawRange.count,expected.length);
  assert.deepEqual(geo.index.array.subarray(0,expected.length),new Uint16Array(expected));
  if(cycle%4===2)continue;
  const writes=geo.index.updateRanges;
  assert.ok(writes.length<=1);
  for(const {start,count} of writes){
    assert.equal(start%3+count%3,0);
    if(start>0||count<expected.length)partial++;
    stored.set(geo.index.array.subarray(start,start+count),start);
  }
  geo.index.clearUpdateRanges();
  assert.deepEqual(stored.subarray(0,expected.length),new Uint16Array(expected));
  committed++;
}
assert.ok(partial&&omitted,JSON.stringify({partial,omitted}));
page.dispose();wall.dispose();
console.log({cycle,committed,partial,omitted});
// An old slot can refer to a different chain link after culling, or to
// the same link after the windlass moves it. A repeated shadow selection
// before the simulated GPU upload must preserve both changed ranges.
const drive=new Yard(scene,material,true);
const model=new T.BoxGeometry(.1,.1,.1);
model.name='link';model.computeBoundingBox();model.computeBoundingSphere();
drive.templates.set('link',{g:model});
const links=Array.from({length:32},(_,i)=>drive.put('link',{room:'mill',x:.1*i-1.5,y:.6,z:-6}));
for(const _ of drive.commit())void _;
const cam=new T.PerspectiveCamera(70,1.8,.035,120);
cam.updateMatrixWorld();
const mesh=drive.batches[0].a;
const buf=mesh.instanceMatrix,device=buf.array.slice();
let stable=0,partialWrites=0;
for(let i=0;i<500;i++){
  const link=links[(i*7)%links.length];
  if(i%4===1)link.active=!link.active;
  if(i%3!==0){
    const pos=link.p;
    orient(link.matrix,pos.x,.18+.6*Math.sin(i*.317),pos.z,i*.135);
    drive.updateBounds(link,model);
  }
  drive.select(cam);
  const old=buf.version;
  drive.select(cam);
  assert.equal(buf.version,old);
  stable++;
  if(i%5===1)continue;
  assert.ok(buf.updateRanges.length<=1);
  for(const {start,count} of buf.updateRanges){
    assert.equal(start%16,0);assert.equal(count%16,0);
    device.set(buf.array.subarray(start,start+count),start);
    if(count<buf.array.length)partialWrites++;
  }
  buf.clearUpdateRanges();
  const expected=new Float32Array(links.filter(t=>t.active).flatMap(t=>t.matrix.toArray()));
  assert.equal(expected.length,mesh.count*16);
  assert.deepEqual(device.subarray(0,expected.length),expected);
}
assert.ok(partialWrites>100);
console.log({stable,partialWrites});
drive.dispose();
g.dispose();material.dispose();Mason.clear();
console.log({tests,removed});
