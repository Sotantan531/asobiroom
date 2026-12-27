// Shared by live play, replay and challenge links. Floor tickets use their
// own stream, so a longer battle never moves the next floor's reels.
import {chooseRoutes,labels,letters,odds,apply,monsterFor,enemyRoute} from '/dev/refresh/labs/dungeon-jackpot/adventure.js';
import {statDraw} from '/dev/refresh/labs/life-jackpot/spins.js';
import {FREEZE_RATE} from '/dev/refresh/labs/life-jackpot/catalog.js';

export function stream(seed,floor,channel=0){
  let n=(seed^Math.imul(floor+1,0x3db81729)^Math.imul(channel+1,0x6e090381))>>>0;
  return ()=>{
    n=n+0x6d2b79f5|0;
    let x=Math.imul(n^n>>>15,n|1);
    x^=x+Math.imul(x^x>>>7,x|61);
    return Math.floor(((x^x>>>14)>>>0)/4294967296*1000);
  };
}
export const regions=[
  ['霧の地下墓地','火の絶えた墓標の下、忘れられた名前がかすかに光る。'],
  ['古代の遺跡','針のない時計が回る。青銅の橋を渡るたび、遠くで鐘が鳴る。'],
  ['水晶の洞窟','天井に海が広がる。眠りを破られた竜の声が結晶を震わせる。']
];
export const wisps=[
  ['記憶の灯','ミナ','墓標に彫る名前を届けに、ここまで来てくれたの？'],
  ['時の灯','ロウ','時計を動かすのは歯車じゃない。僕らが数える明日さ。'],
  ['夢の灯','リリ','水晶に映る青い空、もう一度みんなで見ようよ。']
];
export const sigil={
  fight:['戦闘','#ffad9b','魔物を討伐して金貨を稼ぐ'],
  elite:['強敵','#ff8393','強敵を倒し、上位装備を奪う'],
  treasure:['宝物庫','#ffd96d','2つの装備から選ぶか換金'],
  rest:['焚き火','#ffbf75','休息、鍛造、薬の調合'],
  merchant:['商人','#9fe5bd','金貨と装備や回復薬を交換'],
  shrine:['祭壇','#bdacff','祝福か、代償を伴う秘宝'],
  trap:['隠し道','#9ef2fc','罠を避けて希少品を狙う'],
  boss:['守護者','#ff7095','撃破で回復・薬・装備を入手']
};
const bosses=['墓守の巨像','呪炎の魔導王','深淵の魔竜'];
export const bossTitle=i=>bosses[Math.floor(i/4)];
export const region=i=>Math.floor(i/4);
export const labelOf=route=>route.ids.map(i=>labels[i]).join('・');
function exits(seed,index,lane){
  if(index===11)return [];
  if(index%4===2)return [0,1];
  if(index%4===3)return [0,1,2];
  // Three lanes and one rotating missing bridge. Always two paths forward
  // and every destination has two possible parents.
  const blocked=(lane+Math.floor(stream(seed,index,1)()*3/1000))%3;
  return [0,1,2].filter(x=>x!==blocked);
}
export function mapFor(seed){
  const map=Array.from({length:12},(_,index)=>{
    const rng=stream(seed,index);
    const pool=chooseRoutes({index,fever:false,stats:Array(6).fill(0)},rng);
    return pool.map((route,lane)=>{
      const row={...route,ids:route.ids.slice(),index,lane,next:exits(seed,index,lane),spirit:false};
      if(enemyRoute(route.kind))row.foe=monsterFor({choice:row,index},stream(seed,index,10+lane));
      return row;
    });
  });
  for(let room=0;room<3;room++){
    const rng=stream(seed,room,2),index=4*room+Math.floor(rng()*3/1000);
    map[index][Math.floor(rng()*3/1000)].spirit=true;
  }
  return map;
}
export function reachable(s){
  const prev=s.path[s.index-1];
  return prev==null?[0,1,2]:s.map[s.index-1][prev].next;
}
export function rollFloor(s){
  const roll=stream(s.seed,s.index,3);
  const feverHits=letters.map(l=>s.fever||roll()<450?l:'');
  const feverActive=feverHits.every(Boolean),feverNext=feverActive&&roll()<750;
  const globalFreeze=roll()<FREEZE_RATE;
  const pending=labels.map((_,i)=>statDraw(roll(),odds(s,feverActive,i),globalFreeze));
  s.phase='spin';
  s.draw={feverHits,feverActive,feverNext,globalFreeze,pending};
  apply(s);
  s.log.at(-1).fever=feverActive;
  s.log.at(-1).freeze=globalFreeze;
}
