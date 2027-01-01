import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, HAND_HEIGHT, dishes, nextSeed, plan, isPet } from '../../ore-sushi/rules.js'
import { handCues, prompt, Highlights } from '../../ore-sushi/highlights.js'
import { verify } from './ranks.mjs'

const seedAt = (n) => nextSeed(0, Math.imul(n, 0x9e3779b9) >>> 0)
const first = (r) => r.events.find((e) => !e.done && !e.plate)

test('the visitor replaces just one existing reach on lap one and never changes the route or hides a pet', () => {
  let left = 0,
    early = 0
  const seats = new Set()
  for (let i = 1; i <= 4096; i++) {
    const seed = seedAt(i)
    const course = plan(0, i % 6, seed)
    const original = plan(0, i % 6, seed, true)
    assert.equal(course.length, original.length)
    const spot = course.findIndex((e) => e.move === 'alien')
    assert(spot >= 0)
    const visitor = course[spot]
    const seat = visitor.seat.index % 30
    seats.add(seat)
    assert(!visitor.pair && !visitor.retry)
    assert.equal(visitor.warning, original[spot].warning + 0.12)
    assert(course.filter(isPet).every((e) => Math.abs(e.d - visitor.d) > 1.5))
    if (seat < 11) early++
    if (visitor.side < 0) left++
    course[spot] = {
      ...visitor,
      move: original[spot].move,
      person: original[spot].person,
      warning: original[spot].warning,
    }
    assert.deepEqual(course, original)
  }
  assert(left > 1600 && left < 2500 && early > 2500 && early < 3700 && seats.size >= 6)
  console.log({ routes: 4096, left, right: 4096 - left, early, seats: [...seats] })
})

test('the old jump-only tactic fails on every opening while side steering works in mid-air', () => {
  let attempts = 0
  for (const fish of dishes.keys())
    for (let i = 1; i <= 64; i++) {
      const seed = seedAt(i)
      const old = new Run(fish, undefined, seed, true)
      while (!old.caught && !old.laps) {
        const eta = old.eta(first(old))
        old.step(eta <= 0.23 && eta > 0.21 && !old.y ? 4 : 0)
      }
      assert.equal(old.laps, 1)
      const r = new Run(fish, undefined, seed)
      const e = first(r)
      while (!r.caught) r.step(r.eta(e) <= 0.23 && !r.y ? 4 : 0)
      assert.equal(r.caught, e)
      assert(!r.avoids && !r.combo && !r.points && r.y > HAND_HEIGHT)
      const recovered = new Run(fish, undefined, seed)
      const m = first(recovered)
      let airborne
      while (!recovered.caught && !m.done) {
        let key = 0
        if (!airborne && recovered.eta(m) < 0.36) {
          assert.equal(handCues(recovered).current, m)
          assert(prompt(recovered, m).includes(m.side > 0 ? '左へ' : '右へ'))
          airborne = recovered.ticks
          key = 4
        }
        if (airborne && recovered.ticks >= airborne + 18) {
          assert(recovered.y > HAND_HEIGHT)
          key = m.side > 0 ? 1 : 2
        }
        recovered.step(key)
      }
      assert(m.done && !recovered.caught && recovered.y > HAND_HEIGHT)
      assert.equal(recovered.avoids, 1)
      attempts++
    }
  console.log({ attempts, oldLapClears: attempts, newLapClears: 0, recoveries: attempts })
})

test('staying low cannot slip through a pair on either rail or at the centre', () => {
  for (const fish of dishes.keys())
    for (const input of [0, 1, 2]) {
      const r = new Run(fish, undefined, seedAt(1 + fish))
      while (!r.caught && r.laps === 0) {
        const e = first(r)
        if (!e.pair) r.step(e.side > 0 ? 1 : 2)
        else r.step(input === 0 ? (Math.abs(r.x) < 0.01 ? 0 : r.x > 0 ? 1 : 2) : input)
      }
      assert(r.caught?.pair && r.y === 0 && r.doubles === 0)
      assert.equal(r.avoids, 4)
      if (input === 0) assert(Math.abs(r.x) < 0.02)
      else assert.equal(r.x, input === 1 ? -0.15 : 0.15)
    }
})

test('lateral points are independent of height and the exact airborne capture replays for every dish and guest', () => {
  const visitors = new Set()
  let runs = 0
  for (const fish of dishes.keys()) {
    for (const seed of [1, 2, 4, 6, 13]) {
      const total = plan(0, fish, seed).filter((e) => !e.plate && !e.pair).length
      for (let n = 0; n < total; n++) {
        const keys = [],
          clip = new Highlights()
        const r = new Run(fish, undefined, seed)
        const target = r.events.filter((e) => !e.plate && !e.pair)[n]
        let held = 0,
          leapt = false
        while (!r.caught && r.laps === 0) {
          const { current: e } = handCues(r)
          let key = 0
          if (e) {
            const eta = r.eta(e)
            if (e.pair) {
              if (!r.y && eta < 0.28) key = 4
            } else if (e === target) {
              key = e.side > 0 ? 2 : 1
              if (!leapt && eta < 0.28) {
                key |= 4
                leapt = true
              }
            } else key = e.side > 0 ? 1 : 2
          }
          if (held !== key) keys.push(r.ticks * 8 + key)
          held = key & 3
          clip.add(r, key)
          r.step(key)
        }
        assert(
          r.caught === target && r.y > HAND_HEIGHT,
          JSON.stringify({ fish, seed, n, got: r.caught?.move, y: r.y }),
        )
        visitors.add(target.move)
        const movie = clip.replay(r, () => {})
        movie.advance(movie.duration)
        for (const replay of [movie.run, verify(fish, r.ticks, keys, r.score, seed)]) {
          assert.equal(replay.caught.move, target.move)
          assert.equal(replay.caught.seat, target.seat)
          for (const field of ['score', 'points', 'ticks', 'x', 'y', 'distance', 'avoids', 'maxCombo'])
            assert.equal(replay[field], r[field])
        }
        runs++
      }
    }
  }
  for (const key of ['hand', 'quick', 'kid', 'student', 'cat', 'dog', 'alien']) assert(visitors.has(key))
  for (const steerAt of [287, 316, 317, 318, 319]) {
    const trials = [true, false].map((jump) => {
      const r = new Run(0)
      while (!r.caught && !r.avoids) r.step((r.ticks >= steerAt ? 1 : 0) | (jump && r.ticks === 295 ? 4 : 0))
      assert.equal(r.y > HAND_HEIGHT, jump)
      return [!!r.caught, r.score, r.points, r.perfects, r.combo]
    })
    assert.deepEqual(...trials)
  }
  console.log({ runs, visitors: [...visitors] })
})
