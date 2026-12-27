import {Throw} from '/dev/refresh/labs/trick-shot-room/tape.js';
import {STAGE_SPEC} from '/dev/refresh/hanger-toss/stages.js?v=20261220';

export const archiveKey='asobiroom.dev.trick-shot.footage.v1';
const status=['miss','detach','rack','clear'];
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const num=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const ensure=ok=>{if(!ok)throw Error('Unknown film format');};
const fields=(v,names)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(' ')===names;
// Store the actual Float32 samples, not a recipe re-run on a future engine.
// The special closest pose remains Float64, just like the live recorder.
export function encode(film,gate=null,at=Date.now()){
  const {level,target,heading,power,shot,time,duration,obstacle,catchAt,type}=film;
  const {dx,dy,dz,dist}=film.closest;
  const bytes=new Uint8Array(film.data.buffer,film.data.byteOffset,film.count*36);
  let str='';
  for(let i=0;i<bytes.length;i+=4096)str+=String.fromCharCode(...bytes.subarray(i,i+4096));
  return {v:1,at,gate,level,target,heading,power,shot,time,duration,obstacle:!!obstacle,
    catchAt:catchAt??null,type,closest:{dx,dy,dz,dist},focus:Array.from(film.focus),data:btoa(str)};
}
function pose(x,i){
  const q=Math.hypot(x[i+4],x[i+5],x[i+6],x[i+7]);
  return num(q,.998,1.002)&&num(x[i],0,6.02)&&num(x[i+1],-12,12)&&num(x[i+2],-2,15)&&
    num(x[i+3],-12,13)&&num(x[i+8],-2,2);
}
export function decode(item){
  ensure(fields(item,'at catchAt closest data duration focus gate heading level obstacle power shot target time type v'));
  const {v,at,gate,level,target,heading,power,shot,time,duration,obstacle,catchAt,type,closest,focus,data}=item;
  ensure(v===1&&int(at,0,8640000000000000)&&int(level,1,10)&&int(target,0,level===9?2:0)&&
    (gate===null||int(gate,0,29)&&Math.floor(gate/3)+1===level&&target===0));
  ensure(Array.isArray(heading)&&heading.length===2&&heading.every(Number.isFinite)&&
    Math.abs(Math.hypot(...heading)-1)<.000011&&num(power,18,230)&&int(shot,1,1e7)&&status.includes(type));
  ensure(num(duration,.00001,6.02)&&num(time,0,duration)&&typeof obstacle==='boolean'&&
    (catchAt===null||num(catchAt,0,duration)));
  ensure(fields(closest,'dist dx dy dz')&&Object.values(closest).every(v=>num(v,-30,30))&&
    Math.abs(closest.dist-Math.hypot(closest.dx,closest.dy,closest.dz))<.00001);
  ensure(Array.isArray(focus)&&focus.length===9&&focus.every(Number.isFinite)&&pose(focus,0)&&focus[0]===time);
  ensure(typeof data==='string'&&data.length<=34656&&data.length%48===0);
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  const values=new Float32Array(bytes.buffer),count=values.length/9;
  ensure(int(count,2,722)&&values[0]===0&&Math.abs(values[(count-1)*9]-duration)<.00001);
  for(let i=0;i<values.length;i+=9){
    ensure(pose(values,i));
    if(i)ensure(num(values[i]-values[i-9],0,.00834));
  }
  const [,y,z]=STAGE_SPEC[level].targets[target];
  const rod={x:values[8],y:1.52+y,z,r:.013,half:.59};
  return Object.assign(Object.create(Throw.prototype),{level,target,heading,power,shot,time,duration,
    obstacle,type,closest,focus:Float64Array.from(focus),data:values,count,rod,success:type==='rack'||type==='clear',
    catchAt:catchAt??undefined,at,gate});
}
const identity=film=>[film.level,film.target,film.heading,film.power,film.shot,film.time,film.duration,film.type].join('|');
export function vault(access=()=>localStorage){
  let films=[],snapshot,warning='';
  function load(){
    if(warning)return;
    try{
      const raw=access().getItem(archiveKey);
      if(raw===snapshot)return;
      if(raw===null){films=[];snapshot=null;return;}
      ensure(raw.length<320000);
      const data=JSON.parse(raw);
      ensure(fields(data,'films v')&&data.v===1&&Array.isArray(data.films)&&data.films.length<=8);
      films=data.films.map(item=>({item,film:decode(item)}));
      snapshot=raw;
    }catch{warning='保存済みの映像を保護しました。新しい映像はこのタブだけに残ります。';}
  }
  function persist(next){
    if(!warning){
      try{
        if(access().getItem(archiveKey)!==snapshot){
          load();return '別のタブの更新を反映しました。内容を確認してください。';
        }
        const raw=JSON.stringify({v:1,films:next.map(row=>row.item)});
        access().setItem(archiveKey,raw);snapshot=raw;
      }catch{warning='保存できないため、このタブだけに映像が残ります。';}
    }
    films=next;
    return warning;
  }
  function find(film){return films.findIndex(row=>identity(row.film)===identity(film));}
  function pin(film,gate=null){
    if(find(film)>=0)return '同じ一投をすでに保存しています。';
    if(films.length>=8)return '保存は8本までです。保管庫で空きを作ってください。';
    try{
      const item=encode(film,gate),copy=decode(item);
      return persist([{item,film:copy},...films])||'投球を保管庫に保存しました。';
    }catch{return 'この投球は保存できません。';}
  }
  function remove(film){
    const index=films.findIndex(row=>row.film===film);
    if(index<0)return '保存内容が変わりました。もう一度確認してください。';
    return persist(films.filter((_,i)=>i!==index))||'この一投を削除しました。';
  }
  load();
  return {pin,remove,find,load,get warning(){return warning;},get list(){return films.map(row=>row.film);}};
}
