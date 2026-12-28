// Local only. No session or upstream module is sent to a network service.
// node ops/next/lobby/headers-test.mjs PATCH [PRIVATE_REFRESH_GATEWAY]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {integrate} from '../gateway.mjs';
import {sha} from '../assets.mjs';
import {children} from './pack.mjs';

const {gateway,lobby,revision}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const origin='https://asobiroom-dev.aza106302.workers.dev';
const minimal=`export function refreshGames(req,u,tracker){
  const ext='html',types={html:'text/html'};
  const headers={'X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; frame-src 'none'"};
  const meta={...headers,'Content-Type':types[ext]};
  if(req.method==='HEAD')return new Response(null,{headers:meta});
  return new Response('game',{headers:meta});
}`;
const qa='// Embedded only in the authenticated portal.\nfunction platformQA(){\nconst builds = {};\n}';
const portal=[
  'function router(req,env,u,ok){','  if(!ok)return page(403);',
  "  if(u.pathname.startsWith('/dev/refresh/next/'))return nextAsset(req,env,u);",
  "  if(u.pathname.startsWith('/dev/platform/next/'))return nextArena(req,env,u);",
  "  return refreshGames(req,u,'');",'}',
  'const qa='+JSON.stringify(qa)+'+\')()</script>\';'
].join('\n');
const patch={meta:{},changes:{},changes03:{},gateway,lobby,revision};
const mods={'worker.js':portal,'next-gateway.mjs':'old','refresh-gateway.mjs':minimal};
assert.equal(lobby,true);
assert.equal(children.length,19);
const staged=await integrate(mods,patch,sha);
assert.deepEqual(staged,await integrate(staged,patch,sha));
assert.equal(staged['worker.js'],portal);
await assert.rejects(integrate({...mods,'refresh-gateway.mjs':minimal.replace('DENY','ALLOW')},patch,sha));
await assert.rejects(integrate({...mods,'worker.js':portal.replace('if(!ok)','if(ok)')},patch,sha));
await assert.rejects(integrate(staged,{...patch,lobby:false},sha));
const {lobbyHeaders,nextAsset}=await import('data:text/javascript;base64,'+Buffer.from(gateway).toString('base64'));
const raw={
  'Content-Type':'text/html; charset=utf-8','X-Frame-Options':'DENY','Cache-Control':'private, no-store',
  'Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; frame-src 'none'",
  'X-Preview-Build':revision
};
const env={NEXT_ASSETS:{fetch:async(url,{headers,method})=>{
  assert.equal(url,'https://next-assets.invalid/next/five-bomber/index.html');
  for(const key of ['Cookie','Authorization','Origin','Referer'])assert.ok(!headers.has(key));
  if(headers.has('If-None-Match'))return new Response(null,{status:304,headers:raw});
  return new Response(method==='GET'?'game':null,{headers:raw});
}}};
function request(url,method='GET',more={}){
  return new Request(url,{method,headers:{Cookie:'sample',Authorization:'sample',
    'Sec-Fetch-Site':'same-origin','Sec-Fetch-Dest':'iframe','If-None-Match':'"cached"',...more}});
}
async function run(refresh){
  const source=(await integrate({...mods,'refresh-gateway.mjs':refresh},patch,sha))['refresh-gateway.mjs'];
  const games=Object.fromEntries(children.map(path=>[path.slice('/dev/refresh/'.length),'<html>game</html>']));
  const local=source.replace(/^import [^\n]+;$/gm,'').replace('export function refreshGames','function refreshGames')
    .replace('export function gameFromLibrary','function gameFromLibrary');
  const serve=Function('lobbyHeaders','games',local+'\nreturn refreshGames;')(lobbyHeaders,games);
  const dispatch=Function('page','nextAsset','refreshGames',portal+'\nreturn router;')(
    status=>new Response(null,{status}),nextAsset,serve);
  for(const path of children)for(const method of ['GET','HEAD']){
    const u=new URL(path+'?gpview=1',origin);
    const req=request(u,method);
    assert.equal((await dispatch(req,env,u,false)).status,403);
    const res=await dispatch(req,env,u,true);
    assert.equal(res.status,200,path);
    if(method==='HEAD')assert.equal(res.body,null);
    assert.equal(res.headers.get('X-Frame-Options'),'SAMEORIGIN',path);
    assert.match(res.headers.get('Content-Security-Policy'),/frame-ancestors 'self'/);
    assert.match(res.headers.get('Content-Security-Policy'),/frame-src 'none'/);
    for(const q of ['','?gpview=1&more=1','?gpview=1&gpview=1','?gpview=%31']){
      const bad=new URL(path+q,origin);
      const answer=await dispatch(request(bad,method),env,bad,true);
      assert.equal(answer.headers.get('X-Frame-Options'),'DENY');
      assert.match(answer.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
    }
    for(const bad of [request(u,'POST'),request(u,method,{'Sec-Fetch-Site':'same-site'}),
      request(u,method,{'Sec-Fetch-Site':'cross-site'}),request(u,method,{'Sec-Fetch-Dest':'document'}),
      request(origin+'/other.html')])assert.deepEqual(lobbyHeaders(bad,u,raw),{});
    for(const opts of [{'Content-Type':'application/json'},{'X-Frame-Options':'ALLOW'},
       {'Content-Security-Policy':"default-src 'self'"},{'Content-Security-Policy':"frame-ancestors 'none';frame-ancestors 'none'"}])
      assert.deepEqual(lobbyHeaders(req,u,{...raw,...opts}),{});
  }
}
await run(minimal);
if(process.argv[3])await run(readFileSync(process.argv[3],'utf8'));
for(const path of ['/dev/refresh/shogi/','/dev/refresh/shogi/index.js','/dev/home-library/',
    '/dev/platform/grand-prix/','/dev/platform/social/friends','/dev/refresh/next/world/index.html']){
  const url=new URL(path+'?gpview=1',origin);
  assert.deepEqual(lobbyHeaders(request(url),url,raw),{});
}
const bad=new URL(children[0]+'?gpview=1','https://unrelated.invalid');
assert.deepEqual(lobbyHeaders(request(bad),bad,raw),{});
console.log('PASS 19 GP views, private GET/HEAD, scoped header exception and no credential forwarding');
