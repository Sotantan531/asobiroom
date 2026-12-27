// NODE_PATH=<Wrangler installation>/node_modules node ops/social-dev-test.mjs
// Miniflare always dispatches locally. No Cloudflare auth, remote host or DB.
import { randomBytes, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { config, createLocal, class_name } from './social-dev-local.mjs';
const mf=createLocal();
const origin='https://asobiroom-dev.aza106302.workers.dev';
const base='https://social.invalid/';
const local='http://127.0.0.1:8787';
const guest=()=>({playerId:randomUUID(),sessionToken:randomBytes(32).toString('hex')});
const [a,b,c]=[guest(),guest(),guest()];

async function call(path,body,code=200,extra={},url=base) {
  const r=await mf.dispatchFetch(url+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...extra},body:JSON.stringify(body)});
  const data=await r.json();
  assert.equal(r.status,code,path+' '+body.action+' '+(data.error||''));
  assert.equal(r.headers.get('Cache-Control'),'private, no-store');
  assert.equal(r.headers.get('X-Robots-Tag'),'noindex');
  assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);
  if (path==='friends') {
    const response=JSON.stringify(data);
    for (const who of [a,b,c]) {
      assert(!response.includes(who.playerId));
      assert(!response.includes(who.sessionToken));
    }
    assert(!response.includes('profile_json'));
  }
  return data;
}
const login=(who,action,p={},code)=>call('player',{...who,action,...p},code);
const send=(who,action='state',p={},code)=>call('friends',{...who,action,...p},code);

test('private social binding · isolated SQLite workerd',async t=>{
  t.after(()=>mf.dispose());
  assert.equal(config.workers_dev,false);
  assert.equal(config.preview_urls,false);
  assert.deepEqual(config.migrations[0].new_sqlite_classes,[class_name]);
  assert(!('d1_databases' in config));
  assert(!('routes' in config));
  for(const headers of [{Origin:'https://example.invalid'},{Cookie:'sid=test'},{Authorization:'Bearer test'},{'Content-Type':'text/plain'}]){
    await call('player',{...a,action:'sync'},403,headers);
  }
  await call('player?public=1',{...a,action:'sync'},403);
  await call('player',{...a,action:'sync'},403,{},local+'/dev/platform/social/');
  await call('player',{...a,role:'admin'},400);
  await call('player',{...a,sessionToken:'short'},400);
  await call('player',{...a,name:'x'.repeat(131072)},400);
  await send(a,'state',{},401);
  const progress={xp:99,journey:{v:1,best:{'bowling.score':204}}};
  const profile=await login(a,'sync',{name:'紫陽花',avatar:'🐳',frame:'ocean',progress});
  assert.equal(profile.name,'紫陽花');
  assert.equal(profile.avatar,'🐳');
  assert.equal(profile.progress.xp,99);
  await login(b,'sync',{name:'波',progress:{journey:{v:1,best:{'bowling.score':198}}}});
  await login(c,'sync',{name:'つばめ'});
  await login(c,'sync',{progress:{journey:{v:1,best:{'bowling.score':301}}}},400);
  await login(c,'rename',{name:'紫陽花'},409);
  await login(c,'rename',{name:'https://test'},400);
  await login(c,'rename',{name:'sotantan'},409);
  await login({...a,sessionToken:c.sessionToken},'sync',{},401);
  assert.equal((await send(a)).enabled,false);
  const begin=await send(a,'create');
  const {code}=await send(b,'create');
  await send(c,'create');
  assert.equal((await send(a,'create')).code,begin.code);
  const req=await send(a,'request',{code});
  const [{ref}]=req.people;
  assert.equal(req.people[0].status,'outgoing');
  assert.equal((await send(b)).people[0].status,'incoming');
  await send(a,'request',{code},429);
  await send(c,'approve',{ref},409);
  await send(b,'approve',{ref});
  const settings={requests:true,invites:true,scores:true,activity:true};
  const opts=await send(a,'settings',settings);
  assert.equal(opts.people[0].bowling,undefined);
  assert.equal(opts.bowling,204);
  const second=await send(b,'settings',settings);
  assert.equal(second.people[0].bowling,204);
  assert.equal((await send(a)).people[0].bowling,198);
  await send(b,'invite',{ref,room:'1234ABCD',game:'darts'});
  const invite=(await send(a)).people[0].invite;
  assert.equal(invite.room,'1234ABCD');
  await send(b,'stamp',{ref,stamp:2},429);
  await send(a,'invite',{ref,room:'1234ABCD',game:'grand-prix'},400);
  await send(a,'invite',{ref,room:'012345',game:'grand-prix'},429);
  await new Promise(resolve=>setTimeout(resolve,5100));
  await send(b,'invite',{ref,room:'012345',game:'grand-prix'});
  const gp=(await send(a)).people[0].invite;
  assert.equal(gp.room,'012345');
  assert.equal(gp.game,'grand-prix');
  const {key}=await login(a,'backup');
  const moved={sessionToken:guest().sessionToken};
  const restored=await login(moved,'restore',{key});
  moved.playerId=restored.id;
  assert.equal(restored.progress.xp,99);
  await login({sessionToken:guest().sessionToken},'restore',{key},400);
  await send(a,'state',{},401);
  await login(a,'sync',{},401);
  assert.equal((await send(moved)).people[0].ref,ref);
  const board=(who,action='read',period='week',friends=false,code)=>call('leaderboard',
    {...who,action,period,friends},code);
  const start=await board(moved);
  assert.deepEqual(start.rows,[]);
  assert.equal(start.enabled,false);
  await board(a,'join','week',false,401);
  await call('leaderboard',{...b,action:'join',period:'week',friends:false,xp:100},400);
  for(const user of [moved,b,c])assert((await board(user,'join')).enabled);
  const time=Date.now()+100;
  const events=[{game:'darts',action:'start',time},{game:'darts',action:'clear',time:time+1}];
  const track=(who,xp,starts,clears,recent)=>login(who,'sync',{progress:{xp,starts,clears,recent}});
  await track(moved,134,1,1,events);
  await track(moved,134,1,1,events);
  await track(b,10,1,0,events.slice(0,1));
  await track(c,10,1,0,events.slice(0,1));
  let leaders=await board(b);
  assert.equal(leaders.size,3);
  assert.deepEqual(leaders.rows.map(r=>r.rank),[1,2,2]);
  assert.equal(leaders.me.needed,26);
  assert.equal(leaders.me.top,67);
  assert.equal(leaders.me.change,null);
  assert.equal(leaders.me.best,2);
  for(const row of leaders.rows)assert.deepEqual(Object.keys(row).sort(),['avatar','mine','name','rank','xp']);
  assert.equal((await board(moved,'read','month',true)).size,2);
  assert.equal((await board(moved,'read','last')).size,0);
  await track(moved,9000000,1000,2000,events); // no new evidence
  assert.equal((await board(moved,'read','all')).me.xp,35);
  await board(c,'leave');
  assert.equal((await board(b)).size,2);
  await send(moved,'block',{ref});
  assert.equal((await board(b)).size,1);
  assert.equal((await board(b,'read','month',true)).size,1);
  assert.deepEqual((await send(b)).people,[]);
  await send(b,'unblock',{ref},409);
  await send(moved,'unblock',{ref});
  assert.deepEqual((await send(moved)).people,[]);
  // Local host and private gateway use distinct social groups.
  const where=local+'/dev/platform/social/';
  const src={Origin:local};
  await call('friends',{...moved,action:'state'},401,src,where);
  await call('player',{...c,action:'sync'},200,src,where);
  assert.equal((await call('friends',{...c,action:'state'},200,src,where)).enabled,false);
});
