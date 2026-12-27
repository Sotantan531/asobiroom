import {pack,restore,glory,epilogue} from './journey.js';
import {items} from './relics.js';
export const key='asobiroom.dev.dungeon-jackpot.abyss.v1';
const prefs='asobiroom.dev.dungeon-jackpot.settings.v1';
export const titles=[
  ['stone','逆さの階段','守護者を1体倒す',s=>s.guardians>0],
  ['echo','返しの達人','一度の旅で8回構えを崩す',s=>s.breaks>=8],
  ['flame','夜を駆ける','BURSTが2階以上続く',s=>s.log.some((x,i)=>x.fever&&s.log[i-1]?.fever)],
  ['steel','研ぎ師','装備をⅢまで鍛える',s=>s.bag.includes(3)],
  ['oath','一筋の誓い','3か所同じ紋の装備で守護者を倒す',
    s=>s.log.some(row=>row.kind==='boss'&&row.turns.at(-1)?.enemy===0&&row.kit.every(id=>id>=0&&id%6===row.kit[0]%6))],
  ['light','空の色','灯を3つ救って登頂',s=>s.won&&s.spirits.length===3],
  ['night','夜明けの番人','奈落で登頂',s=>s.won&&s.trial],
  ['frost','凍る時','全能力10以上のフリーズを引く',s=>s.log.some(x=>x.freeze)]
];
const fresh=()=>({v:1,active:null,runs:[],best:[0,0],finished:0,ascended:0,discovered:{},trophies:{},stories:{}});
const integer=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const validShape=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&
  Object.keys(x).length===k.length&&k.every(i=>Object.hasOwn(x,i));
const awarded=(list,keys)=>list&&typeof list==='object'&&!Array.isArray(list)&&
  Object.entries(list).every(([key,at])=>integer(at,8640000000000000)&&keys.includes(key));
function validate(data){
  if(!validShape(data,Object.keys(fresh()))||data.v!==1||!integer(data.finished)||
    !integer(data.ascended,data.finished)||!Array.isArray(data.runs)||data.runs.length!==Math.min(8,data.finished)||
    !Array.isArray(data.best)||data.best.length!==2||!data.best.every(x=>integer(x,99999))||
    !awarded(data.discovered,items.map((_,i)=>String(i)))||!awarded(data.stories,['0','1','2','3','4'])||
    !awarded(data.trophies,titles.map(row=>row[0])))throw Error('Unknown chronicle');
  if(data.active!==null&&restore(data.active).phase==='ending')throw Error('Finished run');
  for(const row of data.runs){
    if(!validShape(row,['game','date','points','ending'])||!integer(row.date,8640000000000000))throw Error('Unknown result');
    const s=restore(row.game);
    if(s.phase!=='ending'||glory(s)!==row.points||epilogue(s)!==row.ending||data.best[s.trial]<row.points)
      throw Error('Result mismatch');
  }
  return data;
}
// Keep old or competing archives intact. Keep playing in memory if quota or
// read access is denied. A competing tab forces a reload of the new position.
export function journal(area=()=>localStorage){
  let data=fresh(),last,temporary='';
  function read(){
    if(temporary)return;
    try{
      const raw=area().getItem(key);
      if(raw===last)return;
      if(raw?.length>90000)throw Error('Unknown journal');
      data=raw===null?fresh():validate(JSON.parse(raw));last=raw;
    }catch{temporary='元の記録をそのまま保護し、今のタブだけで遊びます。';}
  }
  function save(s){
    const game=pack(s),date=Date.now(),end=s.phase==='ending';
    const previous=data.active;
    if(!previous&&game.actions.length)return false;
    if(previous&&(previous.seed!==game.seed||previous.order!==game.order||previous.trial!==game.trial||
      previous.actions.length+1!==game.actions.length||
      !previous.actions.every((step,i)=>step.length===game.actions[i].length&&step.every((n,j)=>n===game.actions[i][j]))))return false;
    const next={...data,active:end?null:game,discovered:{...data.discovered}};
    s.bag.forEach((r,id)=>{if(r)next.discovered[id]??=date;});
    if(end){
      next.stories={...data.stories};next.stories[epilogue(s)]??=date;
      next.trophies={...data.trophies};
      for(const [id,,,test] of titles)if(test(s))next.trophies[id]??=date;
      const points=glory(s);
      next.runs=[{game,points,date,ending:epilogue(s)},...data.runs].slice(0,8);
      next.best=data.best.slice();next.best[s.trial]=Math.max(next.best[s.trial],points);
      next.finished++;next.ascended+=Number(s.won);
    }
    if(!temporary){
      try{
        if(area().getItem(key)!==last){read();return false;}
        const raw=JSON.stringify(next);
        area().setItem(key,raw);last=raw;
      }catch{temporary='空き容量不足か保存制限のため、今のタブだけで遊びます。';}
    }
    data=next;return true;
  }
  read();
  return {read,save,get warning(){return temporary;},get data(){return data;}};
}
export function preferences(area=()=>localStorage){
  const settings={v:1,quality:0,pace:0,cam:0,calm:Number(matchMedia('(prefers-reduced-motion: reduce)').matches)};
  let prev,locked=false;
  try{
    prev=area().getItem(prefs);
    if(prev!==null){
      const v=JSON.parse(prev);
      if(!validShape(v,Object.keys(settings))||v.v!==1||!integer(v.quality,4)||
        !integer(v.pace,2)||!integer(v.cam,2)||!integer(v.calm,1))throw Error('Unknown tower settings');
      Object.assign(settings,v);
    }
  }catch{locked=true;}
  return {settings,save(){
    if(locked)return false;
    try{
      if(area().getItem(prefs)!==prev)return false;
      const raw=JSON.stringify(settings);
      area().setItem(prefs,raw);prev=raw;return true;
    }catch{return false;}
  }};
}
