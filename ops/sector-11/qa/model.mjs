/**
 * Build every procedural template and every packed source model through the
 * live renderer's path. Do not need WebGL or a screenshot to catch a broken
 * swept section, non-unit normals, invalid indices or a bad instance pivot.
 */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import * as T from '../../../sector-11/engine/three.js';
import {architecture,assemble} from '../../../sector-11/engine/assembly.js';
import {Yard} from '../../../sector-11/engine/yard.js';
import {palette} from '../../../sector-11/engine/surface.js';
import {materials} from '../../../sector-11/engine/shade.js';
import {emitters} from '../../../sector-11/scene/lamps.js';
import {workshop} from '../../../sector-11/scene/workshop.js';
import {buildMap} from '../../../sector-11/world/map.js';

export async function makeScene(handheld=false){
  const map=buildMap(),maps={lamps:emitters(map),setLevel(){}};
  const scene=new T.Scene(),{uniforms:u,solid,glazing}=materials(maps);
  const yard=new Yard(scene,solid,handheld);
  yard.translucent=glazing;
  const original=globalThis.fetch;
  let geometry;
  try{
    globalThis.fetch=async url=>{
      const path=new URL(url);
      assert.equal(path.protocol,'file:');
      return new Response(await readFile(path));
    };
    geometry=await workshop(yard);
  }finally{globalThis.fetch=original;}
  const imported=new Set(yard.templates.keys());
  const times=[];
  function* build(){
    const door=yield* architecture(yard,map);
    return yield* assemble(yard,map,maps,u,door);
  }
  const it=build();
  let item;
  do{
    const start=performance.now();
    item=it.next();
    times.push(Math.round(performance.now()-start));
  }while(!item.done);
  return {map,maps,u,scene,yard,geometry,imported,times,...item.value};
}

const validLayers = new Set(Object.values(palette).map(material=>material.id));
function inspect(id,g){
  const {position:p,normal:n,uv,finish}=g.attributes,index=g.index.array;
  assert.ok(p.count>0&&p.count===n.count&&p.count===uv.count&&p.count===finish.count,id);
  assert.equal(index.length%3,0,id);
  let bytes=index.byteLength;
  for(const a of [p,n,uv,finish])bytes+=a.array.byteLength;
  const rows={templates:1,vertices:p.count,triangles:index.length/3,bytes,
    invalid:0,degenerate:0,inverted:0,flatUV:0,zeroNormal:0,unscaled:0};
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),f=a.clone(),v=a.clone(),w=a.clone();
  for(let i=0;i<p.count;i++){
    const l=a.fromBufferAttribute(n,i).lengthSq();
    if(!Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)+uv.getX(i)+uv.getY(i)+l))rows.invalid++;
    if(l<.001)rows.zeroNormal++;
    else if(l<.955||l>1.045)rows.unscaled++;
    if(!validLayers.has(finish.array[4*i+3]))rows.invalid++;
  }
  const reasons={};
  let sample;
  for(let k=0;k<index.length;k+=3){
    const x=index[k],y=index[k+1],z=index[k+2];
    if(Math.max(x,y,z)>=p.count){rows.invalid++;continue;}
    a.fromBufferAttribute(p,x);
    b.fromBufferAttribute(p,y).sub(a);
    c.fromBufferAttribute(p,z).sub(a);
    f.crossVectors(b,c);
    const area=f.lengthSq();
    v.fromBufferAttribute(n,x);
    v.add(w.fromBufferAttribute(n,y));v.add(w.fromBufferAttribute(n,z));
    const dot=f.dot(v);
    const det=(uv.getX(y)-uv.getX(x))*(uv.getY(z)-uv.getY(x))-(uv.getX(z)-uv.getX(x))*(uv.getY(y)-uv.getY(x));
    if(Math.abs(det)<1.e-15)rows.flatUV++;
    const reason=area<1.e-20?'degenerate':dot<-.001*Math.sqrt(area)?'inverted':null;
    if(reason){
      rows[reason]++;
      const mat=finish.array[4*x+3];
      reasons[mat]=(reasons[mat]??0)+1;
      sample??={i:k/3,mat,a:a.toArray(),b:b.add(a).toArray(),c:c.add(a).toArray()};
    }
  }
  return {rows,reasons,sample};
}
const add=(stats,b)=>{for(const [key,count] of Object.entries(b))stats[key]=(stats[key]??0)+count;};
async function audit(){
  const {yard,times,imported}=await makeScene();
  const summary={workshop:{},procedural:{},aliases:0,placements:0,animated:0,templatesInUse:0,wicks:yard.wicks.length};
  const seen=new Set(),batches=new Map();
  for(const {items,a,b} of yard.batches){
    batches.set(a.geometry,items);if(b)batches.set(b.geometry,items);
    for(const t of items){
      summary.placements++;
      if(t.dynamic)summary.animated++;
      const radius=t.sphere.radius;
      assert.ok(Number.isFinite(radius)&&radius>0&&Number.isFinite(t.sphere.center.length()),a.name);
      assert.ok(t.matrix.determinant()>0,a.name);
      assert.equal(t.transparent,items[0].transparent,a.name);
    }
  }
  const flagged=[],originalCreases=[];
  for(const [id,{g}] of yard.templates){
    if(seen.has(g)){summary.aliases++;continue;}
    seen.add(g);
    const kind=imported.has(id)?'workshop':'procedural';
    const {rows,reasons,sample}=inspect(id,g);
    if(batches.has(g))summary.templatesInUse++;
    if(rows.invalid||rows.zeroNormal||rows.unscaled||rows.inverted||rows.degenerate||
      (process.env.TRACE_UV&&rows.flatUV)){
      flagged.push({kind,id,room:batches.get(g)?.[0].room,issues:rows,reasons,sample});
    }
    if(kind==='workshop'&&/^head[12]$/.test(id)&&rows.inverted){
      // Keep 01's index stream untouched. Two faces near the temples have
      // a crease in the source smoothing. shade.js handles these per pixel.
      originalCreases.push([id,rows.inverted,sample?.i]);
    }
    add(summary[kind],rows);
  }
  if(process.env.TRACE){
    for(const item of flagged)console.log(JSON.stringify(item));
  }
  console.log(JSON.stringify({phases:times.length,maxStepMs:Math.max(...times),summary,flagged:flagged.length}));
  assert.deepEqual(originalCreases.sort(),[['head1',1,43730],['head2',1,43782]]);
  for(const counts of [summary.workshop,summary.procedural]){
    assert.equal(counts.invalid,0,'indices/attributes');
    assert.equal(counts.zeroNormal,0,'zero normals');
    assert.equal(counts.unscaled,0,'non-unit normals');
    assert.equal(counts.degenerate,0,'degenerate triangles');
    assert.equal(counts.flatUV,0,'singular texture basis');
    assert.equal(counts.inverted,counts===summary.workshop?originalCreases.length:0,'new inconsistent normals');
  }
  yard.dispose();
}
if(process.argv[1]===fileURLToPath(import.meta.url))await audit();
