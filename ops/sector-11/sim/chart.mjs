// Cartography has one source of truth, the walkable plan and its locks.
// Reading the map must not have access to hidden actors or object locations.
import assert from 'node:assert/strict';
import {buildMap} from '../../../sector-11/world/map.js';
import {clue, story, survey, titles} from '../../../sector-11/interface/survey.js';

const map=buildMap(),memo=survey(map);
const roomIds=map.rooms.map(r=>r.id).sort();
assert.deepEqual(titles.flatMap(a=>a.map(([name])=>name)).sort(),roomIds);
assert.deepEqual([-6,-4,0,.6,6].map(story),[0,0,1,1,2]);
const secret={id:'bookSwitch',taken:false};
function run(level){
  return {
    level,player:{room:'entry',x:0,y:0,z:21.7},visited:new Set(['entry']),
    fragments:new Set(),sites:[secret,{id:'record',get x(){throw Error('site coordinate');}}],
    found:0,altar:false,escape:false,lever:false,
    get hunters(){throw Error('hunter data');},
  };
}
for(const level of ['easy','normal','hard','nightmare']){
  const s=run(level);
  memo.trace(s);
  assert.equal(memo.trail.length,1);
  const hard=['hard','nightmare'].includes(level);
  const entry=memo.leaf(1),base=memo.leaf(0);
  assert.ok(entry.contains(s.player.x,s.player.z));
  assert.equal(entry.marked('nave'),level==='easy');
  assert.equal(entry.known('library'),!hard);
  assert.equal(base.known('seal'),false);
  assert.equal(base.known('escape'),false);
  assert.equal(base.floor.length===0,hard);
  assert.equal(entry.steps.some(f=>f.room==='seal'),false);
  assert.equal(entry.archiveOpen,false);
  assert.equal(clue(s).length===0,hard);
  s.player={x:0,y:.6,z:-16.04,room:'altar'};
  s.visited.add('altar');memo.trace(s);
  assert.equal(memo.leaf(1).contains(0,-19.58),true);
  s.fragments.add(2);
  s.found=1;
  assert.ok(!clue(s).includes('図書室'));
  s.altar=true;s.found=5;s.lever=true;
  secret.taken=true;
  s.player={x:0,y:-3.5,z:-24.24,room:'seal'};
  s.visited.add('seal');memo.trace(s);
  for(const n of [0,1]){
    const leaf=memo.leaf(n);
    assert.ok(leaf.steps.some(f=>f.room==='seal'));
    assert.equal(leaf.archiveOpen,true);
  }
  assert.equal(memo.leaf(0).marked('seal'),true);
  assert.equal(memo.leaf(0).known('escape'),false);
  s.escape=true;
  assert.equal(memo.leaf(0).known('escape'),!hard);
  s.visited.add('escape');
  assert.equal(memo.leaf(0).known('escape'),true);
  for(let i=0;i<120;i++){
    s.player.x=i*.71;
    memo.trace(s);
  }
  assert.equal(memo.trail.length,84);
  assert.equal(memo.trail[0].x,36*.71);
  secret.taken=false;
}
memo.clear();
assert.equal(memo.trail.length,0);
console.log('PASS chart levels, 30 room names, physical stair, hidden exits, wing clues, no tracking, reset');
