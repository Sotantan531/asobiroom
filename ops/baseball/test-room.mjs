// Offline tests for the baseball relay. Run with node --test ops/baseball/test-room.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Room} from './room.mjs';
import {record} from './rules.mjs';

const ball={n:0,k:1,kind:0,speed:152,target:0,shift:0,col:2,row:2,px:0,py:1025};
const take={n:0,k:2,play:0};
const verdict={n:0,k:3,a:0,b:0,c:0,d:0,o:0,s:1,w:0,r:0,end:0,i:0,bat:0};
const empty=()=>({step:0,pitch:0});
test('pitch order, roles, seven pitch speed ranges and matching receipts',()=>{
  const limits=[[145,162],[101,121],[125,144],[128,143],[135,150],[109,129],[88,113]];
  for(const [kind,[lo,hi]] of limits.entries()){
    for(const speed of [lo,hi])assert.equal(record(empty(),1,{...ball,kind,speed}),true);
    for(const speed of [lo-1,hi+1])assert.equal(record(empty(),1,{...ball,kind,speed}),false);
  }
  const s=empty();
  for(const msg of [take,{...ball,px:731},{...ball,py:309},{...ball,kind:7},{...ball,n:1},{...ball,name:'test'}])
    assert.equal(record(s,1,msg),false);
  assert.equal(record(s,0,ball),false);
  assert.equal(record(s,1,ball),true);
  assert.equal(record(s,1,ball),false);
  assert.equal(record(s,1,take),false);
  assert.equal(record(s,0,{...take,play:1,x:0,y:11000,t:1900,h:1,heavy:0}),false);
  assert.equal(record(s,0,take),true);
  for(const msg of [{...verdict,a:6},{...verdict,b:1},{...verdict,end:1}])
    assert.equal(record(s,1,msg),false);
  assert.equal(record(s,0,verdict),true);
  assert.equal(record(s,0,verdict),false);
  assert.equal(record(s,1,{...verdict,s:0}),false);
  assert.equal(s.pitch,0);
  assert.equal(record(s,1,verdict),true);
  assert.equal(s.pitch,1);
});
test('protected room, host, duplicate packet, early result, seat restoration and disband',async()=>{
  const peers=[],kv=new Map();
  const ctx={storage:{kv:{put:(k,v)=>kv.set(k,v),get:k=>kv.get(k),delete:k=>kv.delete(k)},deleteAlarm(){}},getWebSockets:()=>peers};
  const r=new Room(ctx),now=Date.now();
  const socket=(create=false)=>{
    let meta={create,code:'123456'};
    const ws={readyState:1,serializeAttachment:a=>meta=a,deserializeAttachment:()=>meta,
      close(){this.readyState=3},log:[],send(m){this.log.push(JSON.parse(m))}};
    peers.push(ws);return ws;
  };
  const info={game:'homerun-impact',mode:'inning-duel',limit:2};
  const a=socket(true),b=socket(),pin='private-pin-hash';
  r.join(a,info,{hash:'first-seat',pin},now);
  assert.throws(()=>r.join(b,info,{hash:'second-seat',pin:'wrong'},now));
  r.join(b,info,{hash:'second-seat',pin},now);
  assert.throws(()=>r.join(socket(),info,{hash:'third-seat',pin},now));
  assert.doesNotMatch(JSON.stringify(a.log),/private-pin-hash|second-seat|first-seat/);
  const run=(ws,type,body={})=>r.handle(ws,{type,turn:1,...body},now);
  await assert.rejects(run(a,'start'));
  for(const ws of [a,b])await run(ws,'ready',{ready:true});
  await assert.rejects(run(b,'start'));
  await run(a,'start');
  await assert.rejects(run(b,'post',{score:1}));
  await assert.rejects(run(b,'move',{seq:2,move:ball}));
  await run(b,'move',{seq:1,move:ball});
  await run(b,'move',{seq:1,move:ball});
  assert.equal(b.log.at(-1).type,'ack');
  assert.equal(r.state.log.length,1);
  const resumed=new Room(ctx),replacement=socket();
  resumed.join(replacement,info,{hash:'second-seat',pin:null},now);
  assert.equal(b.readyState,3);
  assert.deepEqual(replacement.log.at(-1).move,ball);
  await resumed.handle(a,{type:'close'},now);
  assert.equal(kv.size,0);
  assert.equal(replacement.readyState,3);
});
