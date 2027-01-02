// Installed as ./score.js only by the authenticated preview packer.
import { chute, panelTime, tuning } from './ride.mjs'

// Edited take, in seconds. A phrase can have a one-time pickup before
// its first complete bar. Never loop the descent or a previous question.
// The last column marks the downbeat in the separate closing take.
const parts = [
  { start: 6.8637, loop: 6.8637, end: 29.4237, close: 5.82 },
  { start: 29.4237, loop: 29.4237, end: 51.9597, close: 5.12 },
  { start: 51.9597, loop: 52.6577, end: 63.9517, close: 4.42 },
  { start: 63.9517, loop: 69.6877, end: 81.0677, close: 3.71 },
  { start: 81.0677, loop: 86.6747, end: 97.9947, close: 0.17 },
]
const launch = chute.start - 0.494
const impact = 8.68
const release = 0.54
const lead = 0.095

// Loop overlaps are printed into the master before encoding. All five
// questions share a single decoded mono buffer, including on a retry.
export function prepareScore(buffer) {
  if (Math.abs(buffer.duration - 98.15) > 0.1) throw Error('Mismatched preview score')
}

function partFor({ phase, stage }) {
  switch (phase) {
    case 'INTRO':
    case 'RUNNING':
    case 'QUESTION_INTRO':
    case 'ANSWERING':
    case 'ANSWER_LOCKED':
    case 'SUSPENSE':
    case 'CROSSING':
      return stage
    case 'CORRECT':
    case 'TRANSITION':
      return stage < 4 ? stage + 1 : -1
    default:
      return -1
  }
}

// Both routes must sound identical until the verdict. The fourth drop
// has no score, even on a successful recovery. Only the bridge gets extra time.
function countdown({ phase, stage, side, age }) {
  const bridge = stage === 4 ? tuning.crossing : 0
  if (phase === 'ANSWER_LOCKED') return panelTime(side) + tuning.suspense + bridge - age
  if (phase === 'SUSPENSE') return tuning.suspense + bridge - age
  if (phase === 'CROSSING') return bridge - age
  return null
}

// The recording's pulse varies slightly between edits. Re-anchor on
// each measured phrase so an extra loop doesn't drift off the beat.
function beatNear(cue, time) {
  const { start, loop, end } = parts[cue.part]
  const playhead = time - cue.zero
  // A cold load may place the notional handoff before playback began.
  // The first two questions go straight into a loop and have no pickup.
  const pickup = start < loop && playhead < loop
  const length = pickup ? loop - start : end - loop
  const anchor = cue.zero + (pickup ? start : loop) + 0.074
  const beat = length / Math.max(1, Math.round(length / 0.353))
  return anchor + Math.round((time - anchor) / beat) * beat
}

function closePhrase(cue, now, left) {
  if (left < 0.36) {
    // The tab stalled across the turn and most of the straight. No time
    // to start the closing hits. Silence the body before the result.
    cue.stop = now + Math.min(0.035, Math.max(0, left))
    cue.envelope.gain.setValueAtTime(1, now)
    cue.envelope.gain.linearRampToValueAtTime(0, cue.stop)
    cue.source.stop(cue.stop)
    return
  }
  const duration = impact - parts[cue.part].close
  const verdict = now + left
  const cut = beatNear(cue, verdict - duration - release - 0.24)
  cue.accent = cut + duration
  cue.rollAt = cut - lead
  // Vary the reverb tail a little when necessary to keep 150–340 ms
  // clear. Neither the pulse nor the gameplay clock is time-stretched.
  cue.stop = Math.max(verdict - 0.34, Math.min(verdict - 0.15, cue.accent + release))
  cue.verdict = verdict
  const gain = cue.envelope.gain
  // Leave space for the brake and wood creaks. Lift the last five hits,
  // then keep the real room decay short of the answer. The same envelope
  // closes the main phrase if the second request is still in flight.
  const peak = 1.68 + cue.part * 0.083
  gain.setValueAtTime(1, Math.max(now, cue.accent - 2.78))
  if (now < cue.accent - 1.45) gain.linearRampToValueAtTime(1.18, cue.accent - 1.45)
  if (now < cue.accent - 0.36) gain.linearRampToValueAtTime(peak * 0.88, cue.accent - 0.36)
  if (now < cue.accent + 0.04) gain.linearRampToValueAtTime(peak, cue.accent + 0.04)
  if (now < cue.accent + 0.15) gain.setValueAtTime(peak, cue.accent + 0.15)
  gain.linearRampToValueAtTime(0, cue.stop)
  cue.source.stop(cue.stop)
}

function joinEnding(ctx, cue, buffer, now) {
  const when = Math.max(cue.rollAt, now)
  const offset = impact - (cue.accent - when)
  const fade = when === cue.rollAt ? lead * 2 : 0.075
  const level = 0.6 + cue.part * 0.017
  // The strings in the pickup share the rail squeal's upper register.
  // Bring that passage forward, then let the recorded brass take over.
  const pickup = level * (1.15 + 0.035 * cue.part)
  const early = when + fade < cue.accent - 1.42
  const entrance = early ? pickup : level
  const ending = ctx.createBufferSource()
  const mix = ctx.createGain()
  ending.buffer = buffer
  // Cross at the drum transient. If the ending arrived late, seek into
  // it by exactly the delay and shorten the crossfade, never the last beat.
  const from = cue.body.gain
  const to = mix.gain
  from.setValueAtTime(1, when)
  to.setValueAtTime(0, when)
  from.linearRampToValueAtTime(Math.SQRT1_2, when + fade / 2)
  to.linearRampToValueAtTime(entrance * Math.SQRT1_2, when + fade / 2)
  from.linearRampToValueAtTime(0, when + fade)
  to.linearRampToValueAtTime(entrance, when + fade)
  if (early && cue.part === 4) {
    const bridge = cue.verdict - tuning.crossing
    if (when + fade < bridge) to.setValueAtTime(pickup, bridge)
    if (when + fade < bridge + 0.7) to.linearRampToValueAtTime(0.21, bridge + 0.7)
  } else if (when + fade < cue.accent - 2.1) {
    to.setValueAtTime(pickup, cue.accent - 2.1)
  }
  if (early) to.linearRampToValueAtTime(level, cue.accent - 1.42)
  ending.connect(mix).connect(cue.envelope)
  ending.onended = () => {
    ending.disconnect()
    mix.disconnect()
  }
  ending.start(when, offset)
  ending.stop(cue.stop)
  cue.ending = ending
}

function startPart(ctx, bus, buffer, frame, part, now) {
  const intro = frame.phase === 'INTRO'
  const delay = intro ? launch - frame.age : 0
  const when = now + Math.max(0, delay)
  const offset = intro ? Math.max(0, -delay) : parts[part].start
  const source = ctx.createBufferSource()
  const mix = ctx.createGain()
  const body = ctx.createGain()
  const envelope = ctx.createGain()
  source.buffer = buffer
  source.loop = true
  source.loopStart = parts[part].loop
  source.loopEnd = parts[part].end
  mix.gain.value = 0
  source.connect(mix).connect(body).connect(envelope).connect(bus)
  source.onended = () => {
    source.disconnect()
    mix.disconnect()
    body.disconnect()
    envelope.disconnect()
  }
  source.start(when, offset)
  const until = intro ? frame.time - frame.age + tuning.intro : null
  return { part, source, mix, body, envelope, until, when, zero: when - offset, stop: Infinity }
}

function retire(cue, now) {
  if (cue.stop <= now) return
  const gain = cue.envelope.gain
  const level = gain.value
  gain.cancelScheduledValues(now)
  gain.setValueAtTime(level, now)
  gain.setTargetAtTime(0, now, 0.006)
  const end = Math.min(cue.stop, now + 0.04)
  cue.source.stop(cue.when > now ? now : end)
  cue.ending?.stop(cue.rollAt > now ? now : end)
}

export function scorePlayer(ctx, bus) {
  let cue
  return (frame, buffer, volume, roll) => {
    const part = partFor(frame)
    const now = ctx.currentTime
    // A normal exit keeps the drop and first question sample-contiguous.
    // A skip, even before the scheduled start, jumps to the question pickup.
    const skipped = frame.phase === 'RUNNING' && frame.time - frame.age + 0.001 < cue?.until
    if (cue && (cue.part !== part || skipped)) {
      retire(cue, now)
      cue = null
    }
    if (part < 0 || !buffer) return
    const left = countdown(frame)
    if (!cue) {
      if (left !== null && left < 1) return
      cue = startPart(ctx, bus, buffer, frame, part, now)
    }
    if (cue.stop <= now) return
    if (left !== null && cue.stop === Infinity) closePhrase(cue, now, left)
    if (roll && !cue.ending && cue.accent > now + 0.35) joinEnding(ctx, cue, roll, now)
    const level = frame.phase === 'SUSPENSE' ? volume * 1.16 : volume
    if (cue.volume !== level) {
      cue.mix.gain.setTargetAtTime(level, now, cue.volume === undefined ? 0.012 : 0.072)
      cue.volume = level
    }
  }
}
