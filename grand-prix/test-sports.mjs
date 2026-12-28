// node --test grand-prix/test-sports.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { LanePhysics } from '../bowling/physics.js';
import { Delivery } from '../bowling/delivery.js';
import { ShotFilm } from '../billiards/motion.js';
import { startDraw, tickDraw } from '../kyudo-range/draw-control.js';
import { TARGET, targetContains } from '../kyudo-range/targets.js';
import { create, championship, validScore, events, standings, record, restore, advance } from './rules.mjs';
import { legalMove, stream } from './sport-shared.mjs';
import { releases, stroke, complete } from './sport-referee.mjs';
import { courseBook, checkpoints, checkpoint, shelves } from './course-book.mjs';
import { verifySports } from './test-assets.mjs';
import * as pool from './billiards-round.mjs';
import * as lane from './bowling-round.mjs';
import * as range from './kyudo-round.mjs';
import { seating, vote, ballots, nextGame, liveOffer } from './room-actions.mjs';

const worlds={kyudo:range,billiards:pool,bowling:lane};
const layout=()=>create(['a','b'],false,['kyudo','bowling','darts'],3382);
const input={kyudo:[600,4000,4000,0,0,0,0,0,0,0,''],billiards:[9900,590,-140,7],bowling:[-35,0,0,7400]};
const speech={key:'a',type:'offer'};
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);

test('Material hashes and sports are immutable',()=>{
  const assets=verifySports();
  assert.equal(Object.keys(assets).length,77);
  assert(Object.keys(assets).every(key=>key.startsWith('/')&&!key.endsWith('/game.js')));
  assert(Object.values(assets).every(Buffer.isBuffer));
  assert.equal(Object.keys(events).length,8);
  assert.equal(events.kyudo.attempts,range.count);
});
test('All eight events are reachable, no adjacent duplicate, optional luck switch',()=>{
  for(const luck of [true,false]){
    const ledger=new Set();
    for(let seed=0;seed<500;seed++){
      const course=championship(5,luck,stream(seed,9));
      assert.equal(new Set(course).size,5);
      for(const k of course)ledger.add(k);
    }
    assert.equal(ledger.size,luck?8:7);
    assert.equal(ledger.has('otoshidama-gacha'),luck);
  }
});
test('Turn ledger refuses unsupported, malformed and impossible moves before scoring',()=>{
  for(const [id,target] of Object.entries(worlds)){
    const good=input[id], t={seed:331};
    assert(target.valid(good));
    for(const invalid of [null,{},true,4,[],good.slice(1),[1],['3',...good.slice(1)],[...good,2],
      [NaN,...good.slice(1)],[3141594,...good.slice(1)]]){
      assert.equal(target.valid(invalid),false,id+' '+JSON.stringify(invalid));
      assert.throws(()=>stroke(id,t,0,invalid,100000));
    }
    for(const n of [-1,1,2,3,10,Number.NaN,'0',null])assert.throws(()=>stroke(id,t,n,good,100000));
    for(const ms of [-1,Infinity,NaN,null])assert.throws(()=>stroke(id,t,0,good,ms));
    assert.equal(releases(t).length,0);
  }
  assert(!legalMove('kyudo',[350,200,4000,0,0,0,0,0,0,0,'']));
  assert(!legalMove('kyudo',[350,4000,4000,0,0,0,0,0,3000,0,'x']));
  assert(!legalMove('kyudo',[350,4000,4000,0,0,0,0,0,190,0,'//8=']));
  assert(!legalMove('billiards',[0,340,900,900]));
  assert(!legalMove('bowling',[0,0,0,0]));
  assert.throws(()=>stroke('kyudo',{seed:4},0,input.kyudo,500));
  for(const [id,n] of [['kyudo',995],['billiards',899],['bowling',1250],['bowling',3100]])
    assert(!validScore(id,n));
});
test('Idempotent receipts, partial finish, replay and conflicting resends',()=>{
  for(const [id,rules] of Object.entries(worlds)){
    const turn={seed:582};
    let total=0;
    for(let index=0;index<rules.count;index++){
      assert(!complete(id,turn,total));
      const move=input[id];
      const first=stroke(id,turn,index,move,60000);
      const second=stroke(id,turn,index,[...move],60000);
      assert(first.changed&&!second.changed);
      assert.deepEqual(first.stroke,second.stroke);
      assert.throws(()=>stroke(id,turn,index,[move[0]+1,...move.slice(1)],60000));
      total+=first.stroke.points;
      assert.equal(releases(turn).length,index+1);
    }
    assert(complete(id,turn,total));
    assert(!complete(id,turn,total+1));
    assert(validScore(id,total));
    assert(JSON.stringify(turn).length<1500);
  }
});
function preDraw(){
  const stroke=startDraw(390,800,233,579,true);
  for(const key of ['ArrowUp','ArrowLeft','ArrowDown']){
    const part=stroke.part;
    for(let tick=0;tick<150&&stroke.part===part;tick++)tickDraw(stroke,1/60,new Set([key]));
  }
  assert.equal(stroke.pose,4);
  return stroke;
}
function shot(aim,holdMS=4100,stroke=preDraw()){
  const path=range.history([],holdMS,aim);
  return range.release({breathMS:650,drawMS:4180,stroke,holdMS,path,aim});
}
test('2,000 arrows: same tilt, lateral wind and contact plane, all four targets can be hit',()=>{
  const g=preDraw();
  let hits=0;
  for(let seed=0;seed<500;seed++)for(let i=0;i<4;i++){
    const wind=range.layout(seed,i).wind;
    const proof=shot({x:-wind*.00245,y:0},4100,g);
    const result=range.resolve(seed,i,proof);
    assert.deepEqual(range.resolve(seed,i,proof),result);
    assert.equal(result.hit,!result.shot.ground&&targetContains(range.cfg.target,result.shot.impact.x,result.shot.impact.y,TARGET));
    assert(result.points>=0&&result.points<=1230);
    if(result.hit)hits++;
  }
  assert.equal(hits,2000);
  const rush=range.resolve(534,2,shot({x:0,y:0},0,{...g,pose:1}));
  assert(rush.early&&rush.points<50);
  assert.equal(range.resolve(534,2,shot({x:0,y:0},0,{...g,pose:1,fault:1})).points,0);
  const held=shot({x:-9,y:9},30000);
  assert.equal(held[8],13000);
  assert(range.valid(held));
});
function shotAt(spec){
  const cue=spec.positions[0];
  return pool.release(Math.atan2(cue.x-spec.contact.x,cue.z-spec.contact.z),.55);
}
test('All 450 seeded calls including combinations are physically playable',()=>{
  for(let seed=0;seed<150;seed++)for(let i=0;i<3;i++){
    const spec=pool.layout(seed,i);
    const ref=pool.resolve(seed,i,shotAt(spec));
    assert(ref.direct&&ref.contact&&!ref.scratch&&ref.points===300);
    if(seed>3)continue;
    for(const fps of [12,24,30,60,120]){
      const world=pool.createTable(spec);
      const film=new ShotFilm();
      film.align(world.balls,true);
      world.shoot(...pool.unpack(shotAt(spec)));
      film.begin(world.balls);
      for(let frame=0;world.inShot&&frame<fps*24;frame++)film.advance(world,1/fps);
      assert.deepEqual(pool.tally(spec,world),ref);
    }
  }
});
test('Independent Cannon worlds, both sides, gutters, 120 Hz vs presentation time',()=>{
  const seen=new Set();
  for(let i=0;i<3;i++)for(let seed=0;seed<40;seed++){
    const spec=lane.layout(seed,i);
    const tag=i+'-'+spec.right;
    if(seen.has(tag))continue;
    seen.add(tag);
    const move=[(spec.right?1:-1)*[35,25,15][i],0,0,7400];
    const ref=lane.resolve(seed,i,move);
    assert(ref.cover&&ref.points===1100+i*100);
    assert(lane.resolve(seed,i,[35,110000,950,6500]).gutter);
    for(const fps of [12,30,60,120]){
      const world=new LanePhysics();
      const film=new Delivery();
      world.rack(spec.pins);
      world.throw(lane.unpack(move));
      film.align(world);
      for(let frame=0;world.active&&frame<fps*24;frame++)film.advance(world,1/fps,false,()=>{},()=>{});
      assert.deepEqual(lane.tally(world),ref);
      close(world.elapsed*120,Math.round(world.elapsed*120));
    }
  }
  assert.equal(seen.size,6);
});
test('Courses and release checkpoint do not overwrite a stale tab, unknown version or corrupt package',()=>{
  const map=new Map();
  const storage=()=>({getItem:k=>map.get(k)??null,setItem:(k,s)=>map.set(k,s)});
  const one=courseBook(storage),two=courseBook(storage);
  assert(!one.add('bad',['kyudo','kyudo']));
  assert(one.add('storm',['kyudo','bowling']));
  assert(!two.add('storm',['billiards','kyudo']));
  assert(two.issue);
  assert(one.remove('storm'));
  assert.equal(map.size,1);
  assert(map.has(shelves));
  const state=layout();
  const book=checkpoint(state,'kyudo',0,storage);
  const good=input.kyudo;
  assert(book.keep([good]));
  assert.deepEqual(checkpoint(state,'kyudo',0,storage).prior,[good]);
  assert.deepEqual(checkpoint(state,'kyudo',1,storage).prior,[]);
  assert(!book.keep([[...good,38]]));
  for(const raw of ['{','{"v":7}',JSON.stringify({v:1,rows:[{tag:[1,2,3,4],id:'kyudo',moves:[[500,1,3000,0,0,0,0,0,200,0,'=']]}]})]){
    map.set(checkpoints,raw);
    const damaged=checkpoint(state,'kyudo',0,storage);
    assert(damaged.issue);
    assert(!damaged.keep([good]));
    assert.equal(map.get(checkpoints),raw);
  }
});
test('Player and spectator consent follows the seat without exposing credentials',()=>{
  const a={id:'p',name:'a',watch:false,token:'one'};
  const b={id:'q',name:'b',watch:false,token:'two'};
  const spectator={id:'w',name:'観戦1',watch:true,token:'three'};
  const r={host:'p',members:[a,b,spectator],game:layout(),course:layout().course,limit:2};
  const online=()=>true;
  const offer={...speech,id:'w'};
  assert.throws(()=>seating(r,a,offer,online));
  r.game=record(record(r.game,0,3),1,41);
  seating(r,a,offer,online,100);
  assert(!liveOffer(r,45100));
  const yes={type:'answer',yes:true,key:r.offer.key};
  assert.throws(()=>seating(r,a,yes,online,101));
  assert.throws(()=>seating(r,spectator,yes,online,45100));
  assert.throws(()=>seating(r,spectator,yes,id=>id!=='p',101));
  seating(r,spectator,yes,online,101);
  assert(a.watch&&!spectator.watch&&spectator.name==='a');
  assert.equal(r.host,spectator.id);
  assert.deepEqual(r.members.map(m=>m.token),['one','two','three']);
  assert.throws(()=>seating(r,spectator,yes,online,102));
  const choice={type:'vote',round:0,id:'billiards',match:r.game.seed};
  assert.throws(()=>vote(r,a,choice));
  assert.throws(()=>vote(r,b,{...choice,id:'otoshidama-gacha'}));
  assert(vote(r,spectator,choice)&&vote(r,b,choice));
  assert.deepEqual(ballots(r),{billiards:2});
  const changed=advance(nextGame(r,{...choice,choice:'billiards'}));
  assert.equal(standings(changed).id,'billiards');
  assert.equal(standings(changed).next.name,'b');
  assert.equal(changed.turns.length,2);
  assert.deepEqual(restore(JSON.stringify(changed)),changed);
});

test('Single-pin advice tracks left, right and gutter shots on actual lanes',()=>{
  const seen=new Set();
  for(let seed=0;seed<32&&seen.size<2;seed++){
    const {pins,right}=lane.layout(seed,0);
    if(seen.has(right))continue;
    seen.add(right);
    const world=new LanePhysics();
    const miss=lane.resolve(seed,0,[0,0,0,7400],world);
    assert.equal(miss.points,0);
    const line=lane.coach(world,pins,miss);
    assert.match(line,right?/10番。今より右へ/:/7番。今より左へ/);
    assert.match(line,/1本の正面/);
    const edge=lane.resolve(seed,0,[0,right?100000:-100000,0,7400],world);
    assert.equal(edge.gutter,true);
    assert.match(lane.coach(world,pins,edge),right?/少し左へ/:/少し右へ/);
    const double=lane.layout(seed,1).pins;
    const two=lane.resolve(seed,1,[0,0,0,7400],world);
    assert.match(lane.coach(world,double,two),/手前の/);
    const last=lane.coach(world,double,{fallen:[double[0]],cover:false});
    assert.match(last,/1本の正面/);
  }
  assert.equal(seen.size,2);
});
