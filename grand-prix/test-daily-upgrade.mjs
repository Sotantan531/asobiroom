// Exercise a live code change in one private Miniflare instance using
// the exact previous DEV entrypoint, first, against a fresh SQLite store.
// Neither the day offset nor the previous worker is served by the app.
import {strict as assert} from 'node:assert';
import {dailyLocal,dailyOptions} from './test-daily-local.mjs';
import {challenge} from './daily.mjs';
import {randomSequence} from './room-protocol.mjs';
import {draw,RARITIES} from '../otoshidama-gacha/items.js';
import {setTimeout as wait} from 'node:timers/promises';

const legacy=process.argv[2];
assert(legacy,'Provide the previous DEV ops/daily-gp-worker.mjs');
for(const day of ['2026-12-28','2026-12-29']){
  const start=Date.now(),config={day,start};
  const {id,seed}=challenge(Date.parse(day));
  const mf=await dailyLocal({...config,legacy});
  async function request(action,token,extra={},code=200){
    const url=await mf.ready;
    const response=await mf.dispatchFetch(url.origin+'/dev/platform/grand-prix/daily',{
      method:'POST',headers:{Origin:url.origin,'Content-Type':'application/json'},
      body:JSON.stringify({day,token,action,...extra})
    });
    assert.equal(response.status,code);
    return response.json();
  }
  try{
    const a='a'.repeat(64),b='b'.repeat(64);
    const first=await request('begin',a,{envelope:0});
    const other=await request('begin',b,{envelope:0});
    assert.equal(first.id,id);
    assert.equal(first.seed,seed);
    const score=id==='gunman'?2400:RARITIES.indexOf(draw(randomSequence(seed)).rarity);
    if(id==='gunman')await wait(5400);
    const proof={ticket:first.ticket,score,moves:[]};
    const previous=await request('submit',a,proof);
    assert.equal(previous.count,1);
    assert.deepEqual(previous.own,{score,rank:1});
    assert(!Object.hasOwn(previous,'id'));
    await mf.setOptions(await dailyOptions(config));
    const updated=await request('board',a);
    assert.equal(updated.id,id);
    assert.equal(updated.count,1);
    assert.deepEqual(updated.top,previous.top);
    assert.deepEqual(updated.own,{score,rank:1,next:null});
    assert.deepEqual(await request('submit',a,proof),updated);
    await request('submit',a,{...proof,score:score+1},409);
    const last=await request('submit',b,{ticket:other.ticket,score,moves:[]});
    assert.equal(last.count,2);
    assert.deepEqual(last.top,[{score,rank:1},{score,rank:1}]);
    assert.deepEqual(await request('board',a),last);
    console.log('PASS',day,id,'old SQLite best, accepted result retry, active ticket and tie');
  }finally{await mf.dispose();}
}

// Move only the local fixture clock. No endpoint can change the day.
// Revisit the former namespace after the simulated JST boundary to
// distinguish actual removal from the stale-day check at the edge.
{
  const day='2026-12-30',id='bowling',token='e'.repeat(64);
  const switchAt=Date.now()+12000;
  const mf=await dailyLocal({day,start:switchAt-12*3600000});
  async function send(action,fields={},code=200){
    const url=await mf.ready;
    const response=await mf.dispatchFetch(url.origin+'/dev/platform/grand-prix/daily',{
      method:'POST',headers:{Origin:url.origin,'Content-Type':'application/json'},
      body:JSON.stringify({day,token,action,...fields})
    });
    assert.equal(response.status,code);
    return response.json();
  }
  try{
    const {ticket}=await send('begin',{id,envelope:0});
    let score=0;
    for(let index=0;index<3;index++){
      if(index===2)await wait(240);
      score+=(await send('stroke',{ticket,index,move:[35-8*index,0,0,7500]})).points;
    }
    const finished={ticket,score,moves:[]};
    assert.equal((await send('submit',finished)).count,1);
    assert.equal((await send('board')).count,1);
    await wait(Math.max(0,switchAt-Date.now()+2200));
    await send('board',{},409);
    await mf.setOptions(await dailyOptions({day}));
    assert.equal((await send('board')).count,0);
    await send('submit',finished,409);
    console.log('PASS simulated JST change cleared both the lane ticket and leaderboard on loopback');
  }finally{await mf.dispose();}
}
