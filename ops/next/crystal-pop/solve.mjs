// node ops/next/crystal-pop/solve.mjs PRIVATE_REFRESH_JSON [--generate]
import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {runInNewContext} from 'node:vm';
import {stage,expedition,restore,seedFor,generator} from './expedition.js';
const file=JSON.parse(readFileSync(process.argv[2],'utf8'));
const module={};
runInNewContext(file['crystal-pop/engine.js'],{module,Math});
const Engine=expedition(module.exports);
const output=new URL('./atlas.json',import.meta.url);
function available(g){
  const result=[];
  for(let i=0;i<g.board.length;i++){
    for(const j of [i+1,i+g.n]){
      if(j>=g.board.length||!g.legal(i,j))continue;
      const a=g.board[i],b=g.board[j],reward=Number(a.special&&b.special?1:0);
      g.swapRaw(i,j);
      const runs=g.matches();
      const creation=g.creations(runs,[j,i]).size;
      const hit=new Set(runs.flatMap(r=>r.ids));
      let value=0;
      for(const k of hit){
        const p=g.board[k];
        value+=1+Number(p.c===g.focus)*3+Number(!!p.ice||!!p.chain)*6+Number(!!p.special)*6;
        for(const t of g.near(k))if(g.board[t]?.stone||g.board[t]?.slime)value+=7;
        for(let t=k-g.n;t>=0;t-=g.n)if(g.board[t]?.treasure)value+=12;
      }
      g.swapRaw(i,j);
      const power=a.special==='rainbow'||b.special==='rainbow';
      const w=g.config.type==='jewel'?65:10;
      result.push({pair:[i,j],score:value+reward*88+creation*w+Number(power)*12});
    }
  }
  return result;
}
async function solution(id){
  for(let attempt=0;attempt<120;attempt++){
    const spec=stage(id,seedFor(id,attempt)),g=new Engine(spec),rng=generator(spec.seed+31);
    if(g.dead||g.matches().length||!g.possible())continue;
    while(!g.dead){
      const legal=available(g);
      if(!legal.length)break;
      for(const a of legal)a.score+=rng()*3;
      const move=legal.sort((a,b)=>b.score-a.score)[0].pair;
      await g.play(...move);
      g.events.length=0;
      if(g.won && (id!==1 || g.peak>=3))return [spec.seed,g.actions.flat(),g.score,g.peak];
    }
  }
  throw Error('Unsolved: '+id);
}
let atlas;
if(process.argv.includes('--generate')){
  atlas=[];
  for(let i=1;i<=300;i++){
    atlas.push(await solution(i));
    if(i%25===0)console.log(i,'solved');
  }
  writeFileSync(output,JSON.stringify(atlas)+'\n');
}else atlas=JSON.parse(readFileSync(output,'utf8'));
assert.equal(atlas.length,300);
const boards=new Set(),lengths=[];
for(let i=0;i<300;i++){
  const [seed,moves,score,peak]=atlas[i];
  const spec=stage(i+1,seed),g=new Engine(spec);
  assert.equal(g.dead,false);
  assert.deepEqual([...g.matches()],[]);
  const key=JSON.stringify(g.board);assert(!boards.has(key));boards.add(key);
  assert(g.possible());
  const path=[];
  for(let j=0;j<moves.length;j+=2)path.push(moves.slice(j,j+2));
  lengths.push(path.length);
  const end=await restore(Engine,spec,path);
  assert(end?.won && end.stars && end.progress>=end.target && end.dead,'Unsolved '+(i+1));
  assert.equal(end.score,score);
  assert.equal(end.peak,peak);
  const resumed=await restore(Engine,spec,path.slice(0,-1));
  assert(!resumed.dead);
  await resumed.play(...path.at(-1));
  assert.equal(resumed.score,end.score);
  assert.equal(JSON.stringify(resumed.board),JSON.stringify(end.board));
  assert.equal(await restore(Engine,spec,[[-1,99]]),undefined);
}
const sum=lengths.reduce((a,b)=>a+b);
console.log('PASS',boards.size,'distinct, solvable stages, 12 guardians,',sum,'moves, range',Math.min(...lengths),Math.max(...lengths),'identical resumes');
