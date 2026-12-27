// Local, read-only DEV bundle. Do not export solutions in the client.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {apply as patch} from './apply.mjs';

const old=JSON.parse(readFileSync(process.argv[2])),files={...old};
patch(files);
const prefix='next/steel-ball/',root='labs/steel-ball/';
const additions=Object.keys(files).filter(k=>k.startsWith(prefix));
const edits=Object.keys(old).filter(k=>files[k]!==old[k]);
assert.deepEqual(edits.sort(),['drafting.js','game.js','index.html','trial.js','works.js'].map(k=>root+k));
assert.equal(additions.length,19);
assert.ok(!files[root+'index.html'].includes('id="smDeck"'));
assert.ok(files[prefix+'foundry.js'].includes('smDeck'));
for(const trial of [{...files},{...old,[root+'index.html']:''},{...old,[root+'trial.js']:old[root+'trial.js'].repeat(2)},
  {...old,[prefix+'foundry.js']:'retained'}]){
  const before={...trial};assert.throws(()=>patch(trial));assert.deepEqual(trial,before);
}
for(const k of [...edits,...additions].filter(k=>k.endsWith('.js'))){
  execFileSync(process.execPath,['--input-type=module','--check'],{input:files[k]});
}
const size=(names,f)=>[names.reduce((n,k)=>n+Buffer.byteLength(f[k]),0),names.reduce((n,k)=>n+gzipSync(f[k]).length,0)];
console.log('source and gzip per file (bytes)',size(edits,old),size(edits,files),size(additions,files));
const code=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const T=await import(code(files['next/vendor/three-0.160.1.js']));
const C=await import(code(files['next/vendor/cannon-es-0.20.0.js']));
const original=await import(code(old[root+'trial.js']));
const trial=code(files[root+'trial.js']);
const tape=code(files[root+'tape.js'].replace('./trial.js',trial));
const library=new Map();
function lib(k){
  if(library.has(k))return library.get(k);
  const src=files[prefix+k].replaceAll('../../labs/steel-ball/trial.js',trial)
    .replaceAll('../../labs/steel-ball/tape.js',tape)
    .replace(/from '\.\/([a-z0-9-]+\.js)'/g,(s,name)=>"from '"+lib(name)+"'");
  const url=code(src);library.set(k,url);return url;
}
const {makeTrial,mark,low}=await import(trial);
const {sample,snapshot}=await import(tape);
const {Press}=await import(lib('press.js'));
const {dies,pair,mate}=await import(lib('coupling.js'));
const {fixtures,moving}=await import(lib('fixtures.js'));
const {shift,team,month,proof,verify,program,target,inspect,lines}=await import(lib('gauge.js'));
const {station,series,assemble,receipt,incoming,challenge,squeeze,release,pace}=await import(lib('order.js'));
const {retain}=await import(lib('legacy.js'));
const {Register,Resume,bookKey,teamKey,tableKey,readRecord}=await import(lib('register.js'));

const game=original.makeTrial(T,C),copy=makeTrial(T,C);
for(const seq of [sample,[[0,mark]],[[0,mark],[190,low],[336,mark]],
  [[0,mark,.1],[40,.08,.065],[200,.07,.12],[260,mark,mark]]]){
  copy.reset();game.reset();
  for(let n=0;n<2000;n++){
    for(const [tick,left,right] of seq)if(n===tick){
      copy.command(left,right);game.command(left,right);
    }
    copy.step();game.step();
    assert.equal(copy.status,game.status);
    assert.deepEqual(snapshot([],copy),snapshot([],game));
    if(copy.status!=='play')break;
  }
  if(seq===sample)assert.equal(game.status,'clear');
  console.log('unchanged rail',game.ticks,game.status);
}

function count(fn,...args){
  const result=[0,0,0,0,0,0];
  const pen={};
  for(const [i,key] of ['rod','box','ring'].entries()){
    pen[key]=(...input)=>{
      const active=input.at(-1);
      const numbers=input.flat().filter(n=>typeof n==='number');
      assert.ok(numbers.length>=4&&numbers.every(Number.isFinite));
      result[i+(active===true?3:0)]++;
    };
  }
  fn(pen,...args);
  return result;
}
const fixed=[],mobile=[];
for(let k=0;k<12;k++){
  fixed.push(...count(fixtures,k));
  for(let t=0;t<576;t+=19)mobile.push(...count(moving,target(k,4,t),t,t%2===0));
}
assert.ok(Math.max(...fixed)<=56);assert.ok(Math.max(...mobile)<=24);
console.log('mesh counts, static, moving',Math.max(...fixed),Math.max(...mobile));
const commands=[[206,350,0,6],[206,327,0,22],[206,335,0,17],[205,352,0,10],
 [206,365,0,7],[206,374,-4,15],[206,378,0,4],[206,378,4,4],
 [205,350,0,22],[205,352,4,16],[205,375,-4,15],[205,327,0,9]];
const q=new Press(T,C),rows=[],start=performance.now();
for(const [k,cmd] of commands.entries()){
  q.load(k,cmd);
  assert.equal(q.tool.tool.shapes.length,25);
  while(!q.complete){
    q.step();
    const pos=q.tool.tool.position,goal=target(k,cmd[3],q.tick);
    assert.ok(Math.hypot(pos.x-goal.x,pos.z-goal.z)<1e-12);
  }
  assert.ok(q.result,k);
  assert.equal(q.result.stars,3);
  const first=q.read(0),last=q.read(q.tick);
  assert.ok(last[2]-first[2]>2);
  assert.ok(last[1]<.334);
  assert.equal(q.row[13],33);
  rows.push(q.row);
  console.log('precision',k+1,q.result.score,q.result.distance,q.tick);
  const hand=new Press(T,C).load(k,[0,0,...cmd.slice(2)]);
  while(!hand.complete){
    if(hand.tick===cmd[0]||hand.tick===cmd[1])assert.ok(hand.lever());
    hand.step();
  }
  assert.deepEqual(hand.row,q.row);
}
assert.equal(q.frames.byteLength,69168);
console.log('simulated',commands.length*2,'runs in ms',performance.now()-start);
for(const cmd of [[0,0,0,2],[1,305,0,1],[205,0,2,8],[205,209,-4,0],[206,450,4,24],[206,351.5,0,0]]){
  assert.equal(program(...cmd),cmd[0]===0);
}
let handCount=0;
for(let a=squeeze.lo;a<=squeeze.hi;a++)for(let b=release.lo;b<=release.hi;b++){
  const start=[0,0,0,6];
  const hand=new Press(T,C).load(0,start);
  let phases=[0,0];
  while(!hand.complete){
    const t=hand.tick;
    assert.equal(pace(t,hand.cmd,false),1);
    const speed=pace(t,hand.cmd,true);
    assert.ok(speed>0&&speed<=1);
    if(t===a||t===b){
      const index=Number(t===b);
      phases[index]=hand.read(t)[2];
      assert.ok(hand.lever());
    }
    hand.step();
  }
  assert.ok(hand.result.win);
  assert.ok(Math.abs(phases[0]-squeeze.z)<.005);
  assert.ok(Math.abs(phases[1]-release.z)<.035);
  handCount++;
}
assert.equal(handCount,14);
console.log('successful hand cue combinations at initial settings',handCount);
const manual=q.load(0,[0,0,0,6]).run();
assert.ok(manual.result&&!manual.result.win);
const seed=202612;
const set=lines(seed);
assert.equal(month(Date.UTC(2026,11,31,14,59)),202612);
assert.equal(month(Date.UTC(2026,11,31,15)),202701);
for(const format of [shift,team]){
  const records=set.map(i=>rows[i]);
  const bundle=proof(format,seed,records);
  const sum=records.reduce((n,row,i)=>n+inspect(set[i],row).score,0);
  assert.ok(verify(format,seed,bundle,sum));
  assert.ok(!verify(format,seed+1,bundle,sum));
  assert.ok(!verify(format,seed,bundle,sum+1));
  assert.ok(!verify(format,seed,{...bundle,extra:true},sum));
  assert.ok(!verify(format,seed,{...bundle,rows:records.slice(1)},sum));
  const bytes=Buffer.byteLength(JSON.stringify(bundle));
  assert.ok(bytes<550);
  console.log('proof',format,sum,bytes);
  for(const [i,n]of [[0,0],[1,2120],[2,-2],[3,24],[4,2],[5,21],[6,5000],[7,5000],
    [8,9],[9,1200],[10,350],[11,0],[12,901],[13,32]]){
    const bad=structuredClone(bundle);
    bad.rows[0][i]=n;
    assert.ok(!verify(format,seed,bad,sum),'invalid field '+i);
  }
}
for(const v of [-1,'1',0,null,{},Infinity,2147483648])assert.throws(()=>lines(v));
for(const spec of [station(0),series('month')]){
  const r=assemble(spec,spec.ids.map(i=>rows[i]));
  const sent=challenge(r),received=incoming(sent);
  assert.deepEqual(received,{...spec,target:r.score});
  assert.ok(!incoming({...sent,score:r.score+3000}));
  assert.ok(!incoming({...sent,params:{v:0}}));
  assert.ok(receipt(r).won&&receipt(r).highlight);
}
const mem=()=>{
  const data=new Map();
  return {data,getItem:k=>data.get(k)??null,setItem(k,v){data.set(k,v)},removeItem:k=>data.delete(k)};
};
globalThis.localStorage=mem();globalThis.sessionStorage=mem();
const oldKey='asobiroom.steel-ball.local.v1';
const oldRecord={best:3.32,sound:false};
const commit=retain(oldKey,oldRecord);
for(const raw of ['{','null','[]','{"best":-1}','{"v":2}']){
  localStorage.setItem(oldKey,raw);
  assert.ok(!commit());assert.equal(localStorage.getItem(oldKey),raw);
}
localStorage.setItem(oldKey,'{"best":2.11,"sound":true,"future":[3]}');
assert.ok(commit());assert.equal(oldRecord.best,2.11);
assert.deepEqual(JSON.parse(localStorage.getItem(oldKey)),{best:2.11,sound:true,future:[3]});
const book=new Register(),second=new Register();
for(const k of [0,2,5,1,3,4,8,10,11,6,7,9]){
  const saved=assemble(station(k),[rows[k]]);
  assert.ok((k%2?book:second).save(saved));assert.ok(!second.save(saved));
}
book.refresh();
assert.equal(book.state.tier,4);assert.equal(book.state.stars,36);
const without=JSON.parse(localStorage.getItem(bookKey));
delete without.pairs;
assert.equal(readRecord(JSON.stringify(without)).stars,36);
const pairedCommands=[[206,350,0,6],[206,378,-4,2],[205,350,0,7],
  [206,374,4,3],[206,374,4,18],[205,375,4,13]];
for(const [n,cmd] of pairedCommands.entries()){
  const spec=pair(n),[a,b]=spec.ids;
  const first=new Press(T,C).load(a,cmd);
  const second=new Press(T,C).load(b,mate(spec,cmd));
  while(!first.complete||!second.complete){
    first.step();
    second.step();
  }
  const linked=assemble(spec,[first.row,second.row]);
  assert.equal(linked.seal,3);
  assert.equal(linked.hits,2);
  assert.equal(linked.score,first.result.score+second.result.score);
  assert.ok(book.save(linked));assert.ok(!book.save(linked));
  assert.deepEqual(incoming(challenge(linked)),{...spec,target:linked.score});
  const bad=second.row.slice();bad[3]=(bad[3]+1)%24;
  assert.throws(()=>assemble(spec,[first.row,bad]));
  assert.throws(()=>assemble(spec,[first.row]));
  console.log('linked',n+1,linked.score,first.result.distance,second.result.distance);
}
assert.equal(book.state.seals,18);assert.ok(book.state.sealed);
assert.equal(dies.length,pairedCommands.length);
book.change(v=>{v.alloy=5;return true});
const league=series('month'),records=league.ids.map(k=>rows[k]);
assert.ok(book.save(assemble(league,records)));
const archived=localStorage.getItem(bookKey);
console.log('full local book, bytes',Buffer.byteLength(archived));
assert.deepEqual(readRecord(archived).cup.rows,records);
for(const raw of ['{','{"v":2}',archived.replace('"lines":[[206','"lines":[[500')]){
  localStorage.setItem(bookKey,raw);book.refresh();assert.ok(book.note);
  book.change(data=>{data.assisted=false;return true});
  assert.equal(localStorage.getItem(bookKey),raw);
}
localStorage.setItem(bookKey,archived);
const first=new Register();
localStorage.setItem=()=>{throw Error('quota')};
first.change(v=>{v.alloy=4;return true});
assert.ok(first.note);
assert.equal(localStorage.getItem(bookKey),archived);
for(let players=2;players<=4;players++){
  const club=series('club',seed,players);
  const all=club.ids.flatMap(k=>Array(players).fill(rows[k]));
  const table=new Resume();
  table.update(assemble(club,all.slice(0,3)));
  const next=new Resume();
  assert.equal(next.run.rows.length,3);
  next.update(assemble(club,all));
  assert.ok(next.run.done&&next.run.list.every(p=>p.rank===1));
  next.clearTable();assert.equal(sessionStorage.getItem(tableKey),null);
}
const duel=series('duel',seed),seat={seed,index:1,turn:2};
const stash=new Resume(duel,seat);
stash.update(assemble(duel,[rows[set[0]]]));
assert.equal(new Resume(duel,seat).run.rows.length,1);
assert.ok(!new Resume(duel,{...seat,turn:3}).run);
for(const [k,params] of [[teamKey,[duel,seat]],[tableKey,[]]]){
  sessionStorage.setItem(k,'{');
  const other=new Resume(...params);assert.ok(other.invalid);
  other.update(stash.run);other.clearTable();assert.equal(sessionStorage.getItem(k),'{');
}
console.log('PASS fixtures, legacy, replay, monthly and teams, links, archives, recovery');
