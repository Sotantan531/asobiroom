/* node --test ops/test-catalog-modes.cjs */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { games, matchesSearch } = require('../home-catalog.js');

const html = readFileSync(path.join(__dirname, '../games.html'), 'utf8');
const cards = [...html.matchAll(/<article class="game-entry" id="([^"]+)">([\s\S]*?)<\/article>/g)];
const byMode = (name) => cards.filter(([, , body]) => body.includes('class="' + name + '"')).map(([, id]) => id);
const results = (query) => games.filter(game => matchesSearch(game, query)).map(game => game.id).sort();

test('each search route finds just the games with corresponding start instructions', () => {
  assert.equal(cards.length, games.length);
  // Kyudo supports two devices. A friend search includes games with either route.
  const friends = [...new Set([...byMode('online'), ...byMode('local')])].sort();
  for (const alias of ['友達', '友だち', 'ともだち']) assert.deepEqual(results(alias), friends, alias);
  assert.deepEqual(results('弓道 1台'), []);
  assert.deepEqual(results('弓道 友達 オンライン'), ['kyudo']);
  for (const [mode, aliases] of [
    ['local', ['1台', '２人', 'ふたり', '２人対戦', '二人', '二人対戦']],
    ['online', ['オンライン', 'おんらいん', '通信対戦', 'オンライン対戦', '友達 オンライン']],
    ['try-it', ['練習', '練習する']],
  ]) {
    const expected = byMode(mode).sort();
    assert.ok(expected.length);
    for (const alias of aliases) assert.deepEqual(results(alias), expected, alias);
  }
});

test('casual games match their own section and combined terms work', () => {
  const casual = html.match(/<section id="casual">([\s\S]*?)<\/section>/)[1];
  const games = [...casual.matchAll(/<article class="game-entry" id="([^"]+)">/g)];
  assert.deepEqual(results('ミニゲーム'), games.map(([, id]) => id).sort());
  assert.deepEqual(results('練習 ボーリング'), ['bowling']);
  assert.deepEqual(results('ビリヤード　オンライン'), ['billiards']);
  assert.deepEqual(results('しょうぎ 通信対戦'), []);
});
