import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { mountHangerEvents } from './hanger-events.mjs';

const original = readFileSync(new URL('../../hanger-toss/records.js', import.meta.url), 'utf8');
const offline = original.replace(
  /const api = 'https:\/\/[^']+\/api\/rankings';/,
  "const api = '/dev/refresh/_offline/api/rankings';",
);
const patched = mountHangerEvents(offline);

function exercise(game, { changePlayer = false, blocked = false } = {}) {
  const events = [];
  const bag = new Map();
  let id = 'test';
  const record = (source) => (...args) => {
    if (blocked) throw Error('profile unavailable');
    events.push([source, ...args]);
  };
  const window = {
    AsobiRoom: { game },
    asobiActivity: { play: record('activity') },
    asobiPlayer: { get: () => ({ id }), record: record('profile') },
    devArcade: { record: record('tracker') },
    addEventListener() {},
  };
  const localStorage = { getItem: (key) => bag.get(key), setItem: (key, value) => bag.set(key, value) };
  const rank = runInNewContext(patched.replace(/^export /gm, '') + '\nranking;', {
    window,
    crypto: webcrypto,
    location: { hostname: 'localhost' },
    localStorage,
    fetch: record('network'),
  });
  const api = rank(() => {}, () => {});
  assert.deepEqual(events, []);
  api.start();
  if (changePlayer) id = 'other';
  api.finish(1, 962, 1);
  assert.ok(![...bag.keys()].some((k) => k.includes('pending')));
  return events;
}

test('only the isolated DEV adapter can be updated and only once', () => {
  assert.throws(() => mountHangerEvents(original));
  assert.throws(() => mountHangerEvents(patched));
  assert.throws(() => mountHangerEvents(offline.replace('asobiActivity', 'other')));
});
test('standard HANGER TOSS keeps both events local and the studio uses its own tracker', () => {
  assert.deepEqual(exercise('hanger-toss'), [
    ['profile', 'hanger-toss', 'start', true],
    ['profile', 'hanger-toss', 'clear', true],
  ]);
  assert.deepEqual(exercise('trick-shot'), [
    ['tracker', 'trick-shot', 'start'],
    ['tracker', 'trick-shot', 'clear'],
  ]);
});
test('no accidental writes for unrelated games, switched profiles or unavailable storage', () => {
  assert.deepEqual(exercise('another-game'), []);
  assert.deepEqual(exercise('hanger-toss', { changePlayer: true }), [['profile', 'hanger-toss', 'start', true]]);
  assert.deepEqual(exercise('trick-shot', { blocked: true }), []);
});
