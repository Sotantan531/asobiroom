// node ops/next/discovery/gateway.mjs PRIVATE_PATCH
// Only the local candidate and a restricted in-memory test adapter are used.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {library} from '../hub/covers.mjs';
import {applyLibrary} from '../hub/apply.mjs';
import {sha} from '../assets.mjs';
const file=path=>JSON.parse(readFileSync(path,'utf8'));
const {gateway,shelf}=file(process.argv[2]);
const src=library(process.env.NEXT_SHELF_SOURCE).source;
const {shelf:previous}=file(process.env.NEXT_SHELF_PREVIOUS);
const stable=await applyLibrary(src,{...previous,prior:null},sha);
const next=await applyLibrary(stable,shelf,sha);
assert.equal(sha(next),shelf.last);
assert.equal(await applyLibrary(next,shelf,sha),next);
assert(next.includes('apRankMetric')&&next.includes('ap-news-mark'));
assert(!next.includes('tests-only')&&!next.includes('isolated.mjs'));
assert(!gateway.includes('tests-only')&&!gateway.includes('INSERT INTO dev_'));
const {nextAsset}=await import('data:text/javascript;base64,'+Buffer.from(gateway).toString('base64'));
const host='https://asobiroom-dev.aza106302.workers.dev';
let queries=0;
const env={DB:{prepare(sql){
  assert.match(sql,/^WITH recent/);
  assert.doesNotMatch(sql,/\b(?:INSERT|UPDATE|DELETE|REPLACE|PRAGMA|DROP|ALTER|CREATE)\b|;/i);
  queries++;
  return {bind:(...args)=>({all:async()=>{
    assert.equal(args.length,3);
    assert(args.every(v=>Number.isSafeInteger(v)&&v>0));
    return {results:[{game:'darts',people:12,repeats:4,samples:16},
      {game:'sector-11',people:30,repeats:3,samples:33}]};
  }})};
}}};
async function get(raw,status,options={},base=host){
  const u=new URL('/dev/refresh/next/discovery/'+raw,base);
  const res=await nextAsset(new Request(u,options),env,u);
  assert.equal(res.status,status);
  assert.match(res.headers.get('X-Robots-Tag'),/noindex/);
  assert.match(res.headers.get('Cache-Control'),/private, no-store/);
  assert.equal(res.headers.get('X-Frame-Options'),'DENY');
  assert(!res.headers.has('Set-Cookie'));
  if(status===200&&options.method!=='HEAD')return res.json();
  assert.equal(await res.text(),'');
}
for(const name of ['data','constructor','__proto__','repeat?admin=1','playing.json','playing/'])
  await get(name,404);
await get('repeat',405,{method:'POST'});
await get('playing',403,{headers:{'Sec-Fetch-Site':'cross-site'}});
await get('playing',403,{headers:{Origin:'https://unrelated.invalid'}});
await get('playing',404,{},'https://unrelated.invalid');
await get('repeat',200,{method:'HEAD'});
assert.equal(queries,0);
for(const kind of ['repeat','playing']){
  const original=await get(kind,200,{headers:{cookie:'sample',Origin:host}});
  assert.deepEqual(original.rows,kind==='repeat'?[{game:'darts',people:12,repeats:4}]:[{game:'darts',people:12}]);
  const cached=await get(kind,200);
  assert.deepEqual(original,cached);
}
assert.equal(queries,2);
console.log('PASS previous source and gateway, GET-only aggregate, no private titles, cross-origin rejection');
