// Service-side checks run only on a completed attempt. No camera history,
// input recording or client-supplied score is needed in the private rankings.
import {HZ,LEVELS,WALK,DASH,REACH,MECHANISM,randomStream} from '../../../sector-11/sim/tuning.js';
import {buildMap} from '../../../sector-11/world/map.js';

const world=buildMap();
const sites=new Map(world.sites.map(q=>[q.id,q]));
const exit=world.sites.find(q=>q.type==='exit');
const groups=Array.from({length:5},(_,k)=>world.sites.filter(q=>q.type==='shard'&&q.group===k));
const integer=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
export const modes=Object.keys(LEVELS);
export const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
export const seedOK=x=>integer(x,4294967295);
export const ticksToSeconds=x=>x/HZ;
export const activeLength=12*60*60*1000;
const notes=world.sites.filter(q=>q.type==='record').length;

export function candidates(seed,level){
  const random=randomStream(seed^0x34d278af);
  return new Set(groups.map(group=>{
    const weights=group.map(q=>level==='nightmare'?4**q.risk:level==='easy'?.45**q.risk:1);
    let d=random()*weights.reduce((a,b)=>a+b,0),i=0;
    while(i+1<group.length&&(d-=weights[i])>=0)i++;
    return group[i].id;
  }));
}
export function profileName(name){
  if(typeof name!=='string')return null;
  // Never accept markup, line breaks, terminal or bidi control characters.
  if(/[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(name))return null;
  const normalized=name.normalize('NFC').trim();
  if([...normalized].length>32)return null;
  return normalized;
}
export function proof(attempt,elapsed,level,seed){
  const {outcome,ticks,marks,pieces,records,rooms}=attempt;
  if(!modes.includes(level)||!seedOK(seed)||elapsed<0||elapsed>activeLength)return false;
  if(!integer(pieces,5)||!integer(records,notes)||!integer(rooms,world.rooms.length))return false;
  if(!integer(ticks,HZ*activeLength/1000)||ticks>HZ*(elapsed/1000+5))return false;
  if(outcome!=='escape')return outcome==='abandon'||(outcome==='caught'&&ticks>0);
  if(rooms<6||pieces!==5||!Array.isArray(marks)||marks.length!==12||profileName(attempt.name)===null)return false;
  const expected=candidates(seed,level);
  const seen=new Set();
  let shards=0,turns=0,last=world.spawn,t=0,total=0;
  for(const pair of [...marks,[ticks,exit.id]]){
    if(!Array.isArray(pair)||pair.length!==2||!integer(pair[0],ticks)||pair[0]<t)return false;
    const [tick,id]=pair;
    const site=sites.get(id);
    if(!site||site.type!=='dial'&&seen.has(id))return false;
    // Check each leg against a best-case straight line, allowing for the
    // permitted reach at both ends. Collision and acceleration only add time.
    const reach=(last===world.spawn?0:REACH.use)+(site===exit?REACH.exit:REACH.use);
    const gap=Math.max(0,Math.hypot(last.x-site.x,last.z-site.z)-reach-.16);
    if(gap>DASH*((tick-t+1)/HZ))return false;
    total+=gap;
    switch(site.type){
      case 'shard':
        if(!expected.delete(id)||site.group===4&&!seen.has('winch'))return false;
        shards++;break;
      case 'key':break;
      case 'gear':if(!seen.has('abbotKey'))return false;break;
      case 'lever':if(!seen.has('cog'))return false;break;
      case 'altar':if(shards!==5||!seen.has('winch'))return false;break;
      case 'dial':
        if(!seen.has('altar')||turns&&tick-t<Math.ceil(MECHANISM.click*HZ))return false;
        turns++;break;
      case 'exit':if(turns!==3||tick!==ticks)return false;break;
      default:return false;
    }
    seen.add(id);last=site;t=tick;
  }
  const {dash,recovery}=LEVELS[level],span=t/HZ,cycle=dash+recovery;
  const running=Math.floor(span/cycle)*dash+Math.min(dash,span%cycle);
  return expected.size===0&&total<=WALK*span+(DASH-WALK)*running+1;
}

const DAY=86400000,offset=9*3600000;
export const periods=['all','month','week','day'];
export function from(period,now){
  const local=now+offset;
  const day=Math.floor(local/DAY)*DAY-offset;
  const d=new Date(local);
  if(period==='day')return day;
  if(period==='week')return day-(d.getUTCDay()+6)%7*DAY;
  if(period==='month')return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)-offset;
  return 0;
}
