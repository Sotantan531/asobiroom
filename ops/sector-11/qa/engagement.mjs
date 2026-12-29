// Section each gearbox mesh at z=0. Rotate mating pairs in opposite
// senses, on the same centres and at the phase used in the actual scene.
// Measure clearance on the profile, including the rim at the roots.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {unpack} from '../../../sector-11/art/load.js';
import {pitch,teeth,roll,links,linkPitch,guide,follower,lower,upper,hoist} from '../../../sector-11/scene/train.js';
const src=await readFile(process.argv[2]??new URL('../../../sector-11/art/works.glb',import.meta.url));
const models=unpack(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength));
const {PI,sin,cos,min,max,hypot}=Math;

function section(id){
  const lines=[];
  for(const {geometry:g} of models[id].parts){
    const pos=g.attributes.position.array,index=g.index.array;
    for(let f=0;f<index.length;f+=3){
      const xy=[];
      for(let j=0;j<3;j++){
        const a=index[f+j]*3,b=index[f+(j+1)%3]*3;
        const z1=pos[a+2],z2=pos[b+2];
        if((z1<0)===(z2<0))continue;
        const t=z1/(z1-z2);
        xy.push(pos[a]*(1-t)+pos[b]*t,pos[a+1]*(1-t)+pos[b+1]*t);
      }
      if(xy.length===4 && max(hypot(xy[0],xy[1]),hypot(xy[2],xy[3]))>.80)lines.push(xy);
    }
  }
  assert.ok(lines.length>128);
  return lines;
}
function orient(lines,angle,side){
  const c=cos(angle),s=sin(angle),off=side*pitch,list=[];
  for(const [x0,y0,x1,y1] of lines){
    const a=x0*c-y0*s+off,b=x0*s+y0*c,d=x1*c-y1*s+off,e=x1*s+y1*c;
    if(!side&&max(a,d)<.814||side&&min(a,d)>pitch-.814)continue;
    list.push({a,b,d,e,left:min(a,d),right:max(a,d),low:min(b,e),high:max(b,e)});
  }
  return list;
}
function distance(p,x,y){
  const u=p.d-p.a,v=p.e-p.b;
  const t=max(0,min(1,((x-p.a)*u+(y-p.b)*v)/max(1.e-16,u*u+v*v)));
  const a=x-p.a-t*u,b=y-p.b-t*v;
  return a*a+b*b;
}
function side(p,x,y){return (x-p.a)*(p.e-p.b)-(y-p.b)*(p.d-p.a);}
function clearance(l,r){
  let d=.04;
  for(const p of l)for(const q of r){
    if(p.low>q.high+.04||p.high<q.low-.04||p.right<q.left-.04||p.left>q.right+.04)continue;
    if(side(p,q.a,q.b)*side(p,q.d,q.e)<0&&side(q,p.a,p.b)*side(q,p.d,p.e)<0)return 0;
    d=min(d,distance(p,q.a,q.b),distance(p,q.d,q.e),distance(q,p.a,p.b),distance(q,p.d,p.e));
  }
  return Math.sqrt(d);
}
const models2=['gear','gearFar'].map(section);
const steps=401,dt=PI*2/teeth/steps;
const stats=[];
for(const a of models2)for(const b of models2){
  let low=1,high=0;
  for(let i=0;i<=steps;i++){
    const q=i*dt;
    const gap=clearance(orient(a,roll(0,q),0),orient(b,roll(1,q),1));
    low=min(low,gap);high=max(high,gap);
  }
  stats.push({near:a===models2[0],neighbourNear:b===models2[0],low,high});
}
console.table(stats);
// All 24 teeth are made using the same mesh profile. In half a sample a
// point on each wheel travels at most 1m * dt/2, or dt for both together.
assert.ok(stats.every(p=>p.low>dt&&p.high<.009),'Mating teeth collide or do not engage');
let shortest=Infinity,widest=0,low=Infinity,high=0;
for(const side of [-1,1])for(let i=0;i<=300;i++){
  const {lift}=hoist(i*.025);
  const [x,y]=follower(4,lift,side);
  assert.ok(x===side*guide&&y>lower+.3&&y<upper-.35);
  low=min(low,y);high=max(high,y);
  for(let j=0;j<links;j++){
    const [x,y,a]=follower(j,lift,side),[u,v]=follower(j+1,lift,side);
    const distance=hypot(u-x,v-y);
    shortest=min(shortest,distance);widest=max(widest,distance);
    assert.ok((u-x)*(-sin(a))+(v-y)*cos(a)>linkPitch*.969);
  }
}
assert.ok(shortest>.99*linkPitch&&widest<=linkPitch+.00001);
console.log('PASS', {steps,pitch,teeth,links,low,high,linkPitch,shortest,widest});
