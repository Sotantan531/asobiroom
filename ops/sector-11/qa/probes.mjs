// World-space ray probes against the rendered LOD0 triangles.
import * as T from '../../../sector-11/engine/three.js';
import {createSimulation} from '../../../sector-11/sim/index.js';
import {makeScene} from './model.mjs';

export async function probes({allSites=false}={}){
  const {geometry,map,yard,updateHunters,updateDoors,updateSites,updateMachines}=await makeScene();
  const s=createSimulation(map,{geometry,seed:61}).state;
  updateHunters(s);
  updateDoors(s,{});
  updateSites(allSites?{...s,sites:map.sites}:s);
  updateMachines(s,0,{});
  const entries=[], material=new T.MeshBasicMaterial({side:T.DoubleSide});
  for(const batch of yard.batches){
    for(const t of batch.items){
      if(!t.active||t.transparent)continue;
      if(t.dynamic)yard.updateBounds(t,batch.geo);
      const mesh=new T.Mesh(batch.geo,material);
      mesh.matrixWorld.copy(t.matrix);
      entries.push({t,p:t.p,id:batch.a.name,mesh});
    }
  }

  const caster=new T.Raycaster(),hits=[];
  const vec=new T.Vector3();
  function cast(src,start,dir,limit,omit){
    caster.set(start,dir);
    caster.far=limit;
    const end=vec.copy(start).addScaledVector(dir,limit);
    const range=new T.Box3().setFromPoints([start,end]).expandByScalar(.000001);
    hits.length=0;
    for(const e of entries){
      if(e===src||!range.intersectsBox(e.t.box)||omit?.(e))continue;
      caster.intersectObject(e.mesh,false,hits);
    }
    return hits[0]?.distance??Infinity;
  }
  return {entries,map,cast,dispose(){yard.dispose();material.dispose();}};
}
