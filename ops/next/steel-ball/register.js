import {pair,dies} from './coupling.js';
import {shift,month,ok,proof,verify} from './gauge.js';
import {station,series,assemble} from './order.js';
export const bookKey='asobiroom:next:steel-ball:press:v1';
export const teamKey='asobiroom:next:steel-ball:seat:v1';
export const tableKey='asobiroom:next:steel-ball:table:v1';
const blank=()=>({v:1,lines:Array(12).fill(null),monthly:null,alloy:0,
  vibrate:false,show:true,assisted:true});
const protectedText='この画面のみ記録。以前の保存データを保護中です。';
const exhausted='保存できませんでした。記録はこの画面を離れると消えます。';

export function readRecord(raw){
  const value=raw===null?blank():JSON.parse(raw);
  if(value?.v===1&&!Object.hasOwn(value,'pairs'))value.pairs=Array(dies.length).fill(null);
  if(value?.v!==1||!Array.isArray(value.pairs)||value.pairs.length!==dies.length||!Array.isArray(value.lines)||value.lines.length!==12||
    !ok(value.alloy,0,5)||!['vibrate','show','assisted'].every(k=>typeof value[k]==='boolean'))throw Error('Version');
  const reports=value.lines.map((row,k)=>row===null?null:assemble(station(k),[row]));
  const completed=reports.filter(r=>r?.hits).length;
  const stars=reports.reduce((sum,r)=>sum+(r?.stars||0),0);
  const tier=stars===36?4:completed===12?3:completed>=6?2:completed>=3?1:0;
  const pairs=value.pairs.map((rows,k)=>{
    if(rows===null)return null;
    const run=assemble(pair(k),rows);
    if(!run.done)throw Error('Damaged pair');
    return run;
  });
  const sealed=pairs.every(r=>r?.seal);
  const seals=pairs.reduce((n,r)=>n+(r?.seal||0),0);
  if(value.alloy===5?!sealed:tier<value.alloy)throw Error('Not unlocked');
  let cup=null;
  if(value.monthly!==null){
    const m=value.monthly;
    cup=assemble(series('month',m.seed),m.rows);
    if(!cup.done||!verify(shift,m.seed,m,cup.score))throw Error('Monthly format');
  }
  return {value,reports,completed,stars,tier,cup,pairs,seals,sealed};
}
export class Register{
  constructor(){
    this.state=readRecord(null);
    this.refresh();
  }
  refresh(){
    try{
      const raw=localStorage.getItem(bookKey);
      if(raw!==this.last){
        this.state=readRecord(raw);
        this.last=raw;this.note='';
      }
      return true;
    }catch{this.note=protectedText;return false}
  }
  best(spec){
    if(spec.type==='line')return this.state.reports[spec.k];
    if(spec.type==='pair')return this.state.pairs[spec.pair];
    if(spec.type==='month'&&this.state.cup?.spec.seed===spec.seed)return this.state.cup;
    return null;
  }
  change(mutator){
    const writable=this.refresh();
    const q=this.state.value;
    const next={...q,lines:q.lines.slice(),pairs:q.pairs.slice()};
    if(!mutator(next))return false;
    const raw=JSON.stringify(next);
    this.state=readRecord(raw);
    if(writable)try{
      if(localStorage.getItem(bookKey)!==this.last)throw Error('Concurrent update');
      localStorage.setItem(bookKey,raw);
      this.note='';this.last=raw;
    }catch{this.note=exhausted}
    return true;
  }
  save(run){
    const {spec,rows,stars,score}=run;
    if(!run.done||spec.target!=null||!(spec.type==='line'||spec.type==='pair'||spec.type==='month'&&spec.seed===month()))return false;
    return this.change(next=>{
      const best=this.best(spec);
      if(best){
        if(spec.type==='line'&&(stars<best.stars||stars===best.stars&&score<=best.score))return false;
        if(spec.type==='month'&&score<=best.score)return false;
        if(spec.type==='pair'&&(run.seal<best.seal||run.seal===best.seal&&score<=best.score))return false;
      }
      if(spec.type==='line')next.lines[spec.k]=rows[0];
      else if(spec.type==='pair')next.pairs[spec.pair]=rows;
      else next.monthly=proof(shift,spec.seed,rows);
      return true;
    });
  }
}

// Only completed shots become part of a saved round. If the tab is reloaded
// during the simulation, the unfinished shot can be attempted again.
export class Resume{
  constructor(spec,seat){
    this.key=seat?teamKey:tableKey;
    this.id=seat?'press-'+[seat.seed,seat.turn,seat.index,spec.mode].join('-'):'table';
    this.seat=seat;
    this.spec=spec;
    this.pull();
  }
  pull(){
    try{
      const raw=sessionStorage.getItem(this.key);
      if(raw===null)return;
      const u=JSON.parse(raw);
      if(u?.v!==1||typeof u.id!=='string')throw Error('Unknown match');
      if(u.id!==this.id){
        if(!this.seat)throw Error('Unknown table');
        return;
      }
      const spec=series(u.type,u.seed,u.players);
      if(this.spec&&this.seat&&(spec.seed!==this.spec.seed||spec.type!==this.spec.type)||
        !this.seat&&spec.type!=='club')throw Error('Changed match');
      this.run=assemble(spec,u.rows);
    }catch(e){
      this.unsaved=true;
      if(e?.name!=='SecurityError')this.invalid=true;
    }
  }
  update(run){
    this.run=run;
    if(this.invalid)return;
    const {spec:{type,players,seed},rows}=run;
    try{
      sessionStorage.setItem(this.key,JSON.stringify({v:1,id:this.id,type,players,seed,rows}));
      this.unsaved=false;
    }catch{this.unsaved=true}
  }
  clearTable(){
    if(this.invalid||this.seat)return;
    try{sessionStorage.removeItem(this.key);this.run=null}catch{this.run=null;this.unsaved=true}
  }
}
