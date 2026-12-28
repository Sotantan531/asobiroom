// End-to-end through the GP service for all 15 off-the-shelf referees.
// Each client waits before the 24-message guard. There is no bypass.
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {setTimeout as delay} from 'node:timers/promises';
import {completed} from '../table-labs/test-lines.js';
import {openRules} from '../table-labs/library.js';
import {names} from '../table-room/common.js';

async function discs(source){
  const fixture=JSON.parse(readFileSync(source));
  const script=Buffer.from(fixture['reversi/rules.js']).toString('base64');
  const game=await import('data:text/javascript;base64,'+script);
  const line=[];
  let board=game.initial(),side=1;
  while(side){
    const move=game.legal(board,side)[0];
    line.push(move.i);board=game.move(board,move,side);
    side=game.legal(board,-side).length?-side:game.legal(board,side).length?side:0;
  }
  return line;
}

export async function boards(origin,{players,setup,read,source}){
  const lines={
    reversi:await discs(source),
    shogi:['7g7f','5a5b','8h3c','4a5a','3c5a','3a3b','G*4b'],
    chess:['f2f3','e7e5','g2g4','d8h4'],go:[29,30,21,60,31,59,39,-1,-1],
    gomoku:[112,127,113,128,114,129,115,130,116],
    'connect-four':[38,37,31,30,24,23,17],'cube-four':[0,2,21,7,42,22,63],
    checkers:completed.checkers,'kingdom-wars':completed.kingdom,
    'diamond-game':completed.diamond,'labyrinth-duel':completed.labyrinth,
    'marble-push':completed.marble,'gravity-balance':completed.gravity,
    'balance-tower':[1,0,3]
  };
  const table=m=>m.hall?.table;
  const queue=['backgammon',...Object.keys(names).filter(k=>k!=='backgammon')];
  const threads=Array.from({length:3},async()=>{
    while(queue.length){
      const game=queue.shift(),pack=await players(origin);
      const [a,b]=pack.list;
      const start=Date.now();
      await setup(pack,game,{options:{restricted:true,timed:true}});
      const model=game==='backgammon'?await openRules(game):null;
      const hall=table(a.state);
      const current=()=>table(a.state).state.match;
      let position=model?.initial(current().options);
      let n=0,peak=0,seen=0,at=start;
      const ids=new Set();
      while(current().win===null){
        if(n>1400)throw Error('Board did not terminate '+game);
        if(seen>=18){
          await delay(Math.max(0,10_500-(Date.now()-at)));
          seen=0;at=Date.now();
        }
        const turn=current().turn===1?a:b;
        const q=model?position.dice.length?model.actions(position)[0]:'roll':lines[game][n];
        assert.notEqual(q,undefined,game);
        const sent=performance.now();
        turn.send({type:'contest',op:'move',id:hall.id,seq:n,q});
        const snapshots=await read(pack,m=>table(m).state.match.index===n+1);
        seen++;
        peak=Math.max(peak,performance.now()-sent);
        const logged=snapshots[0].participant.delta;
        for(const state of snapshots){
          assert.deepEqual(state.participant.delta,logged);
          assert.equal(state.hall.table.state.match.rated,false);
        }
        if(model)position=model.play(position,logged.q);
        else if(game==='balance-tower'){
          assert.equal(logged.q[0],q);
          assert(logged.frame.length>500);
        }else assert.deepEqual(logged.q,q);
        n++;
      }
      assert.equal(n,lines[game]?.length??n);
      for(const c of pack.all()){
        assert.equal(c.state.hall.recent.length,1);
        const r=c.state.hall.recent[0];
        assert(r.complete);
        ids.add(r.id);
        assert.equal(r.kind,'table');
        assert.deepEqual(r.games,[game]);
        assert.deepEqual(r.players.map(p=>p.score),current().win===1?[3,0]:current().win===2?[0,3]:[1,1]);
      }
      assert.equal(ids.size,1);
      a.send({type:'disband'});
      await Promise.all(pack.all().map(c=>c.read(p=>p.type==='closed')));
      console.log('PASS',game,n,'moves, max loopback RTT ms',peak.toFixed(2));
    }
  });
  await Promise.all(threads);
}
