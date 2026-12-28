// Isolated workerd / SQLite storage. No network or real user data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createLocal} from './server.mjs';
import {roster} from '../world/pack.mjs';
import {slug} from './facts.js';
import {combine} from './merge.js';

test('union preserves distinct questions, stamp 70 and legacy maxima',()=>{
  const first={'chess.lower':5,'asobi-island.stampa':1,'asobi-island.stampe':32,'darts.turn':141};
  const next={'chess.lower':3,'chess.upper':2,'asobi-island.stampe':2,'darts.turn':122};
  const merged=combine(first,next);
  assert.equal(merged['chess.study'],4);
  assert.equal(merged['asobi-island.postmarks'],3);
  assert.equal(merged['darts.turn'],141);
  assert.deepEqual(merged,combine(next,first));
  assert.deepEqual(merged,combine(merged,next));
});

test('same-instant results, stale writes, withdrawal, backups and unknown files',async t=>{
  const app=createLocal();
  t.after(()=>app.dispose());
  const auth=()=>({playerId:randomUUID(),sessionToken:randomBytes(32).toString('hex')});
  const one=auth();
  const two=auth();
  const origin='https://asobiroom-dev.aza106302.workers.dev';
  async function call(path,actor,body,status=200){
    const r=await app.dispatchFetch('https://social.invalid/'+path,{
      method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
      body:JSON.stringify({...actor,...body})
    });
    assert.equal(r.status,status,path+' '+body.action);
    assert.equal(r.headers.get('X-Robots-Tag'),'noindex');
    const data=await r.json();
    for(const v of [one.sessionToken,two.sessionToken])assert.ok(!JSON.stringify(data).includes(v));
    if(path!=='player'){
      const src=JSON.stringify(data);
      for(const v of [one.playerId,two.playerId,'profile_json','private-book','receipts','asobi-island.stampa'])assert.ok(!src.includes(v));
    }
    return data;
  }
  const rank=(profile,action='read')=>call('leaderboard',profile,{action,period:'week',friends:false});
  const games=Object.fromEntries(Object.keys(roster(process.env.NEXT_SHELF_SOURCE)).map(id=>[slug(id),1]));
  const earned=Object.fromEntries(Array.from({length:235},(_,i)=>['entry.'+i,Date.now()-5000-i]));
  const first=earned['entry.0'];
  const progress={
    xp:8432,starts:48,clears:16,games,public:false,recent:[],
    journey:{v:1,best:{'chess.lower':3,'asobi-island.stampa':1,'bowling.score':215},earned,
      favorites:{lunar:true},outfit:{icon:'lunar'},seconds:3096},
    receipts:['private-book']
  };
  const sync=(who,data)=>call('player',who,{action:'sync',progress:data});
  const initial=await sync(one,progress);
  assert.equal(Object.keys(initial.progress.games).length,48);
  assert.equal(Object.keys(initial.progress.journey.earned).length,235);
  assert.equal(initial.progress.public,false);
  assert.equal(initial.progress.receipts,undefined);
  assert.equal((await rank(one)).enabled,false);
  await sync(two,{xp:0,starts:0,clears:0});
  assert.equal((await rank(one,'join')).enabled,true);
  assert.equal((await rank(two,'join')).enabled,true);
  const time=Date.now()+100;
  progress.xp+=35;progress.starts++;progress.clears++;
  progress.journey.best['asobi-island.stampa']=8;
  progress.journey.best['chess.lower']=6;
  progress.journey.earned['entry.0']=Date.now()-1;
  progress.recent=['start','clear'].map(action=>({game:'medal-pusher',action,time}));
  const recent=await sync(one,progress);
  assert.equal(recent.progress.journey.best['chess.study'],3);
  assert.equal(recent.progress.journey.best['asobi-island.postmarks'],2);
  assert.equal(recent.progress.journey.earned['entry.0'],first);
  await sync(one,progress);
  assert.equal((await rank(one)).me.xp,35);
  const oldClient=await sync(one,{xp:5,starts:2,clears:1});
  assert.equal(oldClient.progress.xp,progress.xp);
  assert.equal(oldClient.progress.public,false);
  assert.equal(oldClient.progress.journey.favorites.lunar,true);
  const other=await rank(two);
  assert.equal(other.size,1);
  assert.equal(other.rows[0].xp,35);
  const {key}=await call('player',one,{action:'backup'});
  const carry={sessionToken:auth().sessionToken};
  const restored=await call('player',carry,{action:'restore',key});
  carry.playerId=restored.id;
  assert.equal(restored.id,one.playerId);
  assert.equal(restored.progress.public,false);
  assert.equal(Object.keys(restored.progress.games).length,48);
  assert.equal(Object.keys(restored.progress.journey.earned).length,235);
  assert.equal(restored.progress.journey.outfit.icon,'lunar');
  assert.equal(restored.progress.journey.best['chess.study'],3);
  assert.equal(restored.progress.journey.seconds,3096);
  assert.equal((await rank(carry)).me.xp,35);
  await call('player',one,{action:'sync'},401);
  await call('player',{sessionToken:auth().sessionToken},{action:'restore',key},400);
  await rank(carry,'leave');
  assert.equal((await rank(two)).size,0);
  assert.equal((await rank(carry)).enabled,false);
});
