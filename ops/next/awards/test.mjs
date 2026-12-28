import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {webcrypto} from 'node:crypto';
import {goals,curriculum,samples} from './goals.js';
import {outcome,validResult,fromBook,prix} from './facts.js';
import {awardsClient} from './pack.mjs';
const input=process.argv[2];
const src=awardsClient(input);
const key='asobiroom-player-v1';
const today='2026-12-27',time=Date.parse(today+'T12:00+09:00');
let tick=time;
class Clock extends Date{
  constructor(...args){super(...(args.length?args:[tick]))}
  static now(){return tick}
}
function fixture(raw,other){
  const map=other||new Map(),responses=[];
  if(raw)map.set(key,raw);
  const env={
    Date:Clock,crypto:webcrypto,navigator:{onLine:true},performance,
    location:{pathname:'/dev/home-library/'},document:{addEventListener(){},hidden:false},
    localStorage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},
    addEventListener(){},dispatchEvent(e){responses.push(e.type)},CustomEvent:class{constructor(t){this.type=t}},
    console,fetch(){throw Error('Unexpected network call')},
  };
  env.window=env;
  runInNewContext(src,env,{timeout:1000});
  const p=env.asobiPlayer,j=env.asobiProgress;
  const save=(k,v)=>map.set(k,JSON.stringify(v));
  function finish(id,mode,patch={}){
    const d={mode,at:tick,won:true,highlight:true,score:1,...patch};
    const k='asobiroom:next:v1:'+id;
    const data=JSON.parse(map.get(k)||'null')||{v:1,best:{},history:[],months:{},wins:0,n:0,badges:{}};
    data.n++;if(d.won)data.wins++;
    data.history=[d,...data.history].slice(0,48);
    data.best[d.mode]=d;
    save(k,data);
    const receipt=p.festival.accept(id,d);
    return {receipt,repeat:()=>p.festival.accept(id,d),d};
  }
  return {p,j,map,save,finish,env};
}
const timed=fixture();
const a=timed.finish('sky-stack','sky-site-0',{seconds:8});
assert.ok(a.receipt);
assert.equal(a.repeat(),false);
assert.equal(timed.p.get().journey.seconds,8);
timed.finish('sky-stack','sky-site-1',{seconds:90000000});
timed.finish('sky-stack','practice',{seconds:150});
assert.equal(timed.p.get().journey.seconds,8);
assert.equal(timed.p.get().xp,35);
const check=fixture();
assert.equal(Object.keys(check.p.GAMES).length,48);
assert.equal(Object.keys(check.j.goals).length,48);
assert.equal(Object.keys(goals).length,30);
assert.ok(Object.values(check.j.goals).every(rows=>rows.length>=3));
const initial=check.p.achievements();
assert.equal(new Set(initial.map(row=>row.id)).size,initial.length);
assert.ok(initial.length>180);
for(const item of check.j.items)assert.ok(initial.find(row=>row.id===item.award),item.award);
assert.ok(!initial.filter(row=>row.earned).length);
assert.equal(check.p.get().xp,0);
assert.equal(check.p.get().public,true);
assert.equal(check.p.festival.existing(false).length,0);
assert.ok(!check.p.festival.tournament({local:true,id:'a',players:2,completed:false}));
assert.ok(!check.p.festival.tournament({local:true,id:'a',spectator:true,completed:true}));
const bad=fixture('{corrupt');
bad.p.record('darts');
assert.equal(bad.map.get(key),'{corrupt');
assert.equal(bad.map.get(key+'-recovery'),'{corrupt');
assert.equal(bad.p.get().storageWarning,true);
for(const future of [{v:2},{festival:{v:2,receipts:[]}},{festival:{v:1,receipts:'x'}},
    {journey:{v:1,best:[]}}, {journey:{v:2,best:{'chess.king':4}}}]){
  const save=JSON.stringify({...check.p.get(),...future});
  const locked=fixture(save);
  assert.equal(locked.p.get().storageWarning,true);
  assert.equal(locked.p.festival.existing(),null);
  assert.equal(locked.map.get(key),save);
}
const first=check.finish('kanji-travelers','traveler-route',{score:13756});
assert.equal(first.receipt.xp,35);
assert.equal(first.repeat(),false);
assert.ok(check.p.get().journey.earned['kanji-travelers.exact.1']);
assert.equal(check.p.get().xp,35);
const other=fixture(null,check.map);
assert.equal(other.p.get().xp,35);
assert.equal(other.p.festival.accept('kanji-travelers',first.d),false);
assert.equal(other.p.festival.accept('kanji-travelers',{...first.d,at:time+1}),false);
assert.equal(check.finish('kanji-travelers','challenge',{score:13200}).receipt,false);
tick+=500;
assert.equal(check.finish('kanji-travelers','traveler-route',{score:11211}).receipt.xp,0);
assert.equal(check.p.get().starts,2);
assert.equal(check.p.get().xp,35);
assert.equal(other.p.festival.existing(false).length,0);
const awarded=other.p.claimAll();
assert.ok(awarded>0);
assert.equal(check.p.claimAll(),0);
assert.equal(check.p.get().xp,35+awarded);
assert.equal(other.p.claimAll(),0);
const x=check.p.get().xp;
check.p.record('bowling');
check.p.result('bowling',{strikes:5,streak:3,score:236});
check.p.record('bowling','clear');
tick+=510;
check.finish('bowling','standard',{score:236});
assert.equal(check.p.get().xp,x+35);
assert.equal(check.p.get().games.bowling,1);
assert.equal(check.p.get().journey.best['bowling.score'],236);
assert.equal(check.p.chooseReward('blaze'),true);
assert.equal(check.p.chooseReward('lunar',true),true);
assert.equal(check.p.get().journey.favorites.lunar,true);
const before=check.p.get().xp;
for(const id of curriculum){
  if(!samples.includes(id)){
    for(let n=0;n<6;n++)check.finish(id,'puzzle',{id:'task-'+n});
    assert.equal(check.p.get().journey.best[id+'.study'],6);
    assert.equal(check.p.get().xp,before+(check.p.get().starts-3)*35);
  }
  tick+=6000;
  check.finish(id,'cpu',{difficulty:3});
}
for(const [id,mode,score] of [
  ['life-jackpot','harbor',900],['life-jackpot','life',400],
  ['baseball-jackpot','career',12],['baseball-jackpot','pennant',760],
  ['dungeon-jackpot','dungeon',4],['dungeon-jackpot','abyss',205],
  ['sky-stack','sky-site-0',100],['five-bomber','rail-local',800],
  ['trick-shot','time-3',4100],['trick-shot','studio-ring-25',1000],
  ['croon','clock-star-8',342],['gymkhana','wharf-track-1',23500],['gymkhana','endless',9990],
  ['steel-ball','forge-line-1',5100],['treasure-rail','classic',222],
  ['treasure-rail','express',900],['kanji-travelers','traveler-easy-1',31000],
  ['medal-pusher','park-tally',768],['medal-pusher','parade-cup',3400],
]){
  tick+=5000;
  const {receipt,repeat}=check.finish(id,mode,{score});
  assert.equal(receipt.xp,35,id+' '+mode);
  assert.equal(repeat(),false);
}
const reg=check.p.festival;
assert.equal(reg.tournament({completed:true,local:true,id:'a',recorded:5,retired:0,players:4,team:true,
    course:['kyudo','bowling','gunman','darts','billiards']}).xp,35);
for(let i=1;i<=70;i++)
  assert.ok(reg.post({game:i,id:'mail'+i,won:true,remote:i===3}));
reg.post({id:'route',stars:3});
const startXP=check.p.get().xp;
for(const code of ['clear.03','03.name','03.reel','03.mother','clear.04','04.dark','04.records','04.chapel','clear.11','11.bell','11.pipe','11.reply'])
  check.save('asobiroom.sector.dev.v1.'+code,{v:1,at:null});
assert.ok(reg.existing(false).length>=3);
assert.equal(check.p.get().journey.best['sector-11.reply'],undefined);
assert.equal(reg.existing(true,['sector-03'],'a different owner'),null);
assert.deepEqual([...reg.existing(true,['sector-03'],check.p.get().id)],['sector-03']);
assert.equal(check.p.get().journey.earned['sector-11.reply.1'],undefined);
assert.equal(reg.existing(true,['unknown']),null);
assert.equal(check.p.get().xp,startXP);
reg.existing(true);
assert.equal(check.p.get().xp,startXP);
assert.equal(check.p.get().journey.earned['sector-11.reply.1'],0);
assert.equal(reg.existing(false).length,0);
const missing=check.p.achievements().filter(b=>goals[b.game]&&!b.earned).map(b=>b.id);
assert.deepEqual([...missing],[]);
const gameCount=Object.keys(check.p.get().journey.earned).length;
const later=fixture(check.map.get(key));
assert.equal(Object.keys(later.p.get().journey.earned).length,gameCount);
assert.equal(later.p.get().journey.outfit.icon,'blaze');
assert.equal(later.p.get().xp,startXP);
assert.equal(later.p.get().journey.favorites.lunar,true);
assert.equal(later.p.get().journey.earned['sector-11.reply.1'],0);
console.log('PASS 48 games',initial.length,'achievements',check.j.items.length,'items, 30 adapter groups, unlinked training, races, duplicate receipts, no XP for readings, damaged data protected');
