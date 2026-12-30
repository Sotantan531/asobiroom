import { room, prefs } from './common.ts'
import type { Impact } from './physics.ts'
// Web Audio is optional. Audio routes can disappear mid-frame on a phone
// (e.g. switching Bluetooth outputs or returning from a call). A failed
// cue must never unwind the game loop or keep an input locked.
let reported = false
function cue<A extends unknown[]>(play: (...args: A) => void) {
  return (...args: A) => {
    try {
      play(...args)
    } catch (error) {
      if (!reported) console.warn('YACHT audio unavailable', error)
      reported = true
    }
  }
}
const clips = new Map<string, AudioBuffer>()
let ctx: AudioContext,
  bus: GainNode,
  active = 0,
  duck: GainNode
// Start the small, latency-sensitive file while the table is loading.
// Decoding and the music still wait for the first user gesture.
function fetchClip(name: string) {
  return fetch('./audio/' + name + '.mp3').then((r) => r.arrayBuffer())
}
const foley = fetchClip('dice').catch(() => undefined)
export const unlock = cue(() => {
  if (ctx) {
    if (!room.clock.paused && ctx.state !== 'closed' && ctx.state !== 'running')
      void ctx.resume().catch(() => {})
    return
  }
  if (!window.AudioContext) return
  ctx = new AudioContext({ latencyHint: 'interactive' })
  bus = ctx.createGain()
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -12
  comp.ratio.value = 4
  bus.connect(comp).connect(room.output(ctx, 'effects'))
  duck = ctx.createGain()
  duck.gain.value = 0.35
  duck.connect(room.output(ctx, 'music'))
  for (const name of ['dice', 'win', 'lounge'])
    (name === 'dice' ? foley : fetchClip(name))
      .then((a) => a && ctx.decodeAudioData(a))
      .then((b) => {
        if (!b || ctx.state === 'closed') return
        clips.set(name, b)
        if (name === 'lounge') {
          const src = ctx.createBufferSource()
          src.buffer = b
          src.loop = true
          src.connect(duck)
          src.start()
        }
      })
      .catch(() => {})
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void ctx.suspend().catch(() => {})
    else if (!room.clock.paused) void ctx.resume().catch(() => {})
  })
})
export const dispose = cue(() => {
  endThrow()
  endAward()
  void ctx?.close().catch(() => {})
  clips.clear()
})
export function haptic(ms = 12) {
  try {
    if (prefs.haptic) navigator.vibrate?.(ms)
  } catch {
    // Disabled by the device or embedding policy.
  }
}
// First measured transient in the decoded 48 kHz Foley, with 2 ms of lead.
const start = [0.151, 1.072, 2.002, 3.051, 4.309, 5.632, 7.016]
type Voices = Map<AudioScheduledSourceNode, AudioParam>
const awards: Voices = new Map()
const rolling: Voices = new Map()
function track(group: Voices, node: AudioScheduledSourceNode, gain: AudioParam) {
  group.set(node, gain)
  node.addEventListener('ended', () => group.delete(node), { once: true })
}
function fade(group: Voices, t: number) {
  for (const [node, gain] of group) {
    // A voice whose start time is still ahead must never reach the bus.
    gain.cancelScheduledValues(t)
    gain.setTargetAtTime(0, t, 0.004)
    node.stop(t + 0.024)
  }
  group.clear()
}
export const endThrow = cue(() => {
  last.clear()
  if (ctx && ctx.state !== 'closed') fade(rolling, ctx.currentTime)
})
export const endAward = cue(() => {
  if (!ctx || ctx.state === 'closed') return
  const t = ctx.currentTime
  fade(awards, t)
  duck.gain.cancelScheduledValues(t)
  duck.gain.setTargetAtTime(0.35, t, 0.085)
})
// Estimate the delay from Web Audio render quanta to the output. Timestamps
// on older browsers and immediately after suspend can be absent or stale.
let timestamps = true
export function advance() {
  if (!ctx) return 0
  let out: AudioTimestamp | undefined
  if (timestamps) {
    try {
      out = ctx.getOutputTimestamp?.()
    } catch {
      timestamps = false
    }
  }
  const lag =
    out?.contextTime && out.performanceTime
      ? ctx.currentTime - out.contextTime - (performance.now() - out.performanceTime) * 0.001
      : 0
  const latency = lag > 0 && lag < 0.25 ? lag : (ctx.baseLatency || 0) + (ctx.outputLatency || 0)
  // Include the compressor lookahead and short lead-in to the attack.
  return Math.min(0.105, Math.max(0, latency || 0) + 0.009)
}
function sample(
  offset: number,
  length: number,
  gain: number,
  rate: number,
  pan = 0,
  cut = 15000,
  delay = 0,
  file = 'dice',
  group?: Voices,
) {
  const b = clips.get(file)
  if (!b || (active >= 12 && group !== awards) || document.hidden || room.clock.paused) return
  const src = ctx.createBufferSource(),
    g = ctx.createGain(),
    p = ctx.createStereoPanner?.(),
    f = ctx.createBiquadFilter()
  src.buffer = b
  src.playbackRate.value = rate
  if (p) p.pan.value = Math.max(-1, Math.min(1, pan))
  f.frequency.value = cut
  const t = ctx.currentTime + delay
  g.gain.setValueAtTime(gain, t)
  // Preserve the attack and suppress secondary knocks in the Foley take.
  const sustained = file === 'win'
  const hold = sustained ? length - 0.48 : Math.min(0.04, 0.54 * length)
  g.gain.setTargetAtTime(0, t + hold / rate, (sustained ? 0.095 : 0.012) / rate)
  src.connect(f).connect(g)
  if (p) g.connect(p).connect(bus)
  else g.connect(bus)
  src.onended = () => {
    active--
    src.disconnect()
    g.disconnect()
    f.disconnect()
    p?.disconnect()
  }
  src.start(t, offset, length)
  active++
  if (group) track(group, src, g.gain)
}
let prev = -1
const last = new Map<string, number>()
export const impact = cue((e: Impact, delay: number = 0) => {
  if (!ctx || (!e.soft && e.speed < 0.23)) return
  const t = ctx.currentTime + delay
  if (t - (last.get(e.kind) ?? -1) < (e.kind === 'cup' ? 0.035 : 0.018)) return
  last.set(e.kind, t)
  const v = Math.min(1, Math.pow(e.speed / 1.8, 0.65))
  const [level, tone, cut] = e.muffled
    ? [0.39, 0.93, 3650]
    : {
        die: [1, 0.96, 11000],
        cup: [0.34, 0.89, 3400],
        felt: [0.89, 0.72, 1740],
        wood: [1.02, 0.79, 5900],
      }[e.kind]
  const n = (prev = (prev + 1 + Math.floor(Math.random() * 6)) % 7)
  sample(
    start[n],
    0.096,
    v * level * (e.soft ? 0.55 : 1),
    tone * (0.85 + 0.21 * v + 0.11 * Math.random()),
    e.x * 7,
    cut * (0.62 + v * 0.5),
    delay,
    'dice',
    rolling,
  )
  if (!e.soft && (e.kind === 'wood' || e.kind === 'felt'))
    tap((e.kind === 'wood' ? 195 : 128) + Math.random() * 23, 0.045 * v, 0.045, delay, rolling)
})
// A short damped resonance below the recorded transients, plus a filtered
// friction layer for the leather grip. Never resynthesizes the music.
function tap(hz: number, level: number, seconds: number, delay = 0, group?: Voices) {
  if (!ctx || document.hidden || room.clock.paused) return
  const t = ctx.currentTime + delay,
    osc = ctx.createOscillator(),
    g = ctx.createGain()
  osc.frequency.setValueAtTime(hz, t)
  osc.frequency.exponentialRampToValueAtTime(hz * 0.96, t + seconds)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(level, t + 0.003)
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
  osc.connect(g).connect(bus)
  if (group) track(group, osc, g.gain)
  osc.start(t)
  osc.stop(t + seconds + 0.01)
}
export const leather = cue(() => {
  if (!ctx) return
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.22), ctx.sampleRate)
  const line = b.getChannelData(0)
  for (let i = 0; i < line.length; i++)
    line[i] = (Math.random() - 0.5) * Math.sin((Math.PI * i) / line.length) ** 2
  const s = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter()
  s.buffer = b
  filter.type = 'bandpass'
  filter.frequency.value = 470
  filter.frequency.exponentialRampToValueAtTime(145, ctx.currentTime + 0.22)
  const g = ctx.createGain()
  g.gain.value = 0.26
  s.connect(filter).connect(g).connect(bus)
  track(rolling, s, g.gain)
  s.start()
})
export const click = cue(() => {
  if (room.clock.paused) return
  sample(start[4], 0.068, 0.22, 1.3)
})
export const keep = cue((on: boolean) => {
  sample(start[2], 0.096, 0.37, on ? 1.1 : 0.91, 0, 4750)
  tap(on ? 870 : 550, 0.017, 0.072)
  haptic(7)
})
export function settle() {
  // Last audible contact was already generated by Rapier. Do not add an
  // extra bounce after the quiet-period test has finished.
  haptic(8)
}
export const success = cue((i: number, span: number = 3.45) => {
  if (!ctx || document.hidden || room.clock.paused) return
  const fanfare = i >= 11 && span > 0.42
  if (fanfare) {
    // The original recording resolves on the final brass chord. Let the
    // decay extend past the overlay without locking input or replaying it.
    endAward()
    const victory = i === 12
    const offset = victory ? 0 : 0.91
    const length = 3.38 - offset
    const now = ctx.currentTime
    duck.gain.setTargetAtTime(0.08, now, 0.04)
    duck.gain.setTargetAtTime(0.35, now + length - 0.59, 0.19)
    sample(offset, length, victory ? 0.44 : 0.36, 1, 0, 14000, 0, 'win', awards)
  } else {
    tap(i === 7 ? 155 : 350, 0.046, Math.min(0.135, span), 0, awards)
    sample(start[1], 0.094, 0.44, 1.14, 0, 10500, 0, 'dice', awards)
  }
  haptic(fanfare ? 25 : 10)
})
export const accent = cue((step: number) => {
  sample(start[step % start.length], 0.079, 0.25, 1 + step * 0.085, 0, 9200, 0, 'dice', awards)
  tap(535 + step * 115, 0.029, 0.122, 0, awards)
})
