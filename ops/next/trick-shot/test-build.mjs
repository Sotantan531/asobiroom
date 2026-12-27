import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {spawnSync} from 'node:child_process';
import {roomQR} from '../core/qr.mjs';
import {apply as hanger} from '../hanger-toss/apply.mjs';
import {apply} from './apply.mjs';

const source=JSON.parse(readFileSync(process.argv[2]));
const original=Object.freeze({...source});
const files={...source,'next/core/qr.js':roomQR()};
hanger(files);
const before={...files};
const training='labs/trick-shot-room/';
const out='next/trick-shot/';
function refused(mutated){
  const prior={...mutated};
  assert.throws(()=>apply(mutated,original));
  assert.deepEqual(mutated,prior);
}
const key=training+'index.html';
refused({...before,[out+'engine.js']:'concurrent edit'});
refused({...before,[key]:before[key]+'<div class="levelsHead">'});
refused({...before,[key]:before[key].replace('id="force"','id="changed"')});
refused({...before,[out+'viewer.js']:'occupied'});
refused({...before,['hanger-toss/gestures.js']:'changed'});
apply(files,original);
assert.throws(()=>apply(files,original));
assert.deepEqual(source,original);
for(const file of Object.keys(files)){
  if(!file.startsWith(training)&&!file.startsWith(out))assert.equal(files[file],before[file],file);
  if(file.startsWith(training)||file.startsWith(out)){
    if(!file.endsWith('.js'))continue;
    const proc=spawnSync(process.execPath,['--input-type=module','--check'],{input:files[file],encoding:'utf8'});
    assert.equal(proc.status,0,file+' '+proc.stderr);
    for(const m of files[file].matchAll(/(?:from |import\()['"]([^'"]+)['"]/g)){
      if(m[1].startsWith('https://'))continue;
      const path=new URL(m[1],'https://localhost/dev/refresh/'+file).pathname.replace(/^\/dev\/refresh\//,'');
      assert.equal(typeof files[path],'string',file+' needs '+path);
    }
  }
}
const ids=Array.from(files[key].matchAll(/ id="([^"]+)"/g),m=>m[1]);
assert.equal(new Set(ids).size,ids.length);
assert.ok(files[training+'game.js'].includes('next/trick-shot/engine.js'));
assert.ok(!files[out+'engine.js'].includes('washSkip'));
assert.ok(!files[out+'records.js'].includes('location.hostname'));
assert.ok(files['hanger-toss/game.js'].includes('washSkip'));
const solo={...original};
apply(solo,original);
assert.equal(solo['hanger-toss/game.js'],original['hanger-toss/game.js']);
registerHooks({
  resolve(s,c,next){
    if(s.startsWith('dev:')||c.parentURL?.startsWith('dev:'))return {url:new URL(s,c.parentURL).href,shortCircuit:true};
    return next(s,c);
  },
  load(url,c,next){
    const {protocol,pathname}=new URL(url);
    if(protocol!=='dev:')return next(url,c);
    const k=pathname.replace(/^\/(dev\/refresh\/)?/,'');
    assert.equal(typeof files[k],'string',k);
    return {format:'module',source:files[k],shortCircuit:true};
  },
});
const {ledger,gradesKey,append,newRun,validRun,day,done,who,total,turn}=await import('dev:/next/trick-shot/ledger.js');
const {Course}=await import('dev:/next/trick-shot/course.js');
const {actor}=await import('dev:/next/trick-shot/referee.js');
function memory(){
  return {raw:null,getItem(k){assert.equal(k,gradesKey);return this.raw;},setItem(k,v){assert.equal(k,gradesKey);this.raw=v;}};
}
const beforeNewYear=Date.parse('2026-12-31T14:59:59.999Z');
assert.equal(day(beforeNewYear),20261231);
assert.equal(day(beforeNewYear+1),20270101);
assert.equal(validRun(newRun('today',20270101,1,beforeNewYear)),false);
const data=memory(),book=ledger(()=>data),stale=ledger(()=>data);
const full=n=>({n,x:0,z:1,p:145,d:12,h:2,ax:0,ay:0,bx:0,by:0});
function play(kind,seed,count,at){
  let r=newRun(kind,seed,count,at);
  book.save(r);
  assert.equal(validRun(r),true);
  assert.throws(()=>append(r,who(r),full(4)));
  while(!done(r)){
    r=append(r,who(r),full(turn(r)));
    book.save(r);
    if(!done(r))assert.deepEqual(ledger(()=>data).data.open,r);
  }
  assert.equal(total(r).score,kind==='ring'?1000:3000);
  book.save(r);
  assert.equal(ledger(()=>data).data.open,null);
  return r;
}
for(let i=1;i<=30;i++)play('ring',i,1,beforeNewYear+i);
assert.equal(ledger(()=>data).data.best.filter(Boolean).length,30);
for(let count=2;count<=4;count++)play('pair',38,count,beforeNewYear-count);
for(let i=0;i<40;i++){
  const t=beforeNewYear+i*86400000;
  play('today',day(t),1,t);
}
assert.equal(ledger(()=>data).data.records.length,12);
assert.equal(ledger(()=>data).data.daily.length,31);
const preserved=data.raw;
stale.save(newRun('ring',3));assert.ok(stale.warning);
assert.equal(data.raw,preserved);
const noStore=ledger(()=>({getItem(){return null;},setItem(){throw Error('full');}}));
noStore.save(newRun('ring',1));
assert.ok(noStore.warning&&noStore.data.open);
for(const invalid of ['bad json','{}','0',null,[],{...book.data,v:2},{...book.data,newer:true},
    {...book.data,daily:[{date:20270101,score:3012}]},{...book.data,open:{...book.data.records[0]}},
    {...book.data,records:[{kind:'unknown'}]},{...book.data,best:[null]}]){
  const old=data.raw=JSON.stringify(invalid);
  const guarded=ledger(()=>data);
  assert.ok(guarded.warning);
  guarded.save(newRun('ring',2));
  assert.equal(data.raw,old);
}
for(let count=2;count<=4;count++){
  const players=Array.from({length:count},(_,index)=>({index,online:true,out:false}));
  const all=players.map(({index})=>new Course(newRun('crew',39,count),{index,count}));
  const history=[];
  for(let n=0;n<count*3;n++){
    const index=actor(n,count);
    if(n===count)players[count-1].out=true;
    for(const c of all)c.state({players});
    if(players[index].out)continue;
    assert.equal(all.filter(c=>c.own).length,1);
    assert.ok(all[index].own);
    const message={index,move:full(n)};
    for(const c of all){
      assert.ok(c.echo(message));
      assert.equal(c.echo(message),false);
    }
    history.push(message);
  }
  for(const c of all){
    assert.equal(c.ended,true);
    assert.equal(c.summary.score,3000);
  }
  const returning=new Course(newRun('crew',39,count),{index:0,count,backlog:history.length});
  returning.state({players});
  for(const msg of history){
    assert.equal(returning.own,false);assert.ok(returning.echo(msg));
  }
  assert.equal(returning.ended,true);
  assert.equal(returning.summary.score,3000);
}
// The shared room delivers history separately from its state packet.
// Rejoining after a reload must consume every echo before enabling input.
const {room:controller}=await import('dev:/next/trick-shot/room.js');
for(let count=2;count<=4;count++){
  const players=Array.from({length:count},(_,index)=>({index,online:true,out:false}));
  let hooks,present,posts=0,waited=0,left=0;
  const client={
    room(opts){hooks=opts;},post(v){assert.equal(v,3000);posts++;return true;},
    closeRoom(){hooks.onLeave();},
  };
  const driver=controller(client,{
    begin(c){present=c;},wait(){waited++;},leave(){left++;},
    change(){if(present.ended)driver.finish(present.summary.score);}
  });
  driver.play();
  assert.equal(hooks.mode,'studio-crew');
  hooks.onState({status:'wait'});assert.equal(waited,1);
  hooks.onStart({turn:1,count,index:0,seed:31,backlog:count*3-1});
  hooks.onState({turn:1,players,status:'play'});
  for(let n=0;n<count*3;n++){
    if(n<count*3-1)assert.equal(present.own,false);
    assert.equal(posts,0);
    const msg={index:actor(n,count),move:full(n)};
    hooks.onMove(msg);hooks.onMove(msg);
  }
  assert.equal(posts,1);
  hooks.onResults({turn:1,players});
  assert.equal(posts,1);
  hooks.onState({status:'wait'});assert.equal(waited,2);
  hooks.onLeave();assert.equal(left,1);assert.equal(driver.joined,false);
}
// A controlled, constant-velocity test signal, with alternating q and
// -q, exercises the same metrics used on real captured films.
const {inspect}=await import('dev:/next/trick-shot/motion.js');
const {Throw}=await import('dev:/labs/trick-shot-room/tape.js');
const frameCount=601,poses=new Float32Array(9*frameCount);
for(let i=0;i<frameCount;i++){
  const t=i/120,sign=i%2===0?1:-1;
  poses.set([t,0,2,1.5*t,0,sign*Math.sin(2*Math.PI*t),0,sign*Math.cos(2*Math.PI*t),0],i*9);
}
const specimen=Object.assign(Object.create(Throw.prototype),{
  count:frameCount,data:poses,duration:5,rod:{y:2.19,z:6.9},time:4.6,level:4
});
const trace=inspect(specimen,null);
for(let i=0;i<5000;i++){
  const t=i*.001;
  const [gap,rotation,v]=trace.metrics(t,specimen.sample(t));
  assert.ok(Math.abs(gap-100*Math.abs(6.9-1.5*t))<.0001);
  assert.ok(Math.abs(rotation-2*t)<.0001);
  assert.ok(Math.abs(v-1.5)<.0001);
}
console.log('PASS pose metrics, atomic integration, imports, JS syntax, original isolation, ledger validation, JST, stale tabs and 2–4 seat backlog replay');
