// Check placements in world coordinates against actual opaque geometry,
// including all furnished rooms, rather than reading intended pivot heights.
import * as T from '../../../sector-11/engine/three.js';
import {createSimulation} from '../../../sector-11/sim/index.js';
import {fitting} from '../../../sector-11/world/anchors.js';
import {makeScene} from './model.mjs';

const {geometry,map,yard,updateHunters,updateDoors,updateSites,updateMachines}=await makeScene();
const s=createSimulation(map,{geometry,seed:61}).state;
updateHunters(s);
updateDoors(s,{});
updateSites(s);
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

const down=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0);
const out=[],fixtures={};
const fit=(p,length)=>{fixtures[[p.x,p.y,p.z].map(x=>Math.round(x*1000)).join(',')]=length;};
function record(e,axis,gap){
  const {x,y,z,room,id}=e.p;
  out.push({kind:axis,id,room,x,y,z,gap:Number.isFinite(gap)?+gap.toFixed(4):null});
}
const mount=new Set(['plan','curtain','tapestry','habit','vine','wallShrine','bell','gear','well','jet','finale']);
const pset=new Set(map.props);
for(const e of entries){
  const {p,t}=e;
  if(!pset.has(p))continue;
  pset.delete(p);
  const {x,y,z,rot=0,scale:k=1,id}=p;
  const point=new T.Vector3(x,y,z);
  if(id==='dresser'||id==='ironrail'){
    const dir=new T.Vector3(-Math.sin(rot),0,-Math.cos(rot));
    const depth=cast(e,point.addScaledVector(dir,-.1),dir,1,o=>o.t.dynamic);
    record(e,'wall',depth-.1);
  }else if(id==='lantern'){
    const dir=new T.Vector3(-Math.sin(rot),0,-Math.cos(rot));
    point.y+=.334*k;
    const d=cast(e,point.addScaledVector(dir,-.081),dir,2.2,o=>o.t.dynamic||o.id.startsWith('corbel/'))-.081;
    const bracket=entries.find(a=>a.id.startsWith('corbel/')&&Math.hypot(a.p.x-x,a.p.z-z,a.p.y-y-.334*(k-1))<.001);
    fit(p,Math.ceil((d+.015)*40)*25);
    record(e,'wall',d-(bracket?parseInt(bracket.id.slice(7),10)*.001:0));
  }else if(id==='hanging'||id==='chandelier'){
    const chain=entries.find(a=>a.id.startsWith('chain/')&&Math.hypot(a.p.x-x,a.p.z-z,a.p.y-y)<.01);
    point.y+=.07;
    const d=cast(e,point,up,25,obj=>obj===chain||obj.t.dynamic);
    fit(p,Math.ceil((d+.118)*1000));
    record(e,'chain',y+.07+d-(chain?.t.box.max.y??NaN));
  }else if(id==='cloth'){
    // Test the horizontal portion of the sheet, not the hanging edge.
    const v=e.mesh.geometry.attributes.position;
    let gap=Infinity;
    for(let j=0;j<v.count;j+=9){
      point.fromBufferAttribute(v,j);
      if(point.y<-.037||point.z>.215)continue;
      point.applyMatrix4(t.matrix);
      const value=cast(e,point.addScaledVector(up,.085),down,.24)-.085;
      if(Math.abs(value)<Math.abs(gap))gap=value;
    }
    record(e,'sheet',gap);
  }else if(id!=='chainDoor'&&!mount.has(id)){
    const {min,max}=t.box;
    // A small set of extremal vertices on the underside, rounded out into
    // sectors. Avoid testing the centroid of an off-centre quill or ladder.
    const v=e.mesh.geometry.attributes.position;
    let h=Infinity;
    const rays=new Map();
    for(let j=0;j<v.count;j++){
      point.fromBufferAttribute(v,j).applyMatrix4(t.matrix);
      h=Math.min(h,point.y);
      if(point.y>min.y+.04)continue;
      const dx=point.x-(min.x+max.x)/2,dz=point.z-(min.z+max.z)/2;
      const key=Math.floor(Math.atan2(dx,dz)*4/Math.PI);
      if(point.y<(rays.get(key)?.y??Infinity))rays.set(key,point.clone());
    }
    const res=[...rays.values(),point.set((min.x+max.x)/2,h,(min.z+max.z)/2)];
    const gaps=res.map(q=>cast(e,q.addScaledVector(up,.085),down,1.2)-.085);
    const closest=gaps.sort((a,b)=>Math.abs(a)-Math.abs(b))[0];
    record(e,'floor',closest);
  }
}
for(const p of pset)record({p},'indirect',null);
const by={};
for(const o of out){
  const data=by[o.kind]??={count:0,gap:0};
  data.count++;
  if(o.gap===null||o.gap>.025)data.gap++;
  if(!process.env.SURVEY&&(process.env.ALL||o.gap===null||o.gap>.025))console.log(JSON.stringify(o));
}
console.error(JSON.stringify(by));
if(!process.env.SURVEY&&!process.env.ALL){
  const stale=map.props.filter(p=>p.id==='lantern'||p.id==='hanging'||p.id==='chandelier')
    .filter(p=>fitting(p)==null);
  if(stale.length||Object.values(by).some(q=>q.gap))throw Error('Floating fixture or missing anchor');
}
if(process.env.SURVEY){
  const lengths=Object.entries(fixtures);
  if(lengths.some(([k,length])=>!Number.isFinite(length)))throw Error('No anchor on '+lengths.filter(([k,l])=>!Number.isFinite(l)));
  console.log('// Attachment depths and chain lengths (mm), measured by qa/support.mjs.');
  console.log('const anchors={');
  for(const [key,length] of lengths)console.log("  '"+key+"':"+Math.max(0,length)+',');
  console.log('};');
  console.log(`export function fitting(p){
  return anchors[[p.x,p.y,p.z].map(x=>Math.round(x*1000)).join(',')];
}`);
}
yard.dispose();
material.dispose();
