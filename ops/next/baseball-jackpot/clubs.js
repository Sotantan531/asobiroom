import {drills,TRAINING,odds,skill} from '/dev/refresh/labs/baseball-jackpot/league.js';
import {statDraw} from '/dev/refresh/labs/life-jackpot/spins.js';
import {FREEZE_RATE} from '/dev/refresh/labs/life-jackpot/catalog.js';

export {TRAINING,skill};
export const teams=[
  ['青波フローツ','青波','#0070ad','#83f9ff','つながる打線'],
  ['鉄塔ハンマーズ','鉄塔','#a83944','#ffb374','長打と速球'],
  ['白砂スプリンツ','白砂','#006c64','#8df3a5','足と外野守備'],
  ['星見オウルズ','星見','#693899','#e3a6ff','緩急と好守'],
  ['水車カワセミ','水車','#2052b4','#81eafa','巧打と機動力'],
  ['火山アッシュズ','火山','#9d3725','#ffbb73','豪腕と強肩'],
  ['港町パイロッツ','港町','#394253','#ffce64','主軸の勝負強さ'],
  ['銀嶺フォックス','銀嶺','#943b6f','#ffd0ea','鉄壁の守り']
];
const boosts=[[0,0,0,0,0,0],[-6,13,-4,6,-5,0],[-1,-9,13,-2,8,-1],
  [3,-5,-4,4,4,5],[7,-7,6,-2,1,-1],[-1,6,-9,12,-1,-2],[-3,5,1,0,-4,9],[-3,-4,-2,3,12,0]];
export const slots=['投','捕','一','二','三','遊','左','中','右'];
export const roles=['投手','捕手','一塁手','二塁手','三塁手','遊撃手','左翼手','中堅手','右翼手'];
export const talents={
  dawn:['切り込み','無死の打席でミート＋9'],
  clutch:['勝負師','得点圏でパワー＋13'],
  wind:['快足','走者のときに走力＋12'],
  wall:['鉄壁','守備時に捕球範囲アップ'],
  sink:['落差','フォークの切れ＋10'],
  fire:['剛腕','直球の球速＋5 km/h'],
  craft:['技巧','スライダーの切れ＋11'],
  late:['追撃','負けているときにミートとパワー＋8']
};
// Position prototypes. Skill order is the original six-reel order.
const bench=[
  ['速水',1,'fire',41,45,56,79,53,46],
  ['真壁',2,'wall',48,67,35,69,62,52],
  ['椿',3,'clutch',54,77,45,42,43,60],
  ['湊',4,'late',70,46,62,47,62,48],
  ['矢口',5,'clutch',64,64,51,62,49,40],
  ['朝倉',6,'dawn',64,43,72,54,74,46],
  ['森下',7,'late',60,58,60,51,54,57],
  ['光野',8,'wind',55,42,82,49,56,52],
  ['城',9,'wall',47,59,56,75,67,39],
  ['榊',15,'craft',39,32,44,69,74,60],
  ['深町',19,'sink',40,52,48,73,68,54],
  ['星乃',24,'dawn',68,55,64,49,43,60]
];
const rivals='高原 長尾 瀬戸 日高 江口 神谷 忍 松島 結城 伊吹 峰 川崎 大空 鳴海 西園 矢野 南田 桐山 雨宮 水沢 相沢 山路 木内 深谷 小谷 牧野 青木 羽田 空岡 北原 赤星 寺島 萩原 和田 広瀬 吉村 真田 鳥海 泉 辻本 長坂 片岡 稲垣'.split(' ');
export const cap=(x,a,b)=>Math.min(b,Math.max(a,x));
export function dice(seed,...salt){
  let state=seed>>>0;
  for(const k of salt)state=Math.imul((state+k)^0xa511e9b3,0x1b873593)>>>0;
  return ()=>{
    let z=state=state+0x6d2b79f5>>>0;
    z=Math.imul(z^(z>>>15),z|1);
    z^=z+Math.imul(z^(z>>>7),z|61);
    return ((z^(z>>>14))>>>0)/4294967296;
  };
}
export function lineup(seed,id,alum=null){
  const rng=dice(seed,id,21),base=boosts[id];
  const members=bench.map(([person,no,talent,...prototype],i)=>{
    const coach=!id&&i===11&&alum;
    const rival=rivals[(id*7+i*3)%rivals.length];
    const name=coach?'先輩':id?rival:person;
    const value=coach?[...alum]:prototype.map((v,j)=>cap(v+base[j]+Math.round((rng()-.5)*(id?20:6)),18,94));
    return {name,no,talent,pitcher:[0,9,10].includes(i),value,start:[...value],fatigue:0,
      ab:0,hits:0,rbi:0,hr:0,r:0,k:0,throws:0};
  });
  return {id,members,starters:[0,1,2,3,4,5,6,7,8],order:[5,7,4,2,1,6,3,8,0]};
}
export function alumnus(s){
  if(!s||s.phase!=='ending'||s.log?.length!==16||!s.stats?.every(v=>Number.isInteger(v)&&v>=16&&v<=320))return null;
  return s.stats.map(x=>cap(27+Math.round(x*.39),35,92));
}
export function eligible(team,who,position){
  if(!Number.isInteger(who)||!Number.isInteger(position)||position<0||position>8||team.starters.includes(who))return false;
  return team.members[who]?.pitcher===(position===0);
}
export function swap(team,p,q){
  if(!Number.isInteger(p)||!Number.isInteger(q)||p<0||p>8||q<0||q>8||p===q)return false;
  [team.order[p],team.order[q]]=[team.order[q],team.order[p]];
  return true;
}
export function plans(s){
  const rng=dice(s.seed,5,s.session);
  return drills(()=>Math.floor(rng()*1000));
}
// The same drill menu, boosted odds and reel boundaries as career mode.
// A training turn is resolved once. The UI reveals that receipt afterwards.
export function practice(s,player,choice){
  const athlete=s.club.members[player];
  if(!athlete||!Number.isInteger(player)||!plans(s).includes(choice)||s.session>=(s.round+1)*2)return false;
  const rng=dice(s.seed,79,s.session);
  const rand=()=>Math.floor(1000*rng());
  const rolled=Array.from({length:5},()=>rand()<450);
  const hot=!!s.hot||rolled.every(Boolean);
  const ice=rand()<FREEZE_RATE;
  const promo=s.round>0&&s.games.at(-1).winner===0;
  const state={choice,index:s.round,until:promo?s.round:-1};
  const roll=skill.map((_,j)=>statDraw(rand(),odds(state,hot,j),ice));
  const gain=athlete.value.map((v,j)=>Math.min(99-v,roll[j]));
  const focus=TRAINING[choice][1];
  for(const a of s.club.members){
    a.value=a.value.map((v,j)=>Math.min(99,v+(a===athlete?roll[j]:focus.includes(j)?Math.ceil(roll[j]/7):0)));
  }
  s.drills.push({player,choice,hot,ice,roll,gain,promo});
  s.hot=hot&&rand()<750;
  s.session++;
  return true;
}
export function nextClub(s){
  const i=s.ladder.indexOf(0);
  return s.ladder[i^1];
}
export function series(round,ranking){
  if(round===0)return '1回戦';
  if(round===1)return ranking<4?'準決勝':'順位決定戦';
  return ['決勝','3位決定戦','5位決定戦','7位決定戦'][ranking>>1];
}
export function stage(s){return series(s.round,s.ladder.indexOf(0));}
export function mvp(s){
  const points=a=>a.hits*2+a.hr*4+a.rbi*2+a.r+a.k*1.4;
  return [...s.club.members].sort((a,b)=>points(b)-points(a))[0];
}
