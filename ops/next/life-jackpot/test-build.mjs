// node --experimental-vm-modules ops/next/life-jackpot/test-build.mjs PRIVATE_REFRESH_MAP
import {SourceTextModule} from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {apply} from './apply.mjs';
const map=JSON.parse(readFileSync(process.argv[2],'utf8'));
const game='labs/life-jackpot/',core=game+'forty/',prefix='next/life-jackpot/';
for(const [key,body] of [[game+'index.html',''],[core+'main.js',map[core+'main.js'].repeat(2)],
  [core+'audio/index.js',''],[core+'journal.js',''],[prefix+'pier.js','existing']]){
  const fixture={...map,[key]:body},before={...fixture};
  assert.throws(()=>apply(fixture));
  assert.deepEqual(fixture,before);
}
const patched={...map};
apply(patched);
const unchanged={...patched};
assert.throws(()=>apply(patched));
assert.deepEqual(patched,unchanged);
for(const k of Object.keys(map)){
  if(![game+'index.html',core+'main.js',core+'audio/index.js',core+'journal.js'].includes(k))assert.equal(patched[k],map[k]);
}
const cache=new Map();
function get(id){
  if(!patched[id])throw Error('Missing module '+id);
  if(!cache.has(id))cache.set(id,new SourceTextModule(patched[id],{identifier:id}));
  return cache.get(id);
}
function resolve(id,parent){
  const u=new URL(id,'https://dev.invalid/dev/refresh/'+parent.identifier);
  assert.equal(u.origin,'https://dev.invalid');
  assert.ok(u.pathname.startsWith('/dev/refresh/'));
  return get(u.pathname.slice(13));
}
for(const k of Object.keys(patched)){
  if(!k.endsWith('.js')||!(k.startsWith(game)||k.startsWith(prefix)))continue;
  const mod=get(k);
  if(mod.status==='unlinked')await mod.link(resolve);
}
const journal=get(core+'journal.js');
await journal.evaluate();
const {create,draw}=get(core+'engine/index.js').namespace;
const values=new Map(),notice=[];
globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
globalThis.matchMedia=()=>({matches:false});
const factory=()=>journal.namespace.journal(false,msg=>notice.push(msg));
const original='asobiroom.life-jackpot.forty.v1.';
const run=original+'run',book=original+'book';
const slot=factory();
let state={...create(19477),runId:'test'};
for(let i=0;i<20;i++){
  state=draw(state);
  assert.equal(slot.checkpoint(state),true);
  assert.deepEqual(factory().restore(),JSON.parse(JSON.stringify(state)));
}
const legacy=structuredClone(state);
delete legacy.goalAge;
const calendar=[32,34,36,39];
for(let n=0;n<4;n++)legacy.history[n+16].age=calendar[n];
const backup=JSON.stringify(legacy);
values.set(run,backup);
const calendarSlot=factory();
const restored=calendarSlot.restore();
assert.equal(restored.goalAge,35);
assert.deepEqual(restored.history.slice(16).map(x=>x.age),[31,32,33,34]);
assert.equal(values.get(run),backup);
state.complete=true;
assert.ok(calendarSlot.checkpoint(state));
calendarSlot.record(state);calendarSlot.record(state);
assert.equal(factory().book.count,1);
assert.equal(factory().book.runs[0].runId,'test');
const damaged=[['run','bad'],['run',JSON.stringify({...state,version:77})],['book','{"count":0}'],['settings','{"v":2}']];
for(const [name,value] of damaged){
  values.set(original+name,value);
  const d=factory();
  if(name==='run'){
    assert.equal(d.restore(),null);
    d.checkpoint(state);
  }else if(name==='book')d.record({...state,runId:'new'});
  else d.saveSettings();
  assert.equal(values.get(original+name),value);
  assert.match(notice.at(-1),/保護/);
}
const dry=journal.namespace.journal(true,()=>{});
const old=values.get(book);dry.record(state);
assert.equal(values.get(book),old);
console.log('PASS',cache.size,'linked modules / atomic build / original 20 draws / prior calendar / broken records / no double completion / DEV test mode');
