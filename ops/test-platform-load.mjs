// Offline only. node ops/test-platform-load.mjs [--explain] (Node >=22.13)
// Extrapolate a fixed mix from a complete synthetic day; never use a D1 binding.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from './stats-worker.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const at=Date.parse('2026-12-27T23:59:59+09:00');
const sizes=[100,1000,10000];
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
const id=i=>'03000000-0000-4000-8000-'+String(i).padStart(12,'0');
const mib=n=>Number((n/1048576).toFixed(2));
const percent=(n,limit)=>Number((100*n/limit).toFixed(2));

async function run(visitors) {
  const sql=new DatabaseSync(':memory:');
  sql.exec(read('stats-check-fixture.sql').split('-- statement')[0]);
  for(const file of ['community-schema.sql','identity-schema.sql','dev-usage-schema.sql','stats-rollups-v1.sql']) sql.exec(read(file));
  const size=()=>sql.prepare('PRAGMA page_count').get().page_count*sql.prepare('PRAGMA page_size').get().page_size;
  const changes=()=>sql.prepare('SELECT total_changes() AS n').get().n;
  const initial=size(),before=changes();
  const add=sql.prepare('INSERT INTO zero_events VALUES(?,?,?)');
  const profile=sql.prepare('INSERT INTO player_profiles(player_id,name,name_key,created,updated) VALUES(?,?,?,?,?)');
  const xp=sql.prepare("INSERT INTO community_events VALUES(?,?,?,'🐣|classic','kyudo',?,?,?)");
  let wire=0;
  sql.exec('BEGIN');
  for(let i=1;i<=visitors;i++){
    const t=at-Math.ceil((visitors-i+1)*86000000/visitors);
    const playerId=id(i),name='試験'+String(i).padStart(5,'0');
    profile.run(playerId,name,name,t,t);
    for(const [j,kind,metric] of [[0,'visit','site_visit'],[1,'kyudo','kyudo_play']]) {
      const key=id(i*4+j);
      add.run(key,JSON.stringify({[metric]:1}),t+j);
      wire+=bytes({id:key,kind})+bytes({saved:true});
    }
    for(const [j,action,points] of [[2,'start',10],[3,'clear',25]]) {
      const key=id(i*4+j);
      xp.run(key,playerId,name,action,points,t+j);
      wire+=bytes({id:key,playerId,name,avatar:'🐣|classic',game:'kyudo',action,sessionToken:'0'.repeat(64)})+bytes({saved:true,xp:points});
    }
  }
  sql.exec('COMMIT');
  // A player's existing profile is a fixture, not part of the four inserts.
  const mutations=changes()-before-visitors;
  assert.equal(mutations,10*visitors);
  const plans=[];
  const DB={
    prepare(text){
      const q=sql.prepare(text);let params=[];
      return {
        bind(...args){ params=args;return this; },
        all(){
          if(!plans.some(p=>p.text===text)) plans.push({text,detail:sql.prepare('EXPLAIN QUERY PLAN '+text).all(...params).map(r=>r.detail).join('\n')});
          return {results:q.all(...params)};
        },
      };
    },
    batch(stmts){return stmts.map(s=>s.all());},
  };
  const call=async(path,enabled=true)=>{
    // In-process dispatch. No network, HTTP server, secrets or account required.
    const request=new Request('https://fixture.invalid/api/'+path,{headers:{Origin:'https://asobiroom.net'}});
    const response=await worker.fetch(request,{DB,STATS_ROLLUPS_V1:enabled?'1':'0'});
    assert.equal(response.status,200);
    return response.json();
  };
  const popularity=await call('popularity');
  const rank=await call('community?period=week');
  const feed=await call('community?period=week&view=feed');
  assert.equal(popularity.periods.today.games.kyudo,visitors);
  assert.equal(rank.leaderboard.length,20);
  assert.ok(rank.leaderboard.every(r=>r.xp===35));
  assert.equal(feed.feed.length,12);
  assert.deepEqual(rank.feed,feed.feed);
  const plan=plans.map(p=>p.detail).join('\n');
  assert.match(plan,/SEARCH .*zero_events_created/);
  assert.match(plan,/SEARCH .*community_start_feed/);
  assert.match(plan,/SEARCH .*stats_xp_v1 USING PRIMARY KEY/);
  assert.doesNotMatch(plan,/SCAN (zero_events|community_events|stats_xp_v1)\b/);
  if(visitors===100 && process.argv.includes('--explain')) console.log(plan);
  assert.deepEqual(popularity,await call('popularity',false));
  assert.deepEqual(rank,await call('community?period=week',false));
  assert.equal(changes()-before-visitors,mutations);
  const dbBytes=size()-initial;
  sql.close();
  // 60 s on home, initial + 2 feed ticks. Every tenth visitor also opens XP.
  // Approximate source rows: 4 rollup rows + readiness, 12 starts per feed,
  // N XP rows + readiness per ranking. Does not model JOIN/index overhead.
  const xpOpens=visitors/10;
  const reads=visitors*(5+12*3)+xpOpens*(visitors+13);
  const previous=visitors*(5+12*2+visitors+13);
  const requests=visitors*8+xpOpens;
  // Calibration: ops/STATS-READS.md isolated D1 meta.rows_written for activity
  // and community insertions, including indexes. SQLite counts them differently.
  const writes=visitors*(5*2+6*2);
  const transfer=wire+visitors*(bytes(popularity)+3*bytes(feed))+xpOpens*bytes(rank);
  return {visitors,requests,previous,reads,writes,mutations,apiMiB:mib(transfer),sqliteMiB:mib(dbBytes),
    requestPct:percent(requests,1e5),readPct:percent(reads,5e6),writePct:percent(writes,1e5),
    burst60s:{requestsPerSecond:Math.ceil(requests/60),MiBPerSecond:mib(transfer/60)}};
}

const clock=Date.now;
try {
  Date.now=()=>at;
  for(const n of sizes) console.log(JSON.stringify(await run(n)));
} finally { Date.now=clock; }
