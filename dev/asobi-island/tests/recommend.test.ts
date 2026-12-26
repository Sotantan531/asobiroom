import test from 'node:test';
import assert from 'node:assert/strict';
import { available, gameInfo } from '../src/mini/catalog';
import { similar } from '../src/mini/variety';
import { recommend, shelfGames } from '../src/mini/recommend';

test('Local recommendations respect every filter, avoid matching decisions and rotate opponents’ challenges', () => {
  assert.deepEqual(shelfGames(-1), available);
  assert.deepEqual(
    [0, 1, 2].map((i) => shelfGames(i).length),
    [24, 24, 22],
  );
  assert.equal(shelfGames(3).length, 35);
  assert.ok(shelfGames(3).includes(35));
  assert.ok(!shelfGames(3).includes(36));
  const fresh = () => 0;
  for (let filter = -1; filter < 4; filter++) {
    for (const id of shelfGames(filter)) {
      const pool = new Set<number>();
      for (let seed = 0; seed < 64; seed++) {
        const next = recommend(id, filter, seed, fresh);
        assert.ok(next && next !== id && shelfGames(filter).includes(next));
        assert.ok(!similar(id, next));
        assert.notEqual(gameInfo(id).genre, gameInfo(next).genre);
        if (filter === -1) assert.notEqual(gameInfo(id).area, gameInfo(next).area);
        pool.add(next);
        assert.equal(recommend(id, filter, seed, fresh), next);
      }
      assert.ok(pool.size >= 3);
    }
  }
});

test('Untried games are preferred and remixes count separately. A failed lookup cannot break the result screen', () => {
  for (const current of available) {
    const ids = available.filter((id) => !similar(id, current) && id !== current);
    const rare = ids.at(-1)!;
    for (const times of [0, 1, 3])
      assert.equal(
        recommend(current, -1, 333, (id) => (id === rare ? times : 4)),
        rare,
      );
    assert.ok(recommend(current, -1, 0, () => NaN));
    assert.equal(
      recommend(current, 99, 0, () => 0),
      undefined,
    );
  }
});
