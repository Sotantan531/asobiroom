// NODE_PATH=.../node_modules node grand-prix/test-network.mjs
// Independent loopback WebSocket clients against workerd, SQLite DO only.
import {createRequire} from 'node:module';
import {setTimeout as pause} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {local} from './test-local.mjs';
import {standings} from './rules.mjs';
import * as lane from './bowling-round.mjs';
import * as pool from './billiards-round.mjs';
import * as range from './kyudo-round.mjs';
import {dartFilms} from './dart-round.mjs';
const WS=createRequire(import.meta.url)('ws');
const root='/dev/platform/grand-prix/rooms/';
const pin='5498',people=new Set();
const total={connections:0,sent:0,seen:0,tx:0,rx:0,maxReply:0};
let base;
const TRACE=!!process.env.GP_TRACE;
function open(code='new',origin=base){
  const ws=new WS(base.replace('http:','ws:')+root+code,{origin});
  let ended=false,failure;
  const queue=[];
  total.connections++;
  people.add(ws);
  ws.on('error',e=>{failure=e;});
  ws.on('close',(code,reason)=>{ended=true;people.delete(ws);if(TRACE)console.log('closed',Date.now(),c.id?.slice(0,4),code,reason.toString());});
  ws.on('message',raw=>{
    const value=JSON.parse(raw);
    total.seen++;total.rx+=raw.length;
    total.maxReply=Math.max(total.maxReply,raw.length);
    if(value.type!=='session')assert(!/"(?:token|locked|salt|failures|pin|jumpSeed|strokes)"\s*:/.test(raw));
    if(value.type==='state'){
      c.state=value;
      c.id=value.you;
      if(value.turn){
        const me=value.members.find(row=>row.id===c.id);
        const active=standings(value.game).next;
        assert.equal(value.turn.seed!==undefined,me.name===active.name);
      }
    }
    if(value.type==='session')c.ticket=value;
    if(TRACE)console.log('rx',Date.now(),c.id?.slice(0,4),value.type,value.game?.turns.length,value.turn?.until,value.turn?.seed!==undefined?'mine':'');
    queue.push(value);
  });
  const c={
    ws,
    async wait(what,label=what.name||'message'){
      for(let i=0;i<2800;i++){
        while(queue.length){
          const v=queue.shift();
          if(what(v))return v;
          if(v.type==='error')throw Error('Unexpected '+v.message+' while waiting for '+label);
        }
        if(failure)throw failure;
        if(ended)throw Error('unexpected closed socket at '+label);
        await pause(10);
      }
      throw Error('No '+label+' at '+c.state?.game?.round+' / '+c.state?.game?.turns.length);
    },
    send(message){
      if(TRACE)console.log('tx',Date.now(),c.id?.slice(0,4),message.type);
      const payload=JSON.stringify(message);
      ws.send(payload);
      total.sent++;total.tx+=Buffer.byteLength(payload);
    },
    async expect(message,criterion=m=>m.type==='state'){
      c.send(message);
      return c.wait(criterion,message.type);
    },
    async deny(message){
      const reason=await c.expect(message,m=>m.type==='error');
      assert(reason.message.length);
      return reason;
    },
    async sync(test){
      if(test(c.state))return c.state;
      return c.wait(m=>m===c.state&&test(m),'state');
    },
    close(){
      if(ended)return;
      return new Promise(done=>{ws.once('close',done);ws.close();});
    }
  };
  return c;
}
async function enter(code,action){
  const c=open(code);
  await new Promise(resolve=>c.ws.once('open',resolve));
  c.send(action);
  await c.wait(m=>m.type==='session');
  await c.wait(m=>m.type==='state');
  return c;
}
const create=(course,limit,team=false)=>enter('new',{type:'create',pin,course,limit,team});
const join=(c,watch=false)=>enter(c.ticket.code,{type:'join',pin,watch});
const resume=t=>enter(t.code,{type:'resume',token:t.token});
const start=(host,players)=>Promise.all(players.map(async c=>{
  c.send({type:'ready',ready:true});
  await c.sync(s=>s.members.filter(p=>p.ready).length===players.length);
})).then(async()=>{
  host.send({type:'start'});
  for(const c of players)await c.sync(s=>!!s.game);
});
const mine=s=>s.turn?.seed!==undefined;
const settled=s=>!!s.game&&!s.turn;
const has=(n,round)=>s=>s.game?.turns.length===n&&s.game?.round===round;
const ack=index=>m=>m.type==='receipt'&&m.index===index;

async function deniedConnection(code,action){
  const c=open(code);
  await new Promise(resolve=>c.ws.once('open',resolve));
  await c.deny(action);
  await c.close();
}
async function rights(){
  const r=await fetch(base+root+'new');
  assert.equal(r.status,404);
  const ws=open('new','https://wrong.invalid').ws;
  const status=await new Promise(resolve=>ws.once('unexpected-response',(_,result)=>{resolve(result.statusCode);result.resume();}));
  ws.terminate();
  assert.equal(status,404);
  await deniedConnection('new',{type:'create',course:['bowling','darts'],limit:5,pin});
  await deniedConnection('new',{type:'create',course:['bowling','darts'],limit:2,team:true,pin});
  await deniedConnection('new',{type:'create',course:['bowling','bowling'],limit:4,pin});
  console.log('PASS private Origin, role and course bounds');
}

async function score(c,value,extra={}){
  const before=await c.sync(mine);
  const key=before.turn.key;
  const payload={type:'finish',key,score:value,...extra};
  c.send(payload);
  await c.sync(s=>s.turn?.key!==key);
  assert.equal(c.state.game.turns.length,before.game.turns.length+1);
  return payload;
}
async function next(host,id){
  const game=(await host.sync(settled)).game;
  host.send({type:'advance',match:game.seed,round:game.round,choice:id});
  await host.sync(s=>s.game?.round===game.round+1);
}
function command(id,seed,i){
  if(id==='bowling')return [(lane.layout(seed,i).right?1:-1)*[35,25,15][i],0,0,7400];
  if(id==='billiards'){
    const spec=pool.layout(seed,i);
    const cue=spec.positions[0];
    return pool.release(Math.atan2(cue.x-spec.contact.x,cue.z-spec.contact.z),.55);
  }
  return [600,4000,4000,0,0,0,0,0,0,0,''];
}
async function attempts(c,id,side,handoff=false){
  const rules={bowling:lane,billiards:pool,kyudo:range}[id];
  const s=await c.sync(mine);
  const {key,seed}=s.turn;
  let value=0;
  c.send({type:'feed',tag:'start',key});
  await side.wait(m=>m.type==='action'&&m.key===key&&m.tag==='start');
  await side.deny({type:'finish',key,score:0});
  await c.deny({type:'finish',key,score:0});
  await c.deny({type:'stroke',key,index:1,move:command(id,seed,1)});
  for(let index=0;index<rules.count;index++){
    const move=command(id,seed,index);
    const payload={type:'stroke',key,index,move};
    const expected=rules.resolve(seed,index,move).points;
    if(id==='kyudo'||index>0)await pause(id==='kyudo'?4250:240);
    const receipt=await c.expect(payload,ack(index));
    assert.equal(receipt.points,expected);
    value+=receipt.points;
    const relay=await side.wait(m=>m.type==='action'&&m.key===key&&m.index===index);
    assert.deepEqual(relay.move,move);
    assert.equal(relay.points,expected);
    if(index===0&&handoff){
      const token=c.ticket;
      await c.close();
      const previous=c.id;
      await side.sync(s=>s.members.find(p=>p.id===previous)?.online===false);
      c=await resume(token);
      assert.equal(c.id,previous);
      assert.deepEqual(c.state.turn.accepted,[{move,points:expected}]);
      assert.equal((await c.expect(payload,ack(index))).points,expected);
      const reason=await c.deny({...payload,move:[move[0]-1,...move.slice(1)]});
      assert.equal(reason.reply,'stroke');
    }
  }
  await c.deny({type:'finish',key,score:value+1});
  const message=await score(c,value);
  const count=c.state.game.turns.length;
  c.send(message);
  const duplicate=await c.wait(m=>m.type==='state'&&m.last?.key===key);
  assert.equal(duplicate.game.turns.length,count);
  assert.equal(duplicate.last.accepted.length,rules.count);
  assert.equal(duplicate.last.score,value);
  console.log('PASS',id,'operator / spectator accuracy, rejection and idempotence',value);
  return c;
}
async function suite(){
  await rights();
  let a=await create(['bowling','billiards','new-year-jump'],4,true);
  const {code}=a.ticket;
  await deniedConnection(code,{type:'join',pin:'8888'});
  const b=await join(a),c=await join(a),d=await join(a);
  const e=await join(a,true),f=await join(a,true),g=await join(a,true),h=await join(a,true);
  await deniedConnection(code,{type:'join',pin,watch:true});
  await deniedConnection(code,{type:'join',pin});
  await a.sync(s=>s.members.length===8);
  await d.deny({type:'start'});
  await g.deny({type:'ready',ready:true});
  await g.deny({type:'role',watch:false});
  await a.deny({type:'role',watch:true});
  f.send({type:'signal',index:2});
  await h.wait(m=>m.type==='signal'&&m.index===2);
  await f.deny({type:'signal',index:1});
  await h.deny({type:'transfer',id:g.id});
  await start(a,[a,b,c,d]);
  await e.sync(s=>!!s.game);
  await e.deny({type:'offer',id:b.id});
  a=await attempts(a,'bowling',e,true);
  assert.equal(a.state.host,b.id);
  assert.equal(a.state.last.score,3600);
  await score(b,null);await score(c,null);await score(d,null);
  const game=(await b.sync(settled)).game;
  const vote={type:'vote',match:game.seed,round:0,id:'billiards'};
  await h.deny(vote);
  await c.deny({...vote,id:'otoshidama-gacha'});
  await c.deny({...vote,match:game.seed+1});
  a.send(vote);
  await b.sync(s=>s.votes?.billiards===1);
  c.send({type:'offer',id:f.id});
  const proposal=(await f.sync(s=>!!s.offer)).offer;
  await g.deny({type:'answer',key:proposal.key,yes:true});
  f.send({type:'answer',key:proposal.key,yes:true});
  await c.sync(s=>s.members.find(p=>p.id===c.id).watch);
  await f.sync(s=>s.members.find(p=>p.id===f.id)?.name==='P3');
  assert.deepEqual(f.state.votes,{});
  await b.deny({type:'advance',round:0,choice:'otoshidama-gacha'});
  await b.deny({type:'advance',round:1,choice:'darts'});
  await next(b,'billiards');
  await attempts(b,'billiards',g);
  await score(f,null);await score(d,null);await score(a,null);
  await next(b,'new-year-jump');
  const first=(await f.sync(mine)).turn.seed;
  for(const user of [f,d,a,b]){
    const t=(await user.sync(mine)).turn;
    assert.equal(t.seed,first);
    assert.equal(t.layout,undefined);
    await score(user,null);
  }
  assert.equal(standings(b.state.game).decided,false);
  await next(b);
  for(const user of [d,a,b,f]){
    const t=(await user.sync(mine)).turn;
    assert.equal(t.layout,undefined);
    await score(user,null,user===d?{withdraw:true}:{});
  }
  const finished=standings((await b.sync(has(16,3))).game);
  assert(finished.decided&&finished.sprint);
  assert.equal(finished.players[3].retired,true);
  assert.deepEqual(finished.table.map(row=>row.rank),[1,1]);
  console.log('PASS 4+4, privacy, host succession, exchange, ballots, hidden clock, tied teams and sprint');
  b.send({type:'rematch',match:game.seed,course:['kyudo','darts'],team:false});
  await b.sync(s=>!s.game&&!s.team);
  await c.close();
  b.send({type:'transfer',id:a.id});
  await a.sync(s=>s.host===a.id);
  await start(a,[a,b,f,d]);
  await attempts(a,'kyudo',h);
  await score(b,null);await score(f,null);await score(d,null);
  await next(a);
  const t=(await b.sync(mine)).turn;
  const darts=[[30,51,0,-1.8],[0,14,.2,-2.41],[22,24,-.2,-2.3]];
  const clips=dartFilms(darts);
  const n=clips.reduce((sum,clip)=>sum+clip.score,0);
  await pause(550);
  await b.deny({type:'finish',key:t.key,score:n+1,moves:darts});
  await score(b,n,{moves:darts});
  assert.deepEqual(b.state.last.moves,darts);
  await score(f,null);await score(d,null);await score(a,null);
  await a.deny({type:'finish',key:t.key,score:n,moves:darts});
  a.send({type:'disband'});
  await h.wait(m=>m.type==='closed');
  console.log('PASS rematch, roster, dart verifier, stale result and disband');
}

async function expiry(){
  const a=await create(['bowling','darts'],2),b=await join(a);
  const watcher=await join(a,true);
  await start(a,[a,b]);
  const k=a.state.turn.key;
  await b.sync(mine);
  await a.deny({type:'finish',key:k,score:null});
  const s=await watcher.sync(settled);
  assert.equal(s.game.turns.length,2);
  assert(s.game.turns.every(t=>t.retired));
  assert(standings(s.game).decided);
  const fresh=await create(['billiards','bowling'],2),other=await join(fresh);
  await start(fresh,[fresh,other]);
  const {key,seed}=fresh.state.turn;
  for(let i=0;i<3;i++){
    if(i)await pause(180);
    await fresh.expect({type:'stroke',key,index:i,move:command('billiards',seed,i)},ack(i));
  }
  // No finish packet. The acknowledged three shots must survive timeout.
  await other.sync(mine);
  assert.equal(other.state.last.score,900);
  assert.equal(other.state.game.turns[0].retired,false);
  fresh.send({type:'disband'});
  await watcher.wait(m=>m.type==='closed');
  console.log('PASS accelerated workerd alarms, stale partial turn, completed ledger and idle');
}

for(const short of (process.env.GP_ALARM_ONLY?[true]:[false,true])){
  const mf=await local({short});
  try{
    base=(await mf.ready).origin;
    if(short)await expiry();
    else await suite();
  }finally{
    for(const ws of people)ws.terminate();
    await mf.dispose();
  }
}
console.log(total);
