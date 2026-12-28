import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { decide, optimalFuture } from '../src/cpu.ts'
import { averageRolls, bestKeeps, handIndex, hands, start, values } from '../src/odds.ts'
import { commit, create, roll, scores, toggle, totals, validate } from '../src/rules.ts'
import type { Game, Card } from '../src/rules.ts'

test('all combinations are indexed and fair ordered probabilities survive compression', () => {
  assert.equal(start, 210)
  assert.equal(hands.length - start, 252)
  hands.forEach((hand, i) => assert.equal(handIndex(hand.slice().reverse()), i))
  const ev = new Float64Array(hands.length)
  for (let i = 0; i < values.length; i++) ev[i + start] = values[i][11] / 50
  averageRolls(ev)
  assert.ok(Math.abs(ev[0] - 6 / 7776) < 1e-12)
  assert.equal(ev[handIndex([2, 3])], 0)
  assert.equal(ev[handIndex([2, 2, 2, 2])], 1 / 6)
  bestKeeps(ev)
  assert.equal(ev[handIndex([6, 5, 5, 5, 5])], 1 / 6)
  assert.equal(ev[handIndex([6, 6, 6, 6, 6])], 1)
})

test('continuation table, one-row exact values and bonus thresholds', () => {
  assert.equal(optimalFuture(0, 0), 35)
  assert.equal(optimalFuture(0, 1), 0)
  assert.equal(optimalFuture(4095, 63), 191.77)
  // Sixes alone, hold all sixes for two rerolls.
  const p = 1 - (5 / 6) ** 3
  assert.ok(Math.abs(optimalFuture(32, 31) - 30 * p) <= 0.005)
  assert.ok(Math.abs(optimalFuture(32, 1) - (30 * p + 35 * (1 - (1 - p) ** 5))) <= 0.005)
  assert.equal(optimalFuture(32, 1), optimalFuture(32, 6))
  // Choice alone. Per die hold 4+ on roll 2 and 5+ on roll 1.
  assert.ok(Math.abs(optimalFuture(64, 1) - (5 * (4 * 4.25 + 11)) / 6) <= 0.005)
  for (let mask = 0; mask < 4096; mask++)
    for (let need = 1; need < 64; need++) {
      const v = optimalFuture(mask, need)
      assert.ok(v <= optimalFuture(mask, need - 1) && v >= 0 && v <= 325)
    }
})

test('legal choices on all 252 hands at every level with 1–3 rolls', () => {
  const game = create(['CPU'])
  for (const dice of hands.slice(start)) {
    let g = game
    for (let turn = 1; turn <= 3; turn++) {
      g = roll(g, dice)
      const before = JSON.stringify(g)
      for (let level = 0; level <= 3; level++) {
        const d = decide(g, level, () => 0.5)
        if (d.category === null) {
          assert.ok(turn < 3)
          assert.equal(d.held.length, 5)
          assert.ok(!d.held.every(Boolean))
        } else {
          assert.ok(validate(commit(g, d.category)))
        }
        assert.equal(JSON.stringify(g), before)
      }
    }
  }
})

test('choose a straight, pursue a yacht, save a valuable row and take the bonus', () => {
  const cpu = create(['CPU'])
  for (let level = 1; level < 4; level++) {
    assert.deepEqual(decide(roll(cpu, [1, 2, 6, 3, 4]), level).held, [true, true, false, true, true])
    assert.equal(decide(roll(cpu, [6, 2, 4, 5, 3]), level).category, 10)
    assert.deepEqual(decide(roll(cpu, [5, 5, 6, 5, 5]), level).held, [true, true, false, true, true])
    assert.equal(decide(roll(cpu, [1, 1, 1, 1, 1]), level).category, 11)
  }
  // Current Choice would score 16, but two threes lock in 35 instead.
  const card: Card = [3, 6, null, 16, 15, 18, null, 0, 0, 0, 0, 0]
  let g = { ...cpu, round: 11, players: [{ ...cpu.players[0], card }] }
  for (let i = 0; i < 3; i++) g = roll(g, [1, 3, 6, 3, 3])
  assert.ok(scores(g.dice)[6] > scores(g.dice)[2])
  assert.equal(decide(g, 3).category, 2)
})

test('last player protects a win but takes a risk when trailing', () => {
  const game = create(['First', 'Second'])
  const mine = [0, 0, 0, 0, 0, 0, null, 0, 0, 0, 0, 0]
  const theirs = [0, 0, 0, 0, 0, 0, 17, 0, 0, 0, 0, 0]
  const final: Game = {
    ...game,
    turn: 1,
    round: 12,
    players: [
      { ...game.players[0], card: theirs },
      { ...game.players[1], card: mine },
    ],
  }
  const g = roll(final, [3, 3, 4, 4, 4])
  assert.equal(decide(g, 3).category, 6)
  const chase = structuredClone(g)
  chase.players[0].card[6] = 25
  assert.equal(decide(chase, 3).category, null)
  assert.ok(decide(chase, 3).held.some((held) => !held))
})

function generator(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

test('four CPU profiles play complete legal games using the same pre-generated fair trials', (t) => {
  const games = Number(process.env.CPU_GAMES ?? 32)
  const averages = []
  for (let level = 0; level < 4; level++) {
    const dice = generator(1542)
    const random = generator(3402)
    let sum = 0
    let decisions = 0
    const start = performance.now()
    for (let i = 0; i < games; i++) {
      let g = create(['P'])
      while (!g.over) {
        const trials = Array.from({ length: 3 }, () =>
          Array.from({ length: 5 }, () => Math.floor(dice() * 6) + 1),
        )
        do {
          g = roll(
            g,
            trials[g.rolls].filter((_, n) => !g.held[n]),
          )
          const d = decide(g, level, random)
          decisions++
          if (d.category !== null) {
            g = commit(g, d.category)
            break
          }
          d.held.forEach((held, n) => {
            if (g.held[n] !== held) g = toggle(g, n)
          })
        } while (g.rolls > 0)
      }
      sum += totals(g.players[0].card).total
    }
    averages.push(sum / games)
    const averageMs = (performance.now() - start) / decisions
    t.diagnostic(JSON.stringify({ level, games, averageScore: sum / games, decisions, averageMs }))
  }
  assert.ok(averages[3] > averages[0])
})
