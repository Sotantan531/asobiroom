import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { commit, create, roll, scores, toggle, totals, validate, winners } from '../src/rules.ts'

const range = [1, 2, 3, 4, 5, 6]
const yacht = [6, 6, 6, 6, 6]
const kinds = [0, 0, 0, 0, 0, 0]

// Independent oracle using sorted slots, substring search and presence tests.
function oracle(dice: number[]): number[] {
  const [a, b, c, d, e] = [...dice].sort()
  const unique = [...new Set(dice)].sort().join('')
  const sum = a + b + c + d + e
  return [
    ...range.map((i) => dice.filter((face) => face === i).length * i),
    sum,
    a === d || b === e ? sum : 0,
    a === b && d === e && (c === a || c === e) ? sum : 0,
    /1234|2345|3456/.test(unique) ? 15 : 0,
    /12345|23456/.test(unique) ? 30 : 0,
    a === e ? 50 : 0,
  ]
}

test('all 7,776 ordered rolls × 12 categories', () => {
  let tested = 0
  const empty = create(['P1'])
  for (const a of range)
    for (const b of range)
      for (const c of range)
        for (const d of range)
          for (const e of range) {
            const dice = [a, b, c, d, e]
            Object.freeze(dice)
            const expected = oracle(dice)
            assert.deepEqual(scores(dice), expected)
            for (let i = 0; i < 6; i++) if (expected[i + 6]) kinds[i]++
            const g = roll(empty, dice)
            for (let i = 0; i < 12; i++) {
              const card = commit(g, i).players[0].card
              assert.equal(card[i], expected[i])
              assert.equal(totals(card).total, expected[i])
            }
            tested++
          }
  assert.equal(tested, 7776)
  assert.deepEqual(kinds, [7776, 156, 306, 1200, 240, 6])
})

test('overlapping categories, repeated straights and maximum card', () => {
  assert.deepEqual(scores(yacht), [0, 0, 0, 0, 0, 30, 30, 30, 30, 0, 0, 50])
  assert.deepEqual(scores([5, 3, 4, 2, 6]).slice(9), [15, 30, 0])
  assert.deepEqual(scores([3, 4, 4, 5, 6]).slice(9), [15, 0, 0])
  assert.deepEqual(scores([1, 2, 4, 5, 6]).slice(9), [0, 0, 0])
  assert.deepEqual(totals([5, 10, 15, 20, 25, 30, 30, 30, 30, 15, 30, 50]), {
    upper: 105,
    bonus: 35,
    lower: 185,
    total: 325,
  })
})

test('62, 63, 64 and subsequent commits and save/reload cannot duplicate the bonus', () => {
  for (const target of [62, 63, 64]) {
    let game = create(['P1'])
    for (const i of range) {
      const count = i === 1 ? target - 60 : 3
      const rollFaces = Array.from({ length: 5 }, (_, j) => (j < count ? i : i === 1 ? 2 : 1))
      game = commit(roll(game, rollFaces), i - 1)
    }
    const bonus = target < 63 ? 0 : 35
    for (let i = 0; i < 2; i++) {
      game = JSON.parse(JSON.stringify(game))
      assert.deepEqual(totals(game.players[0].card), {
        upper: target,
        bonus,
        lower: i * 30,
        total: target + bonus + i * 30,
      })
      game = commit(roll(game, yacht), 6 + i)
    }
  }
})

test('one to four seats, exact rounds, simultaneous winners and end guards', () => {
  for (let seats = 1; seats <= 4; seats++) {
    let game = create(range.slice(0, seats).map(String))
    assert.deepEqual(winners(game), [])
    for (let i = 0; i < 12; i++)
      for (let seat = 0; seat < seats; seat++) {
        assert.equal(game.turn, seat)
        assert.equal(game.round, i + 1)
        assert.equal(game.over, false)
        assert.deepEqual(game.held, Array(5).fill(false))
        game = commit(roll(game, yacht), i)
        assert.ok(validate(game))
      }
    assert.equal(game.over, true)
    assert.deepEqual(
      winners(game),
      Array.from({ length: seats }, (_, i) => i),
    )
    assert.throws(() => roll(game, yacht))
    assert.throws(() => commit(game, 11))
    assert.throws(() => toggle(game, 0))
  }
  let final = create(['Low', 'High', 'Middle'])
  for (let i = 0; i < 12; i++)
    for (const face of [1, 6, 3]) final = commit(roll(final, Array(5).fill(face)), i)
  assert.deepEqual(winners(final), [1])
})

test('order, held-only rolls, third roll, immutable transitions, zero and duplicate score', () => {
  const a = create(['A'])
  assert.throws(() => commit(a, 0))
  assert.throws(() => toggle(a, 0))
  assert.throws(() => roll(a, [1, 2, 3, 4]))
  const b = roll(a, [5, 1, 3, 2, 6])
  let all = b
  for (let i = 0; i < 5; i++) all = toggle(all, i)
  assert.throws(() => roll(all, []))
  assert.throws(() => roll(all, yacht))
  const c = toggle(toggle(all, 3), 1)
  assert.throws(() => roll(c, [3]))
  const d = roll(c, [6, 4])
  assert.deepEqual(d.dice, [5, 6, 3, 4, 6])
  const e = roll(toggle(d, 0), [6, 6, 6])
  assert.deepEqual(e.dice, [6, 6, 3, 6, 6])
  assert.throws(() => roll(e, [6, 6, 6]))
  assert.throws(() => toggle(e, 0))
  const f = commit(e, 11)
  assert.equal(f.players[0].card[11], 0)
  assert.throws(() => commit(roll(f, yacht), 11))
  assert.equal(commit(d, 9).players[0].card[9], 15)
  assert.deepEqual(roll(b, yacht).dice, yacht)
  assert.deepEqual(a, create(['A']))
  assert.deepEqual(b.dice, [5, 1, 3, 2, 6])
  assert.deepEqual(b.held, Array(5).fill(false))
  assert.equal(e.players[0].card[11], null)
})

test('invalid input, impossible saves, yacht count independent of score', () => {
  for (const names of [[], [' '], ['1', '2', '3', '4', '5']]) assert.throws(() => create(names))
  const a = create(['Name'])
  const b = roll(roll(a, yacht), yacht)
  const c = commit(b, 8)
  assert.equal(c.players[0].yachts, 2)
  assert.equal(commit(roll(c, yacht), 11).players[0].yachts, 3)
  for (const bad of [
    Array(5),
    [1, 1, 1, 1, 0],
    [7, 2, 3, 4, 5],
    [1, 1, 1, 1, NaN],
    [1, 2, 3, 4, 5.2],
    [1, 2, 3, 4, 5, 6],
  ]) {
    assert.throws(() => scores(bad))
    assert.throws(() => roll(a, bad))
  }
  for (const invalid of [-1, NaN, 1.2, 12]) {
    assert.throws(() => toggle(b, invalid))
    assert.throws(() => commit(b, invalid))
  }
  for (const patch of [
    { round: 0 },
    { over: true },
    { held: Array(5).fill(true) },
    { rolls: 4 },
    { turn: 1 },
    { players: [null] },
    { players: Array(1) },
    { players: [{ ...a.players[0], yachts: 1 }] },
    { players: c.players },
  ])
    assert.equal(validate({ ...a, ...patch }), false)
  for (const [index, value] of [
    [0, 6],
    [2, 4],
    [6, 0],
    [8, 29],
    [11, 49],
  ]) {
    const copy = structuredClone(c)
    copy.players[0].card.fill(null)
    copy.players[0].card[index] = value
    assert.equal(validate(copy), false)
    assert.throws(() => totals(copy.players[0].card))
  }
})
