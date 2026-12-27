import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {floorsPlugin} from './floors.mjs';

export async function testClock({a,b,get,member,post}){
  const game='croon';
  const {build}=createRequire(import.meta.url)('esbuild');
  const modules=await build({entryPoints:[fileURLToPath(new URL('../croon/drive.js',import.meta.url))],
    bundle:true,plugins:[floorsPlugin],format:'esm',platform:'node',target:'es2022',write:false});
  const api=await import('data:text/javascript;base64,'+Buffer.from(modules.outputFiles[0].text).toString('base64'));
  const {apply,course,drive,relay,month,proof}=api;
  function tape(mode,seed){
    let run=api.build(course(mode,seed));
    while(!run.done)run=apply(run,(run.rows.length*293+123)%648).run;
    return {score:run.score,proof:proof(run)};
  }
  const r=tape(drive,month());
  const setup={game,mode:drive,proof:r.proof};
  assert.equal((await post(a,r.score===0?1:0,'submit',setup)).status,422);
  for(const delta of [{v:3},{mode:relay},{seed:0},{inputs:r.proof.inputs.slice(1)},{inputs:[648]}]){
    assert.equal((await post(a,r.score,'submit',{...setup,proof:{...r.proof,...delta}})).status,422);
  }
  assert.equal((await get(a,r.score,'submit',setup)).mine.score,r.score);
  for(const mode of [drive,relay]){
    const info={game,mode,limit:2};
    const host=await member(a,'new','',info);
    const {code}=await host.read(m=>m.type==='state');
    let guest=await member(b,code,'',info);
    await guest.read(m=>m.type==='state');
    for(const seat of [host,guest])seat.send('ready',{ready:true});
    await host.read(m=>m.players?.length===2&&m.players.every(p=>p.ready));
    host.send('start');
    const {turn,seed}=await host.read(m=>m.status==='play');
    const run=tape(mode,seed);
    host.send('post',{turn,score:run.score});
    await host.read(m=>m.type==='error');
    if(mode===relay){
      for(const [n,t] of run.proof.inputs.entries()){
        const actor=n%2?guest:host;
        const packet={turn,seq:1+(n>>1),move:{n,t}};
        if(!n){
          guest.send('move',packet);
          assert.equal((await guest.read(m=>m.type==='retry')).seq,0);
          host.send('move',{...packet,move:{n,t:648}});
          assert.equal((await host.read(m=>m.type==='retry')).seq,0);
        }
        actor.send('move',packet);
        for(const seat of [host,guest])assert.deepEqual((await seat.read(m=>m.type==='move')).move,{n,t});
        if(n===1){
          actor.send('move',packet);await actor.read(m=>m.type==='ack');
          guest=await member(b,code,'',info);
          assert.equal((await guest.read(m=>m.status==='play')).backlog,2);
          for(const v of run.proof.inputs.slice(0,2))assert.equal((await guest.read(m=>m.type==='move')).move.t,v);
        }
      }
    }
    const valid={turn,proof:mode===drive?run.proof:undefined};
    host.send('post',{...valid,score:run.score===0?1:0});
    await host.read(m=>m.type==='error');
    for(const seat of [host,guest])seat.send('post',{...valid,score:run.score});
    const result=await host.read(m=>m.status==='results');
    assert.deepEqual(result.ranks.map(p=>p.score),[run.score,run.score]);
    host.send('close');
  }
  console.log('Croon drive: monthly and relay physics, invalid launches, reload, incorrect scores PASS');
}
