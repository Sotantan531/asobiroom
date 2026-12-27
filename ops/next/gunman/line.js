import {natural,plain,sequence,dateSeed} from '../core/vault.js';
import {cadence,deadline} from './duel.js';

export const marks=['★','◆','●'];
export const stations=[
  ['金星の宿','中央の窓が開いたら、FIRE! で撃つ。',940,0x276665],
  ['乾いた川','星の出る窓は毎回変わる。',980,0xa33a27],
  ['夕立峠','カラスと WAIT! を見送る。',970,0x28587b],
  ['赤土の橋','3つの印を見比べ、指定された窓へ。',1020,0x89502c],
  ['灯台岬','印が隣の窓に移る。動いた先を追う。',1030,0x234e56],
  ['星屑ターミナル','2回のフェイントと素早い移動に注意。',950,0x54364e]
];
export const monthSeed=month=>dateSeed(month,92431);
export const monthStation=month=>3+monthSeed(month)%3;
export function route(seed,station,i){
  const r=sequence((seed+Math.imul(station+3,12191))^Math.imul(i+1,0x17ac501));
  const tempo=cadence(seed,i,station<2?0:station===2?2:station);
  const swap=station>3?(station===5?695:980)+Math.floor(r()*60):0;
  const mark=station<3?0:Math.floor(r()*3);
  const base=station===0?1:Math.floor(r()*3);
  const side=r()>.5?1:-1;
  const pattern=[0,1,2].map(k=>station<3&&k!==base?-1:((k-base)*side+mark+3)%3);
  return {...tempo,station,mark,pattern,base,dir:r()>.5?1:-1,swap};
}
export function position(p,t){
  const past=p.swap&&t>0?Math.floor(t/p.swap):0;
  const offset=p.dir*(past%3);
  return {lane:(p.base+offset+3)%3,marks:p.pattern.map((_,i)=>p.pattern[(i+3-offset)%3]),past};
}
// In the first 70 ms after a hand-over either of the two adjacent
// windows is accepted. This covers one dropped frame on a 30 Hz display.
export function hit(p,shot) {
  if(!shot||!Number.isInteger(shot.ms)||!natural(shot.lane,3)||
    shot.ms< -p.delay||shot.ms>deadline||(shot.lane===3&&shot.ms!==deadline))return null;
  const {ms,lane}=shot;
  const right=position(p,ms).lane;
  const miss=ms<0?'おてつき':ms<100?'予測撃ち':lane===3?'時間切れ':
    lane!==right&&lane!==position(p,ms-70).lane?'印が違う':'';
  return {ms,lane,miss,right,points:miss?0:Math.max(240,Math.min(1000,1100-ms))};
}
export function ticket(seed,station,shots){
  if(!Array.isArray(shots)||!natural(station,5)||!natural(seed)||!seed||shots.length>5)return null;
  const rows=shots.map((s,i)=>hit(route(seed,station,i),s));
  if(rows.some(x=>!x))return null;
  const valid=rows.filter(x=>!x.miss);
  const avg=valid.length?Math.round(valid.reduce((a,x)=>a+x.ms,0)/valid.length):null;
  const score=rows.reduce((sum,r)=>sum+r.points,0);
  const n=valid.length,stars=n===5&&avg<=stations[station][2]?3:n>=4?2:n>=3?1:0;
  return {rows,n,avg,score,stars};
}
export function verifyExpress(period,proof,score) {
  if(!Array.isArray(proof)||proof.length!==5||!proof.every(x=>Array.isArray(x)&&x.length===2))return false;
  const shots=proof.map(([ms,lane])=>({ms,lane}));
  return ticket(monthSeed(period),monthStation(period),shots)?.score===score;
}
export function isRun(x) {
  return plain(x)&&['express','route','friendly'].includes(x.mode)&&
    typeof x.id==='string'&&/^[0-9a-f-]{36}$/.test(x.id)&&Number.isSafeInteger(x.at)&&x.at>0&&
    typeof x.month==='string'&&/^\d{4}-\d{2}$/.test(x.month)&&Array.isArray(x.shots)&&
    x.shots.every(s=>plain(s)&&Object.keys(s).length===2)&&!!ticket(x.seed,x.station,x.shots);
}
export function isSave(d){
  return natural(d.quality,4)&&natural(d.station,5)&&Array.isArray(d.best)&&d.best.length===6&&
    d.best.every((entry,i)=>entry===null||isRun(entry)&&entry.mode==='route'&&entry.station===i&&entry.shots.length===5)&&
    Array.isArray(d.history)&&d.history.length<=10&&d.history.every(x=>isRun(x)&&x.shots.length===5)&&
    Array.isArray(d.partial)&&d.partial.length<=5&&d.partial.every(x=>isRun(x)&&x.shots.length<5)&&
    Array.isArray(d.stars)&&d.stars.length===6&&d.stars.every(n=>natural(n,3));
}
export const defaults=()=>({quality:0,station:0,best:Array(6).fill(null),stars:Array(6).fill(0),history:[],partial:[]});
export function storeRun(d,run){
  if(!isRun(run))return false;
  const all=[...d.history,...d.partial];
  const old=all.find(x=>x.id===run.id);
  const source=JSON.stringify(run.shots.slice(0,old?.shots.length||0));
  if(old&&(old.shots.length>=run.shots.length||source!==JSON.stringify(old.shots)))return false;
  d.partial=d.partial.filter(x=>x.id!==run.id);
  if(run.shots.length<5){
    d.partial=[run,...d.partial].slice(0,5);
    return true;
  }
  const i=run.station;
  d.history=[run,...d.history].slice(0,10);
  if(run.mode==='route'){
    const rec=ticket(run.seed,i,run.shots);
    d.stars[i]=Math.max(d.stars[i],rec.stars);
    const best=d.best[i];
    if(!best||rec.score>ticket(best.seed,i,best.shots).score)d.best[i]=run;
    d.station=Math.min(5,i+(rec.stars>0?1:0));
  }
  return true;
}
