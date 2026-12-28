// Isolated SQLite DO with the full DEV service including identity and XP.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createLocal} from '../awards/server.mjs';
import {records,lifetime,points,label,better} from './records.js';
import {calendar,snapshot} from './board.mjs';
import {clothes} from './privacy.mjs';

const at=(s)=>Date.parse(s+'+09:00');
const fresh=()=>({playerId:randomUUID(),sessionToken:randomBytes(32).toString('hex')});
function harness(t){
  const app=createLocal();
  t.after(()=>app.dispose());
  const Origin='https://asobiroom-dev.aza106302.workers.dev';
  async function post(path,id,payload,status=200){
    const r=await app.dispatchFetch('https://social.invalid/'+path,{
      method:'POST',headers:{Origin,'Content-Type':'application/json'},
      body:JSON.stringify({...id,...payload})
    });
    const json=await r.json();
    assert.equal(r.status,status,path+' '+payload.action+' '+(json.error||''));
    assert.equal(r.headers.get('X-Robots-Tag'),'noindex');
    assert.match(r.headers.get('Cache-Control'),/no-store/);
    const text=JSON.stringify(json);
    for(const k of ['profile_json','session_hash',id.sessionToken,id.playerId])assert.ok(!text.includes(k));
    if(path!=='player')assert.doesNotMatch(text,/supersecret|journey|outfit_token|best_from_other|receipt|\.public/);
    return json;
  }
  const friends=(id,action,params={},status)=>post('friends',id,{action,...params},status);
  const rank=(id,action,params={},status)=>post('leaderboard',id,{action,period:'all',friends:false,...params},status);
  const game=(id,scope,params={},status)=>rank(id,scope?'gameSet':'gameRead',{
    game:'bowling',...params,...(scope?{scope}:{})
  },status);
  const sync=(id,best={},daily=best,extra={})=>post('player',id,{action:'sync',progress:{
    xp:0,starts:0,clears:0,games:{},public:true,recent:[],
    journey:{v:1,best,daily,date:calendar(Date.now()).today,earned:{'bowling.score.200':1,'darts.turn.180':3},
      outfit:{title:'master',icon:'blaze',frame:'spectrum',color:'supersecret'},favorites:{supersecret:true}},...extra
  }});
  const pairs=async(a,b)=>{
    const A=await friends(a,'create'),B=await friends(b,'create');
    assert.notEqual(A.code,B.code);
    const pair=await friends(a,'request',{code:B.code});
    const ref=pair.people.find(p=>p.status==='outgoing').ref;
    const result=await friends(b,'approve',{ref});
    assert.equal(result.people.find(p=>p.ref===ref).status,'accepted');
    return ref;
  };
  return {friends,game,rank,sync,pairs,post};
}
test('rules for 48 titles, credible turns, profile aliases and calendar boundaries',()=>{
  assert.equal(Object.keys(records).length,48);
  assert.equal(records['sector-09'].max,3);
  for(const [id,rule] of Object.entries(records)){
    const n=rule.max;
    const best={[rule.key]:n};
    assert.equal(points(best,id),n,id);
    assert.equal(points({[rule.key]:n+1},id),null,id);
    assert.equal(points({[rule.key]:String(n)},id),null,id);
    assert.equal(points({[rule.key]:-1},id),null,id);
    assert.equal(better(id,n),null,id);
    assert.equal(points({},id),null);
    const p=calendar(Date.now());
    const profile={journey:{best,daily:best,date:p.today}};
    assert.equal(snapshot(profile,id,p).daily,lifetime(id)?null:n,id);
    assert.equal(snapshot(profile,id,{...p,today:'2024-09-11'}).daily,null,id);
  }
  assert.equal(points({'darts.turn':179},'darts'),null);
  assert.equal(better('darts',177),180);
  assert.equal(label('new-year-jump',975),'25 ms');
  assert.equal(points(Object.create(null),'constructor'),null);
  const before=calendar(at('2026-12-31T23:59:59')),after=calendar(at('2027-01-01T00:00:00'));
  assert.equal(before.season,'2026-Q4');
  assert.equal(before.season,after.past);
  assert.equal(before.month,after.last);
  assert.equal(before.week,after.week);
  assert.notEqual(before.week,calendar(at('2027-01-04T00:00:00')).week);
  assert.deepEqual(clothes({outfit:{icon:'__proto__',title:'seed',frame:'world'},earned:{first:1}}),{});
});
test('explicit entry, accepted same result, period comparison, skip tied scores, blocking and withdrawal',async t=>{
  const {sync,game,pairs,friends,rank}=harness(t);
  const [a,b,c]=[fresh(),fresh(),fresh()];
  await game(a,undefined,{},401);
  await sync(a,{'bowling.score':220,'darts.turn':151},{'bowling.score':201});
  await sync(b,{'bowling.score':220,'darts.turn':177});
  await sync(c,{'bowling.score':195,'darts.turn':179});
  await game(c,'dev',{game:'darts'},409);
  await game(c,'dev',{score:300},400);
  await game(c,null,{game:'__proto__'},400);
  await game(c,null,{period:'week',game:'chess'},400);
  await game(c,'admin',{},400);
  await game({...a,sessionToken:b.sessionToken},'off',{},401);
  assert.equal((await game(a)).size,0);
  assert.equal((await game(a,'dev')).size,1);
  assert.equal((await game(a,'dev')).size,1);
  assert.equal((await game(b,'dev')).size,2);
  assert.equal((await game(c,'friends')).size,2);
  assert.equal((await game(c,null,{friends:true})).size,1);
  const first=await game(c,'dev');
  assert.deepEqual(first.rows.map(x=>x.rank),[1,1,3]);
  assert.equal(first.me.target,221);
  assert.equal(first.me.best,3);
  assert.equal(first.me.change,null);
  assert.equal(first.me.top,100);
  assert.equal(first.rows.some(x=>x.outfit),false);
  assert.equal((await game(a,null,{period:'week'})).me.score,201);
  assert.equal((await game(a,null,{period:'month'})).me.score,201);
  assert.equal((await game(a,null,{period:'season'})).me.score,201);
  assert.equal((await game(a,null,{period:'past'})).size,0);
  await game(a,'dev',{game:'darts'});
  await game(b,'dev',{game:'darts'});
  assert.equal((await game(a,null,{game:'darts'})).me.target,180);
  const ref=await pairs(a,c);
  assert.equal((await game(a,null,{friends:true})).size,2);
  assert.equal((await rank(a,'read')).size,0);
  await friends(c,'block',{ref});
  assert.equal((await game(a,null,{friends:true})).size,1);
  assert.equal((await game(a)).size,2);
  assert.equal((await game(c)).size,2);
  assert.equal((await game(b)).size,3);
  await game(a,'off');
  assert.equal((await game(b)).size,2);
  await sync(b,{}, {},{public:false});
  assert.equal((await game(c)).size,1);
  assert.equal((await game(b)).scope,'off');
  await game(b,'dev',{},403);
  await sync(b);
  assert.equal((await game(b)).scope,'off');
});

test('two consents, titles held, invitations, seat checks and exercise of revocation',async t=>{
  const {friends,rank,game,sync,pairs}=harness(t);
  const [a,b,c]=[fresh(),fresh(),fresh()];
  await sync(a,{'bowling.score':205,'kyudo.four':4,'darts.turn':180,'darts.turn.private':2});
  await sync(b,{'bowling.score':210,'kyudo.four':2,'crystal-pop.combo':3});
  await sync(c);
  const options={badge:'friends',compare:true,matches:true};
  assert.deepEqual((await friends(a,'options')).options,{badge:'off',compare:false,matches:false});
  await friends(a,'optionsSet',{...options,matches:1},400);
  await friends(a,'optionsSet',options);
  await rank(a,'join');
  await game(a,'dev');
  const ref=await pairs(a,b);
  await friends(a,'compare',{ref},409);
  assert.equal((await game(c)).rows[0].outfit,undefined);
  assert.deepEqual((await game(b)).rows[0].outfit,{title:'master',icon:'blaze'});
  const row=(await friends(b,'state')).people[0];
  assert.equal(row.comparable,undefined);
  assert.deepEqual(row.outfit,{title:'master',icon:'blaze'});
  await friends(b,'optionsSet',options);
  const view=(await friends(b,'state')).people[0];
  assert.equal(view.history,true);
  assert.equal(view.comparable,true);
  const together=await friends(a,'compare',{ref});
  assert.equal(together.pairs.length,4);
  assert.deepEqual(together.pairs.find(x=>x.game==='kyudo'),{game:'kyudo',mine:4,friend:2});
  await friends(c,'compare',{ref},409);
  const stamp={code:'003501',party:randomUUID(),slot:1};
  await friends(a,'seats',{...stamp,slot:0},400);
  assert.deepEqual((await friends(a,'seats',stamp)).people,[]);
  await friends(b,'settings',{requests:true,invites:true,activity:false,scores:false});
  await friends(a,'settings',{requests:true,invites:true,activity:false,scores:false});
  await friends(b,'invite',{ref,game:'grand-prix',room:stamp.code});
  assert.deepEqual((await friends(a,'seats',stamp)).people,[]);
  assert.deepEqual((await friends(b,'seats',{...stamp,slot:2})).people,[{ref,slot:1}]);
  assert.deepEqual((await friends(a,'seats',stamp)).people,[{ref,slot:2}]);
  assert.deepEqual((await friends(a,'seats',{...stamp,party:randomUUID(),code:'385021'})).people,[]);
  await friends(c,'seats',stamp,409);
  await friends(a,'optionsSet',{...options,matches:false,compare:false});
  assert.deepEqual((await friends(b,'seats',{...stamp,slot:2})).people,[]);
  await friends(b,'compare',{ref},409);
  await friends(a,'optionsSet',{...options,badge:'dev'});
  assert.deepEqual((await game(c)).rows[0].outfit,{title:'master',icon:'blaze'});
  const time=Date.now()+1;
  await sync(a,{}, {},{xp:35,starts:1,clears:1,games:{darts:1},recent:[
    {game:'darts',action:'start',time},{game:'darts',action:'clear',time}
  ]});
  const publicBoard=await rank(c,'read');
  assert.equal(publicBoard.rows.length,1);
  assert.deepEqual(publicBoard.rows[0].outfit,{title:'master',icon:'blaze'});
  await friends(a,'block',{ref});
  await friends(b,'compare',{ref},409);
  assert.deepEqual((await friends(b,'seats',{...stamp,slot:2})).people,[]);
  assert.equal((await game(b)).size,0);
  assert.equal((await rank(b,'read')).rows.length,0);
});
test('48 independent entries, no historical import in live seasons, unchanged results after a retry',async t=>{
  const {game,sync}=harness(t);
  const owner=fresh();
  const best=Object.fromEntries(Object.entries(records).map(([id,r])=>[r.key,r.max]));
  await sync(owner,best,{});
  for(const id of Object.keys(records)){
    const row=await game(owner,'dev',{game:id});
    assert.equal(row.me.score,records[id].max,id);
    assert.equal(row.size,1);
    assert.equal(row.pending.daily,null);
    if(!lifetime(id))assert.equal((await game(owner,null,{game:id,period:'season'})).size,0);
  }
  const multiple=await Promise.all(Array.from({length:12},()=>game(owner,'dev')));
  for(const entry of multiple){
    assert.equal(entry.size,1);
    assert.equal(Object.keys(entry.active).length,48);
  }
});
test('a player beyond the top ten still has two neighbours either side',async t=>{
  const {sync,game}=harness(t);
  const users=Array.from({length:21},fresh);
  for(const [index,user] of users.entries()){
    await sync(user,{'bowling.score':299-index});
    await game(user,'dev');
  }
  const mine=await game(users[14]);
  assert.equal(mine.size,21);
  assert.deepEqual(mine.rows.map(r=>r.rank),[1,2,3,4,5,6,7,8,9,10,13,14,15,16,17]);
  assert.equal(mine.me.score,285);
  assert.equal(mine.me.target,287); // 286 ties the next score.
  assert.equal(mine.me.rank,15);
});
