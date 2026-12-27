// Exercise the real router transform twice against an isolated, disposable
// example. Keep private code, cookies and account IDs out of the checkout.
import assert from 'node:assert/strict';
import {integrate} from '../gateway.mjs';
import {applyIsland} from './overlay.mjs';
import {sha} from '../assets.mjs';

const files={};
applyIsland(files);
const dir='next/asobi-island/';
const island=Object.keys(files).map(k=>k.slice(dir.length));
assert(island.length>0&&island.includes('index.html'));
const js=files[dir+'index.html'].match(/src="\.\/(assets\/index-[\w-]+\.js)"/)[1];
assert(island.includes(js));
assert.throws(()=>applyIsland(files),/Review new/);
assert.throws(()=>applyIsland({},'same','same'),/both/);
const system=[
  'function islandPreview(req, env, u, tracker) {',
  "  const part = u.pathname.slice('/dev/asobi-island'.length);",
  "  const ws = part.startsWith('/online/');",
  "  const asset = part === '/index.html' ? '/' : part;",
  "  return env.ISLAND_PREVIEW.fetch(new Request('https://island.invalid'+asset, {method:req.method}));",
  '}',
  'function router(req,env,u,ok){',
  'if(!ok)return page(403);',
  "if(u.pathname.startsWith('/dev/asobi-island/'))return islandPreview(req,env,u,devTracker);",
  "if(u.pathname.startsWith('/dev/refresh/next/'))return nextAsset(req,env,u);",
  'return nextArena(req,env,u);',
  '}'
].join('\n');
const qa='// Embedded only in the authenticated portal.\nfunction platformQA(){\nconst builds = {};\n}';
const code=system+'\nconst text='+JSON.stringify(qa)+'+\')()</script>\';';
const mods={'worker.js':code,'next-gateway.mjs':'old'};
const patch={island,changes:{},changes03:{},revision:'c'.repeat(40),meta:{'asobi-island':{}},gateway:'after'};
const out=await integrate(mods,patch,sha);
assert.deepEqual(await integrate(out,patch,sha),out);
const route=Function('page','nextAsset','devTracker',out['worker.js']+'\nreturn router;')(
  status=>new Response(null,{status}),
  (req,env,{pathname})=>new Response('new '+pathname+' '+req.method),null
);
const env={ISLAND_PREVIEW:{fetch:req=>new Response('old '+new URL(req.url).pathname)}};
async function get(path,ok=true,method='GET'){
  const url=new URL('https://test.invalid/dev/asobi-island/'+path);
  return route(new Request(url,{method}),env,url,ok);
}
for(const path of ['',...island,'online/new'])assert.equal((await get(path,false)).status,403);
for(const path of ['','index.html',js]){
  const asset='/dev/refresh/'+dir+(path||'index.html');
  assert.equal(await (await get(path)).text(),'new '+asset+' GET');
  assert.equal(await (await get(path,true,'HEAD')).text(),'new '+asset+' HEAD');
}
for(const path of ['assets/index-last.js','room/asobi-runtime.js','online/new','online/AB1234','room/icon-192.png'])
  assert.equal(await (await get(path)).text(),'old /'+path);
await assert.rejects(integrate(mods,{...patch,island:['index.html','../test']},sha),/Review island/);
await assert.rejects(integrate({...mods,'worker.js':code.replace('if(!ok)','if(ok)')},patch,sha),/DEV guard/);
console.log('Island gateway / auth / old assets / online / idempotence',island.length,'changed assets');
