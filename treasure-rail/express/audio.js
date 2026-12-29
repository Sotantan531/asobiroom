// Local score recordings. All mechanical and interface sounds use the audio clock.
const rate = 24000
const rand = () => Math.random() * 2 - 1

// 16 metres of rail at 8 m/s. Two axles 1.44 m apart pass a joint every
// four metres. The filtered grit is independent on the two sides.
function makeRails(ctx) {
  const loop = ctx.createBuffer(2, 2 * rate, rate)
  for (let side = 0; side < 2; side++) {
    const wave = loop.getChannelData(side)
    let low = 0,
      mid = 0
    for (let i = 0; i < wave.length; i++) {
      const n = rand()
      low += 0.024 * (n - low)
      mid += 0.19 * (n - mid)
      wave[i] = (0.49 * low + 0.084 * mid) * Math.min(1, i / 270, (wave.length - i) / 270)
    }
    for (let joint = 0; joint < 4; joint++) {
      for (const axle of [0, 1]) {
        const k = Math.round((0.04 + joint * 0.5 + axle * 0.18 + 0.006 * side) * rate)
        const force = (0.82 + 0.12 * rand()) * (axle ? 0.71 : 1)
        for (let i = 0; i < 0.2 * rate; i++) {
          const t = i / rate
          const knock = 0.29 * Math.sin(820 * t) + 0.14 * Math.sin(1363 * t)
          const rim = 0.072 * Math.sin((5420 + side * 41) * t)
          wave[k + i] +=
            force * (knock * Math.exp(-40 * t) + rim * Math.exp(-23 * t) + 0.28 * rand() * Math.exp(-143 * t))
        }
      }
    }
  }
  return loop
}

export function createAudio() {
  const tracks = new Map()
  const pending = new AbortController()
  let ctx, score, effects, rails, noise, playing, rolling
  let disposed = false,
    wanted = 'off',
    lastSpeed = 0

  function syncMusic() {
    if (!ctx || disposed || playing?.key === wanted) return
    const now = ctx.currentTime
    if (playing) {
      const { source, gain } = playing
      gain.gain.setTargetAtTime(0, now, 0.032)
      source.stop(now + 0.17)
      playing = null
    }
    const buffer = tracks.get(wanted)
    if (!buffer) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = wanted === 'ride'
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, now)
    gain.gain.setTargetAtTime(source.loop ? 0.46 : 0.82, now, 0.014)
    source.connect(gain).connect(score)
    playing = { source, gain, key: wanted }
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      // An old fade-out must never cancel a later cue.
      if (playing?.source === source) {
        playing = null
        wanted = 'off'
      }
    }
    source.start()
  }

  async function load(key) {
    // Reserve the entry while decoding to coalesce repeated input gestures.
    tracks.set(key, null)
    try {
      const response = await fetch(new URL('../' + key + '.mp3', import.meta.url), { signal: pending.signal })
      if (!response.ok) throw new Error('Unavailable recording')
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
      if (disposed) return
      tracks.set(key, buffer)
      if (wanted === key) syncMusic()
    } catch {
      // A missing optional recording must leave the other bus usable.
      tracks.delete(key)
    }
  }

  function unlock() {
    const room = globalThis.AsobiRoom
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext
    if (disposed || !Context || !room?.output || room.clock?.paused || document.hidden) return
    try {
      if (!ctx) {
        ctx = new Context({ latencyHint: 'interactive' })
        score = room.output(ctx, 'music')
        effects = room.output(ctx, 'effects')
        noise = ctx.createBuffer(1, rate * 2, rate)
        const data = noise.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = rand()
        rails = makeRails(ctx)
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
      for (const key of ['ride', 'win']) if (!tracks.has(key)) load(key)
    } catch {
      dispose()
    }
  }

  function music(key) {
    wanted = key === 'ride' || key === 'win' ? key : 'off'
    syncMusic()
  }

  // No scheduling on idle frames. Smooth changes in playback speed prevent
  // frame rate jitter becoming audible, including on a low power phone.
  function run(speed) {
    if (!ctx || disposed) return
    const v = Math.max(0, Math.min(22, speed || 0))
    if (v === lastSpeed || (v && lastSpeed && Math.abs(v - lastSpeed) < 0.07)) return
    lastSpeed = v
    const now = ctx.currentTime
    if (!v) {
      rolling.gain.gain.setTargetAtTime(0, now, 0.025)
      rolling.source.stop(now + 0.14)
      rolling = null
      return
    }
    if (!rolling) {
      const source = ctx.createBufferSource()
      source.buffer = rails
      source.loop = true
      source.playbackRate.value = Math.max(0.3, v / 8)
      const gain = ctx.createGain()
      gain.gain.value = 0
      source.connect(gain).connect(effects)
      source.onended = () => {
        source.disconnect()
        gain.disconnect()
      }
      source.start()
      rolling = { source, gain }
    }
    rolling.source.playbackRate.setTargetAtTime(Math.max(0.3, v / 8), now, 0.055)
    rolling.gain.gain.setTargetAtTime(0.065 + 0.23 * Math.sqrt(v / 22), now, 0.039)
  }

  function play(key) {
    const room = globalThis.AsobiRoom
    if (!ctx || disposed || document.hidden || room?.clock?.paused || room?.levels?.muted) return
    const at = ctx.currentTime
    const pitch = 1 + 0.028 * rand()
    // Short resonances and moving bands of noise share an attack/decay
    // envelope and stereo placement. The band centre can sweep independently.
    function voice(delay, duration, from, to, volume, pan = 0, endPan = pan, band = 0, attack = 0.003) {
      const start = at + delay,
        end = start + duration
      const source = band ? ctx.createBufferSource() : ctx.createOscillator()
      const gain = ctx.createGain()
      const spatial = ctx.createStereoPanner?.()
      let node = source
      if (band) {
        source.buffer = noise
        node = ctx.createBiquadFilter()
        node.type = 'bandpass'
        node.Q.value = band
        source.connect(node)
      }
      node.frequency.setValueAtTime(from * pitch, start)
      node.frequency.exponentialRampToValueAtTime(to * pitch, end)
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(volume, start + attack)
      gain.gain.exponentialRampToValueAtTime(0.0001, end)
      node.connect(gain)
      if (spatial) {
        spatial.pan.setValueAtTime(pan, start)
        spatial.pan.linearRampToValueAtTime(endPan, end)
        gain.connect(spatial).connect(effects)
      } else gain.connect(effects)
      source.onended = () => {
        source.disconnect()
        if (band) node.disconnect()
        gain.disconnect()
        spatial?.disconnect()
      }
      source.start(start)
      source.stop(end + 0.005)
    }
    const latch = (d, p) => {
      voice(d, 0.098, 322, 175, 0.12, p)
      voice(d, 0.155, 1140, 1001, 0.044, p)
      voice(d, 0.095, 5100, 1210, 0.115, p, p, 1.1)
    }
    switch (key) {
      case 'wrench':
        latch(0,-.27)
        voice(.023,.093,2100,1480,.045,.35)
        voice(.017,.077,330,187,.09,.22)
        break
      case 'couple':
        latch(0,.32)
        latch(.063,-.24)
        voice(.102,.44,1923,1865,.067,-.1,.63)
        voice(.101,.37,4050,3990,.032,.23,-.12)
        voice(.102,.46,980,3470,.112,-.65,.7,1.8,.057)
        break
      case 'stamp':
        voice(0,.084,209,86,.26,-.08)
        voice(.004,.112,1563,181,.22,.3,-.16,.65)
        voice(.071,.18,4208,2027,.052,.32,-.7,1.4)
        break
      case 'tap':
        voice(0, 0.105, 730, 381, 0.091)
        voice(0, 0.055, 3150, 2222, 0.076, 0, 0, 0.85)
        break
      case 'tick':
        voice(0, 0.088, 1516, 1371, 0.097)
        voice(0.006, 0.059, 5840, 2931, 0.082, 0, 0, 1.4)
        break
      case 'start':
        latch(0, -0.22)
        voice(0.034, 0.42, 1100, 236, 0.173, 0.16, -0.14, 1.3, 0.042)
        voice(0.064, 0.62, 971, 955, 0.071)
        voice(0.065, 0.41, 2459, 2432, 0.037)
        break
      case 'switch': {
        const p = 0.48 * rand()
        latch(0, p)
        voice(0.012, 0.181, 630, 3421, 0.158, p, -p, 1, 0.041)
        latch(0.084, -p)
        break
      }
      case 'rush':
        voice(0, 0.65, 163, 1135, 0.31, -0.79, 0.8, 1, 0.145)
        voice(0.033, 0.66, 1554, 422, 0.18, 0.71, -0.68, 1.4, 0.162)
        voice(0.124, 0.38, 120, 43, 0.139)
        break
      case 'break':
        voice(0, 0.73, 149, 35, 0.225)
        voice(0.007, 0.75, 1600, 129, 0.48, 0, 0, 0.62)
        for (let i = 0; i < 9; i++) {
          const pan = 0.86 * rand()
          const f = 422 + 221 * rand()
          voice(0.021 + i * i * 0.007, 0.163, f, f * 0.51, 0.107, pan)
          voice(0.023 + i * i * 0.007, 0.15, f * 7, f * 2, 0.118, pan, pan, 1.4)
        }
        break
      case 'gem':
        // A glassy strike, its inharmonic partials and a short stereo echo.
        voice(0, 0.56, 1254, 1231, 0.112, -0.23)
        voice(0.001, 0.36, 3091, 3080, 0.044, 0.23)
        voice(0.052, 0.37, 1243, 1231, 0.039, 0.53)
        voice(0.018, 0.33, 7200, 2712, 0.096, -0.3, 0.74, 1.9, 0.044)
        break
      case 'warp':
        voice(0, 0.93, 192, 4212, 0.246, -0.94, 0.89, 1.2, 0.4)
        voice(0.05, 1.12, 311, 5140, 0.242, 0.94, -0.86, 0.96, 0.43)
        voice(0.26, 0.48, 144, 1342, 0.064, 0, 0, 0, 0.18)
        voice(0.48, 0.46, 155, 45, 0.193)
        break
      case 'open':
        latch(0, 0.14)
        voice(0.036, 0.7, 753, 123, 0.23, 0.32, -0.21, 2.5, 0.069)
        voice(0.07, 0.42, 274, 718, 0.048)
        voice(0.33, 0.58, 2272, 6992, 0.181, -0.66, 0.69, 1.1, 0.12)
        voice(0.36, 0.92, 1612, 1600, 0.062)
        voice(0.364, 0.76, 3983, 3970, 0.027)
        break
      case 'stop':
        voice(0, 0.47, 2785, 233, 0.211, -0.28, 0.28, 2.5, 0.043)
        voice(0.012, 0.39, 798, 181, 0.061, 0.21)
        voice(0.207, 0.32, 166, 59, 0.14)
        latch(0.217, -0.11)
        break
    }
  }

  function dispose() {
    if (disposed) return
    disposed = true
    pending.abort()
    tracks.clear()
    if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {})
    ctx = score = effects = rails = noise = playing = rolling = null
  }

  return { unlock, music, play, run, dispose }
}
