// Probe the optical mask at both sides against real triangles. A silhouette
// that is too wide can let the sentinel move while a part of it is on screen.
import assert from 'node:assert/strict';
import {buildMap} from '../../../sector-11/world/map.js';
import {plan} from '../../../sector-11/world/plan.js';
import {Mason} from '../../../sector-11/engine/mason.js';
import {balustrade} from '../../../sector-11/scene/masonry.js';

function indexFaces(g){
  const tiles=new Map(),p=g.attributes.position.array,I=g.index.array;
  const key=(i,j)=>i*100+j;
  for(let i=0;i<I.length;i+=3){
    const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,x=p[a],y=p[a+1],z=p[a+2];
    const ax=p[b]-x,ay=p[b+1]-y,az=p[b+2]-z,bx=p[c]-x,by=p[c+1]-y,bz=p[c+2]-z;
    const det=ax*by-ay*bx;
    if(Math.abs(det)<1e-11)continue;
    const low=Math.floor(Math.min(x,p[b],p[c])*16),high=Math.floor(Math.max(x,p[b],p[c])*16);
    const bottom=Math.floor(Math.min(y,p[b+1],p[c+1])*16),top=Math.floor(Math.max(y,p[b+1],p[c+1])*16);
    const q={x,y,z,ax:ax/det,ay:ay/det,az,bx:bx/det,by:by/det,bz};
    for(let u=low;u<=high;u++)for(let v=bottom;v<=top;v++){
      const k=key(u,v);
      if(!tiles.has(k))tiles.set(k,[]);
      tiles.get(k).push(q);
    }
  }
  return (x,y)=>{
    let front=-1,back=1;
    for(const q of tiles.get(key(Math.floor(x*16),Math.floor(y*16)))||[]){
      const u=(x-q.x)*q.by-(y-q.y)*q.bx,v=(y-q.y)*q.ax-(x-q.x)*q.ay;
      if(u<-.000001||v<-.000001||u+v>1.000001)continue;
      const z=q.z+u*q.az+v*q.bz;
      front=Math.max(front,z);
      back=Math.min(back,z);
    }
    return Math.min(front,-back);
  };
}
const coveredTolerance=.00001;
const rails=new Map(),fail={},tested={};
for(const p of buildMap().rails)rails.set([p.w.toFixed(4),p.h,p.style].join('/'),p);
for(const [id,{w,h,style,n}] of rails){
  const p=plan();
  p.rail(-w/2,0,w/2,0,0,style,h);
  for(const far of [true,false]){
    const builder=new Mason(far);
    balustrade(builder,w,h,n,style);
    const g=builder.bake(),measure=indexFaces(g);
    for(const b of [...p.m.boxes,...p.m.cylinders]){
      if(b.opaque===false)continue;
      const k=b.kind+(far?'/far':'/near');
      const width=b.w||2*b.r;
      const nx=Math.max(12,Math.ceil(width/.007)),ny=Math.max(13,Math.ceil(b.h/.007));
      for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
        const u=i/nx-.5,offset=u*(width-.000012);
        const x=b.x+offset,y=b.y+(b.rise||0)*offset+.000006+j/ny*(b.h-.000012);
        const z=b.r?Math.sqrt(b.r*b.r-offset*offset):b.d/2;
        const covering=measure(x,y);
        tested[k]=(tested[k]||0)+1;
        if(z-coveredTolerance>covering){
          const gap=z-covering,f=fail[k]??={count:0,worst:0};
          f.count++;
          if(f.worst<gap)Object.assign(f,{id,x,y,z,covering,worst:gap});
        }
      }
    }
    g.dispose();
  }
}
if(Object.keys(fail).length)console.table(fail);
assert.equal(Object.keys(fail).length,0,'optical mask extends beyond visual profile');
console.log('PASS',rails.size,'rail designs,',Object.keys(tested).length,'components/LODs,',
  Object.values(tested).reduce((a,b)=>a+b),'paired surface samples');
