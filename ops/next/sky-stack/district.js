// Keep verified commands for the actual buildings, not illustrative or
// numbered prebuilt towers. Rebuild scores and cuts from the rules every
// time a slot changes or a district is reloaded.
import {job,route,event,month,sites,needed,int} from './cities.js';
import {proof,replay} from './lift.js';
export const key='asobiroom:next:sky:district:v1';
const fresh=()=>({v:1,plots:sites.map(()=>null),recent:null,roof:0,pulse:false,chime:false});
function decode(summary,spec){
  if(summary===null)return null;
  if(summary.v!==1||summary.mode!==spec.mode||summary.seed!==spec.seed)throw Error('Bad site');
  const run=replay(spec,summary.inputs);
  if(!run.done)throw Error('Incomplete site');
  return run;
}
export function district(raw){
  const data=raw===null?fresh():JSON.parse(raw);
  if(data.v!==1||!Array.isArray(data.plots)||data.plots.length!==sites.length||
    !int(data.roof,0,needed.length-1)||typeof data.pulse!=='boolean'||(data.chime!=null&&typeof data.chime!=='boolean'))throw Error('Unrecognized district');
  const runs=data.plots.map((record,i)=>decode(record,job(i)));
  const count=runs.filter(r=>r?.won).length,stars=runs.reduce((n,r)=>n+(r?.stars||0),0);
  const best=decode(data.recent,event(route,data.recent?.seed||month()));
  if(needed[data.roof]>count)throw Error('Locked roof');
  return {data,runs,best,count,stars};
}

export class Album{
  constructor(){
    this.view=district(null);
    this.refresh();
  }
  refresh(){
    try{
      const raw=localStorage.getItem(key);
      if(raw!==this.last)this.view=district(raw);
      this.last=raw;
      this.message='';
      return true;
    }catch{
      this.message='保存領域を保護中。今回はこの画面でのみ遊べます。';
      return false;
    }
  }
  edit(fn){
    const ok=this.refresh(),value=this.view.data;
    const copy={...value,plots:value.plots.slice()};
    if(!fn(copy,this.view))return false;
    const body=JSON.stringify(copy);
    this.view=district(body);
    if(ok)try{
      localStorage.setItem(key,body);
      this.last=body;
    }catch{this.message='記録を保存できません。手元の街はこの画面で残ります。'}
    return true;
  }
  record(run){
    const {spec}=run;
    if(!run.done||spec.target!=null)return false;
    return this.edit((data,view)=>{
      if(spec.kind==='site'){
        const past=view.runs[spec.id];
        if(past&&(past.stars>run.stars||past.stars===run.stars&&past.score>=run.score))return false;
        data.plots[spec.id]=proof(run);
      }else if(spec.mode===route&&spec.seed===month()){
        if(view.best?.spec.seed===spec.seed&&view.best.score>=run.score)return false;
        data.recent=proof(run);
      }else return false;
      return true;
    });
  }
}
