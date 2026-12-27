// node --experimental-vm-modules ops/next/treasure-rail/test-build.mjs <fixture root>
import {SourceTextModule} from 'node:vm'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join,posix} from 'node:path'
import assert from 'node:assert/strict'
import {base} from './asset-base.mjs'
import {assets,apply} from './apply.mjs'
const root=process.argv[2]
const original=base(root)
const h='treasure-rail/'
const files={...original,untouched:'existing work'}
function rejected(input){
  const clone={...input}
  assert.throws(()=>apply(input))
  assert.deepEqual(input,clone)
}
for(const [k,v] of Object.entries(original)){
  rejected({...original,[k]:v+' '})
  rejected({...original,[k]:undefined})
}
for(const asset of assets)rejected({...original,[h+asset]:'other work'})
apply(files)
rejected(files)
assert.equal(files.untouched,'existing work')
for(const path of ['ride.mjs','quiz.mjs','style.css'])assert.equal(files[h+path],original[h+path])
const changed=Object.keys(files).filter(k=>k!== 'untouched'&&files[k]!==original[k])
const keys=Object.keys(files).filter(k=>k.startsWith(h))
let bytes=0,zipped=0
for(const key of keys){
  assert.match(key,/^treasure-rail\/[a-z-]+\.(?:html|css|js|mjs)$/)
  const source=files[key]
  assert.doesNotMatch(source,/https?:\/\/(?!www\.w3\.org)/)
  if(changed.includes(key)){
    bytes+=Buffer.byteLength(source)
    zipped+=gzipSync(source,{level:9}).length
  }
  if(!/\.m?js$/.test(key))continue
  new SourceTextModule(source,{identifier:key})
  for(const [,name] of source.matchAll(/(?:from\s*|import\()['"]([^'"]+)['"]/g)){
    if(name==='/dev/refresh/next/core/qr.js')continue
    const target=posix.normalize(posix.join(h,name))
    if(name.startsWith('./vendor/')){
      assert(name.endsWith('.min.js')&&!name.includes('..'))
      assert(readFileSync(join(root,'billiards',name)).length>10000)
    }else assert(Object.hasOwn(files,target),key+' -> '+name)
  }
}
const markup=files[h+'index.html']
const ids=Array.from(markup.matchAll(/\bid="([^"]+)"/g),m=>m[1])
assert.equal(new Set(ids).size,ids.length)
assert(markup.includes('noindex,nofollow')&&markup.includes('./asobi-runtime.js'))
assert(!markup.includes('next/core/start.js'))
console.log('PASS 11 immutable inputs and asset conflicts, local dependencies, syntax, all original quizzes and rides preserved',
  {total:keys.length,added:assets.length,changed:changed.length,bytes,zipped})
