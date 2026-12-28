// Indexed reads and capacity estimates using the exact deployed SQL text.
// This opens in-memory SQLite databases only, never D1 or a real DO.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {challenge,expandedAt} from './daily.mjs';
import {legalMove} from './sport-shared.mjs';

const src=readFileSync(new URL('../ops/daily-gp-worker.mjs',import.meta.url),'utf8');
const statements=Array.from(src.matchAll(/this\.sql\.exec\(\s*(["'\x60])([\s\S]*?)\1/g),m=>m[2]);
const schema=statements.filter(s=>s.startsWith('CREATE'));
const reads=statements.filter(s=>s.startsWith('SELECT'));
assert.equal(schema.length,4);
assert.equal(reads.length,6);
function db(){
  const d=new DatabaseSync(':memory:');
  for(const statement of schema)d.exec(statement);
  return d;
}
const size=d=>d.prepare('PRAGMA page_size').get().page_size*d.prepare('PRAGMA page_count').get().page_count;
const token='a'.repeat(64);
const ticket='4e2ac3be-b3bc-476f-9368-7fc2e9d6001f';
const commands={
  kyudo:[1680,4120,4000,-120,-123,-122,313,442,13000,0,btoa('x'.repeat(130))],
  bowling:[35,3011,-210,7900]
};
function journal(id){
  const move=commands[id];
  assert(legalMove(id,move));
  const strokes=Array.from({length:id==='kyudo'?4:3},(_,i)=>({
    move,points:id==='kyudo'?1100:1100+i*100,min:(id==='kyudo'?17120:0)*(i+1)+i*220
  }));
  return {json:JSON.stringify(id==='kyudo'?strokes:{strokes,last:3600,opened:expandedAt}),strokes};
}
function plans(){
  const d=db();
  for(const sql of reads){
    const params=Array(sql.split('?').length-1).fill(0);
    const query=d.prepare('EXPLAIN QUERY PLAN '+sql).all(...params);
    const plan=query.map(row=>row.detail).join(' / ');
    console.log(sql,' -> ',plan);
    assert(!plan.includes('TEMP B-TREE')&&!/SCAN (inputs|totals)/.test(plan));
    if(sql.includes('best FROM entries'))assert(plan.includes('top_scores'));
    if(sql.includes('token=?'))assert(plan.includes('INDEX')||plan.includes('PRIMARY KEY'));
    if(plan.includes('SCAN entries'))assert(sql.includes('LIMIT 10')&&plan.includes('COVERING INDEX'));
  }
  d.close();
}

function dailyRows(id,n){
  const board=db(),split=id==='bowling';
  const lanes=split?Array.from({length:16},db):[board];
  const add=board.prepare('INSERT INTO entries(token,ticket,opened,envelope,last,best) VALUES(?,?,?,0,?,?)');
  const inserts=lanes.map(store=>store.prepare('INSERT INTO inputs VALUES(?,?,?)'));
  const {json,strokes}=journal(id);
  const stores=new Set([board,...lanes]);
  for(const d of stores)d.exec('BEGIN');
  for(let i=0;i<n;i++){
    const key=(i%16).toString(16)+i.toString(16).padStart(63,'0');
    const value=split?[3600,2300,0,100][i%4]:i%4*1000+i%130;
    add.run(key,ticket,expandedAt,value,value);
    inserts[i%inserts.length].run(key,ticket,json);
  }
  board.prepare('INSERT INTO totals VALUES(1,?)').run(n);
  for(const d of stores)d.exec('COMMIT');
  const pages=[...stores].reduce((sum,d)=>sum+size(d),0);
  const nearest=reads.find(sql=>sql.startsWith('SELECT COUNT'));
  const rank=board.prepare(nearest);
  for(const bound of [-1,0,1,99,100,2000,2300,3600,5000]){
    const {n:better,next}=rank.get(bound);
    const all=board.prepare('SELECT COUNT(*) AS n, MIN(best) AS next FROM entries WHERE best>?').get(bound);
    assert.equal(better,Math.min(100,all.n));
    assert.equal(next,all.next);
  }
  for(const d of stores)d.close();
  // Each entrant opts in once, completes a session, then refreshes once.
  // Table mutations and index estimates exclude retries, creation of
  // schemas, retention alarms, headers, static assets and other products.
  const s=strokes.length;
  const worker=3+s,objects=worker+Number(split);
  const readModel=objects+2*(10+1+100)+(split?0:s+1);
  const writes=s+3+Number(split);
  const event=challenge(expandedAt+(split?0:3*86400000));
  assert.equal(id,event.id);
  const {day}=event;
  const score=strokes.reduce((a,b)=>a+b.points,0);
  const table={day,id,top:Array.from({length:10},()=>({rank:1,score})),
    count:n,own:{score,rank:1,next:null}};
  const incoming=[{action:'begin',day,id,token,envelope:0},...strokes.map(({move},index)=>
    ({action:'stroke',day,ticket,token,index,move})),{action:'submit',day,token,ticket,score,moves:[]},
    {action:'board',day,token}];
  const outgoing=[{...event,ticket},...strokes.map(({points},index)=>({day,id,index,points})),table,table];
  const bytes=rows=>rows.reduce((a,r)=>a+Buffer.byteLength(JSON.stringify(r)),0);
  assert(incoming.every(v=>bytes([v])<=1024));
  return {id,n,workers:n*worker,doCalls:n*objects,indexedRowsCap:n*readModel,
    tableMutations:n*writes,estimatedIndexInserts:n*2,
    sampleBytes:n*(bytes(incoming)+bytes(outgoing)),sqliteBytes:pages};
}
plans();
for(const id of ['kyudo','bowling'])
  for(const n of [100,1000,10000])console.log(JSON.stringify(dailyRows(id,n)));
