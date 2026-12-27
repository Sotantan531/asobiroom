import {parseDesign,serialize} from './atlas.js';

const key='asobiroom.dev.pool.studio.v1';
const initial=()=>({version:1,stars:{},recent:1,designs:[null,null,null],cups:{},vibrate:false,left:false});
const count=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const bag=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const valid=data=>data?.version===1 && count(data.recent,1,100) &&
  Array.isArray(data.designs) && data.designs.length===3 && data.designs.every(d=>d===null||!!parseDesign(d)) &&
  bag(data.stars) && Object.entries(data.stars).every(([id,n])=>count(+id,1,100)&&count(n,1,3)) &&
  bag(data.cups) && Object.entries(data.cups).every(([id,n])=>count(+id,200001,999912)&&count(n,0,5000));
export class StudioBook {
  constructor(){
    this.data=initial();this.ok=true;
    try{
      const raw=localStorage.getItem(key);
      this.raw=raw;
      if(raw===null)return;
      const value=JSON.parse(raw);
      if(!valid(value))throw Error();
      this.data={...value,vibrate:value.vibrate===true,left:value.left===true};
    } catch {this.ok=false;}
  }
  save() {
    if(!this.ok)return;
    try {
      if(localStorage.getItem(key)!==this.raw || !valid(this.data))throw Error();
      const raw=JSON.stringify(this.data);
      localStorage.setItem(key,raw);
      this.raw=raw;
    } catch {this.ok=false;}
  }
  get totals(){
    const stars=Object.values(this.data.stars);
    return {cleared:stars.length,stars:stars.reduce((a,b)=>a+b,0)};
  }
  unlock(id,n) {
    this.data.stars[id]=Math.max(this.data.stars[id]??0,n);
    this.data.recent=id===100?100:id+1;
    this.save();
  }
  design(slot,layout) {
    const value=serialize(layout);
    if(!count(slot,0,2)||!parseDesign(value))return false;
    this.data.designs[slot]=value;
    this.save();
    return true;
  }
  result(seed,score) {
    this.data.cups[seed]=Math.max(this.data.cups[seed]??0,score);
    this.save();
  }
}
const pendingKey='asobiroom.dev.pool.cup.v1';
const keyFor=cup=>[cup.seed,cup.room?.index,cup.room?.turn].join('/');
export function checkpoint(cup) {
  try {
    const state={version:1,tag:keyFor(cup),at:Date.now(),stage:cup.stage,attempt:cup.attempt,
      results:cup.results,complete:cup.complete};
    sessionStorage.setItem(pendingKey,JSON.stringify(state));
  } catch {}
}
export function restore(cup) {
  try {
    const o=JSON.parse(sessionStorage.getItem(pendingKey));
    if(o?.version===1 && o.tag===keyFor(cup) && Date.now()-o.at<1800000 && count(o.stage,0,4) &&
       count(o.attempt,0,3) && Array.isArray(o.results) && o.results.length<=5 &&
       o.results.every(v=>[0,400,700,1000].includes(v)) &&
       (o.results.length===o.stage || o.results.length===o.stage+1)) {
      cup.results=o.results;
      cup.stage=o.results.length===5?4:o.results.length;
      cup.attempt=cup.stage===o.stage && o.results.length<5?o.attempt:0;
      cup.complete=o.results.length===5;
    }
  } catch {}
}
