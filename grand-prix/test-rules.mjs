import test from 'node:test';
import assert from 'node:assert/strict';
import { create, drawCourse, standings, record, advance, restore } from './rules.mjs';

const game = (count = 4, team = false) =>
  create(['A','B','C','D'].slice(0,count),team,['gunman','crystal-pop'],123);
const push = (state, ...scores) => scores.reduce((s,value) => {
  const next = record(s,standings(s).next.i,value);
  assert.deepEqual(restore(JSON.stringify(next)),next);
  return next;
},state);
const tally = s => standings(s).table.map(p => [p.i,p.total,p.rank]);

test('rotating order, tied ranks, zero scores and failed attempts', () => {
  let s = push(game(),1400,1200,1200,null);
  assert.deepEqual(tally(s),[[1,100,1],[2,100,1],[0,50,3],[3,0,4]]);
  s = advance(s);
  assert.equal(standings(s).next.i,1);
  s = push(s,300,160,0,null);
  assert.deepEqual(tally(s),[[1,200,1],[2,175,2],[0,50,3],[3,50,3]]);
  assert.equal(standings(s).decided,true);
  assert.throws(() => advance(s));
});

test('team finals do not replace aggregate scores',() => {
  let s = push(game(4,true),1000,2000,4000,3000);
  assert.deepEqual(tally(s),[[0,130,1],[1,125,2]]);
  s = push(advance(s),500,300,100,200);
  assert.equal(standings(s).decided,false);
  assert.deepEqual(tally(s),[[0,255,1],[1,255,1]]);
  s = advance(s);
  assert.equal(standings(s).sprint,true);
  s = push(s,null,3000,4000,2000);
  assert.deepEqual(tally(s),[[1,255,1],[0,255,2]]);
  assert.equal(standings(s).decided,true);
});

test('only co-leaders enter one sudden death round, a second tie is final',() => {
  let s = push(game(3),1800,1800,null);
  s = push(advance(s),200,100,200);
  s = advance(s);
  assert.equal(standings(s).order.length,2);
  s = push(s,1900,1900);
  assert.deepEqual(tally(s),[[0,200,1],[1,200,1],[2,50,3]]);
  assert.equal(standings(s).decided,true);
  assert.throws(() => advance(s));
});

test('retirement never erases previous points and cannot win',() => {
  let s = push(game(2),1200,null);
  s = advance(s);
  s = push(s,0);
  s = record(s,0,null,true);
  assert.deepEqual(tally(s),[[1,100,1],[0,100,null]]);
  assert.equal(standings(s).decided,true);
});

test('draws do not immediately repeat and respect excluded luck games',() => {
  for (let i=0; i<100; i++) {
    const order = drawCourse(5,false);
    assert.equal(new Set(order.slice(0,3)).size,3);
    assert.ok(order.every((id,index) => id !== order[index-1] && id !== 'otoshidama-gacha'));
  }
});

test('typed validation rejects corrupt, duplicate and wrong-seat turns',() => {
  const s = game(2);
  assert.throws(() => record(s,1,1500));
  assert.throws(() => record(s,0,999));
  assert.throws(() => record(push(s,1200),0,1200));
  assert.throws(() => restore('broken'));
  assert.throws(() => restore(JSON.stringify({...s,course:['constructor','gunman']})));
  assert.throws(() => restore(JSON.stringify({...s,version:3})));
  assert.throws(() => restore(JSON.stringify({...s,names:['A','A']})));
  assert.throws(() => restore(JSON.stringify({...s,round:5})));
  assert.throws(() => restore(JSON.stringify({...s,team:true})));
});

import { challenge, restoreDaily, addDaily } from './daily.mjs';

test('daily event changes at midnight Japan time, independent of client timezone',() => {
  const t = Date.parse('2026-12-27T15:00:00Z');
  assert.equal(challenge(t-1).day,'2026-12-27');
  assert.equal(challenge(t).day,'2026-12-28');
  assert.notEqual(challenge(t).id,challenge(t-1).id);
  assert.deepEqual(challenge(t),challenge(t+86400000-1));
  assert.equal(new Set([0,1,2,3].map(n => challenge(t+86400000*n).id)).size,4);
});

test('daily best five are ordered by event rules, failed attempt still earns participation',() => {
  const at = 20776 * 86400000;
  let history = addDaily([],at,null);
  assert.deepEqual(history[0].scores,[]);
  for (const score of [5000,5500,3000,4700,1300,3000]) history = addDaily(history,at,score);
  assert.deepEqual(history[0].scores,[1300,3000,3000,4700,5000]);
  const raw = JSON.stringify({version:1,records:history});
  assert.deepEqual(restoreDaily(raw),history);
  assert.throws(() => restoreDaily(raw.replace('1300','0')));
  assert.throws(() => restoreDaily(raw.replace('gunman','crystal-pop')));
  for (let n=1; n<=100; n++) history = addDaily(history,at+86400000*n,null);
  assert.equal(history.length,90);
});

import { archive, pastGames } from './archive.mjs';

test('darts is in both shuffled pools and pre-darts snapshots keep their exact state',()=>{
  for (let i=0;i<20;i++) {
    assert.equal(new Set(drawCourse(5,true)).size,5);
    assert.ok(drawCourse(5,false).includes('darts'));
  }
  const old = push(game(2),1400,2000);
  assert.deepEqual(restore(JSON.stringify(old)),old);
  let round = create(['A','B'],false,['darts','gunman'],3);
  assert.throws(()=>record(round,0,179));
  round = push(round,180,150);
  assert.deepEqual(tally(round),[[0,100,1],[1,75,2]]);
});

test('completed local GP results archive anonymously, newest first, at most ten',()=>{
  const finished = push(advance(push(game(2),1500,1600)),500,1000);
  const names = ['First guest','Second guest'];
  let raw = null;
  for (let seed=0;seed<=12;seed++) {
    const previous = {...finished,seed,names};
    raw = archive(raw,previous);
    assert.equal(archive(raw,previous),raw);
  }
  assert.ok(!raw.includes('guest'));
  const games = pastGames(raw);
  assert.equal(games.length,10);
  assert.equal(games[0].seed,12);
  assert.equal(games.at(-1).seed,3);
  assert.deepEqual(tally(games[0]),tally(finished));
  assert.throws(()=>archive(raw,game(2)));
  assert.throws(()=>archive('corrupt',finished));
});
