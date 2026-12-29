// Sample the actual swinging fittings, including their far LOD. The
// fixture-to-vault attachment is tested independently by support.mjs.
import assert from 'node:assert/strict';
import {Vector3} from '../../../sector-11/engine/three.js';
import {createSimulation} from '../../../sector-11/sim/index.js';
import {heightAt,terrain} from '../../../sector-11/sim/terrain.js';
import {STATUE} from '../../../sector-11/sim/tuning.js';
import {makeScene} from './model.mjs';

const {yard,map,geometry,updateMachines}=await makeScene();
const s=createSimulation(map,{geometry,seed:61}).state;
const {surfaces}=terrain(map);
const batch=id=>yard.batches.find(b=>b.a.name===id);
const chains=yard.batches.filter(o=>o.a.name.startsWith('chain/'));
const cage=batch('bridle');
const fitted=[];
const same=(a,b)=>a.x===b.x&&a.y===b.y&&a.z===b.z;
const pos=new Vector3();

function attachment(geo,point){
  let nearest=Infinity;
  const v=geo.attributes.position;
  for(let i=0;i<v.count;i++){
    pos.fromBufferAttribute(v,i);
    nearest=Math.min(nearest,pos.distanceTo(point));
  }
  return nearest;
}

for(const stem of ['hanging','chandelier']){
  const b=batch(stem);
  for(const h of b.items){
    const {p}=h;
    const chain=chains.find(t=>t.items.some(u=>same(u.p,p)));
    const neck=cage.items.find(t=>same(t.p,p));
    assert(chain);
    const drop=neck?cage.geo.boundingBox.max.y:0;
    // Treat overlap of metal stock at the joint as contact. The two
    // rings need not have coincident vertices to be interlocked.
    const hook=new Vector3(0,drop,0);
    for(const g of [(neck?cage:b).a.geometry,(neck?cage:b).b.geometry]){
      assert(attachment(g,hook)<.041,stem+' hook');
    }
    const anchor=hook.clone().multiplyScalar(p.scale);
    for(const g of [chain.a.geometry,chain.b.geometry]){
      assert(attachment(g,anchor)<.055,stem+' link');
    }
    const fixed=anchor.add(new Vector3(p.x,p.y,p.z));
    const floors=surfaces.filter(a=>p.x>=a.x0-1.5&&p.x<=a.x1+1.5&&p.z>=a.z0-1.5&&p.z<=a.z1+1.5);
    fitted.push({h,b,neck,hook,fixed,floors,seen:0});
  }
}
assert.equal(cage.items.length,8);
assert.equal(fitted.length,49);
let clearance=Infinity,deflection=0,checks=0,rest=0;
const initial=[];
for(let frame=0;frame<=60;frame++){
  const time=frame/8;
  updateMachines(s,time,{swing:1});
  for(const [i,f] of fitted.entries()){
    const {h,b,neck,hook,fixed,floors}=f;
    if(neck)assert.deepEqual(neck.matrix.elements,h.matrix.elements);
    pos.copy(hook).applyMatrix4(h.matrix);
    assert(pos.distanceTo(fixed)<1e-6,'drifting pivot');
    pos.set(0,0,0).applyMatrix4(h.matrix);
    deflection=Math.max(deflection,Math.hypot(pos.x-h.p.x,pos.z-h.p.z));
    if(frame===0)initial.push(h.matrix.clone());
    for(const g of [b.a.geometry,b.b.geometry]){
      // The fixture can be over a flight. Measure only the surfaces
      // immediately below its swept footprint, at both LODs.
      const bounds=g.boundingBox.clone().applyMatrix4(h.matrix);
      for(const a of floors){
        for(const x of [bounds.min.x,pos.x,bounds.max.x])for(const z of [bounds.min.z,pos.z,bounds.max.z]){
          const y=heightAt(a,x,z);
          if(!Number.isFinite(y)||y>h.p.y+.02)continue;
          const gap=bounds.min.y-y;
          assert(gap>=STATUE.height+.035,[h.p.room,x,y,z,gap]);
          clearance=Math.min(clearance,gap);
          f.seen++;checks++;
        }
      }
    }
  }
}
assert(deflection>.052&&deflection<.11);
assert(fitted.every(f=>f.seen>0));
updateMachines(s,0,{swing:1});
for(const [i,f] of fitted.entries()){
  assert(f.h.matrix.equals(initial[i]));
  rest++;
}
console.log('PASS',{fittings:rest,bridles:cage.items.length,checks,clearance,deflection});
yard.dispose();
