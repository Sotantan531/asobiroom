import test from 'node:test';
import assert from 'node:assert/strict';
import { validAttempt } from './gp-checks.mjs';
import { courseOK,randomSequence } from '../grand-prix/room-protocol.mjs';
import { RARITIES, draw } from '../otoshidama-gacha/items.js';

test('course validation',()=>{
  assert.ok(courseOK(['gunman','new-year-jump']));
  assert.equal(courseOK(['gunman','gunman']),false);
  assert.equal(courseOK(['gunman','constructor']),false);
});

test('invalid elapsed times and illegal moves',async()=>{
  assert.equal(await validAttempt('gunman',1,10,2000),false);
  assert.equal(await validAttempt('gunman',1,7000,2000),true);
  assert.equal(await validAttempt('gunman',1,7000,999),false);
  assert.equal(await validAttempt('new-year-jump',1,100,5),false);
  assert.equal(await validAttempt('new-year-jump',1,12000,5),true);
  assert.equal(await validAttempt('crystal-pop',1,2000,50000,Array(5).fill([0,48])),false);
  assert.equal(await validAttempt('crystal-pop',1,2000,50000,[]),false);
});

test('each gacha seed permits exactly the rarity drawn by the game',async()=>{
  for (let seed=0; seed<24; ++seed) {
    const score = RARITIES.indexOf(draw(randomSequence(seed)).rarity);
    for (let i=0; i<6; ++i) assert.equal(await validAttempt('otoshidama-gacha',seed,3000,i),i===score);
  }
});
