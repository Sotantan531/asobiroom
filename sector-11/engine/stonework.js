import * as T from './three.js';
import {makeGeometry} from './mason.js';

// The signed volume and connectivity are checked offline on each packed
// component. The camera must be outside the whole placement. Keep the cuts
// underneath a floor slab double sided: the two slabs can meet at a pixel.
function faces(s,p,eye){
  const {ranges,indices:ix,box}=s;
  const filter=!!(eye&&ranges&&(!s.wall||eye.y<=box.max.y)&&box.distanceToPoint(eye)>.31);
  if(!filter){
    if(!s.filter)return false;
    s.filter=false;
    return true;
  }
  // Reuse throughout a turn and a short step. A half-space can reject an
  // entire 90 cm cell only if its furthest corner is also facing away.
  const {x,y,z}=eye,slack=.45;
  if(s.filter&&Math.max(Math.abs(x-s.x),Math.abs(y-s.y),Math.abs(z-s.z))<=slack)return false;
  let changed=!s.filter;
  s.x=x;s.y=y;s.z=z;s.filter=true;
  const back=s.back;
  for(let k=0;k<ranges.length;k+=2){
    for(let i=ranges[k];i<ranges[k+1];i++){
      const a=ix[i*3]*3,b=ix[i*3+1]*3,c=ix[i*3+2]*3;
      const x1=p[b]-p[a],y1=p[b+1]-p[a+1],z1=p[b+2]-p[a+2];
      const x2=p[c]-p[a],y2=p[c+1]-p[a+1],z2=p[c+2]-p[a+2];
      const A=y1*z2-z1*y2,B=z1*x2-x1*z2,C=x1*y2-y1*x2;
      const d=A*(p[a]-x)+B*(p[a+1]-y)+C*(p[a+2]-z);
      const cut=d>(slack+.04)*(Math.abs(A)+Math.abs(B)+Math.abs(C))?1:0;
      if(back[i]!==cut){changed=true;back[i]=cut;}
    }
  }
  return changed;
}
function copy(used,start,ix,s){
  if(!s.filter){
    used.set(ix,start);
    return start+ix.length;
  }
  const base=(ix.byteOffset-s.indices.byteOffset)/6;
  const back=s.back;
  for(let i=0,j=base;i<ix.length;i+=3,j++){
    if(back[j])continue;
    used[start++]=ix[i];used[start++]=ix[i+1];used[start++]=ix[i+2];
  }
  return start;
}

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
    const ranges=geo.userData.closed,back=ranges?new Uint8Array(indices.length/3):null;
    t.slice={indices,parts,ranges,back,box:t.box,wall:geo.name.startsWith('#'),
      filter:false,x:0,y:0,z:0,last:false,show:false,submitted:0};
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
  function submit(frustum,rooms,eye){
    let nearest=Infinity,old=0,count=0,start=Infinity,end=0;
    for(let i=0;i<list.length;i++){
      const s=list[i],prior=s.submitted;
      let dirty=s.last!==s.show;
      s.last=s.show;
      let total=s.show?s.indices.length:0;
      if(s.show&&s.parts){
        total=0;
        for(const part of s.parts){
          const keep=!rooms||frustum.intersectsBox(part.box)&&!rooms.occluded?.(part);
          if(part.last!==keep){part.last=keep;dirty=true;}
          if(keep)total+=part.indices.length;
        }
      }
      s.show=false;
      if(total){
        nearest=Math.min(nearest,s.box.distanceToPoint(eye));
        if(s.ranges&&faces(s,p,rooms&&eye))dirty=true;
      }
      // If an opening only affects the tail of a page, leave the rest in
      // place. Equal-length replacements need not move the next slice.
      if(!total)s.submitted=0;
      else if(dirty||old!==count){
        const offset=count;
        if(total===s.indices.length)count=copy(used,count,s.indices,s);
        else for(const part of s.parts)if(part.last)count=copy(used,count,part.indices,s);
        s.submitted=count-offset;
        if(s.submitted){start=Math.min(start,offset);end=count;}
      }else count+=prior;
      old+=prior;
    }
    // Submit moving doors and the other instanced objects before distant
    // masonry. Early depth rejection needs no extra draw.
    mesh.renderOrder=nearest===Infinity?0:1+Math.round(nearest*8)/8;
    mesh.visible=count>0;
    g.setDrawRange(0,count);
    if(end>start)markRange(g.index,start,end);
  }
  return {submit,mesh,dispose(){scene.remove(mesh);g.dispose();}};
}

// A shadow pass, a pause or a resize can repeat selection before
// the driver consumes a dirty range. Keep a single union of pending
// writes. The units are attribute elements, not bytes.
export function markRange(attribute,start,end){
  const pending=attribute.updateRanges[0];
  if(pending){
    start=Math.min(start,pending.start);
    end=Math.max(end,pending.start+pending.count);
    attribute.clearUpdateRanges();
  }
  attribute.addUpdateRange(start,end-start);
  attribute.needsUpdate=true;
}

// Moving objects and glass still use instancing, as do the chain links
// whose transforms can change even though their bounds are cached.
export function onPage(name,geo,distant,items){
  return !distant&&name!=='link'&&!(items.length>12&&geo.index.count>580)&&
    !items.some(t=>t.dynamic||t.transparent||t.always);
}

export function* stonework(yard){
  const available=[];
  for(const {items,geo,merged} of yard.batches){
    if(!merged)continue;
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
