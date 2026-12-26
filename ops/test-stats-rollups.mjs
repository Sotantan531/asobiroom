// node --test ops/test-stats-rollups.mjs (Node 22.13+), SQLite in memory only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import catalog from '../home-catalog.js';
import worker from './stats-worker.mjs';
import { readStats } from './stats-rollup-queries.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const migration = read('stats-rollups-v1.sql').split(/^-- statement$/m);
const DAY = 86400000, midnight = Date.parse('2027-02-01T00:00:00+09:00'); // Monday
const now = midnight + 43200123;
function fixture(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  t.mock.method(Date, 'now', () => now);
  sql.exec('CREATE TABLE zero_events(id TEXT PRIMARY KEY,delta_json TEXT,created INTEGER)');
  for (const schema of ['community-schema.sql','identity-schema.sql','dev-usage-schema.sql']) {
    sql.exec(read(schema));
  }
  const queries = [];
  const DB = {
    prepare(text) {
      const stmt = sql.prepare(text);
      let args = [];
      return {
        bind(...params) { args = params; return this; },
        execute() {
          queries.push({text,args});
          if (stmt.columns().length) return {results:stmt.all(...args)};
          return {meta:stmt.run(...args),results:[]};
        },
        all() { return this.execute(); },
        run() { return this.execute(); },
        first() { return this.all().results[0] ?? null; },
      };
    },
    batch(statements) {
      sql.exec('BEGIN');
      try {
        const rows = statements.map(s => s.execute());
        sql.exec('COMMIT');
        return rows;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
  };
  // Prepare sequentially because some migration statements depend on earlier DDL.
  function rebuild(statements = migration) {
    sql.exec('BEGIN');
    try {
      for (const query of statements) sql.prepare(query).run();
      sql.exec('COMMIT');
    } catch (err) {
      sql.exec('ROLLBACK');
      throw err;
    }
  }
  const delta = sql.prepare('INSERT OR IGNORE INTO zero_events VALUES(?,?,?)');
  const event = sql.prepare("INSERT OR IGNORE INTO community_events VALUES(?,?,?,'🐣','kyudo','start',?,?)");
  const add = (at, data, id=randomUUID()) => delta.run(id,JSON.stringify(data),at);
  const xp = (at, player, amount, id=randomUUID(), name=player) => event.run(id,player,name,amount,at);
  async function api(path, enabled=true, data) {
    const headers = {Origin:'https://asobiroom.net'};
    const req = new Request('https://stats.example/api/'+path,
      data ? {headers,method:'POST',body:JSON.stringify(data)} : {headers});
    const res = await worker.fetch(req, {DB,STATS_ROLLUPS_V1:enabled?'1':'0',STATS_RECORDS_V1:enabled?'1':'0'});
    assert.equal(res.status,200,path);
    return res.json();
  }
  async function compare(paths=['popularity','activity?period=day','activity?period=week',
    'activity?period=month','activity','records','community?period=week','community?period=month','community?period=all']) {
    for (const path of paths) assert.deepEqual(await api(path),await api(path,false),path);
  }
  return {sql,rebuild,add,xp,api,compare,queries};
}

test('empty, old schema, backfill, rolling lower bounds, JST week/month, retries and max(best)', async t => {
  const {rebuild,add,api,compare,sql} = fixture(t);
  add(0,{plays:12,site_visit:1,best:900});
  await compare(); // incorrect opt-in before migration still serves legacy results
  rebuild();
  await compare();
  for (const at of [now-30*DAY,now-7*DAY,midnight,now]) {
    for (const offset of [-1,0,1]) {
      add(at+offset,{plays:2,darts_play:4,sector_play:7,site_visit:1,best:42,'q5.right':5,unused:17});
    }
  }
  const visit = {id:randomUUID(),kind:'visit'};
  const play = {id:randomUUID(),kind:'shogi'};
  const item = {id:randomUUID(),delta:{plays:3,best:800,'q5.right':2}};
  for (let n=0;n<2;n++) {
    await api('activity',true,visit);
    await api('activity',true,play);
    const records = await api('records',true,[item,item]);
    assert.equal(records.best,900);
    assert.equal(records['q5.right'],62);
  }
  assert.equal((await api('activity')).visits,14);
  const {periods} = await api('popularity');
  assert.equal(periods.week.games.darts,32);
  assert.equal(periods.month.games.darts,44);
  assert.equal(periods.all.games.shogi,1);
  assert.equal(periods.all.games['zero-dive'],39);
  assert.equal(periods.today.games['sector-01'],35);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM stats_counts_v1 WHERE metric='q5.right'").get().n,0);
  await compare();
  rebuild();
  rebuild();
  for (const time of [midnight-1,midnight,midnight+1,now,now+1,now+7*DAY,now+31*DAY]) {
    Date.now.mock.mockImplementation(() => time);
    await compare();
  }
});

test('every catalog metric survives backfill, updates and retries without fallback', async t => {
  const {queries,rebuild,api,compare} = fixture(t);
  for (let pass=0;pass<2;pass++) {
    if (pass) rebuild();
    for (const {id} of catalog.games) {
      const kind = id==='sector-01'?'sector-09':id;
      const path = kind==='zero-dive'?'records':'activity';
      const item = path==='records'?[{id:randomUUID(),delta:{plays:1}}]:{id:randomUUID(),kind};
      await api(path,true,item);
      await api(path,true,item);
    }
  }
  await compare();
  queries.length=0;
  const games=(await api('popularity')).periods.all.games;
  for (const {id} of catalog.games) assert.equal(games[id],2,id);
  assert.equal(queries.length,2);
  assert.match(queries[1].text,/stats_counts_v1/);
});

test('XP stays exact after late arrivals, linked identities, rename, ties, zero XP and top 20', async t => {
  const {rebuild,xp,sql,api,compare} = fixture(t);
  rebuild();
  await compare();
  xp(midnight-1,'alt',25);
  xp(now,'alt',10,'same');
  xp(now,'alt',10,'same');
  xp(now-1,'owner',0);
  xp(now,'guest',0,'a','first');
  xp(now,'guest',10,'z','second');
  xp(now-100,'guest',10,'b','third');
  await compare();
  sql.exec(`INSERT INTO player_profiles(player_id,name,name_key,created,updated) VALUES('owner','本人','key',0,0);
    INSERT INTO player_aliases VALUES('alt','owner');`);
  assert.equal((await api('community?period=all')).leaderboard[0].xp,35);
  await compare();
  sql.exec("UPDATE player_profiles SET name='変更後' WHERE player_id='owner'");
  for (let i=0;i<45;i++) {
    const user = 'p'+i;
    xp(now-1,user,10);
    xp(now-2,user,10);
    xp(midnight-30*DAY,user,i);
  }
  await compare();
  rebuild();
  await compare();
  assert.equal((await api('community')).leaderboard.length,20);
});

test('manual edits invalidate both readers, rebuild recovers, broken backfill rolls back', async t => {
  const {sql,add,xp,rebuild,compare} = fixture(t);
  add(now,{plays:1},'one');
  xp(now,'user',10);
  rebuild();
  sql.exec("UPDATE zero_events SET delta_json='{\"plays\":5}' WHERE id='one'");
  assert.equal(sql.prepare('SELECT id FROM stats_ready_v1').get(),undefined);
  await compare();
  rebuild();
  sql.exec('DELETE FROM community_events');
  await compare();
  rebuild();
  sql.exec('DELETE FROM zero_events');
  add(now,{plays:8});
  await compare();
  rebuild();
  add(null,{plays:2});
  assert.throws(rebuild,/NOT NULL/);
  assert.equal(sql.prepare('SELECT id FROM stats_ready_v1').get(),undefined);
  await compare();
  await assert.rejects(readStats({STATS_ROLLUPS_V1:'1',DB:{
    prepare(){},batch(){ throw Error('quota exceeded'); }
  }},()=>assert.fail('no expensive retry'),()=>({})),/quota exceeded/);
});

test('a large history uses two indexed boundary slices, daily counts and daily XP', async t => {
  const {sql,add,xp,queries,rebuild,api,compare} = fixture(t);
  for (let i=0;i<12000;i++) {
    const at=midnight-Math.floor(i/100)*DAY+(i%100)*(i<100?DAY/200:DAY/100);
    add(at,{kyudo_play:1,plays:2,site_visit:1});
    xp(at,'user'+(i%5),i%2?10:25);
  }
  rebuild();
  await compare();
  queries.length=0;
  await api('popularity');
  await api('community');
  const explain = q => sql.prepare('EXPLAIN QUERY PLAN '+q.text).all(...q.args).map(r=>r.detail);
  const pop = explain(queries.find(q=>q.text.includes('WITH pieces')));
  const ranks = explain(queries.find(q=>q.text.includes('WITH by_player')));
  assert.equal(pop.filter(s=>/SEARCH e .*zero_events_created .*created>.*created</.test(s)).length,2,pop.join('\n'));
  assert.ok(!pop.some(s=>/^SCAN (e|stats_counts_v1)\b/.test(s)),pop.join('\n'));
  assert.ok(ranks.some(s=>/SEARCH stats_xp_v1 .*day>/.test(s)),ranks.join('\n'));
  assert.ok(!ranks.some(s=>/^SCAN (e|community_events)\b/.test(s)),ranks.join('\n'));
  const count = (table,where,...params) => sql.prepare('SELECT COUNT(*) n FROM '+table+' WHERE '+where).get(...params).n;
  const edges = [7,30].reduce((n,d)=>n+count('zero_events','created>=? AND created<?',now-d*DAY,midnight-(d-1)*DAY),0);
  const daily = count('stats_counts_v1','day=0 OR day>=?',midnight-29*DAY);
  const players = count('stats_xp_v1','day>=?',midnight);
  console.log({eventsPerTable:12000,popularity:{edges,daily},weekXP:{events:count('community_events','created>=?',midnight),players}});
  assert.equal(edges,98);
  assert.equal(daily,93);
  assert.ok(edges+daily < 12000/10);
  assert.ok(players < count('community_events','created>=?',midnight)/10);
});

test('feed-only poll has exactly one indexed query, with identical moderation, alias and ordering', async t => {
  const {rebuild,xp,sql,api,queries} = fixture(t);
  for (let i=0;i<25;i++) xp(now,'u'+i,10,'evt'+i,i%2?'https://invalid':'user'+i);
  sql.exec("INSERT INTO player_profiles(player_id,name,name_key,created,updated) VALUES('owner','名前','key',0,0); INSERT INTO player_aliases VALUES('u9','owner')");
  rebuild();
  for (const enabled of [false,true]) {
    const full=await api('community?period=month',enabled);
    queries.length=0;
    const feed=await api('community?period=month&view=feed',enabled);
    assert.deepEqual(feed,{period:full.period,feed:full.feed});
    assert.equal(feed.feed.length,12);
    assert.equal(queries.length,1);
    assert.match(sql.prepare('EXPLAIN QUERY PLAN '+queries[0].text).all().map(x=>x.detail).join(' '),/community_start_feed/);
  }
});

test('records checkpoint handles same millisecond, late arrivals, max vs sum, edits, empty state and replay', async t => {
  const {sql,add,queries,api,compare,rebuild}=fixture(t);
  const checkpoint=()=>rebuild(read('stats-records-v1.sql').split(/^-- statement$/m));
  checkpoint();
  await compare(['records']);
  for(let i=0;i<1000;i++) add(now-1000+i,{plays:1,best:i,'q1.tries':1});
  checkpoint();
  add(now-1,{best:500,'q1.tries':1});
  const row={id:randomUUID(),delta:{best:1001,'q1.tries':4}};
  await api('records',true,[row,row]);
  queries.length=0;
  assert.deepEqual(await api('records'),{plays:1000,best:1001,'q1.tries':1005});
  assert.equal(queries.length,2);
  assert.match(sql.prepare('EXPLAIN QUERY PLAN '+queries[1].text).all().map(r=>r.detail).join(' '),/SEARCH e .*zero_events_created/);
  await compare(['records']);
  for (const mutate of [
    ()=>add(now-100,{plays:2},'late'),
    ()=>sql.exec("UPDATE zero_events SET delta_json='{}' WHERE id='late'"),
    ()=>sql.exec("DELETE FROM zero_events WHERE id='late'"),
  ]) {
    mutate();
    assert.equal(sql.prepare('SELECT id FROM stats_records_state_v1').get(),undefined);
    await compare(['records']);
    checkpoint();
    await compare(['records']);
  }
  sql.exec('DROP TABLE stats_records_v1');
  await compare(['records']);
});
