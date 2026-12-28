import assert from 'node:assert/strict';
import {month,cup,crew,validate,verify,signals,encode,span,finish} from '../medal-pusher/signals.js';

// Actual Cannon trace, 18 launches from the December 2026 board. Verify
// the score and packet shape, not whether every claimed pickup happened.
const sample={v:1,mode:cup,seed:202612,t:2160,
  rails:[7977,8048,23597,46297,46368,61917,84697,84738,100317,123017,123108,138637,161317,161428,176937,199717,199748,215337],
  gates:[],tray:[21,3,3,37]};
const empty=(mode,seed)=>({v:1,mode,seed,t:finish,rails:[],gates:[],tray:[0,0,0,0]});
function beam(mode,seed){
  const light=signals(seed)[0].light;
  return {...empty(mode,seed),rails:light.map((angle,i)=>encode(90,i,angle))};
}
export async function testParade({a,b,c,get,member,post}) {
  for(const mode of [cup,crew]){
    const record={...sample,mode};
    assert.equal(verify(mode,202612,record,3612),true);
    for(const patch of [{mode:mode===crew?cup:crew},{seed:202611},{t:finish-1},{rails:[7977,7977]},
      {rails:[7977,7977+142]},{v:2},{t:0},{rails:[encode(span*6+1,1,0)]},{tray:[21,5,3,37]},
      {gates:[1]}, {rails:[...sample.rails,215338]},{bonus:1},{tray:[88,3,3,-2]}])
      assert.equal(verify(mode,202612,{...record,...patch},3612),false);
    assert.equal(verify(mode,202612,record,3611),false);
    assert.equal(verify(mode,202612,record,5001),false);
    assert.equal(verify(mode,202612,{...empty(mode,202612),tray:[1,0,0,0]},12),false);
  }
  assert.equal(month(Date.parse('2026-12-31T15:00Z')),202701);
  const game='medal-pusher',m=month(),body={game,mode:cup,proof:beam(cup,m)};
  assert.equal((await post(a,440,'submit',{...body,proof:beam(cup,m-1)})).status,422);
  assert.equal((await post(a,441,'submit',body)).status,422);
  assert.equal((await get(a,440,'submit',body)).mine.score,440);
  assert.equal((await get(a,440,'submit',body)).total,1);
  for(const mode of [cup,crew]){
    const opt={game,mode,limit:3};
    const h=await member(a,'new','',opt);
    const {code}=await h.read(m=>m.type==='state');
    const other=await member(b,code,'',opt),third=await member(c,code,'',opt);
    for(const p of [other,third])await p.read(m=>m.type==='state');
    for(const p of [h,other,third])p.send('ready',{ready:true});
    await h.read(m=>m.players?.length===3&&m.players.every(p=>p.ready));
    h.send('start');
    const {turn,seed}=await h.read(m=>m.status==='play');
    const proof=beam(mode,seed),score=440;
    assert.equal(validate(mode,seed,proof).score,score);
    h.send('post',{turn,score:5000,proof});
    await h.read(m=>m.type==='error');
    h.send('post',{turn,score,proof});
    h.send('post',{turn,score,proof});
    other.send('post',{turn,score,proof});
    third.send('post',{turn,score:0,proof:empty(mode,seed)});
    const {ranks}=await h.read(m=>m.status==='results');
    assert.equal(ranks.length,3);
    assert.deepEqual(ranks.map(p=>p.rank),mode===cup?[1,1,3]:[1,1,1]);
    assert.equal(ranks.reduce((a,p)=>a+p.score,0),880);
    h.send('close');
  }
  console.log('Medal timing, actual tray proof, JST rollover, malformed packets, duplicate post and 3-seat standings PASS');
}
