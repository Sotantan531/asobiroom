// node --experimental-vm-modules ops/next/life-jackpot/test-model.mjs PRIVATE_REFRESH_MAP
import {SourceTextModule} from 'node:vm';
import {readFileSync} from 'node:fs';
import {posix} from 'node:path';
import assert from 'node:assert/strict';
import {fresh,advance,pending,select,ages,snapshot} from './chronicle.js';
import {chapters} from './encounters.js';
import {paths,finale} from './finale.js';
import {valid,harborSave,key} from './harbor-save.js';

const files=JSON.parse(readFileSync(process.argv[2],'utf8'));
const root='labs/life-jackpot/forty/engine/';
const modules=new Map();
function load(id){
  if(!id.startsWith(root)||!files[id])throw Error('Unknown import '+id);
  if(!modules.has(id))modules.set(id,new SourceTextModule(files[id],{identifier:id}));
  return modules.get(id);
}
const mod=load(root+'index.js');
await mod.link((id,parent)=>load(posix.join(posix.dirname(parent.identifier),id)));
await mod.evaluate();
const game=mod.namespace;
const offer=chapters(game.JOBS);
const counts={},routes=new Set();
const every=new Set();
let rnd=35;
function random(n){rnd=(Math.imul(1664525,rnd)+1013904223)>>>0;return Math.floor(rnd/4294967296*n);}
const plays=Number(process.env.PLAYS)||1400;
const sessions=new Map();
const present=()=>({getItem:k=>sessions.get(k)??null,setItem:(k,v)=>{assert.equal(k,key);sessions.set(k,v);}});
const slot=()=>harborSave(game,console.log,present);
const session=slot();
let events=0,offers=0,receipts=0,employment=0,different=0;
let ending;
for(let seed=1;seed<=plays;seed++){
  let state={...game.create(seed),runId:'port-'+seed+'-1',coast:fresh()};
  let pick=game.next(state);
  const verify=seed<=32;
  while(pick){
    const unchanged=verify?structuredClone(state.coast):null;
    const i=random(Math.max(1,pick.choices.length));
    const spun=game.draw(state,i,true);
    if(verify){
      assert.equal(advance({},spun),spun);
      const again=game.draw(state,i,true);
      assert.deepEqual(again,spun);
    }
    const before=state;
    state=advance(state,spun);
    if(verify)assert.deepEqual(before.coast,unchanged);
    if(state.history.at(-1).coastIncome)receipts++;
    if(state.history.at(-1).coastTraining)employment++;
    if(pending(state)){
      if(verify){
        assert.ok(session.checkpoint(state));
        const restored=slot();
        assert.deepEqual(JSON.parse(JSON.stringify(state)),restored.data.run,'pending at '+pick.age);
        assert.ok(pending(restored.data.run));
        assert.throws(()=>advance(state,game.draw(state)));
      }
      const options=offer(state);
      assert.equal(options.age,pick.age);
      assert.equal(options.rows.length,3);
      assert.equal(select(state,offer,'missing'),null);
      const allowed=options.rows.filter(row=>!row.disabled);
      assert.ok(allowed.length);
      const branches=[];
      for(const item of options.rows){
        offers++;
        const after=select(state,offer,item.id);
        if(item.disabled){assert.equal(after,null);continue;}
        assert.ok(after&&after.coast.log.length===state.coast.log.length+1);
        assert.equal(select(after,offer,item.id),null);
        for(const stat of game.STATS){
          const expected=before.stats[stat]+(after.history.at(-1).changes[stat]||0);
          assert.equal(after.stats[stat],expected,pick.age+' '+stat);
          assert.ok(after.stats[stat]>=0);
        }
        every.add(item.id);
        branches.push(after);
        if(pick.age===34){
          const result=finale(after);
          counts[result.id]=(counts[result.id]||0)+1;
          routes.add(result.id);
          assert.ok(!result.text.includes('undefined'));
        }
      }
      if(branches.length>1&&branches[0].stats.資産!==branches[1].stats.資産)different++;
      state=branches[random(branches.length)];
      events++;
      if(verify){
        assert.ok(session.checkpoint(state));
        assert.deepEqual(JSON.parse(JSON.stringify(state)),slot().data.run,'resolved at '+pick.age);
      }
    }
    pick=game.next(state);
  }
  assert.equal(state.history.length,20);
  assert.equal(state.coast.log.length,ages.length);
  assert.deepEqual(snapshot(state.coast,ages.length).light,state.coast.light);
  const original=game.finish(state);
  assert.ok(original.score>0&&original.ending);
  ending={...state,complete:true};
  if(verify){
    assert.ok(session.checkpoint(ending,original));
    const backup=slot();
    assert.equal(backup.data.run,null);
    assert.equal(backup.data.count,seed);
    assert.equal(backup.data.album.length,Math.min(12,seed));
    assert.ok(valid(backup.data,game));
  }
}
console.log({plays,events,offers,receipts,employment,different,endings:counts,reachableChoices:every.size});
assert.equal(routes.size,paths.length);
assert.equal(every.size,38);
assert.ok(receipts>0&&employment>0&&different>0);
const a=slot(),b=slot();
const first={...game.create(2),runId:'port-2-2',coast:fresh()};
assert.ok(a.checkpoint(first));
assert.ok(!b.checkpoint(ending,game.finish(ending)));
const corrupted=['{','{"version":99}','{"version":1,"album":[],"count":0,"seen":[]}',JSON.stringify({...a.data,run:{...first,stats:{}}})];
for(const source of corrupted){
  sessions.set(key,source);
  const damaged=slot();
  assert.ok(damaged.warning);
  assert.ok(damaged.checkpoint(first));
  assert.equal(sessions.get(key),source);
}
const unwritable=harborSave(game,()=>{},()=>({getItem:()=>null,setItem:()=>{throw Error('Quota');}}));
assert.ok(unwritable.checkpoint(first));
assert.equal(unwritable.data.run.runId,first.runId);
assert.ok(unwritable.warning);
console.log('PASS LIFE / complete 20 draws / every choice / all endings / restore twice per chapter / ledger / unknown keys / concurrent change');
