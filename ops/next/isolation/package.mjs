// Bundle only the authenticated game output and check it with an isolated
// request handler. Never read or emit the existing managed login worker.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {SourceTextModule} from 'node:vm';
import assert from 'node:assert/strict';
import {apply} from '../sector-11/apply.mjs';
import {compose,integrateChapel} from './chapel.mjs';
import {sha} from '../assets.mjs';

const [input,output,revision]=process.argv.slice(2);
const html=readFileSync(input,'utf8');
const {files,update}=await compose(html,process.env.NEXT_VENDOR,revision,apply);
const fixture=`export default {async fetch(request){const ok=request.headers.has('X-Fixture');if(!ok)return new Response('login',{status:401});if(!["GET","HEAD"].includes(request.method))return new Response('noindex',{status:405});return new Response('noindex');}};`;
const merged=await integrateChapel({'standard.js':'export default '+JSON.stringify(html)+';','worker.js':fixture},update,sha);
await assert.rejects(integrateChapel({'standard.js':'export default "other";','worker.js':fixture},update,sha));
await assert.rejects(integrateChapel({'standard.js':'export default '+JSON.stringify(html)+';','worker.js':fixture.replace('if(!ok)return','if(true)return')},update,sha));
const script=raw=>'data:text/javascript;base64,'+Buffer.from(raw).toString('base64');
const bridge=merged['chapel-bridge.js'].replace('"./chapel-assets.js"',()=>JSON.stringify(script(merged['chapel-assets.js'])));
const worker=merged['worker.js'].replace('"./chapel-bridge.js"',()=>JSON.stringify(script(bridge)));
const entry=(await import(script(worker))).default;
const origin='https://asobiroom-test.aza106302.workers.dev';
async function get(path,ok=true,method='GET',headers={}){
  const request=new Request(origin+path,{method,headers:{...(ok?{'X-Fixture':'test',Authorization:'test',Cookie:'secret=fixture'}:{}),...headers}});
  return entry.fetch(request,{NEXT_ARENA:{fetch(dest,opts){
    assert.equal(dest,'https://next-arena.invalid/dev/platform/next/rooms/new');
    assert.deepEqual(opts.headers,{Origin:origin,Upgrade:'websocket'});
    return new Response('Allowed in local test');
  }}});
}
for(const [path,data] of Object.entries(files)){
  if(path.endsWith('index.html'))continue;
  if(path.endsWith('.js'))new SourceTextModule(data);
  const full='/'+path;
  assert.equal((await get(full,false)).status,401);
  const res=await get(full);
  assert.equal(res.status,200,full);
  assert.equal(res.headers.get('X-Preview-Build'),revision);
  assert.equal(sha(await res.text()),sha(data));
  assert.equal((await get(full,true,'HEAD')).body,null);
  assert.equal((await get(full,true,'GET',{'If-None-Match':res.headers.get('ETag')})).status,304);
  assert.equal((await get(full,true,'POST')).status,405);
}
assert.equal((await get('/sector-11/next/nothing/file.js')).status,404);
const ws='/dev/platform/next/rooms/new';
const socket={Origin:origin,Upgrade:'websocket'};
assert.equal((await get(ws,false,'GET',socket)).status,401);
assert.equal((await get(ws,true,'GET',{...socket,Origin:'https://spoof.invalid'})).status,403);
assert.equal((await get(ws,true,'GET',socket)).status,200);
assert.equal((await get(ws+'?extra',true,'GET',socket)).status,403);
assert.equal((await get(ws.replace('new','pair'),true,'GET',socket)).status,404);
assert.equal((await get('/dev/platform/next/league',true,'POST',socket)).status,404);
const previousDir=process.argv[6];
if(previousDir){
  const old=JSON.parse(readFileSync(join(previousDir,'chapel.json'),'utf8'));
  const verified=JSON.parse(readFileSync(join(previousDir,'verified.json'),'utf8'));
  assert.equal(old.input,update.input);
  assert.equal(old.revision,verified.rev);
  const source={'worker.js':merged['worker.js'],'standard.js':old.document,
    'chapel-bridge.js':old.bridge,'chapel-assets.js':old.assets};
  const previous={revision:old.revision};
  for(const key of ['standard.js','chapel-bridge.js','chapel-assets.js']){
    previous[key]=sha(source[key]);
    assert.equal(previous[key],verified.h[key],key);
  }
  update.previous=previous;
  await assert.rejects(integrateChapel(source,{...update,previous:null},sha));
  for(const key of ['standard.js','chapel-bridge.js','chapel-assets.js'])
    await assert.rejects(integrateChapel({...source,[key]:source[key]+' '},update,sha));
  const result=await integrateChapel(source,update,sha);
  for(const key of Object.keys(merged))assert.equal(sha(merged[key]),sha(result[key]),key);
  console.log('Existing isolated login retained, all previously verified module hashes and drift checks PASS');
}
const sizes=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,Buffer.byteLength(v)]));
const sizesGzip=gzipSync(Object.values(merged).join('\n')).length;
assert(sizesGzip<2800000);
mkdirSync(output,{recursive:true});
const report={revision,entries:Object.keys(files).length,sizesGzip,bytes:Object.values(sizes).reduce((a,b)=>a+b,0),
 hashes:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,sha(v)]))};
for(const [name,body] of Object.entries({'chapel.json':update,'report.json':report,'merge.js':integrateChapel.toString()}))
  writeFileSync(join(output,name),typeof body==='string'?body:JSON.stringify(body),{mode:0o600});
console.log('Chapel fixture authorization, same-origin WebSocket guard, isolated assets, HEAD, 304 PASS',revision.slice(0,8),report.entries,sizesGzip);

const portal=process.argv[5];
if(portal){
  const portalEntry={updated:new Date().toISOString(),bytes:report.bytes,changes:'残響調査の礼拝堂、3つの結末。2人の通信協力・調査員と監視役の交代、資料コードの交換。5作の脱出後に「零号室 水時計」を開室。'};
  for(const name of ['patch.json','report.json']){
    const path=join(portal,name);
    const data=JSON.parse(readFileSync(path,'utf8'));
    assert.equal(data.revision??data.rev,revision,'Portal commit must match the chapel build');
    assert(!data.meta['sector-11']);
    for(const id of ['sector-01','sector-02','sector-03','sector-04']){
      if(data.meta[id])data.meta[id].changes+=' 5作の脱出後に「零号室 水時計」を開室。';
    }
    data.meta['sector-11']=portalEntry;
    writeFileSync(path,JSON.stringify(data),{mode:0o600});
  }
}
