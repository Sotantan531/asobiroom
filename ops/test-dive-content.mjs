// node ops/test-dive-content.mjs (Node 22.13+). No browser or network required.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import vm from 'node:vm';
import worker from './stats-worker.mjs';

const load = path => readFileSync(new URL('../zero-dive/' + path, import.meta.url), 'utf8');
const html = load('index.html');
function section(from, to) {
  const start = html.indexOf(from);
  const end = html.indexOf(to, start);
  assert.ok(start >= 0 && end > start, 'Missing game code between ' + from + ' and ' + to);
  return html.slice(start, end);
}

// Use the exact in-page selector, labels and migration code, without starting
// the renderer, opening a database on disk or publishing a player profile.
function game(includeExpansion = true) {
  const storage = new Map();
  const context = vm.createContext({
    window: {},
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  });
  if (includeExpansion) vm.runInContext(load('trivia-expansion.js'), context);
  return vm.runInContext([
    'let seed = 314159; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;',
    section('function legacyDelta(', 'const original=legacyDelta'),
    section('const questionPool = [', 'function loadStats('),
    section('function shuffle(arr)', 'const motion='),
    section('const triviaPool = [', 'function renderDigits('),
    section('function formatJapaneseNumber(', 'function renderHistory('),
    '({questionPool, triviaPool, practicePool, generalPool, topics, buildQuestionSet, getUsedIds, setUsedIds,',
    '  targetString, answerString, answerLabel, digitHint, legacyDelta, splitRecord, STORAGE_KEY, STATS_KEY})',
  ].join('\n'), context);
}

const g = game();
const byId = new Map(g.questionPool.map(q => [q.id, q]));
const revised = [116, 132, 40, 192, 310, 83, 88, 93, 106, 162, 198, 199, 221, 224, 225, 113];
const retired = [...revised, ...Array.from({length: 11}, (_, i) => 473 + i)].sort((a, b) => a - b);
const active = g.questionPool.filter(q => !q.archived);
assert.equal(g.STORAGE_KEY, 'zero_dive_used_ids_v2');
assert.equal(g.STATS_KEY, 'zero_dive_stats_v3');
assert.equal(byId.size, g.questionPool.length, 'duplicate IDs');
assert.deepEqual(Array.from({length: 590}, (_, i) => i + 1).filter(id => !byId.has(id)), [197, 472]);
assert.deepEqual(Array.from(g.questionPool.filter(q => q.archived), q => q.id).sort((a,b) => a-b), retired);
assert.equal(active.length, 561);
assert.equal(new Set(active.map(q => q.q)).size, active.length, 'duplicate prompts');
for (const q of active) {
  assert.match(q.base, /^[1-9]\d*$/);
  assert.ok(!q.base.endsWith('0') && Number.isInteger(q.zeros) && q.zeros >= 0 && q.zeros <= 12, q.q);
  assert.ok(q.note?.trim() && q.unit && q.category, q.q);
  assert.equal(g.answerString(q, q.zeros), g.targetString(q));
  assert.ok(g.digitHint(q, q.zeros).includes(Number(g.targetString(q)).toLocaleString('ja-JP')), q.q);
  if (q.source) assert.equal(new URL(q.source).protocol, 'https:');
}

const value = id => Number(g.targetString(byId.get(id)));
const label = id => g.answerLabel(byId.get(id));
assert.equal(value(116), 10_000, 'never rescore old attempts');
assert.equal(value(132), 7_100_000);
assert.equal(value(575), 1_000 * 10_000);
assert.equal(value(576), 7.1 * 10_000);
assert.equal(value(577), Math.round(146.6 / 10) * 10);
assert.equal(value(581), Math.round(94 * 30.48 / 100) * 100);
assert.equal(value(588), 640 * 125_000_000 / 1_000_000);
assert.equal(value(590), 2_350 * 100_000_000);
assert.equal(value(22) * 1_000, value(574));
assert.equal(value(441), 7 * 24 * 60);
assert.equal(label(441), '1万80分');
assert.equal(label(119), '西暦1490年ごろ');
assert.equal(label(120), '西暦1600年ごろ');
assert.equal(label(121), '西暦1600年');
assert.equal(label(443), '1,000年');
for (const id of [22, 417, 528, 529, 530, 539, 540, 543, 544, 547, 574]) assert.match(label(id), /^約 /);
assert.match(g.digitHint(byId.get(449), 0), /0を足さず/);
assert.match(g.digitHint(byId.get(449), 1), /全て外し/);
assert.match(g.digitHint(byId.get(109), 10), /あと2個足す/);
assert.match(g.digitHint(byId.get(575), 9), /2個減らす/);

function checkSelection(bank) {
  const seen = new Set();
  const active = bank.questionPool.filter(q => !q.archived);
  const groups = [bank.triviaPool, bank.practicePool, bank.generalPool].map(pool => new Set(pool));
  // Exercise a full legacy rotation, then an invalid-but-parseable stored value.
  bank.setUsedIds(Array.from({ length: 574 }, (_, i) => i + 1));
  for (let i = 0; i < 1000; i++) {
    if (i === 1) bank.setUsedIds({invalid: true});
    const draw = bank.buildQuestionSet();
    assert.equal(draw.length, 10);
    const ids = new Set(draw.map(q => q.id));
    assert.equal(ids.size, 10);
    assert.equal(new Set(draw.map(q => bank.topics.get(q.id) ?? q.id)).size, 10);
    assert.ok(!ids.has(22) || !ids.has(574), 'light speed in two units');
    const [trivia, practice, general] = groups.map(pool => draw.filter(q => pool.has(q)));
    assert.deepEqual([trivia.length, practice.length, general.length], [6, 1, 3]);
    assert.equal(new Set(trivia.map(q => q.category)).size, 4);
    assert.equal(new Set(general.map(q => q.category)).size, 3);
    const stored = new Set(bank.getUsedIds());
    for (const q of draw) {
      assert.ok(!q.archived && stored.has(q.id));
      seen.add(q.id);
    }
  }
  assert.equal(seen.size, active.length, 'every active question can appear');
}
checkSelection(g);
checkSelection(game(false));

// Run a maximal import through the real Worker and its SQL, in memory. Old
// and corrected statistics must survive separately, even after a retry.
const sql = new DatabaseSync(':memory:');
sql.exec('CREATE TABLE zero_events(id TEXT PRIMARY KEY, delta_json TEXT, created INTEGER);');
const DB = {
  prepare(query) {
    const stmt = sql.prepare(query);
    return {
      bind: (...args) => () => stmt.run(...args),
      all: () => ({results: stmt.all()}),
    };
  },
  batch: statements => statements.forEach(run => run()),
};
const perQuestion = Object.fromEntries(g.questionPool.map(q => [q.id, {tries:2, right:1}]));
perQuestion[116] = {tries:4, right:4};
perQuestion[575] = {tries:3, right:0};
const delta = g.legacyDelta({best:10, stageCounts:Array(10).fill(1), perQuestion});
const batch = g.splitRecord(delta).map(delta => ({id:randomUUID(), delta}));
assert.equal(batch.length, 2);
assert.ok(batch.every(event => Object.keys(event.delta).length <= 1000));
for (let i = 0; i < 2; i++) {
  const request = new Request('https://test.invalid/api/records', {
    method: 'POST',
    headers: {'Origin':'https://asobiroom.net', 'Content-Type':'application/json'},
    body: JSON.stringify(batch),
  });
  const response = await worker.fetch(request, {DB});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {...delta});
}
sql.close();
console.log('Zero Dive passed: all questions, 2,000 dives and idempotent record import.');
