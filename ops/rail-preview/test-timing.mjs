// Use the unpacked preview so import paths and timings are the shipped ones.
// node ops/rail-preview/test-timing.mjs /tmp/portal/dev/treasure-rail/
import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const file = (name) => pathToFileURL(path.resolve(process.argv[2], name))
const { scorePlayer } = await import(file('score.js'))
const { boardTime, tuning, panelTime } = await import(file('ride.mjs'))

class Source {
  constructor(clock) {
    this.clock = clock
  }
  connect(target) {
    return target
  }
  start(at, offset) {
    assert(at >= this.clock.currentTime && offset >= 0)
    this.when = at
    this.offset = offset
  }
  stop(at) {
    assert(at >= this.clock.currentTime)
    this.end = at
  }
}

function rig() {
  const sources = []
  const begins = 100.125
  const ctx = {
    currentTime: begins,
    createBufferSource() {
      const node = new Source(this)
      sources.push(node)
      return node
    },
    createGain() {
      const at = (v, t) => assert(Number.isFinite(v) && t >= this.currentTime)
      return {
        connect: (target) => target,
        gain: {
          value: 1,
          cancelScheduledValues: (t) => at(0, t),
          setValueAtTime: at,
          setTargetAtTime: at,
          linearRampToValueAtTime: at,
        },
      }
    },
  }
  const score = scorePlayer(ctx, {})
  const play = (t, phase, stage, age, side = 1, available = true) => {
    ctx.currentTime = begins + t
    score({ time: t, phase, stage, side, age }, {}, 0.7, available ? {} : null)
  }
  return { sources, begins, play }
}

const results = []
for (let stage = 0; stage < 5; stage++) {
  let min = 1, max = 0, worst = 0, count = 0
  // Full game and practice have different lead-ins. Add one lock exactly
  // at timeout to the left and right answers for each legal millisecond.
  for (const full of [true, false]) {
    const intro = full && stage === 0
    const lead = !full ? 0 : intro ? tuning.intro : tuning.correct + tuning.transition
    const ready = lead + tuning.run + boardTime(stage)
    for (let ms = 0; ms <= 10000; ms++) {
      for (const side of ms === 10000 ? [0] : [1, -1]) {
        const { sources, begins, play } = rig()
        if (intro) play(0, 'INTRO', 0, 0)
        else if (full) play(0, 'CORRECT', stage - 1, 0)
        play(lead, 'RUNNING', stage, 0)
        const lock = ready + ms / 1000
        const delay = (ms % 41) / 1000
        play(lock + delay, 'ANSWER_LOCKED', stage, delay, side)
        const verdict = lock + panelTime(side) + tuning.suspense + (stage === 4 ? tuning.crossing : 0)
        play(verdict - 0.08, stage === 4 ? 'CROSSING' : 'SUSPENSE', stage,
          (stage === 4 ? tuning.crossing : tuning.suspense) - 0.08, side)
        assert.equal(sources.length, 2)
        const [tune, close] = sources
        const hit = close.when - close.offset + 8.68
        assert.equal(tune.end, close.end)
        const gap = verdict + begins - tune.end
        assert(gap > 0.14999 && gap < 0.34001)
        assert(tune.end - hit > 0.44 && tune.end - hit < 0.64)
        const length = tune.loopEnd - tune.loopStart
        const beat = length / Math.round(length / 0.353)
        const elapsed = close.when + 0.095 - (tune.when - tune.offset + tune.loopStart + 0.074)
        const drift = Math.abs(elapsed - Math.round(elapsed / beat) * beat)
        assert(drift < 1e-6)
        min = Math.min(min, gap)
        max = Math.max(max, gap)
        worst = Math.max(worst, drift)
        count++
      }
    }
  }
  results.push({ stage, count, min, max, worst })
}

// A cold start can be later than the intended crossfade. The ending
// must seek to the right instant or stay silent, never restart a bar.
for (let stage = 0; stage < 5; stage++) {
  const phase = stage === 4 ? 'CROSSING' : 'SUSPENSE'
  const duration = stage === 4 ? tuning.crossing : tuning.suspense
  for (const left of [0.001, 0.21, 0.35, 0.36, 0.9, 1, 1.2, 1.62, 2.6, 4.1]) {
    for (const cold of [true, false]) {
      const { sources, begins, play } = rig()
      if (!cold) play(0, 'RUNNING', stage, 0)
      const at = 20 - left
      play(at, phase, stage, duration - left)
      play(at, phase, stage, duration - left)
      if (cold && left < 1) {
        assert.equal(sources.length, 0)
        continue
      }
      assert(sources.length > 0 && sources.length <= 2)
      const [body, close] = sources
      assert(body.end >= begins + at && body.end <= begins + 20)
      if (left > 1.2) assert(close)
      if (close) {
        assert(close.offset > 0 && close.offset < 8.68)
        assert.equal(close.end, body.end)
      }
    }
  }
}

for (const t of [0.002, 2.4, 3.11, 5.075, 8.95, 9.24]) {
  const { sources, begins, play } = rig()
  play(0, 'INTRO', 0, 0)
  play(t, 'RUNNING', 0, 0)
  play(t + 0.4, 'RUNNING', 0, 0.4)
  assert.equal(sources.length, 2)
  assert(sources[0].end < begins + t + 0.041)
  assert.equal(sources[1].offset, sources[1].loopStart)
  assert.equal(sources[1].when, begins + t)
}
console.log(JSON.stringify(results))
