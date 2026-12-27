import {awards,clockFace,cup,signs} from './stars.js';
import {integer} from './mechanics.js';
import {drive,month,proof,replay} from './drive.js';

export const key='asobiroom:next:croon:orrery:v1';
const initial=()=>({v:1,stars:signs.map(()=>null),cup:null,finish:0,pulse:false});
function read(record,spec,past){
  if(record===null)return null;
  if(record?.v!==1||record.mode!==spec.mode||record.seed!==spec.seed||
    !Array.isArray(record.inputs))throw Error('Unsupported record');
  // A setting change doesn't need to recompute every old trajectory.
  if(past&&past.spec.mode===spec.mode&&past.spec.seed===spec.seed&&record.inputs.length===past.rows.length&&
    record.inputs.every((t,i)=>t===past.rows[i].t))return past;
  const run=replay(spec,record.inputs);
  if(!run.done)throw Error('Incomplete record');
  return run;
}
function restore(raw,past){
  const value=raw===null?initial():JSON.parse(raw);
  if(value.v!==1||!Array.isArray(value.stars)||value.stars.length!==signs.length||
      !integer(value.finish,0,awards.length-1)||typeof value.pulse!=='boolean'||
      (value.trail!=null&&typeof value.trail!=='boolean'))throw Error('Unsupported cabinet');
  const runs=value.stars.map((r,i)=>read(r,clockFace(i),past?.runs[i]));
  const latest=read(value.cup,cup(drive,value.cup?.seed||month()),past?.latest);
  const count=runs.filter(r=>r?.won).length;
  const stars=runs.reduce((sum,r)=>sum+(r?.stars||0),0);
  const tier=awards.filter((a,i)=>a<=(i===4?stars:count)).length-1;
  if(value.finish>tier)throw Error('Locked ball');
  return {value,runs,latest,count,stars,tier};
}
export class Album{
  constructor(){
    this.state=restore(null);
    this.refresh();
  }
  refresh(){
    try{
      const raw=localStorage.getItem(key);
      if(this.last!==raw){
        this.state=restore(raw,this.state);this.transient=false;
      }
      this.last=raw;
      if(!this.transient)this.note='';
      return true;
    }catch{
      this.note='記録の読込を中止しました。保存はこの画面のみです。';
      return false;
    }
  }
  best(spec){
    if(spec.type==='star')return this.state.runs[spec.id];
    if(spec.type==='drive'&&this.state.latest?.spec.seed===spec.seed)return this.state.latest;
    return null;
  }
  edit(change){
    const writable=this.refresh(),{value}=this.state;
    const copy={...value,stars:value.stars.slice()};
    if(!change(copy))return false;
    const raw=JSON.stringify(copy);
    this.state=restore(raw,this.state);
    if(writable)try{
      localStorage.setItem(key,raw);
      this.last=raw;this.transient=false;this.note='';
    }catch{this.transient=true;this.note='保存領域が足りません。この画面から離れると今回の記録が消えます。'}
    return true;
  }
  record(run){
    const {spec}=run;
    if(!run.done||spec.target!=null||!(spec.type==='star'||spec.type==='drive'&&spec.seed===month()))return false;
    return this.edit(data=>{
      const previous=this.best(spec);
      if(previous&&(spec.type==='star'?previous.stars>run.stars||
        previous.stars===run.stars&&previous.score>=run.score:previous.score>=run.score))return false;
      if(spec.type==='star')data.stars[spec.id]=proof(run);
      else data.cup=proof(run);
      return true;
    });
  }
}
