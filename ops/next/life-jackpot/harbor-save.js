import {ages,current,pending} from './chronicle.js';
import {paths,postcard} from './finale.js';

export const key='asobiroom.dev.life-jackpot.port.v1';
const number=x=>Number.isSafeInteger(x)&&x>=0;
const lights=a=>Array.isArray(a)&&a.length===3&&a.every(x=>number(x)&&x<=60);
const matches=c=>c&&c.v===1&&lights(c.light)&&number(c.income)&&number(c.returns)&&
  Array.isArray(c.log)&&c.log.length<=ages.length&&
  c.log.every((x,i)=>x.age===ages[i]&&typeof x.title==='string'&&typeof x.note==='string'&&
    typeof x.id==='string'&&lights(x.light)&&x.edit&&Object.values(x.edit).every(Number.isFinite))&&
  c.light.every((n,i)=>n===c.log.reduce((sum,row)=>sum+row.light[i],0));
const known=id=>paths.some(([k])=>k===id);
const empty=()=>({version:1,run:null,count:0,seen:{},album:[]});
export function valid(data,engine){
  if(data?.version!==1||!number(data.count)||!Array.isArray(data.album)||data.album.length>12||
    !data.seen||typeof data.seen!=='object'||Array.isArray(data.seen)||
    Object.entries(data.seen).some(([id,at])=>!known(id)||!number(at))||
    data.album.some(row=>!number(row.at)||!number(row.score)||typeof row.id!=='string'||
      typeof row.ending?.text!=='string'||!known(row.ending?.id)||!matches(row.coast)||
      row.coast.log.length!==ages.length))return false;
  const s=data.run;
  if(s===null)return true;
  if(s?.complete||s?.goalAge!==35||!number(s.seed)||s.seed<1||s.seed>2147483647||
    typeof s.runId!=='string'||!/^port-[0-9-]{3,36}$/.test(s.runId)||
    !Array.isArray(s.skills)||!Array.isArray(s.history)||s.history.length>engine.AGES.length||
    s.history.some((row,i)=>row.age!==engine.AGES[i]||typeof row.text!=='string'||!row.changes)||
    !s.stats||Object.keys(s.stats).length!==engine.STATS.length||!engine.STATS.every(name=>number(s.stats[name]))||
    !matches(s.coast))return false;
  if(current(s)>=22&&!engine.JOBS.some(j=>j.name===s.job))return false;
  if(s.coast.log.length+Number(pending(s))!==ages.filter(a=>a<=current(s)).length)return false;
  try{engine.next(s);return true;}catch{return false;}
}

// Independent slot. Nothing here writes LIFE's original run, gallery or
// preferences. The current tab keeps playing even if storage is unavailable.
export function harborSave(engine,notice,storage=()=>localStorage){
  let raw=null,data=empty(),memoryOnly=false,reason='';
  function reload(){
    if(memoryOnly)return;
    try{
      raw=storage().getItem(key);
      const found=raw===null?empty():JSON.parse(raw);
      if(!valid(found,engine))throw Error('Unreadable save');
      data=found;
    }catch{
      memoryOnly=true;
      reason='保存先を読み取れません。元の記録は残し、このタブ内だけで遊びます。';
    }
  }
  function checkpoint(run,scorecard){
    let next={...data,run};
    if(run.complete){
      const row=postcard(run,scorecard);
      const seen={...data.seen};
      if(!seen[row.ending.id])seen[row.ending.id]=row.at;
      next={version:1,run:null,seen,count:data.count+1,
        album:[row,...data.album.filter(x=>x.id!==row.id)].slice(0,12)};
    }
    if(!memoryOnly){
      try{
        if(storage().getItem(key)!==raw){reload();return false;}
        const serialized=JSON.stringify(next);
        storage().setItem(key,serialized);
        raw=serialized;
      }catch{
        memoryOnly=true;
        reason='新しい進行はこのタブ内だけで保持します。以前の記録はそのままです。';
        notice(reason);
      }
    }
    data=next;
    return true;
  }
  reload();
  return {reload,checkpoint,get data(){return data;},get warning(){return reason;}};
}
