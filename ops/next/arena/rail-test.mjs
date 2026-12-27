import {strict as assert} from 'node:assert';
import {make,depart,crew,league,duel,step,record,dateSeed,target} from '../five-bomber/rail.js';

function trip(mode,seed){
  let run=depart(make(mode,seed));
  while(!run.done)run=step(run,{n:run.n,a:target(run),k:0});
  return run;
}
export async function testRail({a,b,get,member,post}){
  const game='five-bomber';
  const sample=trip(league,dateSeed(league));
  const proof=record(sample);
  const req={game,mode:league,proof};
  assert.equal((await post(a,1790,'submit',req)).status,422);
  for(const invalid of [{...proof,v:2},{...proof,seed:123},{...proof,turns:proof.turns.slice(0,-1)},
    {...proof,turns:[[0,0],[0,0],...proof.turns.slice(2)]}]){
    assert.equal((await post(a,1800,'submit',{...req,proof:invalid})).status,422);
  }
  assert.equal((await get(a,1800,'submit',req)).mine.score,1800);
  for(const mode of [crew,duel]){
    const options={game,mode,limit:2};
    const host=await member(a,'new','',options);
    const {code}=await host.read(m=>m.type==='state');
    let other=await member(b,code,'',options);
    await other.read(m=>m.type==='state');
    for(const seat of [host,other])seat.send('ready',{ready:true});
    await host.read(m=>m.players?.length===2&&m.players.every(p=>p.ready));
    host.send('start');
    const {turn,seed}=await host.read(m=>m.status==='play');
    const run=trip(mode,seed);
    host.send('post',{turn,score:1800});
    await host.read(m=>m.type==='error');
    if(mode===crew){
      for(const move of run.history){
        const n=move.n,seat=n%2?other:host;
        const packet={turn,seq:1+(n>>1),move};
        if(n===0){
          other.send('move',packet);
          assert.equal((await other.read(m=>m.type==='retry')).seq,0);
          host.send('move',{...packet,move:{...move,a:99}});
          assert.equal((await host.read(m=>m.type==='retry')).seq,0);
        }
        if(n===1){
          other.send('move',{...packet,move:{...move,a:run.history[0].a}});
          assert.equal((await other.read(m=>m.type==='retry')).seq,0);
        }
        seat.send('move',packet);
        for(const side of [host,other])assert.deepEqual((await side.read(m=>m.type==='move')).move,move);
        if(n===9){
          seat.send('move',packet);
          await seat.read(m=>m.type==='ack');
          other=await member(b,code,'',options);
          assert.equal((await other.read(m=>m.status==='play')).backlog,10);
          for(const m of run.history.slice(0,10))assert.deepEqual((await other.read(m=>m.type==='move')).move,m);
        }
      }
    }
    const result={turn,proof:mode===duel?record(run):undefined};
    host.send('post',{...result,score:1600});
    await host.read(m=>m.type==='error');
    for(const seat of [host,other])seat.send('post',{...result,score:1800});
    assert.deepEqual((await host.read(m=>m.status==='results')).ranks.map(p=>p.score),[1800,1800]);
    host.send('close');
  }
  console.log('Five Bomber daily engine, monthly league, relay, duplicate words, resumed station and solo race PASS');
}
