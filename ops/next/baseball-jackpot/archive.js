import {medals,awards} from './medals.js';
import {pack,restore,evaluate} from './season.js';

export const key='asobiroom.dev.baseball-jackpot.pennant.v1';
const fresh=()=>({v:1,active:null,archive:[],best:null,played:0,medals:{}});
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const shape=s=>s&&nat(s.rank)&&s.rank>=1&&s.rank<=8&&
  [s.points,s.hits,s.homers,s.total,s.against,s.wins].every(nat);
function check(data){
  if(!data||data.v!==1||!nat(data.played)||!Array.isArray(data.archive)||data.archive.length>8||
     data.archive.length>data.played||data.best!==null&&!shape(data.best))throw Error('Tournament archive');
  if(!data.medals||typeof data.medals!=='object'||Array.isArray(data.medals)||
    Object.entries(data.medals).some(([id,at])=>!medals.some(m=>m[0]===id)||!nat(at)))throw Error('Unknown medal');
  if(data.active!==null&&restore(data.active).stage==='podium')throw Error('Finished run');
  for(const row of data.archive){
    if(!nat(row.date)||!shape(row))throw Error('Unknown archive');
    const game=restore(row.game);
    const rating=evaluate(game);
    if(game.stage!=='podium'||Object.entries(rating).some(([name,v])=>row[name]!==v))throw Error('Unknown result');
  }
  return data;
}
export function archive(area=()=>localStorage){
  let data=fresh(),seen,temporary='';
  function read(){
    if(temporary)return;
    try{
      const found=area().getItem(key);
      if(found===seen)return;
      data=found===null?fresh():check(JSON.parse(found));
      seen=found;
    }catch{
      temporary='元の記録を保護し、このタブの中だけで続行します。';
    }
  }
  function save(s){
    const record=JSON.parse(JSON.stringify(pack(s))),end=s.stage==='podium';
    let next={...data,active:record};
    if(end){
      const score=evaluate(s);
      const row={date:Date.now(),game:record,...score};
      const earned={...data.medals};
      for(const id of awards(s))earned[id]??=row.date;
      next={v:1,active:null,medals:earned,archive:[row,...data.archive].slice(0,8),
        played:data.played+1,best:!data.best||score.points>data.best.points?score:data.best};
    }
    if(!temporary){
      try{
        if(area().getItem(key)!==seen){
          read();
          return false;
        }
        const text=JSON.stringify(next);
        area().setItem(key,text);
        seen=text;
      }catch{temporary='空き容量が足りないか、保存が制限されています。このタブの中だけで続行します。';}
    }
    data=next;
    return true;
  }
  read();
  return {read,save,get data(){return data;},get warning(){return temporary;}};
}
