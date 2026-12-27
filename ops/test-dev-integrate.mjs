import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {extraRoutes} from './dev-integrate.mjs';
import {devFriends,devPlayer,devView} from './dev-journey.mjs';
import {paintQR} from '../grand-prix/qr.mjs';

const rev='1'.repeat(40);
const origin='https://asobiroom-dev.aza106302.workers.dev';
const run=Function('req','env',`return (async ()=>{
  const u=new URL(req.url),p=u.pathname,headers={};
  ${extraRoutes(rev)}
  return new Response(null,{status:404});
})()`);
function serve(path,env={},headers={},method='POST'){
  return run(new Request(origin+'/dev/platform/'+path,{
    headers:{Cookie:'private',Authorization:'private',Origin:origin,'Content-Type':'application/json',...headers},
    method,body:method==='POST'?'{}':undefined
  }),env);
}
test('DEV sessions never cross service boundaries and version mismatch fails closed',async()=>{
  const env={
    SOCIAL_SERVICE:{async fetch(path,init){
      assert.deepEqual(init.headers,{Origin:origin,'Content-Type':'application/json'});
      assert.equal(await new Response(init.body).text(),'{}');
      return new Response(path);
    }},FEATURES:{fetch(path,init){
      assert.deepEqual(init,{method:'GET'});
      return new Response('ok',{headers:{'X-Preview-Build':path.endsWith('.js')?rev:'stale'}});
    }}
  };
  for(const name of ['friends','player','leaderboard']){
    const path='social/'+name;
    assert.equal(await (await serve(path,env)).text(),'https://social.invalid/'+name);
    assert.equal((await serve(path,env,{Origin:'https://asobiroom.net'})).status,403);
    assert.equal((await serve(path,env,{'Content-Length':String((name==='player'?131072:1024)+1)})).status,413);
    assert.equal((await serve(path+'?token=x',env)).status,403);
  }
  assert.equal((await serve('social/unsupported',env)).status,404);
  assert.equal((await serve('features/dev-player.js',env,{},'GET')).status,200);
  assert.equal((await serve('features/dev-player.css',env,{},'GET')).status,502);
  assert.equal((await serve('features//other',env,{},'GET')).status,404);
  assert.equal((await serve('features/other',env)).status,405);
});
test('DEV bundle contains no public player transport and friend links fit QR',()=>{
  const read=path=>readFileSync(new URL('../'+path,import.meta.url));
  const player=devPlayer(read),friends=devFriends(read);
  assert.doesNotMatch(player,/\/api\/|asobiroom\.net/);
  assert.doesNotMatch(friends,/['"]\/api\//);
  assert.match(devView(read),/journeyDuration/);
  assert.match(friends,/grand-prix/);
  const source=friends.match(/const url=(location\.origin.*?);/)[1];
  const code='0123456789AB01234567';
  const url=Function('location','code','return '+source)({origin},code);
  assert.ok(url.length<=78);
  assert.equal(Buffer.from(url.split('#f')[1],'base64url').toString('hex').toUpperCase(),code);
  paintQR({fillRect(){}},url,0,0,4);
});
