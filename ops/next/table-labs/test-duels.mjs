// node ops/next/table-labs/test-duels.mjs
import assert from 'node:assert/strict';
import {completed} from './test-lines.js';
import {tactics} from './tactic-book.js';
import {openRules,lessons} from './library.js';
import {history,replay} from './record.js';
import {equal} from './position.js';
import {distanceToGoal} from './diamond.js';

const names={checkers:'checkers',kingdom:'kingdom-wars',diamond:'diamond-game',marble:'marble-push',
  gravity:'gravity-balance',labyrinth:'labyrinth-duel'};
let x=9107351;
const pick=a=>a[Math.floor(((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)*a.length)];
const totals={},data={};
for(const [name,slug] of Object.entries(names)){
  const model=await openRules(slug),begin=model.initial();
  const line=completed[name],drills=await lessons(slug,model);
  const doc=history(model,{restricted:false});
  for(const m of line)assert.ok(doc.put(m));
  assert.ok(doc.position.win!==null);
  const rec=doc.record('local',doc.position.win);
  assert.deepEqual(replay(model,rec).path,doc.path);
  assert.equal(model.play(doc.position,line[0]),null);
  const end=doc.position;
  doc.seek(0);
  doc.put(model.actions(begin)[0],true);
  assert.ok(doc.branch);doc.revert();
  assert.equal(doc.max,line.length);
  assert.deepEqual(doc.path.at(-1),end);

  let actions=0,walls=0,turns=0,replies=0,shots=0;
  const coordinates=(p,q)=>{
    if(name==='gravity')return [q[1],model.loc(q[0])];
    if(name==='labyrinth')return q<81?['move',model.loc(q)]:[model.detail(q)[2],model.detail(q).slice(0,2)];
    if(name==='diamond'&&q[1]===model.end)return ['pass'];
    const coord=i=>model.cells?model.cells[i]:model.loc(i);
    if(p.chain>=0)return [coord(q[1])];
    return q.map(coord);
  };
  const sequence=(p,moves)=>moves.map(q=>{
    const aim=coordinates(p,q),side=p.turn;
    p=model.play(p,q);
    return {aim,q,side,turn:p.turn,ply:p.ply,win:p.win};
  });
  data[slug]={finish:sequence(begin,line),proof:drills.map(d=>sequence(d.init(),d.proof)),home:begin};
  if(process.argv.includes("--browser-lines"))continue;
  function captureChains(p,goal,left){
    let found=0;
    for(const q of model.actions(p)){
      if(name==='checkers'&&!model.capture(...q)||name==='diamond'&&q[1]===model.end)continue;
      const child=model.play(p,q);
      if(left===1){
        if(name==='checkers'?child.chain===-1:q[1]===goal)found++;
      }else if(child.chain>=0)found+=captureChains(child,goal,left-1);
    }
    return found;
  }
  function certify(row,i){
    const {proof}=row,p=drills[i].init();
    assert.equal(p.win,null);
    const final=proof.reduce((t,m)=>model.play(t,m),p);
    const list=model.actions(p);
    if(name==='checkers'){
      assert.ok(proof.length>=2);
      assert.equal(captureChains(p,null,proof.length),1);
      assert.equal(final.chain,-1);
      for(const m of proof)assert.ok(model.capture(...m));
    }else if(name==='kingdom'){
      assert.equal(final.win,p.turn);
      let answers=0;
      for(const q of list){
        const t=model.play(p,q);
        if(t.taken===4){answers++;assert.equal(proof.length,1);continue;}
        if(proof.length===1)continue;
        const response=model.actions(t);
        const forced=response.length&&response.every(m=>{
          const child=model.play(t,m);
          replies++;
          return model.actions(child).some(([,j])=>Math.abs(child.b[j])===4);
        });
        if(forced)answers++;
      }
      assert.equal(answers,1);
    }else if(name==='diamond'){
      const end=proof.at(-1)[1];
      let n=0;
      for(const q of list)if(q[0]===proof[0][0]){
        const child=model.play(p,q);
        if(child.chain>=0)n+=captureChains(child,end,proof.length-1);
      }
      assert.equal(n,1);
      assert.equal(end,drills[i].target);
      assert.equal(final.trail.length,proof.length+1);
      assert.ok(final.jump);
    }else if(name==='marble'){
      const solutions=list.filter(m=>row.off?model.line(p,m).off:model.line(p,m).opp.length===2);
      assert.equal(solutions.length,1);
      assert.deepEqual(solutions[0],proof[0]);
    }else if(name==='labyrinth'){
      const solutions=list.filter(m=>{
        if(m<81)return false;
        const t=model.play(p,m);
        assert.ok(t.length.every(Number.isFinite));
        const diff=t.length[t.turn]-p.length[t.turn];
        if(t.length[p.turn]===p.length[p.turn])assert.ok(diff<=row.gain);
        return t.length[p.turn]===p.length[p.turn]&&diff===row.gain;
      });
      assert.deepEqual(solutions,proof);
    }else if(name==='gravity'){
      assert.equal(final.norm,row.norm);
      assert.deepEqual(list.filter(m=>model.load(p,...m)===row.norm),proof);
    }
    shots++;
  }
  tactics[name].forEach(certify);
  if(name==='diamond'){
    assert.equal(distanceToGoal(begin,1),120);
    assert.equal(distanceToGoal(end,end.win),0);
  }
  for(const invalid of [-2,99999,'0',null,[],{},[1,2,3],[0,0],['1',2],[2.3,2]]){
    assert.equal(model.play(begin,invalid),null);
  }
  for(let r=0;r<6;r++){
    let p=begin;
    for(let k=0;k<100&&p.win===null;k++){
      const before=structuredClone(p);
      const list=model.actions(p);
      assert.ok(list.length);
      actions+=list.length;
      if(k%33===0){
        const row=model.think(p,{ms:30}).rows[0];
        assert.ok(row&&list.some(m=>equal(m,row.action)),slug);
        assert.ok(model.explain(p,row.action));
      }
      let q=pick(list);
      if(name==='gravity'&&r<4)q=pick(list.filter(m=>model.load(p,...m)<=15));
      const child=model.play(p,q);
      assert.deepEqual(before,p);
      assert.ok(child&&Number.isFinite(model.measure(child)),slug);
      assert.ok(model.label(child));
      if(name==='labyrinth'){
        for(const side of [1,2]){
          const path=model.route(child,side);
          assert.equal(path.length,child.length[side]+1);
          assert.equal(path[0],child.at[side]);
          assert.equal(Math.floor(path.at(-1)/9),side===1?0:8);
          for(let j=1;j<path.length;j++){
            const delta=path[j]-path[j-1];
            assert.ok([1,-1,9,-9].includes(delta));
            const mask=delta===-9?1:delta===9?2:delta===-1?4:8;
            assert.ok(!(child.b[path[j-1]]&mask));
          }
        }
        if(q>=81){
          assert.equal(model.play(child,q),null);
          const [r,c,t]=model.detail(q);
          assert.equal(model.play(child,model.wall(r,c,t==='h'?'v':'h')),null);
          walls++;
        }
      }
      if(name==='diamond'||name==='marble'){
        for(const s of [1,2]){
          const n=child.b.filter(m=>m===s).length;
          assert.equal(n,name==='diamond'?10:14-child.capt[3-s]);
        }
        if(child.trail)assert.equal(new Set(child.trail).size,child.trail.length);
      }
      if(name==='gravity'){
        let tx=0,tz=0;
        for(let n=0;n<49;n++){
          const m=Math.abs(child.b[n]);
          tx+=(n%7-3)*m;tz+=(Math.floor(n/7)-3)*m;
        }
        assert.equal(child.norm,Math.hypot(tx,tz));
        assert.equal(child.win,child.norm>15?3-p.turn:child.ply===30?0:null);
      }
      if(name==='checkers'){
        if(list.some(q=>model.capture(...q)))assert.ok(list.every(q=>model.capture(...q)));
        if(p.chain>=0)assert.ok(list.every(([from])=>from===p.chain));
      }
      p=child;turns++;
    }
  }
  totals[slug]={turns,actions,walls,replies,shots,win:line.length};
}
if(process.argv.includes('--browser-lines'))console.log(JSON.stringify(data));
else console.log('PASS',totals);
