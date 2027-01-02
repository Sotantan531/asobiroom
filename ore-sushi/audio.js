// Original Sound loops. Short effects are synthesized on demand, using
// inharmonic modes for porcelain and filtered noise for passing hands.
export function sound(settings, offline) {
  let ctx, music, fx, noise
  const buffers = offline?.buffers ?? new Map()
  const voices = new Set()
  let cursor = 0
  const clock = () => (offline ? cursor : ctx.currentTime)
  function apply(initial = false) {
    if (!ctx) return
    const gain = settings.mute ? 0 : 1
    function volume(bus, value) {
      if (initial) bus.gain.value = gain * value
      else bus.gain.setTargetAtTime(gain * value, clock(), 0.02)
    }
    volume(music, settings.music * 0.58)
    volume(fx, settings.fx)
  }
  async function bed(file, volume, destination) {
    try {
      if (!offline) {
        const res = await fetch(file)
        const clip = await ctx.decodeAudioData(await res.arrayBuffer())
        buffers.set(file, clip)
      }
      const buffer = buffers.get(file)
      if (!buffer || !destination) return
      const node = ctx.createBufferSource(),
        level = ctx.createGain()
      node.buffer = buffer
      node.loop = true
      level.gain.value = volume
      node.connect(level).connect(destination)
      node.start()
    } catch {
      /* Missing ambience must never block a run. */
    }
  }
  function start() {
    if (!window.AudioContext) return
    if (!ctx) {
      ctx = offline?.context || new AudioContext()
      music = ctx.createGain()
      fx = ctx.createGain()
      // Only the live context is part of the shared player. Offline movie
      // rendering uses its own destination, never the page's audio buses.
      const room = !offline && window.AsobiRoom
      music.connect(room ? room.output(ctx, 'music') : ctx.destination)
      fx.connect(room ? room.output(ctx, 'effects') : ctx.destination)
      apply(true)
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      bed('march.mp3', 1, music)
      bed('dining.mp3', 0.36, fx)
      // One short bank for the crowd and both animal voices.
      // Reuse it in the saved replay without a second network request.
      bed('reactions.mp3')
      const motor = ctx.createOscillator(),
        level = ctx.createGain()
      motor.frequency.value = 82
      motor.type = 'triangle'
      level.gain.value = 0.014
      motor.connect(level).connect(fx)
      motor.start()
    }
    if (!offline && !window.AsobiRoom?.clock.paused) ctx.resume().catch(() => {})
  }
  function tone(f, to, duration, level, delay = 0, type = 'sine') {
    const t = clock() + delay,
      g = ctx.createGain(),
      o = ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(to, t + duration)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(level, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    o.connect(g).connect(fx)
    o.start(t)
    o.stop(t + duration)
  }
  function swish() {
    const t = clock(),
      o = ctx.createBufferSource(),
      g = ctx.createGain(),
      filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(350, t)
    filter.frequency.exponentialRampToValueAtTime(2100, t + 0.22)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.16, t + 0.13)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
    o.buffer = noise
    o.connect(filter).connect(g).connect(fx)
    o.start(t)
    o.stop(t + 0.32)
  }
  function crowd(offset, length, volume, rate = 1, delay = 0) {
    const buffer = buffers.get('reactions.mp3')
    if (!buffer) return
    const source = ctx.createBufferSource()
    const level = ctx.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    level.gain.value = volume
    source.connect(level).connect(fx)
    if (!offline) {
      voices.add(source)
      source.onended = () => voices.delete(source)
    }
    source.start(clock() + delay, offset, length)
  }
  function play(name, n = 1, at = 0) {
    cursor = at
    if (!ctx || settings.mute) return
    if (name === 'jump') {
      tone(310, 1200, 0.28, 0.18, 0, 'triangle')
      tone(160, 440, 0.14, 0.12)
    } else if (name === 'leap') {
      // A short porcelain ping on the same step as the jump instruction.
      tone(1380, 1420, 0.15, 0.18)
      tone(2660, 2820, 0.11, 0.092)
    } else if (name === 'cat' || name === 'dog') {
      // Keep the first warning tone audible before the bank is decoded.
      tone(480, 360, 0.14, 0.12)
      crowd((name === 'cat' ? 5.8 : 7.2) + (n % 2) * 0.7, 0.69, 0.76, 1, 0.025)
    } else if (name === 'alien' || name === 'alienCatch') {
      // A chirping scanner locks onto the moving dish, then winds down.
      const caught = name === 'alienCatch'
      swish()
      tone(caught ? 1020 : 550, caught ? 145 : 1260, caught ? 0.54 : 0.185, 0.145, 0, 'triangle')
      tone(1480, caught ? 133 : 630, caught ? 0.75 : 0.21, 0.109, 0.125)
      tone(430, caught ? 1100 : 940, 0.135, 0.1, caught ? 1.44 : 0.32)
    } else if (name === 'pursuit') {
      // Two low drum hits. Leave the high register for the timing cue.
      for (const delay of [0, 0.24]) {
        tone(238, 62, 0.45, 0.25, delay)
        tone(140, 68, 0.3, 0.09, delay + 0.012, 'triangle')
      }
    } else if (name === 'boss' || name === 'unlock') {
      // A shower of short, inharmonic ceramic chimes.
      const win = name === 'boss'
      if (win) crowd(2.2, 1.55, 0.57, 1.08, 0.04)
      for (let i = 0; i < 5; i++) {
        const f = (win ? 840 : 1320) * (1 + ((i * 7) % 11) * 0.097)
        tone(f, f * 1.004, 0.42, 0.085, (win ? 0 : 0.28) + i * 0.051)
        tone(f * 2.32, f * 2.35, 0.15, 0.026, (win ? 0 : 0.28) + i * 0.051)
      }
    } else if (name === 'warning') {
      swish()
      tone(480, 360, 0.14, 0.12)
      tone(440, 320, 0.14, 0.09, 0.13)
    } else if (['land', 'bump', 'tap', 'table'].includes(name)) {
      const s = (name === 'bump' ? 1.25 : name === 'tap' ? 0.45 : 0.84) * (0.95 + Math.random() * 0.1)
      tone(285, 90, 0.12, 0.22 * s)
      for (const [f, v] of [
        [1120, 0.09],
        [2612, 0.05],
        [3840, 0.03],
      ])
        tone(f * s, f * s, 0.235, v * s, 0.013)
    } else if (name === 'caught' || name === 'dogCatch' || name === 'catCatch') {
      tone(490, 83, 0.85, 0.22, 0, 'triangle')
      tone(368, 62, 0.85, 0.13, 0.08)
      swish()
      if (name !== 'caught') crowd((name === 'catCatch' ? 6.5 : 7.9) - (n % 2) * 0.7, 0.69, 0.69, 1.065, 1.48)
    } else if (name === 'perfect') {
      crowd(n % 2 ? 0 : 0.6, 0.57, 0.94, 1, 0.035)
      tone(212, 65, 0.33, 0.23)
      tone(720, 1780, 0.26, 0.12, 0.19)
      tone(2180, 2200, 0.26, 0.13, 0.31)
      tone(2880, 2750, 0.4, 0.09, 0.36)
    } else {
      if (name === 'lap') {
        if (n >= 4) crowd(2.2, 3.47, n >= 9 ? 0.53 : 0.34, n >= 9 ? 1.065 : 0.98, 0.025)
        else if (n >= 2) crowd(1.2, 0.98, 0.65, 1.05, 0.08)
        else crowd(0, 0.57, 0.7)
      }
      if (name === 'pair' && n >= 7) crowd(1.2, 0.98, 0.47, 0.93 + (n % 4) * 0.045)
      const notes =
        {
          lap: [523, 659, 784, 1047],
          best: [784, 1047, 1319, 1568, 2093],
          close: [1250, 1800, 2200],
          pair: [920, 1380, 1840, 2160],
          end: [440, 349, 294, 220],
          avoid: [660 * 2 ** (Math.min(10, n) / 12)],
        }[name] || []
      notes.forEach((f, i) => {
        tone(f, f, 0.32, 0.115, i * 0.075)
        tone(f * 2, f * 2, 0.14, 0.028, i * 0.075)
      })
    }
  }
  // Exports bypass the shared output buses. Match their mix without
  // registering an offline context or recording audio from other games.
  function levels() {
    const mix = window.AsobiRoom?.levels
    const master = settings.mute || mix?.muted ? 0 : (mix?.master ?? 100) / 100
    return {
      music: master * (mix?.music ?? 100) / 100,
      fx: master * (mix?.effects ?? 100) / 100,
    }
  }
  function audible() {
    const gain = levels()
    return !!ctx && (gain.music * settings.music > 0 || gain.fx * settings.fx > 0)
  }
  // Reuse decoded buffers and the same synthesis graph in a separate
  // timeline. Drawing a frame may take longer than playing one on a phone.
  async function render(length, cues) {
    const context = new OfflineAudioContext(2, Math.ceil(length * 48000), 48000)
    const gain = levels()
    const track = sound(
      { ...settings, music: settings.music * gain.music, fx: settings.fx * gain.fx },
      { context, buffers },
    )
    track.start()
    for (const [t, name, value] of cues) track.play(name, value, t)
    return context.startRendering()
  }
  // A second output of the same in-game mix. Never request microphone
  // access or capture any audio from other browser tabs.
  function record() {
    if (!ctx?.createMediaStreamDestination || !audible()) return null
    const target = ctx.createMediaStreamDestination()
    const gain = levels()
    function route(source, value) {
      const bus = ctx.createGain()
      bus.gain.value = value
      source.connect(bus).connect(target)
      return () => {
        source.disconnect(bus)
        bus.disconnect()
      }
    }
    const removeMusic = route(music, gain.music)
    const removeFx = route(fx, gain.fx)
    return {
      track: target.stream.getAudioTracks()[0],
      close() {
        removeMusic()
        removeFx()
        target.stream.getTracks().forEach((track) => track.stop())
      },
    }
  }
  return {
    start,
    quietCrowd() {
      for (const voice of voices) voice.stop()
      voices.clear()
    },
    apply,
    play,
    record,
    render,
    audible,
    suspend: () => ctx?.suspend().catch(() => {}),
  }
}
