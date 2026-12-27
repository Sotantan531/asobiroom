import assert from 'node:assert/strict';
import {banks,compact} from './indexer.mjs';
import {choice,trap} from './answers.js';
import {Match,plan,periodSeed,checkQuiz,verifyMonthly} from './match.js';
import {createLocal} from '../arena/local.mjs';
import {month} from '../arena/rules.mjs';

const [c,d]=compact(banks());
assert.deepEqual(Uint8Array.from(c),choice);
assert.deepEqual(Uint8Array.from(d),trap);
const games=['choice-ten','dobon-quiz'];
const solve=m=>m.rush||m.kind==='sudden'?m.current.key:
  m.current.positions.findIndex((_,i)=>i!==m.current.key&&!m.used.includes(i));
const challenge=(game,mode,seed)=>({game,mode,seed,players:Array.from({length:8},(_,index)=>({index})),log:[]});
for(const game of games){
  const rush=game===games[0];
  for(let seed=1;seed<=160;seed++){
    const m=new Match(game,'duel',seed);
    const identical=plan(game,'relay',seed);
    assert.deepEqual(identical,m.deck);
    assert.equal(new Set(m.deck.map(x=>x.id)).size,m.deck.length);
    const state=challenge(game,'relay',seed);
    while(!m.done){
      const slot=solve(m),ply=m.steps.length;
      const packet={type:'move',move:{slot,ply}};
      const index=ply%8;
      if(seed===1){
        assert(!checkQuiz(state,(index+1)%8,packet));
        assert(!checkQuiz(state,index,{type:'move',move:{slot:11,ply}}));
        assert(!checkQuiz(state,index,{type:'move',move:{slot,ply:ply+1}}));
        assert(!checkQuiz(state,index,{type:'move',move:{slot,ply,n:1}}));
      }
      assert(checkQuiz(state,index,packet));
      state.log.push({index,...packet});
      assert(m.answer(slot).correct);
      if(!rush&&!m.done&&m.used.length)assert.equal(m.answer(slot),null);
      assert(!checkQuiz(state,index,packet));
    }
    assert(m.winner);
    assert.equal(m.score,rush?4250:7650);
    const proof=m.steps.map(s=>s.slot);
    const entry={type:'post',score:m.score,proof};
    const duel=challenge(game,'duel',seed);
    assert(checkQuiz(state,0,entry)&&checkQuiz(duel,0,entry));
    assert(!checkQuiz(state,0,{...entry,score:entry.score+1}));
    assert(!checkQuiz(duel,0,{...entry,proof:proof.slice(1)}));
    assert(!checkQuiz(duel,0,{...entry,proof:[...proof,0]}));
    assert(!checkQuiz(duel,0,{...entry,proof:proof.map(()=>false)}));
    assert(!m.answer(rush?0:10));
  }
  const m=new Match(game,rush?'versus':'last',1,{count:8});
  while(!m.done)m.answer(rush?solve(m):m.current.key);
  if(rush){
    assert.equal(m.steps.length,40);
    assert(m.ranks.every(p=>p.rank===1&&p.correct===5));
  }else{
    assert.equal(m.steps.length,7);
    assert.equal(m.ranks[0].index,7);
    assert.equal(m.ranks.filter(p=>p.out).length,7);
  }
  const stage=new Match(game,'again',11,{ids:[0]});
  assert(!stage.valid(-1));
  assert.equal(stage.deck.length,1);
  console.log('PASS',game,'160 ordered eight-seat relays, identical duel and invalid proofs');
}
const survival=new Match(games[0],'survival',1);
for(let i=0;i<10;i++)survival.answer(solve(survival));
assert(survival.answer(-1).guarded);
assert.equal(survival.energy,3);
for(let i=0;i<3;i++)survival.answer(1-survival.current.key);
assert(survival.done);
const sudden=new Match(games[1],'sudden',2);
while(!sudden.done)assert(sudden.answer(sudden.current.key).correct);
assert(sudden.winner&&sudden.steps.length===5);

const mf=createLocal();
try{
  await mf.ready;
  for(const game of games){
    const period=month(Date.now()).key;
    const m=new Match(game,'monthly',periodSeed(game,period));
    while(!m.done)m.answer(solve(m));
    const proof=m.steps.map(s=>s.slot);
    assert(verifyMonthly(game,period,proof,m.score));
    const origin='http://127.0.0.1';
    const token='e'.repeat(32);
    const post=(extra={})=>mf.dispatchFetch(origin+'/dev/platform/next/league',{
      method:'POST',headers:{'Content-Type':'application/json',Origin:origin},
      body:JSON.stringify({token,game,mode:'monthly',score:m.score,proof,action:'submit',...extra})
    });
    for(const extra of [{score:m.score-10},{proof:[]},{proof:undefined},{proof:proof.concat(0)},{proof:proof.map(x=>String(x))}]){
      assert.equal((await post(extra)).status,422);
    }
    const first=await (await post()).json();
    assert.equal(first.mine.score,m.score);
    assert(!JSON.stringify(first).includes(token)&&!JSON.stringify(first).includes('proof'));
    const again=await (await post()).json();
    assert.equal(again.total,1);
    assert(!again.improved);
    const gone=await (await post({action:'withdraw'})).json();
    assert.equal(gone.total,0);
    console.log('PASS',game,'monthly replay, duplicate, withdrawal, rejected five malformed submissions');
  }
}finally{await mf.dispose();}
