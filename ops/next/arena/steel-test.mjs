import assert from 'node:assert/strict';
import {lines,inspect,month,team,shift,proof,verify} from '../steel-ball/gauge.js';
// Three trajectories observed with Cannon at the development frame rate.
// Reuse physically consistent readings. No scores are written outside the
// temporary, in-process workerd instance.
const sample=[
  [206,350,0,6,1,433,-1,2560,549,247,192,2685,242,33],
  [206,350,0,6,1,433,22,2560,543,123,192,2939,9,33],
  [206,350,0,6,0,433,-30,2560,488,-52,197,3095,2793,0]
];
const miss=sample[2];
const misses=[miss,miss,miss];
export async function testMolds({a,b,c,get,member,post}){
  const game='steel-ball',now=month(),mode=shift;
  const verified=proof(mode,202612,sample);
  assert.equal(verify(mode,202612,verified,1298),true);
  assert.equal(verify(mode,202612,verified,1297),false);
  assert.equal(verify(mode,202611,verified,1298),false);
  assert.equal(verify(team,202612,verified,1298),false);
  for(const index of [0,1,2,3,4,5,6,7,8,9,10,11,12,13]){
    const amended=structuredClone(verified);
    amended.rows[0][index]=-20000;
    assert.equal(verify(mode,202612,amended,1298),false);
  }
  const rows=lines(now).map((idx,i)=>inspect(idx,sample[i])?sample[i]:miss);
  const score=lines(now).reduce((acc,idx,i)=>acc+inspect(idx,rows[i]).score,0);
  const body={game,mode,proof:proof(mode,now,rows)};
  assert.equal((await post(a,score+1,'submit',body)).status,422);
  assert.equal((await get(a,score,'submit',body)).mine.score,score);
  assert.equal((await get(a,score,'submit',body)).total,1);
  for(const mode of [shift,team]){
    const opts={game,mode,limit:mode===team?4:2};
    const h=await member(a,'new','',opts);
    const {code}=await h.read(m=>m.type==='state');
    const party=[h];
    for(const token of [b,c,'d'.repeat(32)].slice(0,opts.limit-1)){
      const p=await member(token,code,'',opts);
      await p.read(m=>m.type==='state');
      party.push(p);
    }
    for(const p of party)p.send('ready',{ready:true});
    await h.read(m=>m.players?.length===opts.limit&&m.players.every(p=>p.ready));
    h.send('start');
    const {turn,seed}=await h.read(m=>m.status==='play');
    const record=proof(mode,seed,misses);
    h.send('post',{turn,score:2800,proof:record});
    await h.read(m=>m.type==='error');
    for(const p of party)p.send('post',{turn,score:0,proof:record});
    const end=await h.read(m=>m.status==='results');
    assert.equal(end.ranks.length,party.length);
    assert(end.ranks.every(p=>p.score===0&&(mode===shift?p.rank:p.teamRank)===1));
    h.send('close');
  }
  console.log('Casting mold coordinates, team and individual, monthly records verified');
}
