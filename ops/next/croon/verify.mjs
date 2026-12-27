// Local, read-only DEV bundle. Do not export solutions in the client.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {apply as patch} from './apply.mjs';

const old=JSON.parse(readFileSync(process.argv[2])),files={...old};
patch(files);
const prefix='next/croon/',root='labs/croon/';
const additions=Object.keys(files).filter(k=>k.startsWith(prefix));
const edits=Object.keys(old).filter(k=>files[k]!==old[k]);
assert.deepEqual(edits.sort(),['book.js','game.js','index.html','machine.js','optics.js','plans.js'].map(k=>root+k));
assert.equal(additions.length,16);
assert.ok(!files[root+'index.html'].includes('id="crDeck"'));
assert.ok(files[prefix+'workshop.js'].includes('crDeck'));
for(const trial of [{...files},{...old,[root+'index.html']:''},{...old,[root+'optics.js']:old[root+'optics.js'].repeat(2)},
  {...old,[prefix+'workshop.js']:'retained'}]){
  const before={...trial};assert.throws(()=>patch(trial));assert.deepEqual(trial,before);
}
for(const k of [...edits,...additions].filter(k=>k.endsWith('.js'))){
  execFileSync(process.execPath,['--input-type=module','--check'],{input:files[k]});
}
const size=(names,f)=>[names.reduce((n,k)=>n+Buffer.byteLength(f[k]),0),names.reduce((n,k)=>n+gzipSync(f[k]).length,0)];
console.log('source and individual gzip (bytes)',size(edits,old),size(edits,files),size(additions,files));
const code=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const motion=code(files[root+'motion.js']);
const library=new Map();
function lib(k){
  if(library.has(k))return library.get(k);
  const src=files[prefix+k].replaceAll('../../labs/croon/motion.js',motion)
    .replace(/from '\.\/([a-z0-9-]+\.js)'/g,(s,name)=>"from '"+lib(name)+"'");
  const url=code(src);library.set(k,url);return url;
}
const {R,BR,HR,holesFor,device}=await import(motion);
const {encode,decode,valid,solve,step,spring,ramp,teeth,mechanism}=await import(lib('mechanics.js'));
const {course,month,apply,build,drive,relay,replay,proof,verify,legal}=await import(lib('drive.js'));
const {signs,clockFace,bench,request,parameters,result}=await import(lib('stars.js'));
const {Album,key}=await import(lib('album.js'));
const {Turn}=await import(lib('sessions.js'));
const {timeline}=await import(lib('path.js'));
const {sculpt}=await import(lib('motor.js'));
const date=Date.UTC(2027,0,31,15);
assert.equal(month(date-1),202701);assert.equal(month(date),202702);
for(const n of [-1,null,NaN,'4',12.3,false,undefined,648,1e12])assert(!valid(n));
assert.throws(()=>encode(0,1,2));assert.throws(()=>bench(0,1,1,2));assert.throws(()=>clockFace(12));
for(let p=1;p<=6;p++){
  const s=spring(p);
  assert(Math.abs(ramp(s,s.arrival)-1)<1e-10);
  if(p>1)assert(s.speed>spring(p-1).speed);
}

let total=0,drops=0,red=0,contacts=0,gold=0,smallest=Infinity,largest=0;
let maximum=0,peak=0;
const recipes=new Map();
const id=b=>[b.kind,b.s,b.speed,b.dir].join('.');
for(let kind=0;kind<6;kind++)for(let s=0;s<3;s++)for(let speed=0;speed<3;speed++)for(const dir of [-1,1]){
  const b={kind,s,speed,dir};
  const holes=holesFor(s);
  let best=-1,quickest=2161,hits=0,bad=-1;
  const powers=new Set();
  for(let t=0;t<648;t++){
    const conf=decode(t);
    assert.equal(encode(conf.power,conf.tilt,conf.phase),t);
    const v=solve(b,t,true),k=v.index*4,p=v.path;
    assert.equal(p.length,2161*4);
    if(v.won){
      assert.equal(v.guide,2);
      assert(v.nearest<=HR-.85*BR);powers.add(conf.power);
      if(v.index<quickest){best=t;quickest=v.index}
      red++;hits++;
    }else bad=t;
    if(v.pocket>=0){
      drops++;
      const q=holes[v.pocket];
      assert((p[k]-q.x)**2+(p[k+1]-q.z)**2<(HR-.85*BR)**2);
      assert(p[k+2]**2+p[k+3]**2<1.8**2);
    }else assert.equal(v.index,2160);
    if(v.contacts)contacts++;
    if(v.guide===2)gold++;
    for(let j=0;j<=k;j+=4){
      assert(p[j]*p[j]+p[j+1]*p[j+1]<=(R-BR+1e-6)**2);
      maximum=Math.max(maximum,p[j+2]**2+p[j+3]**2);
    }
    assert.equal(v.marks.length,v.contacts);
    total++;
  }
  assert(hits>0&&powers.size>=4&&best>=0&&bad>=0);
  smallest=Math.min(smallest,hits);largest=Math.max(largest,hits);
  recipes.set(id(b),{best,bad});
  const arm=mechanism(teeth(b,1),.28);
  const counters={};
  const draw=shape=>(...args)=>{
    const type=shape+(args.at(-1)===true?'lamp':'metal');
    for(const a of args)if(Array.isArray(a))assert(a.every(Number.isFinite));
    counters[type]=(counters[type]||0)+1;
    peak=Math.max(peak,counters[type]);assert(peak<=64);
  };
  sculpt({rod:draw('rod'),orb:draw('orb'),ring:draw('ring')},b,arm,holes,.6,{tray:{ramp:{tx:1,tz:0,nx:0,nz:1,length:2.69,end:{x:0,y:1,z:1}}},shot:{shot:spring(3)}},.07);
  const free=bench(kind,s,speed,dir);
  const incoming=request({mode:free.mode,seed:free.seed,params:parameters(free),better:'high',score:0});
  assert.deepEqual(incoming,{...free,target:0});
}
console.log({total,drops,red,contacts,gold,smallest,largest,maxSpeed:Math.sqrt(maximum),peak});
assert.equal(total,69984);
const oldKey='asobiroom.croon.record.v1';
const previous='{"balls":34,"win":3,"oldField":true}';
const store=new Map([[oldKey,previous]]);
globalThis.localStorage=globalThis.sessionStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const album=new Album();
const winning=spec=>spec.boards.map(b=>recipes.get(id(b)).best);
for(let i=0;i<signs.length;i++){
  const spec=clockFace(i),r=replay(spec,winning(spec));
  assert(r.won&&r.stars===3);
  const d={...result(r),seed:spec.seed,params:parameters(spec)};
  assert.deepEqual(request(d),{...spec,target:r.score});
  assert(!request({...d,seed:1}));assert(!request({...d,score:4000}));
  assert(!album.record(replay(request(d),winning(spec))));
  assert(album.record(r));assert(!album.record(r));
}
assert.equal(album.state.count,12);assert.equal(album.state.stars,36);assert.equal(album.state.tier,4);
assert(album.edit(d=>{d.finish=4;return true}));
const saved=store.get(key);
assert.equal(new Album().state.value.finish,4);
console.log('album bytes',Buffer.byteLength(saved));
for(const text of ['{','{"v":99}',saved.replace('"v":1','"v":9')]){
  store.set(key,text);
  const bad=new Album();assert(bad.note);
  bad.edit(d=>{d.pulse=true;return true});assert.equal(store.get(key),text);
}
assert.equal(store.get(oldKey),previous);
// Exercise the cumulative counter independently of its DOM hooks.
const {retain}=await import(code(files[prefix+'classic.js'].replace(/^import .*;$/m,'')));
const bank={balls:34,win:3},save=retain(oldKey,bank);
bank.balls++;
assert(save());assert.deepEqual(JSON.parse(store.get(oldKey)),{balls:35,win:3,oldField:true});
store.set(oldKey,JSON.stringify({balls:97,win:5,other:1}));
bank.balls++;bank.win++;
assert(save());assert.deepEqual(bank,{balls:98,win:6});
assert.equal(JSON.parse(store.get(oldKey)).other,1);
for(const data of ['{','[]','null','{"v":3}','{"balls":-1}','{"win":1.5}']){
  store.set(oldKey,data);bank.balls++;
  assert(!save());assert(save.protected);assert.equal(store.get(oldKey),data);
}
assert(solve(clockFace(0).boards[0],109).won);
for(const mode of [drive,relay])for(let n=0;n<60;n++){
  const seed=202601+n,spec=course(mode,seed);
  let current=build(spec);
  for(const t of winning(spec)){
    assert(legal(mode,seed,proof(current).inputs,t));
    current=apply(current,t,true).run;
  }
  assert(current.done&&current.won&&current.stars===3&&current.score<=3600);
  const record=proof(current);
  assert(verify(mode,seed,record,current.score));
  assert(!legal(mode,seed,record.inputs,4));
  assert(!verify(mode,seed,record,current.score-1));
  assert(!verify(mode,seed+1,record,current.score));
  assert(!verify(mode,seed,{...record,v:2},current.score));
  assert(!verify(mode,seed,{...record,inputs:[...record.inputs,2]},current.score));
  assert(!verify(mode,seed,{...record,inputs:[true]},current.score));
  assert.deepEqual(replay(spec,record.inputs),current);
  const lost=replay(spec,Array(6).fill(recipes.get(id(spec.boards[0])).bad));
  assert(!lost.won&&lost.done&&lost.score===0&&verify(mode,seed,proof(lost),0));
}
for(const count of [2,3,4]){
  const seat={count,turn:2304,seed:117604,backlog:0};
  const players=Array.from({length:count},(_,index)=>new Turn(relay,{...seat,index}));
  const log=[];
  const tasks=[...winning(players[0].run.spec)];
  tasks.unshift(...Array(3).fill(recipes.get(id(players[0].run.board)).bad));
  for(const t of tasks){
    const index=log.length%count,p=players[index];
    assert(p.enabled&&players.filter(p=>p.enabled).length===1);
    const packet={move:move=>log.push({index,move})};
    const before=log.length;
    p.shoot(packet,t);p.shoot(packet,t);
    assert.equal(log.length,before+1);
    for(const actor of players){
      assert(!actor.receive({...log.at(-1),index:(index+1)%count}));
      assert(actor.receive(log.at(-1)));
      assert(!actor.receive(log.at(-1)));
    }
    if(log.length===4){
      const copy=new Turn(relay,{...seat,index:1,backlog:4});
      for(const m of log)copy.receive(m);
      assert.deepEqual(copy.run,players[0].run);players[1]=copy;
    }
  }
  assert(players.every(p=>p.run.won&&p.run.score===players[0].run.score));
  const person={...seat,index:0};
  const athlete=new Turn(drive,person);
  athlete.shoot({},tasks[0]);
  assert.deepEqual(new Turn(drive,person).run,athlete.run);
}

const vendor=files['next/vendor/three-0.160.1.js'];
if(vendor){
  const T=await import(code(vendor));
  const model=device(T);
  for(const spec of signs.map((_,i)=>clockFace(i))){
    for(const board of spec.boards){
      const t=recipes.get(id(board)).best;
      model.setTilt(decode(t).tilt);
      const shot=solve(board,t,true);
      const video=timeline({T,model},board,shot,true);
      for(const sub of [0,.02,shot.shot.arrival,video.closest,video.impact,video.duration]){
        const {ball}=video.sample(sub);
        const point=ball.mesh.position.toArray(),rotation=ball.mesh.quaternion.toArray();
        assert(point.every(Number.isFinite)&&Math.abs(ball.mesh.quaternion.length()-1)<1e-6);
        video.sample(.145);
        const again=video.sample(sub).ball.mesh;
        assert.deepEqual(again.position.toArray(),point);
        assert.deepEqual(again.quaternion.toArray(),rotation);
      }
    }
  }
  console.log('3D ramps and reverse seeks verified');
}else console.log('no Three module in fixture; sample checks skipped');
console.log('commands, records, cosmetics, challenge, room replay and invalid inputs verified');
