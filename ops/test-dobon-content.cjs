// Local checks for the published question IDs and retry order. No Worker calls.
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const path = require('node:path');
const vm = require('node:vm');

const read = name => readFileSync(path.join(__dirname, '../dobon-quiz', name), 'utf8');
function load() {
  const ctx = vm.createContext({});
  for (const name of ['questions', 'extra', 'collection', 'bonus-questions', 'trivia-expansion']) {
    vm.runInContext(read(name + '.js'), ctx, {filename: name + '.js'});
  }
  // Load data and selection, stopping before the UI and audio are initialised.
  const prelude = read('game.js').split('const bgm=new ')[0];
  vm.runInContext(prelude, ctx, {filename: 'game.js'});
  return ctx;
}

test('246 round IDs retain the same scoring options and 11 useful notes per board', () => {
  const ctx = load();
  const {bank, notes, priors} = vm.runInContext('({bank,notes,priors})', ctx);
  const worker = readFileSync(path.join(__dirname, 'stats-worker.mjs'), 'utf8');
  assert.equal(bank.length, Number(worker.match(/const QUESTION_COUNT = (\d+);/)[1]));
  assert.equal(bank.length, notes.length);
  assert.equal(bank.length, priors.length);
  for (const [i, [genre, prompt, words, bad, reason]] of bank.entries()) {
    assert.ok(genre.trim() && prompt.trim() && reason.trim(), i);
    const options = words.split(' ');
    assert.equal(options.length, 11, i);
    assert.equal(new Set(options).size, 11, i);
    assert.equal(options.filter(word => word === bad).length, 1, i);
    assert.ok(options.every(word => word.trim()), i);
    assert.ok(priors[i] >= 0 && priors[i] <= 1, i);
    assert.equal(notes[i].length, 11, i);
    assert.ok(notes[i].every(note => note && note.trim() && !/undefined|NaN/.test(note)), i);
    assert.ok(new Set(notes[i]).size >= 7, 'Insufficiently differentiated notes, board ' + i);
  }
  const bolero = 'ショパン＝管弦楽曲《ボレロ》';
  assert.equal(bank[212][3], bolero);
  assert.match(bank[212][4], /ラヴェル.*作品19.*ピアノ/);
  // The only clarified tile keeps its original position and verdict. Normalise
  // its new label to compare all option orders and traps with release 79f0ac4.
  const original = JSON.stringify(bank.map(row => row.slice(2, 4))).replaceAll(bolero, 'ショパン＝ボレロ');
  assert.equal(createHash('sha256').update(original).digest('hex'),
    '21a4618b9ca88389a889c73f21e1ce17f2d759390ea9ea19a3c4f41488dcf17c');
  assert.equal(notes[0][0], '1949年・物理学賞');
  assert.match(notes[12][1], /木星.*火山/);
  assert.match(notes[23][9], /スマトラ島/);
  assert.match(bank[41][1], /落葉樹/);
});

test('retry varies answers before repeating a topic and still works in tiny pools', () => {
  const ctx = load();
  vm.runInContext('Math.random = () => 0', ctx);
  const pick = pool => vm.runInContext('index = chooseQuestion(' + JSON.stringify(pool) + ')', ctx);
  for (const [first, variant, other] of [[4,167,5], [43,213,44], [7,229,8]]) {
    const pool = [first, variant, other];
    assert.equal(pick(pool), first);
    assert.equal(pick(pool), other);
    assert.equal(pick(pool), variant);
    assert.notEqual(pick(pool), variant);
  }
  assert.equal(pick([3]), 3);
  assert.equal(pick([3]), 3);
  assert.equal(vm.runInContext('recentTopics.length', ctx), 8);
  assert.equal(vm.runInContext('topicOf.length', ctx), 246);
  const all = Array.from({length: 246}, (_, i) => i);
  vm.runInContext('seen.clear(); recentTopics.length = 0; index = undefined', ctx);
  assert.equal(new Set(all.map(() => pick(all))).size, all.length);
});
