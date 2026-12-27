// NODE_PATH=... node ops/next/table-room/test-network.mjs PRIVATE_REFRESH_MAP
// Actual workerd and SQLite DOs on loopback. No account credentials.
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {local} from './local.mjs';
import {root,protocol,names} from './common.js';
import {completed} from '../table-labs/test-lines.js';
import {openRules} from '../table-labs/library.js';
const WS=createRequire(import.meta.url)('ws');
const fixture=JSON.parse(readFileSync(process.argv[2],'utf8'));
const reversi=await import('data:text/javascript;base64,'+Buffer.from(fixture['reversi/rules.js']).toString('base64'));
const token=()=>randomBytes(16).toString('hex');
const threads=Math.max(1,Math.trunc(Number(process.env.PARALLEL)||1));
if(process.env.METER==='1'&&(threads!==1||process.env.CONTROLS!=='0')){
  throw Error('Capture METER=1 with CONTROLS=0 and PARALLEL=1 only');
}
const mf=await local(fixture);
const origin=(await mf.ready).origin;
const count={http:0,upgrade:0,tx:0,rx:0,sent:0,received:0};
const opened=new Set();
const pin='156728';
const pause=Number(process.env.MOVE_MS||185);

async function ticket(fields,refer=origin) {
  count.http++;
  const res=await fetch(origin+root+'ticket',{method:'POST',headers:{Origin:refer,'Content-Type':'application/json'},body:JSON.stringify(fields)});
  return res.json();
}
function socket(grant){
  count.upgrade++;
  const ws=new WS(origin.replace('http:','ws:')+root+grant.code,[protocol,'tt.'+grant.ticket],{origin});
  opened.add(ws);
  const stream=[],waiters=new Set();
  let ended=false;
  const pop=()=>{
    const p=stream.shift();
    if(p?.failure)throw p.failure;
    return p;
  };
  const client={
    send(cmd){
      if(process.env.TRACE)console.log('tx',client.id,cmd.type,cmd.seq);
      const text=JSON.stringify(cmd);
      count.tx++;count.sent+=Buffer.byteLength(text);
      ws.send(text);
    },
    async take(condition=()=>true){
      const stop=Date.now()+(Number(process.env.WAIT_MS)||40000);
      while(true){
        while(stream.length){
          const p=pop();
          if(process.env.TRACE)console.log('rx',p.self,p.error||p.type,p.room?.match?.index,p.room?.match?.rating?.status);
          if(p.type==='state'){
            client.room=p.room;client.id=p.self;
            const raw=JSON.stringify(p);
            assert.ok(!/\b(?:key|conn|pin|rank|stamp|pending|tags|position)\b":/.test(raw));
            assert.ok(!raw.includes(grant.ticket));
          }
          if(condition(p))return p;
          if(p.type==='error')throw Error('action error '+p.error);
        }
        if(ended||Date.now()>=stop)throw Error('socket '+ended+' ended or timed out at '+client.room?.game+'/'+client.room?.match?.index);
        await new Promise(resolve=>{
          const wake=()=>{clearTimeout(timer);waiters.delete(wake);resolve();};
          const timer=setTimeout(wake,stop-Date.now());
          waiters.add(wake);
        });
      }
    },
    async ask(cmd,condition){
      client.send(cmd);
      return client.take(condition);
    },
    async deny(cmd,expected){
      const p=await client.ask(cmd,p=>p.type==='error');
      assert.equal(p.error,expected);
    },
    state(condition){
      return client.take(p=>p.type==='state'&&(!condition||condition(p.room)));
    },
    async leave(){
      if(ended)return;
      await new Promise(resolve=>{ws.once('close',resolve);ws.close();});
    },
    ws
  };
  const trigger=()=>waiters.forEach(fn=>fn());
  ws.on('message',data=>{count.received+=data.length;count.rx++;stream.push(JSON.parse(data));trigger();});
  ws.on('error',e=>{stream.push({failure:e});trigger();});
  ws.on('close',code=>{ended=code;opened.delete(ws);trigger();});
  return client;
}

async function enter(fields){
  const grant=await ticket(fields);
  assert.ok(!grant.error,grant.error);
  const c=socket(grant);
  const packet=await c.state();
  assert.equal(c.ws.protocol,protocol);
  return {c,grant,packet};
}
const people=(n)=>r=>r.members.length===n;
const readyStates=r=>r.members.filter(p=>p.ready).length===2;
const command=(c,type,data)=>({type,epoch:c.room.epoch,...data});
const move=(c,q)=>({type:'move',id:c.room.match.id,seq:c.room.match.index,q});
async function start(a,b){
  a.send(command(a,'ready',{value:true}));
  b.send(command(b,'ready',{value:true}));
  await Promise.all([a.state(readyStates),b.state(readyStates)]);
  a.send(command(a,'start'));
  const active=r=>r.match?.win===null;
  await Promise.all([a.state(active),b.state(active)]);
}

function reversiLine(){
  let b=reversi.initial(),side=1,a=[];
  while(side){
    const m=reversi.legal(b,side)[0];
    a.push(m.i);b=reversi.move(b,m,side);
    side=reversi.legal(b,-side).length?-side:reversi.legal(b,side).length?side:0;
  }
  return a;
}
const samples={
  reversi:reversiLine(),shogi:['7g7f','5a5b','8h3c','4a5a','3c5a','3a3b','G*4b'],
  chess:['f2f3','e7e5','g2g4','d8h4'],go:[29,30,21,60,31,59,39,-1,-1],
  gomoku:[112,127,113,128,114,129,115,130,116],
  'connect-four':[38,37,31,30,24,23,17],'cube-four':[0,2,21,7,42,22,63],
  checkers:completed.checkers,'kingdom-wars':completed.kingdom,
  'diamond-game':completed.diamond,'labyrinth-duel':completed.labyrinth,
  'marble-push':completed.marble,'gravity-balance':completed.gravity,
  'balance-tower':[1,0,3]
};

async function gameFlow(game){
  const before={...count},time=Date.now(),options={restricted:true,timed:true};
  const base={game,pin,token:token(),rank:token()};
  const {c:a,grant}=await enter({...base,action:'create',watchers:true,options});
  const code=grant.code;
  const other={code,pin,game,token:token(),rank:token()};
  let {c:b}=await enter({...other,action:'join'});
  await a.state(people(2));
  const {c:w}=await enter({code,pin,game,action:'watch',token:token()});
  await Promise.all([a.state(people(3)),b.state(people(3))]);
  await start(a,b);
  await w.state(r=>r.match?.win===null);
  assert.equal(a.room.match.rated,true);
  await b.deny(move(b,-4),'turn');
  await a.deny(move(a,{score:99}),'illegal');
  await w.deny(move(w,3),'seat');
  const model=['shogi','reversi'].includes(game)?null:await openRules(game);
  let tracker=model?.initial(a.room.match.options);
  const line=samples[game],trace=[];
  while(a.room.match.win===null){
    const seq=trace.length;
    assert.ok(seq<(line?.length??1200));
    const actor=a.room.match.turn===1?a:b;
    let q=line?.[seq];
    if(game==='backgammon'){
      if(!tracker.dice.length){
        if(!seq)await actor.deny(move(actor,[0,6,6]),'illegal');
        q='roll';
      }else q=model.actions(tracker)[0];
    }
    const cmd=move(actor,q);
    actor.send(cmd);
    const changed=r=>r.match?.index===seq+1;
    const responses=await Promise.all([a.state(changed),b.state(changed),w.state(changed)]);
    assert.deepEqual(responses[1].delta,responses[0].delta);
    assert.deepEqual(responses[2].delta,responses[0].delta);
    const delta=responses[0].delta;
    trace.push(delta.q);
    if(game==='balance-tower'){
      assert.equal(delta.q[0],q);
      assert.ok(delta.frame.length>500);
    }else if(q!=='roll')assert.deepEqual(delta.q,q);
    if(model){
      tracker=model.play(tracker,delta.q);
      assert.ok(tracker);
      if(delta.frame)tracker.frame=delta.frame;
      assert.equal(a.room.match.turn,tracker.turn);
      assert.equal(a.room.match.win,tracker.win);
    }
    if(seq===0){
      await actor.deny(cmd,'stale');
      await b.leave();
      await a.state(r=>r.members[1]?.away!=null);
      await w.state(r=>r.members[1]?.away!=null);
      const res=await enter({...other,action:'resume'});
      b=res.c;
      assert.deepEqual(res.packet.replay.moves,trace);
      if(game==='balance-tower')assert.equal(res.packet.replay.frames[0],delta.frame);
      await Promise.all([a.state(r=>r.members[1]?.away===null),w.state(r=>r.members[1]?.away===null)]);
    }
    if(trace.length>6)await delay(pause);
  }
  if(line)assert.equal(trace.length,line.length);
  const ready=r=>r.match?.rating?.status==='ok';
  await Promise.all([a.state(ready),b.state(ready),w.state(ready)]);
  const till=a.room.match;
  assert.equal(till.reason,'finish');
  assert.deepEqual(till.rating.games,[1,1]);
  assert.equal(till.rating.after[0]+till.rating.after[1],2400);
  assert.equal(till.rating.after[0],till.win===1?1216:till.win===2?1184:1200);
  assert.deepEqual(a.room.plan,[1,0]);
  assert.equal(a.room.members[2].games,0);
  a.send(command(a,'close'));
  await Promise.all([a.leave(),b.leave(),w.leave()]);
  // Concurrent games share a meter, so only print deltas for serial runs.
  const delta=threads===1?Object.fromEntries(Object.keys(count).map(k=>[k,count[k]-before[k]])):null;
  console.log('PASS workerd',game,trace.length,'winner',till.win,'ms',Date.now()-time,JSON.stringify(delta));
}

async function controls(){
  const base={game:'reversi',token:token(),pin,rank:token()};
  const create={...base,action:'create',capacity:3,watchers:true};
  assert.equal((await ticket(create,'https://example.invalid')).error,'forbidden');
  assert.equal((await ticket({...create,pin:'42'})).error,'bad');
  assert.equal((await ticket({...create,game:'not-a-game'})).error,'bad');
  assert.equal((await ticket({...create,token:'x'.repeat(801)})).error,'size');
  const {c:a,grant}=await enter(create);
  const code=grant.code;
  const replay=socket(grant);
  await assert.rejects(replay.state(),/403/);
  const join={game:'reversi',pin,code,token:token(),action:'join'};
  assert.equal((await ticket({...join,pin:'0000'})).error,'missing');
  assert.equal((await ticket({...join,game:'go'})).game,'reversi');
  assert.equal((await ticket({...join,rank:base.rank})).error,'duplicateRank');
  const {c:b}=await enter(join);
  await a.state(people(2));
  const third={...join,token:token()};
  const {c:c}=await enter(third);
  await Promise.all([a.state(people(3)),b.state(people(3))]);
  await b.deny(command(b,'host',{to:b.id}),'host');
  await c.deny(command(c,'ready',{value:true}),'seat');
  await a.deny(command(a,'start'),'ready');
  assert.equal((await ticket({...join,token:token()})).error,'full');
  await start(a,b);
  assert.equal(a.room.match.rated,false);
  await c.state(r=>r.match?.win===null);
  await a.deny(command(a,'close'),'active');
  a.send({type:'chat',id:3});
  for(const p of [a,b,c])assert.equal((await p.take(p=>p.type==='chat')).id,3);
  await a.deny({type:'chat',id:4},'slow');
  a.send({...move(a),type:'draw'});
  await Promise.all([a,b,c].map(p=>p.state(r=>r.match?.offer===1)));
  b.send({...move(b),type:'draw'});
  await Promise.all([a,b,c].map(p=>p.state(r=>r.match?.win===0)));
  assert.deepEqual(a.room.plan,[2,1]);
  a.send(command(a,'host',{to:b.id}));
  await Promise.all([a,b,c].map(p=>p.state(r=>r.host===1)));
  b.send(command(b,'setup',{game:'shogi',seats:[2,1],options:{timed:true}}));
  await Promise.all([a,b,c].map(p=>p.state(r=>r.game==='shogi')));
  assert.ok(a.room.members.every(m=>!m.here));
  const rejoin=async payload=>(await enter({...payload,code,action:'resume',game:'shogi'})).c;
  const d=await rejoin(base),e=await rejoin(join),f=await rejoin(third);
  const arrived=r=>r.members.every(m=>m.here);
  await Promise.all([d.state(arrived),e.state(arrived)]);
  assert.equal(e.room.host,e.id);
  assert.equal(f.room.members[0].points,1);
  await start(e,f);
  assert.ok(f.room.match.deadline);
  f.send(move(f,'7g7f'));
  await Promise.all([d,e,f].map(p=>p.state(r=>r.match?.index===1)));
  e.send({...move(e),type:'resign'});
  await Promise.all([d,e,f].map(p=>p.state(r=>r.match?.win===1)));
  assert.equal(f.room.members.find(m=>m.id===2).points,3);
  e.send(command(e,'leave'));
  await Promise.all([d,f].map(p=>p.state(r=>r.members.length===2)));
  assert.equal(f.room.host,0);
  d.send(command(d,'close'));
  await Promise.all([d.leave(),e.leave(),f.leave()]);
  console.log('PASS origin / malformed / one-use / PIN / guest uniqueness / seat limit / consent / draw / bench / host / stamp / preserve party on game change / resign / leave');
}

try{
  if(process.env.CONTROLS!=='0')await controls();
  const slugs=process.env.GAMES?.split(',')||Object.keys(names);
  for(let i=0;i<slugs.length;i+=threads)await Promise.all(slugs.slice(i,i+threads).map(gameFlow));
  console.log('PASS wire totals',JSON.stringify(count));
}finally{
  for(const ws of opened)ws.terminate();
  await mf.dispose();
}
