import assert from 'node:assert/strict';
import {withSource} from '../baseball-jackpot/test-kit.mjs';
const root='next/dungeon-jackpot/';
const lib=withSource(root,['labyrinth.js','relics.js','duelist.js','journey.js','journal.js'],import.meta.url);
const {maxHP}=await lib.load('labs/dungeon-jackpot/adventure.js');
const {begin,act,pack,restore,epilogue,glory,target,result,canRelease}=await lib.load(root+'journey.js');
const {reachable}=await lib.load(root+'labyrinth.js');
const {options,affordable,pair,slotOf}=await lib.load(root+'relics.js');
const {forecast,intent,allowed,weak}=await lib.load(root+'duelist.js');
const {journal,key,titles}=await lib.load(root+'journal.js');
const pick=(all,f)=>all.sort((a,b)=>f(b)-f(a))[0];
const bestPath=(s,i=s.index,lanes=reachable(s))=>{
  const rate=n=>{
    const c=s.map[i][n];
    const hero=s.hp/maxHP(s);
    const score={fight:2,elite:3,treasure:8,merchant:4,rest:hero<.68?11:2,trap:2,shrine:7,boss:2}[c.kind];
    return score+(c.spirit?36:0)+Number(c.ids.includes(s.order===1?3:1))+
      (i%4===2||i%4===3?0:bestPath(s,i+1,c.next)[1]*.7);
  };
  const lane=pick(lanes.slice(),rate);return [lane,rate(lane)];
};
function choose(s,rng=null){
  const any=list=>list[Math.floor(rng()*list.length)];
  const {phase}=s,ratio=s.hp/maxHP(s);
  if(phase==='route')return [rng?any(reachable(s)):bestPath(s)[0]];
  if(phase==='supply')return [Number(s.potions>0&&ratio<.56),...s.loadout];
  if(phase==='duel'){
    const d=s.duel;
    const list=[0,1,2,3,4].filter(a=>allowed(s,a));
    if(rng)return [any(list)];
    const score=a=>{
      const p=forecast(s,a);
      const value=p.lo*.6+p.hi*.4;
      if(p.lo>=d.hp)return 700-p.lo;
      if(a===3)return ratio<.39?245:-111;
      if(p.max+p.burn>=s.hp&&ratio>.1)return p.min>=s.hp?-200:-3;
      const offense=value*1.35+(p.breaks?19:0)+(a===4?10:0)+p.poise*4;
      const defense=(p.max+p.min)/2*(ratio<.64?1.6:1.02);
      return offense-defense+(a===2?6:0);
    };
    return [pick(list,score)];
  }
  if(phase==='loot'){
    const opts=options(s),list=opts.map((_,i)=>i).filter(i=>affordable(s,opts[i]));
    if(rng)return [any(list)];
    return [pick(list,i=>{
      const opt=opts[i];
      if(opt.heal&&ratio<.67)return 100;
      if(opt.gear!=null){
        const id=opt.gear;
        return (s.loadout[slotOf(id)]<0?30:14)+(id===s.loadout[slotOf(id)]?8:0)+(slotOf(id)===0?4:0)-(opt.curse?6:0);
      }
      return opt.potion?11:opt.stats?10:4;
    })];
  }
  if(phase==='rescue')return [rng?any([0,1,2,3].filter(i=>canRelease(s,i))):[0,1,2,3].find(i=>canRelease(s,i))];
  return [0];
}
if(process.argv[3]){
  const seed=Number(process.argv[3]),s=begin(seed,Number(process.argv[4]||0),Number(process.argv[5]||0)),steps=[];
  while(s.phase!=='ending'){
    const decision=choose(s);
    steps.push([s.phase,decision,s.index,s.choice?.kind]);
    assert.ok(act(s,decision));
  }
  console.log(JSON.stringify({steps,won:s.won,score:glory(s),run:pack(s),result:result(s)}));process.exit(0);
}
const count=Object.create(null);
const add=i=>count[i]=(count[i]||0)+1;
let max=0,done=0;
for(let run=0;run<4000;run++){
  const seed=run%1000+1;
  const s=begin(seed,run%3,Number(run>=2000));
  let n=seed;
  const rand=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  const mode=(s.trial?'night':'')+(run%2000<1000?'planned':'random');
  while(s.phase!=='ending'){
    const decision=choose(s,run%2000>=1000?rand:null);
    if(s.phase==='duel')add('attack'+decision);
    if(s.phase==='route')add('route'+s.map[s.index][decision[0]].kind);
    if(s.phase==='rescue')add('save'+decision);
    assert.ok(act(s,decision),'bad '+decision+' / '+s.phase);
    assert.ok(s.hp>=0&&s.hp<=maxHP(s));
    assert.ok(s.potions>=0&&s.gold>=0);
    if(s.phase==='supply'){
      if(s.draw.feverActive)add('burst');
      if(s.draw.globalFreeze){add('freeze');assert.ok(s.draw.pending.every(n=>n>=10));}
    }
    if(s.duel?.last?.charge)add('rage'+s.duel.e.shape);
    assert.ok(s.actions.length<=312);
    if(run<10){
      assert.deepEqual(restore(pack(s)),s);
      const before=JSON.stringify(s);
      assert.equal(act(s,[9000]),false);assert.equal(JSON.stringify(s),before);
    }
  }
  const data=pack(s);
  for(const [id,,,test] of titles)if(test(s))add('earned-'+id);
  s.bag.forEach((level,i)=>{if(level)add('gear'+i);});
  assert.deepEqual(restore(data),s);
  assert.equal(glory(s),target(result(s)).score);
  add(mode+(s.won?'Success':'Loss'));add(mode+s.order+(s.won?'W':'L'));add('end'+epilogue(s));
  if(s.won&&done++<4)console.log('Seed',seed,s.order,glory(s),s.actions.length,s.hp,s.spirits,s.path.join(''));
  max=Math.max(max,s.actions.length);
}
console.log(count,max);
for(const id of ['fight','elite','treasure','rest','merchant','shrine','trap','boss'])assert.ok(count['route'+id]);
for(const id of ['golem','mage','dragon'])assert.ok(count['rage'+id]);
for(let i=0;i<5;i++){assert.ok(count['attack'+i]);assert.ok(count['end'+i]);}
for(let i=0;i<18;i++)assert.ok(count['gear'+i]);
for(const [id] of titles)assert.ok(count['earned-'+id],'Unreachable '+id);
assert.ok(count.burst&&count.freeze&&count.plannedSuccess>count.randomSuccess&&count.nightplannedSuccess>count.nightrandomSuccess);
const area={raw:null,getItem(k){assert.equal(k,key);return this.raw;},setItem(k,v){assert.equal(k,key);this.raw=v;}};
const open=()=>journal(()=>area);
const j=open(),competing=open();
const run=begin(1,0);
assert.equal(j.save(run),true);
assert.equal(competing.save(begin(3,1)),false);
assert.deepEqual(competing.data.active,pack(run));
while(run.phase!=='ending'){
  assert.ok(act(run,choose(run)));
  assert.ok(j.save(run));
  const again=open();
  assert.equal(again.warning,'');
  if(run.phase!=='ending')assert.deepEqual(restore(again.data.active),run);
}
const bytes=area.raw;
assert.equal(j.save(run),false);
assert.equal(area.raw,bytes);
assert.equal(j.data.finished,1);
for(let i=0;i<10;i++){
  const s=begin(i+2,i%3);
  assert.ok(j.save(s));
  while(s.phase!=='ending'){assert.ok(act(s,choose(s)));assert.ok(j.save(s));}
}
assert.equal(j.data.runs.length,8);
assert.equal(open().warning,'');
console.log('replay archive length',area.raw.length);
const base=area.raw;
const badPlay=JSON.parse(base);badPlay.runs[0].game.actions[2][2]=900;
const badScore=JSON.parse(base);badScore.best=[0,0];
for(const x of ['not json','null',base.slice(0,-1),JSON.stringify({...j.data,v:2}),JSON.stringify(badPlay),
  JSON.stringify(badScore),JSON.stringify({...j.data,nextVersion:1})]){
  area.raw=x;const secured=open();assert.ok(secured.warning);secured.save(begin(1,0));assert.equal(area.raw,x);
}
const fail=journal(()=>({getItem(){return null;},setItem(){throw Error('Quota');}}));
assert.ok(fail.save(begin(1,0)));assert.ok(fail.warning);
const keyframes=pack(run);
for(const x of [null,{},[1],{...keyframes,order:-1},{...keyframes,seed:0},{...keyframes,v:2},
  {...keyframes,trial:4},{...keyframes,actions:[...keyframes.actions,[0]]},{...keyframes,actions:[['1']]}]){
  assert.throws(()=>restore(x));
}
for(const input of [{},null,{...result(run),params:{order:0,trial:3,rules:1}},{...result(run),mode:'rogue'},
  {...result(run),seed:-7},{...result(run),score:1e7}])assert.equal(target(input),null);
console.log('PASS 4000 runs, branches, trophies, replay, journal conflicts, invalid saves, quota and challenge validation');
