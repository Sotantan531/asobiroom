// Cartography has one source of truth, the walkable plan and its locks.
// Reading the map must not have access to hidden actors or object locations.
import assert from 'node:assert/strict';
import {buildMap} from '../../../sector-11/world/map.js';
import {readInset} from './inset.mjs';
import {placeNames} from '../../../sector-11/interface/folio.js';
import {clue, reflection, story, survey, titles} from '../../../sector-11/interface/survey.js';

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
  // No clues from behind a wall, from an unseen item or from a previous
  // run. In particular, remember the abbot's shortcut only after a visit.
  const review=run(level);
  review.time=100;
  review.found=1;
  const check=(room,pattern)=>{
    review.player.room=room;
    const advice=reflection(review);
    if(['hard','nightmare'].includes(level))assert.equal(advice,'捕まるまでの足跡');
    else assert.match(advice,pattern);
    assert.equal(memo.trail.length,1);
  };
  check('reading',/本棚/);
  review.visited.add('abbot');
  check('reading',/東高廊/);
  check('procession',/中庭/);
  review.touched=true;
  check('procession',/一歩離れ/);
  review.touched=false;
  check('belfry',/鐘を鳴らす/);
  review.bellWait=16;
  check('tower',/余韻/);
  review.player.material='stairs';
  check('library',/踊り場/);
  review.player.material='stone';
  check('ossuary',/石棺/);
  check('chapel',/階段が二つ/);
  check('seal',/長押し/);
  review.escape=true;
  check('seal',/東の格子/);
  check('escape',/分岐/);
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
  assert.equal(entry.locks.length,0);
  const door=map.doors.find(d=>d.lock==='key');
  const winch=map.sites.find(q=>q.id==='winch');
  // Nothing appears until the matching failed action. Notifications
  // about a hunter, a ringing bell or a sealed altar are not markers.
  memo.note('door',door);
  memo.note('locked',{id:'rope',x:0,y:0,z:21.7});
  assert.equal(memo.leaf(1).locks.length,0);
  for(let i=0;i<2;i++){
    memo.note('locked',{...door,needs:'key'});
    memo.note('locked',{...winch,needs:'gear'});
  }
  const count=hard?0:1;
  for(const n of [0,1]){
    const {locks}=memo.leaf(n);
    assert.equal(locks.length,count);
    assert.ok(!locks.some(q=>q.ready));
  }
  assert.equal(memo.leaf(2).locks.length,0);
  s.key=true;
  assert.ok(memo.leaf(1).locks.every(q=>q.ready));
  assert.ok(!memo.leaf(0).locks.some(q=>q.ready));
  memo.note('unlock',door);
  assert.equal(memo.leaf(1).locks.length,0);
  s.gear=true;
  assert.ok(memo.leaf(0).locks.every(q=>q.ready));
  memo.note('lever',winch);
  assert.equal(memo.leaf(0).locks.length,0);
  s.key=false;s.gear=false;
  memo.note('locked',{...door,needs:'key'});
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
// Simulate a quarter turn and a reversal entirely between repaints.
const track=(fps)=>{
  const s=run('normal');
  const follow=(x,z,t)=>{
    Object.assign(s.player,{x,z});
    memo.trace(s);
    if(t%(60/fps)===0)memo.trace(s);
  };
  for(let t=0;t<7;t++) follow(0,18-t*.075,t);
  for(let t=1;t<=6;t++) follow(t*.075,17.55,6+t);
  for(let t=1;t<=18;t++) follow((6-t)*.075,17.55,12+t);
  assert.ok(memo.trail.some(q=>q.x===0&&q.z===17.55));
  assert.ok(memo.trail.some(q=>q.x>=.44&&q.z===17.55));
  return memo.trail.slice();
};
for(const rate of [2,5,10,15,20,30])assert.deepEqual(track(rate),track(60));
{
  const s=run('easy');
  s.player={x:-14,y:0,z:2,room:'procession'};
  memo.trace(s);
  for(const d of map.doors)if(d.lock==='key')memo.note('locked',{...d,needs:'key'});
  const leaf=memo.leaf(1);
  for(const [w,h] of [[440,180],[426,263],[683,553],[1010,732],[280,410]]){
    const unit=Math.min((w-(w/h>1.5?96:24))/74,(h-8)/66);
    const area={w,h,unit,left:w*.5+unit,top:h*.5+1.5*unit};
    const text=placeNames(leaf,area,null,s.player);
    const names=new Set(text.map(v=>v.id));
    assert(names.has('archive'),'identify the locked archive '+w+'x'+h);
    assert(names.has('nave')&&names.has('library'));
    assert.equal(text.length,names.size);
    for(const q of text){
      const a=q.size*(q.vertical?1:q.word.length)*.5;
      const b=q.size*(q.vertical?q.word.length:1)*.55;
      assert(q.cx>=a&&q.cx+a<=w&&q.cy>=b&&q.cy+b<=h);
      for(const l of leaf.locks){
        const x=area.left+l.x*unit,z=area.top+l.z*unit;
        assert(Math.abs(x-q.cx)>a+7||Math.abs(z-q.cy)>b+7);
      }
    }
  }
}
// Only the uncapped garden bays and open transverse aisle have paired
// stops. A line of sight, a closed or open door and a rail are not exits.
for(const level of ['easy','normal','hard','nightmare']){
  const local=readInset(map);
  const s=run(level);
  s.player={room:'nave',x:0,y:0,z:3,yaw:0};s.visited.add('nave');
  const hard=['hard','nightmare'].includes(level);
  const first=local(s);
  assert.equal(first.length,hard?0:2);
  assert(first.every(q=>q.dark&&q.vertical&&Math.abs(Math.abs(q.x)-11)<.2&&q.z===0));
  s.visited.add('procession');s.visited.add('east');
  assert.equal(local(s).length,2);
  assert(local(s).every(q=>!q.dark));
  s.player.z=9;assert.equal(local(s).length,0);
  s.player={room:'procession',x:-14,y:0,z:1};
  s.visited.add('court');s.visited.add('cloister');
  s.visited.add('altar');
  memo.trace(s);
  const l=memo.leaf(1);
  const bays=x=>l.passages.filter(p=>p.x===x).map(p=>p.z).sort((a,b)=>a-b);
  assert.deepEqual(bays(-16.87),[-7,1,13]);
  assert.deepEqual(bays(-31),[-11,1,17]);
  assert.deepEqual(bays(-11).filter(z=>z> -17&&z<18),[3]);
  assert(!memo.leaf(0).passages.some(q=>[q.a,q.b].includes('seal')));
}
memo.clear();
assert.equal(memo.trail.length,0);
console.log('PASS chart levels, 30 room names, physical stair, hidden exits, wing clues, attempted locks, no tracking, reset');
