// node --experimental-vm-modules ops/next/check.mjs PRIVATE_GAME_MAP
import {homeEntries} from './hub/focus.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SourceTextModule,runInNewContext} from 'node:vm';
import {build,payload} from './build.mjs';
import {sha,pack} from './assets.mjs';
import {circuit,merit,training,challengeRoute} from './kyudo/tour.js';

const orig=JSON.parse(readFileSync(process.argv[2],'utf8'));
const ids=(process.argv[3]||'kyudo,reversi').split(',');
const rev='a'.repeat(40);
const files=await build(orig,ids);
const {patch,bundle,world}=payload(files,orig,ids,rev,'2026-12-27T16:00:00Z');
assert.equal(patch.world,world?.digest||null);
const load=async source=>(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64')));
const service=(await load(bundle.source)).default;
const other=world?(await load(world.source)).default:null;
const {nextAsset,featureOverlay,nextArena,nextTable,nextPrix}=await load(patch.gateway);
const origin='https://asobiroom-dev.aza106302.workers.dev';
const env={NEXT_ASSETS:{
  fetch(url,opts){
    assert(!opts.headers.has('cookie'));
    return service.fetch(new Request(url,opts));
  },
}};
if(other)env.NEXT_WORLD={fetch(url,opts){
  assert(!opts.headers.has('cookie'));assert(!opts.headers.has('authorization'));
  return other.fetch(new Request(url,opts));
}};
async function get(path,method='GET',headers={}) {
  const url=new URL('/dev/refresh/'+path,origin);
  return nextAsset(new Request(url,{method,headers:{cookie:'sample',...headers}}),env,url);
}
for(const [k,v] of Object.entries(files)) {
  if(!k.startsWith('next/')&&!patch.changes[k]) continue;
  if(/\.m?js$/.test(k)) new SourceTextModule(v);
  if(!k.startsWith('next/'))continue;
  const res=await get(k);
  assert.equal(res.status,200,k);
  assert.equal(res.headers.get('X-Preview-Build'),rev);
  assert.match(res.headers.get('X-Robots-Tag'),/noindex/);
  assert.equal(sha(new Uint8Array(await res.arrayBuffer())),sha(v));
  assert.equal((await get(k,'HEAD')).body,null);
  assert.equal((await get(k,'GET',{'If-None-Match':res.headers.get('ETag')})).status,304);
  assert.equal((await service.fetch(new Request(origin+'/'+k))).status,404);
}
assert.equal((await get('next/x/unknown.js')).status,404);
assert.equal((await get('next/core/start.js','POST')).status,405);
if(files['next/awards/dev-player.js']){
  const base='next/awards/';
  const name='dev-player.js';
  for(const k of [name,'journey-launch.js','dev-view.mjs','journey.css','listen.js','lounge-social.mjs','social-dev-board.js','home-friends.js']){
    const source=files[base+k];
    assert.ok(source,base+k);
    assert.doesNotMatch(source,/https:\/\/asobiroom.net\/api\/|\/api\/player|analytics\.send/);
  }
  for(const path of ['next/asobi-island/index.html','next/grand-prix/grand-prix/index.html'])
    if(files[path])assert.equal(files[path].split('next/awards/listen.js').length,2);
  assert.equal(files['next/core/start.js'].split("new CustomEvent('asobi:ledger'").length,2);
}
if(ids.includes('grand-prix')){
  const client=(p,method='GET')=>nextPrix(new Request(origin+'/dev/platform'+p,
    {method,headers:{Cookie:'sample',Authorization:'sample'}}),env,p);
  for(const path of ['daily-screen.mjs','daily-sync.mjs','daily.css','daily-puzzle.mjs','daily-puzzle.css','daily-diagram.mjs'])
    assert.equal((await client('/grand-prix/'+path)).status,200);
  assert.equal(files['dev-quiz.js'].includes('gpQuizToggle'),homeEntries.daily);
  assert.equal(files['dev-quiz.js'].includes('/grand-prix/'),homeEntries.daily);
  assert.equal(files['dev-quiz.js'].includes('デイリー大会へ'),homeEntries.daily);
  assert.doesNotMatch(files['dev-quiz.js'],/https:\/\/asobiroom.net\/api\//);
  const index=await client('/grand-prix/');
  assert.equal(index.status,200);
  assert.equal(index.headers.get('X-Frame-Options'),'DENY');
  const markup=await index.text();
  assert.match(markup,/asobi-room/);assert.match(markup,/asobi-daily/);assert.match(markup,/href="\/dev\/#builds"/);
  for(const p of ['/grand-prix/darts-frame.html','/grand-prix/race.html']){
    const frame=await client(p,'HEAD');
    assert.equal(frame.body,null);
    assert.equal(frame.headers.get('X-Frame-Options'),'SAMEORIGIN');
    assert.match(frame.headers.get('Content-Security-Policy'),/frame-ancestors 'self'/);
  }
  for(const p of ['/grand-prix/rooms/123456','/grand-prix/daily','/grand-prix/test-assets.mjs',
    '/grand-prix/../README.md','/ops/gp-worker.mjs','/other.js','/billiards/game.js'])
    assert.equal(await client(p),null);
  assert.equal(await client('/grand-prix/prix.mjs','POST'),null);
  assert.equal((await client('/grand-prix/bowling-court.mjs')).status,200);
}
const post=async(headers={},suffix='league')=>{
  const url=new URL('/dev/platform/next/'+suffix,origin);
  const req=new Request(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',
    Cookie:'not-for-arena',Referer:origin+'/',...headers},body:'{}'});
  return nextArena(req,{NEXT_ARENA:{fetch:async(dst,opts)=>{
    assert.equal(dst,'https://next-arena.invalid/dev/platform/next/league');
    assert.deepEqual(opts.headers,{Origin:origin,'Content-Type':'application/json'});
    assert.equal(await new Response(opts.body).text(),'{}');
    return new Response('OK');
  }}},url);
};
assert.equal((await post()).status,200);
assert.equal((await post({Origin:'https://wrong.invalid'})).status,403);
assert.equal((await post({},'league?unexpected=1')).status,403);
assert.equal((await post({},'rooms/100000')).status,404);
assert.equal((await post({'Content-Type':'text/plain'})).status,404);
assert.equal((await post({'Content-Length':'801'})).status,413);
async function privateTable(socket=false,overrides={},search=''){
  const url=new URL('/dev/platform/table/'+(socket?'123456':'ticket')+search,origin);
  const protocol='asobi.table.v1, tt.'+'f'.repeat(32);
  const expected=socket?{Origin:origin,Upgrade:'websocket','Sec-WebSocket-Protocol':protocol}:
    {Origin:origin,'Content-Type':'application/json'};
  const req=new Request(url,{method:socket?'GET':'POST',body:socket?undefined:'{}',
    headers:{Cookie:'do-not-send',Referer:'private',Authorization:'do-not-send',...expected,...overrides}});
  return nextTable(req,{NEXT_TABLE:{fetch:async(dst,params)=>{
    assert.equal(dst,'https://table.invalid'+url.pathname);
    assert.deepEqual(params.headers,expected);
    if(!socket)assert.equal(await new Response(params.body).text(),'{}');
    return new Response('OK');
  }}},url);
}
for(const ws of [false,true]){
  assert.equal((await privateTable(ws)).status,200);
  assert.equal((await privateTable(ws,{Origin:'https://wrong.invalid'})).status,403);
  assert.equal((await privateTable(ws,{},'?x=1')).status,403);
}
assert.equal((await privateTable(false,{'Content-Length':'801'})).status,413);
assert.equal((await privateTable(true,{'Sec-WebSocket-Protocol':'asobi.table.v1'})).status,403);
const tiny=pack({'next/audio/clip.mp3':Buffer.from('0123456789')},rev);
const sound=(await load(tiny.source)).default;
for(const [range,status,bytes] of [['bytes=0-1',206,'01'],['bytes=7-',206,'789'],['bytes=-2',206,'89'],['bytes=11-14',416,'']]){
  const r=await sound.fetch(new Request('https://next-assets.invalid/next/audio/clip.mp3',{headers:{range}}));
  assert.equal(r.status,status);
  assert.equal(await r.text(),bytes);
}
const guide=await featureOverlay({method:'GET'},'/guides/kyudo/index.html',new Response('<main></main>'));
assert.match(await guide.text(),/study-wind/);
for(const [slug,hashes] of Object.entries({
  'zero-dive':['study-units','study-revisit'],'choice-ten':['study-quiz'],'dobon-quiz':['study-last-mammals','study-last-primes','study-last-songs'],
  shogi:['study-mate'],reversi:['study-corner'],darts:['study-60','study-21','study-double'],bowling:['study-10','study-split'],
  'crystal-pop':['study-chain'],kyudo:['study-wind','study-far']
})){
  for(const doc of ['index.html','']){
    const marker='<section class="prior"><h2>もとの教材</h2></section>';
    const src='<main>'+marker+'</main>';
    const r=await featureOverlay({method:'GET'},'/guides/'+slug+'/'+doc,new Response(src));
    assert.equal(r.headers.get('X-Asobiroom-Next'),rev);
    const text=await r.text();
    assert(text.includes(marker));
    for(const h of hashes)assert(text.includes('#'+h+'"'));
  }
}
assert.equal(circuit.length,12);
assert.equal(merit({best:Object.fromEntries(circuit.map(s=>[s.id,{score:s.max}]))}).level,'皆伝');
assert.equal(training('standard',31),undefined);
assert.equal(challengeRoute(null),undefined);

// Storage and URL boundary with no identifying account state.
const data=new Map();
const app={window:{},document:{
  currentScript:{dataset:{game:'kyudo'},src:origin+'/dev/refresh/next/core/start.js'},
  dispatchEvent(){}},CustomEvent:class {},navigator:{},location:new URL(origin+'/kyudo.html?login=private'),
  localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},
  URL,Uint8Array,TextEncoder,TextDecoder,atob,btoa};
runInNewContext(files['next/core/start.js'],app);
const api=app.window.AsobiNext;
const base={mode:'tour-1',score:3,unit:'中',label:'春の会',params:{stage:1},seed:circuit[0].seed};
const url=api.challengeURL({...base,name:'private'});
assert(url.startsWith(origin+'/dev/kyudo/#ch=')&&!url.includes('login'));
app.location=new URL(url);
assert.equal(challengeRoute(api.challenge()).id,1);
assert.equal(api.challenge().name,undefined);
assert.equal(api.challenge('tour-2'),null);
for(const params of [{x:[]},{type:{event:'send'}},{constructor:3},{secret:'z'.repeat(51)}])
  assert.equal(api.challengeURL({...base,params}),null);
await api.finish({...base,id:'same'});
await api.finish({...base,id:'same'});
assert.equal(api.book().n,1);
for(let i=0;i<60;i++)await api.finish({...base,score:i%5});
assert.equal(api.book().history.length,48);
assert.equal(api.book().best['tour-1'].score,4);
// Foreground time is sampled only when a real round signals its boundaries.
// Exercise overlapping stop reasons, page unload and impossible time jumps.
const handlers=new Map();
const listen=(k,fn)=>{assert(!handlers.has(k));handlers.set(k,fn);};
let now=200;
app.performance={now:()=>now};
app.document.addEventListener=app.window.addEventListener=listen;
assert.equal(handlers.size,0);
api.activity('start');
now+=2100;app.document.hidden=true;handlers.get('visibilitychange')();
now+=700;api.activity('hold');
now+=20000;app.document.hidden=false;handlers.get('visibilitychange')();
now+=12000;handlers.get('asobi:pause')();
now+=2000;api.activity('resume');
now+=4000;handlers.get('asobi:resume')();
now+=6300;
assert.equal((await api.finish({...base,seconds:55555})).item.seconds,8);
assert.equal((await api.finish({...base,seconds:123})).item.seconds,undefined);
api.activity('start');
now+=9000;handlers.get('pagehide')();
assert.equal((await api.finish(base)).item.seconds,undefined);
api.activity('start');
now+=604800000;
assert.equal((await api.finish(base)).item.seconds,undefined);
assert.equal(handlers.size,4);
const key=[...data.keys()][0];
data.set(key,'damaged');
assert.equal(await api.finish(base),null);
assert.equal(data.get(key),'damaged');
console.log('PASS',ids.join(','),bundle.files+(world?.files||0),'static assets and responses, module syntax, playback ranges, tour, save, challenge');
