import {testParade} from './medal-test.mjs';
import {testMolds} from './steel-test.mjs';
import {testWharf} from './wharf-test.mjs';
import {testStudio} from './studio-test.mjs';
import {testClock} from './croon-test.mjs';
import {testRail} from './rail-test.mjs';
import {testSky} from './sky-test.mjs';
import {best,market,monthSeed} from '../otoshidama-gacha/parcel.js';
import CrystalGame from '../../../crystal-pop/engine.js';
import {expedition,stage} from '../crystal-pop/expedition.js';
import {contestMonth} from '../new-year-jump/solstice.js';
import {cadence} from '../gunman/duel.js';
import {createLocal} from './local.mjs';
import {rule,standings,validScore,month} from './rules.mjs';
import assert from 'node:assert/strict';

const mf=createLocal();
const game='bowling',mode='hundred',a='a'.repeat(32),b='b'.repeat(32),c='c'.repeat(32);
const origin='http://127.0.0.1';
const base=origin+'/dev/platform/next/';
const post=(token,score,action='submit',rest={})=>mf.dispatchFetch(base+'league',{
  method:'POST',headers:{'Content-Type':'application/json',Origin:origin},
  body:JSON.stringify({token,game,mode,score,action,...rest})});
const get=async(...args)=>{
  const response=await post(...args);
  assert.equal(response.status,200);
  const value=await response.json();
  assert(!JSON.stringify(value).includes(a));
  return value;
};
async function member(token,code='new',pin='',options={}){
  const response=await mf.dispatchFetch(base+'rooms/'+code,{headers:{Origin:origin,Upgrade:'websocket'}});
  assert.equal(response.status,101);
  const ws=response.webSocket;
  const list=[];
  ws.addEventListener('message',event=>list.push(JSON.parse(event.data)));
  ws.accept();
  function send(type,body={}){ws.send(JSON.stringify({type,...body}));}
  async function read(test){
    const end=Date.now()+3000;
    while(Date.now()<end){
      if(list.length){
        const row=list.shift();
        if(test(row))return row;
      } else await new Promise(r=>setTimeout(r,10));
    }
    throw Error('Timed out: '+test.toString());
  }
  send('enter',{token,game,mode,limit:4,pin,...options});
  return {send,read,ws};
}
try{
  await mf.ready;
  assert.equal(month(Date.parse('2027-01-31T15:00:00Z')).key,'2027-02');
  assert.equal(month(Date.parse('2026-12-31T15:00:00Z'),true).key,'2026-12');
  const r=rule('darts','club-team');
  assert(!validScore(r,1441));
  const teams=standings([120,130,15,5].map((score,index)=>({index,score})),r);
  assert(teams.every(x=>x.teamScore===135&&x.teamRank===1));
  assert.equal((await mf.dispatchFetch(base+'league')).status,403);
  assert.equal((await post('bad',1)).status,422);
  assert.equal((await post(a,101)).status,422);
  assert.equal((await post(a,75,'submit',{last:true})).status,422);
  assert.equal((await get(a,null,'view')).total,0);
  assert((await get(a,72)).improved);
  assert(!(await get(a,72)).improved);
  assert.equal((await get(a,69)).mine.score,72);
  await get(b,76);await get(c,76);
  const res=await get(a,null,'view');
  assert.deepEqual(res.top.map(p=>p.rank),[1,1,3]);
  assert.equal(res.mine.best,1);
  assert.equal(res.mine.goal,5);
  assert.equal((await get(a,null,'view',{last:true})).total,0);
  assert.equal((await get(a,null,'view',{mode:'tour'})).total,0);
  assert.equal((await get(a,null,'withdraw')).total,2);
  assert.equal((await get(a,null,'view')).mine,undefined);
  console.log('league: month boundaries, rules, privacy, best, ties, target, withdraw PASS');
  {
    const legacy={game:'bowling',mode:'standard',proof:[...Array.from({length:9},()=>[10]),[10,10,10]]};
    assert.equal((await post(a,299,'submit',legacy)).status,422);
    assert((await get(a,300,'submit',legacy)).improved);
    assert.equal((await post(a,300,'submit',{...legacy,proof:[[11],...legacy.proof.slice(1)]})).status,422);
    const deck=[0,0,0,0,0,1,1,1,2,3];
    const proof=deck.map(x=>[x,130,4]);
    const score=deck.reduce((s,n,i)=>s+(630+(i+1)*30)*(n+1),0);
    for(const mode of ['normal','hard']){
      const hr={game:'homerun-impact',mode,proof};
      assert.equal((await post(a,score+1,'submit',hr)).status,422);
      assert.equal((await post(a,score,'submit',{...hr,proof:proof.slice(1)})).status,422);
      assert((await get(a,score,'submit',hr)).improved);
    }
    console.log('legacy ranked bowling and 2 fixed batting rules reject wrong scores and deck PASS');
  }
  {
    const game='new-year-jump',mode='midnights',proof={month:contestMonth(Date.now()),taps:[-200,-300,-400]};
    const result={game,mode,proof};
    assert.equal((await post(a,2450,'submit',result)).status,422);
    assert.equal((await post(a,2400,'submit',{game,mode})).status,422);
    assert.equal((await post(a,2400,'submit',{game,mode,proof:{...proof,month:proof.month-1}})).status,422);
    assert((await get(a,2400,'submit',result)).improved);
    const first=await member(a,'new','',{game,mode:'bell'});
    const {code}=await first.read(m=>m.type==='state');
    const peer=await member(b,code,'',{game,mode:'bell'});
    await peer.read(m=>m.type==='state');
    first.send('sync',{probe:1});
    assert((await first.read(m=>m.type==='synced')).at<=Date.now()+1000);
    for(const p of [first,peer])p.send('ready',{ready:true});
    await first.read(m=>m.type==='state'&&m.players.every(p=>p.ready));
    first.send('start');
    const match=await first.read(m=>m.status==='play'),remote=await peer.read(m=>m.status==='play');
    assert(match.target>Date.now()+9000&&match.target===remote.target&&!match.leaps);
    first.send('post',{turn:match.turn,score:1000,proof:{tap:-300}});
    assert((await first.read(m=>m.type==='error')).text);
    first.send('close');
    console.log('New Year Jump proof validation, shared target, time probe and early posting PASS');
  }
  const x=await member(a,'new','0527');
  const start=await x.read(m=>m.type==='state');
  const {code}=start;
  assert.equal(start.index,0);
  assert(!JSON.stringify(start).includes('token'));
  const bad=await member(b,code,'3434');
  assert.match((await bad.read(m=>m.type==='error')).text,/暗証/);
  const y=await member(b,code,'0527');
  assert.equal((await y.read(m=>m.type==='state')).index,1);
  x.send('ready',{ready:true});x.send('start');
  await x.read(m=>m.type==='error');
  y.send('ready',{ready:true});
  await x.read(m=>m.players?.length===2&&m.players.every(p=>p.ready));
  x.send('start');
  const go=await y.read(m=>m.status==='play');
  assert.equal(go.seed,1);const turn=go.turn;
  x.send('post',{turn,score:1000});
  await x.read(m=>m.type==='error');
  x.send('post',{turn,score:72});
  await y.read(m=>m.players?.[0].score===72);
  x.ws.close(1000);
  await y.read(m=>m.host===1);
  const back=await member(a,code);
  const reconnect=await back.read(m=>m.status==='play');
  assert.equal(reconnect.players[0].score,72);
  back.send('post',{turn,score:72});
  await back.read(m=>m.status==='play');
  back.send('post',{turn,score:99});
  await back.read(m=>m.type==='error');
  y.send('post',{turn,score:77});
  const end=await back.read(m=>m.status==='results');
  assert.equal(end.ranks[0].index,1);
  y.send('again');
  await back.read(m=>m.status==='wait');
  y.send('close');
  console.log('rooms: pin, ready, shared start, invalid score, host transfer, recovery, replay protection, results and rematch PASS');
  const Engine=expedition(CrystalGame);
  for(const mode of ['relay','duel']){
    const info={game:'crystal-pop',mode};
    const A=await member(a,'new','',info);
    const first=await A.read(m=>m.type==='state');
    const B=await member(b,first.code,'',info);
    await B.read(m=>m.type==='state');
    for(const p of [A,B])p.send('ready',{ready:true});
    await A.read(m=>m.players?.length===2&&m.players.every(p=>p.ready));
    A.send('start');
    const {seed,turn}=await A.read(m=>m.status==='play');
    const g=new Engine(stage(mode==='duel'?20:25*(1+seed%12),seed,mode));
    A.send('post',{turn,score:8});
    await A.read(m=>m.type==='error');
    if(mode==='relay'){
      for(const [who,move] of [[B,{a:0,b:1,ply:0}],[A,{a:0,b:7,ply:0}],[A,{a:0,b:1,ply:9}]]){
        who.send('move',{turn,seq:1,move});
        await who.read(m=>m.type==='error');
      }
    }
    while(!g.dead){
      const [i,j]=g.possible(),ply=g.actions.length;
      if(mode==='relay'){
        const seat=ply%2?B:A;
        seat.send('move',{turn,seq:Math.floor(ply/2)+1,move:{a:i,b:j,ply}});
        const packet=await seat.read(m=>m.type==='move'&&m.move.ply===ply);
        assert.equal(packet.index,ply%2);
      }
      assert(await g.play(i,j));
    }
    const proof=mode==='duel'?g.actions:undefined;
    A.send('post',{turn,score:g.score+1,proof});
    await A.read(m=>m.type==='error');
    for(const who of [A,B])who.send('post',{turn,score:g.score,proof});
    const done=await A.read(m=>m.status==='results');
    assert(done.ranks.every(p=>p.rank===1&&p.score===g.score));
    A.send('close');
    console.log('crystal-pop',mode,'recomputed',g.actions.length,'moves, rejected invalid scores, tie PASS');
  }
  {
    const alt='https://asobiroom-test.aza106302.workers.dev';
    const gateway='https://next-arena.invalid/dev/platform/next/';
    const headers={Origin:alt,Upgrade:'websocket'};
    assert.equal((await mf.dispatchFetch(gateway+'rooms/pair',{headers})).status,403);
    assert.equal((await mf.dispatchFetch(gateway+'league',{method:'POST',headers:{Origin:alt}})).status,403);
    for(const game of ['gunman','sector-01','sector-11']){
      const {webSocket:ws}=await mf.dispatchFetch(gateway+'rooms/new',{headers});
      const ack=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('Service gate timeout')),3000);
        ws.addEventListener('message',e=>{clearTimeout(timer);resolve(JSON.parse(e.data).game);});
        ws.addEventListener('close',()=>{clearTimeout(timer);resolve('rejected');});
        ws.accept();
      });
      ws.send(JSON.stringify({type:'enter',token:a,pin:'',game,mode:game==='gunman'?'quickdraw':'monitor',limit:2}));
      assert.equal(await ack,game==='sector-11'?game:'rejected');
      ws.close();
    }
    console.log('separate Sector 11 origin and room gate PASS');
  }
  {
    const g={game:'gunman',mode:'quickdraw'};
    const pair=async()=>{
      const resp=await mf.dispatchFetch(base+'rooms/pair',{headers:{Origin:origin,Upgrade:'websocket'}});
      assert.equal(resp.status,101);
      const ws=resp.webSocket;
      const found=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('Pair timeout')),5000);
        ws.addEventListener('message',e=>{clearTimeout(timer);resolve(JSON.parse(e.data));});
        ws.accept();
      });
      ws.send(JSON.stringify(g));
      return found;
    };
    const seats=await Promise.all([pair(),pair()]);
    const {code}=seats[0];
    assert.equal(code,seats[1].code);
    assert.notEqual(seats[0].seat,seats[1].seat);
    const foreign=await member(a,code,'',g);
    await foreign.read(m=>m.type==='error');
    const peers=await Promise.all(seats.map(s=>member(s.seat,code,'',g)));
    let first;
    for(const p of peers){
      const state=await p.read(m=>m.type==='state');
      if(!state.index)first=p;
      p.send('ready',{ready:true});
    }
    const second=peers.find(q=>q!==first);
    const other=peers.indexOf(second);
    await first.read(m=>m.players?.every(p=>p.ready));
    first.send('start');
    const {turn,seed}=await first.read(m=>m.status==='play');
    let b=second;
    first.send('post',{turn,score:1});
    await first.read(m=>m.type==='error');
    for(let round=0;round<2;round++){
      const seq=2*round+1;
      const send=(p,ms=0,n=seq)=>p.send('move',{turn,move:{round,ms},seq:n});
      for(const p of [first,b])send(p);
      for(const p of [first,b])for(let i=0;i<2;i++)await p.read(m=>m.type==='move'&&m.seq===seq);
      send(first,120,seq+1);
      await first.read(m=>m.type==='error');
      send(b,-1,seq+1);
      await b.read(m=>m.type==='move'&&m.seq===seq+1);
      send(b,-1,seq+1);
      await b.read(m=>m.type==='ack');
      first.send('stamp',{stamp:0});
      const response=await first.read(m=>m.type==='stamp'||m.type==='move');
      assert.equal(response.type,'stamp');
      if(round===0){
        b=await member(seats[other].seat,code,'',g);
        await b.read(m=>m.move?.ms===-1&&m.index===1);
      }
      await new Promise(r=>setTimeout(r,cadence(seed,round,2).delay+150));
      send(first,123,seq+1);
      assert.equal((await first.read(m=>m.type==='move'&&m.index===1)).move.ms,-1);
      for(const p of [first,b])assert.equal((await p.read(m=>m.type==='move'&&m.index===0)).move.ms,123);
    }
    b.send('post',{turn,score:1});await b.read(m=>m.type==='error');
    first.send('post',{turn,score:2});b.send('post',{turn,score:0});
    assert.deepEqual((await first.read(m=>m.status==='results')).ranks.map(p=>p.score),[2,0]);
    first.send('close');
    console.log('random reserved seats, early report & duplicate rejected, first shot withheld, reconnect, fair tally PASS');
  }
  for(const game of ['sector-01','sector-11']){
    const setup={game,mode:'monitor',limit:2};
    const host=await member(a,'new','',setup);
    const {code}=await host.read(m=>m.type==='state');
    const partner=await member(b,code,'',setup);
    await partner.read(m=>m.type==='state');
    for(const seat of [host,partner])seat.send('ready',{ready:true});
    await host.read(m=>m.players?.length===2&&m.players.every(p=>p.ready));
    host.send('start');
    const {turn}=await host.read(m=>m.status==='play');
    host.send('move',{turn,seq:91,move:{n:1,x:8}});
    const old=await partner.read(m=>m.type==='move');
    const live=await member(a,code,'',setup);
    assert((await live.read(m=>m.status==='play')).resumed);
    live.send('move',{turn,seq:1,move:{n:1,x:9}});
    const fresh=await partner.read(m=>m.type==='move');
    assert.equal(fresh.generation,old.generation+1);
    assert.equal(fresh.move.x,9);
    live.send('move',{turn,seq:1,move:{n:1,x:7}});
    live.send('move',{turn,seq:2,move:{n:2,x:6}});
    assert.equal((await partner.read(m=>m.type==='move')).move.x,6);
    for(const seat of [live,partner])seat.send('post',{turn,score:35});
    assert((await live.read(m=>m.status==='results')).ranks.every(p=>p.score===35));
    console.log(game,'reload and new generation, duplicate signal rejected PASS');
  }
  {
    const game='otoshidama-gacha';
    const stamp=month(Date.now()).key;
    const proof={month:stamp,plays:best(market(monthSeed(stamp),10)).sequence};
    const round={game,mode:'errands',proof};
    assert.equal((await post(a,990,'submit',round)).status,422);
    const good=await get(a,1000,'submit',round);
    assert.equal(good.mine.score,1000);
    assert.equal((await post(a,1000,'submit',{...round,proof:{month:stamp,plays:Array(6).fill(2)}})).status,422);
    for(const mode of ['postcards','delivery']){
      const setup={game,mode,limit:2};
      const host=await member(a,'new','',setup);
      const {code}=await host.read(m=>m.type==='state');
      let guest=await member(b,code,'',setup);
      await guest.read(m=>m.type==='state');
      for(const seat of [host,guest])seat.send('ready',{ready:true});
      await host.read(m=>m.players?.length===2&&m.players.every(p=>p.ready));
      host.send('start');
      const {turn,seed}=await host.read(m=>m.status==='play');
      const stamps=mode==='postcards';
      const score=stamps?1:1000;
      host.send('post',{turn,score});await host.read(m=>m.type==='error');
      const ids=best(market(seed,7)).sequence;
      const steps=stamps?[
        {offer:4,rev:0},{offer:99,rev:1},{rev:2,confirm:true},
        {rev:2,offer:8},{rev:3,confirm:true},{rev:3,confirm:true}]:ids.map((id,n)=>({id,n}));
      for(const [n,move] of steps.entries()){
        const packet={turn,seq:1+(n>>1),move};
        const who=n%2?guest:host;
        if(n===1){
          guest.send('move',{...packet,move:steps[0]});
          assert.equal((await guest.read(m=>m.type==='retry')).seq,0);
        }
        if(stamps&&n===4){
          host.send('post',{turn,score});await host.read(m=>m.type==='error');
        }
        who.send('move',packet);
        for(const seat of [host,guest])assert.deepEqual((await seat.read(m=>m.type==='move')).move,move);
        if(n===1){
          who.send('move',packet);await who.read(m=>m.type==='ack');
          guest=await member(b,code,'',setup);
          assert.equal((await guest.read(m=>m.status==='play')).backlog,2);
          for(const e of steps.slice(0,2))assert.deepEqual((await guest.read(m=>m.type==='move')).move,e);
        }
      }
      for(const seat of [host,guest])seat.send('post',{turn,score});
      const result=await host.read(m=>m.status==='results');
      assert.deepEqual(result.ranks.map(p=>p.score),[score,score]);
      host.send('close');
    }
    console.log('parcel month proof, cooperative delivery, revocable consent, changing offer, duplicate/old packets & recovery PASS');
  }
  await testSky({a,b,get,member,post});
  await testRail({a,b,get,member,post});
  await testParade({a,b,c,get,member,post});
  await testMolds({a,b,c,get,member,post});
  await testWharf({a,b,c,get,member,post});
  await testClock({a,b,get,member,post});
  await testStudio({a,b,c,member});
}finally{await mf.dispose();}
