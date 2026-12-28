// Uses only the existing D1 schema in a temporary in-memory SQLite DB.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {discover} from './reader.mjs';
import {mark} from './panels.js';

const now=Date.parse('2026-12-28T23:59:59+09:00');
const day=86400000;
const live=['bowling','darts','choice-ten','sector-01','reversi'].map(id=>[id,null]);
const input=new URL('../../dev-usage-schema.sql',import.meta.url);
class Local {
  constructor(t){
    this.db=new DatabaseSync(':memory:');
    t.after(()=>this.db.close());
    this.db.exec('CREATE TABLE zero_events(created INTEGER)');
    this.db.exec(readFileSync(input,'utf8'));
    this.count=0;
    this.plans=new Set();
    const insert=this.db.prepare("INSERT INTO dev_usage_events VALUES (?,?,?,?,?,?)");
    let sequence=0;
    this.add=(key,user,starts,time=now-30000,kind='play')=>{
      for(let i=0;i<starts;i++)insert.run(String(sequence++),'local-'+user,kind,key,time,time);
    };
    const online=this.db.prepare('INSERT INTO dev_presence VALUES(?,?,?,?)');
    this.online=(key,n,time=now-30000,playing=1)=>{
      for(let i=0;i<n;i++)online.run('local-'+sequence++,key,playing,time);
    };
    this.time=now;
    this.queries=discover([...live,['young',now-day+1]],()=>this.time);
  }
  async ask(kind='repeat',status=200,opts={}){
    const url=new URL('https://asobiroom-dev.aza106302.workers.dev/dev/refresh/next/discovery/'+kind);
    const response=await this.queries(new Request(url,opts),{DB:this},url);
    assert.equal(response.status,status);
    assert.match(response.headers.get('Cache-Control'),/no-store/);
    assert.match(response.headers.get('X-Robots-Tag'),/noindex/);
    const text=await response.text();
    assert.doesNotMatch(text,/local-|browser|session|received|INSERT|DELETE|private/i);
    return text?JSON.parse(text):null;
  }
  prepare(sql){
    assert.match(sql,/^WITH recent/);
    assert.doesNotMatch(sql,/\b(?:INSERT|UPDATE|DELETE|REPLACE|PRAGMA|DROP|ALTER|CREATE)\b|;/i);
    this.count++;
    const stmt=this.db.prepare(sql);
    return {bind:(...args)=>({all:async()=>{
      for(const row of this.db.prepare('EXPLAIN QUERY PLAN '+sql).all(...args))this.plans.add(row.detail);
      const before=this.db.prepare('SELECT total_changes() n').get().n;
      const results=stmt.all(...args);
      assert.equal(this.db.prepare('SELECT total_changes() n').get().n,before);
      return {results};
    }})};
  }
}
test('public titles only, unique players, privacy threshold and last 90 seconds',async t=>{
  const l=new Local(t);
  l.online('sector-09',2);
  l.online('sector-01',1);
  l.online('reversi',2);
  l.online('bowling',4,now-90000);
  l.online('secret',10);
  l.online('darts',7,now-90001);
  l.online('reversi',4,now+1);
  l.online('darts',5,now-8000,0);
  l.online('',10);
  const p=await l.ask('playing');
  assert.deepEqual(p.rows,[{game:'bowling',people:4},{game:'sector-01',people:3}]);
  l.time+=29999;
  assert.deepEqual(await l.ask('playing'),p);
  l.time++;
  assert.deepEqual((await l.ask('playing')).rows,[{game:'reversi',people:6},
    {game:'sector-01',people:3}]);
  assert.equal(l.count,2);
  assert.ok([...l.plans].some(v=>v.startsWith('SEARCH dev_presence USING INDEX dev_presence_seen')));
});
test('one day starts, alias, denominator, publication, requests coalesced, range-index lookup',async t=>{
  const l=new Local(t);
  for(let i=0;i<15;i++){
    l.add('bowling',i,1);
    if(i<3)l.add('bowling',i,4,now-day);
    if(i<9)l.add('choice-ten',i,22);
    if(i<10){
      l.add('sector-09',i,1);
      if(i<5)l.add('sector-01',i,1);
    }
    l.add('secret',i,55);
    l.add('young',i,35);
    l.add('darts',i,7,now-day-1);
    l.add('darts',i,7,now-10,'visit');
    l.add('darts',i,7,now+10);
    l.add('reversi',i,1);
    if(i<5)l.add('reversi',i,1);
  }
  const expected=[{game:'sector-01',people:10,repeats:5},{game:'reversi',people:15,repeats:5},
    {game:'bowling',people:15,repeats:3}];
  const results=await Promise.all(Array.from({length:50},()=>l.ask()));
  for(const data of results)assert.deepEqual(data.rows,expected);
  assert.equal(l.count,1);
  assert.ok([...l.plans].some(v=>v.includes('SEARCH dev_usage_events USING COVERING INDEX dev_usage_created')));
  assert.ok([...l.plans].every(v=>!/^SCAN dev_/.test(v)));
  l.time+=3600000;
  await l.ask();
  assert.equal(l.count,2);
});
test('route and sample ceiling, no rankings based on a clipped window',async t=>{
  const l=new Local(t);
  for(const bad of ['repeat?before=1000','raw','playing/','constructor','__proto__'])await l.ask(bad,404);
  await l.ask('playing',405,{method:'POST'});
  await l.ask('repeat',403,{headers:{Origin:'https://unrelated.invalid'}});
  await l.ask('playing',403,{headers:{'Sec-Fetch-Site':'cross-site'}});
  assert.equal(await l.ask('playing',200,{method:'HEAD'}),null);
  assert.equal(l.count,0);
  l.db.exec('BEGIN');
  for(let i=0;i<10000;i++)l.add('darts',i,4);
  l.online('bowling',601);
  l.db.exec('COMMIT');
  for(const kind of ['playing','repeat']){
    const d=await l.ask(kind);
    assert.equal(d.coverage,'limited');
    assert.deepEqual(d.rows,[]);
  }
  l.queries=discover(live,()=>now);
  l.db.exec('DROP TABLE dev_presence');
  await l.ask('playing',503);
  await l.ask('playing',503);
  assert.equal(l.count,3);
});
test('separate isolates share sanitized public aggregates and re-check freshness',async t=>{
  const l=new Local(t);
  const bag=new Map();
  const edge={open:async()=>({put:async(k,r)=>bag.set(k,await r.text()),match:async k=>bag.has(k)?new Response(bag.get(k)):undefined})};
  l.online('darts',5);
  for(let i=0;i<3;i++){
    l.queries=discover(live,()=>l.time,edge);
    const result=await l.ask('playing');
    assert.equal(result.rows.length,1);
    assert.equal(l.count,1);
  }
  assert.equal(bag.size,1);
  assert.doesNotMatch([...bag.values()][0],/local-/);
  l.time+=90000;
  l.queries=discover(live,()=>l.time,edge);
  assert.deepEqual((await l.ask('playing')).rows,[]);
  assert.equal(l.count,2);
});
test('one badge, real dates, private and empty states',()=>{
  const game={id:'darts',dev:false};
  const recent={date:'2026-12-27'};
  assert.equal(mark(game,null,[],now),null);
  assert.equal(mark({...game,dev:true},recent,['darts'],now),null);
  assert.equal(mark(game,null,['darts'],now).key,'hot');
  assert.equal(mark(game,recent,['darts'],now).key,'update');
  assert.equal(mark({...game,publishedAt:'2026-12-28'},recent,['darts'],now).key,'new');
  assert.equal(mark(game,{date:'2026-12-30'},[],now),null);
  assert.equal(mark(game,recent,[],now+15*day),null);
});
test('larger snapshots, cache age and no sample-size leakage',async t=>{
  const l=new Local(t);
  for(let i=0;i<2700;i++)l.add('bowling',i,3);
  l.online('bowling',160);
  l.online('shogi',2);
  const bag=new Map();
  const edge={open:async()=>({put:async(k,r)=>bag.set(k,await r.text()),match:async k=>bag.has(k)?new Response(bag.get(k)):undefined})};
  l.queries=discover(live,()=>l.time,edge);
  const group=await l.ask();
  assert.equal(group.ttl,6*3600000);
  const recent=await l.ask('playing');
  assert.equal(recent.ttl,90000);
  assert.deepEqual(recent.rows,[{game:'bowling',people:160}]);
  assert.doesNotMatch([...bag.values()].join(''),/samples|shogi|local-/);
  l.time+=89999;
  l.queries=discover(live,()=>l.time,edge);
  assert.deepEqual(await l.ask('playing'),recent);
  assert.equal(l.count,2);
  l.time++;
  assert.deepEqual((await l.ask('playing')).rows,[]);
  assert.equal(l.count,3);
  l.time=now+21599999;
  assert.deepEqual(await l.ask(),group);
  l.time++;
  assert.notEqual((await l.ask()).at,group.at);
  assert.equal(l.count,4);
});
