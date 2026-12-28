// Multiple independent WebSockets, app protocol only. Do not run on a
// deployed URL. Every generated room is local to this workerd process.
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {setTimeout as wait} from 'node:timers/promises';
import {local} from './local.mjs';
import {version} from '../../../grand-prix/lobby-games.mjs';
import {Match} from '../quiz/match.js';
import {depart,step,make,target,record} from '../five-bomber/rail.js';
import {stages,tally,actor} from '../trick-shot/referee.mjs';
import {draw,RARITIES} from '../../../otoshidama-gacha/items.js';
import {randomSequence} from '../../../grand-prix/room-protocol.mjs';
const WS=createRequire(import.meta.url)('ws');
const clients=new Set();
const total={connections:0,sent:0,received:0,tx:0,rx:0,peak:0};
const pin='4382';

function connect(path,origin){
  const ws=new WS(origin.replace('http:','ws:')+'/dev/platform/grand-prix/rooms/'+path,{origin});
  const queue=[];
  let ended=0,signal;
  const c={
    ws,
    send(m){
      const payload=JSON.stringify(m);
      ws.send(payload);
      total.sent++;total.tx+=Buffer.byteLength(payload);
    },
    async read(test){
      let last;
      const end=Date.now()+14000;
      while(Date.now()<end){
        while(queue.length){
          const p=queue.shift();
          if(p instanceof Error)throw p;
          if(p.type==='session')c.ticket=p;
          if(p.type==='state'){
            c.state=p;
            c.slot=p.members.find(m=>m.id===p.you).slot;
            if(p.hall)assert(!JSON.stringify(p.hall.recent).match(/"(?:token|pin|member|name|code|seed|key|stamp|ticket)"/));
          }
          if(test(p))return p;
          if(p.type==='error'||p.type==='declined')throw Error(p.message||p.text);
          last=p.type;
        }
        if(ended)throw Error('closed '+ended);
        await new Promise(done=>{
          const timer=setTimeout(done,end-Date.now());
          signal=()=>{clearTimeout(timer);done();};
        });
      }
      throw Error('No '+test+' after '+last);
    },
    next:test=>c.read(m=>m.type==='state'&&test(m)),
    async deny(m){
      c.send(m);await c.read(p=>['error','declined'].includes(p.type));
    },
    async close(){
      if(!ended)await new Promise(done=>{ws.once('close',done);ws.close();});
    }
  };
  ws.on('message',raw=>{
    total.received++;total.rx+=raw.length;total.peak=Math.max(total.peak,raw.length);
    const m=JSON.parse(raw);
    if(m.type!=='session')assert(!/"(?:token|referee|pin|strokes|salt|conn|jumpSeed|pending|position|private)"\s*:/.test(raw));
    queue.push(m);signal?.();
  });
  ws.on('close',code=>{ended=code;clients.delete(c);signal?.();});
  ws.on('error',e=>{queue.push(e);signal?.();});
  total.connections++;clients.add(c);
  return c;
}
async function enter(origin,action,path='new'){
  const c=connect(path,origin);
  await new Promise(done=>c.ws.once('open',done));
  c.send({protocol:version,...action});
  await c.read(p=>p.type==='session');
  await c.next(m=>m.hall?.protocol===version);
  return c;
}
const players=async(origin,count=2)=>{
  const a=await enter(origin,{type:'create',course:['darts','gunman'],limit:count,pin});
  const list=[a];
  for(let i=1;i<count;i++)list.push(await enter(origin,{type:'join',pin},a.ticket.code));
  const watch=await enter(origin,{type:'join',pin,watch:true},a.ticket.code);
  const pack={list,watch,host:a,all:()=>[...list,watch],party:a.state.hall.party};
  await Promise.all(list.map(c=>c.next(s=>s.members.length===count+1)));
  return pack;
};
async function setup(pack,key,settings={}){
  const {host}=pack;
  const rev=host.state.hall.revision;
  host.send({type:'select',rev,key,...settings});
  await read(pack,m=>m.hall.selection.key===key&&m.hall.revision>rev);
  const seats=host.state.hall.selection.seats;
  const needed=pack.list.filter(c=>!seats||seats.includes(c.slot));
  const rev2=host.state.hall.revision;
  for(const p of needed)p.send({type:'ready',rev:rev2,ready:true});
  await read(pack,m=>m.members.filter(p=>p.ready).length===needed.length);
  host.send({type:'start',rev:rev2});
  await read(pack,m=>!!m.hall.table||!!m.hall.arena||!!m.game);
  assert(pack.all().every(c=>c.state.hall.party===pack.party));
}
function read(pack,condition){
  return Promise.all(pack.all().map(c=>c.next(condition)));
}
async function switchTest(origin){
  const pack=await players(origin,4);
  const [a,b,c,d]=pack.list;
  await b.deny({type:'select',key:'reversi',rev:0});
  await a.deny({type:'select',key:'unknown',rev:0});
  await setup(pack,'reversi');
  const table=s=>s.hall.table;
  const first=table(a.state);
  assert.deepEqual(first.slots,[a.slot,b.slot]);
  assert.deepEqual(a.state.participant.replay.moves,[]);
  const move={type:'contest',id:first.id,op:'move',seq:0,q:19};
  await pack.watch.deny(move);
  await c.deny(move);
  await b.deny(move);
  await a.deny({...move,q:0});
  a.send(move);
  const played=await read(pack,s=>table(s)?.state.match.index===1);
  for(const p of played)assert.equal(p.participant.delta.q,19);
  await a.deny(move);
  await a.deny({type:'select',key:'chess',rev:a.state.hall.revision});
  const ticket=b.ticket;
  await b.close();
  await a.next(m=>m.members.some(p=>p.slot===b.slot&&!p.online));
  const again=pack.list[1]=await enter(origin,{type:'resume',token:ticket.token},ticket.code);
  assert.equal(again.slot,b.slot);
  assert.deepEqual(again.state.participant.replay.moves,[19]);
  a.send({type:'transfer',id:c.state.you});
  await read(pack,m=>m.host===c.state.you);
  pack.host=c;
  again.send({...move,op:'draw',seq:1});
  await read(pack,m=>table(m)?.state.match.offer===2);
  a.send({...move,op:'draw',seq:1});
  await read(pack,m=>table(m)?.ended);
  const result=a.state.hall.recent[0];
  assert(result.complete);
  assert.equal(result.kind,'table');
  assert.deepEqual(result.players.map(p=>p.rank),[1,1]);
  assert.deepEqual(a.state.hall.totals.map(p=>[p.slot,p.games,p.wins,p.points]),[[a.slot,1,0,88],[b.slot,1,0,88]]);
  await setup(pack,'chess');
  assert.deepEqual(table(c.state).slots,[c.slot,d.slot]);
  for(const [i,q] of ['f2f3','e7e5','g2g4','d8h4'].entries()){
    const id=table(c.state).id;
    [c,d][i%2].send({type:'contest',op:'move',id,seq:i,q});
    await read(pack,s=>table(s)?.state.match.index===i+1);
  }
  assert.equal(table(a.state).state.match.win,2);
  assert.equal(a.state.hall.recent.length,1);
  assert.equal(a.state.hall.recent[0].games[0],'chess');
  assert.deepEqual(a.state.hall.totals.map(p=>p.points),[88,88,75,100]);
  for(const p of pack.all()){
    const s=p.state;
    assert.equal(s.hall.table.state.members.find(q=>q.id===s.participant.self).watch,![c,d].includes(p));
  }
  console.log('PASS Reversi > host change > chess, reconnect, watch, bench rotation and legal results');
  await setup(pack,'otoshidama-gacha');
  for(let i=0;i<4;i++){
    const actor=pack.list.find(p=>p.state.turn?.seed!==undefined);
    const {key,seed}=actor.state.turn;
    actor.send({type:'finish',key,score:RARITIES.indexOf(draw(randomSequence(seed)).rarity),moves:[]});
    await read(pack,s=>s.game?.turns.length===i+1);
  }
  if(!a.state.hall.recent.length){
    c.send({type:'advance',match:a.state.game.seed,round:0});
    await read(pack,s=>s.game?.round===1);
    while(c.state.turn){
      const actor=pack.list.find(p=>p.state.turn?.seed!==undefined),{key,seed}=actor.state.turn;
      const timer=2300+randomSequence(seed)()*2800;
      await wait(timer+250);
      actor.send({type:'finish',key,score:1500+100*actor.slot,moves:[]});
      const n=c.state.game.turns.length;
      await read(pack,s=>s.game?.turns.length>n);
    }
  }
  assert.equal(c.state.hall.recent[0].kind,'single');
  assert(c.state.hall.recent[0].complete);
  await setup(pack,'series',{team:true});
  assert(c.state.game.team);
  assert.equal(c.state.hall.recent.length,0);
  const x=await enter(origin,{type:'resume',token:a.ticket.token},a.ticket.code);
  assert.deepEqual(x.state.hall.recent.map(m=>m.games[0]),['otoshidama-gacha','reversi']);
  const guest=await enter(origin,{type:'join',pin,watch:true},a.ticket.code);
  assert.deepEqual(guest.state.hall.recent,[]);
  pack.list[0]=x;
  c.send({type:'disband'});
  await Promise.all(pack.all().map(c=>c.read(p=>p.type==='closed')));
  console.log('PASS four-seat single > same lobby GP team series');
}

async function partyTest(origin,key){
  const pack=await players(origin);
  const [a,b]=pack.list;
  await setup(pack,key);
  const state=m=>m.hall.arena;
  const {id,round:turn,game,mode}=state(a.state);
  assert.equal(state(a.state).status,'loading');
  const act=(op,fields={})=>({type:'contest',id,op,turn,...fields});
  await pack.watch.deny(act('loaded'));
  a.send(act('loaded'));b.send(act('loaded'));
  await read(pack,m=>state(m)?.status==='play');
  const {seed}=a.state.participant;
  assert(seed&&b.state.participant.seed===seed);
  assert.equal(pack.watch.state.participant.seed,undefined);
  await a.deny(act('post',{score:50}));
  let score,proof,commands=[];
  const coop=mode.endsWith('crew')||mode==='relay';
  if(game==='five-bomber'){
    let r=depart(make(mode,seed));
    while(!r.done)r=step(r,{n:r.n,k:0,a:target(r)});
    score=r.points;
    if(coop)commands=r.history.map((move,i)=>({index:i%2,move}));
    else proof=record(r);
  }else if(game==='trick-shot'){
    commands=Array.from({length:6},(_,n)=>({index:actor(n,2),
      move:{n,h:1,x:1,z:0,p:90,d:150,ax:120,ay:50,bx:-120,by:50}}));
    score=tally(stages(seed),2,commands).score;
  }else{
    const quiz=new Match(game,mode,seed);
    while(!quiz.done){
      const slot=quiz.rush?quiz.current.key:quiz.current.positions.findIndex((_,i)=>i!==quiz.current.key&&!quiz.used.includes(i));
      assert(quiz.answer(slot));
    }
    score=quiz.score;
    if(coop)commands=quiz.steps.map(({slot},ply)=>({index:ply%2,move:{slot,ply}}));
    else proof=quiz.steps.map(row=>row.slot);
  }
  const next=[0,0];
  for(const [i,{index,move}] of commands.entries()){
    const actor=pack.list[index];
    const packet=act('move',{move,seq:++next[index]});
    if(i===0)await b.deny(packet);
    actor.send(packet);
    const replies=await read(pack,m=>state(m)?.steps===i+1);
    assert.deepEqual(replies[0].participant.steps.at(-1).move,move);
    assert.equal(replies.at(-1).participant.steps,undefined);
    if(i===0){
      actor.send(packet);
      const echo=await actor.next(m=>state(m)?.steps===1);
      assert.equal(echo.participant.cursor,0);
      assert.equal(echo.participant.steps.length,1);
      const token=b.ticket.token;
      await b.close();
      const again=pack.list[1]=await enter(origin,{type:'resume',token},b.ticket.code);
      assert.equal(again.slot,b.slot);
      assert.deepEqual(again.state.participant.steps[0].move,move);
    }
  }
  const result=act('post',{score,proof});
  if(!coop)await a.deny({...result,score:score-1});
  for(const c of pack.list)c.send(result);
  await read(pack,m=>state(m)?.status==='results');
  for(const c of pack.all()){
    const [result]=c.state.hall.recent;
    assert.equal(result.id,id);
    assert(result.complete);
    assert.equal(result.kind,coop?'coop':'match');
    assert.deepEqual(result.players.map(p=>p.score),[score,score]);
  }
  a.send(result);
  const done=await a.next(m=>state(m)?.status==='results');
  assert.equal(done.hall.recent.length,1);
  assert.deepEqual(done.hall.totals.map(p=>[p.games,p.points,p.coops]),Array(2).fill(coop?[0,0,1]:[1,88,0]));
  a.send({type:'disband'});
  await Promise.all(pack.all().map(c=>c.read(p=>p.type==='closed')));
  console.log('PASS',key,'commands',commands.length,'both results',score);
}

function shorten(script){
  for(const [needle,replacement] of [
    ['var grace = 9e4;','var grace = 1000;'],
    ['var grace2 = 9e4;','var grace2 = 1000;'],
    ['var prepareTime = 18e4;','var prepareTime = 2400;'],
    ['var playTime = 12 * 6e4;','var playTime = 3000;'],
    ['var idle = 15 * 6e4;','var idle = 9000;']
  ]){
    assert.equal(script.split(needle).length,2,needle);
    script=script.replace(needle,replacement);
  }
  return script;
}
async function deadlines(origin){
  {
    const pack=await players(origin),[a,b]=pack.list;
    await setup(pack,'reversi');
    a.send({type:'contest',op:'move',seq:0,q:19,id:a.state.hall.table.id});
    await read(pack,m=>m.hall.table?.state.match.index===1);
    const token=a.ticket.token;
    const start=Date.now();
    a.ws.terminate();
    const closed=await b.next(m=>m.hall.table?.ended);
    console.log('Offline alarm ms',Date.now()-start,'age',Date.now()-closed.server);
    assert.equal(closed.host,b.state.you);
    assert.equal(closed.hall.table.state.match.reason,'offline');
    assert.equal(closed.hall.recent[0].complete,false);
    assert.equal(closed.hall.totals,undefined);
    const fresh=await enter(origin,{type:'resume',token},a.ticket.code);
    assert.equal(fresh.slot,a.slot);
    assert.equal(fresh.state.hall.recent.length,1);
    assert.deepEqual(fresh.state.participant.replay.moves,[19]);
    b.send({type:'disband'});
    await fresh.read(m=>m.type==='closed');
  }
  for(const reason of ['loading','timeout','disconnect','quit']){
    const pack=await players(origin),[a,b]=pack.list;
    const coop=reason!=='quit';
    await setup(pack,coop?'choice-ten/relay':'choice-ten/duel');
    const {id,round:turn}=a.state.hall.arena;
    const command=op=>({type:'contest',op,id,turn});
    a.send(command('loaded'));
    if(reason!=='loading'){
      b.send(command('loaded'));
      await read(pack,s=>s.hall.arena?.status==='play');
    }
    if(reason==='disconnect')b.ws.terminate();
    if(reason==='quit'){
      b.send(command('quit'));
      await read(pack,m=>m.hall.arena?.players[1].out);
      await a.deny({type:'leave'});
      b.send({type:'leave'});
      await a.next(m=>!m.members.some(p=>p.slot===b.slot));
    }
    const state=await a.next(m=>m.hall.arena?.status==='results');
    assert(!state.hall.recent[0].complete&&!state.hall.totals);
    assert.equal(state.hall.recent[0].id,id);
    const spectator=await pack.watch.next(m=>m.hall.arena?.status==='results');
    assert(!spectator.participant.steps&&!spectator.participant.seed);
    const rev=state.hall.revision;
    a.send({type:'select',rev,key:'chess'});
    await a.next(m=>m.hall.selection.key==='chess');
    await a.deny({type:'select',rev,key:'shogi'});
    await a.deny(command('loaded'));
    if(reason==='quit'){
      const replacement=await enter(origin,{type:'join',pin},a.ticket.code);
      assert(replacement.slot>b.slot&&!replacement.state.hall.recent.length);
      await replacement.read(m=>m.type==='closed'); // true idle alarm
    }else{
      a.send({type:'disband'});
    }
    await pack.watch.read(m=>m.type==='closed');
    console.log('PASS',reason,'incomplete, no spare points, no spectator moves, stale selection denied');
  }
}
const mf=await local(process.argv[2],process.argv[3]==='guards'?shorten:undefined);
const origin=(await mf.ready).origin;
try{
  const target=process.argv[3];
  if(target==='guards')await deadlines(origin);
  if(target==='tour')await (await import('./test-tour.mjs')).tour(origin,{players,setup,read});
  if(target==='boards')await (await import('./test-tables.mjs')).boards(origin,{players,setup,read,source:process.argv[2]});
  if(!target||target==='switch')await switchTest(origin);
  for(const key of ['choice-ten/duel','choice-ten/relay','dobon-quiz/duel','dobon-quiz/relay',
      'five-bomber/rail-race','five-bomber/rail-crew','trick-shot/studio-crew']){
    if(!target||target==='parties'||target===key)await partyTest(origin,key);
  }
  console.log('Loopback transport',total);
}finally{
  await Promise.all([...clients].map(c=>c.close()));
  await mf.dispose();
}
