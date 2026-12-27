// NODE_PATH=... node ops/next/table-room/test-state.mjs PRIVATE_REFRESH_MAP
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {compose} from './build.mjs';
import {guest,lookup,award,prune,nextExpiry} from './ledger.mjs';
import {className,grace,idle} from './common.js';

const src=await compose(process.argv[2],'state.mjs');
const {fresh,reserve,arrive,depart,action,sweep,settle,view,replay,wakeAt}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const day=86400000;
let now=Date.parse('2026-12-01T04:30:00+09:00');
let current;
const mk=(role,k,opts={})=>({action:role,code:'352415',game:'shogi',options:{timed:true},
  capacity:4,watchers:true,pin:'hashed',stamp:'once'+k,key:'member'+k,
  rank:String(k).repeat(64),rating:guest(),...opts});
const persist=()=>current=JSON.parse(JSON.stringify(current));
function enter(input,k,conn='conn'+k){
  assert.ok(reserve(current,input,now).until);
  persist();
  const result=arrive(current,input.stamp,now,conn);
  assert.equal(result.id,k);
  assert.equal(arrive(current,input.stamp,now,conn).error,'ticket');
  persist();
}
function op(id,type,fields={}){
  const m=current.members.find(v=>v.id===id);
  const msg={type,epoch:current.epoch,id:current.match?.id,seq:current.match?.moves.length,...fields};
  const result=action(current,m,msg,now);
  persist();
  return result;
}
function start(game='shogi',opts={}){
  const first=mk('create',0,{game,...opts});
  current=fresh(first,now);
  assert.equal(reserve(current,mk('join',1,{game}),now).error,'missing');
  enter(first,0);enter(mk('join',1,{game}),1);
  assert.ok(op(0,'ready',{value:true}).changed);
  assert.ok(op(1,'ready',{value:true}).changed);
  assert.ok(op(0,'start').begin);
}
start();
assert.equal(wakeAt(current),now+210000);
now+=195000;
assert.ok(op(0,'move',{q:'7g7f'}).delta);
assert.equal(current.match.clock[0],0);
now+=3000;
assert.ok(op(1,'move',{q:'5a5b'}).delta);
assert.equal(current.match.clock[1],177000);
assert.equal(wakeAt(current),now+30000);
now+=29999;
assert.ok(op(0,'move',{q:'8h3c'}).delta);
assert.equal(current.match.clock[0],0);
now+=207000;
assert.ok(sweep(current,now));
assert.equal(current.match.win,1);
assert.equal(current.match.reason,'clock');
assert.equal(current.match.rating.status,'pending');
assert.equal(op(0,'start').error,'active');
assert.ok(!settle(current,'not-this-match',{status:'ok'}));
assert.ok(settle(current,current.match.id,{status:'ok',after:[1216,1184],games:[1,1]}));
assert.equal(current.members[0].rating.value,1216);
assert.ok(!settle(current,current.match.id,{status:'ok'}));
assert.deepEqual(replay(current).moves,['7g7f','5a5b','8h3c']);
assert.ok(!/member0|conn0|once0|hashed|00000000000000/.test(JSON.stringify(view(current,now))));
console.log('PASS hibernation snapshot replay / 3+30 byoyomi / no double award / guest privacy');

start('reversi');
assert.equal(op(0,'move',{q:8}).error,'illegal');
assert.ok(op(0,'move',{q:19}).delta);
assert.ok(depart(current,0,'conn0',now));
assert.equal(wakeAt(current),now+grace);
assert.equal(op(1,'move',{q:18}).error,'away');
now+=grace-1;
assert.ok(!sweep(current,now));
enter(mk('resume',0,{game:'reversi',rank:'2'.repeat(64)}),0,'replacement');
assert.equal(current.members[0].rank,'0'.repeat(64));
assert.ok(!depart(current,0,'conn0',now));
assert.ok(op(1,'move',{q:18}).delta);
assert.ok(depart(current,0,'replacement',now));
now+=grace;
assert.ok(sweep(current,now));
assert.equal(current.host,1);
assert.equal(current.match.win,2);
assert.equal(current.match.rating.status,'short');
assert.equal(current.members.length,1);
now+=idle;
assert.ok(sweep(current,now));
assert.equal(current.closed,true);
start('go');
assert.ok(depart(current,0,'conn0',now));
assert.ok(depart(current,1,'conn1',now));
now+=grace;
assert.ok(sweep(current,now));
assert.equal(current.match.reason,'abandoned');
assert.equal(current.closed,true);
start('go');
for(let i=0;i<5;i++)assert.equal(reserve(current,mk('join',2,{pin:'invalid',game:'go'}),now).error,'missing');
assert.equal(reserve(current,mk('join',2,{game:'go'}),now).error,'locked');
now+=30001;
const input=mk('join',2,{game:'go'});
assert.ok(reserve(current,input,now).until);
now+=30001;
assert.equal(arrive(current,input.stamp,now,'conn2').error,'ticket');
console.log('PASS seat recovery / stale connection / host transfer / timed abandonment / PIN and ticket limits');

start('shogi',{options:{timed:false}});
for(let i=0;i<3;i++)for(const q of ['5i5h','5a5b','5h5i','5b5a']){
  assert.ok(op(current.match.turn-1,'move',{q}).delta,q);
}
assert.equal(current.match.win,0);
assert.equal(current.match.moves.length,12);
console.log('PASS fourfold repetition draw from real Shogi initial position');

const db=new DatabaseSync(':memory:');
const sql={exec(query,...params){
  const rows=db.prepare(query).all(...params).map(v=>({...v}));
  return {toArray:()=>rows};
}};
const tags=['a'.repeat(64),'b'.repeat(64)],at=now;
assert.deepEqual(lookup(sql,tags[0],now),guest());
const write=(id,win,opposite=false)=>award(sql,{id,tags:opposite?tags.slice().reverse():tags,at:now,win},now);
const won=write('a',1);
assert.deepEqual(won,{status:'ok',before:[1200,1200],after:[1216,1184],games:[1,1]});
assert.deepEqual(write('a',1),won);
assert.equal(write('b',0,true).status,'ok');
assert.equal(write('c',2).status,'ok');
assert.equal(write('d',2,true).status,'daily');
assert.equal(lookup(sql,tags[1],now).games,3);
now=Date.parse('2026-12-02T00:00:02+09:00');
assert.equal(write('e',1).status,'ok');
assert.equal(write('f',1).status,'ok');
assert.equal(write('g',1).status,'ok');
assert.equal(lookup(sql,tags[1],now).games,6);
assert.equal(className(1200,4),'仮レート');
assert.equal(className(1200,6),'4級');
assert.equal(className(1440,6),'初段');
assert.equal(className(2070,6),'八段');
const plans=[
  ['SELECT value,games FROM elo WHERE tag=? AND until_ms>?',tags[0],now],
  ['SELECT at_ms FROM awarded WHERE pair=? AND at_ms>=? AND at_ms<? LIMIT 3',tags.join('.'),at,now],
  ['SELECT until_ms FROM elo ORDER BY until_ms LIMIT 1'],
  ['SELECT at_ms FROM awarded ORDER BY at_ms LIMIT 1'],
  ['DELETE FROM elo WHERE tag IN (SELECT tag FROM elo WHERE until_ms<=? ORDER BY until_ms LIMIT 256)',now]
];
for(const [text,...args] of plans){
  const plan=db.prepare('EXPLAIN QUERY PLAN '+text).all(...args).map(v=>v.detail).join(' / ');
  assert.match(plan,/INDEX/);
  assert.doesNotMatch(plan,/TEMP B-TREE/);
  console.log('PASS query',plan);
}
assert.equal(nextExpiry(sql),at+2*day);
assert.equal(prune(sql,now+3*day),now+90*day);
assert.equal(lookup(sql,tags[0],now+3*day).games,6);
assert.equal(prune(sql,now+90*day),Infinity);
assert.deepEqual(lookup(sql,tags[1],now+90*day),guest());
console.log('PASS SQLite idempotency / reversed pair / 3 per JST day / receipts 48h / per-title 90d expiry');
