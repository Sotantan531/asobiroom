// node ops/next/table-room/bench.mjs PRIVATE_REFRESH_MAP [--openings]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tower} from '../table-labs/tower.js';
import {stack} from '../table-labs/tower-kernel.js';
import {examples} from '../table-labs/tower-book.js';
import {first} from './first.js';

const source=JSON.parse(readFileSync(process.argv[2],'utf8'))['bowling/cannon-es.js'];
const C=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function run(p,i,fast){
  const started=process.cpuUsage();
  const engine=stack(C,p,i,null,fast);
  while(!engine.final)engine.next();
  const {user,system}=process.cpuUsage(started);
  return {sample:engine.final,ms:Math.round((user+system)/1000)};
}
if(process.argv.includes('--openings')){
  for(const [i,item] of first.entries()){
    const {sample,ms}=run(tower.initial(),i,false);
    assert.deepEqual(sample.action,item.action);
    assert.equal(sample.frame,item.frame);
    console.log('PASS native opening',i,ms);
  }
}else{
  const checks=new Set();
  const before=[],after=[];
  for(const row of examples){
    let p=tower.initial();
    for(let i=0;i<row.proof.length;i++){
      const q=row.proof[i],frame=row.frames[i];
      if(!checks.has(frame)){
        const old=run(p,q[0],false);
        const next=run(p,q[0],true);
        assert.deepEqual(next.sample,old.sample);
        assert.deepEqual(next.sample.action,q);
        assert.equal(next.sample.frame,frame);
        checks.add(frame);
        before.push(old.ms);after.push(next.ms);
        console.log('PASS fixed step',i,q[0],old.ms,next.ms);
      }
      p={...tower.play(p,q),frame};
    }
  }
  const sum=list=>list.reduce((a,b)=>a+b,0);
  const stats=list=>({mean:Math.round(sum(list)/list.length),min:Math.min(...list),max:Math.max(...list)});
  console.log('PASS matching physics, CPU ms',JSON.stringify({positions:checks.size,before:stats(before),after:stats(after),
    reduction:Math.round(100*(1-sum(after)/sum(before)))}));
}
