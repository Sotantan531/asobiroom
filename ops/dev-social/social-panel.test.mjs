import {test} from 'node:test';
import assert from 'node:assert/strict';
import {socialResponse} from './social-panel.mjs';
const get=(path='',init={})=>socialResponse(new Request('https://example.test/dev/control/social/'+path,init),{});
test('DEV panel, script and JSON are private and read-only',async()=>{
  for(const path of ['','client.js','state']){
    const r=await get(path);
    assert.equal(r.status,200);
    assert.match(r.headers.get('cache-control'),/no-store/);
    assert.match(r.headers.get('x-robots-tag'),/noindex/);
    assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
    assert.equal((await get(path,{method:'POST'})).status,405);
    assert.equal(await (await get(path,{method:'HEAD'})).text(),'');
  }
  assert.equal((await get('unknown')).status,404);
  assert.equal((await get('state',{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
  assert.equal((await (await get('state')).json()).social.mode,'unavailable');
  assert.match(await (await get('')).text(),/SNS投稿管理/);
});
