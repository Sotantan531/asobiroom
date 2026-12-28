import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {apply} from './apply.mjs';
import {old,candidate as files,base,ext,T,get,prior} from './fixture.mjs';

const added=Object.keys(files).filter(k=>k.startsWith(ext));
const edits=Object.keys(old).filter(k=>files[k]!==old[k]).sort();
assert.deepEqual(edits,['art.js','controls.js','engine.js','game.js','index.html','mint.js','physics.js',
  'studio.js','transport.js'].map(k=>base+k));
for(const test of [{...files},{...old,[base+'index.html']:''},
  {...old,[base+'game.js']:old[base+'game.js'].repeat(2)},{...old,[ext+'signals.js']:'keep!'}]){
  const before={...test};assert.throws(()=>apply(test));assert.deepEqual(test,before);
}
for(const k of [...added,...edits]){
  if(k.endsWith('.js'))execFileSync(process.execPath,['--input-type=module','--check'],{input:files[k]});
}
function size(list,bank){
  return [list.reduce((n,k)=>n+Buffer.byteLength(bank[k]),0),list.reduce((n,k)=>n+gzipSync(bank[k]).length,0)];
}
console.log('source sizes raw / gzip bytes',added.length,'added,',size(added,files),edits.length,'edited',
  size(edits,old),'to',size(edits,files));
const {cup,crew,verify,encode,validate,signals,finish,month,beamScore}=await get(ext+'signals.js');
const {Park,decode,oldKey,key,badges}=await get(ext+'keeps.js');
const {Seat,seatKey,retain}=await get(ext+'store.js');
const {Strip,compact,recover,cap}=await get(ext+'strip.js');
const {attractions}=await get(ext+'attractions.js');
const {feeder}=await get(ext+'feeder.js');
const {mint}=await prior(base+'mint.js');
const {litLane}=await get(ext+'feeder.js');
const {camera}=await get(ext+'painter.js');
const {stops}=await get(ext+'lens.js');
function trial(mode,seed){
  const plan=signals(seed);
  const rails=[],gates=[];
  for(const [i,row]of plan.entries()){
    if(i<6){
      rails.push(encode(56+i*270,0,row.light[0]),encode(56+i*270,1,row.light[1]),
        encode(120+i*270,0,row.light[0]));
    }
    gates.push((120+i*270)*3+row.lane);
  }
  return {v:1,mode,seed,t:finish,rails,gates,tray:[18,4,6,0]};
}
assert.equal(month(Date.parse('2026-12-31T14:59:59Z')),202612);
assert.equal(month(Date.parse('2026-12-31T15:00:00Z')),202701);
assert.deepEqual([0,3,4,9,10].map(beamScore),[160,160,80,80,0]);
let largest=0;
for(const mode of [cup,crew])for(let i=0;i<1000;i++){
  const seed=i===0?2147483647:i;
  const proof=trial(mode,seed);
  assert.ok(verify(mode,seed,proof,5000));assert.equal(validate(mode,seed,proof).score,5000);
  largest=Math.max(largest,Buffer.byteLength(JSON.stringify(proof)));
  for(const patch of [{v:2},{seed:-1},{mode:'wrong'},{x:2},{t:finish-1},
    {rails:[1]},{rails:[...proof.rails,proof.rails.at(-1)]},{rails:[proof.rails[0],proof.rails[0]]},
    {gates:[4,5]},{gates:[5]},{gates:[proof.gates[0],proof.gates[0]]},
    {tray:[1,5,6,0]},{tray:[1,0,50,1]},{tray:[250,3,0,0]},{tray:[-1,4,6,0]},{tray:[1,1,1,1010]}])
    assert.ok(!verify(mode,seed,{...proof,...patch},5000));
  assert.ok(!verify(mode,seed,proof,4999));
}
console.log('2000 perfect score permutations, 34000 rejections, largest sampled proof bytes',largest);
assert.ok(largest<=550);

const clean=()=>{
  const map=new Map();
  return {setItem(k,v){map.set(k,v)},getItem(k){return map.get(k)??null}};
};
globalThis.localStorage=clean();globalThis.sessionStorage=clean();
const v={best:180,sound:false,unknown:{v:2}};
localStorage.setItem(oldKey,JSON.stringify(v));
const save={best:152,sound:false};const keep=retain(save);
assert.ok(keep());assert.equal(save.best,180);
save.best=183;save.sound=true;assert.ok(keep());
assert.deepEqual(JSON.parse(localStorage.getItem(oldKey)),{...v,sound:true,best:183});
for(const raw of ['{','123','null','{"v":4}','{"best":"x"}']){
  localStorage.setItem(oldKey,raw);assert.equal(keep(),false);assert.equal(localStorage.getItem(oldKey),raw);
  localStorage.setItem(key,raw);const park=new Park();
  park.set('rides',false);assert.ok(park.note);assert.equal(localStorage.getItem(key),raw);
  sessionStorage.setItem(seatKey,raw);
  const bad=new Seat(cup,{index:1,seed:month(),turn:2});assert.ok(bad.invalid);
  bad.save({proof:trial(cup,month()),rail:[]},[0,0]);assert.equal(sessionStorage.getItem(seatKey),raw);
}
globalThis.localStorage=clean();globalThis.sessionStorage=clean();
const a=new Park(),b=new Park();const f={info:{time:0}};
a.rolls({type:'collect',n:1},f);assert.equal(a.size,0);
a.rolls({type:'launch',n:0},{...f,parade:true});assert.ok(!a.active);
a.rolls({type:'launch',n:0},f);
b.set('pulse',true);
a.rolls({type:'launch',n:1},f);
a.flush();b.refresh();
assert.equal(b.value.stats.left,1);assert.equal(b.value.stats.right,1);assert.ok(a.value.pulse);
for(let i=0;i<75;i++){
  const shot=(type,n,at)=>a.rolls({type,n,at},f);
  f.info.time=i*.5;
  shot('launch',i%2);shot('collect',1);shot('payout');
  if(i%15===0)shot('collect',5);
  if(i<3){shot('ball',i);shot('checker',i);shot('wheel','satellite')}
  if(i===3){shot('wheel','jackpot');shot('reach');shot('award',300,'wheel');shot('award',12,'reels')}
}
a.flush();assert.equal(a.size,18);
const seed=month(),proof=trial(cup,seed);
for(let i=0;i<3;i++)a.parade({proof,score:5000});
assert.equal(a.size,24);assert.equal(a.stage,7);assert.equal(a.season.score,5000);
const t=JSON.stringify(a.value.earned);
a.parade({proof,score:5000});assert.equal(t,JSON.stringify(a.value.earned));
for(const [id]of badges){assert.ok(a.set('coat',id));assert.equal(decode(localStorage.getItem(key)).coat,id)}
assert.throws(()=>a.set('coat','unknown'));
assert.throws(()=>a.parade({proof:trial(crew,seed),score:5000}));
const init={index:1,seed,turn:2};
const user=new Seat(cup,init);
user.save({proof,rail:[]},[-7,23]);
const again=new Seat(cup,init);
assert.deepEqual(again.rebuild.proof,proof);assert.deepEqual(again.rebuild.angles,[-7,23]);
assert.ok(!new Seat(cup,{...init,index:2}).rebuild);
console.log('24 awards by event contracts, legacy, concurrent, damaged/future, unknown fields, seat recovery');

const strip=new Strip();
const frame={count:223,info:{},rails:[],body:new Float32Array(15*223)};
for(let i=0;i<223;i++){
  frame.body[i*15]=i%5;
  frame.body[i*15+8]=i/38-2;frame.body[i*15+9]=Math.sin(i);
  frame.body[i*15+10]=Math.cos(i);
  frame.body[i*15+14]=1;
}
const out=recover(compact(frame));
assert.equal(out.frame.count,223);
for(let i=0;i<223;i++)for(let k=8;k<15;k++)
  assert.ok(Math.abs(out.frame.body[i*15+k]-frame.body[i*15+k])<=1/4096);
for(let i=0;i<11000;i++){
  const f={...frame,info:{time:i/90}};
  if(i===118)strip.flag({type:'award',n:300},f);
  strip.sample(f);
}
assert.ok(strip.last.length<=cap&&strip.frozen.length<=cap);
const bytes=[...strip.last,...strip.frozen].reduce((n,f)=>n+f.data.byteLength,0);
assert.ok(bytes<660000);assert.match(strip.clip().label,/300/);
strip.clear();assert.equal(strip.clip(),null);
console.log('11000 snapshots, peak + recent transform bytes',bytes);

const scene=new T.Scene(),tour=attractions(T,scene);
tour(0,0);assert.equal(scene.children.length,0);
const parts=[];
for(let n=1;n<=7;n++){
  tour(n,n);const visible=scene.children.filter(k=>k.visible).length;
  parts.push(visible);assert.ok(visible>=(parts.at(-2)||0));
}
for(let i=0;i<100;i++){
  tour(i*.17,i%8);scene.updateMatrixWorld();
  for(const m of scene.children){
    assert.ok(m.matrix.elements.every(Number.isFinite));
    if(m.isInstancedMesh)assert.ok(m.instanceMatrix.array.every(Number.isFinite));
  }
}
for(const m of scene.children){
  assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite));
}
assert.equal(scene.children.length,parts.at(-1));assert.ok(parts.at(-1)<20);
const lit=litLane(),p=new T.Group(),rack=feeder(T,p,{geometry:mint(T),material:new T.MeshBasicMaterial()});
const show={proof,lit:validate(cup,seed,proof).beams};
const completed=lit(show);assert.deepEqual(completed.count,[0,0,0]);assert.ok(completed.hit);
assert.ok(rack(show)>=0);
show.lit=Array.from({length:6},()=>[0,0]);rack(show);assert.equal(p.children[0].children[1].count,6);
assert.equal(rack(null),-1);assert.equal(p.children[0].visible,false);
const lens=camera();
for(const [j] of stops.entries())for(const a of [-.47,0,.47]){
  lens.set(-1,390,422,0,7,{index:j,angle:a,pitch:.01},1);
  const at=lens.project(stops[j][1],stops[j][2],stops[j][3]);
  assert.ok(Number.isFinite(at.x)&&Number.isFinite(at.y));
}
console.log('finite geometry and instance transforms, batches per level',parts);
