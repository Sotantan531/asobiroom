import assert from 'node:assert/strict';
import { ACTIVITIES, JOBS, STAGES } from './life-jackpot/catalog.js';
import { icons } from './life-jackpot/paint.js';
import { picture } from './life-jackpot/picture.js';
import { portraitFor } from './life-jackpot/traveler.js';
import { forkIcon } from './life-jackpot/story.js';

// An overlay cannot consume draws or leak the upcoming job or exam outcome.
const saved = Math.random;
const check = (role) => {
  assert.ok(icons[role.prop], role.prop);
  assert.ok(role.hat);
  assert(Number.isInteger(role.id));
  return role;
};
try {
  Math.random = () => {
    throw Error('portrait tried to use a random draw');
  };
  for (const [i, [, , , outcomes]] of STAGES.entries()) {
    for (const value of outcomes) {
      const e = Object.freeze({ value });
      assert.deepEqual(check(portraitFor(i, 'result', '', e)), picture(i, e));
      for (const win of [true, false]) {
        const exam = check(portraitFor(i, 'examResult', '', { value, exam: { pass: win } }));
        const battle = check(portraitFor(i, 'battleResult', '', { value, battle: { win } }));
        assert.equal(exam.bright, win);
        assert.equal(battle.bright, win);
        assert.equal(exam.prop, win ? 'cup' : 'book');
      }
    }
    for (const [activity] of ACTIVITIES) {
      const ready = check(portraitFor(i, 'ready', activity));
      if (i) assert.equal(ready.prop, forkIcon(activity));
      assert.deepEqual(ready, portraitFor(i, 'spin', activity, { value: outcomes.at(-1) }));
    }
  }
  assert.equal(new Set(ACTIVITIES.map(([name]) => portraitFor(3, 'ready', name).hat)).size, ACTIVITIES.length);
  for (const job of JOBS) {
    const last = check(portraitFor(11, 'jobResult', '', {}, job));
    assert.deepEqual(last, picture(11, {}, job));
    assert.deepEqual(portraitFor(11, 'jobSpin', '', {}, job), portraitFor(11, 'jobReady', ''));
  }
} finally {
  Math.random = saved;
}
console.log(
  'PASS 60 stories, 240 exam/contest results, 72 activity combinations and 100 occupations, no spoilers or draws',
);
