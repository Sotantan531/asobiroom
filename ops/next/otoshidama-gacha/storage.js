import {vault} from '../core/vault.js';
export const blankSlots=()=>[0,0,0,0,0,0];
const legal=id=>Number.isInteger(id)&&id>=1&&id<=100;
const index=x=>Number.isInteger(x)&&x>=0&&x<12;
const time=x=>Number.isSafeInteger(x)&&x>0&&x<9e12;
const set=ids=>Array.isArray(ids)&&ids.every(legal)&&ids.length<=100&&new Set(ids).size===ids.length;
const isProof=x=>x&&Array.isArray(x.plays)&&x.plays.length<=6&&x.plays.every(legal)&&set(x.plays)&&
  typeof x.month==='string'&&/^20\d{2}-\d\d$/.test(x.month);
function valid(d){
  return d&&Array.isArray(d.shelf)&&d.shelf.length===6&&d.shelf.every(x=>x===0||legal(x))&&
    Array.isArray(d.picks)&&d.picks.length<=64&&d.picks.every(e=>legal(e.id)&&time(e.at)&&typeof e.first==='boolean')&&
    Array.isArray(d.best)&&d.best.length===12&&d.best.every(x=>x===null||Number.isInteger(x)&&x>=0&&x<=1000)&&
    (d.pending===null||index(d.pending?.level)&&set(d.pending.plays)&&d.pending.plays.length<6)&&
    (d.month===null||isProof(d.month))&&set(d.pinned)&&set(d.plates)&&
    d.received&&typeof d.received==='object'&&!Array.isArray(d.received)&&
    Object.entries(d.received).every(([k,v])=>legal(Number(k))&&time(v))&&
    Array.isArray(d.gifts)&&d.gifts.length===12&&d.gifts.every(x=>x===null||time(x))&&
    Array.isArray(d.days)&&d.days.length<=35&&d.days.every(e=>/^20\d{2}-\d\d-\d\d$/.test(e.day)&&
      Number.isInteger(e.score)&&e.score>=0&&e.score<=1000)&&
    Array.isArray(d.paint)&&d.paint.includes(0)&&d.paint.every(i=>Number.isInteger(i)&&i>=0&&i<=4)&&
    new Set(d.paint).size===d.paint.length&&d.paint.includes(d.color)&&Number.isSafeInteger(d.total)&&d.total>=0;
}
export const cabinet=vault('new-year-fair',()=>({
  shelf:blankSlots(),picks:[],best:Array(12).fill(null),pending:null,month:null,
  pinned:[],plates:[],received:{},gifts:Array(12).fill(null),days:[],paint:[0],color:0,total:0
}),valid);
export const themeNames=['朱の初売り','雪の参道','花見茶屋','月夜の市','金箔の蔵'];
export const cost=[0,1,5,12,30];
export function balance(found,d){
  let earned=0;
  for(let id=1;id<=100;id++){
    const n=found[id]?.count;
    if(Number.isSafeInteger(n)&&n>1)earned+=n-1;
  }
  return earned-d.paint.reduce((s,id)=>s+cost[id],0)-d.plates.length;
}
// The original prize ledger is never debited. A plate is a permanently
// unlocked design, not an item transfer or a claim of authenticated ownership.
export async function engrave(id,found){
  return cabinet.change(d=>{
    if(!legal(id)||!found[id]?.count||d.plates.includes(id)||balance(found,d)<1)return false;
    d.plates.push(id);
  });
}
export async function choosePaint(id,found){
  return cabinet.change(d=>{
    if(!Number.isInteger(id)||!themeNames[id])return false;
    if(!d.paint.includes(id)){
      if(balance(found,d)<cost[id])return false;
      d.paint.push(id);
    }
    d.color=id;
  });
}
export const families=[
  ['小銭入れ',[2,3,4,5]],['忘れ物係',[11,13,15,17]],['こたつの上',[12,16,29,34]],
  ['親戚から',[28,31,36,39]],['宿題の行方',[14,40,54]],['ふたつの運勢',[33,53]],
  ['年越しのごちそう',[37,48,52,59]],['おじさんの家',[55,56,78]],['金運を呼ぶ棚',[70,71,80,86]],
  ['どこまでも',[72,87,88,90]],['時間を越えて',[60,92,94,98]],['宇宙の果て',[97,99,100]]
];
export const complete=(found,i)=>families[i][1].every(id=>found[id]?.count>0);
export function notePicks(entries){
  const at=Date.now();
  const latest=entries.map(({item,first})=>({id:item.id,first:!!first,at})).reverse();
  return cabinet.change(d=>{d.picks=[...latest,...d.picks].slice(0,64);});
}
export function markHistory(found){
  return cabinet.change(d=>{
    const acquired=[];
    for(let i=0;i<12;i++)if(complete(found,i)&&!d.gifts[i]){
      d.gifts[i]=Date.now();acquired.push(i);
    }
    if(!acquired.length)return false;
  });
}
