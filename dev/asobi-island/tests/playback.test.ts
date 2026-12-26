import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { createMatch, apply, landOnCurrent } from '../src/game/engine';
import { createFeature } from '../src/mini/feature/sim';
import { neutral, TrialRun } from '../src/game/trials';
import { Session } from '../src/game/session';
import { decode, encode, Recorder, validCode } from '../src/game/tape';
import { faces, type Metal } from '../src/game/dice';
import { normals, trajectory, recordCount, readTrajectories, steps, sampling } from '../src/view/diceMotion';
import { makeDie } from '../src/view/diceMesh';
import { seats } from '../src/game/random';

test('Rapier throws settle before result and each engraved face matches the rules', () => {
  const raw = readTrajectories(readFileSync('public/physics/toss.bin').buffer as ArrayBuffer);
  const up = new Vector3(0, 1, 0);
  for (const metal of Object.keys(faces) as Metal[]) {
    const mesh = makeDie(metal);
    assert.equal(mesh.children.length, 2);
    for (let seed = 0; seed < recordCount; seed++)
      for (let n = 1; n <= 4; n++) {
        const values = faces[metal];
        const group = Array.from({ length: n }, (_, i) => ({ metal, value: values[(seed + i) % 6] }));
        const landing: number[] = [];
        for (const [i, die] of group.entries()) {
          const play = trajectory(raw, seed, group, i);
          let top = 0;
          for (let t = 0; t < steps; t++) {
            const { p, q } = play(t / sampling);
            top = Math.max(top, p.y);
            assert.ok(p.y > 0.45 && p.y < 5.2);
            assert.ok(Math.abs(q.length() - 1) < 0.0001);
          }
          assert.ok(top > 1.67);
          const { p, q } = play(2);
          assert.ok(Math.abs(p.y - 0.5) < 0.01);
          assert.ok(landing.every((x) => Math.abs(x - p.x) > 1.08));
          landing.push(p.x);
          const idx = normals.findIndex((axis) => axis.clone().applyQuaternion(q).dot(up) > 0.999);
          assert.equal(values[idx], die.value);
        }
      }
  }
});
test('quantized inputs reject invalid values', () => {
  assert.equal(encode(null), -1);
  assert.deepEqual(decode(encode(neutral())), neutral());
  for (const id of [-1, Infinity, -999, NaN, 16384, 1.5, 63, NaN]) assert.equal(validCode(id), false);
});
test('replaying a partial input stream reproduces live physics and CPU scores', () => {
  for (const id of [9, 18, 36]) {
    const a = createFeature(id, 931),
      b = createFeature(id, 931),
      tape = new Recorder();
    for (let n = 0; n < 517 && !a.done; n++) {
      const row = [{ x: n % 45 === 0 ? -1 : 0, y: 0.5, a: n % 41 === 0, b: n % 48 < 13 }, null, null, null];
      tape.append(row);
      a.tick(row, 1);
    }
    const replay = new Recorder();
    replay.seek(b, 1, JSON.parse(JSON.stringify(tape.data)));
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    for (let j = 0; j < 6000 && !a.done; j++) {
      a.tick([null, null, null, null], 2);
      b.tick([null, null, null, null], 2);
    }
    assert.ok(a.done && b.done);
    assert.deepEqual(a.scores, b.scores);
    assert.deepEqual(a.order, b.order);
  }
});
test('2-seat in-stage duel excludes bystanders', () => {
  for (const id of [9, 18, 36]) {
    const a = createFeature(id, 1933, [3, 1]);
    for (let j = 0; j < 6000 && !a.done; j++) a.tick([null, null, null, null], 2);
    assert.ok(a.done);
    assert.deepEqual(a.order.slice(0, 2).sort(), [1, 3]);
    assert.equal(a.scores[0], 0);
    assert.equal(a.scores[2], 0);
  }
});
test('session play clock restores a challenge independent of presentation frame rate', () => {
  const cfg = { mode: 'free' as const, game: 18, heroes: [0, 1, 2, 3], humans: 1, level: 1 };
  const snapshots = [];
  for (const hz of [20, 30, 60, 120]) {
    const session = new Session(createMatch(cfg, 118));
    session.setupSim(createFeature);
    assert.ok(session.act({ kind: 'next' }, 0));
    for (let i = 0; i < hz * 9; i++) session.update(1 / hz);
    snapshots.push(JSON.stringify([session.ticks, session.sim]));
  }
  assert.equal(new Set(snapshots).size, 1);
  const s = createMatch({ ...cfg, mode: 'adventure' }, 101);
  s.players[0].pos = 25;
  landOnCurrent(s);
  const session = new Session(s);
  session.poll = () => [{ ...neutral(), a: session.ticks % 10 === 0 }, null, null, null];
  session.update(4.2);
  assert.ok(session.trial);
  const copy = new TrialRun(session.trial!.data);
  const data = session.recorder.data;
  new Recorder().seek(copy, 1, data);
  assert.deepEqual(copy, session.trial);
});
