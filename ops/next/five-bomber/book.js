import {make,record,replay,int,crew,duel} from './rail.js';

export const key='asobiroom:five-bomber:constellation:1';
const empty=()=>({v:1,stars:Array(100).fill(0),plays:Array(100).fill(0),
  favorite:[],recent:[],arrivals:0,paint:0,otherBest:null});
const validId=x=>typeof x==='string'&&/^[a-f0-9]{20}$/.test(x);
export function id(){
  return Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>n.toString(16).padStart(2,'0')).join('');
}
export const total=data=>data.stars.reduce((a,b)=>a+b,0);
export const paints=[
  ['夜行の青',0,'#154880','#4db8ec'],['柘榴の赤',3,'#9c2636','#ff9772'],
  ['水鏡の緑',12,'#096055','#63e4bf'],['紫水晶',30,'#543093','#d89cff'],
  ['月の真鍮',80,'#7a3911','#ffca51'],['白鳥の銀',180,'#69809c','#f0f8ff'],
  ['星を結ぶ者',300,'#302254','#ffdc88']
];
const some=(a,len,f)=>Array.isArray(a)&&a.length===len&&a.every(f);
const ids=a=>Array.isArray(a)&&a.length<=100&&new Set(a).size===a.length&&a.every(x=>int(x,0,99));
export const fold=(r,code,at,seats=1)=>({code,at,seats,tape:record(r),path:r.spec.ids,points:r.points});
export function unfold(s){
  try{
    if(!s||!validId(s.code)||!int(s.at,1,8640000000000000)||!int(s.seats,1,5)||
      !ids(s.path)||s.tape?.v!==1||Object.keys(s.tape).sort().join(',')!=='m,seed,turns,v')return null;
    const spec=make(s.tape.m,s.tape.seed,s.path);
    if(spec.ids.join()!==s.path.join())return null;
    const r=replay(spec,s.tape.turns);
    return r?.points===s.points?r:null;
  }catch{return null;}
}
export function valid(data){
  return !!data&&data.v===1&&some(data.stars,100,n=>int(n,0,3))&&
    some(data.plays,100,n=>int(n,0,1e8))&&int(data.arrivals,0,1e8)&&
    ids(data.favorite)&&int(data.paint,0,paints.length-1)&&paints[data.paint][1]<=total(data)&&
    (data.otherBest===null||(int(data.otherBest,0,300)&&data.otherBest%10===0))&&
    Array.isArray(data.recent)&&data.recent.length===Math.min(data.arrivals,24)&&
    new Set(data.recent.map(row=>row?.code)).size===data.recent.length&&
    data.recent.every(s=>unfold(s)?.done===true&&s.tape.m!=='rail-school');
}
export function read(){
  try{
    const raw=localStorage.getItem(key);
    if(raw===null)return empty();
    if(raw.length>51200)return null;
    const data=JSON.parse(raw);
    if(valid(data))return data;
  }catch{}
  return null;
}
export function save(change){
  const write=()=>{
    try{
      const data=read();
      if(!data)return null;
      const did=change(data);
      if(did===false||!valid(data))return null;
      const next=JSON.stringify(data);
      if(next.length>51200)return null;
      localStorage.setItem(key,next);
      return data;
    }catch{return null;}
  };
  return navigator.locks?.request?navigator.locks.request(key,write).catch(()=>null):Promise.resolve(write());
}
export function baseline(){return read()||empty();}
export function arrive(r,code,seats){
  return save(d=>{
    if(!validId(code)||!r.done||d.recent.some(x=>x.code===code)||r.spec.mode==='rail-school')return false;
    const live=[crew,duel,'rail-local'].includes(r.spec.mode);
    for(const {q,stars} of r.tickets){
      d.plays[q]++;
      if(!live)d.stars[q]=Math.max(stars,d.stars[q]);
    }
    d.arrivals++;
    d.recent=[fold(r,code,Date.now(),seats),...d.recent].slice(0,24);
  });
}
export function favorite(q){
  if(!int(q,0,99))return Promise.resolve(null);
  return save(d=>{
    d.favorite=d.favorite.includes(q)?d.favorite.filter(i=>i!==q):[q,...d.favorite];
  });
}
const raceKey='asobiroom:five-bomber:race:1';
function usable(item){
  return item?.v===1&&unfold(item.entry)&&int(item.finishBy,1,8640000000000000)&&
    int(item.index,0,4)&&int(item.turn,1,1e12)&&item.entry.tape.m===duel&&
    item.finishBy<=item.entry.at+60000;
}
export function remember(r,index,turn,code,finishBy){
  try{
    const raw=sessionStorage.getItem(raceKey);
    if(raw!==null&&(raw.length>8192||!usable(JSON.parse(raw))))return;
    const packet={v:1,entry:fold(r,code,Date.now()),index,turn,finishBy};
    if(usable(packet))sessionStorage.setItem(raceKey,JSON.stringify(packet));
  }catch{}
}
export function resume(seed,index,turn){
  try{
    const raw=sessionStorage.getItem(raceKey);
    if(!raw||raw.length>8192)return null;
    const packet=JSON.parse(raw);
    if(usable(packet)&&packet.index===index&&packet.turn===turn&&packet.entry.tape.seed===seed&&
      Date.now()-packet.entry.at<30*60000)return packet;
  }catch{}
  return null;
}
