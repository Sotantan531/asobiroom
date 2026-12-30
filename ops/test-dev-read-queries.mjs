import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {DAY,floorDay,devPopularity,popularityPlan,countsRows,rangePieces,visitTotal,gameTotals,readCache} from './dev-read-queries.mjs';
const NOW=Date.parse('2026-12-26T12:34:56+09:00');
const ids={plays:'zero-dive',kyudo_play:'kyudo',sector_play:'sector-01',yacht_play:'yacht',missing_play:'missing'};
const keys=['site_visit',...Object.keys(ids)];
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec('CREATE TABLE zero_events(id TEXT PRIMARY KEY,delta_json TEXT NOT NULL,created INTEGER NOT NULL);CREATE INDEX zero_events_created ON zero_events(created);CREATE TABLE community_events(id TEXT,player_id TEXT,created INTEGER,xp INTEGER);');
 const insert=sql.prepare('INSERT INTO zero_events VALUES(?,?,?)');
 for(let day=0;day<120;day++)for(let i=0;i<100;i++)insert.run(day+'-'+i,JSON.stringify({site_visit:i%3,plays:1,kyudo_play:i%2,sector_play:i%4,yacht_play:i%5,best:200}),floorDay(NOW)-(day*DAY)+i*863999);
 for(const [i,ts] of [NOW,NOW-1,NOW-DAY,NOW-DAY-1,NOW-7*DAY,NOW-14*DAY,NOW-30*DAY,NOW+1,floorDay(NOW),floorDay(NOW)-1,0].entries())insert.run('b'+i,JSON.stringify({plays:3,site_visit:2}),ts);
 const run=(q,args)=>sql.prepare(q).all(...args);
 const calls=[];
 const db={prepare(q){assert.match(q,/^\s*(SELECT|WITH)\b/i);let args=[];return {bind(...a){args=a;return this},all(){calls.push({q,args});return {results:run(q,args)};},first(){return this.all().results[0]??null}}},batch:st=>st.map(x=>x.all())};
 function migrate(){for(const x of fs.readFileSync(new URL('./stats-rollups-v1.sql',import.meta.url),'utf8').split(/^-- statement$/m))sql.exec(x)}
 function oldCounts(lo,hi,g,start){
  const ex=g==='hour'?"strftime('%Y-%m-%dT%H:00',e.created/1000,'unixepoch','+9 hours')":g==='day'?"date(e.created/1000,'unixepoch','+9 hours')":g==='week'?"date(e.created/1000,'unixepoch','+9 hours','weekday 0','-6 days')":"strftime('%Y-%m',e.created/1000,'unixepoch','+9 hours')";
  const k=g?'CASE WHEN e.created>=? THEN '+ex+' END':'NULL';
  return ()=>db.prepare('SELECT '+k+' k,j.key metric,SUM(CAST(j.value AS INTEGER)) n FROM zero_events e,json_each(e.delta_json) j WHERE e.created>=? AND e.created<? AND j.key IN ('+keys.map(()=>'?').join(',')+') GROUP BY k,j.key').bind(...(g?[start]:[]),lo,hi,...keys).all();
 }
 return {sql,db,migrate,calls,oldCounts};
}
test('six popularity windows including future events, inclusive starts/exclusive ends, unset schema and invalid marker',async t=>{
 const {db,sql,migrate,calls}=fixture(t);
 const old=await devPopularity(db,NOW,ids);migrate();calls.length=0;
 assert.deepEqual(await devPopularity(db,NOW,ids),old);
 assert.equal(calls.length,2);
 const p=popularityPlan(NOW,Object.keys(ids));assert.ok(p.params.length<=100);
 const explain=sql.prepare('EXPLAIN QUERY PLAN '+p.sql).all(...p.params).map(x=>x.detail).join('\n');
 assert.match(explain,/SEARCH .*zero_events_created/);assert.match(explain,/SEARCH stats_counts_v1 USING PRIMARY KEY/);
 sql.exec("DELETE FROM stats_ready_v1");assert.deepEqual(await devPopularity(db,NOW,ids),old);
});
test('mixed ranges, charts, totals and all grain modes exactly match legacy',async t=>{
 const {db,migrate,oldCounts,sql}=fixture(t);migrate();
 for(const [lo,hi] of [[0,NOW+1],[floorDay(NOW),NOW+1],[NOW-14*DAY,NOW-7*DAY],[NOW-100*DAY,NOW-10*DAY],[NOW,NOW],[NOW,NOW-1]]){
  for(const grain of [null,'hour','day','week','month']){
   const start=Math.min(hi,Math.max(lo,NOW-31*DAY));const old=oldCounts(lo,hi,grain,start);
   const a=old().results,b=(await countsRows(db,lo,hi,keys,grain,start,old)).results;
   const sort=x=>x.map(r=>[r.k,r.metric,r.n]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
   assert.deepEqual(sort(b),sort(a),JSON.stringify({lo,hi,grain,start}));
  }
 }
 const old=(lo,hi)=>sql.prepare("SELECT COALESCE(SUM(CAST(json_extract(delta_json,'$.site_visit') AS INTEGER)),0) n FROM zero_events WHERE created>=?"+(hi===null?'':' AND created<?')).get(lo,...(hi===null?[]:[hi])).n;
 for(const [lo,hi] of [[0,null],[floorDay(NOW),NOW],[NOW-40*DAY,NOW],[NOW-5*DAY,null],[NOW,NOW]]) assert.equal((await visitTotal(db,lo,hi)).n,old(lo,hi));
 const a=await gameTotals(db,0,Object.keys(ids));
 assert.equal(a.length,4);assert.equal(a.find(r=>r.k==='plays').n,sql.prepare("SELECT SUM(json_extract(delta_json,'$.plays')) n FROM zero_events").get().n);
});
test('rollup invalidation and no retries on quota/other errors',async t=>{
 const {db,migrate,sql}=fixture(t);migrate();
 sql.prepare("UPDATE zero_events SET delta_json=? WHERE id='0-0'").run(JSON.stringify({plays:91}));
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM stats_ready_v1').get().n,0);
 const current=await devPopularity(db,NOW,ids);
 sql.exec('DROP TABLE stats_ready_v1;');assert.deepEqual(await devPopularity(db,NOW,ids),current);
 const busted={...db,batch:()=>{throw Error('daily limit exceeded')}};
 await assert.rejects(()=>devPopularity(busted,NOW,ids),/daily limit/);
});
test('cache shares in-flight, manual refresh bypasses completed cache, midnight and failures',async()=>{
 let now=NOW,n=0;const cache=readCache({ttl:60000,max:2,clock:()=>now});
 const load=async()=>++n;
 assert.deepEqual(await Promise.all([cache('a',load),cache('a',load)]),[1,1]);
 assert.equal(await cache('a',load),1);
 assert.equal(await cache('a',load,{force:true}),2);
 now=floorDay(now)+DAY;assert.equal(await cache('a',load),3);
 await assert.rejects(()=>cache('b',()=>{throw Error('fail')}));
 assert.equal(await cache('b',load),4);
});
test('unsupported metrics bypass day rollups to preserve historical semantics',async t=>{
 const {db,migrate,sql}=fixture(t);migrate();
 const results=await gameTotals(db,0,['best']);
 assert.equal(results[0].n,sql.prepare("SELECT SUM(json_extract(delta_json,'$.best')) n FROM zero_events").get().n);
});
