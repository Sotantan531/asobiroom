// Verify that the merger delivers the whole current client, including
// unchanged hashed modules. Old chunks remain at the original address.
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {sha} from '../assets.mjs';
const prefix='next/asobi-island/';
const env=process.env;
const actual=JSON.parse(readFileSync(process.argv[2]));
const source=env.NEXT_ISLAND_BASE,release=env.NEXT_ISLAND_CANDIDATE;
const files=readdirSync(release,{recursive:true,withFileTypes:true})
  .filter(e=>e.isFile()).map(e=>resolve(e.parentPath,e.name).slice(resolve(release).length+1));
assert(files.length>100);
let bytes=0,patched=0;
for(const path of files){
  const expected=readFileSync(resolve(release,path));
  const next=actual[prefix+path];
  if(next!=null)patched++;
  const candidate=next??readFileSync(resolve(source,path));
  assert.equal(sha(candidate),sha(expected),path);
  bytes+=expected.byteLength;
}
assert.equal(Object.keys(actual).filter(k=>k.startsWith(prefix)).length,patched);
console.log('ASOBI ISLAND',files.length,'files checked',patched,'changed',bytes,'bytes');
