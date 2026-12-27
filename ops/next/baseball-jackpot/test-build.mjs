import {source,library} from './test-kit.mjs';
import {apply,list} from './apply.mjs';
import {roomPatch} from './room-patch.mjs';
import {patch} from '../table-core/patch.mjs';
import assert from 'node:assert/strict';
const dir='labs/baseball-jackpot/',common='labs/jackpot/room.js',prefix='next/baseball-jackpot/';
const files={...source};
apply(files);
for(const [key,value] of Object.entries(source))if(![dir+'game.js',dir+'index.html',common].includes(key))assert.equal(files[key],value);
for(const [k,v] of [[common,''],[dir+'index.html',source[dir+'index.html'].repeat(2)],[dir+'game.js',''],[prefix+'venue.js','later']]){
  const raw={...source,[k]:v},before={...raw};
  assert.throws(()=>apply(raw));assert.deepEqual(raw,before);
}
const original={...files};
assert.throws(()=>apply(files));assert.deepEqual(files,original);
const same=patch(files,import.meta.url);
roomPatch(same,files);same.commit();
assert.equal(files[common],original[common]);
const broken={...files,[common]:files[common].replace('expansion?.finish(s)','')};
assert.throws(()=>roomPatch(patch(broken,import.meta.url),broken));
const lib=library(files);
await lib.check(dir+'game.js');
await lib.check('labs/dungeon-jackpot/game.js');
for(const path of list.filter(k=>k.endsWith('.js')))await lib.check(prefix+path);
const {ledger}=await lib.load(prefix+'ledger.js');
const {archive}=await lib.load(prefix+'archive.js');
const {begin,act,evaluate}=await lib.load(prefix+'season.js');
const {plans}=await lib.load(prefix+'clubs.js');
const store=new Map(),areas=()=>({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)});
const valid=s=>s?.version===1;
const current=()=>ledger('legacy',()=>{},valid,areas);
const previous={pace:1,backup:{version:1,phase:'choose'},past:{version:1,phase:'ending'}};
store.set('legacy',JSON.stringify(previous));
assert.deepEqual(current().read(),previous);
for(const raw of ['bad','null','{}x','{"v":2}',JSON.stringify({...previous,backup:{version:2}})]){
  store.set('legacy',raw);
  const key=current();
  key.read();key.write(previous);
  assert.ok(key.failed);
  assert.equal(store.get('legacy'),raw);
}
const slot=()=>archive(areas),dual=slot();
for(let j=0;j<11;j++){
  const source=slot();
  const s=begin(719+j);
  function go(...a){assert.ok(act(s,a));assert.ok(source.save(s));}
  while(s.stage!=='podium'){
    if(s.stage==='camp'){
      go('camp',0,plans(s)[0]);go('camp',1,plans(s)[1]);go('begin');
    }else if(s.live)go('pitch',s.live.record.length%3,null);
    else go('next');
  }
  const current=slot().data;
  assert.equal(current.played,j+1);
  assert.equal(current.archive.length,Math.min(8,j+1));
  assert.equal(current.archive[0].points,evaluate(s).points);
}
assert.equal(dual.save(begin(14)),false);
const {key}=await lib.load(prefix+'archive.js');
for(const raw of ['bad','null','{"v":2}','{"v":1,"archive":[{}],"active":null}']){
  store.set(key,raw);
  const a=slot();a.save(begin(15));
  assert.ok(a.warning);
  assert.equal(store.get(key),raw);
}
console.log('PASS',lib.count,'linked modules / guarded shared hooks / original and separate archives / stale saves / retained finals');
