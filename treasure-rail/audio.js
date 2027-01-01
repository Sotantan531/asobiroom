import { prepareScore, scorePlayer } from './score.js'
import {
  jointSpeed,
  makeCountdown,
  makeEffects,
  makeImpacts,
  makeLoss,
  makeQuizEffects,
  makeGate,
  makeRails,
  makeSnap,
  makeTitle,
  makeTreasury,
} from './sound-fx.js'
import {
  clamp,
  crest,
  cues,
  buzzer,
  finalCue,
  legs,
  mix,
  mouth,
  smooth,
  startCue,
  timberFrames,
  titleCue,
  verdictCue,
  tuning,
  valley,
  launchTime,
  contactTime,
  gameOverAt,
  waterDepth,
} from './ride.mjs'
import { mine, forest, ruins } from './course.js'

const thresholds = [mine, forest, ruins]
// Leave a short lead-in and raise the brake squeal by three semitones.
// The offset is in source seconds, independent of the 3.5 s turn.
const frictionOffset = 0.1
const frictionRate = 2 ** (3 / 12)

// Start and length in descent.mp3, with a quiet margin between takes.
// Two lengths keep the pitch of the whistle in the same register even
// though the longest fall lasts more than twice as long as the shortest.
const dropSounds = {
  longFall: [0.04, 2.06],
  shortFall: [2.16, 1.12],
  waterHit: [3.34, 0.82],
  lavaHit: [4.22, 1.12],
  wallHit: [5.4, 0.86],
  floorHit: [6.32, 0.36],
}

// Shape only the two whistles. A fast attack at the lip gives way to a
// steeper pitch dive as the ground comes up. Both ends of the recording
// stay fixed, so the impact still lands on the exact contact sample.
function shapeFall(buffer, [start, duration]) {
  const head = Math.round(start * buffer.sampleRate)
  const length = Math.round(duration * buffer.sampleRate)
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch)
    const take = data.slice(head, head + length)
    for (let i = 0; i < length - 1; i++) {
      const u = i / (length - 1)
      const pos = i * (1 + 0.21 * (1 - u) * (0.55 + u))
      const j = Math.floor(pos)
      const whistle = mix(take[j], take[j + 1], pos - j)
      data[head + i] = whistle * (1.13 - 0.38 * smooth((u - 0.42) / 0.58))
    }
  }
}

// Offsets inside the recordings, in seconds. Use the same AudioBuffer across
// transitions. Keep one-shot effects off the looping portions of each recording.
const loops = {
  title: ['overture', 0, 10.8, 0.04],
  clatter: ['cavern', 0.13, 2.77, 0.13],
  magma: ['cavern', 3.24, 5.86, 0.15],
  bubbles: ['cavern', 6.46, 9.64, 0.22],
  river: ['forest', 5.61, 9.89, 0.25],
  birds: ['forest', 1.1, 4.83, 0.24],
  flames: ['forest', 10.39, 13.94, 0.2],
  axles: ['steel', 0, 2, 0],
  wind: ['noise', 0, 2, 0],
}

const samples = {
  vent: ['cavern', 21.16, 21.93, 0.61],
  release: ['cavern', 21.16, 23.67, 1.36],
  brake: ['cavern', 21.16, 21.81, 1.52],
  debris: ['cavern', 12.23, 15.69, 0.61],
  stone: ['cavern', 13.4, 15.74, 0.62],
  gate: ['cavern', 15.81, 17.96, 0.85],
  breach: ['cavern', 15.81, 16.46, 0.71],
  splash: ['cavern', 17.99, 18.25, 0.69],
  foam: ['forest', 4.96, 5.2, 0.38],
  spray: ['forest', 4.96, 5.6, 0.31],
  burst: ['cavern', 3.27, 4.31, 0.64],
  wash: ['forest', 5.08, 6.24, 0.34],
  victory: ['overture', 17.92, 25.36, 0.58],
}
const beats = [0.04, 1, 2, 2.88, 3.64, 4.3, 4.9, 5.42]
const bridgeBeats = [0.38, 1.29, 2.03, 2.67, 3.24, 3.74, 4.18]

// The upper chain sweeps from right to left, the lower from left to right.
// Use two different link sizes so their paths are still distinct in mono.
function makeSigns(ctx) {
  const rate = 24000
  const clip = (duration) => ctx.createBuffer(2, Math.round(rate * duration), rate)
  const chain = clip(0.5),
    board = clip(0.29),
    slam = clip(0.36),
    text = clip(0.48),
    parcel = clip(0.51)
  const tau = 2 * Math.PI
  for (let ch = 0; ch < 2; ch++) {
    const origin = chain.getChannelData(1 - ch)
    const destination = chain.getChannelData(ch)
    for (let k = 0; k < 10; k++) {
      const at = 0.042 * k + ch * 0.014 + 0.005 * Math.random()
      const start = Math.round(rate * at)
      const pan = (smooth(at / (cues.board - cues.chain)) * Math.PI) / 2
      const near = Math.cos(pan),
        far = Math.sin(pan)
      const hz = (ch ? 970 : 2030) + 780 * Math.random()
      const strength = 0.051 + (k % 3) * 0.013
      for (let j = 0; j < 0.095 * rate; j++) {
        const t = j / rate
        const ring =
          0.68 * Math.sin(tau * hz * t) +
          0.47 * Math.sin(tau * hz * 1.61 * t) +
          0.36 * Math.sin(tau * 3510 * t)
        const click = (Math.random() * 2 - 1) * 3.5 * Math.exp(-116 * t)
        const hit = strength * (ring * Math.exp(-56 * t) + click)
        origin[start + j] += hit * near
        destination[start + j] += hit * far
      }
    }
    const thud = slam.getChannelData(ch),
      glint = text.getChannelData(ch)
    for (let i = 0; i < thud.length; i++) {
      const t = i / rate
      const wood = Math.sin(tau * 287 * t) + 0.75 * Math.sin(tau * (457 + 12 * ch) * t)
      thud[i] =
        0.36 * Math.sin(tau * (131 - 173 * t) * t) * Math.exp(-18 * t) +
        0.18 * wood * Math.exp(-48 * t) +
        (Math.random() - 0.5) * 0.69 * Math.exp(-99 * t)
    }
    for (let i = 0; i < glint.length; i++) {
      const t = i / rate
      const tone = Math.sin(tau * (714 + 4 * ch) * t) + 0.58 * Math.sin(tau * (1780 + 24 * ch) * t)
      glint[i] =
        0.155 * tone * Math.min(1, t * 450) * Math.exp(-11 * t) +
        0.084 * Math.sin(tau * t * (540 + 4950 * t)) * Math.exp(-24 * t)
    }
    for (const buffer of [board, parcel]) {
      const data = buffer.getChannelData(ch)
      const opposite = buffer.getChannelData(1 - ch)
      let low = 0,
        mid = 0
      for (let i = 0; i < data.length; i++) {
        const t = i / data.length
        const sweep = buffer === board ? 1 - t : t
        low += (Math.random() * 2 - 1 - low) * (0.044 + 0.4 * sweep * sweep)
        mid += (low - mid) * 0.026
        const air = (low - mid) * Math.sin(Math.PI * t) ** 2 * 0.44
        data[i] += air
        opposite[i] += air * (1 - sweep) * 0.7
      }
    }
  }
  return { chain, board, slam, text, parcel }
}

// The loaded planks slip in short pulses. A much higher, longer resonance
// follows each pulse on the tensioned iron straps. Build once per context.
function makeBridge(ctx) {
  const rate = 24000,
    tau = 2 * Math.PI
  function strain(metal) {
    const clip = ctx.createBuffer(2, Math.round(rate * (metal ? 0.854 : 0.732)), rate)
    const left = clip.getChannelData(0),
      right = clip.getChannelData(1)
    let phase = 0,
      slip = 0,
      grain = 0
    for (let i = 0; i < clip.length; i++) {
      const t = i / rate,
        u = i / clip.length
      const noise = 2 * Math.random() - 1
      grain += (noise - grain) * 0.025
      slip += ((metal ? 33 - 15 * u : 60 - 46 * u) * (1 + 2.3 * grain)) / rate
      const bend = Math.sin(Math.PI * u)
      const hz = metal ? 712 + 150 * bend - 90 * u : 266 - 107 * u + 32 * bend
      phase += (tau * (hz + 141 * grain + 13 * Math.sin(52 * t))) / rate
      const scrape = Math.exp(-5.4 * (slip % 1))
      const overtone = Math.sin(phase * (metal ? 2.63 : 1.53))
      const tone = Math.sin(phase) + 0.54 * overtone + 0.26 * Math.sin(phase * 3.05)
      const body = metal ? 0.024 : 0.059
      const value = bend * body * (tone * (0.23 + scrape) + (noise + 7 * grain) * scrape * 1.55)
      left[i] = value * (metal ? 0.54 : 1)
      right[i] = value * (metal ? 1 : 0.59)
    }
    return clip
  }
  const crack = ctx.createBuffer(2, Math.round(rate * 0.39), rate)
  for (let ch = 0; ch < 2; ch++) {
    const wave = crack.getChannelData(ch)
    for (let k = 0; k < 12; k++) {
      const start = Math.round(rate * (0.0014 * k * k + ch * 0.004))
      const strength = 0.29 * Math.exp(-k * 0.15)
      const hz = 163 + Math.random() * 314
      let grit = 0
      for (let j = 0; j < rate * 0.19; j++) {
        const t = j / rate
        grit += (Math.random() * 2 - 1 - grit) * 0.66
        const snap = Math.sin(tau * hz * t) * Math.exp(-59 * t)
        wave[start + j] += strength * (0.78 * snap + 2 * grit * Math.exp(-81 * t))
      }
    }
  }
  return { timber: strain(false), iron: strain(true), crack }
}

// Crossfade each loop's tail into its leading edge at decode time, once.
// Advance the actual loop start past the overlap to keep the seam continuous.
function blendLoops(key, buffer) {
  const rate = buffer.sampleRate
  for (const [name, start, end, overlap] of Object.values(loops)) {
    if (key !== name || !overlap) continue
    const head = Math.round(start * rate)
    const length = Math.round(overlap * rate)
    const tail = Math.round(end * rate) - length
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch)
      for (let i = 0; i < length; i++) {
        const x = smooth(i / length)
        data[tail + i] = data[tail + i] * (1 - x) + data[head + i] * x
      }
    }
  }
}

export function createAudio() {
  const room = globalThis.AsobiRoom
  const tracks = new Map()
  const layers = new Map()
  const shots = new Set()
  const countdown = []
  const controller = new AbortController()
  const { signal } = controller
  let ctx, decoder, music, score, effects, synth, echo, echoSend, dryEffects
  let last = null,
    rubbing = null,
    playedJingle = false,
    background = false
  let lastSwitch = -1

  // Synthesize the landing effects while the renderer awaits its textures.
  // Preparing raw AudioBuffers needs no user gesture or live AudioContext.
  queueMicrotask(() => {
    if (ctx || signal.aborted || !globalThis.AudioBuffer || !room?.output) return
    try {
      tracks.set('titleStrike', makeTitle())
      for (const [key, clip] of Object.entries(makeLoss())) tracks.set(key, clip)
    } catch {
      // Older engines can still create these buffers through the context.
    }
  })

  async function load(key) {
    tracks.set(key, null)
    try {
      const res = await fetch(new URL('./' + key + '.mp3', import.meta.url), { signal })
      if (!res.ok) throw new Error('Recording unavailable')
      const buffer = await decoder.decodeAudioData(await res.arrayBuffer())
      if (signal.aborted) return
      if (key === 'expedition') prepareScore(buffer)
      else if (key === 'descent') {
        shapeFall(buffer, dropSounds.longFall)
        shapeFall(buffer, dropSounds.shortFall)
      } else blendLoops(key, buffer)
      tracks.set(key, buffer)
    } catch {
      // Optional recording failures cannot take down the mechanical or UI bus.
      tracks.delete(key)
    }
  }

  function build() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Context || !room?.output) return
    ctx = new Context({ latencyHint: 'interactive' })
    // Avoid upsampling all the source files to a high-rate system output.
    try {
      decoder = new OfflineAudioContext(2, 1, 32000)
    } catch {
      decoder = ctx
    }
    const master = room.output(ctx)
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -9
    compressor.knee.value = 10
    compressor.ratio.value = 12
    compressor.attack.value = 0.002
    compressor.release.value = 0.17
    compressor.connect(master)
    music = room.output(ctx, 'music', compressor)
    score = scorePlayer(ctx, music)
    effects = room.output(ctx, 'effects', compressor)
    // Keep rail contact and question cues on the SFX bus, clear of the long cave echo.
    dryEffects = effects
    echo = ctx.createDelay(0.36)
    echo.delayTime.value = 0.117
    const damping = ctx.createBiquadFilter()
    damping.frequency.value = 2470
    const feedback = ctx.createGain()
    feedback.gain.value = 0.33
    echoSend = ctx.createGain()
    echoSend.gain.value = 0
    echo.connect(damping).connect(feedback).connect(echo)
    damping.connect(echoSend).connect(effects)
    const dry = ctx.createGain()
    dry.connect(echo)
    dry.connect(effects)
    effects = dry
    const noise = ctx.createBuffer(1, 48000, 24000)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1
    tracks.set('steel', makeRails(ctx))
    tracks.set('snap', makeSnap(ctx))
    tracks.set('stoneLift', makeGate(ctx))
    if (!tracks.has('titleStrike')) tracks.set('titleStrike', makeTitle(ctx))
    for (const [key, clip] of Object.entries({
      ...makeSigns(ctx),
      ...makeQuizEffects(ctx),
      ...makeCountdown(ctx),
      ...makeImpacts(ctx),
      ...makeBridge(ctx),
      ...makeTreasury(ctx),
      ...(tracks.has('gameOver') ? {} : makeLoss(ctx)),
    }))
      tracks.set(key, clip)
    tracks.set('noise', noise)
    synth = makeEffects(ctx, noise, effects)
  }

  function unlock() {
    if (signal.aborted || document.hidden || room?.clock.paused) return
    try {
      if (!ctx) build()
      if (!ctx) return
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
      for (const key of [
        'friction',
        'expedition',
        'roll',
        'overture',
        'cavern',
        'forest',
        'game-over',
        'descent',
      ]) {
        if (!tracks.has(key)) load(key)
      }
    } catch {
      dispose()
    }
  }

  // The shared pause clock already holds registered contexts during a ride.
  // Title/results can lose focus without a gameplay pause.
  function hide() {
    if (!ctx || signal.aborted) return
    background = true
    if (!room.clock.paused) ctx.suspend().catch(() => {})
  }
  function focus() {
    // A blur can suspend the context just before the game's pause handler.
    // Keep ownership of that suspension until the explicit resume gesture.
    if (!ctx || !background || document.hidden || signal.aborted || room.clock.paused) return
    background = false
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
  }
  addEventListener('blur', hide, { signal })
  addEventListener('focus', focus, { signal })
  document.addEventListener('visibilitychange', () => (document.hidden ? hide() : focus()), { signal })
  document.addEventListener('asobi:resume', focus, { signal })

  function endLayer(track, fade) {
    const now = ctx.currentTime
    track.gain.gain.setTargetAtTime(0, now, fade)
    track.source.stop(now + fade * 6)
  }

  function layer(key, volume, speed = 1, filterHz = 0, fade = 0.09) {
    const [file, start, end, overlap] = loops[key]
    const buffer = tracks.get(file)
    if (!buffer) return
    const now = ctx.currentTime
    let track = layers.get(key)
    if (volume <= 0) {
      if (track) {
        endLayer(track, fade)
        layers.delete(key)
      }
      return
    }
    if (!track) {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.loopStart = start + overlap
      source.loopEnd = end || buffer.duration
      source.playbackRate.value = speed
      const gain = ctx.createGain()
      gain.gain.value = 0
      let filter
      if (filterHz) {
        filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = filterHz
        filter.Q.value = 0.57
        source.connect(filter).connect(gain)
      } else source.connect(gain)
      gain.connect(key === 'title' ? music : effects)
      source.onended = () => {
        source.disconnect()
        filter?.disconnect()
        gain.disconnect()
      }
      source.start(now, start)
      track = { source, gain, filter, speed, filterHz }
      layers.set(key, track)
    }
    if (track.volume !== volume) {
      track.gain.gain.setTargetAtTime(volume, now, fade)
      track.volume = volume
    }
    if (Math.abs(track.speed - speed) > 0.003) {
      track.source.playbackRate.setTargetAtTime(speed, now, 0.041)
      track.speed = speed
    }
    if (track.filter && Math.abs(track.filterHz - filterHz) > 14) {
      track.filter.frequency.setTargetAtTime(filterHz, now, 0.035)
      track.filterHz = filterHz
    }
  }

  function startShot(source, gain, when, offset, duration) {
    const shot = { source, gain, when }
    shots.add(shot)
    source.onended = () => {
      shots.delete(shot)
      gain.disconnect()
      source.disconnect()
    }
    source.start(when, offset, duration)
    return shot
  }

  function play(key, side = 0, elapsed = 0) {
    if (!ctx || signal.aborted || background || document.hidden || room.clock.paused) return
    const now = ctx.currentTime
    if (key === 'switch') {
      if (now - lastSwitch < 0.116) return
      lastSwitch = now
    }
    if (!samples[key]) return synth(key, side)
    const [file, start, end, volume] = samples[key]
    const buffer = tracks.get(file)
    if (!buffer) return
    const at = now + Math.max(0, -elapsed)
    const offset = start + Math.max(0, elapsed)
    if (end - offset < 0.17) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + 0.004)
    gain.gain.setTargetAtTime(0, at + end - offset - 0.16, 0.025)
    source.connect(gain).connect(file === 'overture' ? music : effects)
    startShot(source, gain, at, offset, end - offset)
  }

  function foley(name, elapsed = 0, rate = 1, volume = 1, bus = dryEffects, now = ctx.currentTime) {
    const cue = dropSounds[name]
    const buffer = tracks.get(cue ? 'descent' : name)
    if (!buffer) return
    const [start, length] = cue || [0, buffer.duration]
    const offset = Math.max(0, elapsed) * rate
    if (offset >= length) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const gain = ctx.createGain()
    if (offset > 0) {
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(volume, now + 0.006)
    } else gain.gain.value = volume
    source.connect(gain).connect(bus)
    return startShot(source, gain, now + Math.max(0, -elapsed), start + offset, length - offset)
  }

  // Schedule on the pausable audio clock, not by polling the digit. If
  // audio wakes up late, foley skips cues that have already finished.
  function scheduleCountdown({ remaining, buzzerAge = -1 }) {
    const now = ctx.currentTime
    const until = buzzerAge >= 0 ? -buzzerAge : remaining
    function queue(name, elapsed) {
      const shot = foley(name, elapsed, 1, 1, dryEffects, now)
      if (shot) countdown.push(shot)
    }
    for (let n = 5; n > 0; n--) queue('chime', n * tuning.beat - until)
    for (const start of buzzer.starts) queue('buzz', -until - start)
  }

  function stopCountdown() {
    const now = ctx.currentTime
    for (const shot of countdown) {
      if (!shots.delete(shot)) continue
      shot.gain.gain.cancelScheduledValues(now)
      if (shot.when >= now) shot.source.stop(now)
      else endLayer(shot, 0.002)
    }
    countdown.length = 0
  }

  // Use the one-second approach to schedule the turn on the pausable audio
  // clock. A late frame or decode joins the take in progress, never shifts it.
  function railContact({ phase, side, age }) {
    const elapsed = age - tuning.rollIn
    const exit = tuning.arcTime
    if (phase !== 'SUSPENSE' || !side) {
      // Also cancel a pending start if the player abandons this run.
      if (rubbing && ctx.currentTime < rubbing.end) rubbing.source.stop(ctx.currentTime)
      rubbing = null
      return
    }
    // At the straight, leave the release and stop scheduled on the audio
    // clock. The first straight frame can lead the speakers by several ms.
    if (rubbing || elapsed >= exit) return
    const buffer = tracks.get('friction')
    if (!buffer) return
    const offset = Math.max(0, elapsed)
    const start = ctx.currentTime + Math.max(0, -elapsed)
    const source = ctx.createBufferSource()
    rubbing = { source, end: start + exit - offset }
    source.buffer = buffer
    source.playbackRate.value = frictionRate
    const gain = ctx.createGain()
    source.connect(gain).connect(dryEffects)
    const levels = [
      [0, 0],
      [0.11, 0.18],
      [0.44, 0.225],
      // Let the drums take over as the wheels straighten out.
      [1.66, 0.21],
      [exit - 0.32, 0.135],
      [exit, 0],
    ]
    gain.gain.setValueAtTime(0, start)
    for (let i = 1; i < levels.length; i++) {
      const [t, level] = levels[i]
      if (t <= offset) continue
      const [prev, from] = levels[i - 1]
      if (prev < offset && t - offset > 0.015) {
        gain.gain.linearRampToValueAtTime(mix(from, level, (offset - prev) / (t - prev)), start + 0.012)
      }
      gain.gain.linearRampToValueAtTime(level, start + t - offset)
    }
    // The playhead advances at frictionRate, but the exit is in game seconds.
    startShot(source, gain, start, frictionOffset + offset * frictionRate)
    source.stop(rubbing.end)
  }

  function events(frame) {
    const { phase, age, stage, d, side } = frame
    const edge = launchTime(stage)
    const enter = phase !== last?.phase || last?.stage !== stage || age < last.age
    const crossed = (t) => age >= t && (enter || last.age < t)
    if (enter) playedJingle = false
    // Read the audio clock once for both layers. A render quantum can
    // elapse between scheduling the music and the eight letter impacts.
    const verdictTime = phase === 'WRONG' ? ctx.currentTime : 0
    // The brass accent at 0.90 s lands with the last letter at 0.895 s.
    // A late download may join in progress, but only for this verdict.
    if (phase === 'WRONG' && !playedJingle && tracks.get('game-over')) {
      playedJingle = true
      foley('game-over', age - gameOverAt(stage), 1, 1.22, music, verdictTime)
    }
    if (enter) {
      stopCountdown()
      if (
        phase === 'HOME' ||
        phase === 'INTRO' ||
        (phase === 'RUNNING' && ['HOME', 'RESULT', 'INTRO'].includes(last?.phase))
      ) {
        for (const shot of shots) {
          shot.gain.gain.cancelScheduledValues(ctx.currentTime)
          // A queued source could start inside the fade-out window.
          if (shot.when > ctx.currentTime) shot.source.stop(ctx.currentTime)
          else endLayer(shot, 0.03)
        }
      }
      if (phase === 'HOME' && age < titleCue.hit) foley('titleStrike', age - titleCue.appear, 1, 0.66)
      if (phase === 'INTRO' || (phase === 'RUNNING' && !['TRANSITION', 'INTRO'].includes(last?.phase))) {
        play('start')
        if (phase === 'INTRO') {
          foley('chain', age - startCue.lift, 1.04, 0.93, effects)
          foley('snap', age - startCue.snap, 1, 0.91, effects)
          foley('stoneLift', age - startCue.snap, 1, 0.85, effects)
          play('vent', 0, age - startCue.roll)
        } else play('release')
      }
      if (phase === 'QUESTION_INTRO') {
        for (const [name, at] of Object.entries(cues)) {
          if (stage === 4 && name === 'choices') continue
          foley(name, age - at, 1, name === 'choices' ? 0.83 : 1)
        }
        if (stage === 4) {
          foley('parcel', age - cues.choices, 0.61, 0.67)
          foley(frame.ice ? 'snowBurst' : 'timber', age - finalCue.land, 0.87, 0.64)
          foley(frame.ice ? 'snowBurst' : 'lid', age - finalCue.open, 1.02, 1.12)
          foley('choices', age - finalCue.reveal, 1, 0.79)
        }
      }
      if (phase === 'ANSWERING') scheduleCountdown(frame)
      if (phase === 'ANSWER_LOCKED' && side) play('lock', side)
      // Schedule takeoff and touchdown together. Both outcomes of question
      // four already fell in PLUNGE, so its WRONG phase is only resurfacing.
      const dropping = phase === 'PLUNGE' || (phase === 'WRONG' && stage !== 3)
      if (dropping && age < contactTime(stage) + 0.1) {
        const contact = contactTime(stage)
        const flight = contact - edge
        const fall = stage === 4 ? 'shortFall' : 'longFall'
        const impact = age - contact
        foley(fall, age - edge, dropSounds[fall][1] / flight, 1.52)
        if (stage < 2) foley('lavaHit', impact, 1, 1.16)
        else if (frame.ice) foley('frozenFloor', impact, 1, 1.09)
        else if (stage < 4) {
          foley('waterHit', impact, 1, 1.13)
          play('splash', 0, impact)
          if (phase === 'PLUNGE') play('foam', 0, impact)
        } else foley('floorHit', impact)
      }
      if (phase === 'RESCUE') {
        // Steel contact is distinct from a correct answer. Schedule the
        // impact and the rush of escaping water on the same clock as the wall.
        if (age < 0.15) play('connect')
        if (frame.ice) {
          foley('shatter', age, 1, 1.18)
          foley('fracture', age - 0.037, 1.27, 0.52)
        } else {
          const hit = age - tuning.rockHit
          foley('fracture', hit, 1, tracks.get('descent') ? 0.66 : 1)
          foley('wallHit', hit, 1, 1.4)
          play('spray', 0, hit - 0.035)
          play('breach', 0, hit - 0.102)
        }
      }
      if (phase === 'CORRECT') {
        foley('rightBell', age - verdictCue.hit)
        if (stage === 4) {
          play('gate')
          play('victory')
        }
      }
      if (phase === 'WRONG') {
        const impact = age - contactTime(stage)
        foley('gameOver', age - gameOverAt(stage), 1, 0.64, dryEffects, verdictTime)
        // Don't replay the initial skid over the title after a long stall.
        if (stage === 2 && age < edge) {
          play('brake')
          play('stop')
        }
        if (stage < 2) {
          foley('rockslide', age - (edge - 0.2))
          play('burst', 0, impact)
          foley('steam', impact, 1, tracks.get('descent') ? 0.5 : 1)
        } else if (stage < 4) {
          // Stage four has already splashed. On either river, water
          // rushes past the rider as the camera bobs back up.
          const surfacing = stage === 3 ? age : impact - (tuning.plunge - tuning.riverContact)
          if (!frame.ice) {
            play('wash', 0, surfacing)
            foley('surf', surfacing)
          }
        } else {
          foley('crack', age)
          if (!frame.ice) {
            play('stone', 0, impact)
            foley('portcullis', impact + 0.02)
          }
        }
      }
      if (phase === 'TRANSITION') {
        foley('facts', age - verdictCue.bell)
        if (stage === 4) foley('scatter', age - (2.96 - tuning.correct))
      }
      if (phase === 'FINISH') {
        play('open')
        foley('shower', age)
      }
    }
    if (phase === 'INTRO' && !enter) {
      // Strike the joints at the lip and the runout. Never queue missed
      // sounds if the intro is skipped or a frame spans several landmarks.
      const passing = (marker) => last.d < marker && d >= marker && d - marker < 3
      if (passing(mouth)) play('rush')
      if (passing(crest)) play('splice', -1)
      if (passing(valley)) play('splice', 1)
      if (passing(valley + 18)) play('rush')
    }
    if (phase === 'SUSPENSE') {
      // Trigger on the actual switch, not a guessed delay from the panel animation.
      // Only the chosen side affects this sound. Both outcomes travel the same route.
      const { fork, straight } = legs[stage]
      if (side && d >= fork && d < fork + 4 && (enter || last.d < fork)) play('splice', side)
      if (side && d >= straight && d < straight + 4 && (enter || last.d < straight)) play('splice', side)
      if (beats.some((t) => crossed(t) && age - t < 0.14)) play('heart')
    }
    if (phase === 'CROSSING') {
      if (crossed(0.05)) play('vent')
      if (crossed(tuning.easeIn)) play('splice', 1)
      if (bridgeBeats.some((t) => crossed(t) && age - t < 0.14)) play('heart')
      if (crossed(0.84)) foley('timber', age - 0.84, 0.88)
      if (crossed(1.49)) foley('iron', age - 1.49, 0.87)
      if (crossed(2.29)) foley('timber', age - 2.29, 1.22)
      if (crossed(2.97)) foley('iron', age - 2.97, 1.13)
      if (crossed(3.48)) foley('timber', age - 3.48)
    }
    if (phase === 'ARRIVAL') {
      if (crossed(0.01)) foley('timber', age - 0.01, 0.84, 0.8)
      if (crossed(0.39)) play('heart')
      if (crossed(0.91)) foley('iron', age - 0.91, 0.75, 0.67)
      if (crossed(1.34)) play('heart')
      if (crossed(1.76)) foley('timber', age - 1.76, 1.09, 0.66)
      if (crossed(2.32)) play('heart')
    }
    if (phase === 'PLUNGE' && crossed(edge) && age < edge + 0.17) {
      play('rush')
      play('heart')
    }
    if (phase === 'WRONG' && stage === 2 && crossed(edge) && age < edge + 0.17) play('break')
    if (phase === 'TRANSITION' && stage === 1 && crossed(2.6)) play('rush')
  }

  function update(frame) {
    if (!ctx || signal.aborted || background || document.hidden || frame.paused || room.clock.paused) return
    events(frame)
    railContact(frame)
    const { phase, stage, age, speed, remaining } = frame
    const title = phase === 'HOME',
      end = phase === 'RESULT' || phase === 'FINISH'
    const wrong = phase === 'WRONG',
      plunge = phase === 'PLUNGE'
    const sprint = phase === 'CORRECT' || phase === 'TRANSITION'
    // Track the portal and gradient in metres, even at uneven frame rates.
    // Let the platform sound still before accelerating through the shaft.
    // Wheel cadence continues to follow actual speed beyond cruising pace.
    const intro = phase === 'INTRO'
    const platform = title ? 1 : intro ? 1 - smooth((frame.d - mouth + 2) / 3.5) : 0
    const dive = intro ? smooth((frame.d - crest) / 18) * smooth((valley + 26 - frame.d) / 30) : 0
    // Passing timbers squeeze the airstream. Modulate the running noise
    // in metres: the pulses get closer and sharper as the wheels speed up.
    let draft = 0
    if (intro) {
      for (const beam of timberFrames) {
        const x = frame.d - beam
        draft += smooth(1 - Math.abs(x) / (x < 0 ? 4.2 : 2.3))
      }
    }
    const launch = intro ? smooth(speed / 5) : 1
    // Crossfade at the actual mouth of the passage, including in practice.
    const rescue = phase === 'RESCUE'
    const crossing =
      stage === 3
        ? rescue
          ? 1 - waterDepth(frame.d)
          : Number(sprint)
        : phase === 'TRANSITION' && stage < 3
          ? smooth((frame.d - thresholds[stage] + 25) / 35)
          : 0
    const hold = phase === 'SUSPENSE'
    const lock = phase === 'ANSWER_LOCKED'
    const bridge = phase === 'CROSSING',
      arrival = phase === 'ARRIVAL'
    const slow = bridge || arrival || (stage === 4 && (wrong || sprint))
    const quiet = rescue
      ? 1 - 0.77 * smooth((age - tuning.rescue + 0.51) / 0.29)
      : hold && stage !== 4
        ? 1 - smooth((age - tuning.suspense + 0.54) / 0.3)
        : 1
    const atSurface = wrong && (stage === 3 || age >= contactTime(stage))
    const submerged = rescue || (plunge && age >= tuning.riverContact)
    const water = submerged && !frame.ice ? 1 - crossing : 0
    const edge = launchTime(stage)
    const airborne = (plunge ? !submerged : wrong && !atSurface) && age >= edge
    const reading = phase === 'QUESTION_INTRO'
    const volume = end ? 0 : quiet * (airborne ? 0.12 : hold ? 0.64 : reading ? 0.7 : slow ? 0.62 : 1)
    const env = (i) => (i === stage ? 1 - crossing : i === stage + 1 ? crossing : 0)
    const urgency = phase === 'ANSWERING' ? smooth(1 - remaining / tuning.answer) : 0
    // The stage cue handles its own ending, separately from the
    // mechanical and ambient mix. Leave space under the electronic bell.
    let intensity = 0.86 + urgency * 0.1 - platform * 0.2
    if (reading) intensity = 0.64
    else if (lock) intensity = 0.72
    else if (hold) intensity = 0.58
    else if (bridge) intensity = mix(0.58, 0.135, smooth(age / tuning.easeIn))
    else if (phase === 'CORRECT') intensity = 0.45 + 0.41 * smooth(age / tuning.correct)
    else if (sprint) intensity = 0.92
    const swell = title ? smooth((age - titleCue.hit) / 0.53) : 1
    layer('title', title ? 0.26 * swell : 0, 1, 0, 0.13)
    score(frame, tracks.get('expedition'), intensity, tracks.get('roll'))
    const cave = env(0) * (1 - platform)
    const jungle = submerged ? 0 : env(2) + env(3)
    const heat = intro
      ? 0.022 + 0.185 * smooth((frame.d - valley + 44) / 38) - 0.102 * smooth((frame.d - valley) / 29)
      : 0.105
    layer('magma', (cave + env(1)) * (atSurface ? 0.28 : heat) * volume, mix(0.74, 0.89, env(0)), 1380, 0.14)
    layer('river', frame.ice ? 0 : jungle * (atSurface ? 0.28 : 0.16) * volume, 1, 2490, 0.15)
    layer('birds', frame.ice || wrong ? 0 : jungle * 2.18 * volume, 1, 0, 0.15)
    layer('flames', (cave + (frame.ice ? 0 : env(4))) * 0.15 * volume, mix(0.92, 0.68, env(0)), 4300, 0.15)
    const v = clamp(speed / 40)
    layer(
      'bubbles',
      atSurface && stage < 4 ? (stage < 2 ? 0.26 : frame.ice ? 0 : 0.19) : water * (rescue ? 0.48 : 0.19),
      0.65 + 0.35 * v,
      720 + 560 * v,
      0.07,
    )
    const rolling = speed > 0 && !airborne && !atSurface && !(plunge && submerged)
    const roll = rolling
      ? volume * launch * (1 + 0.42 * dive - 0.38 * water) * (slow ? smooth(speed / 3) : 1)
      : 0
    layer(
      'axles',
      (0.12 + 0.25 * v) * roll,
      Math.max(intro || slow ? 0.1 : 0.34, speed / jointSpeed),
      0,
      0.035,
    )
    const cadence = mix(0.32, 0.61 + v, smooth(speed / 19))
    layer('clatter', (0.08 + v * 0.15) * roll, cadence, mix(880 + 3030 * v, 490, water), 0.054)
    const fall = airborne ? (age - edge) / (contactTime(stage) - edge) : 0
    // Air pressure grows with the square of free-fall speed. Cut the
    // slipstream just before contact to leave the surface hit exposed.
    const gust = atSurface
      ? 0
      : airborne
        ? (0.08 + 0.52 * fall * fall) * smooth((contactTime(stage) - age) / 0.14)
        : v * v * volume * 0.25 * (1 - water) + 0.022 * platform * swell + 0.043 * dive
    // Leave the pitch sweep audible on small speakers. Keep the original
    // wind bed if the optional recordings are unavailable.
    const wind = airborne && tracks.get('descent') ? gust * 0.36 : gust
    const cutoff = airborne ? 660 + 1860 * fall * fall : 240 + 1050 * v
    const gusts = frame.ice && !airborne ? jungle * volume * (0.068 + 0.036 * Math.sin(frame.time * 1.6)) : 0
    const slipstream = v * draft
    layer(
      'wind',
      wind + gusts + slipstream * 0.17,
      1,
      cutoff + (430 + 1090 * v * v) * dive + 4100 * gusts + 1600 * slipstream,
      intro || airborne ? 0.026 : 0.052,
    )
    if (intro || !last || last.stage !== stage || last.phase !== phase) {
      const echoLevel = (stage < 2 || stage === 4 || (stage === 3 && sprint)) && !hold ? 0.24 : 0.06
      echoSend.gain.setTargetAtTime(mix(echoLevel + 0.13 * dive, 0.29, platform), ctx.currentTime, 0.071)
    }
    last = frame
  }

  function dispose() {
    controller.abort()
    shots.clear()
    countdown.length = 0
    layers.clear()
    tracks.clear()
    if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {})
    ctx = decoder = synth = music = score = effects = dryEffects = rubbing = echo = echoSend = last = null
  }

  // A browser that permits autoplay may begin the reveal without a tap.
  // Never block the title if there is no audio device or effects are disabled.
  function needsTap() {
    const { muted, master, effects } = room.levels
    return !!(ctx && ctx.state === 'suspended' && !muted && master && effects)
  }
  return { unlock, play, update, dispose, needsTap }
}
