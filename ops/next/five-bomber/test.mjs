import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dictionary} from './apply.mjs';
import {lookup} from './answers.js';
import {check,crew,league,duel,daily,depart,target,step,replay,make,record,dateSeed,stops} from './rail.js';
import {ticket,crossing} from './tickets.js';
import {arrive,read,save,valid,unfold,fold,remember,resume,favorite,key} from './book.js';
import {railMonthly,railRoom} from './judge.mjs';

const input=readFileSync(process.argv[2],'utf8');
const {bank}=dictionary(input);
assert.equal(new Set(bank.map(q=>q.q)).size,100);
assert.equal(new Set(bank.map(q=>q.id)).size,100);
let answers=0,variants=0;
for(const [j,s] of stops.entries()){
  const q=bank.find(q=>q.id===s.id);
  assert.equal(q.answers.length,s.count);
  for(const [i,a] of q.answers.entries()){
    for(const name of [a.term,...a.aliases]){
      assert.equal(lookup(q,name),i);
      assert.equal(lookup(q,' '+name+'。 '),i);
      variants++;
    }
    for(let k=0;k<5;k++){
      const p=ticket(a,j+1,i+k);
      assert.equal(p.choices.length<=8,true);
      assert(!p.tip.includes('同じ活字'));
      assert.equal(p.parts.join(''),p.word);
      const sel=[];
      for(const letter of p.parts)sel.push(p.choices.findIndex((v,index)=>v===letter&&!sel.includes(index)));
      assert(crossing(p,sel));
      assert(!crossing(p,[...sel,sel[0]]));
      assert(!crossing(p,sel.slice(1)));
    }
    answers++;
  }
}
assert.equal(answers,887);
assert(variants>=3370);
const find=(id,x)=>lookup(bank.find(q=>q.id===id),x);
assert.equal(find('pref','北海'),-1);
assert.equal(find('pref','京都'),find('pref','キョウトフ'));
assert.equal(find('days','月曜び'),find('days','げつようび'));
for(const token of ['-2','1.3','a','1','0','23.3'])assert.equal(find('primes',token),-1);
assert.equal(find('primes','１３'),find('primes','13'));
assert.equal(find('days','月'),find('days','ゲツヨウビ'));
for(const count of [5,10]){
  for(const tier of [0,1,2]){
    const pool=bank.filter(q=>q.answers.length>=count&&(!tier||(tier===1?q.tier<=2:q.tier>=2)));
    assert(pool.length>=3);
  }
}
console.log('100 distinct questions, classic pools,',answers,'answers,',variants,'aliases,',answers*5,'tickets PASS');

const t=Date.parse('2026-12-31T15:00:00Z');
assert.equal(dateSeed(league,t-1),202612);
assert.equal(dateSeed(league,t),202701);
assert.equal(dateSeed(daily,t-1),20261231);
assert.equal(dateSeed(daily,t),20270101);
const run=(spec,k=0)=>{
  let s=depart(spec);
  while(!s.done)s=step(s,{n:s.n,a:k===3?-1:target(s),k});
  return s;
};
for(const invalid of [[crew,0],[duel,1.5],[league,'1'],['no',6],['rail-local',1,[1]],['rail-stop',1,[-1]],
  ['rail-school',5,[1,1]],['rail-link',5,[100]],['rail-school',6,[1,2,3,4]]])assert.throws(()=>make(...invalid));
const sample=run(make(league,202701));
const tape=record(sample);
assert.equal(sample.points,1800);
assert(!step(sample,{n:15,a:0,k:0}));
assert(railMonthly(tape,1800,t));
assert(!railMonthly(tape,1800,t-1));
assert(!railMonthly(tape,1799,t));
for(const extra of [{m:duel},{v:3},{extra:2},{seed:1},{turns:[[1,0]]},{turns:[[1,0],[1,0],...tape.turns.slice(2)]},
  {turns:[[0,0,'ignored'],...tape.turns.slice(1)]},{turns:[...tape.turns,[1,0]]}]){
  assert(!railMonthly({...tape,...extra},1800,t));
}
const initial=depart(make(league,1));
const expired=step(initial,{n:0,a:-1,k:3});
assert(!step(expired,{n:1,a:0,k:0}));
assert(!step(initial,{n:1,a:0,k:0}));
assert(!step(initial,{n:0,a:0,k:0,other:1}));
assert(!step(initial,{n:0,a:0,k:3}));
assert(!step(initial,{n:0,a:-1,k:1}));
assert(!step(initial,{n:0,a:target(initial)===0?1:0,k:1}));
assert(!step(initial,{n:0,a:0,k:7}));
for(const [i,k] of [0,1,2,3].entries()){
  const s=run(initial.spec,k);
  assert.equal(s.points,[1800,900,0,0][i]);
  assert.equal(s.tickets[1].stars,[3,1,0,0][i]);
  assert(check(s.spec,record(s),s.points));
}
const varied=[0,0,0,1,1],solo=make('rail-stop',1,[0]);
let demo=depart(solo);
for(const k of varied)demo=step(demo,{n:demo.n,k,a:target(demo)});
assert.equal(demo.tickets[0].stars,2);
assert.equal(demo.points,420);
assert(!replay(solo,[[-1,3]]));
const all=new Set();
for(let i=1;i<=10000;i++){
  const mode=[crew,duel,league,daily][i%4];
  const spec=make(mode,i);
  assert.deepEqual(spec,make(mode,i));
  assert.deepEqual(spec.ids.map(j=>stops[j].tier),[1,2,3]);
  assert.equal(new Set(spec.ids.map(j=>stops[j].line)).size,3);
  for(const j of spec.ids)all.add(j);
  const s=run(spec,i%3);
  assert(check(spec,record(s),s.points));
}
assert.equal(all.size,100);
console.log('10,000 consistent schedules, 150,000 connections, JST, ranks, invalid transcripts PASS');
const multi={mode:crew,seed:87,log:[],players:Array.from({length:5},(_,index)=>({index}))};
const share=run(make(crew,87));
for(const move of share.history){
  const msg={type:'move',move};
  assert(!railRoom(multi,(move.n+1)%5,msg));
  assert(railRoom(multi,move.n%5,msg));
  multi.log.push(msg);
}
assert(railRoom(multi,1,{type:'post',score:1800}));
assert(!railRoom(multi,1,{type:'post',score:1790}));
multi.players[4].out=true;
assert(!railRoom(multi,1,{type:'post',score:1800}));

const data=new Map(),temp=new Map();
const storage=map=>({getItem:k=>map.get(k)??null,setItem:(k,s)=>map.set(k,s)});
globalThis.localStorage=storage(data);
globalThis.sessionStorage=storage(temp);
if(!globalThis.navigator)Object.defineProperty(globalThis,'navigator',{value:{}});
const code=n=>n.toString(16).padStart(20,'0');
const race=run(make(duel,81));
remember(race,2,7,code(1),Date.now()+30000);
assert.equal(unfold(resume(81,2,7).entry).points,1800);
assert.equal(resume(81,2,8),null);
assert.equal(resume(81,1,7),null);
assert(!unfold({...fold(race,code(1),1234),points:20}));
assert(!unfold({...fold(race,code(1),1234),path:[0]}));
assert.equal(await arrive(run(make('rail-school',3,[0])),code(1),1),null);
assert.equal((await arrive(share,code(2),5)).stars.reduce((a,b)=>a+b),0);
assert.equal(await arrive(share,code(2),5),null);
for(let i=0;i<100;i++){
  const r=run(make('rail-stop',i+1,[i]));
  assert.equal((await arrive(r,code(3+i),1)).stars[i],3);
  await favorite(i);
}
assert.equal((await save(s=>{s.paint=6;})).paint,6);
const report=read();
assert(valid(report));
assert.equal(report.arrivals,101);
assert.equal(report.favorite.length,100);
assert.equal(report.recent.length,24);
assert.equal(report.stars.reduce((a,b)=>a+b),300);
const size=data.get(key).length;
for(const corrupt of ['{','X'.repeat(51201),'null','[]',...[
  {v:2},{paint:7},{stars:[]},{otherBest:302},{favorite:[6,6]},{arrivals:0},
  {recent:[report.recent[1],...report.recent.slice(1)]}].map(x=>JSON.stringify({...report,...x}))]){
  data.set(key,corrupt);
  assert.equal(read(),null);
  assert.equal(await favorite(3),null);
  assert.equal(await arrive(demo,code(8),1),null);
  assert.equal(data.get(key),corrupt);
}
console.log('5 seats, 100 stations, 300 stars, album size',size,'characters, duplicate & corrupt saves PASS');
