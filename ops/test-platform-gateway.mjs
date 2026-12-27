// Test the exact gateway inserted by the three revision-checked transforms.
// No credentials, private builds, D1 or network needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyPatch } from './platform-daily.mjs';
import {readFileSync} from 'node:fs';
function extract(file,head,tail){
  const template=readFileSync(new URL(file,import.meta.url),'utf8');
  const start=template.indexOf(head),end=template.indexOf(tail,start);
  assert.ok(end>start);
  return template.slice(start,end);
}
const prior='c25e68da669e5f2f974dd7743a4520eeb207647d',revision='4030c85d341b27d16b9fa3e59e597a895eb11aec';
const origin='https://test.invalid',path='/dev/platform/grand-prix/';
const route=extract('platform-portal.mjs',"if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/platform/')){",'`+route);')
 .replace('${revision}',prior);
const online=extract('platform-followup.mjs',"if(path.startsWith('/grand-prix/rooms/')){",'`+route);').replaceAll('\\\\','\\');
const src='if(!ok)return page();'+route.replace('const res=await env.PLATFORM_PREVIEW.fetch',online+'const res=await env.PLATFORM_PREVIEW.fetch')+'// '+prior;
const fixture={'worker.js':src,'home-library.mjs':JSON.stringify("</head>      const clip=el.querySelector('.ap-preview');")};
const code=dailyPatch(fixture,revision)['worker.js'];
const dispatch=Function('ok','req','env',`return (async()=>{
 const u=new URL(req.url),p=u.pathname,RENEWAL_HOST="test.invalid",headers={};
 const page=()=>new Response(null,{status:401});
 ${code}
})()`);
function run(ok,suffix,method,other={},overrides={}){
  const request=new Request(origin+path+suffix,{method,headers:{
    Cookie:'sensitive',Authorization:'sensitive',Origin:origin,'Content-Type':'application/json',...other
  },body:method==='POST'?'{}':undefined});
  return dispatch(ok,request,overrides);
}
test('login and same-origin gates fail closed before service dispatch',async()=>{
 assert.throws(()=>dailyPatch({...fixture,'worker.js':src.replace('if(!ok)','')},revision));
 assert.equal((await run(false,'daily','POST')).status,401);
 assert.equal((await run(false,'rooms/new','GET',{Upgrade:'websocket'})).status,401);
 for(const [url,method,headers] of [
    ['daily','POST',{Origin:'https://other.invalid'}],['daily','POST',{'Content-Type':'text/plain'}],
    ['daily?code=x','POST'],['daily','GET'],['rooms/ab12','GET',{Upgrade:'websocket'}],
    ['rooms/new','GET'],['rooms/123456','GET',{Upgrade:'websocket',Origin:'https://other.invalid'}]
 ])assert.equal((await run(true,url,method,headers)).status,403);
 assert.equal((await run(true,'daily','POST',{'Content-Length':'9000'})).status,413);
 assert.equal((await run(true,'','POST')).status,405);
});
test('forward minimal headers, matching path and JSON body only',async()=>{
 const env={
   GP_DAILY_SERVICE:{async fetch(url,opts){
     assert.equal(url,'https://daily-gp.invalid/daily');
     assert.deepEqual(opts.headers,{Origin:origin,'Content-Type':'application/json'});
     assert.equal(opts.method,'POST');
     assert.equal(await new Response(opts.body).text(),'{}');
     return 'posted';
   }},
   GP_ROOM_SERVICE:{fetch(url,opts){
     assert.equal(url,'https://gp-room.invalid/rooms/123456');
     assert.deepEqual(opts.headers,{Origin:origin,Upgrade:'websocket'});
     return 'joined';
   }},
   PLATFORM_PREVIEW:{fetch:()=>new Response('outdated',{headers:{'X-Preview-Build':prior}})}
 };
 assert.equal(await run(true,'daily','POST',{},env),'posted');
 assert.equal(await run(true,'rooms/123456','GET',{Upgrade:'websocket'},env),'joined');
 assert.equal((await run(true,'race.html','GET',{},env)).status,502);
});
