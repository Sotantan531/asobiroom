// NODE_PATH=... node grand-prix/test-daily-network.mjs
// Fresh loopback SQLite Durable Objects per day. No account or remote API.
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {dailyLocal} from './test-daily-local.mjs';
import {challenge,expandedAt,previousId} from './daily.mjs';
import {events} from './rules.mjs';
import {releaseScore} from './dart-round.mjs';
import {stroke} from './sport-referee.mjs';
import {randomSequence} from './room-protocol.mjs';
import CrystalGame from '../crystal-pop/engine.js';
import {draw,RARITIES} from '../otoshidama-gacha/items.js';

const messages={requests:0,send:0,receive:0,largest:0};
async function test(dayEvent){
  const {day,id,seed}=dayEvent;
  const mf=await dailyLocal({day});
  const origin=(await mf.ready).origin;
  const uri=origin+'/dev/platform/grand-prix/daily';
  const headers={Origin:origin,'Content-Type':'application/json'};
  const token='1'.repeat(64), stranger='e'.repeat(64);
  async function request(data,expected=200,options={},url=uri){
    const body=JSON.stringify(data);
    const response=await mf.dispatchFetch(url,{method:'POST',headers,body,...options});
    const text=await response.text();
    assert.equal(response.status,expected,[day,id,data.action,expected,response.status,text.slice(0,60)].join(' '));
    assert.match(response.headers.get('cache-control'),/no-store/);
    const out=JSON.parse(text);
    assert(!text.includes(token)&&!text.includes(stranger));
    if(expected===200){
      assert.equal(out.day,day);
      assert.equal(out.id,id);
      assert.equal(Object.hasOwn(out,'ticket'),data.action==='begin');
      assert.equal(Object.hasOwn(out,'prior'),data.action==='resume');
    }
    messages.requests++;
    messages.send+=body.length;
    messages.receive+=text.length;
    if(expected===200)messages.largest=Math.max(messages.largest,body.length);
    return out;
  }
  const board={action:'board',day};
  try {
    const empty=await request(board);
    assert.deepEqual(empty,{day,id,count:0,top:[]});
    await request(board,403,{headers:{...headers,Origin:'https://example.invalid'}});
    await request(board,403,{},uri+'?unexpected');
    await request({...board,day:'2000-01-01'},409);
    await request({...board,extra:true},400);
    await request({...board,token:'id'},400);
    await request({...board,token:'a'.repeat(1000)},409);
    await request({...board,action:'constructor'},400);
    const envelope=events[id].luck?2:0;
    const legacy={action:'begin',day,token,envelope};
    const classic=previousId(Date.parse(day))===id;
    if(!classic)await request(legacy,409);
    await request({...legacy,id,envelope:9},400);
    const begin=await request(classic?legacy:{...legacy,id});
    const began=Date.now();
    assert.equal(begin.seed,seed);
    const actor={day,token,ticket:begin.ticket};
    const submit={...actor,action:'submit',score:0,moves:[]};
    await request({...submit,token:stranger},409);
    await request({...submit,ticket:'stale'},409);
    await request({...submit,score:-1},422);
    let score,moves=[];
    const attempts=events[id].attempts;
    if(attempts){
      const resume={...actor,action:'resume'};
      assert.deepEqual((await request(resume)).prior,[]);
      await request(submit,422);
      const turn={seed};
      let elapsed=0;
      score=0;
      for(let index=0;index<attempts;index++){
        const move=id==='bowling'?[35-8*index,0,0,7500]:
          id==='billiards'?[3900+1000*index,750,-10,12]:
          index?[650,500,500,0,0,0,0,0,0,0,'']:
            [650,4000,4000,0,0,0,0,0,1400,0,btoa('x'.repeat(14))];
        const msg={action:'stroke',...actor,index,move};
        await request({...msg,index:index+1},422);
        await request({...msg,move:[...move,0]},422);
        if(!index&&id==='kyudo')await request(msg,422);
        elapsed+=(id==='kyudo'?move[1]+move[8]:0)+(index?220:0);
        const wait=elapsed+10-(Date.now()-began);
        if(wait>0)await delay(wait);
        const points=stroke(id,turn,index,move,elapsed).stroke.points;
        const results=await Promise.all([request(msg),request(msg)]);
        assert.deepEqual(results[0],{id,day,index,points});
        assert.deepEqual(results[0],results[1]);
        const prior=(await request(resume)).prior;
        assert.equal(prior.length,index+1);
        assert.deepEqual(prior[index],{move,points});
        await request({...msg,move:[move[0]-1,...move.slice(1)]},422);
        score+=points;
        if(index+1<attempts)await request({...submit,score},422);
      }
      await request({...submit,score,moves:[turn.strokes[0].move]},422);
    } else {
      await request({...actor,action:'resume'},400);
      await request({...actor,action:'stroke',index:0,move:[0]},400);
      const random=randomSequence(seed);
      if(id==='crystal-pop'){
        class Sprint extends CrystalGame {
          gravity(){const left=this.moves;super.gravity();this.moves=left;}
        }
        const game=new Sprint('easy',random);
        game.moves=5;
        game.target=Infinity;
        while(moves.length<5){
          const pair=game.possible();
          assert(await game.play(...pair));
          moves.push(pair);
        }
        score=game.score;
        await request({...submit,score,moves:[...moves.slice(0,4),[0,48]]},422);
      } else if(id==='otoshidama-gacha'){
        for(let i=0;i<envelope;i++)random();
        score=RARITIES.indexOf(draw(random).rarity);
      } else if(id==='darts'){
        moves=[[22,5,.1,-1.9],[0,-19,0,-1.8],[14,10,0,-1.9]];
        score=moves.reduce((n,m)=>n+releaseScore(m),0);
        await request({...submit,score,moves:moves.slice(0,2)},422);
        await delay(520);
      } else {
        score=id==='gunman'?2340:123;
        await request({...submit,score},422);
        await delay(id==='gunman'?5400:11800);
      }
    }
    const valid={...submit,score,moves};
    if(!['gunman','new-year-jump'].includes(id))
      await request({...valid,score:score?score-1:1},422);
    else await request({...valid,moves:[1]},422);
    const [result,repeated]=await Promise.all([request(valid),request(valid)]);
    assert.deepEqual(result,repeated);
    assert.deepEqual(result.own,{score,rank:1,next:null});
    assert.deepEqual(result.top,[{score,rank:1}]);
    assert.equal(result.count,1);
    await request({...valid,score:score+1},409);
    if(moves.length)await request({...valid,moves:[...moves.slice(1),moves[0],moves[0]]},409);
    if(attempts)await request({...actor,action:'resume'},409);
    assert.deepEqual(await request({...board,token}),result);
    assert(!Object.hasOwn(await request({...board,token:stranger}),'own'));
    if(id==='bowling'&&process.env.GP_LOCAL_BURST==='1'){
      const logins=await Promise.all(Array.from({length:16},async(_,index)=>{
        const player=index.toString(16)+'a'.repeat(63);
        const {ticket}=await request({...legacy,id,token:player});
        return {token:player,ticket,day};
      }));
      const ms=Date.now();
      for(let index=0;index<3;index++){
        const move=[35-8*index,0,0,7500];
        await Promise.all(logins.map(person=>request({...person,action:'stroke',move,index})));
        if(index===1&&Date.now()-ms<460)await delay(460-(Date.now()-ms));
      }
      await Promise.all(logins.flatMap(person=>[0,1].map(()=>request({...valid,...person}))));
      const result=await request({...board,token});
      assert.equal(result.count,17);
      assert.equal(result.top.length,10);
      assert(result.top.every(row=>row.score===score&&row.rank===1));
      assert.equal(result.own.rank,1);
      console.log('PASS bowling 16 concurrent isolated lanes / 48 rolls / 32 result posts / one board',
        (Date.now()-ms)+' ms (local wall time)');
    }
    if(id==='darts'){
      const second=await request({...legacy,id,token:stranger});
      await delay(520);
      const same={...valid,token:stranger,ticket:second.ticket};
      const tied=await request(same);
      assert.equal(tied.count,2);
      assert.equal(tied.own.rank,1);
      assert.equal(tied.top[1].rank,1);
      const fresh=await request({...legacy,id});
      await request(valid,409);
      await delay(520);
      const low={...valid,score:0,ticket:fresh.ticket,moves:Array(3).fill([900,100,0,-1.2])};
      const lower=await request(low);
      assert.equal(lower.own.score,score);
      assert.equal(lower.count,2);
      const person='c'.repeat(64);
      const third=await request({...legacy,id,token:person});
      await delay(520);
      const behind=await request({...low,token:person,ticket:third.ticket});
      assert.equal(behind.count,3);
      assert.deepEqual(behind.own,{score:0,rank:3,next:score});
    }
    console.log('PASS',day,id,'verified',score,'points, one count, repeat and stale inputs');
  } finally {await mf.dispose();}
}
for(const offset of [-2,-1,0,1,2,3,4,5,6,7]){
  if(process.argv[2]&&+process.argv[2]!==offset)continue;
  await test(challenge(expandedAt+offset*86400000));
}
assert(messages.largest<=1024);
console.log('wire bytes (including rejected requests)',messages);
