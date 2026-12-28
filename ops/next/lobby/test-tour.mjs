// Four-player sequence from the project brief, plus a live table and
// a cooperative relay. Use the same release verifiers as the GP client.
import {strict as assert} from 'node:assert';
import {setTimeout as pause} from 'node:timers/promises';
import {standings} from '../../../grand-prix/rules.mjs';
import * as pool from '../../../grand-prix/billiards-round.mjs';
import * as range from '../../../grand-prix/kyudo-round.mjs';
import {dartFilms} from '../../../grand-prix/dart-round.mjs';
import {Match} from '../quiz/match.js';

export async function tour(origin,{players,setup,read}){
  const pack=await players(origin,4);
  const [a,b,c,d]=pack.list;
  const course=['darts','billiards','kyudo'];
  await setup(pack,'series',{course});
  const names=pack.list.map(v=>v.slot);
  const observed=[];
  for(let turns=0;turns<16;){
    const state=a.state;
    const {game}=state,round=game.round;
    const race=standings(game);
    if(race.decided)break;
    if(!race.next){
      console.log('PASS completed',race.id,turns,'accepted turns');
      a.send({type:'advance',match:game.seed,round});
      await read(pack,m=>m.game?.round===round+1);
      continue;
    }
    const active=pack.list[race.next.i];
    const {key,seed}=active.state.turn;
    assert(seed&&active===pack.list.find(p=>p.state.turn.seed===seed));
    assert.equal(pack.watch.state.turn.seed,undefined);
    const moves=[];
    let score=0;
    if(race.id==='darts'){
      const samples=[[30,51,0,-1.8],[0,14,.2,-2.41],[22,24,-.2,-2.3]];
      for(let i=0;i<3;i++){
        const move=samples[(i+active.slot)%3];
        moves.push(move);
        active.send({type:'feed',tag:'dart',index:i,key,move});
        const relay=await pack.watch.read(m=>m.type==='action'&&m.index===i);
        assert.deepEqual(relay.move,move);
        await pause(200);
      }
      score=dartFilms(moves).reduce((n,film)=>n+film.score,0);
    }else if(race.id==='gunman'){
      score=1550+active.slot*300;
      await pause(5350);
    }else{
      const rules=race.id==='billiards'?pool:range;
      for(let index=0;index<rules.count;index++){
        let move;
        if(rules===pool){
          const map=pool.layout(seed,index),cue=map.positions[0],target=map.contact;
          move=pool.release(Math.atan2(cue.x-target.x,cue.z-target.z),.55);
          await pause(320);
        }else{
          move=[600,4000,4000,0,0,0,0,0,0,0,''];
          await pause(4250);
        }
        const expected=rules.resolve(seed,index,move).points;
        active.send({type:'stroke',key,index,move});
        const ack=await active.read(m=>m.type==='receipt'&&m.index===index);
        const relay=await pack.watch.read(m=>m.type==='action'&&m.index===index);
        assert.deepEqual(relay.move,move);
        assert.equal(relay.points,expected);
        assert.equal(ack.points,expected);
        score+=expected;
      }
    }
    active.send({type:'finish',key,score,moves});
    observed.push(score);
    turns++;
    await read(pack,m=>m.game?.turns.length===turns);
  }
  const receipt=a.state.hall.recent[0];
  assert(receipt?.complete);
  assert.equal(receipt.kind,'series');
  assert.deepEqual(receipt.games,course);
  for(const p of pack.all()){
    assert.deepEqual(p.state.hall.recent[0],receipt);
    assert.deepEqual(p.state.hall.totals.map(person=>person.games),[1,1,1,1]);
    assert.deepEqual(p.state.game.turns.map(t=>t.score),observed);
  }
  await setup(pack,'reversi',{seats:[d.slot,c.slot]});
  const table=a.state.hall.table;
  assert.deepEqual(table.slots,[d.slot,c.slot]);
  const first={type:'contest',op:'move',id:table.id,q:19,seq:0};
  await a.deny(first);
  d.send(first);
  await read(pack,m=>m.hall.table?.state.match.index===1);
  c.send({type:'contest',op:'resign',id:table.id,seq:1});
  await read(pack,m=>m.hall.table?.ended);
  assert(a.state.hall.recent[0].complete);
  await setup(pack,'choice-ten/relay');
  const {id,round:turn,game,mode}=a.state.hall.arena;
  const signal=(op,data)=>({type:'contest',id,turn,op,...data});
  for(const p of pack.list)p.send(signal('loaded'));
  await read(pack,s=>s.hall.arena.status==='play');
  const quiz=new Match(game,mode,a.state.participant.seed);
  while(!quiz.done){
    const ply=quiz.steps.length,slot=quiz.current.key;
    assert(quiz.answer(slot));
    pack.list[ply%4].send(signal('move',{move:{slot,ply},seq:1+Math.floor(ply/4)}));
    await read(pack,s=>s.hall.arena?.steps===ply+1);
    const progress=pack.watch.state.hall.arena.progress;
    assert.equal(progress.actors.at(-1),ply%4);
  }
  for(const p of pack.list)p.send(signal('post',{score:quiz.score}));
  await read(pack,s=>s.hall.arena?.status==='results');
  const result=d.state.hall.recent[0];
  assert(result.complete&&result.kind==='coop');
  assert.deepEqual(result.players.map(p=>p.slot),names);
  for(const p of pack.all()){
    assert.equal(p.state.hall.party,pack.party);
    assert.deepEqual(p.state.hall.totals.map(row=>[row.games,row.coops]),[[1,1],[1,1],[2,1],[2,1]]);
  }
  a.send({type:'disband'});
  await Promise.all(pack.all().map(c=>c.read(p=>p.type==='closed')));
  console.log('PASS same 4 seats and one spectator: GP series, results, two-person board, four-person relay',quiz.score);
}
