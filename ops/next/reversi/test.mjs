// node --experimental-vm-modules ops/next/reversi/test.mjs PRIVATE_DEV_MAP
import assert from 'node:assert/strict';
import { apply } from './apply.mjs';
import { fixtures, modules } from '../table-core/test-map.mjs';
const files = fixtures(process.argv[2]);
const original = files['reversi/game.js'];
const broken = {...files,'reversi/game.js':original+'\nfunction page(id) {'};
assert.throws(()=>apply(broken),/ambiguous/);
assert.equal(broken['reversi/index.html'],files['reversi/index.html']);
apply(files);
assert.throws(()=>apply(files),/ambiguous/);
const load = modules(files);
const { initial, legal, move, counts } = await load('reversi/rules.js');
const { analyse, describe } = await load('next/reversi/engine.js');
const { replay, lesson, proof, valid, feedback } = await load('next/reversi/book.js');
const { projection, spot } = await load('reversi/motion.js');
const { lessons } = await load('next/reversi/puzzles.js');
assert.equal(lessons.length,128);
assert.equal(new Set(lessons).size,128);
assert.equal(valid({kind:'cpu',level:4,player:1,moves:[19]}),true);
for (const m of [null,1,[0],[19,19],[19,undefined],[-1],['19'],[64],Array(61).fill(19)])
  assert.equal(replay(m),null);

// Independent exhaustive reference. Validate every possible first response
// with the game's original legal moves, pass rules and final stone counts.
function exact(board,side,pass=false) {
  const replies = legal(board,side);
  if (!replies.length) {
    if (!pass) return -exact(board,-side,true);
    const [b,w] = counts(board);
    return side*(b-w);
  }
  let best=-99;
  for (const m of replies)
    best=Math.max(best,-exact(move(board,m,side),-side));
  return best;
}
let lines=0, passed=0;
for (let d=0;d<lessons.length;d++) {
  const { state, answer } = lesson(d);
  const choices=legal(state.board,state.turn);
  assert.equal(choices.length,answer.rows.length);
  assert.ok(answer.solved);
  assert.equal(answer.rows.filter(x=>x.margin>0).length,1);
  for (const choice of choices) {
    const margin=-exact(move(state.board,choice,state.turn),-state.turn);
    assert.equal(answer.rows.find(x=>x.i===choice.i).margin,margin||0);
    assert.equal(feedback(state,answer,choice.i).startsWith('正解'),margin>0);
    lines++;
  }
  const path=proof(state,answer.rows[0].i);
  const [b,w]=counts(path.at(-1).board);
  passed+=path.filter(x=>x.pass).length;
  assert.equal(path.at(-1).turn,0);
  assert.equal((b-w)*state.turn,answer.rows[0].margin);
}
assert.ok(passed>0);

let seed=3273;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>7)/33554432;
let positions=0;
for (let trial=0;trial<10;trial++) {
  let b=initial(),s=1;
  const line=[];
  for (let ply=0;ply<60;ply++) {
    let options=legal(b,s);
    if (!options.length) options=legal(b,s*=-1);
    if (!options.length) break;
    const backup=[...b];
    const result=analyse(b,s,{depth:2,ms:Infinity});
    assert.deepEqual(result.rows.map(r=>r.i).sort(),options.map(r=>r.i).sort());
    assert.deepEqual(b,backup);
    assert.equal(describe(b).black,legal(b,1).length);
    assert.equal(describe(b).white,legal(b,-1).length);
    const selected=options[Math.floor(rng()*options.length)];
    line.push(selected.i);
    b=move(b,selected,s);
    s*=-1;
    positions++;
  }
  assert.deepEqual(replay(line).at(-1).board,b);
}
let picks=0;
for (const yaw of [-Math.PI,-.45,0,.63,Math.PI])
  for (const pitch of [.69,1.22,Math.PI/2])
    for (const zoom of [.85,1,1.8]) {
      const v=projection(390,320,pitch,yaw,.4,zoom,.1,-.08);
      for(let i=0;i<64;i++){
        assert.equal(v.hit(...v.xy(...spot(i))),i);
        picks++;
      }
    }
console.log('PASS', {lessons:lessons.length,lines,passed,positions,picks});
