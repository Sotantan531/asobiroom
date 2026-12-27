// Plan-view support geometry. A post only enlarges the footprint by its
// overlap with the bottom of a shoe or the chassis. No guessed circular feet.
import {direction,polar,label,random} from './catalog.js';
import {PITCH,TOP} from '../../gravity-crash/assembly.js?v=20261220';

export const cm=x=>Math.round(x*100)+' cm';
export function centroid(links){
  let mass=0,x=0,y=0,z=0;
  for(const {b} of links){
    const p=b.position;
    x+=p.x*b.mass;y+=p.y*b.mass;z+=p.z*b.mass;mass+=b.mass;
  }
  return {x:x/mass,y:y/mass,z:z/mass,mass};
}
const turn=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
export function hull(points){
  if(points.length<3)return points.slice();
  const a=points.slice().sort((p,q)=>p.x-q.x||p.z-q.z);
  const half=seq=>{
    const line=[];
    for(const p of seq){
      while(line.length>1&&turn(line.at(-2),line.at(-1),p)<=1e-9)line.pop();
      line.push(p);
    }
    return line.slice(0,-1);
  };
  return half(a).concat(half(a.reverse()));
}
export function margin(polygon,p){
  let m=Infinity;
  for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b.x-a.x,dz=b.z-a.z;
    const l=Math.hypot(dx,dz);
    if(l>.000001)m=Math.min(m,turn(a,b,p)/l);
  }
  return polygon.length>=3&&Number.isFinite(m)?m:-4;
}
function clip(poly,axis,edge,sign){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const ia=(a[axis]-edge)*sign>0,ib=(b[axis]-edge)*sign>0;
    if(ia)out.push(a);
    if(ia===ib)continue;
    const t=(edge-a[axis])/(b[axis]-a[axis]);
    out.push({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)});
  }
  return out;
}
function patches(surfaces,p){
  const points=[];
  for(let poly of surfaces){
    for(const axis of ['x','z']){
      poly=clip(poly,axis,p[axis]-.305,1);
      poly=clip(poly,axis,p[axis]+.305,-1);
    }
    let area=0;
    for(let i=1;i<poly.length-1;i++)area+=Math.abs(turn(poly[0],poly[i],poly[i+1]))/2;
    if(area>.0008)points.push(...poly);
  }
  return points;
}
export const W=5.08,D=3.84,TIER=1.46;
export function soles(stage,check,tower){
  const board=stage.rack?.[0]?.b;
  if(tower){
    const result=[];
    for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      let p={x:x*W*.5,y:-TIER*.5,z:z*D*.5};
      if(board){
        const local=board.position.clone();
        local.set(p.x,p.y,p.z);
        p=board.pointToWorldFrame(local);
      }
      result.push({x:p.x,z:p.z});
    }
    return [result];
  }
  return stage.robot.flatMap(check.sections).map(poly=>poly.map(([x,z])=>({x,z})));
}
export function layout(stage,check,spec){
  const surfaces=soles(stage,check,spec.tower),center=centroid(stage.robot);
  const available=stage.posts.filter(p=>{
    p.patch=patches(surfaces,p);
    return p.patch.length;
  });
  if(available.length<spec.count)throw Error('Not enough bearing surfaces '+available.length);
  const pool=available.slice(),kept=[];
  const r=random(spec.seed,71);
  // Start with one in each quadrant, favouring broad contacts. Then fill
  // uncovered space so both palms and soles can contribute to stability.
  for(let j=0;j<spec.count;j++){
    let best=-1,idx=-1;
    for(let k=0;k<pool.length;k++){
      const p=pool[k];
      const radius=Math.hypot(p.x-center.x,p.z-center.z);
      const distance=kept.length?Math.min(...kept.map(a=>Math.hypot(a.x-p.x,a.z-p.z))):0;
      const density=p.patch.reduce((sum,q)=>sum+Math.max(0,.46-Math.hypot(p.x-q.x,p.z-q.z)),0);
      const value=(j<4&&p.color===j?8:0)+distance*.73+density*.31+radius*(j<4?.45:-.11)+r()*.68;
      if(value>best){best=value;idx=k}
    }
    kept.push(pool.splice(idx,1)[0]);
  }
  const rank=kept.map(p=>{
    const support=hull(kept.filter(q=>q!==p).flatMap(q=>q.patch));
    return {p,value:margin(support,center)-Math.hypot(p.x-center.x,p.z-center.z)*.15};
  }).sort((a,b)=>a.value-b.value);
  for(const [i,{p}] of rank.entries()){
    p.price=i<Math.ceil(kept.length*.35)?300:i<Math.ceil(kept.length*.7)?200:100;
  }
  for(let i=0;i<spec.blast;i++){
    const candidates=kept.filter(p=>!p.charge);
    const pick=candidates[Math.floor(r()*candidates.length)];
    pick.charge=true;pick.price=300;
  }
  for(const p of stage.posts){
    if(kept.includes(p))continue;
    p.gone=true;
    p.g.visible=false;
    stage.world.removeBody(p.b);
  }
  return kept;
}
export function victims(live,p){
  if(!p?.charge)return [p];
  const near=live.filter(q=>q!==p&&!q.gone&&Math.hypot(q.x-p.x,q.z-p.z)<PITCH*1.5);
  return [p,...near];
}
export function inspect(stage,check,spec,exclude=[]){
  const slots=stage.posts.filter(p=>!p.gone&&!exclude.includes(p));
  const faces=soles(stage,check,spec.tower);
  const support=hull(slots.flatMap(p=>patches(faces,p)));
  const center=centroid(stage.rack?stage.robot.concat(stage.rack):stage.robot);
  return {faces,support,center,margin:margin(support,center)};
}
export function describeCause(result){
  if(!result)return '';
  const {pre,after,blast,direction,shift,tilt,slip}=result;
  let text=label(result.p)+'を沈めた直後、';
  if(after.support.length<3)text+='足元の支えが消失。';
  else if(after.margin<0)text+='重心が支持面を'+cm(-after.margin)+'外れました。';
  else text+='重心から支持面の端まで'+cm(after.margin)+'。';
  if(blast>0)text+='爆発で隣の'+blast+'本も離脱。';
  if(slip>.07)text+='足の移動は'+cm(slip)+'。';
  if(shift<.005)text+='重心はほぼ静止。';
  else text+='重心は'+direction+'へ'+cm(shift)+'移動。';
  return text+(result.crashAt?'転倒判定までの':'')+'最大傾き '+(tilt<Math.PI/360?'1°未満':Math.round(tilt*180/Math.PI)+'°')+'。';
}
