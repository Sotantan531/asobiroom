// Rendering and disclosure checks. test-story runs the browser transitions
// and checks a reload during the real (not seeded) contest draw.
import assert from 'node:assert/strict';
import { STAGES, CONTESTS } from './life-jackpot/catalog.js';
import { icons } from './life-jackpot/paint.js';
import { contestBase, scoreBonus, targetAt } from './life-jackpot/routes.js';
import { assignment } from './life-jackpot/showcase.js';
import { contestBeat, contestDial, chances, notice } from './life-jackpot/contest.js';

const results = Array.from({ length: 1000 }, (_, n) => scoreBonus(n));
for (let roll = 1; roll <= 20; roll++) assert.equal(results.filter((i) => i === roll).length, 50);
let profiles = 0,
  labels = 0,
  steps = 0;
for (const config of CONTESTS) {
  const [hat, icon, stage] = assignment(config);
  assert.equal(typeof stage, 'function');
  assert(hat && icons[icon]);
  const index = STAGES.findIndex(([age]) => config.age === age);
  const faces = Array.from(new Set(Array.from({ length: 1000 }, (_, i) => targetAt(index, i))));
  assert.equal(faces.length, 16);
  for (let i = 0; i < 160; i++) {
    const stats = Array.from({ length: 6 }, (_, j) => index + 1 + ((i * 13 + j * 7) % ((index + 1) * 19)));
    const base = contestBase(config, stats);
    for (const target of faces) {
      const { need, percent } = chances(base, target);
      assert.equal(need, target - base);
      assert.equal(percent, results.filter((b) => base + b >= target).length / 10);
      profiles++;
    }
  }
  for (let need = -160; need <= 96; need++) {
    const base = 100,
      target = 100 + need;
    const before = notice({ config, base, target, win: null }, index);
    assert.equal(before.banner, '突破率 ' + (21 - Math.min(21, Math.max(1, need))) * 5 + '%');
    if (need > 20) assert(!before.reward.includes('金・虹'));
    for (let bonus = 1; bonus <= 20; bonus++) {
      // Do not disclose the chosen bonus before the score has landed.
      assert.deepEqual(notice({ config, base, target, win: null, bonus }, index), before);
      const win = bonus >= need;
      const after = notice({ config, base, target, win, bonus }, index);
      assert.equal(
        after.banner,
        win ? (bonus === need ? 'ぴったり突破！' : '突破！') : 'あと' + (need - bonus) + '点',
      );
      assert.equal(after.message, win ? config.win : config.lose);
      assert.equal(after.reward.includes('次の' + (config.age === 19 ? 2 : 3) + '回'), win);
      labels++;
    }
  }
}
for (const fps of [12, 24, 30, 60, 90, 120, 144]) {
  for (const pace of [1, 1.53, 4]) {
    for (const [fast, still] of [
      [false, false],
      [true, false],
      [true, true],
    ]) {
      for (const need of [0, 1, 9, 20, 21, 45]) {
        for (let bonus = 1; bonus <= 20; bonus++) {
          const finish = fast ? 250 : 3650 + (Math.abs(bonus - need) <= 3 ? 1100 : 600);
          let previous = 0,
            position = -Infinity;
          for (let tick = 0; tick < finish; tick += (1000 * pace) / fps) {
            const beat = contestBeat(tick, bonus, need, fast, still);
            assert(beat.count >= previous && beat.count <= bonus);
            assert.notEqual(beat.phase, 'result');
            if (beat.phase !== 'count') assert.equal(beat.count, 0);
            if (beat.phase === 'count') assert.equal(beat.dial.kind, 'done');
            if (still) assert.equal(beat.dial, null);
            if (beat.dial?.position != null) {
              assert(beat.dial.position >= position);
              position = beat.dial.position;
            }
            previous = beat.count;
            steps++;
          }
          for (const clock of [finish, finish + 0.001, Infinity]) {
            const beat = contestBeat(clock, bonus, need, fast, still);
            assert.equal(beat.phase, 'result');
            assert.equal(beat.count, bonus);
            assert.equal(contestDial.face(beat.dial.position % contestDial.length), '+' + bonus);
            assert.equal(
              contestDial.grade(beat.dial.value),
              bonus >= 15 ? 4 : bonus >= 10 ? 3 : bonus >= 7 ? 2 : bonus >= 4 ? 1 : 0,
            );
          }
        }
      }
    }
  }
}
console.log(
  'PASS',
  CONTESTS.length,
  'events,',
  profiles,
  'profiles,',
  labels,
  'verdicts,',
  steps,
  'clock samples incl. skipped and low-motion draws',
);
