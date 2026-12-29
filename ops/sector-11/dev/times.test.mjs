// Local workerd only. A real recorded itinerary is reduced to the twelve
// required interactions. Tests move the server's start time in local SQLite.
import {expect,it} from 'vitest';
import {env} from 'cloudflare:workers';
import {runInDurableObject} from 'cloudflare:test';
import worker from './worker.mjs';
import {candidates,proof,from} from './score.mjs';
const normal=(mode='normal')=>env.SECTOR_TIMES.getByName('sector-11/cathedral-v1/'+mode);
const now=Date.now();
const marks=[
  [794,'court-0-0'],[2217,'choir-1-1'],[3472,'reading-2-1'],[3863,'abbotKey'],
  [4499,'cog'],[4595,'archive-3-2'],[6046,'winch'],[6858,'ossuary-4-1'],
  [8674,'altar'],[9024,'wheel'],[9055,'wheel'],[9086,'wheel'],
];
const start=(run=crypto.randomUUID())=>({action:'start',seed:1,level:'normal',run});
const end=(s,more={})=>({action:'finish',level:s.level,run:s.run,outcome:'escape',
  ticks:10256,marks,rooms:21,records:0,pieces:5,name:'待宵',...more});
async function send(url,actor,data){
  const headers=new Headers({'Content-Type':'application/json'});
  if(actor)headers.set('X-S11-Actor',actor);
  const opts=data?{method:'POST',body:JSON.stringify(data),headers}:{headers};
  return worker.fetch(new Request(new URL(url,'https://cathedral.invalid'),opts),env);
}
const post=(actor,data)=>send('/api/run',actor,data).then(r=>r.status);
async function shift(run,t=now-215000,mode='normal'){
  return runInDurableObject(normal(mode),(_obj,state)=>{
    state.storage.sql.exec('UPDATE attempts SET started=? WHERE run=?',t,run);
  });
}
it('refuses public hosts, cross-board data, unknown actors and oversized posts',async()=>{
  const id=crypto.randomUUID();
  expect((await send('https://not-private.invalid/api/rank?level=normal')).status).toBe(404);
  expect((await send('/api/rank?level=unlisted')).status).toBe(400);
  expect((await send('/api/rank?level=normal&period=never')).status).toBe(400);
  expect(await post(null,start())).toBe(403);
  expect(await post(id,start('x'))).toBe(400);
  expect(await post(id,{...start(),level:'__proto__'})).toBe(400);
  expect(await post(id,{...start(),seed:-1})).toBe(400);
  expect(await post(id,{...start(),padding:'a'.repeat(4000)})).toBe(400);
  expect(await post(id,end(start()))).toBe(409);
});
it('validates the five seeded sites, locks, travel time, wheel cadence and profile',()=>{
  expect(candidates(1,'normal').size).toBe(5);
  const packet=end(start()),valid=(m)=>proof({...packet,...m},231000,'normal',1);
  expect(valid({})).toBe(true);
  expect(proof(packet,2300,'normal',1)).toBe(false);
  expect(valid({marks:[...marks.slice(1)]})).toBe(false);
  for(const [i,p] of [[0,[793,'court-0-1']],[5,marks[0]],[7,[6047,'ossuary-4-1']],[8,[9011,'altar']],[10,[9054,'wheel']]]){
    expect(valid({marks:marks.with(i,p)})).toBe(false);
  }
  for(const fields of [{records:11},{rooms:31},{ticks:100},{pieces:4},{name:'<img>'},{name:'\u202e'},{name:'⌁'.repeat(33)}])
    expect(valid(fields)).toBe(false);
});
it('prevents duplicates and cross-owner submissions, ranks the best time and redacts names',async()=>{
  const actor=crypto.randomUUID(),other=crypto.randomUUID(),a=start();
  expect(await post(actor,a)).toBe(201);
  expect(await post(actor,a)).toBe(200);
  expect(await post(other,a)).toBe(409);
  expect(await post(actor,end(a))).toBe(422);
  await shift(a.run);
  expect(await post(other,end(a))).toBe(409);
  expect(await post(actor,end(a))).toBe(200);
  expect(await post(actor,end(a))).toBe(200);
  expect(await post(actor,end(a,{outcome:'caught'}))).toBe(409);
  for(const [owner,ticks,name] of [[actor,11234,'甲'],[other,10001,'乙'],[actor,10217,'丙']]){
    const s=start();
    expect(await post(owner,s)).toBe(201);
    await shift(s.run);
    expect(await post(owner,end(s,{ticks,name}))).toBe(200);
  }
  const rank=async(level='normal')=>(await send('/api/rank?level='+level)).json();
  const board=await rank();
  expect(board.results).toEqual([{name:'乙',seconds:10001/60,rank:1},{name:'丙',seconds:10217/60,rank:2}]);
  expect(board.metrics).toMatchObject({players:2,starts:4,clears:4,caught:0,abandoned:0});
  expect(JSON.stringify(board)).not.toContain(actor);
  expect((await rank('easy')).results).toHaveLength(0);
  expect((await send('/api/hide',actor,{action:'hide'})).status).toBe(200);
  expect((await rank()).results[1].name).toBe('匿名');
  const rows=await runInDurableObject(normal(),(_o,state)=>state.storage.sql.exec('SELECT count(*) n FROM attempts').one().n);
  expect(rows).toBe(4);
});
it('counts exits and catches once, isolates modes and limits bursts',async()=>{
  const actor=crypto.randomUUID();
  const easy=()=>({...start(),level:'easy'});
  const a=easy(),b=easy(),c=easy();
  await post(actor,a);await post(actor,b);await post(actor,c);
  expect(await post(actor,end(a,{outcome:'abandon',ticks:0}))).toBe(200);
  expect(await post(actor,end(b,{outcome:'caught',ticks:55}))).toBe(200);
  await shift(c.run,now-14*3600000,'easy');
  expect(await post(actor,end(c))).toBe(422);
  const {metrics,results}=await normal('easy').board();
  expect(results).toHaveLength(0);
  expect(metrics).toMatchObject({starts:3,players:1,caught:1,abandoned:2,clears:0});
  for(let j=0;j<22;j++)expect(await post(actor,easy())).toBe(201);
  expect(await post(actor,easy())).toBe(429);
});
it('sets JST day, week and month boundaries',()=>{
  const now=Date.parse('2026-12-27T15:10:00Z');
  expect(from('day',now)).toBe(Date.parse('2026-12-27T15:00:00Z'));
  expect(from('week',now)).toBe(from('day',now));
  expect(from('month',now)).toBe(Date.parse('2026-11-30T15:00:00Z'));
  expect(from('all',now)).toBe(0);
});
