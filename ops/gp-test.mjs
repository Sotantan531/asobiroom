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

import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { releaseScore } from './gp-darts.mjs';
import { validScore } from '../grand-prix/rules.mjs';

test('20 g darts referee reproduces the actual FLIGHTLINE release and wire rules',async()=>{
  const source = name => readFileSync(new URL('../darts/'+name+'.js',import.meta.url),'utf8');
  const shot = runInNewContext([
    source('workshop').split('function storeKit')[0],
    source('board'),source('flight'),
    source('game').slice(source('game').indexOf('const $ ='),source('game').indexOf('function wedge')),
    `(x,y,vx,vy)=>{
       let score;
       launch = (start,velocity,seconds)=>{
         const {pos}=atTime({start,velocity},seconds);
         score=hit(pos[0],pos[1]).v;
       };
       const start=hold({x,y});
       swipeFlight(start,vx,vy);
       return [score,[start[0],start[1],vx,vy]];
    }`
  ].join('\n'));
  const releases = new Map();
  for (let x=-160;x<=160;x+=8) for (let y=-196;y<=196;y+=7) {
    for (const [vx,vy] of [[0,-1.7],[.6,-1.1],[-.2,.85]]) {
      const [score,move] = shot(x,y,vx,vy);
      assert.equal(releaseScore(move),score);
      releases.set(score,move);
    }
  }
  for (const score of [0,50,60]) assert.ok(releases.has(score));
  const triple = releases.get(60);
  const three = [triple,triple,triple];
  assert.ok(await validAttempt('darts',1,3000,180,three));
  assert.equal(await validAttempt('darts',1,3000,150,three),false);
  assert.equal(await validAttempt('darts',1,3000,120,three.slice(0,2)),false);
  assert.equal(await validAttempt('darts',1,100,180,three),false);
  assert.equal(await validAttempt('darts',1,3000,120,[triple,triple,[0,0,0,0]]),false);
  const values = [0,50];
  for (let n=1;n<=20;n++) values.push(n,n*2,n*3);
  const sums = new Set(values.flatMap(a=>values.flatMap(b=>values.map(c=>a+b+c))));
  for (let n=0;n<=181;n++) assert.equal(validScore('darts',n),sums.has(n));
});
