import {circuits,switchAt,reset,test,hint,stations,clippings,stream} from './circuits.js';
import {spawn,chase,call} from './pursuit.js';

// A test ticket is constructed by the alternate briefing only. The
// existing escape mission never reads this stream or changes its pace.
const shifts={easy:[7.15,3.8],normal:[6.21,4.75],hard:[5.48,5.91]};
const bit=n=>1<<(n-1);
const clipBit=n=>1<<clippings.indexOf(n);
const stageBit=n=>1<<stations.indexOf(n);
const whole=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const present=(n,mask)=>!!(bit(n)&mask);
export function valid(v) {
  const expected=v?stations.indexOf(v.index):-1;
  return v?.version===1&&Object.hasOwn(shifts,v.level)&&expected>=0&&
    whole(v.seed,2147483647)&&v.seed>0&&
    whole(v.visited,1023)&&stations.slice(0,expected+1).every(n=>present(n,v.visited))&&
    whole(v.papers,7)&&clippings.every(n=>!(v.papers&clipBit(n))||present(n,v.visited))&&
    ['ms','cuts','escapes','misses','calls'].every(k=>whole(v[k],86400000))&&
    typeof v.assisted==='boolean';
}
export function ticket(level,seed,data) {
  if(!Object.hasOwn(shifts,level)||!whole(seed,2147483647)||!seed)throw TypeError('無効な勤務票');
  if(data&&(!valid(data)||data.level!==level||data.seed!==seed))throw TypeError('無効な引継ぎ票');
  return {seed,level,data,random:stream(seed+(data?.index||0)*17749),attach,
    override(base){return {...base,cut:shifts[level][0],dark:shifts[level][1]};}};
}
export const solved=(q,n)=>stations.includes(n)&&!!(q.done&stageBit(n));
export const read=(q,n)=>clippings.includes(n)&&!!(q.papers&clipBit(n));
export const count=q=>stations.filter(n=>solved(q,n)).length;
export const collected=q=>clippings.filter(n=>read(q,n)).length;
export const required=q=>stations.find(n=>!solved(q,n))||0;
export const ending=q=>q.signal?(q.papers===7?'chapel':'return'):'block';
export const mayExit=g=>!g.shift||!required(g.shift);
export function context(g) {
  const q=g.shift,n=g.room?.index;
  if(!q||g.end)return '';
  if(!n)return g.power.dark?'call':'';
  if(stations.includes(n))return 'console';
  if(clippings.includes(n))return 'journal';
  if(n===10)return 'terminal';
  return 'map';
}
// When a station was passed in a rush, point to it rather than to the
// locked exit. Deferring to classic steering keeps its collision semantics.
export function backtrack(g,rooms) {
  const q=g.shift;
  if(!q||g.power.dark||g.room)return null;
  const target=rooms[required(q)-1];
  if(!target||g.player.z<target.z+3.47)return null;
  return target;
}
function attach(g,order,emit,{rooms,createCycle,energy}) {
  const {seed,random,data}=order,ready=data?.index||1;
  const q=g.shift={
    seed,puzzles:circuits(seed),done:ready===1?0:(1<<(stations.indexOf(ready)+1))-1,
    papers:data?.papers||0,charge:1,quiet:false,lure:null,beacon:{x:5.51,z:6},
    signal:false,misses:data?.misses||0,calls:data?.calls||0,resumed:!!data,
    assisted:!!data?.assisted,blocked:false,restored:ready,startedAt:0,
  };
  if(data){
    const room=rooms[ready-1];
    g.time=q.startedAt=data.ms/1000;
    g.player.x=room.left?3.5:11.5;g.player.z=room.z+1.5;
    g.room=room;g.lastRoom=ready;g.visited=new Set(rooms.filter(a=>present(a.index,data.visited)).map(a=>a.index));
    g.furthest=g.player.z;g.cuts=data.cuts;g.escapes=data.escapes;
  }
  function snapshot() {
    return {version:1,level:g.level,seed:q.seed,index:q.restored,
      visited:[...g.visited].reduce((n,i)=>n|bit(i),0),papers:q.papers,
      ms:Math.round(g.time*1000),cuts:g.cuts,escapes:g.escapes,misses:q.misses,
      calls:q.calls,assisted:q.assisted};
  }
  function charged(){
    g.cycle=createCycle(g.time,g.cfg,random);
    g.cycle.cut+=1.86;
    g.cycle.at+=1.86;
    g.power=energy(g.cycle,g.time);
    g.energy=1;g.danger=Infinity;
    q.charge=1;q.quiet=false;q.lure=null;
  }
  function current(){
    const n=g.room?.index;
    return !g.end&&n&&required(q)===n?q.puzzles[stations.indexOf(n)]:null;
  }
  function touch(i,sign) {
    const p=current();
    return !!p&&switchAt(p,i,sign);
  }
  function restore(){const p=current();if(p)reset(p);}
  function help() {
    const p=current();
    if(!p||test(p))return null;
    q.assisted=true;
    return hint(p);
  }
  function verify() {
    const p=current();
    if(!p)return false;
    if(!test(p)){
      q.misses++;
      emit('reject',g);
      return false;
    }
    q.done|=stageBit(p.station);
    q.restored=p.station;
    charged();emit('pass',g,p.station);
    return true;
  }
  function inspect(){
    const n=g.room?.index;
    if(g.end||!clippings.includes(n)||read(q,n))return false;
    q.papers|=clipBit(n);
    emit('paper',g,n);
    return true;
  }
  function transmit() {
    if(g.end||g.room?.index!==10||!mayExit(g)||q.signal)return false;
    q.signal=true;
    charged();
    emit('transmit',g);
    return true;
  }
  function whistle(){
    if(!call(g))return false;
    emit('whistle',g);
    return true;
  }
  function tiptoe(){
    if(g.end||!g.power.dark||g.room)return false;
    q.quiet=!q.quiet;
    emit('tiptoe',g);
    return true;
  }
  function afterMove(dt) {
    if(g.room){
      q.beacon.x=g.room.left?5.41:9.59;
      q.beacon.z=g.room.z+2;
    }
    if(!g.power.dark||g.room)q.quiet=false;
    chase(g,dt,rooms,emit);
  }
  function gate(atExit) {
    if(!atExit){q.blocked=false;return;}
    if(mayExit(g)){g.end='clear';return;}
    if(!q.blocked){q.blocked=true;emit('blocked',g);}
  }
  const pace=()=>q.quiet?.965:2.51+.87*Math.min(1,g.energy*1.3);
  return {charged,disperse:()=>spawn(g,random),afterMove,pace,gate,backtrack:()=>backtrack(g,rooms),
    snapshot,current,touch,restore,help,verify,inspect,transmit,whistle,tiptoe};
}
