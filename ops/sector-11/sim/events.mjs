import assert from 'node:assert/strict';
import { buildMap } from '../../../sector-11/world/map.js';
import { atmosphere } from '../../../sector-11/sim/atmosphere.js';
import { ritual } from '../../../sector-11/sim/ritual.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { MECHANISM, PLAYER, distance } from '../../../sector-11/sim/tuning.js';

const map = buildMap();
const events = new Set();
const anchor = q => [q.kind,q.x,q.y,q.z].join('/');
const anchors = new Set(map.events.map(anchor));

// Isolate the ambient scheduler from AI. Visit all authored anchors at
// different phases of its seeded clock. Each visit is long enough for two
// observations even at the sparsest interval.
function tour(seed, level) {
  const s = {seed, level, time:0, altarAt:-Infinity, bellAt:-Infinity, hint:'test'};
  const log = [], consumed = new Set();
  let winds = 0, hints = 0;
  const air = atmosphere(map,s,{wind(){ winds++; }},(kind,data)=>{
    if (kind === 'hint') {
      assert.equal(level,'easy');
      assert.equal(data.text,s.hint);
      assert(!s.escape && !s.focus);
      hints++;
      return;
    }
    assert.equal(kind,'ambient');
    assert(!s.escape);
    assert(s.time >= s.altarAt + 6 && s.time >= s.bellAt + 8);
    if (log.length) {
      const last = log.at(-1);
      assert(s.time - last.time >= 21);
      assert.notEqual(data.kind,last.kind);
    } else {
      assert(s.time >= 14 && s.time <= 28);
    }
    if (anchors.has(anchor(data))) {
      assert(distance(s.player, data) <= (s.player.room === data.room ? 16 : 7));
      if (['book','pebble'].includes(data.kind)) {
        assert(!consumed.has(anchor(data)));
        consumed.add(anchor(data));
      }
    }
    log.push({...data,time:s.time});
    events.add(data.kind);
  });
  for (let i = 0; i < map.events.length; i++) {
    const q = map.events[(i + seed) % map.events.length];
    s.player = {x:q.x, y:q.y < 0 ? -4 : q.y <= 6 ? 0 : 6, z:q.z, room:q.room};
    for (let sec = 0; sec < 96; sec++) {
      if (i % 5 === 0 && sec === 42) s.bellAt = s.time;
      if (i % 11 === 2 && sec === 12) s.altarAt = s.time;
      s.focus = sec < 17;
      air.tick();
      s.time++;
    }
  }
  s.escape = true;
  for (let i=0;i<120;i++) { air.tick(); s.time++; }
  assert.equal(winds,log.filter(q=>q.kind==='wind').length);
  if (level==='easy') assert(hints>0);
  else assert.equal(hints,0);
  return log;
}
let count = 0;
for (let i=0; i<16; i++) {
  const seq = tour(i,'normal');
  assert.deepEqual(seq,tour(i,'easy'));
  count += seq.length;
}
assert.deepEqual(events,new Set(map.events.map(q=>q.kind)));
console.log('PASS ambient scheduler',events.size,'kinds',count,'events, no repeats, quiet periods, priority, one-shot props and hints');

// Small empty room isolates context action and hold/release semantics.
// Walkable approaches and shutters on the full map are in routes.mjs.
const sites = ['key','gear','lever','shard','shard','shard','shard','shard',
               'altar','dial','exit','bell','record','secret'].map((type,i)=>({
  type, id:'q'+i, room:'nave', x:i*5, y:.9, z:0, group:i-3,
}));
const hall = {rooms:[{id:'nave',name:'大聖堂'}],floors:[{x:32,y:0,z:0,w:80,d:8,room:'nave'}]};
const space = createSpace(hall);
const p = {x:0,y:0,z:1,room:'nave'};
const s = {
  player:p,doors:[],sites,level:'normal',time:0,visited:new Set(),found:0,records:new Set(),
  turns:0,fragments:new Set(),turnAt:-Infinity,bellAt:-Infinity,bellWait:0,
};
const gates = [], cues = [], ended = [];
const machine = {activate:lock=>gates.push(lock)};
const game = ritual(hall,s,space,machine,(kind,q)=>cues.push([kind,q.id]),result=>ended.push(result));
const eye = () => ({...p,y:p.y+PLAYER.eye,yaw:0,pitch:0});
function aim(i) {
  p.x = sites[i].x;
  game.focus(eye());
  if (!sites[i].taken && sites[i].type!=='exit') assert.equal(s.focus?.id,sites[i].id);
  else assert.equal(s.focus,null);
}
function press(i,allowed=true) {
  aim(i);
  assert.equal(s.focus.available,allowed);
  game.act('use',eye());
  if (!allowed) {
    assert.deepEqual(cues.at(-1),['locked',sites[i].id]);
    assert(!sites[i].taken);
  }
}
function advance(dt,use=false) {
  s.time+=dt;
  game.tick({use},eye());
}
for (const i of [2,8,9]) press(i,false);
aim(10);
advance(0);
assert.deepEqual(ended,[]);
press(11);
assert.equal(s.bellWait,MECHANISM.bell);
advance(MECHANISM.bell - 1/60);
press(11,false);
advance(1/30);
press(11);
press(12);
aim(12);
game.act('use',eye());
assert.equal(s.records.size,1);
assert.equal(cues.filter(([k])=>k==='record').length,1);
press(13);
press(0);
press(1);
press(2);
for(let i=3;i<7;i++)press(i);
press(8,false);
press(7);
assert.equal(s.found,5);
press(8);
press(9);
press(9);
advance(MECHANISM.click - .01,true);
assert.equal(s.turns,1,'rapid taps must not bypass the wheel');
advance(.02,false);
advance(1,true);
assert.equal(s.turns,1,'holding again needs a fresh press');
press(9);
assert.equal(s.turns,2);
aim(8);
advance(2,true);
aim(9);
advance(2,true);
assert.equal(s.turns,2,'leaving focus cancels a held action');
press(9);
assert.equal(s.turns,3);
assert(s.escape);
assert.deepEqual(gates,['q13','lever','altar','dial']);
assert.equal(cues.filter(([k])=>k==='escape').length,1);
assert.deepEqual(ended,[]);
aim(10);
advance(0);
assert.deepEqual(ended,['escape']);
console.log('PASS locked progression, repeat bell timeout, one-shot record, wheel timing and release, exit threshold');
