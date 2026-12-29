// Synthetic fixtures only. Never import a production or shared DEV worker.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readModules,inspectModules,verifyBindings} from './verify-portal.mjs';

const body={
  'worker.js':"import './other.mjs';\r\n",
  'home-library.mjs':"export const title='聖堂';\n",
  'dev-progress.mjs':"export const start=1;",
  'other.mjs':"export const label='庭園';\r\n\r\n",
};
function pack(source=body) {
  const marker='--test-41b0163';
  const parts=Object.entries(source).map(([k,v])=>marker+'\r\n'+
    'Content-Disposition: form-data; name="'+k+'"; filename="'+k+'"\r\n'+
    'Content-Type: application/javascript+module\r\n\r\n'+v+'\r\n');
  return parts.join('')+marker+'--\r\n';
}

test('multipart preserves JS and unicode, CRLF and terminal blank lines',()=>{
  const modules=readModules(pack());
  assert.deepEqual({...modules},body);
  for(const bad of [pack().slice(0,-3),pack().replace('name="worker.js"','name="test.js"'),
      pack().replace('javascript+module','octet-stream'),pack({...body,'../a.js':'1'}),
      pack({...body,'a.js':'\ufffd'}),pack({...body,'a.js':''}),
      pack().replaceAll('other.mjs','worker.js')]) {
    assert.throws(()=>readModules(bad));
  }
});

test('audit separates changes to the game route from unrelated edits',async()=>{
  const a=await inspectModules(body);
  const b=await inspectModules({...body,'cathedral-preview.mjs':'export {}'});
  assert.equal(a.bytes,new TextEncoder().encode(Object.values(body).join('')).length);
  assert.equal(b.count,5);
  assert.equal(a.untouched,1);
  assert.equal(b.shared,a.shared);
  assert.notEqual(b.all,a.all);
  assert.notEqual((await inspectModules({...body,'other.mjs':body['other.mjs']+' '})).shared,a.shared);
  assert.deepEqual(await inspectModules(Object.fromEntries(Object.entries(body).reverse())),a);
});

test('keep all existing bindings, including secrets inherited by name',()=>{
  const base=[
    {type:'secret_text',name:'TEST_LOGIN'},
    {type:'service',name:'OTHER',service:'fixture'},
    {type:'plain_text',name:'EXAMPLE',text:'test'},
  ];
  const game={type:'service',name:'CATHEDRAL_PREVIEW',service:'asobiroom-sector-11-dev'};
  const good=[...base,game];
  assert.deepEqual(verifyBindings(base,good),{preserved:3,total:4});
  assert.deepEqual(verifyBindings(good,[...good].reverse()),{preserved:3,total:4});
  for(const bad of [base,good.slice(1),[...good,game],[...base,{...game,service:'wrong'}],
      good.map(b=>b.name==='EXAMPLE'?{...b,text:'modified'}:b),
      good.map(b=>b.name==='OTHER'?{...b,service:'another'}:b)]) {
    assert.throws(()=>verifyBindings(base,bad));
  }
});
