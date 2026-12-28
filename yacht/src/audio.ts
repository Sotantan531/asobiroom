import { room, prefs } from './common.ts'
import type { Impact } from './physics.ts'
const clips = new Map<string, AudioBuffer>()
let ctx: AudioContext,
  bus: GainNode,
  active = 0,
  duck: GainNode
export function unlock() {
  if (ctx) {
    if (!room.clock.paused && ctx.state === 'suspended') void ctx.resume()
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
    fetch('./audio/' + name + '.mp3')
      .then((r) => r.arrayBuffer())
      .then((a) => ctx.decodeAudioData(a))
      .then((b) => {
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
    if (document.hidden) void ctx.suspend()
    else if (!room.clock.paused) void ctx.resume()
  })
}
export function dispose() {
  void ctx?.close()
  clips.clear()
}
export function haptic(ms = 12) {
  if (prefs.haptic) navigator.vibrate?.(ms)
}
// First measured transient in the decoded 48 kHz Foley, with 2 ms of lead.
const start = [0.151, 1.072, 2.002, 3.051, 4.309, 5.632, 7.016]
const awards = new Map<AudioScheduledSourceNode, AudioParam>()
function awardNode(node: AudioScheduledSourceNode, gain: AudioParam) {
  awards.set(node, gain)
  node.addEventListener('ended', () => awards.delete(node), { once: true })
}
export function endAward() {
  if (!ctx || ctx.state === 'closed') return
  const t = ctx.currentTime
  for (const [node, gain] of awards) {
    gain.cancelScheduledValues(t)
    gain.setTargetAtTime(0, t, 0.004)
    node.stop(t + 0.024)
  }
  awards.clear()
  duck.gain.cancelScheduledValues(t)
  duck.gain.setTargetAtTime(0.35, t, 0.085)
}
// Schedule only a short distance ahead, even with Bluetooth output latency.
// On long frame stalls the mixer drops obsolete contacts instead of replaying a burst.
export function advance() {
  if (!ctx) return 0
  return Math.min(0.055, (ctx.baseLatency || 0) + (ctx.outputLatency || 0) + 0.007)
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
  award = false,
) {
  const b = clips.get(file)
  if (!b || active >= 12 || document.hidden || room.clock.paused) return
  active++
  const src = ctx.createBufferSource(),
    g = ctx.createGain(),
    p = ctx.createStereoPanner(),
    f = ctx.createBiquadFilter()
  src.buffer = b
  src.playbackRate.value = rate
  p.pan.value = Math.max(-1, Math.min(1, pan))
  f.frequency.value = cut
  const t = ctx.currentTime + delay
  g.gain.setValueAtTime(gain, t)
  g.gain.setTargetAtTime(0, t + (0.62 * length) / rate, (0.045 * length) / rate)
  src.connect(f).connect(g).connect(p).connect(bus)
  src.onended = () => {
    active--
    src.disconnect()
    g.disconnect()
    f.disconnect()
    p.disconnect()
  }
  if (award) awardNode(src, g.gain)
  src.start(t, offset, length)
}
let prev = -1
const last = new Map<string, number>()
export function impact(e: Impact, delay = 0) {
  if (!ctx || e.speed < 0.23) return
  const t = ctx.currentTime + delay
  if (t - (last.get(e.kind) ?? -1) < (e.kind === 'cup' ? 0.046 : 0.026)) return
  last.set(e.kind, t)
  const v = Math.min(1, Math.pow(e.speed / 1.8, 0.65))
  const [level, tone, cut] = {
    die: [1, 0.96, 11000],
    cup: [0.34, 0.89, 3400],
    felt: [0.86, 0.63, 1180],
    wood: [1.12, 0.69, 5100],
  }[e.kind]
  const n = (prev = (prev + 1 + Math.floor(Math.random() * 6)) % 7)
  sample(
    start[n],
    0.155,
    v * level,
    tone * (0.85 + 0.21 * v + 0.11 * Math.random()),
    e.x * 7,
    cut * (0.62 + v * 0.5),
    delay,
  )
  if (e.kind === 'wood' || e.kind === 'felt') tap(160 + Math.random() * 76, 0.08 * v, 0.062, delay)
}
// A short damped resonance below the recorded transients, plus a filtered
// friction layer for the leather grip. Never resynthesizes the music.
function tap(hz: number, level: number, seconds: number, delay = 0, award = false) {
  if (!ctx || document.hidden || room.clock.paused) return
  const t = ctx.currentTime + delay,
    osc = ctx.createOscillator(),
    g = ctx.createGain()
  osc.frequency.setValueAtTime(hz, t)
  osc.frequency.exponentialRampToValueAtTime(hz * 0.79, t + seconds)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(level, t + 0.003)
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
  osc.connect(g).connect(bus)
  if (award) awardNode(osc, g.gain)
  osc.start(t)
  osc.stop(t + seconds + 0.01)
}
export function leather() {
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
  s.connect(filter).connect(bus)
  s.start()
}
export function click() {
  if (room.clock.paused) return
  sample(start[4], 0.068, 0.22, 1.3)
}
export function keep(on: boolean) {
  sample(start[2], 0.117, 0.46, on ? 1.1 : 0.91, 0, 5300)
  tap(on ? 870 : 550, 0.031, 0.085)
  haptic(7)
}
export function settle() {
  // Last audible contact was already generated by Rapier. Do not add an
  // extra bounce after the quiet-period test has finished.
  haptic(8)
}
export function success(i: number, span = 3.45) {
  if (!ctx || document.hidden || room.clock.paused) return
  const fanfare = i >= 10 && span > 0.38
  if (fanfare) {
    const rate = i === 10 ? 1.15 : 1
    duck.gain.cancelScheduledValues(ctx.currentTime)
    duck.gain.setTargetAtTime(0.06, ctx.currentTime, 0.04)
    duck.gain.setTargetAtTime(0.35, ctx.currentTime + span * 0.8, 0.16)
    sample(0, span * rate, i === 10 ? 0.38 : 0.48, rate, 0, 14000, 0, 'win', true)
  } else {
    tap(i === 7 ? 148 : 290, 0.105, Math.min(0.21, span), 0, true)
    sample(start[1], 0.12, 0.52, 1.1, 0, 11600, 0, 'dice', true)
  }
  haptic(fanfare ? 25 : 10)
}
export function accent(step: number) {
  sample(start[step % start.length], 0.1, 0.34, 1 + step * 0.1, 0, 9500, 0, 'dice', true)
}
