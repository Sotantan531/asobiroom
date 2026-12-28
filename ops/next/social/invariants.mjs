import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {prepare} from './measure.mjs';
import {calendar,gameBoard} from './board.mjs';
import {history,inviteKey,matchup,saveMatch,rememberInvite,invitation} from './history.js';

// A deliberately small independent oracle for ordinal *lines* vs places
// shared by tied players. Four group layouts, both sides of block/friend,
// missing players, score updates, withdrawals and a day change.
test('all windows, ties, prior rank and per-request visibility',async t=>{
  const {db,storage}=prepare();
  t.after(()=>db.close());
  const t0=Date.parse('2026-12-29T23:59:59+09:00');
  const players=Array.from({length:43},(_,n)=>({n,id:'p'+String(n).padStart(2,'0'),score:0}));
  const insert=db.prepare('INSERT INTO player_profiles(player_id,name,name_key,created,updated) VALUES(?,?,?,?,?)');
  const member=db.prepare('INSERT INTO friend_settings_v1(owner,code) VALUES(?,?)');
  const link=db.prepare('INSERT INTO friend_pairs_v1(lo,hi,ref,actor,state,updated) VALUES(?,?,?,?,?,?)');
  function relation(a,b){
    if(a===b)return 'accepted';
    const x=(Math.min(a.n,b.n)*13+Math.max(a.n,b.n)*7)%23;
    return x<3?'blocked':x<12?'accepted':null;
  }
  for(const a of players){
    insert.run(a.id,a.id,a.id,t0,t0);
    member.run(a.id,'code'+a.id);
    for(const b of players.slice(0,a.n)){
      const state=relation(a,b);
      if(state)link.run(b.id,a.id,b.id+a.id,a.id,state,t0);
    }
  }
  function submit(a,now,score,scope){
    const best={'bowling.score':score};
    const resp=gameBoard(storage,a.id,{journey:{best,daily:best,date:calendar(now).today}},
      {playerId:a.id,sessionToken:'',game:'bowling',action:'gameSet',friends:false,period:'all',scope},now);
    assert.equal(resp.status,200);
    if(a.scope!==scope)a.changed=now;
    a.scope=scope;
    if(scope!=='off')a.score=score;
  }
  async function verify(now){
    for(const a of players)for(const friends of [false,true]){
      const visible=players.filter(b=>friends?b.scope!=='off'&&relation(a,b)==='accepted':
        b.scope==='dev'&&relation(a,b)!=='blocked').sort((a,b)=>b.score-a.score||a.n-b.n);
      const position=visible.indexOf(a);
      const order=visible.map((b,i)=>({
        line:i+1,score:b.score,mine:b===a,rank:1+visible.filter(c=>c.score>b.score).length,name:b.id
      })).filter((b,i)=>i<10||position>=0&&Math.abs(i-position)<=2);
      const answer=await gameBoard(storage,a.id,{},{
        playerId:a.id,sessionToken:'',game:'bowling',action:'gameRead',friends,period:'all'
      },now).json();
      assert.equal(answer.size,visible.length);
      assert.deepEqual(answer.rows.map(({line,score,mine,rank,name})=>({line,score,mine,rank,name})),order);
      if(position<0){assert.equal(answer.me,undefined);continue;}
      const higher=visible.filter(b=>b.score>a.score);
      const change=a.changed>=calendar(now).start?null:visible.filter(b=>b.old>a.old).length-higher.length;
      assert.equal(answer.me.change,change);
      assert.equal(answer.me.rank,higher.length+1);
      assert.equal(answer.me.top,Math.ceil((higher.length+1)*100/visible.length));
      assert.equal(answer.me.target,higher.length?Math.min(...higher.map(b=>b.score))+1:null);
    }
  }
  for(const a of players)submit(a,t0,10,'dev');
  await verify(t0);
  for(const a of players){
    const score=20+(a.n*29)%43;
    submit(a,t0,score,'dev');
    a.old=score;
  }
  await verify(t0);
  const next=t0+2000;
  for(const a of players){
    if(a.n%5)submit(a,next,70+(a.n%6),'dev');
  }
  await verify(next);
  for(const a of players)if(a.n%4===1||a.n%4===3)
    submit(a,next,a.score,a.n%4===3?'friends':'off');
  await verify(next);
  for(const a of players)submit(a,next,a.score,'off');
  await verify(next);
});

test('local match archive isolates identities, deduplicates, retains corrupt saves and rejects incomplete rounds',async t=>{
  const items=new Map();
  const owner=randomUUID(),ref=randomUUID();
  const store={getItem:key=>items.get(key)??null,setItem:(k,v)=>items.set(k,v)};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:store});
  t.after(()=>delete globalThis.localStorage);
  assert.equal(await inviteKey(owner,'123'),null);
  assert.equal(await inviteKey('bad','123456'),null);
  await rememberInvite({get:()=>({id:owner})},'342654');
  const intent=JSON.parse(items.get(invitation));
  assert.equal(intent.key,await inviteKey(owner,'342654'));
  assert.notEqual(intent.key,await inviteKey(randomUUID(),'342654'));
  assert.deepEqual(Object.keys(intent).sort(),['key','until','v']);
  const event={v:1,party:randomUUID(),id:randomUUID(),self:8,kind:'single',complete:true,games:['darts'],
    players:[{slot:8,team:0,rank:1,score:120},{slot:2,team:0,rank:2,score:45}]};
  for(const input of [{complete:false},{complete:'true'},{id:'bad'},{players:[null,null]},
    {kind:'unknown'},{self:2},{games:[]},{games:['?']},{players:[event.players[0],event.players[0]]},
    {players:[event.players[0],{...event.players[1],score:-1}]}])assert.equal(matchup({...event,...input},2),null);
  const item=matchup(event,2);
  assert.equal(item.outcome,'win');
  assert.equal(matchup({...event,self:2},8).outcome,'loss');
  assert.equal(matchup({...event,players:event.players.map(x=>({...x,rank:1}))},2).outcome,'draw');
  assert.equal(matchup({...event,players:event.players.map(x=>({...x,team:1}))},2).outcome,'together');
  assert.equal(matchup({...event,kind:'coop'},2).outcome,'together');
  assert.equal(matchup({...event,kind:'series'},2).game,'grand-prix');
  assert.ok(await saveMatch(owner,ref,{...item,name:'unused'}));
  assert.deepEqual(history(owner,ref),[item]);
  assert.equal(await saveMatch(owner,ref,item),false);
  assert.deepEqual(history(randomUUID(),ref),[]);
  assert.deepEqual(history(owner,randomUUID()),[]);
  for(let i=0;i<31;i++)assert.ok(await saveMatch(owner,ref,{...item,id:randomUUID()}));
  assert.equal(history(owner,ref).length,30);
  assert.ok(!history(owner,ref).some(x=>x.id===item.id));
  const key=[...items.keys()].find(k=>k.endsWith(ref));
  items.set(key,'{"v":1,');
  assert.equal(history(owner,ref),null);
  assert.equal(await saveMatch(owner,ref,item),false);
  assert.equal(items.get(key),'{"v":1,');
});
