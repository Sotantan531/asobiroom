// Pure v1 scoring and independent proof replay for the DEV league.
// seed and mode come from the arena, never from an opponent's client.
import {integer,valid,solve,step,timeout} from './mechanics.js';
export const drive='clock-drive',relay='clock-relay';
export function month(now=Date.now()){
  const d=new Date(now+32400000);
  return d.getUTCFullYear()*100+d.getUTCMonth()+1;
}
export function course(mode,seed){
  if(![drive,relay].includes(mode)||!integer(seed,1,2147483647))throw RangeError('Clock room');
  let state=seed;
  const draw=n=>{
    state^=state<<13;state^=state>>>17;state^=state<<5;
    return ((state>>>0)%n);
  };
  const kinds=[0,1,2,3,4,5];
  const boards=[0,1,2].map(s=>({
    kind:kinds.splice(draw(kinds.length),1)[0],s,speed:draw(3),dir:draw(2)?-1:1
  }));
  return {seed,mode,boards,type:mode===drive?'drive':'relay'};
}

export function build(spec){
  return {spec,stock:spec.boards.length+3,board:spec.boards[0],passes:0,score:0,
    rows:[],stars:0,done:false,won:false};
}
export function apply(run,t,trace=false){
  if(run.done||!valid(t))throw RangeError('Extra or invalid shot');
  const {board,spec}=run;
  const shot=solve(board,t,trace);
  const {pocket,won:hit,index,contacts,nearest,nearSpeed,nearAt,guide}=shot;
  const elapsed=index*step;
  const passes=run.passes+Number(hit),stock=run.stock-1;
  const won=passes===spec.boards.length;
  const done=won||!stock;
  const time=hit?Math.max(0,Math.min(300,Math.round(30*(timeout-elapsed)))):0;
  const bonus=won?300*stock:0;
  const points=(hit?600:0)+time+bonus;
  const score=run.score+points;
  const stars=!won?0:stock>=3?3:stock>=2?2:1;
  const row={t,board,pocket,hit,elapsed,index,contacts,nearAt,nearest,nearSpeed,guide,time,points,bonus};
  const next={spec,board:done?null:spec.boards[passes],passes,stock,score,done,won,stars,rows:[...run.rows,row]};
  return {run:next,shot:trace?shot:null};
}

export function proof(run){
  return {v:1,mode:run.spec.mode,seed:run.spec.seed,inputs:run.rows.map(r=>r.t)};
}
export function replay(spec,inputs){
  if(!Array.isArray(inputs)||inputs.length>spec.boards.length+3||!inputs.every(valid))throw RangeError('Clock log');
  let run=build(spec);
  for(const command of inputs)run=apply(run,command).run;
  return run;
}
export function legal(mode,seed,inputs,t){
  if(!valid(t)||!Array.isArray(inputs)||inputs.length>=6)return false;
  try{return !replay(course(mode,seed),inputs).done}catch{return false}
}
export function verify(mode,seed,data,score){
  if(data?.v!==1||data.seed!==seed||data.mode!==mode||
    !integer(score,0,3600)||Object.keys(data).sort().join(',')!=='inputs,mode,seed,v')return false;
  try{
    const run=replay(course(mode,seed),data.inputs);
    return run.done&&run.score===score;
  }catch{return false}
}
