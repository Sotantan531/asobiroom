// node ops/next/table-labs/test-dice.mjs
import assert from 'node:assert/strict';
import {backgammon as game,chances,legal} from './backgammon.js';
import {paths} from './dice-paths.js';
import {openings} from './dice.js';
import {history,replay} from './record.js';

const empty=()=>({...game.initial({restricted:true}),a:Array(24).fill(0)});
let p=empty();
p.a[0]=1;p.off[1]=14;p.off[2]=15;
p=game.play(p,[0,1,6]);
assert.deepEqual(legal(p).map(m=>m.d),[6]);
assert.equal(game.play(p,[1,0,24,1]),null);
assert.equal(game.play(p,[1,0,24,6]).win,1);
p=empty();p.a[1]=1;p.off[1]=14;
p=game.play(p,[0,1,2]);
assert.deepEqual(legal(p),[{from:1,to:0,d:1}]);
p=game.play(p,[1,1,0,1]);
assert.equal(game.play(p,[1,0,24,2]).win,1);
p=empty();p.bar[1]=1;p.off[1]=14;p.a.fill(-2,18);
const all=chances(p);
assert.equal(all.blocked,36);
assert.equal(all.bar,0);
assert.equal(all.double,6);
assert.equal(game.play(p,[0,6,4]).turn,2);
p.a[18]=-1;
assert.equal(chances(p).bar,11);
assert.equal(chances(p).hit,11);
p=game.play(p,[0,6,4]);
assert.equal(p.turn,1);
assert.deepEqual(legal(p),[{from:-1,to:18,d:6}]);
const taken=game.play(p,[1,-1,18,6]);
assert.deepEqual(taken.bar,[0,0,1]);
assert.equal(taken.hit,true);
assert.equal(game.play(p,[0,3,5]),null);
assert.equal(game.play(taken,[1,18,14,8]),null);
p=empty();p.a[0]=1;p.off[1]=14;
assert.equal(chances(p).finish,36);
for(const pair of [[0,-1,6],[0,7,4],[0,'5',1],[1,5,2,3],[],null,[0,3,4,1]])
  assert.equal(game.play(p,pair),null);

for(const row of openings) {
  assert.equal(row.notes.length,row.proof.length+1);
  const d=history(game,{},game.initial(),row.proof);
  assert.deepEqual(replay(game,d.record('study')).path,d.path);
}
for(const {keys,axis,hit} of paths){
  assert.ok(hit>0&&hit<keys.length);
  const [x,y,z,u,v,w,s]=keys.at(-1).map(x=>x/1e4);
  assert.ok(y>.397&&y<.46&&x>.9&&x<3&&Math.abs(z)<.48);
  const rest=[2*(u*v+s*w),1-2*(u*u+w*w),2*(v*w-s*u)];
  assert.ok(rest.reduce((a,b,i)=>a+b*axis[i],0)>.9991);
  // While airborne the centre follows gravity, independent of the face.
  const dd=(keys[2][1]-2*keys[1][1]+keys[0][1])/1e4*30**2;
  assert.ok(dd<-17&&dd>-21);
}
let seed=24176;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
let turns=0,rolls=0,won=0;
for(let i=0;i<24;i++){
  const strict=i%2===1;
  p=game.initial({restricted:strict});
  const doc=history(game,{restricted:strict});
  for(let t=0;t<1500&&p.win===null;t++){
    const options=game.actions(p);
    const chosen=options[Math.floor(rand()*options.length)];
    if(!chosen[0])rolls++;
    if(p.dice.length&&t%37===0){
      const row=game.think(p,{ms:40}).rows[0];
      assert.ok(game.play(p,row.action));
    }
    const after=game.play(p,chosen);
    doc.put(chosen);
    assert.ok(after);
    for(const side of [1,2]){
      const sum=after.a.reduce((n,v)=>n+Math.max(0,side===1?v:-v),0);
      assert.equal(sum+after.bar[side]+after.off[side],15);
    }
    assert.ok(after.dice.length<=4);
    p=after;
    turns++;
  }
  if(p.win!==null)won++;
  assert.deepEqual(replay(game,doc.record('local',p.win)).path,doc.path);
}
assert.equal(won,24);
console.log('PASS turns',turns,'rolls',rolls,'complete',won,'physical trajectories',paths.length);
