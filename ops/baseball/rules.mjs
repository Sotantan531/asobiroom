// No profile data, free text or ranking writes. A pitch proceeds only
// after both seats have independently agreed on the previous scoreboard.
export const rule=(game,mode)=>game==='homerun-impact'&&mode==='inning-duel';
export const roll=()=>crypto.getRandomValues(new Uint32Array(1))[0];
export const validToken=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
export async function digest(value){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const bounds={a:999,b:999,c:999,d:999,i:1,o:3,r:7,s:2,w:3,end:1,bat:88};
const speeds=[[145,162],[101,121],[125,144],[128,143],[135,150],[109,129],[88,113]];
const fields=(m,keys)=>Object.keys(m).every(key=>key==='n'||key==='k'||keys.includes(key));

// Mutate only a copy of the room, after verifying seat and pitch order.
export function record(next,index,m){
  if(!m||Array.isArray(m)||!int(m.n,0,20000)||m.n!==next.pitch||next.last?.end)return false;
  const bat=next.last?.i||0;
  if(m.k===1&&next.step===0&&index!==bat){
    if(!fields(m,['kind','col','row','px','py','shift','speed','target'])||
       !int(m.kind,0,6)||!int(m.speed,...speeds[m.kind])||!int(m.shift,0,1)||!int(m.target,0,4)||
       !int(m.px,-730,730)||!int(m.py,310,1740)||!int(m.col,0,4)||!int(m.row,0,4))return false;
    next.step=1;
  }else if(m.k===2&&next.step===1&&index===bat){
    if(!fields(m,m.play?['play','x','y','t','h','heavy']:['play'])||!int(m.play,0,1))return false;
    if(m.play&&(!int(m.t,-1750,1750)||!int(m.x,-8500,8500)||!int(m.y,2500,19500)||
       !int(m.heavy,0,1)||![1,-1].includes(m.h)))return false;
    next.step=2;
  }else if(m.k===3&&next.step===2){
    const keys=Object.keys(bounds);
    if(!fields(m,keys)||!keys.every(k=>int(m[k],0,bounds[k]))||m.bat%10>8||m.i<bat)return false;
    const prev=next.last||{a:0,b:0,c:0,d:0};
    if(!int(m.a-prev.a,0,bat?0:4)||!int(m.b-prev.b,0,bat?4:0)||
       !int(m.c-prev.c,0,bat?0:1)||!int(m.d-prev.d,0,bat?1:0))return false;
    if(m.end&&!(m.o===3&&(bat||m.b>m.a)||bat&&m.b>m.a))return false;
    if(next.first){
      if(next.first.index===index||!keys.every(k=>next.first.m[k]===m[k]))return false;
      next.first=null;next.last=m;next.pitch++;next.step=0;
    }else next.first={index,m};
  }else return false;
  return true;
}
