// The same SQL as workerd, with fixed times around a JST boundary.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { fixture } from './friends-fixture.mjs';
import { leaderboard, observeProgress } from './social-dev-leaderboard.mjs';

test('DEV XP epochs, windows, per-day caps and adjacent ranks',async t=>{
  const {sql,DB,dispatch}=fixture();
  t.after(()=>sql.close());
  sql.exec(readFileSync(new URL('social-dev-schema.sql',import.meta.url),'utf8'));
  const storage={
    sql:{exec:(text,...args)=>({toArray(){return this.result;},result:sql.prepare(text).all(...args)})},
    transactionSync(fn){sql.exec('BEGIN');try{fn();sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}}
  };
  const day=86400000, first=Date.parse('2026-12-29T22:00:00+09:00');
  let now=first;
  const board=async (who,action='read',period='week')=>{
    const response=await leaderboard(DB,storage,{...who,action,period,friends:false},now);
    assert.equal(response.status,200);
    return response.json();
  };
  const counts=new Map();
  async function entrant() {
    const who={playerId:randomUUID(),sessionToken:randomBytes(32).toString('hex')};
    await dispatch('/api/player',{...who,action:'sync'});
    await board(who,'join');
    counts.set(who.playerId,{xp:0,starts:0,clears:0,recent:[]});
    return who;
  }
  function track(who,n,game='bowling',gap=4000) {
    const p=counts.get(who.playerId);
    for(let i=0;i<n;i++) {
      now+=gap;
      p.recent.push({game,action:'start',time:now});
      p.starts++;
      p.xp+=10;
    }
    observeProgress(storage,who.playerId,p,now);
  }
  const a=await entrant(),b=await entrant();
  track(a,1);
  track(b,2);
  assert.equal((await board(a)).me.rank,2);
  now+=day;
  track(a,2);
  const update=(await board(a)).me;
  assert.equal(update.rank,1);
  assert.equal(update.change,1);
  assert.equal(update.best,1);
  assert.equal((await board(b)).me.change,-1);
  assert.equal((await board(b)).me.needed,11);
  now=Date.parse('2026-12-31T23:59:59+09:00');
  assert.equal((await board(a,'read','month')).size,2);
  now+=1000;
  assert.equal((await board(a,'read','month')).size,0);
  assert.equal((await board(a,'read','last')).me.xp,30);
  assert.equal((await board(a,'read','last')).me.change,null);
  track(a,1);
  assert.equal((await board(a,'read','month')).me.xp,10);
  assert.equal((await board(a)).me.xp,40);
  now=Date.parse('2027-01-04T00:00:00+09:00');
  assert.equal((await board(a)).size,0);
  assert.equal((await board(a,'read','all')).me.xp,40);
  track(a,3,'bowling',100);
  assert.equal((await board(a)).me.xp,10);
  track(a,70);
  assert.equal((await board(a)).me.xp,600);
  for (const game of ['shogi','darts','kyudo','crystal-pop','gunman']) track(a,60,game);
  assert.equal((await board(a)).me.xp,3000);
  track(a,1,'made-up-game');
  assert.equal((await board(a)).me.xp,3000);
  const entrants=[];
  for(let i=0;i<17;i++) {
    const member=await entrant();
    entrants.push(member);
    track(member,17-i);
  }
  const near=await board(entrants[12]);
  assert.equal(near.size,18);
  assert.equal(near.me.rank,14);
  assert.deepEqual(near.rows.slice(-5).map(row=>row.rank),[12,13,14,15,16]);
  assert.equal(near.rows.filter(row=>row.mine).length,1);
  assert.equal(near.rows.length,15);
});
