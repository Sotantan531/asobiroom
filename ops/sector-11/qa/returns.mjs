// A generous collision shape is fine for a moving body. An opaque one
// beyond a visible edge would let a watched stone slide towards the player.
// Test the actual horizontal sections of the near and far carved pieces.
import assert from 'node:assert/strict';
import {Mason} from '../../../sector-11/engine/mason.js';
import {occlusion} from '../../../sector-11/world/occlusion.js';
import {makeScene} from './model.mjs';

const stamps=new WeakMap(),parts=new WeakMap();
for(const key of ['lathe','box']){
  const draw=Mason.prototype[key];
  Mason.prototype[key]=function(...args){
    const from=this.indexCount, m=draw.apply(this,args);
    if(!stamps.has(this))stamps.set(this,[]);
    stamps.get(this).push([from,this.indexCount]);
    return m;
  };
}
const finish=Mason.prototype.bake;
Mason.prototype.bake=function(){
  const g=finish.call(this);
  parts.set(g,stamps.get(this)||[]);
  return g;
};
// Each horizontal section of an individual turned shaft or chamfered
// block is convex. Gather the paired depths of its real triangles only.
// Never fill the space between two separate members of a clustered pier.
function coverage(gs){
  const bins=new Map(),idx=u=>Math.floor(13*u),key=(x,y)=>x*8192+y;
  let count=0;
  for(const g of gs){
    const v=g.attributes.position.array,I=g.index.array;
    for(const [from,to] of parts.get(g)){
      const part=count++;
      for(let i=from;i<to;i+=3){
        const a=3*I[i],b=3*I[i+1],c=3*I[i+2],x=v[a],y=v[a+1],z=v[a+2];
        const rx=v[b]-x,ry=v[b+1]-y,sx=v[c]-x,sy=v[c+1]-y;
        const area=rx*sy-ry*sx;
        if(Math.abs(area)<1e-13)continue;
        const q={part,x,y,z,rx:rx/area,ry:ry/area,sx:sx/area,sy:sy/area,dz:v[b+2]-z,ez:v[c+2]-z};
        const x1=idx(Math.max(x,v[b],v[c])),y1=idx(Math.max(y,v[b+1],v[c+1]));
        for(let X=idx(Math.min(x,v[b],v[c]));X<=x1;X++){
          for(let Y=idx(Math.min(y,v[b+1],v[c+1]));Y<=y1;Y++){
            const k=key(X,Y);
            if(!bins.has(k))bins.set(k,[]);
            bins.get(k).push(q);
          }
        }
      }
    }
  }
  const front=new Int32Array(count),back=new Int32Array(count);
  let tag=0;
  return (x,y,z)=>{
    tag++;
    for(const q of bins.get(key(idx(x),idx(y)))||[]){
      const u=(x-q.x)*q.sy-(y-q.y)*q.sx,t=(y-q.y)*q.rx-(x-q.x)*q.ry;
      if(Math.min(u,t,1-u-t)<-1e-7)continue;
      const delta=q.z+q.dz*u+q.ez*t-z;
      if(delta>0)front[q.part]=tag;
      else back[q.part]=tag;
      if(front[q.part]===back[q.part])return true;
    }
    return false;
  };
}
const {map,yard}=await makeScene(),seen=new Set(),issues={};
let probes=0,solids=0;
function check(templates,data){
  if(seen.has(templates[0]))return;
  seen.add(templates[0]);
  const m={walls:[],boxes:[],cylinders:[],piers:[],props:[],gates:[],...data};
  occlusion(m);
  assert(m.cylinders.length+m.boxes.length>0);
  for(const suffix of ['','Far']){
    const covers=coverage(templates.map(id=>yard.templates.get(id+suffix).g));
    for(const p of [...m.boxes,...m.cylinders]){
      solids++;
      const nv=Math.max(8,Math.ceil(p.h/.009));
      const nu=p.sides?p.sides*5:p.r?48:Math.max(12,Math.ceil(p.w/.009));
      const test=(x,y,z)=>{
        probes++;
        if(!covers(x,y,z)){
          const name=templates[0]+suffix;
          const o=issues[name]??={n:0,x,y,z,p};
          o.n++;
        }
      };
      for(let i=0;i<=nv;i++){
        const y=p.y+.000004+(p.h-.000008)*i/nv;
        if(p.r){
          for(let k=0;k<nu;k++){
            const a=k*2*Math.PI/nu;
            let r=p.r-.000004;
            if(p.sides){
              // Include the polygon corners themselves, plus four probes
              // along each edge. The bounding circle lies outside the mesh.
              const sector=2*Math.PI/p.sides;
              r*=Math.cos(.5*sector)/Math.cos(a%sector-.5*sector);
            }
            test(p.x+r*Math.sin(a),y,p.z+r*Math.cos(a));
          }
        }else{
          for(let k=0;k<=nu;k++)for(const sign of [-1,1]){
            test(p.x+(.5-k/nu)*(p.w-.000008),y,p.z+sign*(p.d/2-.000004));
          }
        }
      }
    }
  }
}
const origin={x:0,y:0,z:0,rot:0,scale:1};
for(const p of map.piers)check([['pillar',p.style,p.r,p.h].join('/')],{piers:[{...p,...origin}]});
for(const w of map.walls)for(const c of w.cuts){
  if(c.type==='rose')continue;
  const ids=[['jamb',c.type,c.d,c.w,c.h,c.rise,w.finish].join('/')];
  if(c.type==='glass'){
    const clear=c.room!=='nave'&&c.room!=='apse';
    ids.push(['window',c.type,c.w,c.h,c.rise,c.d,clear].join(':')+' tracery');
  }
  check(ids,{walls:[{cuts:[{...c,...origin}]}]});
}
for(let j=0;j<4;j++)check(['garden tree '+(9134+26*j)],{props:[{...origin,id:'tree'}]});
for(const moving of ['mill','seal'])
  check(['trestle-'+moving],{props:[{...origin,id:'gears',moving}]});
yard.dispose();
if(Object.keys(issues).length)console.log(JSON.stringify(issues));
console.log({designs:seen.size,solids,probes});
assert.deepEqual(Object.keys(issues),[]);
console.log('PASS both levels of detail for all returns, mullions, columns, tree boles and mill frames');
