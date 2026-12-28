import { BilliardsPhysics, POCKETS, R } from '../billiards/physics.js?v=20261220';
import { clamp, legalMove, stream } from './sport-shared.mjs';
export const count=3;

const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
const aim=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z);
export const valid=v=>legalMove('billiards',v);
export function release(angle,power,x=0,y=0){
  const d=Math.max(1,Math.hypot(x,y)/.92);
  return [Math.round(wrap(angle)*1e6),Math.round(clamp(power,.09,1)*1000),
    Math.round(1000*x/d),Math.round(1000*y/d)];
}
export function unpack(v){
  if(!valid(v))throw Error('Invalid cue');
  const [a,p,x,y]=v,d=Math.max(1000,Math.hypot(x,y));
  return [a/1e6,p/1000,x/d,y/d];
}
// All balls, including the ghost contact, are measured in native table
// coordinates. The combination uses actual collision transfer to the nine.
export function layout(seed,index){
  const random=stream(seed,index+549);
  const side=random()<.5?-1:1,far=index>0;
  const pocket=POCKETS[(far?0:2)+(side>0?1:0)];
  const theta=far?.58+random()*.18:Math.PI*.5-.16-random()*.16;
  const dx=-Math.sin(theta)*side,dz=Math.cos(theta);
  const from=(at,offset=0)=>({
    x:pocket.x+dx*at+dz*offset,z:pocket.z+dz*at-dx*offset
  });
  const toPocket=far?.66+random()*.16:.46+random()*.18;
  const combo=index===2;
  const line=toPocket+(combo?.54:0);
  const cue=from(line+(.68+index*.24)+random()*.14,
    (random()<.5?-1:1)*[.04,.24,.11][index]);
  const contact=from(line+2*R);
  const target=combo?9:index+1;
  const positions=[{id:0,...cue},{id:index+1,...from(line)}];
  if(combo)positions.push({id:9,...from(toPocket)});
  const start=wrap(aim(cue,contact)+(.017+.005*index+.013*random())*(random()<.5?-1:1));
  return {positions,target,first:index+1,pocket,contact,start,combo};
}
export function createTable(spec,events){
  const p=new BilliardsPhysics('9',events);
  p.balls=spec.positions.map(ball=>({...ball,vx:0,vz:0,spinX:0,spinY:0,slipTime:0,pocketed:false}));
  return p;
}
export function tally(spec,p){
  const {target,first,pocket}=spec;
  const scratch=p.cue.pocketed;
  const contact=p.log.firstHit===first;
  const sunk=p.log.pocketed.find(ball=>ball.id===target);
  const direct=contact&&!scratch&&sunk?.pocket===pocket.index;
  const ball=p.find(target);
  const distance=Math.hypot(ball.x-pocket.x,ball.z-pocket.z);
  const fallback=sunk?150:Math.round(99*clamp(1-distance,0,1));
  const points=!contact||scratch?0:direct?300:25+fallback;
  return {scratch,contact,direct,points,pocket:sunk?.pocket??null,duration:Math.round(p.clock*1000)};
}
export function resolve(seed,index,v){
  const command=unpack(v);
  const spec=layout(seed,index);
  const p=createTable(spec);
  p.shoot(...command);
  for(let i=0;p.inShot&&i<3962;i++)p.update(1/180);
  if(p.inShot)throw Error('Table did not settle');
  return tally(spec,p);
}
