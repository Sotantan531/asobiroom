import assert from 'node:assert/strict';
import { seekTape, tapeShot, tapeCaption } from './viewing.js?v=kyudo20261227';
import { fixture, defaults, speeds, splitStats, restoreRules } from './taikai.js?v=kyudo20261227';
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
// Partial stands still have a last arrow. A stale roster or missing
// preference must never choose an absent archer or create a zero clock.
assert.deepEqual(splitStats([0,1].map(row=>({row,hit:true})),2).parts,[1,0,1]);
assert.deepEqual(splitStats([0,1,2,3,4,5].map(row=>({row,hit:true})),6).parts,[2,2,2]);
{
  const saved={target:'enteki',lanes:6,lane:5,arrows:0,first:6,names:[null,5],tempo:['bad',0],
    sides:[[{},null],null],skip:['nock','bad'],pace:'bad',play:'one',order:'broken'};
  const r=restoreRules(saved);
  assert.deepEqual([r.lanes,r.lane,r.arrows,r.first,r.tempo,r.skip,r.order],[3,2,1,0,[1,0],['nock'],'independent']);
  assert.equal(r.sides[0][1].member,-1);
  assert.deepEqual(r.names,defaults.names);
  assert.equal(saved.lane,5);
}
// Overlapping preparations, an exact simultaneous release, a second
// stand and a shoot-off must remain navigable in both directions.
{
  const shots=[10,10,10.12,12.4,20,25,31].map((release,i)=>({
    started:i%2?5:4,release,landed:release+.5,side:i%2,lane:0,name:'射手'+i,row:i>=6?0:i>=4?4:i,
    round:i>=6?1:0,hit:true,distance:.0834,points:10,
  }));
  const frozen=JSON.stringify(shots);
  const t={clip:{rounds:[{index:0,started:0},{index:1,started:30}]},shots,time:0};
  for(const s of shots){
    seekTape(t,'next');assert.equal(tapeShot(t),s);
    seekTape(t,'release');assert.equal(t.time,s.release-.15);
    seekTape(t,'impact');assert.equal(t.time,s.landed);assert.ok(t.paused);
  }
  for(const s of shots.slice(0,-1).reverse()){seekTape(t,'back');assert.equal(tapeShot(t),s)}
  seekTape(t,'stand');assert.equal(tapeShot(t),shots[4]);
  seekTape(t,'tie');assert.equal(tapeShot(t),shots[6]);assert.equal(t.time,30);
  seekTape(t,'back','0-0');assert.equal(tapeShot(t),shots[4]);
  seekTape(t,'back','0-0');assert.equal(tapeShot(t),shots[2]);
  assert.equal(JSON.stringify(shots),frozen);
  const names=[{name:'前'},{name:'後'}],r={index:0,name:'本戦',target:'enteki'};
  assert.doesNotMatch(tapeCaption(r,names,[],shots[0],10.2).status,/10点|cm|的中/);
  assert.match(tapeCaption(r,names,shots.slice(0,4),shots[0],14).info,/20点/);
  const line=tapeCaption({...r,line:true,target:'entekiLine'},names,shots.slice(0,2),shots[0],11);
  assert.match(line.status,/8.34 cm/);assert.doesNotMatch(line.status+line.info,/射　|中 |点|立/);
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

// Simulate a one-second UI stall. The rate drops to 1x for the half-second
// of an important shot halfway through the frame, then returns to 16x.
for (const frames of [1, 4, 60, 143]) {
  let ticks=0;
  const dynamic = timeline(()=>{ticks++});
  dynamic.restart(0);
  const speed=()=>ticks>=480 && ticks<540 ? 1 : 16;
  for(let i=1;i<=frames;i++)dynamic.advance(1000*i/frames,speed);
  assert.equal(ticks,1020);
}
