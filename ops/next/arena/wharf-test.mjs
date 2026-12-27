import assert from 'node:assert/strict';
import {port,date,cup,duet} from '../gymkhana/port.js';
import {ready,drive,proof,command} from '../gymkhana/physics.js';
import {coach} from '../gymkhana/coach.js';
function run(mode,seed,fail=false){
  const s=ready(port(mode,seed));
  while(!s.done)drive(s,fail?command(1):coach(s));
  return {score:s.finish?s.score:99999,proof:proof(s)};
}

export async function testWharf({a,b,c,get,post,member}){
  const game='gymkhana';
  const first=run(cup,date(cup));
  const req={game,mode:cup,proof:first.proof};
  assert.equal((await post(a,first.score-1,'submit',req)).status,422);
  for(const fake of [{seed:0},{v:2},{t:first.proof.t+'A'},{t:'B'.repeat(540)},{t:'?!'},{extra:1}])
    assert.equal((await post(a,first.score,'submit',{...req,proof:{...req.proof,...fake}})).status,422);
  const ok=()=>get(a,first.score,'submit',req);
  assert.equal((await ok()).mine.score,first.score);
  assert.equal((await ok()).mine.rank,1);
  assert.equal((await get(b,first.score,'submit',req)).mine.rank,1);
  assert(!(await get(a,0,'withdraw',req)).mine);
  const opts={game,mode:duet,limit:3};
  const h=await member(a,'new','',opts);
  const {code}=await h.read(m=>m.type==='state');
  let j=await member(b,code,'',opts);
  const k=await member(c,code,'',opts);
  for(const seat of [h,j,k])seat.send('ready',{ready:true});
  await h.read(m=>m.players?.length===3&&m.players.every(p=>p.ready));
  h.send('start');
  const {turn,seed}=await h.read(m=>m.status==='play');
  const packet={turn,...run(duet,seed)};
  const dnf={turn,...run(duet,seed,true)};
  assert.equal(dnf.score,99999);
  for(const patch of [{score:packet.score+1},{proof:{}},{score:0},{turn:0}]){
    h.send('post',{...packet,...patch});
    await h.read(m=>m.type==='error');
  }
  h.send('post',packet);
  await h.read(m=>m.status==='play'&&m.players.some(p=>p.score===packet.score));
  h.send('post',packet);
  j=await member(b,code,'',opts);
  assert.equal((await j.read(m=>m.status==='play')).players[0].score,packet.score);
  j.send('post',packet);k.send('post',dnf);
  const result=await h.read(m=>m.status==='results');
  assert.deepEqual(result.ranks.map(p=>p.score),[packet.score,packet.score,99999]);
  h.send('close');
  console.log('Harbour cup, duplicate, forged times, tie, timeout and sprint reconnect PASS');
}
