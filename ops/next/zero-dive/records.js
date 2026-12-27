import {vault,natural,plain,sequence,dateSeed,randomSeed} from '../core/vault.js';
import {catalog,specimen,vessels,lesson} from './creatures.js';

const id=n=>natural(n,100000)&&n>0;
const record=row=>plain(row)&&natural(row.first,8640000000000000)&&
  natural(row.frames)&&row.frames>0&&natural(row.best,3)&&row.best>0;
const valid=d=>plain(d)&&natural(d.ship,vessels.length-1)&&natural(d.zone,10)&&
  plain(d.shots)&&Object.entries(d.shots).every(([k,v])=>specimen(k)&&record(v))&&
  plain(d.review)&&Object.entries(d.review).every(([k,v])=>id(Number(k))&&
    plain(v)&&natural(v.errors)&&natural(v.wins)&&typeof v.todo==='boolean')&&
  natural(d.dives)&&natural(d.deepest,10)&&
  (d.pause===null||validTrip(d.pause));
export const log=vault('zero-dive-survey',()=>({
  ship:0,zone:0,shots:{},review:{},dives:0,deepest:0,pause:null
}),valid);
export const amount=data=>Object.keys(data.shots).length;
function revise(d,qid,ok){
  const row=d.review[qid]??={errors:0,wins:0,todo:false};
  row.todo=!ok;
  if(ok)row.wins++;else row.errors++;
}
export function answer(qid,ok){
  if(!id(qid)||typeof ok!=='boolean')return false;
  return log.change(d=>revise(d,qid,ok));
}
export function missed(questions,stats,record=log.read()){
  return questions.filter(q=>{
    if(q.archived)return false;
    const v=record.review[q.id],legacy=stats?.perQuestion?.[q.id];
    return v?v.todo:legacy&&legacy.tries>legacy.right;
  }).sort((a,b)=>(record.review[b.id]?.errors||0)-(record.review[a.id]?.errors||0));
}
export function photograph(id,grade){
  if(!specimen(id)||!natural(grade,3)||!grade)return false;
  const t=Date.now();
  return log.change(d=>{
    const entry=d.shots[id]??={first:t,best:grade,frames:0};
    entry.best=Math.max(entry.best,grade);
    entry.frames++;
    d.zone=Math.max(d.zone,specimen(id).zone);
  });
}
export function select(n){
  if(!natural(n,vessels.length-1))return;
  return log.change(d=>{
    if(vessels[n].goal>amount(d))return false;
    d.ship=n;
  });
}
function shuffle(rows,random){
  const copy=rows.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
export function draw(questions,topics,seed){
  const rng=sequence(seed);
  const source=shuffle(questions.filter(q=>!q.archived),rng),used=new Set(),results=[];
  const stages=[q=>q.practice||q.category==='海',q=>q.category==='時間'||q.category==='生活',
    q=>q.category==='地理',q=>q.category==='科学'||q.category==='宇宙'];
  const key=q=>topics.get(q.id)??q.id;
  for(let i=0;i<10;i++){
    const available=source.filter(q=>!used.has(key(q)));
    const next=(i<stages.length&&available.find(stages[i]))||available[0];
    if(!next)throw Error('Insufficient survey questions');
    used.add(key(next));results.push(next);
  }
  return results;
}
export const voyageSeed=day=>dateSeed(day,861);
const validTrip=t=>plain(t)&&id(t.version)&&t.version===1&&['daily','survey'].includes(t.mode)&&
    natural(t.seed)&&t.seed>0&&typeof t.started==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t.started)&&
    Array.isArray(t.ids)&&t.ids.length===10&&t.ids.every(id)&&new Set(t.ids).size===10&&
    Array.isArray(t.attempts)&&t.attempts.length<10&&t.attempts.every(n=>natural(n,12))&&
    typeof t.uuid==='string'&&/^[a-z0-9-]{8,40}$/.test(t.uuid);
export function expedition(mode,questions,topics,day,seed,classic){
  const src=new Map(questions.map(q=>[q.id,q]));
  const used=seed||(mode==='daily'?voyageSeed(day):randomSeed());
  let list;
  if(mode==='units')list=lesson.map(([i])=>src.get(i));
  else if(mode==='review')list=missed(questions,classic).slice(0,10);
  else list=draw(questions,topics,used);
  if(!list.length||list.some(q=>!q||q.archived))return null;
  return {mode,seed:used,version:1,started:day,ids:list.map(q=>q.id),attempts:[],uuid:crypto.randomUUID()};
}
export function depth(trip,lookup){
  return trip.attempts.reduce((n,v,i)=>n+Number(lookup.get(trip.ids[i])?.zeros===v),0);
}
export function resumable(data,lookup){
  const saved=data.pause;
  return validTrip(saved)&&saved.ids.every(i=>lookup.has(i))?structuredClone(saved):null;
}
export function checkpoint(trip,replace=null){
  if(!validTrip(trip)||trip.attempts.length)return false;
  const state=structuredClone(trip);
  return log.change(d=>{
    if(d.pause&&d.pause.uuid!==replace)return false;
    d.pause=state;
  });
}
// Each attempt, including the final one, is a single compare-and-advance.
// A resumed tab can never rewind another tab or clear a new voyage.
export function commitAnswer(trip,lookup){
  const state=structuredClone(trip);
  const i=state.attempts.length-1,q=lookup.get(state.ids[i]);
  if(!q||!natural(state.attempts[i],12))return false;
  return log.change(d=>{
    const last=state.ids.length===i+1;
    if(['daily','survey'].includes(state.mode)){
      if(!d.pause||d.pause.uuid!==state.uuid||d.pause.attempts.length!==i||
        d.pause.attempts.some((n,j)=>n!==state.attempts[j])||
        d.pause.ids.some((n,j)=>n!==state.ids[j]))return false;
      d.pause=last?null:state;
    }
    revise(d,q.id,state.attempts[i]===q.zeros);
    if(!['daily','survey','challenge'].includes(state.mode))return;
    const best=depth(state,lookup);
    d.zone=Math.max(d.zone,best);
    if(last){
      d.deepest=Math.max(d.deepest,best);
      d.dives++;
    }
  });
}
