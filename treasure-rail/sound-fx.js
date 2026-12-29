import { tuning } from './ride.mjs'

const rate = 24000
const rand = () => Math.random() * 2 - 1

// At nominal speed both axles pass four joints every two seconds.
// Match the 9-sleeper splice spacing in the swept steel mesh.
export const jointSpeed = 2 * 9 * tuning.tie
export function makeRails(ctx) {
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
        const k = Math.round((0.04 + joint * 0.5 + axle * (1.44 / jointSpeed) + 0.006 * side) * rate)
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

export function makeEffects(ctx, noise, effects) {
  return function play(key, side = 0) {
    const room = globalThis.AsobiRoom
    if (ctx.state === 'closed' || document.hidden || room?.clock?.paused || room?.levels?.muted) return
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
      case 'tap':
        voice(0, 0.105, 730, 381, 0.091)
        voice(0, 0.055, 3150, 2222, 0.076, 0, 0, 0.85)
        break
      case 'chain':
        voice(0, 0.47, 1982, 337, 0.24, -0.37, 0.37, 0.95, 0.15)
        for (let i = 0; i < 5; i++) latch(i * 0.059, (i % 2 ? 1 : -1) * 0.64)
        voice(0.264, 0.51, 168, 48, 0.22)
        break
      case 'panels':
        for (const pan of [-1, 1]) {
          voice(0, 0.44, 255, 1912, 0.29, pan, pan * 0.3, 0.95, 0.13)
          latch(0.169, pan * 0.43)
        }
        break
      case 'lock':
        latch(0, side * 0.5)
        voice(0, 0.56, 1310, 271, 0.4, side * 0.61, 0, 1, 0.13)
        voice(0.17, 0.34, 125, 52, 0.18)
        latch(0.18, 0)
        break
      case 'timeout':
        voice(0, 0.51, 795, 168, 0.135)
        for (const p of [-1, 1]) voice(0, 0.55, 1290, 273, 0.25, 0, p, 1, 0.16)
        break
      case 'points': {
        // A pair of wheels hits the frog, then the flanges drag into the bend.
        const p = side * 0.8
        latch(0, -p * 0.38)
        latch(0.064, p * 0.25)
        voice(0, 0.34, 243, 82, 0.19, 0, p)
        voice(0.031, 0.68, 680, 2857, 0.36, -p, p, 1.1, 0.21)
        voice(0.08, 1.12, 1090, 1475, 0.24, 0, p, 14, 0.31)
        break
      }
      case 'splice':
        latch(0, side * 0.4)
        voice(0, 0.33, 182, 54, 0.17, side * 0.4, 0)
        voice(0.012, 0.4, 2620, 410, 0.24, -side * 0.57, 0, 1, 0.08)
        break
      case 'connect':
        // The two lengths of steel snap into place above the chasm.
        for (const p of [-1, 1]) {
          voice(0, 0.45, 235, 2070, 0.34, p, 0, 1.25, 0.125)
          latch(0.14, p * 0.29)
          voice(0.14, 0.45, 948, 918, 0.057, p * 0.29)
        }
        voice(0.14, 0.43, 184, 51, 0.22)
        break
      case 'heart':
        voice(0, 0.32, 118, 46, 0.18, -0.05, 0, 0, 0.026)
        voice(0.14, 0.25, 109, 42, 0.13, 0.05, 0, 0, 0.031)
        break
      case 'impact':
        voice(0, 0.98, 138, 39, 0.28)
        voice(0, 0.66, 843, 88, 0.64, 0.3, -0.3, 0.85)
        latch(0.07, 0.27)
        latch(0.11, -0.32)
        break
      case 'tick':
        voice(0, 0.105, 1516, 1371, 0.12)
        voice(0, 0.24, 228, 85, 0.13)
        voice(0.006, 0.059, 5840, 2931, 0.082, 0, 0, 1.4)
        break
      case 'start':
        latch(0, -0.22)
        voice(0.034, 0.42, 1100, 236, 0.173, 0.16, -0.14, 1.3, 0.042)
        voice(0.064, 0.62, 971, 955, 0.071)
        voice(0.065, 0.41, 2459, 2432, 0.037)
        break
      case 'switch': {
        const p = side * 0.53
        latch(0, -p)
        voice(0.012, 0.181, 630, 3421, 0.158, -p, p, 1, 0.041)
        latch(0.084, p)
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
        voice(0, 0.31, 3070, 582, 0.34, 0.55, 0.21, 11, 0.13)
        voice(0.02, 0.26, 1390, 662, 0.049, -0.31, -0.09, 0, 0.085)
        voice(0.012, 0.39, 798, 181, 0.061, 0.21)
        voice(0.207, 0.32, 166, 59, 0.14)
        latch(0.217, -0.11)
        break
    }
  }
}
