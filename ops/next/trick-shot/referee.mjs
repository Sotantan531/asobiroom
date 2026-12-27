// Shared by the authenticated DEV room and the browser. Measurements are
// self-reported by Cannon clients. Validate bounds, actor, order and score
// here without loading a physics engine or sending frame data to the room.
export const crewMode='studio-crew';
export const missing=9999;
const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const coordinates=(x,y)=>(x===missing&&y===missing)||(int(x,-9998,9998)&&int(y,-9998,9998));
export function validThrow(o){
  if(!o||Object.keys(o).sort().join()!=='ax,ay,bx,by,d,h,n,p,x,z'||!int(o.n,0,11))return false;
  if(!Number.isFinite(o.x)||!Number.isFinite(o.z)||Math.abs(Math.hypot(o.x,o.z)-1)>.00001||
      !Number.isFinite(o.p)||o.p<18||o.p>230)return false;
  if(!coordinates(o.ax,o.ay)||!coordinates(o.bx,o.by))return false;
  if(o.ax===missing&&o.bx!==missing)return false;
  return int(o.h,0,2)&&int(o.d,0,20000)&&(!o.h||o.d<=190&&o.bx!==missing);
}
export function stages(seed){
  if(!int(seed,1,2147483647))throw Error('Unknown route');
  // Start in an accessible room, add elevation, finish with an obstacle.
  let state=seed;
  const pick=list=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return list[(state>>>8)%list.length];
  };
  return [pick([0,3,6]),pick([10,11,13,14,28,29]),pick([16,17,19,20,22,23,25,26])];
}
export const radius=id=>[154,99,71][id%3];
export function points(id,m){
  const gap=radius(id);
  const ring=(x,y)=>Math.max(0,Math.min(200,Math.round(200*(3-Math.hypot(x,y)/gap)/2)));
  const near=Math.max(0,Math.min(200,225-Math.round(m.d/2)));
  return [ring(m.ax,m.ay),ring(m.bx,m.by),near,[0,120,400][m.h]];
}
export const sum=arr=>arr.reduce((a,b)=>a+b,0);
export function tally(course,slots,log){
  const table=course.map(()=>({scores:[0,0,0,0],owners:[null,null,null,null],rows:[]}));
  for(const {index,move} of log){
    const r=Math.floor(move.n/slots),row=table[r];
    const gained=points(course[r],move);
    gained.forEach((value,i)=>{
      if(value>row.scores[i]){row.scores[i]=value;row.owners[i]=index;}
    });
    row.rows.push({index,move,gained});
  }
  return {table,score:sum(table.map(row=>sum(row.scores)))};
}
// Slot numbers never change during a match. A disconnected seat may come
// back. Skip only after an explicit exit or a host removal.
export const actor=(slot,count)=>(slot+Math.floor(slot/count))%count;
export function cursor(log,count,absent=[],length=3){
  let n=log.length?log.at(-1).move.n+1:0;
  while(n<count*length&&absent.includes(actor(n,count)))n++;
  return n;
}
export function studioRoom(next,sender,msg){
  const {mode,players,log,seed}=next;
  const count=players.length;
  if(mode!==crewMode||!int(count,2,4)||log.length>count*3||!int(seed,1,2147483647))return false;
  if(!players.some(p=>p.index===sender&&!p.out))return false;
  const n=cursor(log,count,players.filter(p=>p.out).map(p=>p.index));
  if(msg.type==='move')return n<count*3&&actor(n,count)===sender&&msg.move?.n===n&&validThrow(msg.move);
  return msg.type==='post'&&n===count*3&&msg.score===tally(stages(seed),count,log).score;
}
