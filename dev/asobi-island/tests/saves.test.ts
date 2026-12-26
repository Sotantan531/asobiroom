import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../src/game/engine';
import { Session } from '../src/game/session';
import { simulate } from '../src/mini/factory';
import { Table } from '../server/table';
import { protocol, type EventData } from '../src/net/protocol';
import { available, featureIds } from '../src/mini/catalog';

const store = new Map<string, string>();
Object.defineProperty(globalThis, '__ISLAND_DEV__', { value: true });
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  },
  configurable: true,
});
const { loadLocal, saveLocal, restore, recordFor, set, get, visibleRecord, keepScore, snapshot, prefix } =
  await import('../src/storage');

function build(id: number) {
  return createMatch({ mode: 'free', game: id, humans: 1, level: 1, heroes: [3, 0, 1, 2] }, 0x5eed);
}

test('a rule change separates local scores, never overwrites a personal best from another version', () => {
  assert(prefix.includes('dev.'));
  for (const id of available) {
    const legacy = { score: 320, date: 1200, level: 2, hero: 2, wins: 1, plays: 2 };
    set('game' + id, legacy);
    const old = featureIds.includes(id);
    assert.deepEqual(visibleRecord(id), { ...legacy, previous: !old });
    assert.deepEqual(recordFor(id), old ? legacy : null);
    const s = build(id);
    s.stage = { type: 'podium', order: [0, 1, 2, 3], scores: [31, 23, 10, 2], gains: [5, 3, 2, 1] };
    assert.equal(keepScore(s, 0), !old);
    assert.equal(visibleRecord(id)?.previous, false);
    assert.equal(visibleRecord(id)?.score, old ? 320 : 31);
    assert.equal(recordFor(id)?.plays, old ? 3 : 1);
    assert.equal(recordFor(id)?.wins, old ? 2 : 1);
    if (!old) assert.deepEqual(get('game' + id, null), legacy);
  }
});

test('a previous in-progress competition returns to instructions with identical seed, board and party', () => {
  for (const id of available) {
    const s = build(id);
    s.config.mode = 'adventure';
    s.round = 11;
    s.players[0].pos = 43;
    s.players[1].bag = [3, 4];
    s.players[1].coins = 32;
    s.stage = { type: 'play' };
    s.gameHistory = [9, 18, 36];
    s.challenge.duel = true;
    s.challenge.players = [1, 0];
    const tape = { frames: 42, changes: [] };
    set('resume', { s, ticks: 237, tape, updated: 500 });
    const loaded = loadLocal()!;
    assert(loaded);
    assert.deepEqual(loaded.s.players, s.players);
    assert.deepEqual(loaded.s.challenge, s.challenge);
    assert.equal(loaded.s.round, s.round);
    assert.equal(loaded.s.gameHistory.at(-1), id);
    const changed = !featureIds.includes(id);
    assert.equal(loaded.restarted, changed);
    assert.equal(loaded.s.stage.type, changed ? 'brief' : 'play');
    assert.deepEqual(loaded.tape, changed ? undefined : tape);
    assert.equal(loaded.ticks, changed ? 0 : 237);
    s.stage = { type: 'podium', order: [1, 0], scores: [1, 2, 0, 0], gains: [6, 15, 0, 0] };
    set('resume', { s, ticks: 30, updated: 500 });
    assert.deepEqual(loadLocal()?.s.stage, s.stage);
  }
});

test('current-version tapes resume identical play, including a partially concealed choice', () => {
  for (const id of [6, 9, 15, 26, 33, 45, 49, 65, 70]) {
    const q = new Session(build(id));
    q.setupSim(simulate);
    q.act({ kind: 'next' });
    q.poll = () => [{ x: -1, y: 0, a: q.ticks % 19 === 0, b: false }, null, null, null];
    q.update(4.5);
    assert(saveLocal(q));
    const loaded = loadLocal()!;
    assert(!loaded.restarted);
    const resumed = new Session(loaded.s);
    resumed.setupSim(simulate);
    restore(resumed, loaded);
    assert.equal(resumed.ticks, q.ticks);
    assert.deepEqual(resumed.recorder.data, q.recorder.data);
    assert.equal(JSON.stringify(resumed.sim), JSON.stringify(q.sim));
    assert.equal(snapshot(resumed).rulesVersion, featureIds.includes(id) ? 1 : 2);
    resumed.update(130);
    q.poll = resumed.poll;
    q.update(130);
    assert.deepEqual(resumed.s.stage, q.s.stage);
  }
});

test('older room clients are asked to refresh before taking a seat', () => {
  const table = new Table('DEVRUN');
  const sent: EventData[] = [];
  let closed = false;
  table.receive(
    {
      send: (m) => sent.push(m),
      close: () => {
        closed = true;
      },
    },
    { type: 'hello', protocol: protocol - 1 },
    1234,
  );
  assert(closed);
  assert.equal(table.members.length, 0);
  assert.equal(sent.length, 1);
  assert(sent[0].type === 'error' && sent[0].fatal && sent[0].text.includes('再読み込み'));
});
