import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {apply as hanger} from '../hanger-toss/apply.mjs';
const files=JSON.parse(readFileSync(process.argv[2]));
hanger(files);
for(const name of ['gates.js','vault.js','referee.mjs'])
  files['next/trick-shot/'+name.replace('.mjs','.js')]=readFileSync(new URL(name,import.meta.url),'utf8');
registerHooks({
  resolve(s,c,next){
    if(s.startsWith('dev:')||c.parentURL?.startsWith('dev:'))return {url:new URL(s,c.parentURL).href,shortCircuit:true};
    return next(s,c);
  },
  load(url,c,next){
    const {protocol,pathname}=new URL(url);
    if(protocol!=='dev:')return next(url,c);
    const key=pathname.replace(/^\/(dev\/refresh\/)?/,'');
    assert.equal(typeof files[key],'string',key);
    return {format:'module',source:files[key],shortCircuit:true};
  },
});
const {createSimulation}=await import('dev:/hanger-toss/simulation.js?v=20261222quick');
const {layout}=await import('dev:/hanger-toss/layout.js?v=20261220');
const {recorder}=await import('dev:/labs/trick-shot-room/tape.js');
const {measure,mission,score}=await import('dev:/next/trick-shot/gates.js');
const {decode,encode,vault}=await import('dev:/next/trick-shot/vault.js');
const C=await import('dev:/bowling/cannon-es.js');
const heading=degrees=>[-Math.sin(Math.PI/180*degrees),Math.cos(Math.PI/180*degrees)];
// Verified manual control values in tenths of a power step.
const solutions=[[0,1344],[-4,1344],[4,1344],[0,1768],[-4,1772],[4,1772],[0,1592],[-4,1596],[4,1596],[0,1764],[-4,1768],[4,1768],[0,1852],[-4,1852],[4,1852],[0,1716],[-4,1724],[4,1724],[0,2180],[-4,2188],[4,2188],[-8,1715],[-12,1731],[-4,1711],[32,1430],[28,1406],[34.5,1450],[0,2028],[-4,2032],[4,2028]];
let last;
const sim=createSimulation(C,(k,b)=>{const t=tapes.event(k,b);if(t)last=t;});
const tapes=recorder(sim);
const recordings=[];
function cast(id,[a,p]){
  const gate=mission(id);
  if(sim.level!==gate.level||!sim.world.bodies.length)sim.load(gate.level,layout(gate.level).boxes);
  sim.reset();tapes.reset();last=null;
  const b=sim.launch(p*.1,heading(a),100);
  assert.ok(b);
  for(let i=0;i<3200&&!last;i++){sim.step();tapes.sample();}
  assert.ok(last);
  const row=measure(last,gate,0);
  assert.ok(row,id+' invalid result');
  const archive=encode(last,id,1000);
  const copy=decode(JSON.parse(JSON.stringify(archive)));
  assert.deepEqual(measure(copy,gate,0),row);
  for(const t of [0,last.time,last.duration*.4,last.duration])
    assert.deepEqual(copy.sample(t),last.sample(t));
  return row;
}
for(const [id,input] of solutions.entries()){
  const row=cast(id,input);
  assert.ok(last.success,id+' expected hook');
  assert.equal(last.type,mission(id).level===9?'rack':'clear');
  assert.equal(score(id,row.move),1000);
  recordings.push(last);
  const miss=cast(id,[102,180]);
  assert.equal(last.success,false);
  assert.equal(score(id,miss.move),0);
}
assert.equal(recordings.length,30);
const base=encode(recordings[0]);
for(const item of [null,{}, {...base,v:2},{...base,other:1},{...base,time:1e9},{...base,target:2},
    {...base,data:'x'.repeat(48000)},{...base,focus:[1]}, {...base,data:''}])assert.throws(()=>decode(item));
const data={value:null,getItem(){return this.value;},setItem(k,v){this.value=v;}};
const first=vault(()=>data),stale=vault(()=>data);
for(const [i,t] of recordings.slice(0,8).entries())assert.ok(first.pin(t,i).includes('保存しました'));
const saved=data.value;
assert.equal(first.list.length,8);
assert.ok(stale.pin(recordings[9],9).includes('別のタブ'));
assert.ok(first.pin(recordings[9],9).includes('8本'));
assert.equal(data.value,saved);
const r=vault(()=>data);assert.equal(r.list.length,8);
assert.ok(r.remove(r.list[5]).includes('削除'));
assert.equal(r.list.length,7);
const bad=JSON.stringify({v:2,films:[]});
data.value=bad;
const failed=vault(()=>data);
assert.ok(failed.warning);
failed.pin(recordings[0]);
assert.equal(data.value,bad);
const memory=vault(()=>({getItem(){return null;},setItem(){throw Error('full');}}));
memory.pin(recordings[0]);assert.equal(memory.list.length,1);
assert.ok(memory.warning);
console.log('PASS 30 physical gate clears, 30 misses, exact transforms, archive quota/validation/stale tab guards');
