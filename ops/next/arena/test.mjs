import CrystalGame from '../../../crystal-pop/engine.js';
import {expedition,stage} from '../crystal-pop/expedition.js';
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
}finally{await mf.dispose();}
