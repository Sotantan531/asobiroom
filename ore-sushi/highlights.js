import { STEP } from './rules.js'

// The next guest can start reaching before the current guest has missed.
// Show that direction as soon as its own wind-up starts. Simultaneous
// hands share one jump prompt, and a student's retry stays in slot one.
export function handCues(run) {
  let current
  for (let i = run.cursor; i < run.events.length; i++) {
    const e = run.events[i]
    if (e.plate || e.done) continue
    if (!e.warned) break
    if (!current) current = e
    else if (e.d !== current.d) return { current, next: e }
  }
  return { current }
}

export function dodgeDirection(hand) {
  return hand.pair ? 'ジャンプ' : hand.side > 0 ? '◀ 左へ' : '右へ ▶'
}

// A simultaneous pincer awards one dodge per guest. The HUD and the saved
// movie have one caption each, so display the sum for that physics step.
export function bonusCue() {
  let previous, tick, points
  return (run, name, value) => {
    const pair = previous === run && tick === run.ticks
    previous = run
    tick = run.ticks
    points = pair ? points + value : value
    const tag = pair ? 'ダブル！ ' : name === 'close' ? 'ギリギリ！ ' : ''
    const chain = run.combo > 1 ? run.combo + ' コンボ ' : ''
    return tag + chain + '+' + points
  }
}

// A bounded local action log, independent of score uploads. Two alternating
// checkpoints cover the last eight seconds even when a run spans hours.
// Keep seat objects shared with the world so that the animated guest and
// the scorer still refer to the same seat when a checkpoint is restored.
const span = Math.round(8 / STEP)
const copyRun = (run) =>
  Object.assign(Object.create(Object.getPrototypeOf(run)), run, {
    events: run.events.map((e) => ({ ...e })),
    emit() {},
  })

export class Highlights {
  frames = new Uint8Array(2 * span)
  checkpoints = []
  add(run, input) {
    const index = run.ticks % this.frames.length
    if (index % span === 0) this.checkpoints[index / span] = copyRun(run)
    this.frames[index] = input
  }
  replay(last, emit) {
    const start = Math.max(0, last.ticks - span)
    const run = copyRun(this.checkpoints[Math.floor(start / span) % 2])
    const until = (tick) => {
      while (!run.caught && run.ticks < tick && run.ticks < last.ticks)
        run.step(this.frames[run.ticks % this.frames.length])
    }
    until(start)
    run.emit = emit
    const duration = (last.ticks - start) * STEP
    return {
      run,
      duration,
      advance(seconds) {
        until(start + Math.floor(seconds / STEP + 1e-6))
      },
    }
  }
}
