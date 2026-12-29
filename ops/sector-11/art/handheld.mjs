// Offline kit for phone GPUs. The draw stream is a subset of the actual
// workshop and vaulted masonry vertices. No play, culling or hit-test data
// is baked into it. The 01 heads and robes never go through simplification.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {MeshoptEncoder as encoder} from './vendor/meshopt_encoder.js';
import {MeshoptSimplifier as opt} from './vendor/meshopt_simplifier.js';
import {enclosures} from './enclosures.mjs';
import {makeScene} from '../qa/model.mjs';

const folder=new URL('../../../sector-11/art/handheld/',import.meta.url);
const codec='KHR_meshopt_compression';
const aligned=x=>(x+3)&~3;
const chunks=[],views=[],accessors=[],meshes=[],nodes=[];
let input=0,dest=0;
function stream(view,type,componentType,count,extra={}){
  const bytes=new Uint8Array(view.buffer,view.byteOffset,view.byteLength);
  const index=type==='SCALAR',stride=bytes.byteLength/count;
  const raw=index?encoder.encodeIndexSequence(bytes,count,stride):
    encoder.encodeVertexBufferLevel(bytes,count,stride,3,1);
  const v={buffer:1,byteOffset:dest,byteLength:bytes.length,target:index?34963:34962,
    extensions:{[codec]:{buffer:0,byteOffset:input,byteLength:raw.length,byteStride:stride,count,
      mode:index?'INDICES':'ATTRIBUTES'}}};
  if(componentType===5120)v.byteStride=4;
  const bufferView=views.push(v)-1;
  chunks.push(raw,Buffer.alloc(aligned(raw.length)-raw.length));
  input+=aligned(raw.length);dest+=aligned(bytes.length);
  return accessors.push({bufferView,type,componentType,count,...extra})-1;
}
function glb(){
  const extensionsUsed=[codec,'KHR_mesh_quantization'];
  const json={asset:{version:'2.0',generator:'Asobiroom / handheld'},scene:0,
    scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,meshes,extensionsUsed,extensionsRequired:extensionsUsed,
    buffers:[{byteLength:input},{byteLength:dest,extensions:{[codec]:{fallback:true}}}],
    bufferViews:views,accessors};
  const text=Buffer.from(JSON.stringify(json)),n=aligned(text.length);
  const head=Buffer.alloc(28+n,32);
  head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(head.length+input,8);
  head.writeUInt32LE(n,12);head.write('JSON',16);text.copy(head,20);
  head.writeUInt32LE(input,20+n);head.write('BIN\0',24+n);
  return Buffer.concat([head,...chunks]);
}

// A doorway must remain a doorway. Keep solid masonry blocks, the floors,
// doors, gate bars, glass, writing and the small interactive items exact.
// Remove bevels and fine moulding before coarsening the larger profiles.
function budget(id,layer){
  if([7,8,10,20,21,22,28,29,30,32].includes(layer))return null;
  if(/^floor|^door|^gate:|^great doors|^ironrail|^grille|^fragment|^old key/.test(id))return null;
  if(id.startsWith('#')&&layer===1)return null;
  if(/^case|^concealed/.test(id))return layer===27?null:[.034,.15];
  if(/^saint|^tomb|^altar|^shrine|^organ|^bell/.test(id))return [.024,.29];
  if(/^pew/.test(id))return [.024,.18];
  // Even a one-facet collapse in one of the attached shafts can uncover
  // a few pixels of a face behind the pilaster. Their profiles also drive
  // world/occlusion.js and must be kept at the original far tessellation.
  if(/^pillar/.test(id))return null;
  if(/^rail/.test(id))return [.048,.15];
  if(/^bay/.test(id))return layer===1?null:[.119,.175];
  if(/^rib|^jamb|^west |^rose|^gable|^window/.test(id))return [.085,.105];
  if(/^lantern|^candles|^candlestand|^hanging|^chandelier/.test(id))return [.038,.11];
  if(/^link|^book$|^chain|^fold/.test(id))return null;
  return [.05,.122];
}
function reduced(g,id){
  const {position:p,finish:t}=g.attributes;
  const groups=new Map(),ix=g.index.array;
  for(let i=0;i<ix.length;i+=3){
    const mat=t.array[ix[i]*4+3];
    if(!groups.has(mat))groups.set(mat,[]);
    groups.get(mat).push(ix[i],ix[i+1],ix[i+2]);
  }
  const indices=new Uint32Array(ix.length);
  let count=0;
  for(const [mat,tri] of groups){
    const rule=budget(id,mat);
    let selected=tri;
    if(rule&&tri.length>96){
      const [error,ratio]=rule;
      const target=3*Math.max(12,Math.round(tri.length*ratio/3));
      const [out]=opt.simplify(new Uint32Array(tri),p.array,3,target,error,
        ['Sparse','Permissive','Prune','ErrorAbsolute']);
      if(out.length>=18)selected=out;
    }
    indices.set(selected,count);count+=selected.length;
  }
  assert(count>0&&count%3===0,id);
  return indices.subarray(0,count);
}
function pack(id,g,wicks,carved){
  const list=reduced(g,id);
  const [remap,n]=opt.compactMesh(list);
  const pos=new Float32Array(n*3),uv=new Float32Array(n*2);
  const nor=new Int8Array(n*4),tint=new Uint8Array(n*4);
  const a=g.attributes,min=[Infinity,Infinity,Infinity],max=min.map(v=>-v);
  assert(n<65535,id);
  for(let src=0;src<remap.length;src++){
    const j=remap[src];
    if(j>=n)continue;
    for(let i=0;i<3;i++){
      const x=pos[j*3+i]=a.position.array[src*3+i];
      min[i]=Math.min(x,min[i]);max[i]=Math.max(x,max[i]);
      nor[4*j+i]=a.normal.array[3*src+i];
    }
    for(let i=0;i<2;i++)uv[2*j+i]=a.uv.array[2*src+i];
    for(let i=0;i<4;i++)tint[4*j+i]=a.finish.array[4*src+i];
  }
  const attributes={
    POSITION:stream(pos,'VEC3',5126,n,{min,max}),
    NORMAL:stream(nor,'VEC3',5120,n,{normalized:true}),
    TEXCOORD_0:stream(uv,'VEC2',5126,n),
    _FINISH:stream(tint,'VEC4',5121,n,{normalized:true}),
  };
  const indices=stream(new Uint16Array(list),'SCALAR',5123,list.length);
  const mesh=meshes.push({name:id,primitives:[{attributes,indices}]})-1;
  const node={name:id,mesh};
  if(carved)node.extras={carved:true};
  else if(wicks?.length)node.extras={wicks};
  // Keep slivers of brass, railings, leaves, pottery and book fittings double-sided.
  // Their silhouettes can occupy less than one raster subpixel.
  if(carved&&/^(#|pillar\/(nave|respond)\/|floor\/|helical stair|jamb\/)/.test(id)){
    const closed=enclosures(pos,list);
    if(closed.length)node.extras.closed=closed;
  }
  nodes.push(node);
  return list.length/3;
}
// Keep the garden's exact vertex order, winding, portrait geometry, finish
// bytes and normal bytes. The unused UVs are a deterministic projection
// of POSITION and are recreated by the mobile reader (mourners.py).
function sculpture(id,g){
  const {position,normal,finish}=g.attributes;
  const n=position.count,ix=g.index.array;
  assert(n<65535&&ix instanceof Uint16Array,id);
  const nor=new Int8Array(n*4);
  for(let j=0;j<n;j++){
    for(let i=0;i<3;i++)nor[j*4+i]=normal.array[j*3+i];
    assert.equal(finish.array[4*j+3],23,id);
  }
  // Preserve accessor bounds even for the original high-detail version.
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let j=0;j<n*3;j++){
    min[j%3]=Math.min(min[j%3],position.array[j]);
    max[j%3]=Math.max(max[j%3],position.array[j]);
  }
  const attributes={
    POSITION:stream(position.array,'VEC3',5126,n,{min,max}),
    NORMAL:stream(nor,'VEC3',5120,n,{normalized:true}),
    _FINISH:stream(finish.array,'VEC4',5121,n,{normalized:true}),
  };
  const indices=stream(ix,'SCALAR',5123,ix.length);
  const mesh=meshes.push({name:id,primitives:[{attributes,indices}]})-1;
  nodes.push({name:id,mesh,extras:{garden:true}});
}
function reset(){
  chunks.length=views.length=accessors.length=meshes.length=nodes.length=0;
  input=dest=0;
}
function publish(name){
  const bytes=glb(),file=new URL(name+'.glb',folder);
  const gzip=gzipSync(bytes,{level:9}).length;
  console.log({name,templates:nodes.length,dest,bytes:bytes.length,gzip});
  assert(gzip<2300000);
  if(process.argv.includes('--check'))assert(bytes.equals(readFileSync(file)),'Rebuild mobile kit '+name);
  else {mkdirSync(folder,{recursive:true});writeFileSync(file,bytes);}
}
await Promise.all([encoder.ready,opt.ready]);
const {yard,imported}=await makeScene();
// Keep each transfer and decode small. No mesh is split at this boundary.
const masonry=/^(#|floor|jamb|rail|pillar|bay|garden|gate|window|rose|door|helical|rib|collapse|ironrail|climbing)/;
let source=0,output=0,total=0;
for(const name of ['cloister','furnishings']){
  reset();
  for(const {a,b} of yard.batches){
    if(/^(pose|head)[0-3]$/.test(a.name)||masonry.test(a.name)!==(name==='cloister'))continue;
    const g=(b||a).geometry;
    source+=g.index.count/3;
    output+=pack(a.name,g,yard.templates.get(a.name).wicks,!imported.has(a.name));
  }
  total+=dest;
  publish(name);
}
for(let pair=0;pair<2;pair++){
  reset();
  for(let i=pair*2;i<pair*2+2;i++)for(const key of ['head','pose','smallhead','smallpose']){
    const id=key+i;
    sculpture(id,yard.templates.get(id).g);
  }
  publish('carvings'+pair);
}
yard.dispose();
console.log({source,output,total});
assert(total<=25*1024*1024);
