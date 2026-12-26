import assert from 'node:assert/strict';
import { createRoom, joinRoom, presence, referee, publicRoom, expireRoom, nextEvent } from './kyudo-referee.mjs';
import { randomStream } from '../kyudo-range/athletes.js?v=kyudo20261227';
import { playback, visibleScores } from '../kyudo-range/online-playback.js?v=kyudo20261227';
import { intervalMotion, readyAt } from '../kyudo-range/interval.js?v=kyudo20261227';
import { readyPlan, nextPlan, fieldMove } from '../kyudo-range/online-interval.js?v=kyudo20261227';
import { matchOptions, onlineRoster, scoreOrder } from '../kyudo-range/online-rules.js?v=kyudo20261227';

const constant = () => .5;
function play(options, cpu = false, rng=constant) {
  const people = [0,1].map(id=>({ticket:'ticket'+id,name:'射手'+id,kind:'private'}));
  const r = createRoom({...people[0],code:'TESTANK2',options},0);
  assert(joinRoom(r,people[1],10));
  for (const seat of [0,1]) presence(r,seat,true,20);
  for (const seat of [0,1]) {
    const roster = Array.from({length:r.options.lanes},(_,i)=>({name:'選手'+seat+i+(options.testGroup??''),shooting:{twist:2,glove:4,skill:99}}));
    const controls = roster.map(()=>cpu ? -1 : seat);
    assert.equal(referee(r,seat,{type:'ready',roster,controls},30,rng),'state');
  }
  assert.equal(r.phase,'playing');
  assert.deepEqual(r.players[0].roster[0].shooting,{twist:1,glove:4});
  return r;
}
const fire = (r,t,full=false,lag=0,earliest=0) => {
  const {id,seat} = t;
  const began = Math.max(t.at,earliest) + 2300;
  const send = (type,at,fields={})=>referee(r,seat,{type,id,at,...fields},at+lag,constant);
  assert.equal(send('begin',began),'state');
  if (full) {
    const at = began + 4100;
    assert.equal(send('stroke',at,{events:[[began,1,0],[began+1410,2,0],[began+2280,3,0]]}),'aim');
    assert.equal(t.kaiAt,at);
    assert.equal(send('aim',at+150,{x:0,y:0}),'aim');
  }
  const finish = began + (full ? 8800 : 250);
  assert.equal(send('release',finish,{x:0,y:0}),'state');
  assert.equal(send('release',finish,{x:0,y:0}),'invalid');
  return r.last;
};
for (const target of ['standard','enteki','entekiKasumi']) {
  for (const [first, designated, leader] of [['host',0,0],['guest',0,1],['specified',1,1],['swap',1,0],['random',0,1]]) {
    const r = play({target,arrows:4,first,designated,tie:'enkin',pressure:false});
    for (let i = 0; i < 8; i++) {
      assert.equal(r.turn.seat,(i+leader)%2);
      assert(!r.turns[1-r.turn.seat]);
      fire(r,r.turn);
    }
    const type = target === 'standard' ? 'line' : 'entekiLine';
    for(let i=0;i<4;i++) {
      assert.equal(r.turn.seat,(i+leader)%2);
      assert.equal(r.turn.target,type);
      fire(r,r.turn);
    }
    assert.equal(r.round.no,3);
    const release = fire(r,r.turn,true);
    assert(release.verdict.hit);
    assert(release.distance !== Math.round(release.distance));
    fire(r,r.turn);
    assert.equal(r.winner,leader);
  }
}
for(const target of ['standard','enteki','entekiKasumi']) for(const side of [1,0]) {
  const r = play({battle:'team',lanes:5,arrows:4,target,timer:'none',tieRule:'pair'});
  const lanes = target === 'standard' ? 5 : 3;
  assert.equal(r.options.lanes,lanes);
  for(const [index,arrows] of [4,2,1,1].entries()) {
    const round = r.round;
    assert.equal(round.no,index);
    assert.equal(round.arrows,arrows);
    const waiting = r.turns[1-side];
    for(const seat of [side,1-side]) {
      for(let i=0;i<arrows*lanes;i++) {
        const turn=r.turns[seat];
        assert.equal(turn.lane,i%lanes);
        assert.equal(turn.arrow,1+Math.floor(i/lanes));
        const late = seat===1-side && i===0;
        fire(r,turn,index===3 && late,0,late ? r.last.until : 0);
      }
      assert(round.done[seat]);
      if(seat===side) {
        assert.equal(r.phase,'playing');
        assert.equal(r.turns[seat],null);
        assert.equal(r.turns[1-seat],waiting);
      }
    }
  }
  assert.equal(r.winner,1-side);
  assert.deepEqual(r.history.map(round=>round.arrows),[4,2,1,1]);
}
for (const target of ['enteki','entekiKasumi']) {
  const r = play({battle:'team',target,arrows:1,lanes:6,wind:false,tieRule:'draw',timer:'none'});
  const launches = [];
  for (const seat of [0,1]) for (const slot of [0,1,2]) {
    const t = r.turns[seat];
    const centre = seat ? -5.1 : 5.1;
    assert.equal(t.slot,slot);
    assert.equal(t.targetX,centre);
    assert.equal(t.shooterX,centre+(1-slot)*1.6);
    const last = fire(r,t,true,0,seat && slot===0 ? r.last.until : 0);
    const {shot} = last;
    assert.equal(shot.target.x,centre);
    assert(Math.abs(shot.origin.x-t.shooterX)<.3);
    assert(Math.abs(shot.impact.x-centre)<.28);
    if (slot !== 1) assert.equal(Math.sign(shot.vx),slot-1);
    launches.push(shot.vx);
    assert.equal(visibleScores(r,last.at).round.count[seat],slot);
    assert.equal(visibleScores(r,last.until).round.count[seat],slot+1);
  }
  console.log('shared targets',target,launches.map(v=>v.toFixed(3)));
}
for (const rule of ['draw','single','repeat']) {
  const r = play({battle:'team',lanes:2,arrows:1,tieRule:rule,tieLimit:2});
  while(r.phase==='playing') fire(r,r.turn);
  assert.equal(r.winner,null);
  const n = rule==='single' ? 1 : 2;
  assert.deepEqual(r.history.map(round=>round.arrows),rule==='draw'?[1]:[1,n,n]);
}
{
  const r = play({battle:'team',lanes:2,arrows:1,progress:'free',timer:'field',seconds:40});
  assert.equal(referee(r,0,{type:'choose',id:r.turns[0].id,lane:1},1000),'state');
  assert.equal(r.turns[0].lane,1);
  fire(r,r.turns[0]);
  assert.equal(r.turns[0].lane,0);
  assert.equal(r.clocks[0][0],40000-2550);
  const untouched = structuredClone(r.turns[1]);
  const id=r.turns[1].id;
  for (const event of [{type:'begin',at:0},{type:'begin',at:6000},{type:'begin',ratio:0},{type:'begin',skill:1},
    {type:'stroke',events:[[1,1,0]]},{type:'choose',lane:9}]) {
    assert.equal(referee(r,1,{...event,id},4000),'invalid');
    assert.deepEqual(r.turns[1],untouched);
  }
  assert(expireRoom(r,r.turns[1].deadline));
  assert.equal(r.winner,0);
}
{
  const duel = lag=> {
    const r = play({arrows:1,first:'host',target:'enteki'});
    return fire(r,r.turn,true,lag);
  };
  assert.deepEqual(duel(0),duel(380));
}
{
  const r = play({arrows:1});
  const {id,seat} = r.turn;
  assert.equal(referee(r,seat,{id,type:'begin',keyboard:false},3000),'state');
  const snap = structuredClone(r.turn);
  for (const events of [[[3100,0,-2],[3099,0,-2]],[[4000,0,-1]],[[3100,0,Infinity]]]) {
    assert.equal(referee(r,seat,{id,type:'stroke',events},3100),'invalid');
    assert.deepEqual(snap,r.turn);
  }
  assert.equal(referee(r,seat,{id,type:'stroke',events:[[3100,0,-100]]},3100),'state');
  assert(r.last.verdict.fault && !r.last.verdict.hit && r.last.distance===null);
}
{
  const buffer = playback();
  for (const now of [1,1000,2000]) buffer.push({now});
  buffer.sample({},2500);
  buffer.action('pause',null,2500);
  assert.equal(buffer.sample({},9500).now,2500);
  buffer.action('pace','16',9500);
  assert.equal(buffer.sample({},9550,true).now,2550);
  assert.equal(buffer.sample({},9600).now,3350);
  assert.deepEqual(buffer.sample({},10500),{room:{},now:10500,speed:1,view:null,live:true});
}
{
  const r = {scores:[[[10,10,3,3]],[[9,7,7,3]]],points:[26,26],hits:[4,4]};
  assert.equal(scoreOrder(r,matchOptions({target:'enteki'})),-2);
  assert.equal(scoreOrder(r,matchOptions({target:'enteki',pointTie:'hits'})),0);
  r.scores = [[[9,5,5,3]],[[9,7,3,3]]];
  r.points = [22,22];
  assert.equal(scoreOrder(r,matchOptions({target:'enteki'})),1);
}
// The visual clocks are reconstructible on another device, independent
// of which team is ahead. Neither a nocked pause nor a manager's early
// lift changes the shot count or grants a premature human release.
for(const target of ['standard','enteki']){
  const r=play({battle:'team',target,lanes:5,arrows:8,timer:'none'});
  const n=r.options.lanes, rear=structuredClone(r.turns[1]);
  const values=Array.from({length:n},(_,lane)=>readyPlan(r,0,lane,0));
  const offsets=values.map(p=>p.at);
  assert(Math.max(...offsets)-Math.min(...offsets)<.25 && new Set(offsets).size===n);
  for(const p of values.slice(1)){
    const wait=intervalMotion(p,p.ready+20);
    assert.equal(wait.phase,'prep');
    assert.equal(wait.age,readyAt('haya'));
    assert.equal(wait.goal,8);
  }
  const tails=[];
  for(let i=0;i<n*5;i++){
    const t=r.turns[0],p=t.plan;
    assert.equal(t.lane,i%n);
    assert.equal(p.row,Math.floor(i/n));
    if(i===n*4){
      assert.equal(t.stand,2);
      assert.equal(fieldMove(r,t,t.at+400).phase,'exit');
      assert.equal(fieldMove(r,t,t.at+400).kind,'empty');
      assert.equal(fieldMove(r,t,t.at+1850).phase,'enter');
      assert.equal(p.priorTurn,undefined);
    }else if(i>=n && i<n*4){
      assert.equal(p.at,tails[t.lane]+2.1);
      assert(Number.isFinite(p.priorTurn));
    }
    const last=fire(r,t,true,0,Math.ceil(p.breath*1000));
    tails[t.lane]=last.at/1000;
    if(t.next){
      const next=r.turns[0];
      const fromPeer=JSON.parse(JSON.stringify(publicRoom(r,1,last.at)));
      const lead=nextPlan(fromPeer,fromPeer.lasts[0].turn,next.lane);
      assert(lead.hook>=t.began/1000 && lead.hook>=lead.ready);
      assert.equal(lead.raise,undefined);
      assert.deepEqual(next.plan,lead);
      assert.equal(next.at,last.at+Math.ceil(last.shot.contactTime*1000));
      assert.equal(next.readyAt,next.at);
    }
    assert.deepEqual(r.turns[1],rear);
  }
}
{
  const r=play({battle:'team',lanes:5,arrows:4,timer:'none'},true);
  const t=r.turns[0],second=nextPlan(r,t,1),third=nextPlan(r,t,2);
  assert(second.hook>=t.began/1000 && second.raise>=t.began/1000+4);
  assert(third.hook>=second.raise && third.raise==null);
  assert.equal(intervalMotion(second,second.raise+.2).phase,'uchi');
  assert.equal(intervalMotion(third,third.hook+.2).phase,'prep');
  assert.equal(r.round.cursor,0);
}
{
  const roster=onlineRoster([{bowSize:'nobi',bowString:'kohaku'},{bowString:'yuki'},
    {bowSize:'bad',bowString:'bad'}],{division:'male',lanes:3},'部員');
  assert.deepEqual(roster.map(p=>[p.bowSize,p.bowString]),
    [['nobi','kohaku'],['nami','yuki'],['nami','kise']]);
}
let shots=0,hits=0,ties=0,worst=0;
function sim(i,step) {
  const rng=randomStream(i);
  const r = play({battle:'team',testGroup:i,lanes:i%5+2,arrows:i%7+1,target:['standard','enteki','entekiKasumi'][i%3],cpuSkill:65,pressure:true},true,rng);
  let clock=0;
  while(r.phase==='playing') {
    const at = nextEvent(r);
    clock = step ? Math.max(clock+step,at) : at;
    assert(expireRoom(r,clock,rng));
    assert(r.serial < 600);
  }
  const msg = JSON.stringify(publicRoom(r,0,clock));
  assert(!/ticket|pending|sigma|matchKey/.test(msg));
  worst=Math.max(worst,msg.length);
  for(const round of r.history) {
    assert(round.done.every(Boolean));
    assert.equal(round.cursor,round.arrows * r.options.lanes * 2);
    assert(round.rows.flat().every(row => row.length === round.arrows));
  }
  return r;
}
for(let i=0;i<1000;i++) {
  const r=sim(i,0);
  const other=sim(i,16000);
  assert.deepEqual(other.history,r.history);
  assert.equal(other.winner,r.winner);
  shots+=r.history[0].cursor;
  hits+=r.history[0].hits[0]+r.history[0].hits[1];
  ties+=r.ties || r.history.length-1;
}
console.log({matches:1000,shots,hits,rate:hits/shots,ties,worst});
assert(Math.abs(hits/shots-.65)<.035);
console.log('PASS: online v3 simultaneous fields, alternating, timers, shoot-offs, latency, input checking, 1000 CPU repeats');
