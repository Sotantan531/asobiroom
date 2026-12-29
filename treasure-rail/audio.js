import { jointSpeed, makeEffects, makeRails } from './sound-fx.js'
import { clamp, legs, mix, smooth, tuning } from './ride.mjs'
import { mine, forest, ruins, shrine } from './course.js'

const thresholds = [mine, forest, ruins, shrine - 12]
// Leave a short lead-in and raise the brake squeal by three semitones.
// The offset is in source seconds, independent of the 3.5 s turn.
const frictionOffset = 0.1
const frictionRate = 2 ** (3 / 12)

// Offsets inside the recordings, in seconds. Use the same AudioBuffer across
// transitions. Keep one-shot effects off the looping portions of each recording.
const loops = {
  title: ['overture', 0, 10.8, 0.04],
  clatter: ['cavern', 0.13, 2.77, 0.13],
  magma: ['cavern', 3.24, 5.86, 0.15],
  river: ['forest', 5.61, 9.89, 0.25],
  birds: ['forest', 1.1, 4.83, 0.24],
  flames: ['forest', 10.39, 13.94, 0.2],
  axles: ['steel', 0, 2, 0],
  wind: ['noise', 0, 2, 0],
}
for (let i = 0; i < 5; i++) loops['leg' + i] = ['expedition', 12 * i + 0.2, 12 * (i + 1) - 0.1, 0.16]

const samples = {
  release: ['cavern', 21.16, 23.67, 1.36],
  brake: ['cavern', 21.16, 21.81, 1.52],
  debris: ['cavern', 12.23, 15.69, 0.61],
  stone: ['cavern', 13.4, 15.74, 0.62],
  gate: ['cavern', 15.81, 17.96, 0.85],
  plunge: ['cavern', 17.99, 20.97, 0.61],
  spray: ['forest', 4.96, 5.6, 0.31],
  burst: ['cavern', 3.27, 4.31, 0.64],
  answer: ['win', 0, 3.7, 0.64],
  loss: ['overture', 11.92, 17.72, 0.4],
  victory: ['overture', 17.92, 25.36, 0.58],
}
const contactTime = [1.1, 1.44, tuning.riverContact, tuning.riverContact, 1.56]
const edge = 0.25
const beats = [0.04, 1, 2, 2.88, 3.64, 4.3, 4.9, 5.42]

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
  const controller = new AbortController()
  const { signal } = controller
  let ctx, decoder, music, effects, synth, echo, echoSend, wheels
  let last = null,
    rubbing = null,
    background = false
  let stageMusic = '',
    lastSwitch = -1

  async function load(key) {
    tracks.set(key, null)
    try {
      const res = await fetch(new URL('./' + key + '.mp3', import.meta.url), { signal })
      if (!res.ok) throw new Error('Recording unavailable')
      const buffer = await decoder.decodeAudioData(await res.arrayBuffer())
      if (signal.aborted) return
      blendLoops(key, buffer)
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
    effects = room.output(ctx, 'effects', compressor)
    // Keep rail contact on the SFX bus, clear of the long cave echo.
    wheels = effects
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
    tracks.set('noise', noise)
    synth = makeEffects(ctx, noise, effects)
  }

  function unlock() {
    if (signal.aborted || document.hidden || room?.clock.paused) return
    try {
      if (!ctx) build()
      if (!ctx) return
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
      for (const key of ['friction', 'expedition', 'overture', 'cavern', 'win', 'forest']) {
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
      source.loopEnd = end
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
      gain.connect(file === 'expedition' || key === 'title' ? music : effects)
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

  function startShot(source, gain, now, offset, duration) {
    const shot = { source, gain }
    shots.add(shot)
    source.onended = () => {
      shots.delete(shot)
      gain.disconnect()
      source.disconnect()
    }
    source.start(now, offset, duration)
  }

  function play(key, side = 0) {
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
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.004)
    gain.gain.setTargetAtTime(0, now + end - start - 0.16, 0.025)
    source.connect(gain).connect(file === 'overture' ? music : effects)
    startShot(source, gain, now, start, end - start)
  }

  // Use the one-second approach to schedule the turn on the pausable audio
  // clock. A late frame or decode joins the take in progress, never shifts it.
  function railContact({ phase, side, age }) {
    const elapsed = age - tuning.rollIn
    const exit = tuning.arcTime
    if (phase !== 'SUSPENSE' || !side || elapsed >= exit) {
      // Also cancel a pending start if the player abandons this run.
      if (rubbing && ctx.currentTime < rubbing.end) rubbing.source.stop(ctx.currentTime)
      rubbing = null
      return
    }
    const buffer = tracks.get('friction')
    if (rubbing || !buffer) return
    const offset = Math.max(0, elapsed)
    const start = ctx.currentTime + Math.max(0, -elapsed)
    const source = ctx.createBufferSource()
    rubbing = { source, end: start + exit - offset }
    source.buffer = buffer
    source.playbackRate.value = frictionRate
    const gain = ctx.createGain()
    source.connect(gain).connect(wheels)
    const levels = [
      [0, 0],
      [0.11, 0.18],
      [0.44, 0.26],
      [exit - 0.32, 0.24],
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
    const { phase, age, stage, remaining, d, side } = frame
    const enter = phase !== last?.phase || last?.stage !== stage || age < last.age
    const crossed = (t) => age >= t && (enter || last.age < t)
    if (enter) {
      if (phase === 'HOME' || phase === 'INTRO' || (phase === 'RUNNING' && last?.phase === 'RESULT')) {
        for (const shot of shots) {
          shot.gain.gain.cancelScheduledValues(ctx.currentTime)
          endLayer(shot, 0.03)
        }
      }
      if (phase === 'INTRO' || (phase === 'RUNNING' && !['TRANSITION', 'INTRO'].includes(last?.phase))) {
        play('start')
        play('release')
      }
      if (phase === 'QUESTION_INTRO') {
        play('chain')
        if (stage === 4) play('open')
      }
      if (phase === 'ANSWER_LOCKED') play(side ? 'lock' : 'timeout', side)
      if (phase === 'CORRECT') {
        play(stage === 3 ? 'impact' : 'gem')
        play('warp')
        if (stage === 4) {
          play('gate')
          play('victory')
        } else play('answer')
      }
      if (phase === 'WRONG') {
        play('brake')
        play('stop')
      }
      if (phase === 'FINISH') play('open')
    }
    if (phase === 'QUESTION_INTRO' && crossed(0.38)) play('panels')
    if (
      phase === 'ANSWERING' &&
      remaining > 0 &&
      remaining <= 5 &&
      (enter || Math.ceil(remaining) !== Math.ceil(last.remaining))
    )
      play('tick')
    if (phase === 'SUSPENSE') {
      // Trigger on the actual switch, not a guessed delay from the panel animation.
      // Only the chosen side affects this sound. Both outcomes travel the same route.
      const { fork, straight } = legs[stage]
      if (side && d >= fork && d < fork + 4 && (enter || last.d < fork)) play('splice', side)
      if (side && d >= straight && d < straight + 4 && (enter || last.d < straight)) play('splice', side)
      if (beats.some((t) => crossed(t) && age - t < 0.14)) play('heart')
      if (stage === 4 && crossed(0.43)) play('stone')
    }
    if (phase === 'FAKE_OUT') {
      if (crossed(0.18)) play('heart')
      if (frame.rescue && crossed(tuning.bridge)) play('connect')
    }
    if (phase === 'WRONG') {
      if (crossed(edge)) play('break')
      if (crossed(contactTime[stage])) {
        play(['burst', 'stone', 'plunge', 'spray', 'gate'][stage])
        if (stage === 0 || stage === 4) play('impact')
        if (stage === 3) play('plunge')
      }
      if (crossed(1.62)) play('loss')
    }
    if (phase === 'CORRECT' && crossed(0.68) && stage < 3) play(['burst', 'debris', 'spray'][stage])
    if (phase === 'TRANSITION') {
      if (stage === 1 && crossed(2.6)) play('rush')
      if (stage === 2 && crossed(2.36)) play('impact')
      if (stage === 3 && crossed(2.17)) play('gate')
    }
  }

  function update(frame) {
    if (!ctx || signal.aborted || background || document.hidden || frame.paused || room.clock.paused) return
    events(frame)
    railContact(frame)
    const { phase, stage, age, speed, remaining } = frame
    const title = phase === 'HOME',
      end = phase === 'RESULT' || phase === 'FINISH'
    const wrong = phase === 'WRONG',
      fake = phase === 'FAKE_OUT'
    const sprint = phase === 'CORRECT' || phase === 'TRANSITION'
    // Crossfade at the actual mouth of the passage, including in practice.
    const crossing = phase === 'TRANSITION' && stage < 4 ? smooth((frame.d - thresholds[stage] + 25) / 35) : 0
    const hold = phase === 'SUSPENSE'
    const lock = phase === 'ANSWER_LOCKED'
    // Q4 keeps rolling straight across the apparent gap. No free-fall sound
    // unless the cart actually runs off the edge in WRONG.
    const hush = fake ? tuning.fake : hold && stage !== 3 ? tuning.suspense : Infinity
    const quiet = 1 - smooth((age - hush + 0.54) / 0.3)
    const airborne = wrong && age >= edge
    const volume = end ? 0 : quiet * (airborne ? 0.12 : hold || fake ? 0.64 : 1)
    const env = (i) => (i === stage ? 1 - crossing : i === stage + 1 ? crossing : 0)
    const urgency = phase === 'ANSWERING' ? smooth(1 - remaining / 5) : 0
    const cue = title ? 'title' : end || wrong || fake || hold || (stage === 4 && sprint) ? '' : 'leg' + stage
    if (stageMusic && cue !== stageMusic) layer(stageMusic, 0, 1, 0, hold ? 0.06 : 0.13)
    stageMusic = cue
    if (cue) {
      const intensity = title ? 0.26 : lock ? 0.092 : sprint ? 0.56 : 0.39 + urgency * 0.07
      layer(cue, intensity, 1, 0, sprint && age < 0.42 ? 0.18 : 0.09)
    }
    layer('magma', (env(0) + env(1)) * 0.105 * volume, mix(0.74, 0.89, env(0)), 1380, 0.14)
    layer('river', (env(2) * 0.16 + env(3) * 0.048) * volume, 1, 2490, 0.15)
    layer('birds', env(2) * 2.18 * volume, 1, 0, 0.15)
    layer('flames', (env(0) + env(4)) * 0.15 * volume, mix(0.92, 0.68, env(0)), 4300, 0.15)
    const v = clamp(speed / 40)
    const roll = speed > 0 && !airborne ? volume : 0
    layer('axles', (0.12 + 0.25 * v) * roll, Math.max(0.34, speed / jointSpeed), 0, 0.035)
    layer('clatter', (0.08 + v * 0.15) * roll, 0.61 + v, 880 + 3030 * v, 0.054)
    const fall = airborne ? smooth((age - edge) / (contactTime[stage] - edge)) : 0
    const gust = airborne
      ? (0.08 + 0.24 * fall) * smooth((contactTime[stage] - age) / 0.16)
      : v * v * volume * 0.25
    layer('wind', gust, 1, 240 + 1050 * (airborne ? fall : v), 0.052)
    if (!last || last.stage !== stage || last.phase !== phase) {
      echoSend.gain.setTargetAtTime((stage < 2 || stage === 4) && !hold ? 0.24 : 0.06, ctx.currentTime, 0.071)
    }
    last = frame
  }

  function dispose() {
    controller.abort()
    shots.clear()
    layers.clear()
    tracks.clear()
    if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {})
    ctx = decoder = synth = music = effects = wheels = rubbing = echo = echoSend = last = null
  }

  return { unlock, play, update, dispose }
}
