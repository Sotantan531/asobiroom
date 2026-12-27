// Exercise the same command protocol against local workerd, including an
// invalid drop and a socket replacement before the last successful drop.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {strict as assert} from 'node:assert';
import {floorsPlugin} from './floors.mjs';
import {route,crew,event,month} from '../sky-stack/cities.js';

export async function testSky({a,b,get,member,post}){
  const game='sky-stack';
  const {build}=createRequire(import.meta.url)('esbuild');
  const result=await build({entryPoints:[fileURLToPath(new URL('../sky-stack/lift.js',import.meta.url))],
    bundle:true,plugins:[floorsPlugin],format:'esm',platform:'node',target:'es2022',write:false});
  const {create,accept,proof,nearest,tokenAt}=await import('data:text/javascript;base64,'+
    Buffer.from(result.outputFiles[0].text).toString('base64'));
  function lift(mode,seed){
    let r=create(event(mode,seed));
    while(!r.done)r=accept(r,tokenAt(r.stage,nearest(r.stage,0),false));
    assert.equal(r.score,4600);
    return proof(r);
  }
  const tape=lift(route,month());
  const info={game,mode:route,proof:tape};
  assert.equal((await post(a,1,'submit',info)).status,422);
  for(const proof of [{...tape,seed:tape.seed+1},{...tape,inputs:[0,...tape.inputs]},{...tape,extra:0}]){
    assert.equal((await post(a,4600,'submit',{...info,proof})).status,422);
  }
  assert.equal((await get(a,4600,'submit',info)).mine.score,4600);
  for(const mode of [route,crew]){
    const setup={game,mode,limit:2};
    const host=await member(a,'new','',setup);
    const {code}=await host.read(m=>m.type==='state');
    let guest=await member(b,code,'',setup);
    await guest.read(m=>m.type==='state');
    for(const seat of [host,guest])seat.send('ready',{ready:true});
    await host.read(m=>m.players?.length===2&&m.players.every(p=>p.ready));
    host.send('start');
    const {turn,seed}=await host.read(m=>m.status==='play');
    const trace=lift(mode,seed);
    host.send('post',{turn,score:4600});
    await host.read(m=>m.type==='error');
    if(mode===crew){
      for(const [n,t] of trace.inputs.entries()){
        const who=n%2?guest:host;
        const packet={turn,seq:1+(n>>1),move:{n,t}};
        if(!n){
          guest.send('move',packet);
          assert.equal((await guest.read(m=>m.type==='retry')).seq,0);
          host.send('move',{...packet,move:{n,t:99999}});
          assert.equal((await host.read(m=>m.type==='retry')).seq,0);
        }
        who.send('move',packet);
        for(const seat of [host,guest])assert.deepEqual((await seat.read(m=>m.type==='move')).move,{n,t});
        if(n===18){
          who.send('move',packet);await who.read(m=>m.type==='ack');
          guest=await member(b,code,'',setup);
          assert.equal((await guest.read(m=>m.status==='play')).backlog,19);
          for(const value of trace.inputs.slice(0,19))assert.equal((await guest.read(m=>m.type==='move')).move.t,value);
        }
      }
    }
    const packet={turn,proof:mode===route?trace:undefined};
    host.send('post',{...packet,score:4500});
    await host.read(m=>m.type==='error');
    for(const seat of [host,guest])seat.send('post',{...packet,score:4600});
    const result=await host.read(m=>m.status==='results');
    assert.deepEqual(result.ranks.map(p=>p.score),[4600,4600]);
    host.send('close');
  }
  console.log('Sky Stack monthly proof, 20-floor relay, wrong seat, replay to floor 19 and score validation PASS');
}
