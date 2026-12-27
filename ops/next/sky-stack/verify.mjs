// Local DEV-only checks. No worker, network, browser, test save or fixture
// imported from live services. Node >=22, authorized client export path.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {apply} from './apply.mjs';
const source=JSON.parse(readFileSync(process.argv[2]));
const files={...source},root='labs/sky-stack/',prefix='next/sky-stack/';
apply(files);
const names=Object.keys(files).filter(s=>s.startsWith(prefix));
assert(names.length>=12);
const changes=Object.keys(files).filter(k=>!k.startsWith(prefix)&&source[k]!==files[k]);
assert.deepEqual(changes.sort(),[root+'game.js',root+'index.html']);
for(const trial of [{...source,[root+'game.js']:source[root+'game.js'].repeat(2)},
  {...source,[root+'index.html']:''},{...source,[names[0]]:'keep'},{...files}]){
  const before={...trial};
  assert.throws(()=>apply(trial));
  assert.deepEqual(trial,before);
}
const bundle=(list,f)=>[list.reduce((n,k)=>n+Buffer.byteLength(f[k]),0),list.reduce((n,k)=>n+gzipSync(f[k]).length,0)];
console.log('bytes, gzip',bundle(names,files),bundle(changes,source),bundle(changes,files));
const code=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const floors=code(files[root+'floors.js']),cities=code(files[prefix+'cities.js']);
const lib=k=>files[prefix+k].replaceAll('../../labs/sky-stack/floors.js',floors).replaceAll('./cities.js',cities);
const lift=code(lib('lift.js'));
const shared=k=>code(lib(k).replaceAll('./lift.js',lift));
const {create,replay,proof,verify,prepare,sample,tokenAt,legal,block,accept,nearest}=await import(lift);
const {int,sites,job,event,route,crew,month,workshop,challenge,params,needed,rng}=await import(cities);
const {base,H,evaluate,tolerance}=await import(floors);
const {Session}=await import(shared('crew.js'));
const {Album,key,district}=await import(shared('district.js'));
const approx=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,[a,b].join(' vs '));
const date=Date.UTC(2027,0,31,15);
assert.equal(month(date-1),202701);assert.equal(month(date),202702);
assert.equal(sites.length,18);assert.throws(()=>job(18));
const storage=new Map([['sky-stack-v1','{"best":51,"history":[],"sound":false}']]);
globalThis.localStorage=globalThis.sessionStorage={
  getItem:key=>storage.get(key)??null,
  setItem:(key,v)=>storage.set(key,v)
};
const album=new Album();
const release=(s,offset=0)=>Math.round(nearest(s,0))+offset;
let placements=0,seeds=0,maxTick=0,minWindow=Infinity;
const starter=base();
function perfect(spec){
  let run=create(spec);
  while(!run.done){
    const n=run.rows.length,stage=run.stage;
    const tick=release(stage);
    assert(tick>60);
    minWindow=Math.min(minWindow,tick);
    maxTick=Math.max(maxTick,tick);
    const token=tokenAt(stage,tick,n>2&&n<5);
    const q=sample(stage,tick);
    const twin=sample(stage,tick+stage.period*123);
    assert.deepEqual(q,twin);
    const launch=block(stage,q,0);
    const mid=block(stage,q,q.time*.5);
    const end=block(stage,q,q.time);
    assert(launch.y>mid.y&&mid.y>end.y);
    approx(launch[stage.axis],stage.p[stage.axis]+q.x);
    approx(end[stage.axis],stage.p[stage.axis]+q.delta);
    approx(end.y,stage.p.y+H);
    const h=.02;
    const before=sample(stage,tick-h),after=sample(stage,tick+h);
    approx(q.vx,(after.x-before.x)/(2*h/1000));
    approx(q.vy,(after.y-before.y)/(2*h/1000));
    assert(Math.abs(q.air)<=spec.wind+1e-8);
    assert(Math.abs(q.delta)<.005);
    const result=accept(run,token);
    assert.equal(run.rows.length,n);
    assert.equal(result.rows.at(-1).result.perfect,true);
    assert.equal(result.score,(n+1)*200+(result.done?600:0));
    assert.equal(result.stack.length,n+2);
    if(!result.focus&&!result.done)assert(!legal(result,1));
    run=result;
    placements++;
  }
  assert(run.won&&run.stars===3);
  assert(run.score<=4600);
  const original=proof(run);
  assert(verify(spec,original,run.score));
  assert(!verify(spec,original,run.score-1));
  assert(!verify(spec,{...original,v:2},run.score));
  assert(!verify(spec,{...original,inputs:[...original.inputs,0]},run.score));
  assert(!verify(spec,{...original,inputs:original.inputs.slice(1)},run.score));
  assert(!legal(run,0));
  seeds++;
  return run;
}
for(const site of sites){
  const spec=job(site.id);
  const run=perfect(spec);
  const msg={mode:spec.mode,seed:spec.seed,score:run.score,better:'high',params:params(spec)};
  const match=challenge(msg);
  assert(match&&match.target===run.score);
  assert(!challenge({...msg,seed:1}));
  assert(!challenge({...msg,score:run.score+1}));
  assert(!challenge({...msg,params:{v:1,id:-1}}));
  assert(!album.record({...run,spec:match}));
  assert(album.record(run));
  assert(!album.record(run));
  assert.equal(album.view.count,site.id+1);
  assert.equal(album.view.stars,(site.id+1)*3);
  if(needed.includes(site.id+1))assert(album.edit(data=>(data.roof=needed.indexOf(site.id+1),true)));
}
const restored=district(storage.get(key));
assert.equal(restored.stars,54);
assert.equal(restored.data.roof,3);
console.log('skyline reconstruction, bytes',Buffer.byteLength(storage.get(key)));
for(const spec of [workshop(7,2147483647,3,0,false),workshop(4,1,20,18,true),event(route,month())]){
  const run=perfect(spec);
  assert.equal(album.record(run),spec.mode===route);
  assert(challenge({mode:spec.mode,seed:spec.seed,score:run.score,better:'high',params:params(spec)}));
  for(const bad of [-1,null,0.5,false,Number.MAX_SAFE_INTEGER,NaN])assert.throws(()=>replay(spec,[bad]));
}
for(const broken of ['{','{"v":99}',JSON.stringify({...album.view.data,plots:[23]})]){
  storage.set(key,broken);
  const readonly=new Album();
  assert(readonly.message);
  readonly.record(restored.runs[3]);
  assert.equal(storage.get(key),broken);
}
assert.equal(storage.get('sky-stack-v1'),'{"best":51,"history":[],"sound":false}');

const random=rng(14560);
let cuts=0,recoveries=0,fails=0;
for(let i=0;i<108;i++){
  const seed=1+Math.round(random()*2147483646);
  const spec=i%3===2?workshop(i%18,seed,20,18,!!(i%2)):event(i%2?route:crew,seed);
  perfect(spec);
  let run=create(spec);
  while(!run.done){
    const n=run.rows.length,stage=run.stage;
    const shift=n===0?210:n<6?0:Math.floor(random()*1068-534);
    const tick=release(stage,shift);
    const token=tokenAt(stage,tick,n<2);
    run=accept(run,token);
    const row=run.rows.at(-1),r=row.result;
    const m=block(stage,row.release,row.release.time);
    assert.deepEqual(r,evaluate(stage.p,m,n>0?run.rows[n-1].result.combo:0));
    if(r.miss)fails++;
    else if(r.perfect){
      if(r.bonus){assert(r.recovery>0);recoveries++}
    }else{
      const k=stage.axis==='x'?'a':'b';
      approx(stage.p[k],r.q[k]+r.cut[k]);
      assert(Math.abs(r.delta)>tolerance(stage.p[k]));
      cuts++;
    }
  }
  assert(verify(spec,proof(run),run.score));
}
assert(cuts>100&&recoveries>=105&&fails>50);
console.log('exact hits',placements,'contracts',seeds,'initial ideal phase ms',minWindow,maxTick,'cuts',cuts,'restores',recoveries,'misses',fails);
for(const count of [2,3,4]){
  const seat={count,turn:51,seed:12346,backlog:0};
  const seats=Array.from({length:count},(_,index)=>new Session(crew,{...seat,index}));
  const log=[];
  for(let n=0;n<20;n++){
    const index=n%count,actor=seats[index];
    assert(actor.own);
    assert.equal(seats.filter(s=>s.own).length,1);
    const token=tokenAt(actor.run.stage,release(actor.run.stage),n<2);
    const api={move:move=>log.push({index,move})};
    actor.take(api,token);actor.take(api,token);
    assert(!actor.own);assert.equal(log.length,n+1);
    for(const s of seats){
      assert(!s.receive({...log.at(-1),index:(index+1)%count}));
      assert(s.receive(log.at(-1)));
      assert(!s.receive(log.at(-1)));
    }
    if(n===8){
      seats[1]=new Session(crew,{...seat,index:1,backlog:log.length,resumed:true});
      assert(!seats[1].own);
      for(const m of log)seats[1].receive(m);
      assert.deepEqual(seats[1].run,seats[0].run);
    }
  }
  assert(seats.every(s=>s.run.score===4600));
}
const seat={count:2,index:1,turn:27,seed:273755};
const player=new Session(route,seat);
for(let i=0;i<6;i++)player.take({},tokenAt(player.run.stage,release(player.run.stage),false));
assert.deepEqual(new Session(route,{...seat,resumed:false}).run,player.run);
console.log('All 18 buildings, 54 stars, malformed data, challenge, room turns and restoration PASS');
