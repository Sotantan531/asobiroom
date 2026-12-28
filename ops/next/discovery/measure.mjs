// Disposable D1 in local workerd. No remote adapter, login or telemetry.
// Usage: node ops/next/discovery/measure.mjs [--plans]
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {discover} from './reader.mjs';
const require=createRequire(import.meta.url);
const {Miniflare,convertV4MiniflareOptions=opts=>opts}=require('miniflare');
const options=convertV4MiniflareOptions({
  host:'127.0.0.1',port:0,cf:false,modules:true,script:"export default {fetch(){return new Response(null,{status:404})}}",
  compatibilityDate:'2025-11-19',d1Databases:{DB:'tests-only'},d1Persist:false,
  outboundService:()=>{throw Error('Unreachable');}
});
if('workers' in options)options.telemetry={enabled:false};
const app=new Miniflare(options);
const day=86400000,now=Date.parse('2026-12-28T12:00:00+09:00');
const list=['darts','bowling','sector-01','kyudo','zero-dive','choice-ten','reversi','shogi','dobon-quiz','sector-02'];
const url='https://asobiroom-dev.aza106302.workers.dev/dev/refresh/next/discovery/';
async function run(db,n,active,burst){
  const cte='WITH RECURSIVE seq(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM seq WHERE i+1<?)';
  const title="json_extract(?, '$['||(i%10)||']')";
  await db.batch([
    db.prepare('DELETE FROM dev_presence'),
    db.prepare('DELETE FROM dev_usage_events'),
    db.prepare(cte+' INSERT INTO dev_presence SELECT i,'+title+',1,? FROM seq')
      .bind(active,JSON.stringify(list),now-30000),
    db.prepare(cte+" INSERT INTO dev_usage_events SELECT i,(i%?)||'',CASE WHEN i<? THEN 'visit' ELSE 'play' END,"+
      title+',?,? FROM seq').bind(n*3,n,n,JSON.stringify(list),now-day/2,now-20000)
  ]);
  let calls=[];
  const DB={prepare(sql){
    assert.match(sql,/^WITH recent/);
    return {bind:(...args)=>({all:async()=>{
      if(process.argv.includes('--plans')&&n===100){
        const query=await db.prepare('EXPLAIN QUERY PLAN '+sql).bind(...args).all();
        console.log(query.results.map(r=>r.detail));
      }
      const result=await db.prepare(sql).bind(...args).all();
      calls.push(result.meta);
      return result;
    }})};
  }};
  const query=discover(list.map(x=>[x,null]),()=>now);
  for(const kind of ['repeat','playing']){
    const u=new URL(url+kind);
    calls=[];
    const start=performance.now();
    const first=await query(new Request(u),{DB},u);
    const time=performance.now()-start;
    assert.equal(first.status,200);
    const firstBody=await first.text();
    for(const next of await Promise.all(Array.from({length:99},()=>query(new Request(u),{DB},u))))
      assert.equal(await next.text(),firstBody);
    assert.equal(calls.length,1);
    const meta=calls[0];
    assert.equal(meta.rows_written,0);
    const data=JSON.parse(firstBody);
    console.log(JSON.stringify({players:n,active,burst,kind,queries:calls.length,requests:100,
      coverage:data.coverage,ranks:data.rows.length,rows_read:meta.rows_read,rows_written:meta.rows_written,
      size_after:meta.size_after,ms:Math.round(time*100)/100,jsonBytes:Buffer.byteLength(firstBody),
      gzipBytes:gzipSync(firstBody).length}));
  }
}
try{
  const db=await app.getD1Database('DB');
  const ddl=readFileSync(new URL('../../dev-usage-schema.sql',import.meta.url),'utf8').split('-- DEV control')[0]
    .replace(/^--.*$/gm,'');
  await db.prepare('CREATE TABLE zero_events(created INTEGER)').run();
  await db.batch(ddl.split(';').map(x=>x.trim()).filter(Boolean).map(s=>db.prepare(s)));
  for(const [n,count] of [[100,5],[1000,50],[10000,500],[10000,5000]])await run(db,n,count,count>1000);
}finally{await app.dispose();}
