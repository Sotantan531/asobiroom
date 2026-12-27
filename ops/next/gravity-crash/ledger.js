import {valid,pack,trials,course,build} from './catalog.js';
export const key='asobiroom:next:gravity:lab:v1';
export const trims=[
  ['アクア',0,0x27d8f3,0x22539a],
  ['サンライズ',6,0xffdc64,0xb65425],
  ['アイリス',18,0xd9aeff,0x6049bb],
  ['フロスト',36,0xb1fff6,0x147c80],
  ['紅蓮',54,0xff8a70,0xb92549],
  ['プラチナ',72,0xf0f5ff,0x8e9fb7],
];
const empty=()=>({v:1,pb:trials.map(()=>0),stars:trials.map(()=>0),marks:trials.map(()=>0),month:0,record:0,style:0,light:false,taps:false,analysis:true,slots:[null,null,null]});
export const stars=m=>m.stars.reduce((a,x)=>a+x,0);
export function decode(raw){
  if(raw===null)return empty();
  const r=JSON.parse(raw);
  const arr=(a,n)=>Array.isArray(a)&&a.length===n;
  if(!r||r.v!==1||!arr(r.pb,trials.length)||!arr(r.stars,trials.length)||!arr(r.marks,trials.length)||
     r.pb.some((n,i)=>!valid(n,0,course(i).goal*300+900))||r.stars.some(x=>!valid(x,0,3))||
     r.marks.some(x=>!valid(x,0,8640000000000000))||
     !valid(r.month,0,999912)||!valid(r.record,0,3000)||!valid(r.style,0,trims.length-1)||
     trims[r.style][1]>stars(r)||(r.light!=null&&typeof r.light!=='boolean')||typeof r.taps!=='boolean'||typeof r.analysis!=='boolean'||!arr(r.slots,3))throw Error('Different save format');
  for(const s of r.slots)if(s!==null){
    build(s,s.seed);
    if(!valid(s.at,1,8640000000000000))throw Error('Invalid slot');
  }
  return r;
}
export const badges=(spec,points)=>1+Number(points>=900+spec.goal*160)+Number(points>=900+spec.goal*200);
export class Ledger{
  constructor(){
    try{this.v=decode(localStorage.getItem(key))}
    catch{this.v=empty();this.locked=true}
  }
  change(fn){
    if(!this.locked){
      try{
        const old=localStorage.getItem(key),copy=decode(old);
        if(fn(copy)===false){this.v=copy;return false}
        const json=JSON.stringify(copy);
        decode(json);
        if(localStorage.getItem(key)!==old)return false;
        localStorage.setItem(key,json);this.v=copy;return true;
      }catch{this.locked=true}
    }
    return fn(this.v)!==false;
  }
  finish(s,score,clear){
    if(s.target!=null)return;
    if(s.kind==='course')this.change(v=>{
      const i=s.id;
      v.pb[i]=Math.max(v.pb[i],score);
      if(!clear)return;
      v.marks[i]||=Date.now();
      v.stars[i]=Math.max(v.stars[i],badges(s,score));
    });
    if(s.kind==='monthly')this.change(v=>{
      if(s.seed>v.month){v.month=s.seed;v.record=0}
      if(v.month===s.seed)v.record=Math.max(score,v.record);
    });
  }
  save(i,settings,seed){
    if(this.locked||!valid(i,0,2))return false;
    const d=build(settings,seed);
    return this.change(v=>{
      if(JSON.stringify(this.v.slots[i])!==JSON.stringify(v.slots[i]))return false;
      v.slots[i]={...pack(d),seed,at:Date.now()};
    })&&!this.locked;
  }
}
