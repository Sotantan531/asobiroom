// node --experimental-vm-modules test-model.mjs private-DEV-map.json [rounds]
import assert from 'node:assert/strict';
import {withSource} from './test-kit.mjs';
const prefix='next/baseball-jackpot/';
const lib=withSource(prefix,['clubs.js','flight.js','inning.js','season.js','medals.js']);
const {act,begin,pack,restore,evaluate,canPitch}=await lib.load(prefix+'season.js');
const {context,attacks,score}=await lib.load(prefix+'inning.js');
const {plans,dice}=await lib.load(prefix+'clubs.js');
const {awards}=await lib.load(prefix+'medals.js');
const honors={};
const iterations=Number(process.argv[3])||750;
const playcounts={},rank=Array(8).fill(0),rates={own:0,cpu:0,hit:0,hitCpu:0,bonus:0,rehab:0,manual:0,win:0};
const cap=(v,d)=>Math.round(v/d*1000)/10;
let games=0,extra=0,derby=0,maximum=0,runs=0,def=0;
for(let k=0;k<iterations;k++){
  const rng=dice(49919,k);
  const s=begin(10879+k);
  const pick=n=>Math.floor(n*rng());
  const command=a=>{const r=act(s,a);assert.ok(r,a+' '+s.stage);return r;};
  const resumes=()=>{
    const rebuilt=restore(JSON.parse(JSON.stringify(pack(s))));
    assert.deepEqual(evaluate(rebuilt),evaluate(s));
    assert.deepEqual(rebuilt.ladder,s.ladder);
    assert.deepEqual(rebuilt.games.map(x=>x.record),s.games.map(x=>x.record));
    assert.deepEqual(rebuilt.live?.record,s.live?.record);
    assert.deepEqual(rebuilt.club,s.club);
  };
  assert.equal(act(s,['camp',-1,0]),false);
  assert.equal(act(s,['begin']),false);
  for(let i=0;i<3;i++){
    if(i)command(['next']);
    if(!i){
      command(['field',11,6]);command(['swap',3,6]);
      assert.equal(act(s,['field',7,0]),false);
    }
    const arm=s.club.members.map((a,i)=>[i,a]).filter(([,a])=>a.pitcher).sort((a,b)=>a[1].fatigue-b[1].fatigue)[0][0];
    if(s.club.starters[0]!==arm)command(['field',arm,0]);
    for(let n=0;n<2;n++){
      const target=pick(12);
      command(['camp',target,plans(s)[pick(3)]]);
      const receipt=s.drills.at(-1);
      if(receipt.hot||receipt.ice)rates.bonus++;
      assert.ok(receipt.roll.every(x=>x>=(receipt.ice?10:1)&&x<21));
    }
    assert.equal(act(s,['camp',0,plans(s)[0]]),false);
    command(['begin']);
    const m=s.live;
    let relief=false,pitches=0;
    while(s.live){
      const c=context(m),h=c.a===0;
      if(!h&&!relief&&c.mound.fatigue>40){
        const idx=s.club.members.findIndex((p,i)=>p.pitcher&&canPitch(m,i)&&p.fatigue<=c.mound.fatigue);
        if(idx>=0){command(['relief',idx]);relief=true;rates.rehab++;}
      }
      const timing=h&&process.env.MANUAL==='1'?pick(45)-22:null;
      const plan=h&&process.env.POWER==='1'?1:process.env.COUNTER==='1'?(h?c.pitch+1:c.attack+1)%3:pick(3);
      const p=command(['pitch',plan,timing]);
      const {kind,bases}=p.ruling;
      if(p.shot){
        const a=p.shot;
        assert.ok([a.land,a.distance,p.ruling.stop].every(Number.isFinite));
        if(kind==='hr')assert.ok(a.clear&&a.rebound[1]>2.83);
        maximum=Math.max(maximum,a.distance);
      }
      if(timing!==null)rates.manual++;
      if(h){rates.own++;if(bases)rates.hit++;}
      else{rates.cpu++;if(bases)rates.hitCpu++;}
      playcounts[kind]=(playcounts[kind]??0)+1;
      assert.equal(new Set(m.bases.filter(Boolean)).size,m.bases.filter(Boolean).length);
      assert.ok(++pitches<=50);
      if(k<8&&pitches===4)resumes();
    }
    if(k<8)resumes();
    const tally=score(m);
    if(tally[0]===tally[1])assert.equal(m.relay.length,2);
    else assert.equal(m.winner,Number(tally[0]<tally[1]));
    if(m.half>=6)extra++;
    if(m.half>=8)derby++;
    runs+=tally[0];def+=tally[1];games++;
    assert.ok([0,1].includes(m.winner));
    assert.equal(s.rounds.at(-1).fixture.length,4);
    assert.equal(new Set(s.ladder).size,8);
  }
  const a=evaluate(s);
  assert.equal(s.stage,'podium');
  assert.equal(a.total,s.club.members.reduce((sum,p)=>sum+p.r,0));
  assert.equal(a.hits,s.club.members.reduce((sum,p)=>sum+p.hits,0));
  assert.equal(a.wins,s.games.filter(m=>m.winner===0).length);
  assert.equal(a.wins,3-(a.rank-1).toString(2).split('1').length+1);
  for(const id of awards(s))honors[id]=(honors[id]||0)+1;
  if(a.rank===1)rates.win++;
  rank[a.rank-1]++;
}
console.log({iterations,games,honors,rank,playcounts,extra,derby,maximum:maximum.toFixed(1),rates,avgRuns:[runs/games,def/games].map(n=>n.toFixed(2)),avgBat:[cap(rates.hit,rates.own),cap(rates.hitCpu,rates.cpu)]});
console.log('PASS real rounds / lineup / relief / six reels / restored inputs / bracket / scores');
