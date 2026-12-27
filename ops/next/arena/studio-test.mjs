import {strict as assert} from 'node:assert';
import {actor,cursor,crewMode,stages,tally} from '../trick-shot/referee.mjs';

export async function testStudio({a,b,c,member}){
  const game='trick-shot';
  const setup={game,mode:crewMode,limit:4};
  const host=await member(a,'new','',setup);
  const {code}=await host.read(m=>m.type==='state');
  const guest=await member(b,code,'',setup);
  const last=await member(c,code,'',setup);
  const all=[host,guest,last];
  for(const seat of all)seat.send('ready',{ready:true});
  await host.read(m=>m.players?.length===3&&m.players.every(p=>p.ready));
  host.send('start');
  const {turn,seed}=await host.read(m=>m.status==='play');
  const plan=stages(seed);
  const log=[],seq=[0,0,0];
  let removed=[];
  for(;;){
    const n=cursor(log,3,removed);
    if(n===9)break;
    const index=actor(n,3),seat=all[index];
    const move={n,p:120,x:.6,z:.8,ax:0,ay:0,bx:0,by:0,d:42,h:2};
    const packet={turn,seq:++seq[index],move};
    if(!n){
      guest.send('move',packet);
      assert.equal((await guest.read(m=>m.type==='retry')).seq,0);
      host.send('move',{...packet,move:{...move,p:900}});
      assert.equal((await host.read(m=>m.type==='retry')).seq,0);
    }
    seat.send('move',packet);
    for(let i=0;i<3;i++)if(!removed.includes(i)){
      assert.deepEqual((await all[i].read(m=>m.type==='move')).move,move);
    }
    log.push({index,move});
    if(n===1){
      host.send('leave');
      const update=await guest.read(m=>m.players?.[0]?.out);
      assert.equal(update.host,1);
      assert.equal(update.backlog,2);
      removed=[0];
    }
  }
  const score=tally(plan,3,log).score;
  assert.equal(score,3000);
  guest.send('post',{turn,score:2999});
  await guest.read(m=>m.type==='error');
  for(const seat of [guest,last])seat.send('post',{turn,score});
  assert.deepEqual((await guest.read(m=>m.status==='results')).ranks.map(p=>p.score),[score,score]);
  guest.send('close');
  console.log('Trick Shot: measured rings, invalid order and force, explicit host departure, rotation and tallies PASS');
}
