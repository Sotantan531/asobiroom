// The test supplies a minimal signed-in router on a disposable origin.
// Keep credentials, real gateway code, binary payloads and save data out.
import {integrate} from '../gateway.mjs';
import {inject} from '../build.mjs';
import {sha} from '../assets.mjs';
import {inputs,portal,materialize} from './overlay.mjs';
import assert from 'node:assert/strict';

const games=Object.keys(inputs);
let controller=[
  'function router(req,env,u,ok){',
  '  const p=u.pathname,headers={};',
  '  if(!ok)return page(403);',
  "  if(p.startsWith('/dev/refresh/next/'))return nextAsset(req,env,u);",
  "  if(p.startsWith('/dev/platform/next/'))return nextArena(req,env,u);"
];
const arms={
  'kanji-travelers':"    const res=await env.KANJI_PREVIEW.fetch('https://kanji-assets.invalid'+path,{method:req.method});",
  'treasure-rail':"    const res=await railPreview.fetch(new Request('https://rail-assets.invalid'+path,{method:req.method}));"
};
const result={},meta={},paths={};
for(const id of games){
  const original=materialize(id);
  assert.equal(Object.keys(original).length,id==='treasure-rail'?11:19);
  const bytes=await portal(result,id,files=>{
    files[id+'/game.js']+='\n// Current build\n';
    files[id+'/tools.mjs']='export const run=1;\n';
  },inject);
  assert(bytes>200000);
  assert(result['next/'+id+'/index.html'].includes('next/core/start.js'));
  assert(!result['next/'+id+'/style.css']);
  assert.equal(Object.keys(result).filter(k=>k.startsWith('next/'+id+'/')).length,3);
  paths[id]=['game.js','index.html','tools.mjs'];
  meta[id]={bytes};
  controller.push(
    "  if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/"+id+"/')){",
    "    if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers});",
    "    const path=p.slice('/dev/"+id+"'.length);",
    arms[id],
    "    // original version "+inputs[id].rev,
    '    return res;',
    '  }'
  );
}
controller.push('  return page(404);','}');
const qa='// Embedded only in the authenticated portal.\nfunction platformQA(){\nconst builds = {};\n}';
const src=controller.join('\n')+'\nconst text='+JSON.stringify(qa)+'+\')()</script>\';';
const mods={'worker.js':src,'next-gateway.mjs':'pending'};
const patch={changes:{},changes03:{},revision:'c'.repeat(40),meta,gateway:'after',portal:paths};
const out=await integrate(mods,patch,sha);
assert.deepEqual(await integrate(out,patch,sha),out);
const fallback={fetch:()=>new Response('unchanged')};
const run=Function('page','nextAsset','railPreview','RENEWAL_HOST',out['worker.js'].replace('function router','async function router')+'\nreturn router;')(
  status=>new Response(null,{status}),
  (req,env,{pathname})=>{
    assert(!req.headers.has('Cookie'));
    assert(!req.headers.has('Authorization'));
    return new Response(pathname+':'+req.method);
  },fallback,'test.invalid'
);
for(const id of games){
  const get=async(path,method='GET',ok=true)=>{
    const url=new URL('https://test.invalid/dev/'+id+'/'+path);
    const req=new Request(url,{method,headers:{Cookie:'local',Authorization:'fixture'}});
    return run(req,{KANJI_PREVIEW:fallback},url,ok);
  };
  for(const path of ['',...paths[id]]){
    assert.equal((await get(path,'GET',false)).status,403);
    assert.equal((await get(path,'POST')).status,405);
    for(const m of ['GET','HEAD'])assert.equal(await (await get(path,m)).text(),'/dev/refresh/next/'+id+'/'+(path||'index.html')+':'+m);
  }
  for(const path of ['style.css','sound/beach.mp3','vendor/three.min.js','tile.webp'])
    assert.equal(await (await get(path)).text(),'unchanged');
  await assert.rejects(integrate(mods,{...patch,portal:{...paths,[id]:['index.html','../a.js']}},sha),/Review/);
  await assert.rejects(portal({},id,files=>{files['game.js']='oops';},inject),/output/);
}
console.log('Rail and Travelers origin authentication, stale paths and API boundaries PASS');
