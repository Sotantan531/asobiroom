import { strict as assert } from 'node:assert'
import test from 'node:test'
import {
  dishes,
  Run,
  plan,
  nextSeed,
  validSeed,
  STEP,
  speed,
  isPet,
  guestName,
} from '../../ore-sushi/rules.js'
import {
  handCues,
  prompt,
  dodgeDirection,
  soundCue,
  captureLine,
  Highlights,
} from '../../ore-sushi/highlights.js'
import { verify } from './ranks.mjs'

const attacks = (seed, fish = 0, lap = 0) => plan(lap, fish, seed).filter((e) => !e.plate)
const phrase = (list) =>
  list
    .slice(0, 4)
    .map((e) => e.side)
    .join()
const sample = (i) => Math.imul(i, 0x9e3779b9) >>> 0

test('retries change the first four directions without changing a live or saved course', () => {
  const phrases = new Set(),
    times = new Set(),
    seconds = new Set(),
    animals = new Set()
  let previous
  for (let i = 1; i <= 256; i++) {
    const route = sample(i)
    const list = attacks(route)
    assert.deepEqual(list, attacks(route))
    phrases.add(phrase(list))
    times.add(Math.round(list[0].contact / speed(0, 0) / STEP))
    seconds.add(list[1].seat.index % 30)
    animals.add(list.find(isPet).move)
    const seed = nextSeed(previous)
    assert(validSeed(seed))
    if (previous) assert.notEqual(phrase(attacks(seed)), phrase(attacks(previous)))
    previous = seed
  }
  assert.equal(phrases.size, 8)
  assert(times.size >= 28)
  assert.deepEqual(seconds, new Set([5, 6]))
  assert.deepEqual(animals, new Set(['dog', 'cat']))
  assert(!attacks(0).some(isPet))
  assert(validSeed(0xffffffff))
  for (const seed of [0, -2, 0.2, 2 ** 32, NaN, undefined, true, '35']) assert(!validSeed(seed))
})

test('reserve room to turn from the first rail and keep old routes reproducible', () => {
  const tight = 3633419242
  const crowded = attacks(tight)
  const chosen = nextSeed(0, tight)
  assert.equal(crowded[1].move, 'dog')
  assert.notEqual(chosen, tight)
  assert.deepEqual(attacks(tight), crowded)
  for (let i = 1; i <= 1024; i++) {
    const draw = i <= 8 ? i : sample(i)
    const seed = nextSeed(0, draw)
    if (i <= 8) assert.equal(seed, i)
    assert.equal(seed & 7, draw & 7)
    const route = plan(0, 0, seed)
    const first = route.find((e) => !e.plate)
    const dish = route.find((e) => e.plate && e.d > first.contact)
    if (dish.x * first.side < 0) assert(dish.d - first.contact >= 0.81)
  }
})

test('the startup pose primes a visible cat and warning for every dish without a capture', () => {
  for (let fish = 0; fish < dishes.length; fish++) {
    const preview = new Run(fish, undefined, 13)
    for (let i = 0; i < 2 / STEP; i++) preview.step(0)
    const { current } = handCues(preview)
    assert.equal(current?.move, 'cat')
    assert(preview.eta(current) > 0 && preview.eta(current) < current.warning)
    assert.equal(preview.caught, null)
    assert.equal(preview.hits, 0)
  }
})

test('stable difficulty budget, announced double taps, no overlapping seats or unannounced followups', () => {
  let minimum = Infinity,
    paired = Infinity,
    shortest = Infinity,
    longest = 0
  for (let i = 1; i <= 144; i++) {
    const seed = sample(i)
    const fish = (i - 1) % dishes.length
    let prior
    for (let lap = 0; lap < 35; lap++) {
      const all = attacks(seed, fish, lap),
        v = speed(lap, fish)
      const occupied = new Set()
      assert.equal(all.length, attacks(0, fish, lap).length)
      if (!lap) {
        const first = all.slice(0, 4)
        assert.equal(all.length, 16)
        assert.deepEqual(
          all
            .filter(isPet)
            .map((e) => e.move)
            .sort(),
          ['cat', 'dog'],
        )
        assert(
          first.some(
            (e, j) => j > 0 && e.side !== first[j - 1].side && e.contact - first[j - 1].contact < 0.83,
          ),
        )
        const t = first[0].contact / v
        longest = Math.max(longest, t)
        shortest = Math.min(shortest, t)
        assert(t >= 2.6 && t <= 3.12)
        assert.equal(all.filter((e) => e.pair).length, 4)
        assert(all[4].pair && all[4].contact / v < 10)
        assert.equal(all[6].move, 'student')
        assert.equal(plan(lap, fish, seed).filter((e) => e.big).length, 1)
      }
      for (const e of all) {
        assert(!occupied.has(e.seat))
        occupied.add(e.seat)
        if (e.signal) {
          assert(!occupied.has(e.signal))
          occupied.add(e.signal)
        }
        assert(e.warning >= 1.04)
        assert(guestName(e))
        if (isPet(e)) {
          assert(!e.pair)
          assert.equal(e.retry, e.move === 'dog')
          assert(e.warning >= 1.18)
        }
        if (prior) {
          const gap = (e.contact - prior.contact - (prior.retry ? 0.196 : 0)) / v
          if (e.d === prior.d)
            assert(e.pair && prior.pair && prior.side !== e.side && e.contact === prior.contact)
          else if (e.pair || prior.pair) paired = Math.min(paired, gap)
          else minimum = Math.min(minimum, gap)
        }
        prior = e
      }
    }
  }
  console.log({ minimum, paired, shortest, longest })
  assert(minimum > 0.54 && paired > 0.93)
})

// Steer from the actual HUD. For a chosen target miss the single swipe or
// deliberately reverse between the two taps. Prove the same loss from the
// change log, the highlights buffer and the worker's independent verifier.
function capture(seed, fish, move, second = false) {
  let input = 0,
    retryPoints,
    first,
    delay,
    seen,
    alerts = 0
  const clip = new Highlights(),
    keys = []
  const run = new Run(
    fish,
    (name, e) => {
      if (name === 'warning' && e === target) alerts++
    },
    seed,
  )
  const target = run.events.find((e) => e.move === move)
  while (!run.caught && run.ticks < 3600) {
    const { current: e } = handCues(run)
    let k = 0
    if (e) {
      if (e === target) {
        if (!seen) {
          seen = run.ticks
          assert(prompt(run, e).includes({ dog: '犬が2回', cat: '猫', alien: '宇宙人' }[move]))
          assert(prompt(run, e).includes(dodgeDirection(e)))
        }
        if (second && !e.missed) {
          // Hold just beyond the first tap so every dish can get back
          // to the rim for the second one, including the slowest egg.
          k = e.side * run.x > e.threshold - 0.024 ? (e.side > 0 ? 1 : 2) : 0
          retryPoints = run.points
        } else {
          if (second && first === undefined) {
            first = run.ticks
            assert(e.missed)
            assert.equal(retryPoints, run.points)
            assert(prompt(run, e).includes('もう一度'))
          }
          k = e.side > 0 ? 2 : 1
        }
      } else if (e.pair) {
        if (!run.y && run.eta(e) < 0.28) k = 4
      } else k = e.side > 0 ? 1 : 2
    }
    if (input !== k) keys.push(run.ticks * 8 + k)
    input = k & 3
    clip.add(run, k)
    run.step(k)
  }
  assert.equal(run.caught, target)
  assert.equal(!!target.missed, second)
  assert.equal(alerts, 1)
  assert.equal(run.distance, target.contact)
  assert((run.ticks - seen) * STEP > (move === 'alien' ? 0.74 : 1.32))
  if (second) {
    delay = run.ticks - first
    assert(delay > 20 && delay < 28)
    assert.equal(retryPoints, run.points)
  }
  assert.equal(soundCue('warning', target), move)
  assert.equal(soundCue('caught', target), move + 'Catch')
  assert.notEqual(captureLine(target, 0), captureLine(target, 3.25))
  const movie = clip.replay(run, () => {})
  movie.advance(movie.duration)
  const saved = verify(fish, run.ticks, keys, run.score, seed)
  for (const copy of [saved, movie.run]) {
    assert(copy)
    for (const k of ['ticks', 'score', 'avoids', 'laps', 'seed', 'maxCombo', 'distance'])
      assert.equal(copy[k], run[k])
    assert.equal(copy.caught.move, move)
    assert.equal(copy.caught.seat, target.seat)
    assert.equal(!!copy.caught.missed, second)
  }
  assert(!verify(fish, run.ticks, keys, run.score + 1, seed))
}
test('the visitor, both animals, both sides, both dog taps, recorded inputs and reproducible highlights', () => {
  for (const fish of dishes.keys())
    for (const seed of [1, 2, 13, 14]) {
      capture(seed, fish, 'alien')
      capture(seed, fish, 'cat')
      capture(seed, fish, 'dog')
      capture(seed, fish, 'dog', true)
    }
})
