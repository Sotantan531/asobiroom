import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../src/game/engine';
import { Session } from '../src/game/session';
import { ScoreTrail } from '../src/game/highlight';
import { simulate } from '../src/mini/factory';
import { available } from '../src/mini/catalog';
import { nextTip } from '../src/mini/hints';
import type { Mode } from '../src/game/state';

const config = (mode: Mode, game = 14) => ({ mode, game, level: 1, humans: 2, heroes: [1, 3, 2, 0] });
const event = { id: 6, seed: 3, duel: false, teams: false, players: [0, 1, 2, 3] };
const win = { order: [2, 1, 0, 3], scores: [12, 20, 23, 11] };
const zero = { x: 0, y: 0, a: false, b: false };

test('half-time uses actual length and strict score deficits. Highlights include a 3s lead-in', () => {
  const trail = new ScoreTrail();
  for (let i = 1; i <= 810; i++) {
    // One inactive player when this sequence is used for a duel.
    const points = i < 579 ? [10, 11, 8, 7] : i < 642 ? [12, 16, 16, 8] : win.scores;
    trail.sample(i, points);
  }
  assert.deepEqual(trail.finish(event, win, 810), { from: 3, start: 462 });
  assert.deepEqual(trail.finish({ ...event, duel: true, players: [1, 2] }, win, 810), { from: 2, start: 462 });
  assert.equal(trail.finish({ ...event, teams: true }, win, 810), undefined);
  assert.equal(trail.finish(event, { ...win, scores: [12, 23, 23, 12] }, 810), undefined);
  trail.reset();
  for (let i = 1; i < 810; i++) trail.sample(i, [10, 11, 11, 8]);
  assert.equal(trail.finish(event, win, 810), undefined);
  assert.equal(trail.finish(event, win, 3), undefined);
});

test('real comebacks can be viewed from their turning point without a second reward or changing the tape', () => {
  let hits = 0;
  for (const id of available) {
    assert(nextTip(id).length > 6 && nextTip(id).length < 34, id + ' ' + nextTip(id));
    const q = new Session(createMatch(config('free', id), 1978 + id));
    q.setupSim(simulate);
    q.act({ kind: 'next' });
    let changes = 0;
    q.changed = () => changes++;
    q.poll = () => [
      { ...zero, x: q.ticks % 90 < 45 ? 1 : -1, a: q.ticks % 14 === 1 },
      { ...zero, b: q.ticks % 90 < 30, a: q.ticks % 16 < 9 },
      null,
      null,
    ];
    q.update(120);
    const st = q.s.stage;
    assert(st.type === 'podium');
    if (!st.comeback) continue;
    const saved = JSON.stringify([q.s, q.replay]);
    const highlight = q.watch(true)!;
    assert.equal(highlight.recorder.data.frames, st.comeback.start);
    highlight.update(120);
    assert(highlight.ended);
    assert.deepEqual(highlight.sim!.scores, st.scores);
    assert.deepEqual(highlight.sim!.order, st.order);
    assert.equal(changes, 1);
    assert.equal(JSON.stringify([q.s, q.replay]), saved);
    hits++;
  }
  assert(hits >= 1);
});

for (const mode of ['record', 'free'] as const)
  test(
    mode + ' quick rematch skips the briefing, keeps party and difficulty, resets scores, chooses a new seed',
    () => {
      const q = new Session(createMatch(config(mode), 1039));
      q.setupSim(simulate);
      assert.equal(q.rematch(59), undefined);
      q.act({ kind: 'next' });
      q.update(90);
      assert.equal(q.rematch(59), undefined, 'protect the end signal');
      q.update(0.5);
      const prior = structuredClone(q.s.players);
      let finished = 0;
      q.changed = () => {
        if (q.s.stage.type === 'finish') finished++;
      };
      const fresh = q.rematch(59)!;
      assert.equal(q.s.stage.type, 'finish');
      assert.equal(finished, 1);
      assert.equal(q.rematch(83), undefined);
      assert.equal(q.watch(), undefined);
      assert.equal(fresh.stage.type, 'play');
      assert.equal(fresh.round, 1);
      assert.deepEqual(fresh.config, config(mode));
      assert.equal(fresh.challenge.id, q.s.challenge.id);
      assert.notEqual(fresh.challenge.seed, q.s.challenge.seed);
      assert.deepEqual(q.s.players, prior);
      assert(fresh.players.every((p) => !p.wins && !p.points));
      const round2 = new Session(fresh);
      round2.setupSim(simulate);
      assert(round2.countdown >= 3 && !round2.recorder.data.frames);
      round2.update(120);
      assert.equal(round2.s.stage.type, 'podium');
    },
  );

test('rematch cannot replace a board event, a series, an online result or a replay', () => {
  for (const mode of ['adventure', 'five', 'ten', 'survival', 'king', 'free'] as Mode[]) {
    const s = createMatch(config(mode), 42);
    s.stage = { type: 'podium', order: [2, 1, 0, 3], scores: win.scores, gains: [6, 4, 3, 2] };
    const q = new Session(s, mode === 'free');
    q.update(0.55);
    const prior = JSON.stringify(s);
    assert.equal(q.rematch(11), undefined);
    assert.equal(JSON.stringify(s), prior);
    q.playback = true;
    assert.equal(q.rematch(11), undefined);
  }
});
