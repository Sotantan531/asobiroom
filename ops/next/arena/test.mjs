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
}finally{await mf.dispose();}
