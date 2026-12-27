// node --experimental-vm-modules ops/next/shogi/test.mjs PRIVATE_REFRESH_JSON
import assert from 'node:assert/strict';
import { fixtures, modules } from '../table-core/test-map.mjs';
import { apply as patch } from './apply.mjs';

const files=fixtures(process.argv[2]);
const bad={...files,'shogi/game.js':files['shogi/game.js']+'\nfunction finish(winner, reason) {'};
assert.throws(()=>patch(bad),/ambiguous/);
assert.equal(bad['shogi/index.html'],files['shogi/index.html']);
patch(files);
const load=modules(files);
const { initial, legal, apply, inCheck, signature }=await load('shogi/rules.js');
const { checked, analyse }=await load('next/shogi/engine.js');
const { openings, openingLine, openingMoves }=await load('next/shogi/openings.js');
const { lessons, lessonPath }=await load('next/shogi/tsume.js');
const { usi, sfen, parseSfen, root, step, serialize, decode, valid, errorAt }=await load('next/shogi/record.js');
const { matchClock, format }=await load('next/shogi/clock.js');

assert.equal(sfen(initial()),'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1');
for(const bad of ['9/9/9/9/9/9/9/9/9 b - 1','<script>','9/4k4/9/9/9/9/9/9/4K4 b 19P 1',
  '9/4k4/9/9/2P6/2P6/9/9/4K4 b - 1','9/4k4/9/9/9/9/9/9/4K4 b 0P 1',
  'P8/4k4/9/9/9/9/9/9/4K4 b - 1','9/4k4/9/9/4R4/9/9/9/4K4 b - 1'])
  assert.throws(()=>parseSfen(bad));
assert.throws(()=>decode({origin:sfen(initial()),moves:['P*5e']}));
assert.equal(valid({kind:'study',origin:sfen(initial()),moves:['../bad']}),false);
for(const lesson of openings){
  const moves=openingLine(lesson);
  assert.equal(Math.ceil(moves.length/2),lesson.notes.length);
  const line=[root()];
  for(const m of moves){
    assert.ok(openingMoves(line.at(-1).st).some(t=>usi(t)===usi(m)));
    line.push(step(line.at(-1).st,m));
  }
  assert.deepEqual(decode(serialize(line)),line);
}
let checks=0;
for(const lesson of lessons){
  const line=lessonPath(lesson);
  for(const [i,{st}] of line.entries()){
    assert.equal(errorAt(st),'');
    if(i%2)assert.ok(inCheck(st.b,st.turn));
    assert.equal(checked(st.b,st.turn),inCheck(st.b,st.turn));
    const originals=legal(st);
    assert.deepEqual(originals,legal(st,true,false,checked));
    assert.deepEqual(parseSfen(sfen(st)),st);
    if(i===line.length-1){
      assert.equal(originals.length,0);
      assert.equal(Object.values(st.h[0]).reduce((a,b)=>a+b,0),0);
    }
    checks++;
  }
  if(lesson.path.length===1) {
    const res=analyse(line[0].st,{ms:120});
    assert.equal(usi(res.rows[0].m),usi(line[1].m));
    assert.equal(res.rows[0].v,99999);
  }
}
let seed=1244;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>7)/33554432;
let real=0,comparison=0;
for(let trial=0;trial<6;trial++){
  let st=initial();
  for(let ply=0;ply<100;ply++){
    const moves=legal(st);
    if(!moves.length)break;
    const ori=signature(st);
    assert.equal(errorAt(st),'');
    assert.deepEqual(parseSfen(sfen(st)),st);
    assert.deepEqual(legal(st,true,false,checked),moves);
    assert.deepEqual(legal(st,true,false,checked,true),moves.filter(m=>m.promote||st.b[m.to]));
    for(const m of moves){
      const next=apply(st,m);
      assert.equal(checked(next.b,next.turn),inCheck(next.b,next.turn));
      comparison++;
    }
    if(ply%31===0){
      const res=analyse(st,{ms:40,depth:2});
      assert.ok(moves.some(m=>usi(m)===usi(res.rows[0].m)));
    }
    assert.equal(signature(st),ori);
    st=apply(st,moves[Math.floor(rand()*moves.length)]);
    real++;
  }
}
let time=0, winner=null;
const fake={ performance:{now:()=>time}, clearTimeout(){},setTimeout(){} };
const clock=matchClock(fake,()=>{},s=>{winner=s;});
const start=clock.start(3,10);
clock.resume(1);
time+=6000;
assert.equal(clock.pause(),true);
assert.deepEqual(clock.snapshot(),{reserve:[0,3000],extra:[7000,10000]});
time+=12000;
clock.resume(1);
time+=6999;
assert.deepEqual(clock.commit(),{reserve:[0,3000],extra:[10000,10000]});
clock.resume(-1);
time+=12999;
assert.ok(clock.commit());
clock.restore(start);
clock.resume(1);
time+=13000;
assert.equal(clock.commit(),null);
assert.equal(winner,-1);
clock.start(0,0);
clock.resume(1);
time+=9999999;
assert.ok(clock.commit());
assert.equal(format(30001),'0:31');
console.log('PASS',{openings:openings.length,puzzles:lessons.length,checks,real,comparison});
