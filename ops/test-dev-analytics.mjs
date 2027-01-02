// Offline regression checks for the authenticated dashboard. No network, D1 or real player data.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { runInNewContext } from 'node:vm';
const read = name => readFileSync(new URL(name,import.meta.url),'utf8');
import {overview,live,liveScript,history} from './analytics.mjs';
const now=Date.parse('2026-12-26T12:34:56+09:00');
const day=86400000;
const midnight=Date.parse('2026-12-26T00:00:00+09:00');
const request=(path,method='GET')=>new Request('https://test.invalid/dev/stats/'+path,{method});

function fixture(t){
  t.mock.method(Date,'now',()=>now);
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec('CREATE TABLE zero_events(id TEXT PRIMARY KEY,delta_json TEXT NOT NULL,created INTEGER NOT NULL);');
  for(const file of ['community-schema.sql','identity-schema.sql','dev-usage-schema.sql'])sql.exec(read(file));
  const calls=[];
  const DB={
    prepare(q){
      assert.match(q,/^\s*(SELECT|WITH)\b/i);
      const stmt=sql.prepare(q);
      let args=[];
      function execute(){
        calls.push({q,plan:sql.prepare('EXPLAIN QUERY PLAN '+q).all(...args).map(x=>x.detail).join(' ')});
        return {results:stmt.all(...args)};
      }
      return {bind(...a){args=a;return this;},all:execute,first:()=>execute().results[0]??null};
    },
    batch:queries=>queries.map(q=>q.all())
  };
  const event=(id,values,ts)=>sql.prepare('INSERT INTO zero_events VALUES(?,?,?)').run(id,JSON.stringify(values),ts);
  const usage=(id,user,kind,game)=>sql.prepare('INSERT INTO dev_usage_events VALUES(?,?,?,?,?,?)').run(id,user,kind,game,midnight,midnight);
  const report=async query=>{
    const res=await overview(request('overview/?'+query),{DB});
    assert.equal(res.status,200);
    return res.text();
  };
  return {sql,DB,event,usage,calls,report};
}

test('totals use a single JSON scan, include clipped events and respect JST, game and range filters',async t=>{
  const {event,calls,report}=fixture(t);
  event('1',{site_visit:2,kyudo_play:3,darts_play:5,best:500},midnight);
  event('2',{kyudo_play:4},midnight-1);
  event('3',{site_visit:10,kyudo_play:9},midnight-150*day);
  event('4',{site_visit:9,kyudo_play:100},now+1);
  const html=await report('period=today&grain=hour&chartGame=kyudo');
  assert.match(html,/延べ訪問数<\/span><strong>2</);
  assert.match(html,/延べプレイ数<\/span><strong>8</);
  assert.match(html,/2026-12-26 00:00<\/span><b>2<\/b><b>3<\/b>/);
  const scans=calls.filter(x=>x.q.includes('json_each'));
  assert.equal(scans.length,1);
  assert.match(scans[0].plan,/zero_events_created/);
  assert.equal(calls.length,5);
  const all=await report('period=all&grain=day');
  assert.match(all,/最新120区間/);
  assert.match(all,/延べプレイ数<\/span><strong>21</);
  assert.match(all,/2026-12-25<\/span><b>0<\/b><b>4<\/b>/);
  assert.match(await report('period=custom&from=2026-12-26&to=2026-12-24'),/開始日と終了日/);
});

test('distinct browsers preserve cross-game matches, duplicates, unknown games and missing coverage',async t=>{
  const {usage,report,calls}=fixture(t);
  assert.match(await report('metric=unique'),/未計測/);
  usage('a','A','visit','');
  usage('b','A','visit','');
  usage('c','A','play','kyudo');
  usage('d','A','play','kyudo');
  usage('e','A','play','darts');
  usage('f','B','visit','');
  usage('g','C','play','kyudo');
  usage('h','D','play','unknown');
  calls.length=0;
  const html=await report('metric=unique&chartGame=kyudo&grain=day');
  assert.match(html,/訪問ブラウザ数<\/span><strong>2</);
  assert.match(html,/プレイブラウザ数<\/span><strong>3</);
  assert.match(html,/訪問→ゲーム利用率<\/span><strong>50.0%</);
  assert.match(html,/2026-12-26<\/span><b>2<\/b><b>2<\/b>/);
  assert.match(html,/プレイブラウザ <strong>2<\/strong><\/span><span>利用率 <strong>50.0%/);
  assert.match(calls.find(x=>x.q.includes('WITH browsers')).plan,/dev_usage_created/);
  assert.match(calls.find(x=>x.q.includes('1 AS n')).plan,/dev_usage_created/);
  assert.doesNotMatch(html,/unknown/);
});

test('light version checks catch late events and the live version uses the same tied event as the feed',async t=>{
  const {DB,event,calls,sql,report}=fixture(t);
  assert.equal((await overview(request('overview/','HEAD'),{DB})).status,200);
  assert.equal(calls.length,0);
  const version=async()=> (await (await live(request('live?check=overview'),{DB})).json()).version;
  const first=await version();
  assert.equal(calls.length,1);
  assert.doesNotMatch(calls[0].plan,/TEMP B-TREE/);
  event('A',{plays:2},now);
  const second=await version();
  event('B',{plays:1},midnight);
  assert.notEqual(first,second);
  assert.notEqual(second,await version());
  for(const id of ['z','a'])sql.prepare("INSERT INTO community_events VALUES(?,?,?,'🐣','kyudo','start',10,?)").run(id,id,id,now);
  calls.length=0;
  const data=await (await live(request('live'),{DB})).json();
  assert.deepEqual(JSON.parse(data.version)[1],{id:'z',created:now});
  assert.equal(calls.filter(x=>x.q.includes('community_events')).length,1);
  assert.match(await report('metric=history&grain=day'),/2026-12-26<\/span><b>2<\/b><b>0<\/b>/);
});

test('initial HTML needs no second fetch, unchanged overview skips refresh and manual refresh bypasses the check',async t=>{
  const {report}=fixture(t);
  const html=await report('');
  const version=html.match(/data-version="([^"]+)"/)[1];
  const handlers={},urls=[];
  let timer;
  const node={dataset:{version},addEventListener:(e,f)=>{handlers[e]=f;},querySelectorAll:()=>[],replaceChildren(){}};
  const document={body:{dataset:{page:'overview'}},getElementById:()=>node,addEventListener(){}};
  const ctx={Date,Intl,document,localStorage:{getItem:()=>null},location:{href:'/overview'},
    setInterval:(fn,ms)=>{assert.equal(ms,5000);timer=fn;},
    fetch:async url=>{urls.push(url);return url==='/overview'?new Response('ok'):Response.json({version:'[null,null,null]'})},
    DOMParser:class{parseFromString(){return {getElementById:()=>({childNodes:[]})}}}
  };
  runInNewContext(await liveScript().text(),ctx);
  assert.equal(urls.length,0);
  await timer();
  assert.deepEqual(urls,['/dev/stats/live?check=overview']);
  await handlers.click();
  assert.equal(urls.at(-1),'/overview');
  document.hidden=true;
  const before=urls.length;
  await timer();
  assert.equal(urls.length,before);
});


test('Sector 03 is distinct in live, overview and filtered history',async t=>{
  const {event,usage,report,DB,sql}=fixture(t);
  event('one',{sector_play:7,sector02_play:5,sector03_play:3},midnight);
  usage('start','visitor','play','sector-03');
  sql.prepare("INSERT INTO dev_presence VALUES('visitor','sector-03',1,?)").run(now);
  for(const id of ['sector-02','sector-03']){
    sql.prepare("INSERT INTO community_events VALUES(?,?,'捕獲試験','🐣',?,'start',10,?)").run(id,id,id,midnight);
  }
  const html=await report('period=today&grain=day&chartGame=sector-03');
  assert.match(html,/2026-12-26<\/span><b>0<\/b><b>3<\/b>/);
  assert.match(html,/隔離区画03｜無音倉庫<\/b><div class="value">3 /);
  const {html:feed}=await (await live(request('live'),{DB})).json();
  assert.match(feed,/隔離区画03｜無音倉庫<\/b><div class="value">1 /);
  assert.match(feed,/<small>隔離区画03｜無音倉庫<\/small>/);
  const page=await history(request('history/?period=today&game=sector-03'),{DB});
  assert.equal(page.status,200);
  const list=await page.text();
  assert.match(list,/<option value="sector-03" selected>隔離区画03｜無音倉庫<\/option>/);
  assert.match(list,/<span class="record-game">隔離区画03｜無音倉庫<\/span>/);
  assert.equal(list.match(/class="record-game"/g).length,1);
});

test('Yacht counts, online players, live feed and history resolve the same game',async t=>{
  const {event,usage,report,DB,sql}=fixture(t);
  event('play',{yacht_play:4,bowling_play:8},midnight);
  usage('user-play','visitor','play','yacht');
  sql.prepare("INSERT INTO dev_presence VALUES('visitor','yacht',1,?)").run(now);
  for(const [id,game,action] of [['1','yacht','start'],['2','yacht','clear'],['3','bowling','start']]){
    sql.prepare("INSERT INTO community_events VALUES(?,'visitor','試験','🐣',?,?,10,?)")
      .run(id,game,action,midnight);
  }
  const html=await report('period=today&grain=day&chartGame=yacht');
  assert.match(html,/2026-12-26<\/span><b>0<\/b><b>4<\/b>/);
  assert.match(html,/ヨット<\/b><div class="value">4 /);
  const {html:feed}=await (await live(request('live'),{DB})).json();
  assert.match(feed,/ヨット<\/b><div class="value">1 /);
  assert.match(feed,/<small>ヨット<\/small>/);
  const page=await history(request('history/?period=today&game=yacht'),{DB});
  assert.equal(page.status,200);
  const list=await page.text();
  assert.match(list,/<option value="yacht" selected>ヨット<\/option>/);
  assert.equal(list.match(/<span class="record-game">ヨット<\/span>/g).length,2);
  assert.equal(list.match(/class="record-game"/g).length,2);
});

test('俺は回転寿司。 uses its own count, presence, news and history without a second event scan', async t => {
  const {event,usage,report,DB,sql,calls}=fixture(t);
  event('before',{ore_sushi_play:7},midnight-1);
  event('current',{ore_sushi_play:3,yacht_play:5,choice_ten_play:2},midnight);
  usage('visit','visitor','visit','');
  for(const id of ['play','retry'])usage(id,'visitor','play','ore-sushi');
  sql.prepare("INSERT INTO dev_presence VALUES('visitor','ore-sushi',1,?)").run(now);
  for(const [id,game,action] of [['1','ore-sushi','start'],['2','ore-sushi','clear'],['3','yacht','start']]){
    sql.prepare("INSERT INTO community_events VALUES(?,'visitor','試験','🐣',?,?,?,?)")
      .run(id,game,action,action==='start'?10:25,midnight);
  }
  const html=await report('period=today&grain=day&chartGame=ore-sushi');
  assert.match(html,/<option value="ore-sushi" selected>俺は回転寿司。<\/option>/);
  assert.match(html,/2026-12-26<\/span><b>0<\/b><b>3<\/b>/);
  assert.match(html,/俺は回転寿司。<\/b><div class="value">3 /);
  assert.match(html,/ヨット<\/b><div class="value">5 /);
  assert.match(html,/2択ラッシュ<\/b><div class="value">2 /);
  assert.equal(calls.filter(({q})=>q.includes('json_each')).length,1);
  assert.match(await report('metric=unique&grain=day&chartGame=ore-sushi'),/2026-12-26<\/span><b>1<\/b><b>1<\/b>/);
  const {html:feed}=await (await live(request('live'),{DB})).json();
  assert.match(feed,/俺は回転寿司。<\/b><div class="value">1 /);
  assert.equal(feed.match(/<small>俺は回転寿司。<\/small>/g).length,2);
  const page=await history(request('history/?period=today&game=ore-sushi&action=clear'),{DB});
  assert.equal(page.status,200);
  const list=await page.text();
  assert.match(list,/<option value="ore-sushi" selected>俺は回転寿司。<\/option>/);
  assert.match(list,/<span class="record-game">俺は回転寿司。<\/span>/);
  assert.match(list,/<span class="xp">\+25 XP<\/span>/);
  assert.equal(list.match(/class="record-game"/g).length,1);
});
