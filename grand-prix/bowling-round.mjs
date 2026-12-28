import { LanePhysics, pinSpots } from '../bowling/physics.js?v=20261220';
import { clamp, legalMove, stream } from './sport-shared.mjs';

export const count=3;
export const weights={weight:13,oil:'house',bumpers:false};
export function layout(seed,index){
  const random=stream(seed,8182);
  const side=random()<.5?1:-1;
  const right=(index===1?-side:index===2&&random()<.5?-side:side)>0;
  const pins=(right?[[10],[6,10],[3,6,10]]:[[7],[4,7],[2,4,7]])[index];
  return {pins,right};
}
export function release(position,shot){
  return [
    Math.round(clamp(position,-.35,.35)*100),Math.round(clamp(shot.angle,-.11,.11)*1e6),
    Math.round(clamp(shot.spin,-1,1)*1000),Math.round(clamp(shot.speed,5.2,9.6)*1000)
  ];
}
export const valid=v=>legalMove('bowling',v);
export function unpack(v){
  if(!valid(v))throw Error('Invalid roll');
  return {...weights,x:v[0]/100,angle:v[1]/1e6,spin:v[2]/1000,speed:v[3]/1000};
}
export function tally(lane){
  const fallen=lane.knocked().map(pin=>pin.id),cover=lane.pins.every(p=>p.removed||fallen.includes(p.id));
  const points=100*fallen.length+(cover?1000:0);
  return {fallen,cover,points,gutter:!!lane.gutter,duration:Math.round(lane.elapsed*1000)};
}
// No renderer, event listeners, state storage or frame-rate-dependent work.
// Same world, selected pin IDs, release, 120 Hz tick and fall rules as the lane.
export function resolve(seed,index,v,lane=new LanePhysics()){
  const options=unpack(v);
  lane.rack(layout(seed,index).pins);
  lane.throw(options);
  for(let i=0;lane.active&&i<1022;i++)lane.step(1/120);
  if(lane.active)throw Error('Roll did not settle');
  return tally(lane);
}

// Coach from the real path just before the rack. A rebound from the first
// impact would otherwise reverse the advice for the last standing pin.
export function coach(lane,pins,r){
  if(r.cover)return 'すべて倒してボーナス1,000点';
  const remaining=pins.filter(id=>!r.fallen.includes(id));
  const label='残り '+remaining.join('・')+'番。';
  if(r.gutter){
    const direction=lane.gutterSide>0?'左':'右';
    return label+'狙いを少し'+direction+'へ。回転は控えめに。';
  }
  const spots=pinSpots();
  const front=spots.find(p=>pins.includes(p.id));
  const target=spots.find(p=>p.id===remaining[0]);
  const close=lane.trail.find(p=>p.z<front.z+.31);
  const dx=target&&close?target.x-close.x:0;
  const direction=Math.abs(dx)<.07?'':dx>0?'今より右へ。':'今より左へ。';
  if(remaining.length===1)return label+direction+'1本の正面を直球で狙おう。';
  return label+direction+'手前の'+remaining[0]+'番を起点にしよう。';
}
