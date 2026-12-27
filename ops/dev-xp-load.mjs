// Local Node 24, no network. Extend, do not replace, the platform-load mix.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {at,week,isolated} from './dev-xp-fixture.mjs';

const baseline=execFileSync(process.execPath,[fileURLToPath(new URL('test-platform-load.mjs',import.meta.url))],
  {encoding:'utf8'}).trim().split('\n').map(s=>JSON.parse(s));
const id=n=>'03000000-0000-4000-8000-'+String(n).padStart(12,'0');
const mib=bytes=>+(bytes/1048576).toFixed(3);
const ms=time=>+time.toFixed(2);
const pct=n=>+(n*100/5e6).toFixed(3);
const bench=async scenario=>{
  const {visitors:n}=scenario, opens=n/10;
  const env=isolated();
  const {sql,changes,player,add,read,params,current}=env;
  const addedBytes=env.overhead;
  const start=changes();
  let newMs=0,oldMs=0,oldIn=0,newIn=0,oldBytes=0,newBytes=0;
  let hits=0;
  // One open after each ten new users. Keep every old and candidate result
  // identical as the database grows. Reuse the original names, XP and times.
  for(let i=1;i<=n;i++) {
    const t=at-Math.ceil((n-i+1)*86000000/n);
    const who=id(i),name='試験'+String(i).padStart(5,'0');
    player(who,name);
    add(id(i*4+2),who,10,t+2,name);
    add(id(i*4+3),who,25,t+3,name);
    if (i%10) continue;
    const before=changes(),bytes=params(),t0=performance.now();
    const expected=current(week).map(r=>({...r}));
    const t1=performance.now(),mid=params();
    const answer=await read('week',t+4);
    const t2=performance.now();
    assert.deepEqual(answer.results,expected);
    assert.equal(changes(),before);
    oldMs+=t1-t0; newMs+=t2-t1; oldBytes+=mid-bytes; newBytes+=params()-mid;
    oldIn+=i+1;
    if (answer.mode==='incremental') { hits++;newIn+=20+10+4; }
    else { assert.equal(answer.mode,'cold');newIn+=i+4; }
  }
  assert.equal(hits,opens-1);
  // v1 stores two community events and updates two XP rows per user.
  // Profiles are fixtures, and XP invalidation must not write on normal inserts.
  assert.equal(changes()-start,n*5);
  const unchanged=scenario.reads-opens*(n+1);
  const result=(oldXP,newXP,times,extra={})=>({
    xpInput:[oldXP,newXP],inputMix:[unchanged+oldXP,unchanged+newXP],
    readBudgetPct:[pct(unchanged+oldXP),pct(unchanged+newXP)],measuredLocalMs:times.map(ms),...extra
  });
  const steady=result(oldIn,newIn,[oldMs,newMs],{warm:hits,xpBindMiB:[mib(oldBytes),mib(newBytes)],
    dayKeyLookups:hits*10*7});
  // The plateau from test-platform-load: all 10% open against the full
  // fixture. A simultaneous wave begins on an empty in-memory cache.
  const wave=env.fresh();
  const mark=changes(),t0=performance.now();
  const expected=Array.from({length:opens},()=>current(week).map(r=>({...r})));
  const t1=performance.now();
  const actual=await Promise.all(Array.from({length:opens},()=>wave('week',at)));
  const t2=performance.now();
  assert.equal(actual.filter(r=>r.mode==='cold').length,1);
  actual.forEach((r,i)=>assert.deepEqual(r.results,expected[i]));
  assert.equal(changes(),mark);
  const burst=result(opens*(n+1),n+4+(opens-1)*4,[t1-t0,t2-t1],{
    simultaneouslyQueued:opens,requestsPerSec60:scenario.burst60s.requestsPerSecond,
    apiMiBPerSec60:scenario.burst60s.MiBPerSecond});
  assert.equal(burst.inputMix[0],scenario.reads);
  const out={
    n,requests:scenario.requests,requestPct:scenario.requestPct,
    writtenEstimate:scenario.writes,writePct:scenario.writePct,mixMiB:scenario.apiMiB,
    sqliteMiB:scenario.sqliteMiB,devSchemaExtraBytes:addedBytes,
    extraRowidChecks:n*2,steady,burst
  };
  sql.close();
  return out;
};
for(const scenario of baseline)console.log(JSON.stringify(await bench(scenario)));
