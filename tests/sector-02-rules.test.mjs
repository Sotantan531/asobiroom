import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, LEVELS } from '../sector-02/rules.js';

const step = .05;
const advance = (game, seconds) => {
  for (let tick = 0; tick < Math.ceil(seconds / step); tick++) game.update(step);
};

for (const [level, { interval }] of Object.entries(LEVELS)) {
  for (const random of [0, .999999]) {
    test(`${level} idle reaches defeat after four approaches (random=${random})`, () => {
      const events = [];
      const game = createGame(event => events.push(event), () => random);
      game.start(level);
      const expected = 4 * (interval[0] + random * (interval[1] - interval[0]));
      advance(game, expected - .25);
      assert.equal(game.state.phase, 'play');
      while (game.state.phase === 'play' && game.state.time < expected + .3) game.update(step);
      assert.equal(game.state.phase, 'scare');
      assert.ok(Math.abs(game.state.time - expected) <= 4 * step + 1e-6);
      assert.equal(game.state.successes, 0);
      advance(game, 1.25);
      assert.equal(game.state.phase, 'end');
      assert.equal(events.filter(event => event === 'lose').length, 1);
    });
  }
}

test('looking alone consumes the normal approach budget without triggering an attack', () => {
  const game = createGame(undefined, () => .5);
  game.start();
  advance(game, 3);
  const before = game.state.enemies[0].remaining;
  game.look(-1);
  game.look(0);
  assert.equal(game.state.enemies[0].remaining, before);
  assert.equal(game.state.phase, 'play');
});

test('an early flash to the occupied side repels, while a stage-four flash catches', () => {
  const game = createGame(undefined, () => 0);
  game.start();
  advance(game, 1.5);
  game.look(-1);
  assert.equal(game.state.enemies[0].stage, 2);
  assert.equal(game.action(), true);
  assert.equal(game.state.enemies[0].stage, 1);
  assert.equal(game.state.phase, 'play');

  game.start();
  advance(game, 4);
  game.look(-1);
  assert.equal(game.state.enemies[0].stage, 4);
  assert.equal(game.action(), true);
  assert.equal(game.state.phase, 'scare');
});
