import assert from 'node:assert/strict'
import test from 'node:test'
import {
  Run,
  STEP,
  LIMIT,
  LENGTH,
  dishes,
  riceTypes,
  plateTypes,
  speed,
  plan,
} from '../../ore-sushi/rules.js'
import { stream } from '../../ore-sushi/course.js'
import { signals } from '../../ore-sushi/highlights.js'

const seedAt = (i) => Math.imul(i, 0x9e3779b9) >>> 0
const orders = dishes.length * riceTypes.length * plateTypes.length
const ms = (t) => Math.round(t * 1000)

test('the first pursuit opens on lap four, twelve seconds sooner, without speeding up the first five laps', () => {
  for (const fish of dishes.keys()) {
    let now = 0,
      prior = 0
    for (let lap = 0; lap < 5; lap++) {
      const pace = speed(lap, fish)
      const rows = plan(lap, fish, 13)
      if (lap === 3) {
        assert(now >= 38.29 && now < 40.3)
        const start = now + (rows.find((e) => e.boss).contact - 3 * LENGTH) / pace
        assert(start > 44.4 && start < 46.6)
        const old = plan(4, fish, 13, false, false, false, 5)
        const was = now + LENGTH / pace + (old.find((e) => e.boss).contact - 4 * LENGTH) / speed(4, fish)
        assert(was > 56 && was < 59 && was - start > 11.8)
      } else assert(!rows.some((e) => e.boss))
      prior += LENGTH / speed(lap, fish, false, true)
      now += LENGTH / pace
    }
    assert(now >= 62 && now < 65 && now / prior < 0.6)
  }
})

test('give each forced reversal or turn after landing a full second through lap five, including seams and second grabs', () => {
  // Salmon is the fastest topping. Parts have no effect on belt speed.
  const fastest = 0
  const shortest = Array(5).fill(Infinity)
  let turns = 0
  for (let i = 1; i <= 4096; i++) {
    const seed = seedAt(i)
    let before,
      release = 0,
      start = 0
    for (let lap = 0; lap < 5; lap++) {
      const pace = speed(lap, fastest)
      assert(dishes.every((_, fish) => speed(lap, fish) <= pace))
      for (const e of plan(lap, fastest, seed)) {
        if (e.plate || (e.pair && e.side < 0)) continue
        const contact = start + (e.contact - lap * LENGTH) / pace
        if (!e.pair && before && (before.pair || e.side !== before.side)) {
          const gap = Math.min(contact - release, e.warning)
          assert(gap >= 1, JSON.stringify({ seed, lap, prior: before.move, current: e.move, gap }))
          shortest[lap] = Math.min(shortest[lap], gap)
          turns++
        }
        release = contact + (e.retry ? 0.196 / pace : 0)
        before = e
      }
      start += LENGTH / pace
    }
  }
  assert(shortest.every(Number.isFinite))
  console.log({ routes: 4096, turns, shortestMs: shortest.map(ms) })
})

test('turning back from the rail responds immediately and still moves through the centre', () => {
  const times = [[], []]
  for (const fish of dishes.keys())
    for (const rice of riceTypes.keys())
      for (const plate of plateTypes.keys()) {
        const turn = (previous) => {
          const run = new Run(fish, undefined, 13, false, rice, plate, false, previous)
          // Compare the same later-lap physics in isolation, with tutorial assist off.
          run.laps = 1
          run.events = []
          run.x = LIMIT
          while (run.x >= -0.075 && run.ticks < 60) {
            const last = run.x
            run.step(1)
            assert(run.x < last && last - run.x < 0.016)
          }
          assert(run.x < -0.075)
          return run.ticks * STEP
        }
        const old = turn(true),
          current = turn(false)
        assert(current <= 0.28 && current < old * 0.85)
        times[0].push(old)
        times[1].push(current)
        const run = new Run(fish, undefined, 13, false, rice, plate)
        for (let i = 0; i < 8; i++) run.step(1)
        assert(run.x < 0 && run.x > -LIMIT && run.vx < 0)
        // The new press brakes an ongoing turn. A release alone must not
        // cause an automatic change of direction or a snap to the rail.
        const x = run.x
        run.step(2)
        assert(run.vx > 0 && run.x > x && run.x < 0)
        for (let i = 0; i < 5; i++) run.step(2)
        const v = run.vx
        run.step(0)
        assert(run.vx > 0 && run.vx < v)
      }
  const range = (t) => [ms(Math.min(...t)), ms(Math.max(...t))]
  console.log({
    orders,
    beforeMs: range(times[0]),
    afterMs: range(times[1]),
    salmonMs: times.map((t) => ms(t[0])),
  })
})

test('steer 500–650 ms after the red wave without a preview or route information, all orders', () => {
  // No hints, sparks, future moves or player position. Simulate a late
  // change of thumb direction separately from a tap on the jump button.
  // Input and observation share a refresh rate, with a different phase
  // every run. Leave the actual clock, hits, laps and bonus logic intact.
  let runs = 0
  const completions = []
  for (let i = 0; i < orders * 6; i++) {
    const seed = seedAt(i + 1)
    const fish = i % dishes.length,
      rice = Math.floor(i / dishes.length) % riceTypes.length,
      plate = Math.floor(i / (dishes.length * riceTypes.length)) % plateTypes.length
    const run = new Run(fish, undefined, seed, false, rice, plate)
    const draw = stream(seed, i)
    const interval = [6, 4, 2][Math.floor(i / orders) % 3]
    const phase = (i + Math.floor(i / orders)) % interval
    const wait = (base, range) => Math.round((base + range * draw()) / 1000 / STEP)
    let held = 0,
      seen = '',
      bright = false,
      turn,
      jump
    while (!run.caught && run.laps < 5) {
      if (run.ticks % interval === phase) {
        const { red, closing } = signals(run)
        if (red !== seen || (red === '両側' && bright && !closing)) {
          seen = red
          turn = run.ticks + wait(500, 150)
          jump = undefined
        }
        bright = closing
        held = 0
        if (red === '両側') {
          if (closing && jump === undefined) jump = run.ticks + wait(200, 220)
          if (run.ticks >= jump) {
            held = 4
            jump = Infinity
          }
        } else if (red && run.ticks >= turn) held = red === '左' ? 2 : 1
      }
      run.step(held)
      held &= 3
    }
    const message = JSON.stringify({
      fish,
      rice,
      plate,
      seed,
      phase,
      interval,
      lap: run.laps,
      caught: run.caught?.move,
      hits: run.hits,
    })
    assert.equal(run.laps, 5, message)
    assert.equal(run.hits, 0, message)
    assert.equal(run.bosses, 1)
    assert.equal(run.avoids, 66)
    completions.push(run.ticks * STEP)
    runs++
  }
  console.log({
    runs,
    rates: [20, 30, 60],
    finishMs: [ms(Math.min(...completions)), ms(Math.max(...completions))],
  })
})

test('a side plate interrupts the combo once and leaves room to recover before the dog’s second grab', () => {
  for (const fish of dishes.keys())
    for (const rice of riceTypes.keys())
      for (const plate of plateTypes.keys()) {
        let bump
        const run = new Run(
          fish,
          (name) => {
            if (name === 'bump') {
              assert.equal(bump, undefined)
              assert.equal(run.combo, 0)
              bump = run.ticks
            }
          },
          1,
          false,
          rice,
          plate,
        )
        // Deliberately overstay on the old rail, then switch 100 ms after
        // the hit. Keep steering past both contacts of this dog's double tap.
        while (!run.caught && run.avoids < 2) run.step(bump && run.ticks - bump >= 12 ? 2 : 1)
        assert.equal(run.hits, 1)
        assert.equal(run.combo, 1)
        assert.equal(run.avoids, 2)
        assert(run.events.some((e) => e.move === 'dog' && e.done && e.missed))
        assert(run.x > 0 && !run.caught)
      }
})
