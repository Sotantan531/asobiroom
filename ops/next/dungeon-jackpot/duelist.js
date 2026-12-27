import {stat,maxHP,damage,counter,critical,evade} from '/dev/refresh/labs/dungeon-jackpot/adventure.js';
import {stream} from './labyrinth.js';
import {wearing,pair,orders,brew} from './relics.js';

// Visible plans repeat, but the guardians switch sequence when they lose
// half their HP. Guard breaks heavy attacks; exploiting a weakness removes
// extra poise. Opening a breach cancels an attack, including its status.
export const strikes=['剣撃','魔法','防御','回復薬','奥義'];
const moves=[
  ['爪撃',1,0],['突進',1.62,1],['身構える',.35,0],['火の粉',.84,1,'burn'],
  ['落石',1.72,1],['封印波',.76,0,'drain'],['翼撃',1.28,0],['竜の息吹',1.95,1,'burn'],
  ['星崩し',1.5,1,'drain'],['呪炎',1.33,1,'burn'],['岩の拳',1.06,0],['魔弾',.95,0],
  ['塔の崩落',10,1,'void']
];
const patterns={
  slime:[[2,0,0]],wolf:[[0,1,2]],knight:[[2,1,0,1]],
  golem:[[10,2,4],[4,10,4]],
  mage:[[3,11,5,9],[8,3,9]],
  dragon:[[6,2,7,5],[7,8,6,7]]
};
export const empowered=d=>d.e.boss&&d.hp*2<=d.e.max;
export const weak=d=>Number(d.e.shape==='golem'||d.e.shape==='slime'||d.e.shape==='knight'||d.e.shape==='dragon'&&!empowered(d));
export const command=(s,i)=>i===4?orders[s.order][2]:strikes[i];
export const critRate=s=>Math.min(550,critical(s)+(pair(s,3)?120:0)+s.spirits.length*18);
export const dodgeRate=s=>Math.min(430,evade(s)+(pair(s,2)?70:0));
export function engage(s){
  const e={...s.choice.foe};
  e.max=Math.round(e.max*(e.boss?2.19:1.75)*(s.trial?1.3:1));
  e.atk=Math.round(e.atk*(e.boss?1.15:1.06)*(s.trial?1.26:1));
  const armor=(e.boss?6:e.elite?5:4)+s.trial;
  s.duel={e,hp:e.max,armor,left:armor,turn:0,stageTurn:0,guarded:false,opening:false,attacked:false,burn:0,last:null};
  s.power=Math.min(3,s.power+(s.order===2?1:0)+(wearing(s,7)?1:0));
  s.phase='duel';
  s.log.at(-1).event=e.name+'と戦闘中';
}
export function intent(d,offset=0){
  const list=patterns[d.e.shape][Number(empowered(d))];
  const idx=d.turn+offset>=19?12:list[(d.stageTurn+offset)%list.length];
  const [name,mult,heavy,status]=moves[idx];
  return {name,mult,heavy:!!heavy,status};
}
export function allowed(s,a){
  if(!s.duel||s.phase!=='duel'||!Number.isInteger(a)||a<0||a>=strikes.length)return false;
  return a===4?s.power===3:a===3?s.potions>0&&(s.hp<maxHP(s)||s.duel.burn>0):true;
}
function plan(s,a,n,crit=false){
  const d=s.duel,m=intent(d),guard=a===2,potion=a===3,special=a===4;
  const counterAct=guard?'guard':potion?'potion':'strike';
  const magic=a===1||special&&stat(s,3)>stat(s,1);
  const vulnerable=weak(d)===a;
  let out=damage(s,magic?'magic':counterAct,n);
  if(wearing(s,2)&&a===0)out+=Math.round(stat(s,4)*.15);
  if(special)out*=1.6;
  if(crit)out*=wearing(s,3)?1.9:1.6;
  if(d.guarded&&wearing(s,0))out*=1.15;
  if(wearing(s,4)&&d.hp*2<=d.e.max)out*=1.25;
  if(wearing(s,13)&&!d.attacked)out*=1.4;
  if(pair(s,1)&&(magic||special))out*=1.15;
  if(pair(s,5))out*=1.2;
  if(d.opening)out*=1.3;
  const poise=potion?0:special?3+(wearing(s,17)?2:0):guard?(m.heavy?s.order===0?3:2:1):
    1+Number(vulnerable)+Number(a===1&&wearing(s,1));
  const breaks=d.left<=poise;
  let received=counter(s,counterAct,n)*m.mult;
  if(pair(s,4))received*=.85;
  if(wearing(s,6)&&guard)received*=.5;
  if(wearing(s,11)&&s.hp*2<=maxHP(s))received*=.75;
  if(m.status==='void')received=maxHP(s);
  return {
    out:Math.round(out),poise,breaks,
    received:breaks&&m.status!=='void'?0:Math.max(1,Math.round(received))
  };
}
export const scorch=s=>Math.max(1,Math.ceil(maxHP(s)*.055));
export function forecast(s,a){
  const lo=plan(s,a,1),hi=plan(s,a,20),potion=a===3;
  return {lo:lo.out,hi:hi.out,min:lo.received,max:hi.received,poise:lo.poise,breaks:lo.breaks,
    heal:potion?brew(s):0,burn:!potion&&s.duel.burn?scorch(s):0};
}
export function resolve(s,a){
  const d=s.duel,m=intent(d),phase=empowered(d);
  const rng=stream(s.seed,s.index,40+d.turn);
  const n=1+Math.floor(rng()*20/1000);
  const crit=rng()<critRate(s)&&a!==3,dodge=rng()<dodgeRate(s)&&m.status!=='void';
  const p=plan(s,a,n,crit),old=s.hp;
  let heal=a===3?brew(s):0;
  if(crit&&wearing(s,9))heal+=8;
  if(a===4&&wearing(s,5))heal+=Math.ceil(maxHP(s)*.12);
  if(a===2&&pair(s,0))heal+=6;
  s.hp=Math.min(maxHP(s),s.hp+heal);
  d.hp=Math.max(0,d.hp-p.out);
  const incoming=d.hp>0&&p.received>0;
  const hit=incoming&&!dodge,received=hit?p.received:0;
  const burn=d.hp&&a!==3&&d.burn?scorch(s):0;
  if(a===3)s.potions--;
  d.burn=a===3?0:Math.max(0,d.burn-1);
  if(hit&&m.status==='burn'&&a!==2&&!wearing(s,10))d.burn=2;
  const powerPlus=a===2?2:a===3?0:a===1&&weak(d)===1&&s.order===1?2:1;
  s.power=a===4?0:Math.min(3,s.power+powerPlus);
  if(dodge&&incoming&&wearing(s,8))s.power=Math.min(3,s.power+1);
  const drain=hit&&m.status==='drain'&&a!==2&&s.power>0;
  if(drain)s.power--;
  d.left=p.breaks?d.armor:d.left-p.poise;
  if(a!==3){d.guarded=a===2;d.opening=p.breaks;d.attacked=true;}
  d.turn++;
  d.stageTurn=phase===empowered(d)?d.stageTurn+1:0;
  const move={a,name:command(s,a),intent:m.name,n,crit,dealt:p.out,dodge:incoming&&dodge,drain,
    heal:s.hp-old,received,burn,hp:Math.max(0,s.hp-burn-received),enemy:d.hp,
    broke:!incoming&&d.hp>0,charge:!!d.hp&&phase!==empowered(d)};
  s.hp=move.hp;d.last=move;
  const log=s.log.at(-1);
  log.turns.push(move);
  if(move.broke)s.breaks++;
  if(crit)s.criticals++;
  if(!s.hp){s.phase='verdict';log.event=d.e.name+'に敗北';}
  else if(!d.hp){
    const e=d.e;
    s.defeated++;
    const gold=15+(s.index+1)*3+(e.boss?30:e.elite?18:0)+(s.order===2?8:0)+(wearing(s,15)?12:0);
    s.gold+=gold;
    const healed=Math.min(maxHP(s)-s.hp,(e.boss?Math.ceil(maxHP(s)*.35):0)+(wearing(s,16)?12:0));
    s.hp+=healed;
    if(e.boss){s.potions++;s.guardians++;}
    log.event=e.name+'を撃破 ・ '+gold+'G'+(healed?' ・ HP ＋'+healed:'')+(e.boss?' ・ 回復薬 ＋1':'');
    s.phase=e.elite||e.boss?'loot':'verdict';
  }
  return move;
}
