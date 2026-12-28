import { prepTime } from './yatsugae.js?v=kyudo20261229';
import assert from 'node:assert/strict';
import { placeRoster, leagueDraw, rankedGroups, splitCutoff, distanceGroups, selectTarget, POSITIONS_BY_SIZE } from './competition.js?v=kyudo20261229';
import { leagueController } from './league.js?v=kyudo20261229';
import { randomStream } from './athletes.js?v=kyudo20261229';
import { actionAt } from './sequence.js?v=kyudo20261229';
for (const lanes of [3,4,5,6]) {
  assert.equal(POSITIONS_BY_SIZE[lanes].length,lanes);
  for (const fields of [[0,1],[0,1,2,3],[1]]) {
    const roster = placeRoster(Array.from({length:120},(_,id)=>({id,gender:id<59?'male':'female'})),lanes,fields);
    const slots = new Set(), stands = new Map();
    for (const {slot,gender} of roster) {
      const key=slot.block+'-'+slot.field;
      assert.ok(slot.lane>=0 && slot.lane<lanes);
      if (stands.has(key)) assert.equal(stands.get(key),gender);
      stands.set(key,gender);
      slots.add(key+'-'+slot.lane);
    }
    assert.equal(slots.size,120);
  }
}
for(const target of ['standard','star'])for(const izumeSmallAt of [0,4,5,6,9]){
  const cfg={target,izumeSmallAt};
  for(const phase of ['qualifier','team','league','leagueTie','izume','enkin','rankRace']){
    for(let izume=1;izume<12;izume++)assert.equal(selectTarget(cfg,{phase,izume}),phase==='enkin'?'line':phase==='izume'&&izumeSmallAt&&izume>=izumeSmallAt?'small':target);
  }
}
const ranks=distanceGroups([.2005,.1454,Infinity,.1451,Infinity,.21,.001].map(distance=>({distance})));
assert.deepEqual(ranks.map(g=>g.length),[1,1,1,1,1,2]);
assert.equal(ranks.at(-1)[0].distance,Infinity);
const split=splitCutoff([5,4,4,3,1,2,2,2,2,1,3].map(score=>({score})),8);
assert.equal(split.above.length,5);
assert.equal(split.tied.length,4);
assert.equal(split.slots,3);
assert.equal(actionAt(null,1000).phase,'waiting');
const delay=prepTime('haya')-.72;
const turn={kind:'haya',sample:{rhythm:1,hold:1,sway:.1},speed:1,since:0};
assert.equal(actionAt(turn,0).phase,'prep');
assert.equal(actionAt(turn,delay+4.5).phase,'kai');
turn.releasedAt=delay+5.33;
assert.equal(actionAt(turn,delay+6.7).phase,'lower');
assert.equal(actionAt(turn,delay+7.5).phase,'done');

const rng=randomStream(127);
let ties=0,races=0;
for(let meet=0;meet<2000;meet++) {
  const qualified=Array.from({length:8},(_,i)=>({id:i+meet%2,name:'team'+i,score:24-i}));
  const session={qualified,bracketLog:[]};
  let ended=false,pending=null;
  const simulate=()=>[Math.floor(rng()*6),Math.floor(rng()*6)];
  const cfg={arrows:4,tieArrows:meet%2+1};
  const league=leagueController(session,cfg,{
    start(phase,n,a,b) {
      assert.ok(a && b && a!==b);
      if(phase==='rankRace')races++;
      if(phase==='leagueTie')ties++;
      assert.equal(n,phase==='league'?4:cfg.tieArrows);
      pending=()=>league.finish(...simulate());
    },
    intermission(t,c,go){pending=go;},
    simulate,end(){ended=true;},
  });
  league.next();
  for (let guard=0;!ended&&guard<200;guard++) {
    const f=pending; pending=null;
    assert.ok(f);
    f();
  }
  assert.ok(ended);
  const {teams,logs}=session.league;
  assert.equal(logs.length,28);
  assert.equal(new Set(logs.map(r=>[r.a,r.b].sort().join('-'))).size,28);
  assert.equal(teams.reduce((s,t)=>s+t.score,0),56);
  assert.equal(teams.reduce((s,t)=>s+t.hits,0),logs.reduce((s,t)=>s+t.sa+t.sb,0));
  assert.ok(teams.every(t=>t.wins+t.losses===7&&t.wins*2===t.score));
  assert.ok(qualified.every((t,i)=>t.score===24-i));
  assert.equal(session.teamChampion.rank,1);
  assert.equal(rankedGroups(teams)[0].some(t=>t.id===session.teamChampion.id),true);
}
assert.ok(races>0 && ties>0);
assert.throws(()=>leagueDraw([]));
console.log('PASS 2,000 leagues, 56,000 fixtures, '+ties+' interactive shoot-offs, '+races+' placement rounds, division/target/turn checks');
