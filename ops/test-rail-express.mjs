// Run with node ops/test-rail-express.mjs. No rendering context or system clock needed.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bank } from '../treasure-rail/express/quiz.mjs'
import { choose, fork, gems, line, Round, sample, zones } from '../treasure-rail/express/ride.mjs'

function near(value, expected, tolerance = 1e-8) {
  assert(Math.abs(value - expected) <= tolerance, `${value} should be within ${tolerance} of ${expected}`)
}

test('each of the five destinations has distinct questions, concise signs and a reveal', () => {
  assert.equal(zones.length, 5)
  assert.equal(new Set(zones).size, 5)
  assert.equal(bank.length, zones.length)
  assert.equal(gems.length, zones.length)
  assert.equal(new Set(gems).size, zones.length)
  const ids = new Set()
  const prompts = new Set()
  for (const [zone, pool] of bank.entries()) {
    assert.match(gems[zone], /^#[\da-f]{6}$/i)
    assert(pool.length >= 30, zones[zone])
    for (const row of pool) {
      for (const field of ['id', 'category', 'q', 'correct', 'wrong', 'note']) {
        assert.equal(typeof row[field], 'string', field)
        assert(row[field].length && row[field].trim() === row[field], `${row.id} ${field}`)
      }
      const prompt = row.q.normalize('NFKC')
      assert(!ids.has(row.id), row.id)
      assert(!prompts.has(prompt), row.q)
      ids.add(row.id)
      prompts.add(prompt)
      assert([...row.q].length <= 29 && row.q.endsWith('？'), row.id)
      assert.notEqual(row.correct.normalize('NFKC'), row.wrong.normalize('NFKC'), row.id)
      for (const sign of [row.correct, row.wrong]) assert([...sign].length <= 7, row.id)
    }
  }
})

test('choice order and random boundaries place the correct answer on either sign', () => {
  for (const pool of bank) {
    for (const [roll, index] of [
      [0, 0],
      [1 - Number.EPSILON, pool.length - 1],
    ]) {
      for (const [coin, side] of [
        [0.49999, -1],
        [0.5, 1],
      ]) {
        const sequence = [roll, coin]
        const question = choose(pool, [], () => sequence.shift())
        const row = pool[index]
        assert.equal(question.id, row.id)
        assert.equal(question.right, side)
        assert.deepEqual(question.options, side === -1 ? [row.correct, row.wrong] : [row.wrong, row.correct])
        assert(!('options' in row) && !('right' in row), 'drawing should leave the bank unchanged')
      }
    }
  }
})

test('repeat journeys avoid recent questions and can restart an exhausted pool', () => {
  let seed = 413
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  const recent = []
  for (let run = 0; run < 100; run++) {
    const draw = bank.map((pool) => choose(pool, recent, random).id)
    assert.equal(new Set(draw).size, zones.length)
    assert(draw.every((id) => !recent.includes(id)))
    recent.push(...draw)
    if (recent.length > 120) recent.splice(0, zones.length)
  }
  for (const pool of bank) {
    const all = pool.map((row) => row.id)
    assert.equal(choose(pool, all.slice(1), random).id, all[0])
    assert(all.includes(choose(pool, all, random).id))
  }
})

const start = 12345.25
for (const [mode, practice, duration] of [
  ['normal', false, 10000],
  ['practice', true, 15000],
]) {
  const end = start + duration
  const fresh = (side = 1) =>
    new Round(
      choose(bank[2], [], () => (side === 1 ? 0.75 : 0.25)),
      2,
      start,
      practice,
    )
  test(`${mode}: switch lanes within [start, end) and lock only once`, () => {
    for (const side of [-1, 1]) {
      const round = fresh(side)
      assert.equal(round.zone, 2)
      assert.equal(round.end, end)
      assert.equal(round.side, 0)
      assert(!round.select(side, start - 0.001))
      assert(!round.lock(start - 0.001))
      for (const invalid of [0, 2, -2, '1', null]) assert(!round.select(invalid, start))
      assert(!round.lock(start))
      assert(round.select(-side, start))
      assert(round.select(side, end - 0.001))
      assert(!round.select(-side, end))
      assert(round.lock(end))
      assert(!round.select(-side, end - 0.001))
      assert(!round.lock(end + 1000))
      assert(round.ok && round.locked)
      assert.equal(round.side, side)
      assert.equal(round.points, 1000)
      assert.equal(round.at, end)
    }
  })

  test(`${mode}: invalid timestamps cannot create a choice, lock a round or poison the score`, () => {
    const round = fresh()
    const invalidTimes = [NaN, Infinity, -Infinity, undefined, String(start)]
    for (const time of invalidTimes) assert(!round.select(-1, time))
    assert.equal(round.side, 0)
    assert(round.select(1, start))
    for (const time of invalidTimes) assert(!round.lock(time))
    assert(!round.locked)
    assert(round.lock(start + 100))
    assert.equal(round.points, 1000 + (duration - 100) / 10)
  })

  test(`${mode}: late frames retain a timely choice, while no choice times out`, () => {
    for (const lag of [0, 0.001, 60000]) {
      for (const side of [-1, 0, 1]) {
        const round = fresh()
        if (side) assert(round.select(side, end - 1))
        else assert(!round.lock(end - 0.001))
        assert(!round.select(1, end + lag))
        assert(round.lock(end + lag))
        assert.equal(round.at, end)
        assert.equal(round.ok, side === 1)
        assert.equal(round.points, side === 1 ? 1000 : 0)
        assert(!round.lock(end + lag + 1))
      }
    }
  })

  test(`${mode}: score uses remaining whole centiseconds at confirmation, not first selection`, () => {
    for (const remaining of [duration, 10, 9.999, 0.001]) {
      for (const correct of [true, false]) {
        const round = fresh(-1)
        assert(round.select(correct ? -1 : 1, start))
        assert(round.lock(end - remaining))
        assert.equal(round.at, end - remaining)
        assert.equal(round.points, correct ? 1000 + Math.floor(remaining / 10) : 0)
        assert.equal(round.ok, correct)
      }
    }
  })

  test(`${mode}: distance accelerates up to the switch without overshooting`, () => {
    const round = fresh()
    assert.equal(round.distance(start - 5000), 6)
    assert.equal(round.distance(start), 6)
    let speed = 0
    for (let n = 1; n <= 100; n++) {
      const t = start + (duration * n) / 100
      const step = round.distance(t) - round.distance(t - duration / 100)
      assert(step > speed)
      speed = step
    }
    assert.equal(round.distance(end), fork)
    assert.equal(round.distance(end + 5000), fork)
  })
}

test('all rails share an approach, split symmetrically and level out beyond the gates', () => {
  for (const zone of zones.keys()) {
    for (let d = -12; d <= fork; d += 0.5) {
      const centre = line(d, 0, zone)
      for (const side of [-1, 1]) {
        const pos = sample(d, side, zone)
        near(pos.x, centre.x)
        near(pos.y, centre.y)
        assert.equal(pos.d, d)
        assert(Number.isFinite(pos.pitch) && Number.isFinite(pos.yaw))
      }
    }
    for (const side of [-1, 1]) {
      const split = sample(fork, side, zone)
      for (const value of [split.x, split.y, split.yaw, split.pitch]) near(value, 0, 0.005)
      const crest = sample(fork + 11.5, side, zone)
      near(crest.x, side * 3.5)
      near(crest.y, 0.52)
      near(crest.pitch, 0)
      assert(crest.yaw * side < 0)
      const exit = sample(fork + 30, side, zone)
      near(exit.x, side * 7)
      for (const value of [exit.y, exit.yaw, exit.pitch]) near(value, 0)
    }
    let previousX = 0
    for (let d = fork + 0.5; d <= fork + 23; d += 0.5) {
      const left = sample(d, -1, zone)
      const right = sample(d, 1, zone)
      assert(right.x > previousX)
      previousX = right.x
      near(left.x, -right.x)
      near(left.y, right.y)
      near(left.yaw, -right.yaw)
      near(left.pitch, right.pitch)
    }
  }
})
