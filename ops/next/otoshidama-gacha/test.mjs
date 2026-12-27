import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kind,tier,tiers,market,calculate,best,handshake,parcelRoom,checkLedger,monthSeed} from './parcel.js';
const source=readFileSync(process.argv[2],'utf8');
const {ITEMS,TOTAL_WEIGHT,draw}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
assert.equal(ITEMS.length,100);
assert.equal(new Set(ITEMS.map(i=>i.id)).size,100);
let offset=0;
for(const item of ITEMS){
  assert.equal(item.rarity,tiers[tier(item.id)]);
  assert(kind(item.id)>=0);
  for(let k=0;k<item.weight;k++)assert.equal(draw(()=>(offset+k+.5)/TOTAL_WEIGHT),item);
  offset+=item.weight;
}
assert.equal(offset,TOTAL_WEIGHT);
for(let seed=1;seed<=1800;seed++){
  const board=market(seed,seed%12);
  assert.equal(new Set(board.stock).size,8);
  const ideal=best(board);
  assert.equal(ideal.score,1000);
  assert.equal(calculate(board,ideal.sequence),1000);
  assert.equal(calculate(board,ideal.sequence.concat(1)),null);
  assert.equal(calculate(board,[ideal.sequence[0],ideal.sequence[0]]),null);
  const order=board.stock.slice(0,4);
  const left=board.stock.slice(4);
  const exact=Math.max(...left.flatMap(x=>left.filter(y=>y!==x).map(y=>calculate(board,order.concat(x,y)))));
  assert.equal(exact,best(board,order).score);
}
const period='2026-12', board=market(monthSeed(period),10);
const proof={month:period,plays:best(board).sequence};
assert(checkLedger(period,proof,1000));
assert(!checkLedger(period,proof,999));
assert(!checkLedger('2027-01',proof,1000));
const start=[{index:0,move:{offer:5,rev:0}},{index:1,move:{offer:55,rev:1}},{index:0,move:{confirm:true,rev:2}}];
assert.equal(handshake(start).done,false);
assert.equal(handshake([...start,{index:1,move:{confirm:true,rev:2}}]).done,true);
assert.deepEqual(handshake([...start,{index:1,move:{offer:26,rev:2}}]).ok,[false,false]);
assert.equal(handshake([...start,{index:1,move:{confirm:true,rev:1}}]),null);
assert.equal(handshake([{index:1,move:{offer:103,rev:0}}]),null);
for(let i=2;i<=4;i++){
  const next={seed:828,mode:'delivery',players:Array.from({length:i},(_,index)=>({index})),log:[]};
  const play=best(market(next.seed,7));
  for(const [n,id] of play.sequence.entries()){
    const index=n%i;
    const packet={type:'move',index,move:{id,n}};
    assert(!parcelRoom(next,(index+1)%i,packet));
    assert(parcelRoom(next,index,packet));
    next.log.push(packet);
    assert(!parcelRoom(next,index,packet));
  }
  assert(parcelRoom(next,0,{type:'post',score:1000}));
  assert(!parcelRoom(next,0,{type:'post',score:890}));
}
console.log('PASS 100 original prizes, 20000 weight buckets, 1800 perfect routes with brute-force endgames, 2–4 players, consent changes, score validation');
