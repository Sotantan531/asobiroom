import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {challenge,expandedAt,previousId,restoreDaily,addDaily} from './daily.mjs';
import {patchQuiz} from './test-daily-assets.mjs';
import {events} from './rules.mjs';
import {question} from './daily-puzzle.mjs';
import {randomSequence} from './room-protocol.mjs';
import {layout as wind} from './kyudo-round.mjs';
import {layout as rack} from './bowling-round.mjs';
import {layout as table} from './billiards-round.mjs';
import CrystalGame from '../crystal-pop/engine.js';

const day=86400000;
const old=['gunman','new-year-jump','crystal-pop','otoshidama-gacha'];
const modern=['bowling','new-year-jump','otoshidama-gacha','kyudo',
  'crystal-pop','billiards','gunman','darts'];

test('JST cutover preserves every previous day and the daily seed',()=>{
  assert.equal(expandedAt,Date.parse('2026-12-29T15:00:00Z'));
  assert.deepEqual(challenge(expandedAt-1),{day:'2026-12-29',id:'gunman',seed:4275505232});
  assert.deepEqual(challenge(expandedAt),{day:'2026-12-30',id:'bowling',seed:2634973697});
  for(let i=-2000;i<=2000;i++){
    const at=expandedAt+i*day, index=Math.floor((at+9*3600000)/day);
    const c=challenge(at);
    assert.equal(previousId(at),old[index%4]);
    assert.equal(c.id,i<0?old[index%4]:modern[i%8]);
    assert.equal(c.seed,Math.imul(index,2654435761)>>>0);
    assert.deepEqual(challenge(at+day-1),c);
    assert.notEqual(challenge(at-1).id,c.id);
  }
});

test('v1 legacy history, simultaneous stale local tab, null finish and best five',()=>{
  const before=expandedAt-2*day;
  const older=addDaily([],before,1);
  const delayed={day:'2026-12-30',at:expandedAt+1200,id:'new-year-jump',scores:[0,80,155]};
  const raw=JSON.stringify({version:1,records:[delayed,...older]});
  const saved=restoreDaily(raw);
  const initial=JSON.stringify(saved);
  let rows=addDaily(saved,expandedAt+1500,null);
  assert.deepEqual(rows[0].scores,[]);
  assert.throws(()=>addDaily(rows,expandedAt+2600,2100));
  for(const n of [1100,100,3600,100,2300,300,0])rows=addDaily(rows,expandedAt+2600,n);
  assert.deepEqual(rows[0].scores,[3600,2300,1100,300,100]);
  assert.deepEqual(rows.slice(1),[delayed,...older]);
  assert.equal(JSON.stringify(saved),initial);
  const roundTrip=records=>restoreDaily(JSON.stringify({version:1,records}));
  assert.deepEqual(roundTrip(rows),rows);
  for(const record of [{...delayed,scores:[-1]},{...delayed,day:'2026-12-29'},
    {...delayed,at:-2},{...delayed,id:'darts'},{...delayed,scores:[1,2,3,4,5,6]}])
    assert.throws(()=>roundTrip([record]));
  assert.throws(()=>roundTrip([...rows,delayed]));
  assert.throws(()=>restoreDaily('{"version":2,"records":[]}'));
  assert.throws(()=>restoreDaily('{'));
  for(let i=1;i<=110;i++)rows=addDaily(rows,expandedAt+i*day,null);
  assert.equal(roundTrip(rows).length,90);
});

test('ranking format and order cover all eight real disciplines',()=>{
  const scores=[[100,1100],[840,15],[0,5],[12,1110],[500,900],[0,300],[2440,1190],[10,180]];
  modern.forEach((id,i)=>{
    const at=expandedAt+i*day;
    let records=addDaily([],at,scores[i][0]);
    records=addDaily(records,at,scores[i][1]);
    assert.equal(records[0].id,id);
    assert.equal(records[0].scores[0],scores[i][1]);
    assert(events[id].format(records[0].scores[0]).length>0);
  });
});

test('same question reproduces the opening board, pocket, pin, wind and jump rules',async()=>{
  const labels={};
  const prior=Object.getOwnPropertyDescriptor(globalThis,'CrystalGame');
  for(let i=0;i<512;i++){
    const event=challenge(expandedAt+day*i),{id,seed}=event;
    const q=await question(event);
    assert.deepEqual(await question(event),q);
    assert(q.correct===0||q.correct===1);
    assert.equal(q.options.length,2);
    assert.notEqual(...q.options);
    assert(q.why.length>0&&q.prompt.length>0);
    (labels[id]??=new Set()).add(q.correct);
    if(id==='kyudo')assert.equal(q.correct,+(wind(seed,0).wind<0));
    if(id==='bowling'){
      assert.deepEqual(q.art.pins,rack(seed,0).pins);
      assert.equal(q.correct,+rack(seed,0).right);
    }
    if(id==='billiards'){
      assert.deepEqual(q.art.positions,table(seed,0).positions);
      assert.equal(q.options[q.correct],table(seed,0).pocket.name);
    }
    if(id==='crystal-pop'){
      const game=new CrystalGame('easy',randomSequence(seed));
      assert.deepEqual(q.art.board,game.board.map(p=>p.c));
      q.art.pairs.forEach((pair,j)=>assert.equal(game.legal(...pair),j===q.correct));
    }
    if(id==='gunman')assert(parseFloat(q.options[q.correct])>=100);
    if(id==='new-year-jump')assert.equal(q.options[q.correct],'0.30秒前');
    if(id==='darts')assert.equal(q.correct,+(3*q.art.value>50));
  }
  for(const id of ['kyudo','bowling','billiards','crystal-pop','gunman','new-year-jump','darts'])
    assert.equal(labels[id].size,2);
  assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis,'CrystalGame'),prior);
});

test('quiz extension rejects unreviewed files',()=>{
  assert.throws(()=>patchQuiz(''));
  const markup=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.throws(()=>patchQuiz(markup));
});
