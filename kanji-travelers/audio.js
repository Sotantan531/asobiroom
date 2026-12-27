// Instrumental music commissioned for this game with Sound, cut into gapless
// loops and one-shots. Load only the current cue; discard PCM on cue change.
const storageKey = 'kanji-travelers.mix.1'
const mix = [0.53, 0.73, 0.93]
try {
  const saved = JSON.parse(localStorage.getItem(storageKey))
  mix.forEach((_, i) => {
    if (Number.isFinite(saved?.[i])) mix[i] = clamp(saved[i])
  })
} catch {
  /* Private browsing may deny local storage. */
}

function clamp(x) {
  return Math.max(0, Math.min(1, x))
}

let ctx,
  noise,
  cue,
  pending,
  playing,
  ambient,
  held = false
let vehicle = 0
const channels = []
const T = () => ctx.currentTime

export function volume(i, value) {
  if (i >= 0 && i < 3 && Number.isFinite(value)) {
    mix[i] = clamp(value)
    try {
      localStorage.setItem(storageKey, JSON.stringify(mix))
    } catch {}
    channels[i]?.gain.setTargetAtTime(mix[i], T(), 0.01)
  }
  return mix[i]
}

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    try {
      ctx = new AC({ latencyHint: 'interactive' })
    } catch {
      return
    }
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -8
    limiter.ratio.value = 8
    limiter.knee.value = 8
    limiter.connect(window.AsobiRoom?.output(ctx) || ctx.destination)
    for (const [i, level] of mix.entries()) {
      const gain = ctx.createGain()
      gain.gain.value = level
      const role = i === 0 ? 'music' : 'effects'
      gain.connect(window.AsobiRoom?.output(ctx, role, limiter) || limiter)
      channels.push(gain)
    }
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  if (!held && ctx.state !== 'running') ctx.resume().catch(() => {})
}

export function pause(value) {
  held = !!value
  if (held) hush()
  if (!ctx) return
  ;(held ? ctx.suspend() : ctx.resume()).catch(() => {})
}

function stopLayer(layer) {
  if (!layer) return
  layer.output.gain.setTargetAtTime(0, T(), 0.024)
  for (const source of layer.sources) source.stop(T() + 0.13)
}

function environment() {
  const output = ctx.createGain()
  output.connect(channels[1])
  output.gain.value = 0.001
  output.gain.setTargetAtTime(1, T(), 0.35)
  const wind = ctx.createBufferSource()
  wind.buffer = noise
  wind.loop = true
  const filter = ctx.createBiquadFilter()
  filter.frequency.value = [630, 400, 850, 260][vehicle]
  const motion = ctx.createOscillator()
  motion.frequency.value = [0.37, 0.68, 0.52, 0.24][vehicle]
  const depth = ctx.createGain()
  depth.gain.value = filter.frequency.value * 0.3
  motion.connect(depth).connect(filter.frequency)
  const windGain = ctx.createGain()
  windGain.gain.value = [0.12, 0.095, 0.16, 0.1][vehicle]
  wind.connect(filter).connect(windGain).connect(output)
  const motor = ctx.createOscillator()
  motor.type = 'triangle'
  motor.frequency.value = [97, 139, 63, 52][vehicle]
  const engineGain = ctx.createGain()
  engineGain.gain.value = 0.022
  motor.connect(engineGain).connect(output)
  const sources = [wind, motion, motor]
  if (vehicle === 3) {
    // A periodic bed of tiny, individually pitched rising gas bubbles.
    const bubbles = ctx.createBufferSource()
    const sampleRate = 16000
    bubbles.buffer = ctx.createBuffer(1, 9 * sampleRate, sampleRate)
    const samples = bubbles.buffer.getChannelData(0)
    for (let i = 0; i < 26; i++) {
      const offset = Math.floor(Math.random() * (samples.length - 2400))
      const pitch = 280 + Math.random() * 875
      const amp = 0.015 + Math.random() * 0.028
      for (let j = 0; j < 2400; j++) {
        const t = j / sampleRate
        samples[offset + j] += amp * Math.exp(-36 * t) * Math.sin(2 * Math.PI * pitch * (t + 2.2 * t * t))
      }
    }
    bubbles.loop = true
    bubbles.connect(output)
    sources.push(bubbles)
  }
  sources.forEach((source) => source.start())
  return { output, sources }
}

let bossCue
async function decodeTrack(id, signal) {
  const url = new URL('./sound/' + id + '.mp3', import.meta.url)
  const res = await fetch(url, { signal })
  if (!res.ok) throw Error('HTTP ' + res.status)
  return ctx.decodeAudioData(await res.arrayBuffer())
}
export async function music(id) {
  if (!ctx || (id === cue && (pending || playing))) return
  pending?.abort()
  stopLayer(playing)
  stopLayer(ambient)
  playing = ambient = pending = null
  cue = id
  hush()
  if (id === 'clear' || id === 'over' || typeof id === 'number') bossCue = null
  if (id == null) return
  if (typeof id === 'number') vehicle = id
  const loop = id !== 'clear' && id !== 'over'
  if (loop) ambient = environment()
  const request = (pending = new AbortController())
  try {
    const ready = id === 'boss' && bossCue ? await bossCue : null
    if (request !== pending) return
    const buffer = ready || (await decodeTrack(id, request.signal))
    if (request !== pending) return
    const player = ctx.createBufferSource()
    player.buffer = buffer
    player.loop = loop
    const output = ctx.createGain()
    output.gain.value = 0
    output.gain.setTargetAtTime(0.88, T(), 0.04)
    player.connect(output).connect(channels[0])
    playing = { output, sources: [player] }
    player.start()
  } catch (e) {
    if (!request.signal.aborted) console.warn('BGMの読み込みに失敗しました', e)
  } finally {
    if (pending === request) pending = null
  }
}

// Short transient envelopes. All offsets are seconds on the audio clock.
function strike(type, from, to, length, amp, delay = 0, bus = 1, attack = 0.004) {
  const start = T() + delay
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(amp, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  gain.connect(channels[bus])
  const sound = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator()
  let pitch
  if (type === 'noise') {
    sound.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.65
    pitch = filter.frequency
    sound.connect(filter).connect(gain)
  } else {
    sound.type = type
    pitch = sound.frequency
    sound.connect(gain)
  }
  pitch.setValueAtTime(from, start)
  pitch.exponentialRampToValueAtTime(to, start + length)
  sound.start(start)
  sound.stop(start + length + 0.005)
}

export function fx(id) {
  if (id === 'right' || id === 'hit') hush()
  if (!ctx || held || !mix[1]) return
  const pop = (f, t = 0) => strike('sine', f, f * 1.52, 0.14, 0.29, t)
  switch (id) {
    case 'key':
      pop(465 + Math.random() * 60)
      strike('noise', 2300, 760, 0.044, 0.08)
      break
    case 'mark':
      pop(590)
      pop(950, 0.056)
      break
    case 'delete':
      strike('noise', 4600, 550, 0.2, 0.21)
      strike('sine', 520, 190, 0.15, 0.13)
      break
    case 'shoot':
      strike('noise', 500, 4800, 0.5, 0.39, 0, 1, 0.046)
      strike('triangle', 210, 1450, 0.49, 0.28)
      strike('sine', 155, 43, 0.35, 0.33)
      break
    case 'right':
    case 'hit':
      strike('sine', id === 'hit' ? 105 : 180, 31, 0.82, 0.72)
      strike('noise', 5800, 92, 0.84, 0.68)
      strike('noise', 475, 86, 1.2, 0.75, 0.06)
      if (id === 'right') {
        ;[635, 942, 1270, 1901].forEach((f, i) => strike('sine', f, f, 0.62, 0.16, 0.09 + i * 0.053))
      } else {
        strike('triangle', 183, 39, 0.93, 0.33, 0.14)
      }
      break
    case 'wrong':
      strike('noise', 6700, 910, 0.13, 0.41)
      ;[829, 1380, 2139, 2418, 3600, 5200].forEach((f, i) =>
        strike('sine', f, f * 0.96, 0.64 - i * 0.07, 0.22 / (1 + i * 0.5)),
      )
      break
    case 'alarm':
      strike('triangle', 980, 932, 0.16, 0.18)
      break
    case 'travel':
      // Contrasting air rush, clock escapement, booster and diving sonar.
      strike('noise', 140, vehicle === 3 ? 910 : 4900, 1.54, 0.29, 0, 1, 0.46)
      strike('sine', 63, vehicle === 3 ? 29 : 202, 1.33, 0.27, 0, 1, 0.18)
      if (vehicle === 1)
        for (let i = 0; i < 9; i++) {
          strike('noise', i % 2 ? 2700 : 4700, 580, 0.068, 0.24, 0.12 + i * 0.121)
          strike('sine', 1510 - i * 51, 1411 - i * 51, 0.095, 0.096, 0.12 + i * 0.121)
        }
      if (vehicle === 2) strike('noise', 2400, 55, 1.65, 0.6, 0.2, 1, 0.08)
      if (vehicle === 3) {
        strike('sine', 899, 847, 0.98, 0.16, 0.3)
        strike('sine', 899, 847, 0.74, 0.072, 0.58)
        for (let i = 0; i < 18; i++) pop(160 + Math.random() * 550, Math.random() * 1.27)
      }
      if (vehicle === 0) strike('triangle', 180, 790, 1.16, 0.14, 0, 1, 0.38)
      break
    case 'warp':
      strike('noise', 225, 6100, 1.3, 0.34, 0, 1, 0.41)
      strike('triangle', 81, 960, 1.06, 0.21, 0, 1, 0.29)
      if (vehicle === 3) {
        for (let i = 0; i < 12; i++) pop(230 + Math.random() * 630, Math.random())
      }
      break
    case 'collapse':
      sample(3)
      strike('sine', 110, 32, 1.38, 0.64)
      strike('noise', 5300, 166, 0.89, 0.75)
      break
    case 'pulse':
      sample(2, 1.28)
      strike('noise', 190, 4400, 0.92, 0.38, 0, 1, 0.4)
      break
    case 'thunder':
      strike('noise', 2800, 105, 0.5, 0.5)
      strike('noise', 210, 55, 1.77, 0.7, 0.1)
      break
    case 'roar':
      sample([0, 1, 2, 0][vehicle], vehicle === 3 ? 0.76 : 1)
      if (vehicle === 1 || vehicle === 2) {
        strike('noise', 360, 83, 1.9, 0.54, 0, 1, 0.21)
        break
      }
      strike('noise', 360, 83, 1.68, 0.81, 0, 1, 0.21)
      for (const pitch of [98, 126, 151]) {
        strike('sawtooth', pitch, pitch * 0.48, 1.44, 0.081, 0.04, 1, 0.31)
      }
      break
  }
}

// Use only local Japanese voices. With no speech service (including offline
// WebViews), use a small game-style formant vocoder on the same audio clock.
const vowels = {
  i: [290, 2280, 3070],
  a: [820, 1280, 2530],
  o: [465, 800, 2520],
  n: [270, 1170, 2190],
}

function syllable(letter, from, until, pitch) {
  const start = T() + from
  const end = T() + until
  const buzz = ctx.createOscillator()
  buzz.type = 'sawtooth'
  buzz.frequency.setValueAtTime(pitch, start)
  buzz.frequency.linearRampToValueAtTime(pitch * 1.06, start + (end - start) * 0.3)
  buzz.frequency.linearRampToValueAtTime(pitch * 0.84, end)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(letter === 'n' ? 0.18 : 0.37, start + 0.019)
  gain.gain.linearRampToValueAtTime(letter === 'n' ? 0.14 : 0.3, end - 0.035)
  gain.gain.linearRampToValueAtTime(0, end)
  gain.connect(channels[2])
  vowels[letter].forEach((hz, i) => {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = [3, 8, 12][i]
    if (letter === 'o' && i === 1) {
      filter.frequency.setValueAtTime(from < 0.06 ? 1960 : 1410, start)
      filter.frequency.linearRampToValueAtTime(hz, start + 0.063)
    } else filter.frequency.value = hz
    buzz.connect(filter).connect(gain)
  })
  buzz.start(start)
  buzz.stop(end)
}

function robot(n) {
  switch (n) {
    case 5:
      strike('triangle', 145, 180, 0.072, 0.23, 0.005, 2)
      strike('noise', 1580, 650, 0.059, 0.42, 0.044, 2)
      syllable('o', 0.061, 0.35, 190)
      break
    case 4:
      syllable('i', 0, 0.1, 183)
      syllable('o', 0.059, 0.246, 195)
      syllable('n', 0.21, 0.38, 170)
      break
    case 3:
      strike('noise', 5900, 4900, 0.145, 0.18, 0, 2, 0.065)
      syllable('a', 0.095, 0.28, 186)
      syllable('n', 0.246, 0.42, 165)
      break
    case 2:
      syllable('n', 0, 0.136, 191)
      syllable('i', 0.093, 0.342, 194)
      break
    case 1:
      syllable('i', 0, 0.154, 190)
      strike('noise', 4100, 3180, 0.138, 0.28, 0.17, 2)
      syllable('i', 0.213, 0.368, 169)
      break
  }
}

let speech
function hush() {
  if (speech) {
    speech = null
    window.speechSynthesis?.cancel()
  }
}

export function count(n) {
  if (!ctx || held || !Number.isInteger(n) || n < 1 || n > 5) return
  fx('alarm')
  hush()
  if (!mix[2]) return
  const synth = window.speechSynthesis
  const local = synth?.getVoices().find((v) => v.localService && /^ja\b/i.test(v.lang))
  if (!local) return robot(n)
  const levels = window.AsobiRoom?.levels
  const gain = levels ? (levels.muted ? 0 : (levels.master * levels.effects) / 10000) : 1
  if (!gain) return
  const line = new SpeechSynthesisUtterance(['', 'いち', 'に', 'さん', 'よん', 'ご'][n])
  line.lang = 'ja-JP'
  line.voice = local
  line.rate = 1.18
  line.volume = mix[2] * gain
  line.onend = () => {
    if (line === speech) speech = null
  }
  line.onerror = () => {
    if (line === speech) {
      speech = null
      if (!held) robot(n)
    }
  }
  speech = line
  synth.speak(line)
}

// Decoded during the preceding area so boss cues do not wait on a network fetch.
let encounters, loading
export async function preloadBoss(c) {
  vehicle = c
  if (!ctx) return
  bossCue ??= decodeTrack('boss').catch(() => {
    bossCue = null
    return null
  })
  if (encounters || loading) return
  loading = true
  try {
    const res = await fetch(new URL('./sound/encounters.mp3', import.meta.url))
    if (!res.ok) throw Error('HTTP ' + res.status)
    encounters = await ctx.decodeAudioData(await res.arrayBuffer())
  } catch (err) {
    console.warn('演出音の読み込みに失敗しました', err)
  } finally {
    loading = false
  }
}
function sample(i, pitch = 1) {
  if (!encounters) return
  const [offset, duration] = [
    [0, 2.3],
    [3.25, 2.7],
    [6.97, 1.45],
    [8.49, 3.4],
  ][i]
  const src = ctx.createBufferSource(),
    gain = ctx.createGain()
  src.buffer = encounters
  src.playbackRate.value = pitch
  gain.gain.setValueAtTime(0.78, T())
  gain.gain.setTargetAtTime(0, T() + duration / pitch - 0.15, 0.034)
  src.connect(gain).connect(channels[1])
  src.start(T(), offset, duration)
}
