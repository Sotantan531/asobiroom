import { panelTime, smooth, tuning } from './ride.mjs'

// The original expedition recording is 40 bars at 160 bpm. Start with
// the exposed ostinato and bring the orchestra back in, eight bars per
// question. All parts reuse the same decoded stereo buffer.
const beat = 60 / 160
const partLength = 32 * beat
const entrances = [48, 0, 12, 24, 36]
const pickup = 0.04

// Move the cut into the quiet interval just before each downbeat. At each
// seam blend the last 20 ms with the pickup into *that* part, independent
// of which part precedes it in the recording. Do this once, after decode.
export function prepareScore(buffer) {
  const length = Math.round(buffer.sampleRate * partLength)
  const lead = Math.round(buffer.sampleRate * pickup)
  const overlap = Math.round(0.02 * buffer.sampleRate)
  const n = length * entrances.length
  if (buffer.length < n) throw new Error('Incomplete expedition score')
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel)
    const tail = data.slice(n - lead, n)
    data.copyWithin(lead, 0, n - lead)
    data.set(tail)
    const leads = entrances.map((start) => {
      const end = Math.round(start * buffer.sampleRate) || n
      return data.slice(end - overlap, end)
    })
    for (const [part, start] of entrances.entries()) {
      const end = Math.round(start * buffer.sampleRate) + length
      for (let i = 0; i < overlap; i++) {
        const j = end - overlap + i
        data[j] += (leads[part][i] - data[j]) * smooth(i / overlap)
      }
    }
  }
}

// The drop and the bridge are deliberately blind. The music must not
// reveal which way the rider answered, even when a frame is late.
function countdown({ phase, stage, side, age }) {
  const bridge = stage === 4 ? tuning.crossing : 0
  if (phase === 'ANSWER_LOCKED') return panelTime(side) + tuning.suspense + bridge - age
  if (phase === 'SUSPENSE') return tuning.suspense + bridge - age
  if (phase === 'CROSSING') return bridge - age
  return null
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
      // Launch the next phrase with the stamp. The vault has its own
      // final fanfare, also routed through the player's music slider.
      return stage < 4 ? stage + 1 : -1
    default:
      return -1
  }
}

function closePhrase(cue, now, remaining) {
  // Accent the last playable beat. Let the attack through, close its tail
  // before the next note, then leave a short gap for the reveal. Schedule
  // in audio time so dropped frames cannot play another beat.
  const first = cue.start + pickup - 0.018
  const latest = now + remaining - 0.4
  const accent = first + Math.floor((latest - first) / beat) * beat
  const gain = cue.envelope.gain
  if (accent > now + 0.04) {
    gain.setValueAtTime(1, Math.max(now, accent - 0.13))
    gain.linearRampToValueAtTime(1.32, accent)
    gain.setValueAtTime(1.32, accent + 0.045)
    cue.stop = accent + 0.3
  } else {
    gain.setValueAtTime(1, now)
    cue.stop = now + 0.025
  }
  gain.linearRampToValueAtTime(0, cue.stop)
  cue.source.stop(cue.stop)
}

export function scorePlayer(ctx, bus) {
  let cue
  function retire() {
    if (!cue) return
    const now = ctx.currentTime
    if (cue.stop > now) {
      const gain = cue.envelope.gain
      gain.cancelScheduledValues(now)
      gain.setTargetAtTime(0, now, 0.006)
      cue.source.stop(Math.min(cue.stop, now + 0.04))
    }
    cue = null
  }
  return (frame, buffer, volume) => {
    const part = partFor(frame)
    const now = ctx.currentTime
    if (part !== cue?.part) retire()
    if (part < 0 || !buffer) return
    const left = countdown(frame)
    if (!cue) {
      // A late download during the closing beat waits for a fresh cue.
      if (left !== null && left < 0.8) return
      const source = ctx.createBufferSource()
      const mix = ctx.createGain()
      const envelope = ctx.createGain()
      source.buffer = buffer
      source.loop = true
      source.loopStart = entrances[part]
      source.loopEnd = source.loopStart + partLength
      mix.gain.value = 0
      source.connect(mix).connect(envelope).connect(bus)
      source.onended = () => {
        source.disconnect()
        mix.disconnect()
        envelope.disconnect()
      }
      source.start(now, source.loopStart)
      cue = { part, source, mix, envelope, start: now, stop: Infinity }
    }
    if (cue.stop <= now) return
    if (left !== null && cue.stop === Infinity) closePhrase(cue, now, left)
    if (cue.volume !== volume) {
      cue.mix.gain.setTargetAtTime(volume, now, cue.volume === undefined ? 0.009 : 0.072)
      cue.volume = volume
    }
  }
}
