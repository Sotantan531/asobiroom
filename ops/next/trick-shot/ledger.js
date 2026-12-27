import {actor,cursor,stages,tally,validThrow} from './referee.js';
import {score} from './gates.js';

export const gradesKey='asobiroom.dev.trick-shot.studio.v1';
export const kinds={ring:'一室チャレンジ',today:'本日の三室',pair:'交代リレー',tour:'三室ツアー',crew:'通信リレー'};
export const day=t=>Number(new Date(t+32400000).toISOString().slice(0,10).replaceAll('-',''));
export const slots=run=>run.count===1?3:run.count;
export const route=run=>run.kind==='ring'?[run.seed-1]:stages(run.seed);
export const turn=(run,absent=[])=>cursor(run.log,slots(run),absent,route(run).length);
export const done=(run,absent)=>turn(run,absent)===slots(run)*route(run).length;
export const who=(run,n=turn(run))=>actor(n,run.count);
export const total=run=>tally(route(run),slots(run),run.log);
export const newRun=(kind,seed,count=1,now=Date.now())=>({kind,at:now,count,seed,log:[]});
const n=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const ok=v=>{if(!v)throw Error('Unknown ledger');};
const fields=(o,f)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(' ')===f;
const stamp=t=>n(t,1,8639999000000000);
const arr=(list,len)=>Array.isArray(list)&&list.length<=len;
export function validRun(run){
  if(!fields(run,'at count kind log seed')||!stamp(run.at))return false;
  const {kind,count,seed,log}=run;
  if(!['ring','today','pair','tour'].includes(kind)||!n(seed,1,kind==='ring'?30:2147483647)||
      (kind==='today'&&seed!==day(run.at))||!(kind==='pair'?n(count,2,4):count===1))return false;
  return arr(log,slots(run)*route(run).length)&&log.every((row,i)=>fields(row,'index move')&&
    row.index===who(run,i)&&validThrow(row.move)&&row.move.n===i);
}
export function append(run,index,move){
  if(!validRun(run)||done(run)||move?.n!==turn(run)||who(run)!==index||!validThrow(move))throw Error('Invalid turn');
  return {...run,log:[...run.log,{move,index}]};
}
const blank=()=>({v:1,open:null,records:[],daily:[],best:Array(30).fill(null)});
function unpack(raw){
  if(raw===null)return blank();
  ok(raw.length<64000);
  const data=JSON.parse(raw);
  ok(fields(data,'best daily open records v')&&data.v===1);
  const {open,best,records,daily}=data;
  ok(open===null||validRun(open)&&!done(open));
  ok(arr(records,12)&&records.every(r=>validRun(r)&&done(r)));
  ok(arr(daily,31)&&daily.every(row=>fields(row,'date score')&&n(row.date,10000101,99991231)&&n(row.score,0,3000)));
  ok(arr(best,30)&&best.length===30&&best.every(r=>r===null||fields(r,'at move')&&stamp(r.at)&&validThrow(r.move)));
  return data;
}
export function ledger(access=()=>localStorage){
  let data=blank(),raw,warning='';
  function read(){
    if(warning)return;
    try{
      const t=access().getItem(gradesKey);
      if(raw!==t){data=unpack(t);raw=t;}
    }catch{warning='端末の記録を保護しました。今回はこのタブでのみ進行を保存します。';}
  }
  function store(next){
    if(!warning)try{
      if(access().getItem(gradesKey)!==raw){
        warning='別のタブの記録を保護しました。今回はこのタブだけで続行します。';
      }else{
        const t=JSON.stringify(next);
        access().setItem(gradesKey,t);
        raw=t;
      }
    }catch{warning='端末の空き容量を確認してください。このタブを閉じると今回の進行は失われます。';}
    data=next;
  }
  function save(run){
    if(!validRun(run))throw Error('Progress');
    const last=run.log.at(-1);
    const next={...data,open:run};
    if(last){
      const i=route(run)[Math.floor(last.move.n/slots(run))];
      const prev=data.best[i];
      if(!prev||score(i,last.move)>score(i,prev.move)){
        next.best=data.best.slice();
        next.best[i]={at:Date.now(),move:last.move};
      }
    }
    if(done(run)){
      next.open=null;
      // The same attempt cannot be counted a second time after a resume.
      if(next.records.some(r=>r.at===run.at))return;
      next.records=[run,...data.records].slice(0,12);
      if(run.kind==='today'){
        const before=data.daily.find(row=>row.date===run.seed);
        const row={date:run.seed,score:Math.max(before?.score||0,total(run).score)};
        next.daily=[row,...data.daily.filter(d=>d!==before)].sort((a,b)=>b.date-a.date).slice(0,31);
      }
    }
    store(next);
  }
  read();
  return {save,read,get data(){return data;},get warning(){return warning;}};
}
