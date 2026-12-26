import test from 'node:test';
import assert from 'node:assert/strict';
import { available, gameInfo, games } from '../src/mini/catalog';
import { loadSim } from '../src/mini/registry';
import { simulate } from '../src/mini/factory';
import { createMatch } from '../src/game/engine';
import { Session } from '../src/game/session';
import { Recorder } from '../src/game/tape';
import type { Input } from '../src/contracts';

test('Game IDs, controls, regions and distinct titles are stable', () => {
  assert.equal(games.length, 70);
  assert.equal(new Set(games.map((g) => g.title)).size, 70);
  assert.deepEqual(
    [0, 1, 2].map((z) => games.filter((g) => g.area === z).length),
    [24, 24, 22],
  );
  games.forEach((g, i) => {
    assert.equal(g.id, i + 1);
    assert.ok(g.title && g.aim && g.tip && (g.pad !== 'none' || g.primary));
  });
});
for (const id of available)
  test(
    'Catalog ' + id + ' ' + gameInfo(id).title + ' — start, practice, CPU match, replay, results, retry',
    async () => {
      const config = { mode: 'free' as const, humans: 1, level: id % 4, game: id, heroes: [2, 3, 1, 0] };
      const make = await loadSim(id);
      const session = new Session(createMatch(config, 1000 + id));
      assert.equal(session.s.challenge.id, id);
      session.setupSim(make);
      assert.ok(session.setPractice(true));
      session.update(4.8);
      assert.ok(session.sim!.time > 0);
      assert.ok(session.setPractice(false));
      assert.ok(session.act({ kind: 'next' }, 0));
      const neutral: Input = { x: 0, y: 0, a: false, b: false };
      session.poll = () => {
        const j = session.ticks;
        return [
          { ...neutral, x: j % 80 > 39 ? 1 : -1, y: j % 80 > 54 ? 0.55 : 0, a: j % 14 < 3, b: j % 89 < 9 },
          null,
          null,
          null,
        ];
      };
      const run = session.sim!;
      const tape = session.recorder;
      const seed = session.s.challenge.seed;
      session.update(160);
      assert.equal(session.s.stage.type, 'podium');
      assert.ok(run.done);
      assert.deepEqual([...run.order].sort(), [0, 1, 2, 3]);
      assert.equal(run.scores.length, 4);
      assert.ok(run.scores.every((n) => Number.isFinite(n) && n >= 0));
      const fromTape = simulate(id, seed);
      new Recorder().seek(fromTape, config.level, JSON.parse(JSON.stringify(tape.data)));
      assert.deepEqual(fromTape.scores, run.scores);
      assert.deepEqual(fromTape.order, run.order);
      const resultScreen = JSON.stringify(session.s);
      const viewer = session.watch()!;
      viewer.update(160);
      assert.ok(viewer.ended);
      assert.deepEqual(viewer.sim!.scores, run.scores);
      assert.deepEqual(viewer.sim!.order, run.order);
      assert.equal(JSON.stringify(session.s), resultScreen);
      session.update(0.65);
      assert.ok(session.act({ kind: 'next' }, 0));
      assert.equal(session.s.stage.type, 'finish');
      assert.ok(session.s.winner >= 0 && session.s.winner <= 3);
      const again = new Session(createMatch(config, 201 + id));
      again.setupSim(simulate);
      assert.ok(again.act({ kind: 'next' }, 0));
      assert.equal(again.sim!.time, 0);
      assert.equal(again.recorder.data.frames, 0);
      assert.equal(again.s.challenge.id, id);
    },
  );
