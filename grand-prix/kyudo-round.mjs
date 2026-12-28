import {
  DEFAULTS, TEMPO, TARGET, TSUNOMI, swayAt, chargeStep, solveRelease, shotVerdict
} from '../kyudo-range/flight.js?v=kyudo20261227';
import { anchorAt, drawAlong } from '../kyudo-range/anchor.js?v=kyudo20261227';
import { drawForm } from '../kyudo-range/draw-control.js?v=kyudo20261227';
import { clamp, readBow, bowDraw, bowSample, bowLimit, stream } from './sport-shared.mjs';

export const count=4;
export const cfg=Object.freeze({...DEFAULTS,model:'shiranagi',style:'shomen',mode:'shrine'});
export const holdLimit=bowLimit;
const stepMS=bowSample;
const gain=.0002;
const mental={fill:1,sway:1,breath:1};
const fully=bowDraw;
if(fully!==Math.round((TEMPO.uchi+TEMPO.hiki)*1000))throw Error('Draw timing changed');
const fixed=(v,low,high)=>Math.round(clamp(v,low,high));
export const breath=ms=>1-Math.abs(Math.cos((Math.PI*2*ms)/2600));
const quant=v=>fixed(v/gain,-120,120);
const aimOf=(x,y)=>({x:x*gain,y:y*gain});
export function layout(seed,index){
  const rng=stream(seed,index+427);
  const wind=(rng()>.5?1:-1)*Math.round(10*([.34,1.09,1.74,2.34][index]+.34*rng()))/10;
  const aim=aimOf(Math.round((rng()-.5)*34),Math.round((rng()-.5)*30));
  return {wind,aim,phase:rng()*19};
}
// One byte per axis every 200 ms, plus the exact last nudge. These are
// physical steering offsets, independent of viewport size or frame rate.
export function history(path,ms,aim){
  const n=Math.min(holdLimit,Math.max(0,Math.round(ms)));
  while(path.length/2<Math.floor(n/stepMS))path.push(quant(aim.x),quant(aim.y));
  return path;
}
export function release({breathMS,drawMS,stroke,holdMS,path,aim}){
  const pose=fixed(stroke.pose*1000,0,fully);
  const hold=pose===fully?fixed(holdMS,0,holdLimit):0;
  const data=path.slice(0,Math.max(0,2*(Math.ceil(hold/stepMS)-1)));
  if(hold)data.push(quant(aim.x),quant(aim.y));
  const pack=btoa(String.fromCharCode(...data.map(n=>n+120)));
  return [
    Math.round(breathMS%2600),fixed(drawMS,0,240000),pose,
    ...stroke.offset.map(v=>fixed(v*1000,-2000,2000)),
    fixed(stroke.lost*1000,0,2000),fixed(stroke.penalty*1000,0,1000),
    hold,stroke.fault==null?0:stroke.fault+1,pack
  ];
}
function read(command){
  const unpacked=readBow(command);
  if(!unpacked)return null;
  const {breathe,draw,pose,tilt,level,width,lost,penalty,hold,fault,path}=unpacked;
  return {
    pose:pose/1000,breathe,draw,hold,path,fault,penalty:penalty/1000,
    form:drawForm({offset:[tilt/1000,level/1000,width/1000],lost:lost/1000})
  };
}
export const valid=v=>!!read(v);
export function anchor(spec,command){
  const r=read(command);
  if(!r)throw Error('Invalid release');
  let aim=spec.aim,charge=0;
  for(let i=0;i<r.path.length;i+=2){
    const n=i/2, until=Math.min(r.hold,(n+1)*stepMS);
    const dt=(until-n*stepMS)/1000, kai=until/1000;
    const p=aimOf(r.path[i],r.path[i+1]);
    const speed=Math.min(5,18*Math.hypot(p.x-aim.x,p.y-aim.y)/dt);
    const settling=1-.72*r.penalty*clamp(1-kai/4,0,1);
    charge=chargeStep(charge,dt*settling,speed,kai,mental,cfg);
    aim=p;
  }
  const early=r.pose<fully/1000, kai=r.hold/1000;
  const focus=early?breath(r.breathe):.6*breath(r.breathe)+.4*(1-r.penalty);
  const time=spec.phase+(r.draw+r.hold)/1000;
  const sway=early?{x:0,y:0}:swayAt(cfg,time,kai,focus,mental);
  return {...r,aim,charge,kai,time,early,focus,sway,wind:spec.wind};
}
// Same tilted paper, measured bow, stance, drag and wind as the range.
// The shared record includes neither a hit flag nor a score from the shooter.
export function resolve(seed,index,v){
  const s=anchor(layout(seed,index),v);
  const {early,pose,aim,wind,sway,charge,kai,focus,time}=s;
  const phase=early?(pose<TEMPO.uchi?'uchi':'hiki'):'kai';
  const age=early?(phase==='uchi'?pose:pose-TEMPO.uchi):kai;
  if(s.fault)return {...s,phase,age,hit:false,points:0,label:'筈こぼれ',duration:s.draw};
  const a=anchorAt(cfg,aim,sway,wind,charge);
  const form=drawAlong(cfg,phase,age,TARGET.x,0,1,a);
  form.drawForm=s.form;
  const shot=solveRelease(cfg,form,aim,wind,charge,kai,sway,stream(seed,index+258));
  const verdict=shotVerdict(shot,kai,charge,focus,cfg,early,false,cfg.target,mental);
  const style=clamp(Math.round((verdict.points-(verdict.hit?100:0))*50/130),0,50);
  const mm=Math.round(1000*shot.error);
  const points=style+(verdict.hit?1000+Math.max(0,180-mm):0);
  const turn=Math.PI*TSUNOMI[cfg.tsunomi].turn*(.8+.4*cfg.torque)*(.18+.82*charge/100)*(early?.16:1);
  return {
    ...s,...verdict,phase,age,shot,mm,style,points,turn,releasedAt:time,snap:.19-.09*charge/100,
    duration:s.draw+s.hold+Math.round(1000*shot.contactTime)
  };
}
