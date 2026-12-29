// Convert one or more disjoint ranges from balance.mjs into compact results.
// These are policies following scripted inputs. A policy's escape count is
// never a human completion rate. Never pool the seeds of different modes.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {LEVELS} from '../../../sector-11/sim/tuning.js';

const files=process.argv.slice(2);
assert(files.length,'Usage: node tally.mjs file.jsonl [...]');
const rows=files.flatMap(f=>readFileSync(f,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s)));
assert(rows.length,'No trials');
const groups=Map.groupBy(rows,q=>q.level+'/'+q.mode);
const round=x=>Math.round(x*1000)/1000;
function mid(v){
  const a=v.filter(Number.isFinite).sort((x,y)=>x-y),i=a.length>>1;
  return !a.length ? null : round(a.length%2?a[i]:(a[i-1]+a[i])/2);
}
function counts(keys){
  const map=Map.groupBy(keys,x=>x);
  return Object.fromEntries([...map].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]))
    .map(([k,a])=>[k,a.length]));
}
function crossed(q){
  if(!q.trace?.length)return null;
  // Half-second samples may miss the actual threshold. A visitor must be
  // in the vestibule, not merely in either of the two rooms.
  return q.trace.some(([,id,x,y,z])=>id==='abbot'&&x<15.88&&x>11.12&&
    Math.abs(y-6)<.05&&z>-24&&z<-19);
}
function summary([id,a]){
  a.sort((x,y)=>x.seed-y.seed);
  const {mode,level}=a[0];
  assert(Object.hasOwn(LEVELS,level));
  const seeds=a.map(x=>x.seed);
  assert.equal(seeds.length,new Set(seeds).size,'Repeated seed at '+id);
  for(const q of a){
    assert(['escape','caught','timeout','stalled'].includes(q.outcome));
    assert(q.time>0&&q.rooms>=1&&q.rooms<=30);
    if(q.outcome==='escape'){
      assert(q.progress[0]===5&&q.progress.slice(1).every(Boolean));
      assert(q.lastHall);
    }
  }
  const select=fn=>a.filter(fn),caught=select(q=>q.outcome==='caught');
  const wins=select(q=>q.outcome==='escape'),end=select(q=>q.lastHall);
  const hinted=(v)=>v!=null&&v<=2;
  return {
    level,mode,seeds,outcomes:counts(a.map(q=>q.outcome)),wins:wins.map(q=>q.seed),
    medianEscapeSeconds:mid(wins.map(q=>q.time)),medianEscapeMetres:mid(wins.map(q=>q.metres)),
    medianSeconds:mid(a.map(q=>q.time)),medianRooms:mid(a.map(q=>q.rooms)),
    medianDangerSeconds:mid(a.map(q=>q.firstDanger)),medianCrossfireSeconds:mid(a.map(q=>q.crossfire)),
    medianPursuitSeconds:mid(a.map(q=>q.alert)),
    medianNearSeconds:mid(a.map(q=>q.near)),
    caughtIn30:caught.filter(q=>q.time<30).length,
    caughtInRooms:counts(caught.map(q=>q.room)),
    caughtWithoutRecentFootfallOrSight:caught.filter(q=>!hinted(q.seenAgo)&&!hinted(q.heardAgo)).map(q=>q.seed),
    caughtWithinTwoSecondsOfAction:caught.filter(q=>hinted(q.usedAgo)).map(q=>q.seed),
    shards:counts(a.map(q=>String(q.progress[0]))),
    usedBridge:crossed(a[0])==null?null:select(crossed).map(q=>q.seed),
    inLastHall:end.length,visibleInLastHall:end.filter(q=>q.lastHall.visible!=null).length,
    medianClosestInLastHall:mid(end.map(q=>q.lastHall.closest)),
  };
}
console.log(JSON.stringify({kind:'simulation',trials:rows.length,groups:[...groups].map(summary)},null,2));
