// Worker correctness, content hashes, errors and Safari range probes.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {strict as assert} from 'node:assert';
import {serve} from './local.mjs';
import {cinema} from './private.mjs';
import {reel} from './serve.mjs';
import {views} from './collect.mjs';
import {sha} from '../assets.mjs';

export async function checks(dir,data,subset){
  const {files,tags}=views(data,subset);
  const paths=Object.keys(files);
  const first=paths[0];
  assert.throws(()=>views({}));
  assert.throws(()=>views({...data,unknown:data[Object.keys(data)[0]]},subset));
  const privateReq=(path,init)=>new Request('https://cinema.invalid'+path,init);
  for(const headers of [{Cookie:'credentials'},{Authorization:'credentials'}])
    assert.equal((await cinema(privateReq(first,{headers}),{},files)).status,404);
  assert.equal((await cinema(new Request('https://client.invalid'+first),{},files)).status,404);
  assert.equal((await cinema(privateReq(first),{},files)).status,503);
  assert.equal((await cinema(privateReq(first),{REELS:{fetch:()=>new Response('invalid')}},files)).status,502);
  const bytes=files[first][0];
  const sameLength={REELS:{fetch:()=>new Response(new Uint8Array(bytes))}};
  assert.equal((await cinema(privateReq(first),sameLength,files)).status,502);
  const small=privateReq(first,{headers:{Range:'bytes=0-1'}});
  const probed=await cinema(small,{REELS:{fetch:async(url,init)=>{
    assert.deepEqual(init,{headers:{Range:'bytes=0-1'}});
    return new Response(new Uint8Array([4,1]),{status:206,headers:{'Content-Range':'bytes 0-1/'+bytes}});
  }}},files);
  assert.equal(probed.status,206);
  assert.deepEqual([...new Uint8Array(await probed.arrayBuffer())],[4,1]);
  assert.equal((await cinema(small,{REELS:{fetch:()=>new Response(null,{status:206})}},files)).status,502);
  const path='/dev/refresh/next/reels';
  const u=new URL(path+first,'https://asobiroom-dev.aza106302.workers.dev');
  assert.equal((await reel(new Request(u),{},u,tags)).status,503);
  assert.equal((await reel(new Request('https://else.invalid/'),{},u,tags)).status,404);
  const invalid={NEXT_CINEMA:{fetch:(to,{method,headers})=>{
    assert.equal(to,'https://cinema.invalid'+first);
    assert.equal(method,'GET');
    assert.deepEqual([...headers.keys()],['range']);
    return new Response('stale',{headers:{ETag:'"old"'}});
  }}};
  const h={Range:'bytes=0-1',Cookie:'sample',Authorization:'sample',Referer:'https://client.invalid/'};
  assert.equal((await reel(new Request(u,{headers:h}),invalid,u,tags)).status,502);
  const mf=await serve(dir,data,subset);
  try{
    const url=(await mf.ready).origin+path;
    const fetchPath=(file,headers={},method='GET')=>mf.dispatchFetch(url+file,{method,headers});
    for(const [file,[length,digest]] of Object.entries(files)){
      const resp=await fetchPath(file,h);
      assert.equal(resp.status,206,file+' range');
      assert.match(resp.headers.get('X-Robots-Tag'),/noindex/);
      assert.equal(resp.headers.get('Cross-Origin-Resource-Policy'),'same-origin');
      assert.match(resp.headers.get('Cache-Control'),/private/);
      assert.equal(resp.headers.get('Content-Range'),'bytes 0-1/'+length);
      const firstTwo=Buffer.from(await resp.arrayBuffer());
      const tag='"'+digest+'"';
      assert.equal(resp.headers.get('ETag'),tag);
      const head=await fetchPath(file,{},'HEAD');
      assert.equal(head.status,200);
      assert.equal(Number(head.headers.get('content-length')),length);
      assert.equal((await head.arrayBuffer()).byteLength,0);
      const full=await fetchPath(file);
      assert.equal(full.status,200);
      assert.equal(full.headers.get('Content-Type'),'video/'+file.split('.').pop());
      const body=Buffer.from(await full.arrayBuffer());
      assert.equal(sha(body),digest);
      assert.deepEqual(body.subarray(0,2),firstTwo);
      assert.equal((await fetchPath(file,{'If-None-Match':tag})).status,304);
      for(const [range,start,end] of [['bytes=-131',length-131,length],['bytes=17-',17,length],
        ['bytes=17-105',17,106],['bytes=229-10000000',229,length]]){
        const r=await fetchPath(file,{Range:range,'If-Range':tag});
        assert.equal(r.status,206);
        assert.deepEqual(Buffer.from(await r.arrayBuffer()),body.subarray(start,end));
      }
    }
    for(const range of ['bytes=900000-','bytes=3-2','bytes=0-1,3-4','bytes=-0','bytes=-','x']){
      const r=await fetchPath(first,{Range:range});
      assert.equal(r.status,416);
      assert.equal(r.headers.get('Content-Range'),'bytes */'+files[first][0]);
    }
    const r=await fetchPath(first,{Range:'bytes=0-1','If-Range':'"other"'});
    assert.equal(r.status,200);
    assert.equal(sha(Buffer.from(await r.arrayBuffer())),files[first][1]);
    for(const file of [first+'?query=1',first+'.js','/','/not-listed.webm','/cinema.mjs'])
      assert.equal((await fetchPath(file)).status,404);
    assert.equal((await fetchPath(first,{},'POST')).status,405);
    console.log('PASS',paths.length,'original clips, ephemeral asset worker, all digests, ranges and private cache');
  }finally{await mf.dispose();}
}

if(import.meta.main){
  const [,,dir,review]=process.argv;
  const data=JSON.parse(readFileSync(review||new URL('./manifest.json',import.meta.url),'utf8'));
  const conf=JSON.parse(readFileSync(join(dir,'wrangler.jsonc'),'utf8'));
  assert(!conf.workers_dev&&!conf.preview_urls&&!conf.routes.length&&!conf.d1_databases);
  assert.equal(conf.assets.run_worker_first,true);
  await checks(dir,data);
}
