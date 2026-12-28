// Local SQLite only. No Cloudflare account, remote request or user data.
// Include the same indexes and schema, with the normal transaction adapter.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {calendar,gameBoard} from './board.mjs';
const input=p=>readFileSync(new URL(p,import.meta.url),'utf8');
export function prepare(){
  const db=new DatabaseSync(':memory:');
  for(const path of ['../../social-dev-schema.sql','../../friends-schema.sql','schema.sql'])db.exec(input(path));
  const plans=new Set();
  let read=0,written=0,examining=process.argv.includes('--plans');
  const storage={
    sql:{exec(text,...params){
      const stmt=db.prepare(text);
      if(examining){
        const plan=db.prepare('EXPLAIN QUERY PLAN '+text).all(...params);
        for(const entry of plan)plans.add(entry.detail);
      }
      const data=stmt.all(...params);
      read+=data.length;
      const rowsWritten=/^\s*(UPDATE|INSERT|DELETE)/.test(text)?db.prepare('SELECT changes() n').get().n:0;
      written+=rowsWritten;
      return {toArray:()=>data,rowsWritten};
    }},
    transactionSync(fn){
      db.exec('BEGIN');
      try{const out=fn();db.exec('COMMIT');return out;}
      catch(e){db.exec('ROLLBACK');throw e;}
    }
  };
  return {db,storage,plans,stop:()=>examining=false,rows:()=>({read,written})};
}
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
const start=Date.parse('2026-12-27T23:00:00+09:00');
const id=n=>'private-'+String(n).padStart(6,'0');
async function exercise(n){
  const {db,plans,storage,stop,rows}=prepare();
  const seed=db.prepare('INSERT INTO player_profiles(player_id,name,name_key,created,updated) VALUES(?,?,?,?,?)');
  const entry=db.prepare("INSERT INTO lounge_entries_v1 VALUES (?,'bowling','dev',?)");
  const scores=db.prepare("INSERT INTO lounge_scores_v1(owner,game,slot,season,score,day,published) VALUES (?,'bowling','all','all',?,?,1)");
  const member=db.prepare('INSERT INTO friend_settings_v1(owner,code) VALUES(?,?)');
  const pair=db.prepare("INSERT INTO friend_pairs_v1(lo,hi,ref,actor,state,updated) VALUES(?,?,?,?,?,?)");
  const first=calendar(start);
  const all=Array.from({length:n},(_,n)=>({owner:id(n),score:1+(n*71)%300}));
  storage.transactionSync(()=>{
    for(const [i,row] of all.entries()){
      const name='sample-'+i;
      seed.run(row.owner,name,name,start,start);
      entry.run(row.owner,start);
      scores.run(row.owner,row.score,first.today);
      if(i<83){
        member.run(row.owner,'pair-'+i);
        if(i)pair.run(id(0),row.owner,'pair-'+i,id(0),i<81?'accepted':'blocked',start);
      }
    }
  });
  const read=(n,friends,now=start+7200000)=>gameBoard(storage,id(n),{},
    {action:'gameRead',game:'bowling',period:'all',friends,playerId:id(n),sessionToken:''},now);
  const marks=[],burst=process.argv.includes('--burst')?100:12;
  for(let i=0;i<=burst;i++){
    const t=performance.now();
    const response=await read(i%9,false).json();
    marks.push(performance.now()-t);
    const mine=all[i%9],blocked=i%9?0:2;
    const visible=all.filter((_,k)=>!blocked||k<81||k>82);
    assert.equal(response.size,n-blocked);
    assert.equal(response.me.rank,visible.filter(r=>r.score>mine.score).length+1);
    assert.equal(response.me.change,0);
    if(!i){
      const f=await read(0,true).json();
      assert.equal(f.size,81);
      assert.equal(f.me.rank,81);
      stop();
    }
  }
  const cold=marks.shift(),warm=median(marks);
  const before=rows();
  const msg=await read(1,false).json();
  const after=rows();
  const writes=after.written-before.written;
  assert.equal(writes,0);
  if(process.argv.includes('--plans')&&n===100)console.log([...plans].join('\n'));
  console.log(JSON.stringify({players:n,coldMS:+cold.toFixed(3),warmMS:+warm.toFixed(3),requests:burst,
    p95MS:+marks[Math.ceil(.95*burst)-1].toFixed(3),rowsReturned:after.read-before.read,
    warmWrites:writes,response:Buffer.byteLength(JSON.stringify(msg)),pages:db.prepare('PRAGMA page_count').get().page_count}));
  db.close();
}
if(import.meta.main){
  // Do not count the first import of the Node web-platform API.
  await Response.json({}).json();
  for(const n of [100,1000,10000])await exercise(n);
}
