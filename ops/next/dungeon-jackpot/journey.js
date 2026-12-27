import {maxHP,enemyRoute} from '/dev/refresh/labs/dungeon-jackpot/adventure.js';
import {mapFor,reachable,rollFloor,region,wisps} from './labyrinth.js';
import {suit,items,orders,validKit,options,collect,affordable,brew} from './relics.js';
import {engage,allowed,resolve} from './duelist.js';
const integer=(n,a,b)=>Number.isSafeInteger(n)&&a<=n&&n<=b;
export const trials=['薄明','奈落'];
export function begin(seed,order,trial=0){
  if(!integer(seed,1,2147483647)||!integer(order,0,orders.length-1)||!integer(trial,0,1))throw Error('Unknown tower');
  const [, , ,stats,kit]=orders[order];
  const s={
    seed,order,trial,index:0,phase:'route',actions:[],map:mapFor(seed),path:[],log:[],spirits:[],
    choice:null,draw:null,duel:null,equipment:[],bag:items.map(()=>0),stats:stats.slice(),
    hp:45,gold:24,potions:2,power:0,defeated:0,criticals:0,guardians:0,breaks:0,
    won:false,fever:false,chain:0
  };
  for(const id of kit)if(id>=0)s.bag[id]=1;
  suit(s,kit);s.hp=maxHP(s);
  return s;
}
export const spiritPrice=s=>15+10*region(s.index);
export const spiritHP=s=>Math.ceil(maxHP(s)*.16);
export const canRelease=(s,id)=>id===0?s.gold>=spiritPrice(s):id===1?!!s.potions:id===2?s.hp>spiritHP(s):id===3;

function seal(s){
  if(s.phase!=='verdict')return;
  if(s.hp&&s.choice.spirit){s.phase='rescue';return;}
  next(s);
}
function next(s){
  const log=s.log.at(-1);
  log.hp=s.hp;log.max=maxHP(s);
  if(!s.hp||s.index===11){s.won=!!s.hp;s.phase='ending';}
  else s.phase='verdict';
}
// One short integer tuple per decision. No user-controlled prizes, stats,
// route descriptions or enemy states are persisted. Replaying revalidates
// each action against the original, versioned rules.
export function act(s,a){
  if(!Array.isArray(a)||a.length<1||a.length>5||!a.every(Number.isSafeInteger)||s.phase==='ending')return false;
  const id=a[0],name=s.phase;
  let move=null;
  if(name==='route'){
    if(a.length!==1||!reachable(s).includes(id))return false;
    s.choice=s.map[s.index][id];s.path.push(id);
    s.phase='ready';
  }else if(name==='ready'){
    if(a.length!==1||id!==0)return false;
    rollFloor(s);
    s.phase='supply';
  }else if(name==='supply'){
    const kit=a.slice(1);
    if(!integer(id,0,1)||!validKit(s,kit)||id&&(!s.potions||s.hp>=maxHP(s)))return false;
    if(id){s.hp+=brew(s);s.potions--;}
    suit(s,kit);
    const log=s.log.at(-1);log.kit=kit.slice();log.potion=!!id;
    if(enemyRoute(s.choice.kind))engage(s);
    else{s.phase='loot';log.event='探索';}
  }else if(name==='duel'){
    if(a.length!==1||!allowed(s,id))return false;
    move=resolve(s,id);seal(s);
  }else if(name==='loot'){
    if(a.length!==1||!integer(id,0,4))return false;
    const opt=options(s)[id];
    if(!affordable(s,opt))return false;
    const log=s.log.at(-1);
    const title=log.event==='探索'?'':log.event+'。';
    log.event=title+collect(s,opt);
    s.phase='verdict';seal(s);
  }else if(name==='rescue'){
    if(a.length!==1||!canRelease(s,id))return false;
    if(id!==3){
      const i=region(s.index);
      if(id===0)s.gold-=spiritPrice(s);
      if(id===1)s.potions--;
      if(id===2)s.hp-=spiritHP(s);
      s.spirits.push(i);s.stats[0]+=4;s.hp+=8;
      s.log.at(-1).event+='。'+wisps[i][0]+'を救出';
    }
    next(s);
  }else if(name==='verdict'){
    if(a.length!==1||id!==0||s.index>=11||!s.hp)return false;
    s.index++;s.choice=s.draw=s.duel=null;s.phase='route';
  }else return false;
  s.actions.push(a.slice());
  return {name,move};
}
export const pack=s=>({v:1,seed:s.seed,order:s.order,trial:s.trial,actions:s.actions.map(a=>a.slice())});
export function restore(run,length=run?.actions?.length){
  if(run?.v!==1||!Array.isArray(run.actions)||run.actions.length>312||!integer(length,0,run.actions.length)||
    Object.keys(run).length!==5||!integer(run.trial,0,1))throw Error('Unknown replay');
  const s=begin(run.seed,run.order,run.trial);
  for(let i=0;i<length;i++)if(!act(s,run.actions[i]))throw Error('Invalid replay');
  return s;
}
export function glory(s){
  return (s.index+1)*(s.trial?200:100)+s.guardians*360+s.defeated*76+s.breaks*30+s.spirits.length*200+
    (s.won?1800+s.hp+s.gold:0);
}
export function result(s){
  return {mode:'abyss',label:'逆さの塔・'+trials[s.trial],seed:s.seed,params:{order:s.order,trial:s.trial,rules:1},score:glory(s),unit:'pt',won:s.won,
    highlight:s.won&&s.spirits.length===3};
}
export function target(v){
  if(v?.mode!=='abyss'||v.params?.rules!==1||!integer(v.params.trial,0,1)||!integer(v.params.order,0,2)||!integer(v.seed,1,2147483647)||!integer(v.score,0,99999))return null;
  return {order:v.params.order,trial:v.params.trial,seed:v.seed,score:v.score};
}
export const endings=[
  ['消えない足跡','小さな火が足跡に宿った。記録から分岐を選び、次は違う道を歩いてみよう。'],
  ['ひとりの夜明け','魔竜は眠りにつき、塔から階段が伸びた。灯の精たちはまだ、扉の向こうで待っている。'],
  ['朝焼けの灯','帰り道を照らす一筋の光。ふたりで初めて見る朝は、夕日の色をしていた。'],
  ['ふたつの約束','再び登ると約束した。いつか、まだ眠る最後の灯と朝日を見るために。'],
  ['三つの灯と青空','ミナが星に名を刻み、ロウが針を進める。リリの夢は本当の空になって、逆さの塔を包んだ。']
];
export const epilogue=s=>s.won?1+s.spirits.length:0;
