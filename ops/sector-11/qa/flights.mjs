// A false occluder between two railings lets a watched statue take a
// step. Check the boundaries of the sight solids against the *drawn*
// treads, helical and straight rails, posts and round finials, in 3-D.
import assert from 'node:assert/strict';
import {stairs} from '../../../sector-11/scene/stairs.js';
import {Mason,local} from '../../../sector-11/engine/mason.js';
import {terrain} from '../../../sector-11/sim/terrain.js';
import {buildMap} from '../../../sector-11/world/map.js';

function verifier(p,make,far) {
  const m=new Mason(far),pieces=[];
  // Ray parity is per piece. Posts and treads intersect. Counting all
  // crossings together would mistake two overlapping solids for air.
  for(const method of ['box','tube','lathe','ball']){
    const fn=m[method];
    m[method]=(...args)=>{
      const start=m.indexCount;
      fn.apply(m,args);
      pieces.push([start,m.indexCount]);
      return m;
    };
  }
  make(m);
  const g=m.bake(),v=g.attributes.position.array,I=g.index.array;
  const bins=new Map(),cell=(x,y)=>x*2000+y;
  const ix=x=>Math.floor(x*11);
  const A=.438789,B=-.308627;
  const point=i=>{
    const j=I[i]*3;
    const [x,y,z]=local(p,v[j],v[j+1],v[j+2]);
    return [x+A*z,y+B*z,z];
  };
  let cursor=0,id=0;
  for(const [a,b] of pieces){
    // Before a metal strip, two hand-cut wedges of six quad faces
    // each form the riser and tread on the library stair.
    // Omit the thin, open carpet draped over the altar steps.
    if(p.room==='altar'&&a-cursor===12)cursor=a;
    assert.equal((a-cursor)%36,0);
    for(let j=cursor;j<b;j+=3){
      if(j===a||j<a&&(j-cursor)%36===0)id++;
      const [x,y,z]=point(j),[q,r,s]=point(j+1),[u,t,w]=point(j+2);
      const d=(q-x)*(t-y)-(r-y)*(u-x);
      if(Math.abs(d)<1e-13)continue;
      const o={id,x,y,z,xx:(q-x)/d,xy:(r-y)/d,yx:(u-x)/d,yy:(t-y)/d,dx:s-z,dy:w-z};
      const x1=ix(Math.max(x,q,u)),y1=ix(Math.max(y,r,t));
      for(let X=ix(Math.min(x,q,u));X<=x1;X++)for(let Y=ix(Math.min(y,r,t));Y<=y1;Y++){
        const k=cell(X,Y);
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(o);
      }
    }
    cursor=b;
  }
  assert.equal(cursor,I.length);
  g.dispose();
  return (x,y,z)=>{
    x+=A*z;
    y+=B*z;
    const list=bins.get(cell(ix(x),ix(y)));
    if(!list)return false;
    let id=0,inside=false;
    for(const o of list){
      if(o.id!==id){
        if(inside)return true;
        id=o.id;
      }
      const a=(x-o.x)*o.yy-(y-o.y)*o.yx,b=(y-o.y)*o.xx-(x-o.x)*o.xy;
      if(a<0||b<0||a+b>1)continue;
      if(o.z+a*o.dx+b*o.dy>z)inside=!inside;
    }
    return inside;
  };
}

const map=buildMap(),views=[],issues={};
let helix,samples=0,shapes=0;
for(const _ of stairs({
  static:(p,make)=>views.push([verifier(p,make,false)]),
  design:(name,make)=>{helix=make;return name;},
  put:(name,p)=>views.push([verifier(p,helix,false),verifier(p,helix,true)]),
},map)){}
const routes=[...map.ramps,...map.spirals];
assert.equal(views.length,routes.length);
for(const [i,f] of routes.entries()){
  const opt=terrain(f.inner?{floors:[],spirals:[f]}:{floors:[],ramps:[f]}).slabs;
  for(const [j,inside] of views[i].entries())for(const o of opt){
    if(!o.opaque)continue;
    shapes++;
    const inset=.00004;
    const test=(a,b,y)=>{
      const x=o.x+o.c*a+o.s*b,z=o.z-o.s*a+o.c*b;
      y+=o.y+o.rise*a;
      samples++;
      if(inside(x,y,z))return;
      const k=[f.inner?'helix':'flight',j,Math.round(o.h*1000),Math.round(o.r*1000)].join('/');
      const q=issues[k]??={n:0,room:f.room,x,y,z,a,b,mask:o};
      q.n++;
    };
    const nv=Math.max(3,Math.ceil(o.h/.028));
    if(o.r){
      for(let n=0;n<32;n++){
        const a=n*Math.PI/16,r=o.r-inset;
        for(let t=0;t<=nv;t++)
          test(r*Math.cos(a),r*Math.sin(a),inset+(o.h-inset*2)*t/nv);
      }
    }else{
      const nu=Math.max(2,Math.ceil(o.u/.023)),nd=Math.max(2,Math.ceil(o.v/.023));
      for(let u=0;u<=nu;u++)for(let d=0;d<=nd;d++){
        const a=(u/nu*2-1)*(o.u-inset),b=(d/nd*2-1)*(o.v+o.flare*a-inset);
        const step=(u===0||d===0||u===nu||d===nd)?1:nv;
        for(let t=0;t<=nv;t+=step)test(a,b,inset+(o.h-inset*2)*t/nv);
      }
    }
  }
}
for(const [key,q] of Object.entries(issues))
  console.log(key,JSON.stringify(q,(k,n)=>typeof n==='number'?+n.toFixed(6):n));
console.log('Stairs tested',views.length,'flights',shapes,'solids',samples,'surface probes');
assert.equal(Object.keys(issues).length,0,'sight volumes outside the actual stair');
console.log('PASS straight flights, spiral near and far, both guard rails');
