// A radio sweep represents the floor, not a video stream. Positions are
// rounded to 10 cm for the player and a whole grid cell for the inspector.
import {open,cell,pitch,pads,gap,states,arc,walkable} from './corridor.js';
import {newShift} from './shift.js';

const level=states.slice(0,3).map(([key])=>key);
export const whole=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export const tile=o=>Math.round(o.x/pitch)*16+Math.round(o.z/pitch);
export const decode=n=>whole(n,17,185)&&open(n>>4,n%16)?cell(n>>4,n%16):null;
const point=n=>({x:(n>>9)/10,z:(n%512)/10});
const marked=(f,n)=>(f>>n&1)!==0;
const key='asobiroom.sector.dev.v1.01.monitor';
const completed=g=>g.objects.filter(o=>o.kind==='fuse');
export function doorIndex(g) {
  let nearest=-1,distance=8;
  for(const [i,d] of g.doors.entries())if(d.until<=g.time&&gap(g.player,d)<=distance){
    distance=gap(g.player,d);nearest=i;
  }
  return nearest;
}
export function progress(g){
  const [a,b]=completed(g);
  return [a.done,b.done,g.armed,g.log,g.tape,g.sent,g.drained,g.wax]
    .reduce((n,v,i)=>v?n|(1<<i):n,0);
}
function validStage(bits){
  if(!whole(bits,0,255))return false;
  if(marked(bits,2)&&(bits&3)!==3)return false;
  if(marked(bits,5)&&(bits&31)!==31)return false;
  if(marked(bits,6)&&(!marked(bits,5)||!marked(bits,7)))return false;
  return true;
}
function stage(g,bits) {
  const [a,b]=completed(g);
  a.done=marked(bits,0);b.done=marked(bits,1);
  g.armed=marked(bits,2);g.log=marked(bits,3);g.tape=marked(bits,4);
  g.sent=marked(bits,5);g.drained=marked(bits,6);g.wax=marked(bits,7);
  for(const [kind,flag] of [['log','log'],['tape','tape'],['panel','sent'],['valve','drained']])
    g.objects.find(o=>o.kind===kind).done=g[flag];
}
export function sweep(g,epoch,active,guide) {
  const cd=t=>Math.max(0,Math.ceil(t-g.time));
  const p=g.player;
  const f=[!active,g.hidden,g.resumed,g.enemy.mode==='pursue',g.light,g.enemy.visible]
    .reduce((n,v,i)=>v?n|(1<<i):n,0);
  const bits=g.doors.reduce((n,d,i)=>d.aperture>=.4?n|(1<<i):n,0);
  const ringing=g.pulse?.until>g.time?pads.findIndex(x=>gap(g.pulse,x)<.02)+1:0;
  return {n:1,e:epoch,l:level.indexOf(g.mode),t:g.tick,
    p:Math.round(p.x*10)*512+Math.round(p.z*10),y:Math.round(arc(p.yaw,0)*100),
    g:tile(g.enemy),h:bits,f,d:progress(g),b:cd(g.availableAt),m:cd(g.doorAt),
    u:doorIndex(g)+1,i:ringing,a:g.pending?(g.pending.tag==='A'?1:2):0,s:g.serial,
    r:guide&&guide.until>g.time?guide.id:0};
}
export function scan(m,seed,last=null){
  if(m?.n!==1||!whole(seed,1,2147483647)||!whole(m.e,1,1e9)||!whole(m.l,0,2)||
    !whole(m.t,0,60*86400)||!whole(m.p,0,2e5)||!whole(m.y,-315,315)||!decode(m.g)||
    !whole(m.h,0,7)||!whole(m.f,0,63)||!validStage(m.d)||!whole(m.b,0,12)||
    !whole(m.m,0,8)||!whole(m.u,0,3)||!whole(m.i,0,4)||!whole(m.a,0,2)||
    !whole(m.s,0,1e6)||m.r!==0&&!decode(m.r))return;
  if(last?.e===m.e&&(last.t>m.t||last.s>m.s||last.l!==m.l))return;
  const p=point(m.p);
  if(!walkable(p.x,p.z))return;
  if(m.a!==0&&(!m.s||marked(m.d,m.a-1)))return;
  const g=last?.e===m.e?last.garden:newShift({mode:level[m.l],seed,pair:true}).g;
  stage(g,m.d);
  g.player={...p,yaw:m.y/100};g.enemy=decode(m.g);g.time=m.t/60;
  g.pulse=m.i?{...pads[m.i-1],until:g.time+1}:null;
  g.doors.forEach((d,i)=>{d.aperture=marked(m.h,i)?1.38:.115;});
  const fuse=completed(g)[m.a-1];
  return {...m,garden:g,paused:marked(m.f,0),hidden:marked(m.f,1),resumed:marked(m.f,2),
    pursuit:marked(m.f,3),light:marked(m.f,4),seen:marked(m.f,5),fuse,target:decode(m.r)};
}

// Commands expire across a reload, cancellation or re-examination of a fuse.
// Delay by a few ordinary radio sweeps is tolerated. Never buffer an action
// across a checkpoint. Cooldowns remain authoritative on the explorer.
export function order(m,g,epoch) {
  if(m?.e!==epoch||!whole(m.t,Math.max(0,g.tick-300),g.tick)||!g.linked||g.outcome)return;
  if(m.n===3&&decode(m.r))return ['guide',m.r];
  if(m.n!==2||!whole(m.k,0,2)||!whole(m.i,0,m.k===2?2:3))return;
  if(m.k===0&&(!g.pending||m.s!==g.serial))return;
  return [['stamp','pulse','door'][m.k],m.i];
}
export const ends=['caught','lone','broadcast','still'];
export function finalMessage(g) {
  return {n:4,w:ends.indexOf(g.outcome),d:progress(g),r:Number(!!g.resumed),l:level.indexOf(g.mode),
    score:g.outcome==='caught'?0:Math.min(86400,Math.max(1,Math.ceil(g.time)))};
}
export function verdict(m) {
  if(m?.n!==4||!whole(m.w,0,3)||!whole(m.r,0,1)||!validStage(m.d)||!whole(m.l,0,2)||
     !whole(m.score,0,86400)||!m.score!==!m.w)return;
  if(m.w&&(!marked(m.d,2)||m.w!==(marked(m.d,6)?3:marked(m.d,5)?2:1)))return;
  return {outcome:ends[m.w],score:m.score,resumed:!!m.r,mode:level[m.l]};
}

// Session storage only. A reload re-enters the latest confirmed grid cell
// with the same fuse layout and items. The inspector restarts its patrol.
// Such runs never improve either personal best or the DEV achievement book.
export function checkpoint(seed,g){
  return {v:1,seed,at:Date.now(),mode:g.mode,t:g.tick,d:progress(g),c:tile(g.player),
    y:Math.round(arc(g.player.yaw,0)*100),b:g.coins,f:g.wrong,ch:g.chases,
    light:g.light,serial:g.serial,done:g.outcome?finalMessage(g):null};
}
export function validPoint(a) {
  return a?.v===1&&whole(a.seed,1,2147483647)&&level.includes(a.mode)&&
    whole(a.at,1,8.64e15)&&whole(a.t,0,60*86400)&&validStage(a.d)&&!!decode(a.c)&&
    whole(a.y,-315,315)&&whole(a.b,0,a.mode==='red'?2:3)&&
    whole(a.f,0,1e6)&&whole(a.ch,0,1e6)&&typeof a.light==='boolean'&&
    whole(a.serial,0,1e6)&&(a.done===null||!!verdict(a.done));
}
export function recover(g,a) {
  if(!validPoint(a)||a.mode!==g.mode||a.done)return false;
  stage(g,a.d);
  Object.assign(g.player,decode(a.c),{yaw:a.y/100});
  if(gap(g.enemy,g.player)<7)Object.assign(g.enemy,cell(9,7));
  g.tick=a.t;g.time=a.t/60;g.coins=a.b;g.chases=a.ch;g.wrong=a.f;
  g.serial=a.serial;g.light=a.light;g.resumed=true;
  return true;
}
export function resume(seed) {
  try{
    const a=JSON.parse(sessionStorage.getItem(key));
    const age=Date.now()-a?.at;
    if(validPoint(a)&&a.seed===seed&&age>=0&&age<1800000)return a;
  }catch{}
}
export function keep(a) {
  if(!validPoint(a))return false;
  try{
    const old=sessionStorage.getItem(key);
    if(old!==null&&!validPoint(JSON.parse(old)))return false;
    sessionStorage.setItem(key,JSON.stringify(a));return true;
  }catch{return false;}
}
