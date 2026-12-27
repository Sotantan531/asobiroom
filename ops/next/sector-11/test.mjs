import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {apply} from './apply.mjs';
import {sequence,levels,create,record,verified,diagnosis,listen,lockNearest,ending,recovery,validRecovery} from './mission.js';
import {presentation,occupancy} from './optics.js';
import {save,load,last,store} from './register.js';
import {transmit,snapshot,receipt,finished,radioInvite} from './radio.js';
import {journey} from './floor.js';
import {encode,decode,merge,entries} from '../sector-common/passport.js';
import {reports} from '../sector-common/archive.js';

const raw=readFileSync(process.argv[2],'utf8');
const path='sector-11/index.html';
const files={[path]:raw,other:'untouched'};
apply(files);
assert.equal(files.other,'untouched');
assert(!files[path].includes('cdn.jsdelivr'));
assert(!files[path].includes('testRun'));
for(const m of files[path].matchAll(/<script>(.*?)<\/script>/sg))new Function(m[1]);
for(const bad of [{},{...files},{[path]:raw.replace('const THREE=await loadSectorEngine();','')},
    {[path]:raw+'</head>'},{[path]:raw,'sector-11/next/sector-11/study.js':'local change'}]){
  const copy={...bad};
  assert.throws(()=>apply(bad));
  assert.deepEqual(copy,bad);
}
console.log('XI: strict anchors, scope, rollback, no remote dependencies PASS');

const bucket=()=>{
  const values=new Map();
  return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
};
Object.defineProperty(globalThis,'localStorage',{value:bucket(),configurable:true});
Object.defineProperty(globalThis,'sessionStorage',{value:bucket(),configurable:true});
assert.equal(new Set(entries).size,40);
for(const [id] of reports)assert(entries.includes(id));
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const roll=random(114);
for(let k=0;k<4096;k++){
  const chosen=entries.filter(()=>roll()<.51);
  const code=encode(id=>chosen.includes(id));
  assert.deepEqual(decode(code),chosen);
  assert.deepEqual(decode(code.toLowerCase().replaceAll('-',' ')),chosen);
}
const full=encode(()=>true);
for(let i=0;i<full.length;i++){
  if(full[i]==='-')continue;
  for(const c of '0123456789ABCDEFGHJKMNPQRSTVWXYZ'){
    if(c!==full[i])assert.equal(decode(full.slice(0,i)+c+full.slice(i+1)),null);
  }
}
for(const x of [null,{},'S1-FULL','__proto__','javascript:abc','https://example.test/','1'.repeat(200)])
  assert.equal(decode(x),null);
localStorage.setItem('asobiroom.sector.dev.v1.clear.01','{"v":1,"unlocked":true,"at":100}');
localStorage.setItem('asobiroom.sector.dev.v1.02.log','{"v":2}');
assert.equal(merge(full),39);
assert.equal(merge(full),0);
assert.equal(JSON.parse(localStorage.getItem('asobiroom.sector.dev.v1.clear.01')).at,100);
assert.equal(JSON.parse(localStorage.getItem('asobiroom.sector.dev.v1.02.log')).v,2);
assert.equal(JSON.parse(localStorage.getItem('asobiroom.sector.dev.v1.03.name')).at,null);
console.log('Archive: 4096 collections, single-character transcription errors, merge, damaged data PASS');

const defaults={level:'normal',quality:'auto',music:65,sensitivity:100};
localStorage.setItem('sector11prefs','{"future":1,"quality":"high","music":20,"level":"hard","sensitivity":150}');
const prefs=load(defaults,false);
assert.deepEqual([prefs.music,prefs.quality,prefs.level,prefs.sensitivity],[20,'high','hard',150]);
prefs.quality='normal';assert(save(prefs));
assert.equal(JSON.parse(localStorage.getItem('sector11prefs')).future,1);
for(const bad of ['[]','null','{']){
  localStorage.setItem('sector11prefs',bad);
  assert.equal(load(defaults,false).level,'normal');
  assert.equal(save(prefs),false);
  assert.equal(localStorage.getItem('sector11prefs'),bad);
}
localStorage.setItem('sector11prefs','{"quality":"constructor","music":"0<script>","level":"__proto__","bob":"1","sensitivity":1e20}');
assert.equal(load(defaults,false).music,65);
assert.equal(load(defaults,false).level,'normal');
assert.equal(load(defaults,false).quality,'auto');
console.log('Legacy settings validation and preservation PASS');

const sites=Array.from({length:10},(_,i)=>({zone:i,x:i*11,z:32-i}));
for(const level of levels)for(let seed=1;seed<=1500;seed++){
  const run=create(sites,{level,seed,role:'explorer'});
  assert.deepEqual(sequence(sites,level,seed),run.sites);
  assert.equal(run.sites.length,3+levels.indexOf(level));
  assert.equal(run.sites[0].zone,0);
  assert.equal(run.sites.at(-1).zone,1);
  assert.equal(new Set(run.sites.map(s=>s.phenomenon)).size,3);
  assert.equal(new Set(run.sites.map(s=>s.zone)).size,run.sites.length);
  for(const s of run.sites){
    const d={mark:s.mark,tool:s.phenomenon,dial:s.frequency,reading:s.reading};
    assert(diagnosis(s,d));
    assert(!diagnosis(s,{...d,mark:0}));
    assert(!verified(s,{...d,dial:(d.dial%7)+1}));
    assert(!record(run));
    run.desk=true;
    Object.assign(run.knobs,d);
    assert(record(run,true));run.desk=false;
    assert(!record(run,true));
    run.notes++;
    const save=recovery(run,14.35+run.index);
    assert(validRecovery(save,level,seed));
    assert(!validRecovery({...save,notes:save.index+1},level,seed));
    assert(!validRecovery(save,level,seed+1));
    const restored=create(sites,{level,seed,role:'explorer',save});
    assert(restored.resumed);assert.equal(restored.notes,run.notes);
    assert.equal(restored.sites.filter(site=>site.on).length,run.index);
    if(seed===124){
      assert(store(save,true));
      assert.deepEqual(last(level,true),save);
    }
  }
  assert.equal(ending(run),'reply');
  run.resumed=true;assert.equal(ending(run),'echo');
  run.send=false;assert.equal(ending(run),'ashes');
}
console.log('4500 surveys: seeded sites, instrument verification, idempotence, recovery, endings PASS');

const run=create(sites,{level:'normal',seed:1383});
const e={x:41.5,z:55,id:4,type:'chase'},p={x:41.5,z:52};
const sample={time:12,path:14,steps:true,running:false,inView:false};
assert.equal(listen(run,e,12,sample),'idle');
assert.equal(listen(run,e,12,{...sample,running:true}),'track');
assert.equal(listen(run,e,12,{...sample,time:14}),'track');
assert.equal(listen(run,e,12,{...sample,time:17}),'idle');
assert(lockNearest(run,17,[e],p));
assert(!lockNearest(run,18,[e],p));
assert.equal(listen(run,e,2,{...sample,time:21,inView:true}),'flash');
assert.equal(listen(run,e,2,{...sample,time:22.1,inView:true}),'track');
assert(!lockNearest(run,39,[{x:60,z:10}],p));
const api={player:p,yaw:2.54,state:'play',time:21,enemies:[e],sites:run.sites};
const packet=transmit(api,run,false),frame=snapshot(packet);
assert.deepEqual([frame.x,frame.z,frame.enemies[0].x,frame.hold],[41.5,52,41.5,1]);
assert.equal(snapshot({...packet,m:1e20}),undefined);
assert.equal(snapshot({...packet,a:-1}),undefined);
assert.equal(snapshot({...packet,k:6}),undefined);
assert.equal(snapshot({...packet,d:0.5}),undefined);
run.desk=true;run.deskId=4;
const ack={n:2,k:0,q:4,t:1,d:6,r:4,h:0};
assert(receipt(ack,run));
assert(!receipt({...ack,q:3},run));assert(!receipt({...ack,d:9},run));
assert.equal(radioInvite('#nr=126791.monitor'),'126791');
assert.equal(radioInvite('#nr=126791.other'),'');
assert(!finished({n:4,score:86401,k:3,r:2,end:1}));
assert(finished({n:4,score:300,k:3,r:2,end:1}));
console.log('Statue hearing and memory, flash limits and stale packet rejection PASS');

const clip=journey();
for(let j=0;j<3000;j++){api.time=j*.5;api.player.x=j;clip.put(api);}
assert.equal(clip.size,2400);
assert.equal(clip.read(0).x,600);
assert.equal(clip.read(2399).x,2999);
assert.equal(clip.read(2399).enemies[0].z,55);
const matrix=Array.from({length:21},()=>Uint8Array.from({length:50},(_,x)=>Number(x<10||x>16)));
const clear=occupancy(matrix);
assert(clear(1,2,7,2,.3,2));
assert(!clear(1,2,24,2,.3,2));
assert(clear(1,2,24,2,.3,8));
assert(clear(1,2,24,2,13,1));
for(const [mode,rate] of [['low',30],['normal',60],['high',60],['ultra',120]]){
  const video=presentation({quality:mode});
  const ratio=video.ratio(390,844,3,true);
  assert(ratio>0&&ratio<=2.4);
  let n=0;
  for(let i=0;i<240;i++)if(video.draw(i*1000/120,()=>{}))n++;
  assert(Math.abs(n/2-rate)<=1);
}
console.log('Replay capacity, conservative visibility and frame limits PASS');
