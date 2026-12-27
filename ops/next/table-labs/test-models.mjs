// node ops/next/table-labs/test-models.mjs
import assert from 'node:assert/strict';
import {controls,openRules,lessons} from './library.js';
import {history,replay,valid} from './record.js';
import {Chess} from './chess-v1.js';
import {chess,fromPosition,token} from './chess.js';
import {lineGame} from './lines.js';
import {go,count,capture,toggle} from './go.js';

let seed=417511;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const pick=list=>list[Math.floor(random()*list.length)];
const totals={};
const track={size:9,restricted:false,level:1};
for(const slug of Object.keys(controls)){
  const model=await openRules(slug);
  const bank=await lessons(slug,model);
  let phases=0,response=0;
  for(const drill of bank){
    let p=drill.init();
    if(drill.notes)assert.equal(drill.notes.length,drill.proof.length+1);
    const attacker=p.turn;
    for(let index=0;index<drill.proof.length;index++){
      const m=drill.proof[index],before=structuredClone(p);
      const list=model.actions(p);
      assert.ok(list.some(a=>model.restoreFrames?a[0]===m[0]:JSON.stringify(a)===JSON.stringify(m)),slug+' '+drill.title);
      const next=model.play(p,m);
      assert.ok(next,drill.title);
      assert.deepEqual(before,p);
      if(model.geometry&&index%2===0&&index<drill.proof.length-1){
        for(const b of model.actions(next)){
          const position=model.play(next,b);
          assert.equal(position.win,null);
          // Any defense other than the designated first block immediately
          // allows a win. A fork gives a win after every defense.
          if(index===0&&drill.proof.length===5&&b===drill.proof[1])continue;
          assert.ok(model.actions(position).some(q=>model.play(position,q).win===attacker));
          response++;
        }
      }
      if(slug==='chess'&&index%2===0){
        assert.ok(next.check);
        if(index<drill.proof.length-1){
          for(const b of model.actions(next)){
            const reply=model.play(next,b);
            assert.equal(reply.win,null);
            assert.ok(force(reply,drill.proof.length-index-2,attacker));
            response++;
          }
        }
      }
      p=next;phases++;
    }
    if(model.geometry||slug==='chess')assert.equal(p.win,attacker);
    assert.ok(Number.isFinite(model.measure(p)));
  }
  totals[slug]={drills:bank.length,phases,response};
}

function force(p,left,attacker){
  if(p.win!==null)return p.win===attacker;
  if(left<=0)return false;
  const choices=chess.actions(p);
  return p.turn===attacker?
    choices.some(m=>{
      const child=chess.play(p,m);
      return child.check&&force(child,left-1,attacker);
    }):
    choices.every(m=>force(chess.play(p,m),left-1,attacker));
}

const connect=lineGame('connect-four'),cube=lineGame('cube-four'),renju=lineGame('gomoku');
assert.equal(connect.geometry.windows.length,69);
assert.equal(cube.geometry.windows.length,76);
assert.equal(renju.geometry.windows.length,572);
for(const game of [connect,cube,renju]){
  const p=game.initial();
  for(const m of ['1',-1,[],null,p.b.length,NaN])assert.equal(game.play(p,m),null);
}
assert.equal(connect.play(connect.initial(),0),null);
function judge(stones,foes=[],q=112,turn=1){
  const p=renju.initial({restricted:true});p.turn=turn;
  const i=([x,y])=>q+y*15+x;
  for(const pos of stones)p.b[i(pos)]=turn;
  for(const pos of foes)p.b[i(pos)]=3-turn;
  const before=structuredClone(p);
  const verdict=renju.judge(p,q);
  assert.deepEqual(p,before);
  const accepted=renju.play(p,q);
  assert.equal(!!accepted,['','five'].includes(verdict));
  return verdict;
}
const pair=[[-1,0],[1,0],[0,-1],[0,1]];
assert.equal(judge(pair),'three');
assert.equal(judge(pair.concat([[2,0],[0,2]])),'four');
assert.equal(judge([[-1,0],[2,0],[0,-1],[0,2]]),'three');
assert.equal(judge(pair,[[-2,0]]),'');
assert.equal(judge(pair.concat([[2,0]])),'');
assert.equal(judge([[-3,0],[-2,0],[-1,0],[1,0],[2,0]]),'six');
assert.equal(judge([[-3,0],[-2,0],[-1,0],[1,0],[2,0]],[],112,2),'five');
assert.equal(judge(pair.concat([[2,0],[-2,0],[0,2],[0,-2],[0,3]])),'five');
// The putative horizontal three cannot extend into a straight four; either
// fourth stone would also produce an overline on another axis.
const faux=[];
for(const x of [-2,2])for(const y of [-3,-2,-1,1,2])faux.push([x,y]);
assert.equal(judge(pair.concat(faux)),'');
const restrict=renju.initial({restricted:true});
for(const [x,y] of pair)restrict.b[112+y*15+x]=1;
assert.ok(!renju.actions(restrict).includes(112));

function chain(game,p,moves){
  for(const a of moves){
    p=game.play(p,a);
    assert.ok(p,String(a));
  }
  return p;
}
let p=chain(chess,chess.initial(),['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','e1g1']);
assert.equal(p.san,'O-O');
p=chain(chess,chess.initial(),['e2e4','a7a6','e4e5','d7d5','e5d6']);
assert.equal(p.san,'exd6');
assert.equal(new Chess(p.fen).get('d5'),undefined);
p=chain(chess,chess.initial(),['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8']);
assert.equal(p.win,0);
assert.equal(p.draw,'同一局面3回');
p=fromPosition('7k/P7/8/8/8/8/8/3K4 w - - 0 1');
for(const choice of 'qrbn')assert.equal(new Chess(chess.play(p,'a7a8'+choice).fen).get('a8').type,choice);
assert.equal(chess.play(p,'a7a8'),null);
assert.equal(chess.play(chess.initial(),'e2e4q'),null);
for(let j=0;j<6;j++){
  let p=chess.initial();
  const reference=new Chess();
  for(let n=0;n<60&&p.win===null;n++){
    const moves=reference.moves({verbose:true});
    assert.deepEqual(chess.actions(p),moves.map(token));
    const m=pick(moves);
    reference.move(m);
    p=chess.play(p,token(m));
    assert.equal(p.fen,reference.fen());
    assert.equal(p.win!==null,reference.isGameOver());
  }
}

const ko=(await lessons('go',go)).at(-1);
p=chain(go,ko.init(),ko.proof.slice(0,9));
assert.equal(capture(p,ko.proof.at(-1)),null);
p=chain(go,p,ko.proof.slice(9));
assert.equal(p.taken.length,1);
const corners=chain(go,go.initial(),[1,80,9]);
assert.equal(go.play(corners,0),null);
const live=count(corners);
assert.deepEqual(live.stones,[0,2,1]);
assert.deepEqual(live.land,[77,1,0]);
const dead=toggle(corners,new Set(),80);
assert.deepEqual(count(corners,dead).area,[0,81,6.5]);
assert.deepEqual(toggle(corners,dead,80),new Set());
assert.deepEqual(count(corners),live);
assert.equal(chain(go,corners,[-1,-1]).win,2);
assert.equal(chain(go,go.initial(),[-1,-1]).win,2);
for(const size of [9,13,19]){
  let p=go.initial({size});
  for(let n=0;n<95&&p.win===null;n++){
    const actions=go.actions(p);
    const m=pick(actions);
    p=go.play(p,m);
    const t=count(p);
    assert.equal(t.area[0]+t.area[1]+t.area[2],size*size+6.5);
  }
}

for(const slug of Object.keys(controls)){
  const model=await openRules(slug);
  if(!model.geometry&&slug!=='go'&&slug!=='chess')continue;
  const document=history(model,track);
  for(let i=0;i<18&&document.position.win===null;i++){
    const p=document.position;
    const actions=model.actions(p);
    if(i%6===0){
      const original=structuredClone(p);
      const row=model.think(p,{ms:90}).rows[0];
      assert.ok(model.play(p,row.action));
      assert.deepEqual(p,original);
    }
    const choice=pick(actions);
    assert.ok(document.put(choice));
  }
  const item=document.record('local');
  const check=replay(model,item);
  assert.deepEqual(check.path,document.path);
  check.seek(0);
  const move=pick(model.actions(check.position));
  check.put(move,true);
  assert.equal(check.path.length,2);
  check.revert();
  assert.deepEqual(check.path,document.path);
  assert.throws(()=>replay(model,{...item,moves:['<script>']}));
  assert.equal(valid({...item,moves:Array(2999).fill(1)}),false);
}

console.log('PASS',totals,'rules, recovery, CPU');
