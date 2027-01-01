import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Run, STEP, LENGTH, dishes, nextSeed } from '../../ore-sushi/rules.js'
import { handCues, dodgeDirection, prompt, signals } from '../../ore-sushi/highlights.js'
import { verify } from './ranks.mjs'

test('show only announced directions, group simultaneous hands and retain student retries', () => {
  const first = { d: 3, side: 1, warned: true, missed: true }
  const other = { d: 4, side: -1, pair: true }
  const pair = { d: 4, side: 1, pair: true }
  const run = { cursor: 1, events: [{ d: 2, warned: true, done: true }, first, { plate: true }, other, pair] }
  assert.deepEqual(handCues(run), { current: first })
  other.warned = pair.warned = true
  assert.deepEqual(handCues(run), { current: first, next: other })
  assert.equal(dodgeDirection(first), '◀ 左へ')
  assert.equal(dodgeDirection(other), 'ジャンプ')
  assert.equal(dodgeDirection({ side: -1 }), '右へ ▶')
  first.done = true
  assert.deepEqual(handCues(run), { current: other })
  other.done = pair.done = true
  assert.deepEqual(handCues(run), { current: undefined })
})

test('only lap-one guests light buttons, even across the seam, a retry and a replay', () => {
  const last = { d: LENGTH - 0.4, side: 1, warned: true }
  const first = { d: LENGTH + 0.4, side: -1, warned: true, retry: true }
  const pair = { d: LENGTH + 2.4, pair: true, side: 1, warned: false }
  const run = { cursor: 0, events: [last, first, pair], laps: 0, eta: () => 0.25 }
  let s = signals(run)
  assert(s.banner.includes('◀ 左へ'))
  assert.equal(s.following, '')
  assert.equal(s.glint, '左')
  first.side = 1
  assert.equal(signals(run).glint, '')
  first.side = -1
  last.done = true
  for (const lap of [0, 1, 5, 99]) {
    run.laps = lap
    first.missed = !!lap
    pair.warned = !!lap
    s = signals(run)
    assert.equal(s.red, '左')
    assert.equal(s.glint, lap ? '両側' : '')
    assert.equal(s.banner, '')
    assert.equal(s.following, '')
  }
  first.done = true
  s = signals(run)
  assert.equal(s.red, '両側')
  assert.equal(s.closing, true)
  assert.equal(s.banner, '')
  run.caught = pair
  assert.equal(signals(run).red, '')
  assert.equal(signals(run).glint, '')
  const retry = new Run(0, undefined, 13)
  while (!retry.caught && !signals(retry).red) retry.step(0)
  assert(signals(retry).banner)
})

// Read only the side of the rim arcs, their contraction, and sparks by the
// rail. No object identity, directional banner, timer, future events or
// player position. Preparing a reversal doesn't trigger premature input.
function drive(fish, rate, delay, laps, seed, readPreview = true) {
  const run = new Run(fish, undefined, seed)
  const interval = Math.round(1 / (rate * STEP))
  const reaction = Math.ceil(delay / 1000 / STEP)
  const inputs = []
  let previous = 0,
    input = 0,
    last = '',
    bright = false,
    seen,
    prepared = '',
    since,
    ready,
    jumped
  let shortest = Infinity,
    previews = 0
  while (!run.caught && (readPreview || run.laps < laps)) {
    if (run.ticks % interval === 0) {
      const { red, closing, glint } = signals(run)
      // Two successive pairs keep both sides lit. Each new reach starts
      // wide again before the bright arcs close in on the plate.
      if (red !== last || (red === '両側' && bright && !closing)) {
        if (last) shortest = Math.min(shortest, run.ticks - seen)
        seen = prepared && prepared === red ? since : run.ticks
        ready = undefined
        jumped = false
        last = red
      }
      bright = closing
      if (readPreview && glint !== prepared) {
        prepared = glint
        since = run.ticks
        if (prepared) previews++
      }
      input = 0
      if (red && run.laps < laps) {
        if (red === '両側') {
          if (ready === undefined && closing) ready = run.ticks
          if (ready !== undefined && !jumped && run.ticks - ready >= reaction) {
            input = 4
            jumped = true
          }
        } else if (run.ticks - seen >= reaction) {
          input = red === '右' ? 1 : 2
        }
      }
    }
    if (input !== previous) inputs.push(run.ticks * 8 + input)
    previous = input & 3
    run.step(input)
    input &= 3
  }
  assert.equal(run.laps, laps, JSON.stringify({ fish, rate, delay, lap: run.laps }))
  assert.equal(run.hits, 0, JSON.stringify({ fish, rate, delay, bumps: run.hits }))
  if (!readPreview) {
    assert.equal(previews, 0)
    assert.equal(run.avoids, 16)
    assert.ok(shortest * STEP >= 0.74)
    return
  }
  assert.ok(previews > 10)
  assert.ok(shortest * STEP >= 0.98)
  const saved = verify(fish, run.ticks, inputs, run.score, seed)
  assert.equal(saved?.avoids, run.avoids)
  assert.equal(saved?.laps, run.laps)
  return {
    seed,
    fish: dishes[fish][0],
    rate,
    delay,
    laps: run.laps,
    score: run.score,
    avoids: run.avoids,
    ticks: run.ticks,
    changes: inputs.length,
    contacts: run.hits,
    previews,
    minCueMs: Math.round(shortest * STEP * 1000),
    replayed: true,
  }
}
test('read only the visual warnings with 200 and 400 ms delays at three display cadences and replay', () => {
  const results = []
  for (const delay of [200, 400])
    for (const rate of [30, 60, 120])
      for (let fish = 0; fish < dishes.length; fish++) {
        const seed = Math.imul(results.length + 1, 0x9e3779b9) >>> 0
        results.push(drive(fish, rate, delay, 50, seed))
      }
  const description =
    'Simulated cue refresh in Hz and input delay in ms. Fixed 120 Hz physics without real-time rendering.'
  if (process.argv.includes('--report')) console.log(JSON.stringify({ description, results }))
  console.log({
    checks: results.length,
    laps: results.reduce((s, r) => s + r.laps, 0),
    minCueMs: Math.min(...results.map((r) => r.minCueMs)),
  })
})

test('a first-time player can clear the opening using only the rim waves, including the dog reversal', () => {
  // A tight hand-to-dog sequence used to put the second dish in the
  // player's path if they needed 400 ms to read the main arrow.
  const tight = 3633419242
  assert.notEqual(nextSeed(0, tight), tight)
  const draws = [tight, ...Array.from({ length: 24 }, (_, i) => Math.imul(i + 1, 0x9e3779b9) >>> 0)]
  for (const draw of draws) {
    const seed = nextSeed(0, draw)
    assert.equal(seed & 7, draw & 7)
    for (let fish = 0; fish < dishes.length; fish++) drive(fish, 20, 450, 1, seed, false)
  }
})

// Sweep all alignments of a simulated display with the physics clock. The
// delay includes the time until the game processes the jump, not just the
// instant the player starts touching the screen.
function firstJump(fish, interval, phase, delay) {
  const seed = Math.imul(1 + interval * 36 + phase * 6 + fish, 0x9e3779b9) >>> 0
  const run = new Run(fish, undefined, seed)
  let ready,
    prepared,
    held = 0
  while (!run.caught && !run.doubles && run.ticks * STEP < 11) {
    if (run.ticks % interval === phase) {
      const { current } = handCues(run)
      const direction = current && dodgeDirection(current)
      held = direction === '◀ 左へ' ? 1 : direction === '右へ ▶' ? 2 : 0
      if (direction === 'ジャンプ') {
        prepared ??= run.ticks
        if (prompt(run, current).startsWith('今だ！')) ready ??= run.ticks
      }
    }
    run.step(ready !== undefined && run.ticks === ready + delay ? 4 : held)
  }
  assert(prepared < ready)
  assert.equal(run.hits, 0)
  assert(run.doubles === 1 || run.caught?.pair)
  return run.doubles === 1
}

test('the first jump accepts immediate input and at least 450 ms of delay on every dish', () => {
  let checks = 0,
    shortest = Infinity
  for (const rate of [20, 30, 60, 120]) {
    const interval = Math.round(1 / (rate * STEP))
    for (const fish of dishes.keys()) {
      for (let phase = 0; phase < interval; phase++) {
        let last = -1
        for (let delay = 0; delay <= Math.round(0.55 / STEP); delay++) {
          if (firstJump(fish, interval, phase, delay)) {
            assert.equal(delay, last + 1, JSON.stringify({ rate, fish, phase, last, delay }))
            last = delay
          }
          checks++
        }
        assert(last * STEP >= 0.45, JSON.stringify({ rate, fish, phase, last }))
        shortest = Math.min(shortest, last)
      }
    }
  }
  if (process.argv.includes('--report'))
    console.log({ jumpChecks: checks, acceptedThroughMs: Math.round(shortest * STEP * 1000) })
})
