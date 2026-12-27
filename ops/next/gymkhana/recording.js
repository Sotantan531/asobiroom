import {ready,drive,replay,command,hz} from './physics.js';
import {coach} from './coach.js';
import {duet,clamp} from './port.js';

// Snapshots are transient and bounded to one drive and a reference. Only
// the input string is retained by the permanent log.
export function frame(s){
  const {x,z,heading,speed,roll,pitch,slip,steer,drift,tick,ms,penalty}=s;
  return {x,z,heading,speed,roll,pitch,slip,steer,drift,tick,ms,penalty,rows:s.rows.slice()};
}
export function tween(a,b,t){
  if(!b||a===b||t>=1)return b||a;
  if(t<=0)return a;
  const value={...a};
  for(const k of ['x','z','heading','speed','roll','pitch','slip','steer','tick','ms'])
    value[k]+=t*(b[k]-a[k]);
  return value;
}
export function at(frames,n){
  if(!frames?.length)return;
  const p=clamp(n,0,frames.length-1),i=Math.floor(p);
  return tween(frames[i],frames[i+1],p-i);
}
export function film(spec,t){
  const points=[];
  return replay(spec,t,s=>points.push(frame(s)))?points:null;
}
export function demo(spec){
  const s=ready(spec);
  const frames=[frame(s)];
  while(!s.done){drive(s,coach(s));frames.push(frame(s));}
  return frames;
}
export function lesson(spec,gate){
  const s=ready(spec);
  while(s.rows.length<gate&&!s.done)drive(s,coach(s));
  return s;
}
const key='asobiroom:gymkhana:sprint:v1';
function valid(v){
  return v&&v.v===1&&Number.isSafeInteger(v.seed)&&Number.isSafeInteger(v.turn)&&
    Number.isSafeInteger(v.index)&&typeof v.t==='string'&&v.t.length<=540&&/^[A-Za-z0-9-]*$/.test(v.t)&&
    /^[a-f0-9]{20}$/.test(v.id);
}
export function checkpoint(run){
  const {state,seat,id}=run;
  if(!seat||state.spec.mode!==duet)return;
  const entry={v:1,id,seed:state.spec.seed,index:seat.index,turn:seat.turn,t:state.controls};
  try{
    const old=sessionStorage.getItem(key);
    if((!old||valid(JSON.parse(old)))&&valid(entry))
      sessionStorage.setItem(key,JSON.stringify(entry));
  }catch{}
}
export function recover(spec,seat){
  if(!seat||spec.mode!==duet||!seat.resumed)return null;
  try{
    const entry=JSON.parse(sessionStorage.getItem(key));
    if(!valid(entry)||entry.seed!==seat.seed||entry.index!==seat.index||entry.turn!==seat.turn)return null;
    const state=replay(spec,entry.t);
    if(state)return {id:entry.id,state};
  }catch{}
  return null;
}
export const seconds=1e3/hz;
