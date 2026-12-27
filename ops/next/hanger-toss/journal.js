import {parse} from './catalog.js';

export const dataKey='asobiroom:next:washline:v1';
const sessionKey=dataKey+':seat';
const blank=()=>({v:1,marks:Array(27).fill(0),slots:[null,null,null],month:0,score:0});
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
export function decode(s){
  const o=JSON.parse(s);
  if(o?.v!==1||!Array.isArray(o.marks)||o.marks.length!==27||!o.marks.every(m=>int(m,0,3))||
    !Array.isArray(o.slots)||o.slots.length!==3||!o.slots.every(m=>m===null||parse(m))||
    !int(o.month,0,999999)||!int(o.score,0,3000))throw Error('journal');
  return o;
}
function read(){
  const s=localStorage.getItem(dataKey);
  return s==null?blank():decode(s);
}
export class Journal{
  constructor(){
    try{this.value=read()}catch{this.value=blank();this.readonly=true}
  }
  mutate(f){
    if(!this.readonly){
      try{
        const d=read();
        f(d);
        localStorage.setItem(dataKey,JSON.stringify(d));
        this.value=d;return;
      }catch{this.readonly=true}
    }
    f(this.value);
  }
  mark(id,n){if(int(id,0,26)&&int(n,1,3))this.mutate(d=>d.marks[id]=Math.max(d.marks[id],n))}
  save(slot,map){
    const m=parse(map);
    if(!m||!int(slot,0,2))return false;
    // A second tab can earn stars independently. Preserve its progress
    // but refuse to replace a layout changed since this editor opened.
    if(!this.readonly){
      try{
        if(JSON.stringify(read().slots[slot])!==JSON.stringify(this.value.slots[slot])){
          this.readonly=true;return false;
        }
      }catch{this.readonly=true;return false}
    }
    this.mutate(d=>d.slots[slot]=m);
    return !this.readonly;
  }
  best(month,score){
    if(!int(month,200001,999912)||!int(score,0,3000))return;
    this.mutate(d=>{
      if(d.month<month||d.month===month&&d.score<score){
        d.month=month;d.score=score;
      }
    });
  }
}
const validSeat=d=>d?.v===1&&int(d.seed,1,2147483647)&&int(d.turn,1,1e8)&&int(d.index,0,3)&&Array.isArray(d.scores)&&
  d.scores.length<=3&&d.scores.every(n=>[0,400,700,1000].includes(n))&&int(d.left,1,3);
export function restore({seed,index,turn}){
  try{
    const d=JSON.parse(sessionStorage.getItem(sessionKey));
    if(validSeat(d)&&d.seed===seed&&d.index===index&&d.turn===turn)return d;
  }catch{}
  return {v:1,seed,index,turn,scores:[],left:3};
}
export function checkpoint(d){
  if(!validSeat(d))return false;
  try{
    const old=sessionStorage.getItem(sessionKey);
    if(old!==null&&!validSeat(JSON.parse(old)))return false;
    sessionStorage.setItem(sessionKey,JSON.stringify(d));
    return true;
  }catch{return false}
}
