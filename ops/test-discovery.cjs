const test=require('node:test');
const assert=require('node:assert/strict');
const catalog=require('../home-catalog.js');
const {rows}=require('../home-trends.js');
const select=(tags,s={})=>catalog.games.filter(g=>catalog.accepts(g,new Set(tags),s)).map(g=>g.id).sort();
test('intersection of actual modes, durations, history and achievements',()=>{
  assert.deepEqual(select(['online','local']),['billiards','darts','gravity-crash','gunman','reversi']);
  assert.deepEqual(select(['local','5']),['bowling','darts','gravity-crash','gunman']);
  assert.deepEqual(select(['coop']),[]);
  assert.deepEqual(select(['unplayed','favorite'],{plays:{'sector-09':1},recent:{shogi:2},favorites:['sector-01','shogi','darts']}),['darts']);
  assert.deepEqual(select(['cleared'],{clears:['reversi']}),['reversi']);
  assert.equal(catalog.corrections(catalog.games,'ぼうりぐ')[0].id,'bowling');
  assert.deepEqual(catalog.corrections(catalog.games,'a'.repeat(10000)),[]);
});
test('rising requires two credible samples and comparable weeks',()=>{
  const at=Date.parse('2026-12-28T00:00Z');
  const periods={week:{games:{gunman:50,kyudo:21,bowling:99,shogi:19}}, previous:{games:{gunman:10,kyudo:14,bowling:1,shogi:11}}};
  assert.deepEqual(rows(catalog.games,periods,'rising',at).map(x=>x.value),[4,.5]);
  assert.deepEqual(rows(catalog.games,periods,'new',at).map(x=>x.game.id),['shogi']);
  assert.deepEqual(rows(catalog.games,{},'hours',at),[]);
  assert.deepEqual(rows(catalog.games,periods,'rising',Date.parse('2026-11-20')),[]);
});
