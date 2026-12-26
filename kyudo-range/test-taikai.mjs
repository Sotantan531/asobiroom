import assert from 'node:assert/strict';
import { fixture, defaults, speeds, splitStats } from './taikai.js?v=kyudo20261227';
import { randomStream, athlete } from './athletes.js?v=kyudo20261227';
import { meetModel,shotContext,cpuTrajectory } from './team.js?v=kyudo20261227';
import { timeline } from './pacing.js?v=kyudo20261227';
import { DEFAULTS, targetContains } from './flight.js?v=kyudo20261227';

const teams=(lanes,human=false)=>[0,1].map(side=>({members:Array.from({length:lanes},(_,i)=>{
  const key=side+'-'+i;
  return {uid:key,key,initial:key,human,kg:14,model:'shiranagi',ability:athlete(key,.65)};
})}));
function pair(rules,manual=false){return fixture({...defaults,...rules},teams(rules.lanes,manual),'a')}
const hit={hit:true,x:.01,y:.01},miss={hit:false,x:.23,y:-.10};
for(const first of [0,1]){
  const m=pair({lanes:1,arrows:4,first,soloTie:'line'});
  for(let i=0;i<8;i++){
    const side=(first+i)%2;
    assert.equal(m.begin(1-side,i),null);
    const t=m.begin(side,i);
    assert.equal(t.row,Math.floor(i/2));
    assert.ok(!m.begin(side,i));assert.ok(m.land(t,hit,i));assert.ok(!m.land(t,hit,i));
  }
  assert.ok(m.advance(8));assert.equal(m.round.target,'line');
  for(let j=0;j<3;j++){
    for(const side of [first,1-first]){
      const t=m.begin(side,10);
      assert.equal(t.row,0);
      const v=j===0?{...miss,ground:true}:j===1?miss:{...hit,y:0,x:side?.03244:.03242};
      assert.ok(m.land(t,v,10));
    }
    if(j<2)assert.ok(m.advance(10));
  }
  assert.equal(m.winner,0);
  assert.equal(m.rounds[0].fields[1].shots,4);
}
for(const lanes of [2,3,4,5,6])for(const first of [0,1]) {
  const m=pair({lanes,arrows:4});
  for(let j=0;j<5;j++){
    const {fields,goal}=m.round;
    assert.equal(goal,[4,2,1,1,1][j]);
    const t=fields.map((f,i)=>m.begin(i,1));
    assert.ok(t[0]&&t[1]);
    for(const side of [first,1-first]){
      for(let i=0;i<lanes*goal;i++){
        const turn=i?m.begin(side,1):t[side];
        assert.equal(turn.lane,i%lanes);
        assert.ok(m.land(turn,j===4&&side===1&&i===0?miss:hit,1));
      }
      if(side===first){assert.equal(m.winner,undefined);assert.ok(!m.advance(1))}
    }
    if(j<4)assert.ok(m.advance(1));
  }
  assert.equal(m.winner,0);
  assert.equal(m.rounds.length,5);
}
for(const teamTie of ['pair','single','draw']) {
  const m=pair({lanes:2,arrows:1,limit:2,teamTie},true);
  assert.ok(m.alternate);
  while(m.winner===undefined){
    assert.equal(m.round.goal,!m.round.index||teamTie==='single'?1:2);
    for(let i=0;i<m.round.goal*4;i++)m.land(m.begin(i%2,1),miss,1);
    m.advance(1);
  }
  assert.equal(m.winner,-1);
}
const rng=randomStream('taikai-2026');
let total=0,hits=0,ties=0,repeated=0,simultaneous=0;
const hist=[0,0,0,0];
for(let i=0;i<3000;i++){
  const target=['standard','star','enteki','entekiKasumi'][i%4],lanes=target.startsWith('enteki')?3:2+i%5;
  const cfg={...defaults,lanes,arrows:[2,4,8,12,16,20][i%6],target,limit:30};
  const m=fixture(cfg,teams(lanes),String(i));
  const model=meetModel(m.id,cfg);
  let tick=0;
  while(m.winner===undefined){
    assert.ok(tick++<1500);
    const r=m.round,order=rng()>.5?[0,1]:[1,0];
    for(const side of order){
      const f=r.fields[side];
      if(!f.turn)m.begin(side,tick);
      if(!f.turn||rng()<.19)continue;
      const t=f.turn,o=r.fields[1-side];
      const c=shotContext(r.index?'teamTie':'team',r.index,t.row,t.lane,lanes,r.goal,f,o,false,false);
      const sample=model.sample(t.person,c,target);
      if(i<100){
        const {shot:s}=cpuTrajectory({...DEFAULTS,...t.person,target,mode:target.startsWith('enteki')?'enteki':'shrine'},sample,1.1,5.1,0,target);
        assert.equal(!s.ground && targetContains(target,s.impact.x,s.impact.y,s.target),sample.hit);
        assert.ok(Math.hypot(s.offset.x-sample.x,s.offset.y-sample.y)<1e-6);
      }
      model.record(t.person,sample,c);
      assert.equal(t.lane,f.shots%lanes);
      m.land(t,sample,tick);
      if(o.history.at(-1)?.landed===tick)simultaneous++;
      total++;hits+=+sample.hit;hist[i%4]+=+sample.hit;
    }
    if(r.fields.every(f=>f.ended)){
      for(const f of r.fields){
        assert.equal(f.history.length,r.goal*lanes);
        assert.equal(splitStats(f.history).hits,f.hits);
      }
      if(m.advance(tick)){ties++;if(r.index)repeated++}
    }
  }
}
function advance(rate,skip){
  let steps=0,records=[];
  const advance=timeline(dt=>{
    assert.equal(dt,1/120);
    if(++steps%430===0)records.push(steps);
    if(steps>=7200)return false;
  });
  advance.restart(0);
  for(let time=16;steps<7200;time+=16)advance.advance(time,rate,skip);
  return records;
}
for(const speed of speeds)assert.deepEqual(advance(speed,false),advance(1,true));
console.log({matches:3000,total,hits,ties,repeated,simultaneous,hist});
