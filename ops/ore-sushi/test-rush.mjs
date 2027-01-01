import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Vector3 } from '../../billiards/vendor/three.module.min.js'
import {
  Run,
  dishes,
  seats,
  plan,
  speed,
  HAND_HEIGHT,
  LENGTH,
  STEP,
  R,
  guestName,
} from '../../ore-sushi/rules.js'
import { prompt, handCues, crowdCue, Highlights, bonusCue } from '../../ore-sushi/highlights.js'
import { approach } from '../../ore-sushi/motion.js'
import { verify } from './ranks.mjs'

const hands = (lap, fish = 0) => plan(lap, fish).filter((e) => !e.plate)
test('a directional introduction, a quick reversal and a jump by ten seconds for every dish', () => {
  for (const fish of dishes.keys()) {
    const events = plan(0, fish),
      attacks = hands(0, fish),
      v = speed(0, fish)
    const times = attacks.map((e) => e.contact / v)
    assert.equal(attacks.length, 16)
    assert.deepEqual(
      attacks.slice(0, 6).map((e) => e.side),
      [1, -1, 1, -1, 1, -1],
    )
    assert(times[0] >= 2.6 && times[0] < 3)
    assert(times[1] > 4.8 && times[1] < 6)
    assert(times[2] > 6 && times[3] - times[2] > 0.74 && times[3] - times[2] < 0.88)
    assert(times[4] >= 9 && times[4] < 10 && times[4] === times[5] && attacks[4].pair)
    assert(attacks[6].retry && attacks[6].move === 'student')
    assert(times[6] > 11 && times[7] < 14.1)
    const big = events.find((e) => e.big)
    assert(big && big.d / v > 15 && big.d / v < 18)
    assert(times.filter((t) => t > 19).length >= 5)
    assert(LENGTH / v >= 23 && LENGTH / v <= 26)
    const run = new Run(fish)
    while (!run.caught) run.step(0)
    assert.equal(run.caught.seat.index, 33)
    assert.equal(run.hits, 0)
    assert(run.ticks * STEP - times[0] < STEP)
  }
})

test('every trick is anchored to an available guest, with safe spacing across lap boundaries', () => {
  for (const fish of dishes.keys()) {
    const list = Array.from({ length: 60 }, (_, lap) => hands(lap, fish))
    const has = (lap, key) => list[lap].some((e) => e.move === key)
    for (const key of ['feint', 'choice', 'chase']) assert(has(1, key) && !has(0, key))
    for (const key of ['family', 'steal']) assert(has(2, key) && !has(1, key))
    for (const key of ['eater', 'staff']) assert(has(3, key) && !has(2, key))
    let last
    for (const [lap, attacks] of list.entries()) {
      const occupied = new Set(),
        v = speed(lap, fish)
      if (lap >= 1) assert(attacks.length >= 20)
      if (lap >= 9) assert(attacks.filter((e) => e.pair).length >= 12)
      for (const e of attacks) {
        assert(!occupied.has(e.seat))
        occupied.add(e.seat)
        assert.equal(e.seat, seats[e.seat.index])
        assert.equal(e.d, lap * LENGTH + e.seat.d)
        assert(e.warning >= 1.04 && guestName(e))
        if (e.signal) {
          assert.equal(e.move, 'family')
          assert.equal(e.signal.index, e.seat.index - 1)
          assert(!occupied.has(e.signal))
          occupied.add(e.signal)
        }
        if (e.move === 'steal') {
          assert.equal(last.side, -e.side)
          assert(!last.pair && !last.retry)
          assert((e.contact - last.contact) / v < 0.86)
        }
        if (last && e.d !== last.d) {
          const gap = (e.contact - last.d - (last.retry ? 0.098 : 0)) / v
          assert(gap > (last.pair || e.pair ? 0.95 : 0.54), JSON.stringify({ lap, fish, gap }))
        }
        last = e
      }
    }
  }
})

test('feint withdraws, choice changes from a real serving, chase tracks, and only the pinch closes', () => {
  const steal = hands(2).find((e) => e.move === 'steal')
  const progress = [-0.06, 0, 0.5, 1].map((f) => {
    const distance = steal.d - ((1 - f) * LENGTH) / 30
    return approach(
      { distance, laps: 2, x: 0, y: 0 },
      steal,
      (steal.d - distance) / speed(2, 0),
      new Vector3(),
    ).reach
  })
  assert.equal(progress[0], progress[1])
  assert(progress[0] < 0.4 && progress[2] > 0.6 && progress[3] === 1)
  const choice = plan(1, 0).find((e) => e.move === 'choice')
  const alternative = plan(1, 0).find((e) => e.plate && Math.abs(e.d - choice.d - 0.235) < 1e-5)
  assert(alternative.stalled && alternative.x * choice.side > 0)
  for (const e of hands(1).filter((e) => ['feint', 'choice', 'chase'].includes(e.move))) {
    const run = { x: 0, y: 0, laps: 1 }
    const target = new Vector3()
    const sample = (sec) => {
      run.distance = e.contact - speed(1, 0) * sec
      return { ...approach(run, e, sec, target), x: target.x, y: target.y, z: target.z }
    }
    if (e.move === 'feint') {
      assert(sample(0.95).reach > 0.7 && sample(0.5).reach < 0.1)
      assert(sample(0.95).grip < 0.5 && sample(0.5).grip < 0.05)
    }
    if (e.move === 'choice') {
      const hover = sample(0.9)
      assert(hover.reach > 0.75 && Math.abs(hover.z + 0.235) < 1e-5 && hover.y > 0.09)
    }
    const contact = sample(0)
    assert.equal(contact.grip, 1)
    assert.equal(contact.reach, 1)
    assert(Math.abs(contact.x - R) < 1e-6)
    assert(Math.abs(contact.z - (e.retry ? 0.098 : 0)) < 1e-6)
    if (e.move === 'chase') {
      assert(e.follow < e.threshold)
      e.missed = true
      e.contact = e.d + 0.098
      run.x = -e.side * 0.15
      assert(Math.abs(sample(0).x - R - e.follow) < 1e-6)
    }
  }
})
// Use actual controls at the first pinch to distinguish grounded, moving
// and airborne margins as well as the failure boundary. Continue to capture
// by releasing the keys, and replay using both real verification paths.
function edge(start, input, stop = 0) {
  const cues = [],
    keys = [],
    clip = new Highlights()
  const run = new Run(0, (name, value) => cues.push({ t: run.ticks, name, value }))
  let prev = 0,
    at
  while (!run.caught && run.ticks < 1500) {
    let k = run.ticks >= start && (!stop || run.ticks < stop) ? input : 0
    if (k === 4 && run.ticks !== start) k = 0
    if (k !== prev) keys.push(run.ticks * 8 + k)
    prev = k & 3
    clip.add(run, k)
    run.step(k)
    if (run.avoids === 1 && !at)
      at = { x: run.x, y: run.y, focus: run.focus, t: run.ticks, voice: crowdCue(run, handCues(run).current) }
  }
  const check = verify(0, run.ticks, keys, run.score)
  assert(check && check.perfects === run.perfects)
  assert.equal(verify(0, run.ticks, keys, run.score + 1), null)
  const replay = clip.replay(run, () => {})
  replay.advance(8)
  for (const name of ['ticks', 'score', 'focus', 'perfectAt', 'perfects', 'avoids', 'clock'])
    assert.equal(run[name], replay.run[name])
  return { run, at, cues }
}

test('one 120 Hz step separates a miss, an ultra-close escape and a regular close escape', () => {
  const fail = edge(319, 1)
  assert.equal(fail.run.avoids, 0)
  assert.equal(fail.run.points, 0)
  for (const [tick, points] of [
    [317, 300],
    [318, 300],
    [316, 150],
    [287, 50],
  ]) {
    const { run, at, cues } = edge(tick, 1)
    assert.equal(run.points, points)
    assert.equal(run.avoids, 1)
    assert.equal(run.perfects, Number(points === 300))
    assert.equal(run.closes, Number(points === 150))
    assert.equal(cues.filter((e) => ['perfect', 'avoid', 'close'].includes(e.name)).length, 1)
    if (points === 300) {
      assert.equal(at.voice.text, 'あっ！')
      assert.equal(at.focus, 0.26)
      assert(run.ticks * STEP - run.clock > 0.09 && run.ticks * STEP - run.clock < 0.12)
    }
  }
  const stopped = edge(238, 1, 247)
  assert.equal(stopped.run.points, 150)
  assert.equal(stopped.run.perfects, 0)
  const high = edge(300, 4)
  assert.equal(high.run.points, 0)
  assert(high.run.caught && high.run.y > HAND_HEIGHT * 3)
  const low = edge(324, 4)
  assert.equal(low.run.points, 0)
  assert(low.run.y > HAND_HEIGHT && low.run.y <= HAND_HEIGHT + 0.013)
  assert.equal(edge(325, 4).run.avoids, 0)
})

function opening(jump) {
  const cue = bonusCue()
  const bonus = []
  let pings = 0
  const run = new Run(0, (name, value) => {
    if (name === 'leap') {
      pings++
      assert(prompt(run, handCues(run).current).startsWith('今だ'))
    }
    if (name === 'warning' && value.retry) assert(prompt(run, value).includes('2回'))
    if (['avoid', 'perfect', 'close', 'pair'].includes(name)) bonus.push([name, value, cue(run, name, value)])
  })
  let jumped = false
  while (!run.caught && run.avoids < 7) {
    const { current } = handCues(run)
    let k = 0
    if (current?.pair) {
      if (!jumped && jump && prompt(run, current).startsWith('今だ')) {
        jumped = true
        k = 4
      }
    } else if (current) k = current.side === 1 ? 1 : 2
    run.step(k)
  }
  return { run, bonus, pings }
}

test('only a successful two-hand jump grants 200 plus combo once; a second pinch pays once too', () => {
  const lost = opening(false)
  assert(lost.run.caught.pair && lost.run.avoids === 4 && !lost.run.doubles)
  assert.equal(lost.bonus.length, 4)
  const win = opening(true)
  assert.equal(win.pings, 1)
  assert.equal(lost.pings, 1)
  assert(!win.run.caught && win.run.doubles === 1 && win.run.combo === 7)
  assert.equal(win.bonus.length, 6)
  assert.deepEqual(win.bonus[4], ['pair', 220, 'ダブル！ 6 コンボ +220'])
  assert.equal(win.bonus[5][1], 80)
  assert.equal(win.run.points, 530)
})
test('lap dialogue is transient and never overrides directions, a perfect reaction takes priority', () => {
  const q = new Run(0)
  const lines = new Set()
  for (const lap of [1, 2, 3, 4, 9, 10]) {
    q.laps = lap
    q.ticks = q.lapStart + 50
    const line = crowdCue(q)
    assert(line.alpha > 0 && line.text)
    lines.add(line.text)
    q.ticks += 260
    assert(!crowdCue(q))
  }
  assert.equal(lines.size, 6)
  q.perfectAt = q.ticks
  assert.equal(crowdCue(q).text, 'あっ！')
  q.caught = hands(0)[0]
  assert(!crowdCue(q))
})
