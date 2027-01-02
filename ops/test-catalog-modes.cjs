/* node --test ops/test-catalog-modes.cjs */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { games, matchesSearch, isNew, selectGames } = require('../home-catalog.js');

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

test('the silent warehouse is a solo horror game with a guide and a dated release', () => {
  const horror = html.match(/<section id="horror">([\s\S]*?)<\/section>/)[1];
  const ids = [...horror.matchAll(/<article class="game-entry" id="([^"]+)">/g)].map(([, id]) => id);
  assert.deepEqual(results('ホラー'), ids.sort());
  assert.deepEqual(results('ホラー まねきん'), ['sector-03']);
  assert.deepEqual(results('無音倉庫 友達'), []);
  assert.deepEqual(results('隔離区画03 １人プレイ'), ['sector-03']);
  const warehouse = games.find(game => game.id === 'sector-03');
  assert.equal(warehouse.title, '隔離区画 03｜無音倉庫');
  assert.equal(warehouse.href, '/sector-03/');
  assert.equal(warehouse.minutes, 5);
  assert.ok(horror.includes('href="/guides/sector-03/"'));
  const released = Date.parse('2026-12-28T00:00:00+09:00');
  assert.equal(isNew(warehouse, released - 1), false);
  assert.equal(isNew(warehouse, released), true);
  assert.equal(isNew(warehouse, released + 14 * 86400000), false);
  // Yacht was added later on the same day and wins the stable tie.
  assert.equal(selectGames(games, {sort: 'newest'})[2], warehouse);
});

test('Yacht is a new 1–4 player release with truly local and remote instructions', () => {
  const yacht = games.find(game => game.id === 'yacht');
  assert.equal(yacht.title, 'ヨット');
  assert.equal(yacht.href, '/yacht/');
  assert.equal(selectGames(games, {sort: 'newest'})[1], yacht);
  assert(isNew(yacht, Date.parse('2026-12-28T00:00:00+09:00')));
  for (const query of ['ヨット 4人', 'ボードゲーム ダイス', 'yacht オンライン', 'サイコロ 1台'])
    assert.deepEqual(results(query), ['yacht'], query);
  const body = cards.find(([, id]) => id === 'yacht')[2];
  assert.match(body, /class="local".*みんなで遊ぶ/);
  assert.match(body, /class="online".*8文字.*コードで参加/);
  assert.match(body, /href="\/guides\/yacht\/"/);
});

test('Ore Sushi is a solo action game with a public guide and a dated release', () => {
  const sushi = games.find(game => game.id === 'ore-sushi');
  assert.equal(sushi.title, '俺は回転寿司。');
  assert.equal(sushi.href, '/ore-sushi/');
  assert.equal(sushi.genre, 'アクション・反射神経');
  assert.equal(selectGames(games, { sort: 'newest' })[0], sushi);
  const released = Date.parse('2027-01-02T00:00:00+09:00');
  assert.equal(isNew(sushi, released - 1), false);
  assert.equal(isNew(sushi, released), true);
  assert.equal(isNew(sushi, released + 14 * 86400000), false);
  for (const query of ['寿司 反射神経', '回転ずし ボス', 'すし カスタム', 'sushi １人', 'サーモン ３Ｄ'])
    assert.deepEqual(results(query), ['ore-sushi'], query);
  for (const query of ['寿司 友達', '寿司 1台', '寿司 オンライン', '寿司 練習'])
    assert.deepEqual(results(query), [], query);
  const body = cards.find(([, id]) => id === sushi.id)[2];
  assert.match(body, /href="\/guides\/ore-sushi\/"/);
  assert.match(body, /4周ごと/);
  assert.doesNotMatch(body, /開発中|DEV|練習/);
  assert.equal(games.some(game => game.id === 'choice-ten'), false);
});
