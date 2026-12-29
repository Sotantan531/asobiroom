import * as T from './three.js';
import {makeGeometry} from './mason.js';

// A long floor or a bookcase may be admitted through a tiny corner. A
// group can only be omitted if every triangle in this exact index range
// fits behind the same solid or sits outside the projection. No sorting of
// coincident faces. Never split fabric, spray, actors or moving parts.
function sections(ix,vertices,finish,group){
  if(ix.length<group*6)return null;
  const parts=[],point=new T.Vector3();
  for(let i=0;i<ix.length;i+=group*3){
    const indices=ix.subarray(i,i+group*3),box=new T.Box3();
    for(let j=0;j<indices.length;j++){
      const k=indices[j],id=finish[k*4+3];
      if(id===29||id===31)return null;
      box.expandByPoint(point.fromArray(vertices,k*3));
    }
    box.expandByScalar(.003);
    parts.push({box,indices,obstruction:null,last:false});
  }
  return parts;
}

// Merge stationary placements into 16-bit pages. Unlike a mesh per room,
// a page still lets a door, window, stair or pillar hide individual pieces.
// Only the local index list changes when an object crosses a portal.
function page(scene,material,items,n,f){
  const p=new Float32Array(n*3),normals=new Int8Array(n*3);
  const uv=new Float32Array(n*2),paint=new Uint8Array(n*4);
  const source=new Uint16Array(f),used=new Uint16Array(f);
  const v=new T.Vector3();
  let lo=0,start=0;
  for(const {t,geo} of items){
    const a=geo.attributes;
    for(let i=0;i<a.position.count;i++){
      const k=3*(i+lo);
      v.fromBufferAttribute(a.position,i).applyMatrix4(t.matrix).toArray(p,k);
      v.fromBufferAttribute(a.normal,i).transformDirection(t.matrix);
      normals[k]=Math.round(v.x*127);normals[k+1]=Math.round(v.y*127);normals[k+2]=Math.round(v.z*127);
    }
    uv.set(a.uv.array,2*lo);paint.set(a.finish.array,4*lo);
    const ix=geo.index.array;
    for(let i=0;i<ix.length;i++)source[start+i]=lo+ix[i];
    const indices=source.subarray(start,start+ix.length);
    // A fine split helps only on long, dense pieces. A row of tiny
    // candelabra is usually admitted or hidden as a unit.
    const sectioned=/^(floor|case|#|rose|helical|gable|pentice|trestle|pillar)/.test(geo.name);
    const parts=sectioned?sections(indices,p,paint,geo.name.startsWith('pillar')?181:95):null;
    t.slice={indices,parts,last:false,show:false,submitted:0};
    lo+=a.position.count;
    start+=ix.length;
  }
  const g=makeGeometry(p,normals,uv,paint,used);
  g.index.setUsage(T.DynamicDrawUsage);
  g.setDrawRange(0,0);
  const mesh=new T.Mesh(g,material);
  mesh.name='Stonework';
  mesh.visible=mesh.frustumCulled=mesh.matrixAutoUpdate=false;
  scene.add(mesh);
  const list=items.map(o=>o.t.slice);
  function submit(frustum,rooms){
    let update=false;
    for(let i=0;i<list.length;i++){
      const s=list[i];
      if(s.last!==s.show){s.last=s.show;update=true;}
      if(s.show&&s.parts){
        let n=0;
        for(const part of s.parts){
          const keep=!rooms||frustum.intersectsBox(part.box)&&!rooms.occluded?.(part);
          if(part.last!==keep){part.last=keep;update=true;}
          if(keep)n+=part.indices.length;
        }
        s.submitted=n;
      }else s.submitted=s.show?s.indices.length:0;
      s.show=false;
    }
    if(!update)return;
    let count=0;
    for(let i=0;i<list.length;i++){
      const s=list[i];
      if(!s.submitted)continue;
      if(s.submitted===s.indices.length){
        used.set(s.indices,count);
        count+=s.indices.length;
      }else for(const part of s.parts)if(part.last){
        used.set(part.indices,count);
        count+=part.indices.length;
      }
    }
    mesh.visible=count>0;
    if(count){
      g.setDrawRange(0,count);
      g.index.clearUpdateRanges();
      g.index.addUpdateRange(0,count);
      g.index.needsUpdate=true;
    }
  }
  return {submit,mesh,dispose(){scene.remove(mesh);g.dispose();}};
}

export function* stonework(yard){
  // Moving objects and glass still use instancing, as do the chain links
  // whose transforms can change even though their bounds are cached.
  const available=[];
  for(const {a,b,items,geo} of yard.batches){
    if(b||a.name==='link'||items.some(t=>t.dynamic||t.transparent||t.always))continue;
    if(items.length>12&&geo.index.count>580)continue;
    for(const t of items)available.push({t,geo});
  }
  available.sort((a,b)=>a.t.room<b.t.room?-1:a.t.room>b.t.room?1:0);
  let vertex=0,index=0,items=[];
  const flush=()=>{
    if(!items.length)return;
    yard.pages.push(page(yard.scene,yard.material,items,vertex,index));
    items=[];vertex=index=0;
  };
  for(let i=0;i<available.length;i++){
    const entry=available[i],count=entry.geo.attributes.position.count;
    if(vertex+count>=65535){
      flush();
      yield .98+.02*i/available.length;
    }
    items.push(entry);
    vertex+=count;
    index+=entry.geo.index.count;
  }
  flush();
}
