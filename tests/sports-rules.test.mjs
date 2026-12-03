import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Scorecard,totals,swipeShot} from '../bowling/score.js';
import {BilliardsPhysics} from '../billiards/physics.js';
import {MatchRules} from '../billiards/rules.js';
const play=rolls=>{const c=new Scorecard();for(const n of rolls)c.add(n);assert.equal(c.done,true);return c;};
test('bowling perfect game, spares, gutters, open frames',()=>{
  assert.equal(play(Array(12).fill(10)).total,300);
  assert.equal(play(Array(21).fill(5)).total,150);
  assert.equal(play(Array(20).fill(0)).total,0);
  assert.equal(play(Array.from({length:10},()=>[9,0]).flat()).total,90);
});
test('bowling tenth-frame strike bonus keeps or resets the rack correctly',()=>{
  const c=new Scorecard();for(let i=0;i<18;i++)c.add(0);
  c.add(10);assert.equal(c.remaining,10);assert.equal(c.needsFreshRack,true);
  c.add(7);assert.equal(c.remaining,3);assert.equal(c.needsFreshRack,false);
  assert.throws(()=>c.add(4));c.add(3);assert.equal(c.total,20);assert.equal(c.done,true);
  assert.throws(()=>c.add(0));assert.equal(play([...Array(18).fill(0),7,3,10]).total,20);
  assert.equal(play([...Array(18).fill(0),10,10,10]).total,30);
});
test('unresolved bowling bonuses remain unknown until future rolls',()=>{
  assert.deepEqual(totals([[10],[]]),[null,null]);
  assert.deepEqual(totals([[10],[3,4],[]]),[17,24,null]);
  assert.deepEqual(totals([[5,5],[8,1],[]]),[18,27,null]);
});
test('bowling swipe uniform scaling preserves trajectory',()=>{
  const path=[{x:100,y:400,t:0},{x:104,y:320,t:40},{x:108,y:220,t:80},{x:140,y:100,t:120}];
  const a=swipeShot(path,300,450),b=swipeShot(path.map(p=>({...p,x:p.x*2,y:p.y*2})),600,900);
  assert.ok(a&&b);for(const k of ['angle','spin','speed'])assert.ok(Math.abs(a[k]-b[k])<1e-9);
  assert.equal(swipeShot(path.slice(0,2),300,450),null);
});
const ball=(id,x,z)=>({id,x,z,vx:0,vz:0,spinX:0,spinY:0,slipTime:0,pocketed:false});
function fixture(){const p=new BilliardsPhysics('9');p.balls=[ball(0,0,1.1),ball(1,0,0),ball(2,.45,-.55)];return p;}
function simulate(frame){const p=fixture();assert.ok(p.shoot(0,.62,.1,.1));for(let i=0;i<Math.ceil(30/frame)&&p.inShot;i++)p.update(frame);assert.equal(p.inShot,false);return {balls:p.balls.map(b=>[b.id,b.x,b.z,b.pocketed]),duration:p.log.duration,first:p.log.firstHit,pockets:p.log.pocketed};}
test('billiards fixed-step shot result is independent of 60/10/4 FPS',()=>{
  const a=simulate(1/60);assert.equal(a.first,1);
  for(const dt of [.1,.25]){const b=simulate(dt);assert.deepEqual(b,a);}
});
test('billiards huge frame gap does not fast-forward simulation clock',()=>{
  const p=fixture();p.shoot(0,.7);p.update(30);assert.ok(p.inShot);assert.ok(p.clock<=.250000001);
  const old=p.clock;p.update(NaN);p.update(-1);assert.equal(p.clock,old);
});
test('9-ball scratch remains a foul even when correct ball was hit',()=>{
  const rules=new MatchRules('9');rules.breaking=false;
  const result=rules.finishShot({firstHit:1,railAfterContact:true,railBalls:new Set([1]),pocketed:[{id:0,pocket:2}]},[1,2,9]);
  assert.equal(result.foul,true);assert.equal(result.next,1);
});
