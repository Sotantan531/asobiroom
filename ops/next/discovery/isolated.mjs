// Emit exactly the data consumed by browser.py. Never included in a build.
// No API, file-based database, account or network is needed.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {summarySource} from './pack.mjs';
import {library} from '../hub/covers.mjs';
const source=process.env.NEXT_SHELF_SOURCE;
const catalog=library(source).catalog.filter(x=>!x.dev).map(x=>x.id);
const db=new DatabaseSync(':memory:');
db.exec('CREATE TABLE zero_events(created INTEGER)');
db.exec(readFileSync(new URL('../../dev-usage-schema.sql',import.meta.url),'utf8'));
const start=db.prepare("INSERT INTO dev_usage_events VALUES(?,?,'play',?,?,?)");
const presence=db.prepare('INSERT INTO dev_presence VALUES(?,?,1,?)');
const now=Date.now()-7000;
const counts={};
let i=0;
for(const [game,users,repeats,playing] of [
  ['bowling',30,24,6],['kyudo',30,24,6],['reversi',30,13,4],['darts',18,11,3],['shogi',8,4,1]
]){
  counts[game]=users+repeats;
  for(let j=0;j<users;j++){
    const person=game+'-'+j;
    start.run(String(++i),person,game,now,now);
    if(j<repeats)start.run(String(++i),person,game,now-500,now);
    if(j<playing)presence.run(person,game,now);
  }
}
const DB={prepare:sql=>({bind:(...args)=>({all:async()=>({results:db.prepare(sql).all(...args)})})})};
const handler=Function(summarySource(source)+'return nextDiscovery;')();
const result={};
for(const kind of ['playing','repeat']){
  const url=new URL('/dev/refresh/next/discovery/'+kind,'https://asobiroom-dev.aza106302.workers.dev');
  const response=await handler(new Request(url),{DB},url);
  if(!response.ok)throw Error('Fixture '+kind);
  result[kind]=await response.json();
}
db.close();
result.periods={};
for(const k of ['today','week','hours','previous','month','all']){
  const games=Object.fromEntries(catalog.map(id=>[id,
    k==='previous'?(counts[id]?18:0):k==='today'?0:counts[id]||0]));
  result.periods[k]={games};
}
console.log(JSON.stringify(result));
