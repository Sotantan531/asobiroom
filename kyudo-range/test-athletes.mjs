import assert from 'node:assert/strict';
import { athlete, condition, prepareAttempt, outcome, remember, TRAITS, randomStream } from './athletes.js?v=kyudo20261227';

function simulate(trait, count = 2500) {
  const rng = randomStream('competition-20261224');
  const ability = athlete(1,.75,{ skill:.75, stability:.7, volatility:.31, formRange:.2, group:.65, chain:.22, mental:.7,
    pressure:.65,clutch:.55, recovery:.67, progression:0, focus:.67, endurance:.72, biasX:.018,biasY:-.009, axis:.04, ...TRAITS[trait] });
  const p = { ability, kg:14, model:'shiranagi' };
  const dist = [0,0,0,0,0], rates = [0,0,0,0,0];
  let streak = 0, misses = 0, x = 0, y = 0, r2 = 0, form = 0, pressure = 0;
  for (let meet = 0; meet < count; meet++) {
    const m = condition(ability, rng);
    for (let round = 0; round < 5; round++) {
      const phase = ['qualifier','qualifier','team','team','teamTie'][round];
      for (let i = 0; i < 4; i++) {
        const ctx = { phase, matchKey:round < 2 ? 0 : round, standKey:round, lane:2, lanes:4, remaining:16-4*i, title:round===3 };
        const sample = prepareAttempt(p,m,ctx,rng);
        const result = outcome(sample,'standard');
        remember(m,result,phase,ability);
        rates[round] += Number(result.hit);
        form += m.form ** 2;
        pressure += sample.pressure;
        x += result.x;
        y += result.y;
        r2 += result.x**2 + result.y**2;
      }
      dist[m.blockHits]++;
    }
    streak += m.longest;
    misses += m.longestMiss;
    assert.equal(m.shots,20);
    assert.equal(m.hits,m.history.filter(Boolean).length);
  }
  const n = count * 20, avg = rates.reduce((a,b)=>a+b) / n;
  const variance = dist.reduce((s,v,i)=>s+v*(i-avg*4)**2,0)/(count*5);
  return {
    trait, avg, variance, distribution:dist.map(v=>v/(5*count)),
    rates:rates.map(v=>v/(4*count)), streak:streak/count, misses:misses/count,
    x:x/n, y:y/n, rms:Math.sqrt(r2/n), form: Math.sqrt(form/n), pressure:pressure/n,
  };
}
const report = Object.keys(TRAITS).map(t=>simulate(t));
console.table(report.map(({distribution,rates,...rest})=>({
  ...Object.fromEntries(Object.entries(rest).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(4):v])),
  '0→4 (%)':distribution.map(v=>(100*v).toFixed(1)).join('/'),
  '予・予・決・決・競 (%)':rates.map(v=>(100*v).toFixed(1)).join('/'),
})));
const [stable,wild,ace,clutch,nervous,late,early] = report;
assert.deepEqual(simulate(stable.trait), stable);
assert.ok(Math.abs(stable.avg - wild.avg) < .035);
assert.ok(wild.variance > 1.6*stable.variance);
assert.ok(wild.distribution[0] > 4*stable.distribution[0]);
assert.ok(wild.distribution[4] > stable.distribution[4]+.08);
assert.ok(ace.avg > .89 && ace.avg < .99);
assert.ok(clutch.rates[4] > clutch.rates[0]+.04);
assert.ok(nervous.rates[4] < nervous.rates[0]-.10);
assert.ok(late.rates[3] > late.rates[0]+.12 && early.rates[3] < early.rates[0]-.12);
assert.ok(report.every(r=>r.x>0 && r.y<0));
assert.equal(outcome({x:.15,y:0}, 'standard').hit,true);
assert.equal(outcome({x:.15,y:0}, 'small').hit,false);
