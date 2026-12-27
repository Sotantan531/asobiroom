// node --experimental-vm-modules ops/next/table-labs/test.mjs PRIVATE_REFRESH_JSON PRIVATE_LABS_JSON
import assert from 'node:assert/strict';
import {SourceTextModule} from 'node:vm';
import {fixtures,modules} from '../table-core/test-map.mjs';
import {apply} from './apply.mjs';
import {controls} from './library.js';

const files=fixtures(...process.argv.slice(2));
const source={...files},key='labs/table/studio.js';
for(const mutation of [null,source[key]+source[key]]) {
  const conflict={...files,[key]:mutation};
  assert.throws(()=>apply(conflict),/Missing or ambiguous/);
  assert.deepEqual(conflict,{...files,[key]:mutation});
}
apply(files);
const read=modules(files);
await read(key);
let count=0;
for(const path of Object.keys(files)){
  if(source[path]===files[path]||!path.endsWith('.js'))continue;
  assert.ok(!/\bimport\s*\(\s*['"]https?:/u.test(files[path]),path);
  new SourceTextModule(files[path],{identifier:path});
  count++;
}
for(const slug of Object.keys(controls)){
  const html=files['labs/'+slug+'/index.html'];
  assert.ok(html.includes('next/table-labs/desk.css'));
  assert.equal((html.match(/id="clubLibrary"/g)||[]).length,1);
  const rs=await read('labs/'+slug+'/rules.js');
  assert.equal(typeof rs.default,'function');
}
const duplicate={...files};
assert.throws(()=>apply(duplicate));
assert.deepEqual(duplicate,files);
console.log('PASS',Object.keys(controls).length,'studios,',count,'changed modules, private-only imports, conflict guards');
