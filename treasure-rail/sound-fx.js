import { buzzer, smooth, startCue, titleCue, tuning } from './ride.mjs'

const rate = 24000
const rand = () => Math.random() * 2 - 1

// A spinning overtone sweeps up with the cards, then rings like a small
// piece of metal. Integrate pitch so the sweep can stop without a click.
export function makeQuizEffects(ctx) {
  const clip = (duration) => ctx.createBuffer(1, Math.round(rate * duration), rate)
  const choices = clip(1.48)
  const rightBell = clip(1.34)
  const facts = clip(0.79)
  const { sin, exp, PI } = Math
  const tau = 2 * PI
  const sweep = choices.getChannelData(0)
  let phase = 0
  let turn = 0
  let rush = 0
  let last = 0
  let dust = 0
  let ring = 0
  for (let i = 0; i < sweep.length; i++) {
    const t = i / rate
    const k = Math.min(1, t / 0.244)
    const tail = Math.max(0, t - 0.244)
    const hz = 1400 * exp(3.16 * (k - 1))
    phase += (tau * hz) / rate
    // A shorter, airier pass races ahead of the main glissando. The
    // faint shimmer left behind is shared with the tail of the strike.
    turn += (tau * 3790 * exp(3.44 * (Math.min(1, t / 0.188) - 1))) / rate
    rush += (tau * 4860 * exp(2.16 * (Math.min(1, t / 0.11) - 1))) / rate
    const airIn = rand()
    dust += 0.48 * (airIn - dust)
    const hiss = (airIn - last) * 0.71
    last = airIn
    ring = 0.72 * ring + 0.28 * dust
    const flutter = sin(phase * 0.008) * 0.34 + sin(phase * 0.003) * 0.23 + ring * 0.62
    const puff = exp(-(((t - 0.103) / 0.109) ** 2)) * smooth(t / 0.04)
    const edge =
      (0.064 * hiss + 0.087 * dust) * puff +
      sin(turn + ring * 1.74) * 0.032 * exp(-(((t - 0.134) / 0.079) ** 2)) * smooth(t / 0.069) +
      sin(rush + dust * 1.89) * 0.025 * exp(-(((t - 0.075) / 0.052) ** 2)) * smooth(t / 0.038)
    const metal =
      (0.021 * sin(2 * phase + flutter) + 0.046 * sin(3 * phase + ring * 0.54)) * exp(-2.61 * tail) +
      0.051 * sin(5 * phase + flutter) * exp(-1.86 * tail) +
      0.01 * sin(6 * phase - flutter) * exp(-3.43 * tail) +
      (0.011 * sin(4.896 * phase - flutter) + 0.023 * hiss) * exp(-2.89 * tail)
    sweep[i] = edge + metal * smooth(t / 0.228) * smooth((choices.duration - t) / 0.38)
  }

  // Two pairs of electronic pips, then one simultaneous, brighter
  // chime on the cut to the comparison. Each has its own release.
  function ping(buffer, at, hz, hold, decay, level, third, fifth) {
    const samples = buffer.getChannelData(0)
    for (let i = Math.round(rate * at); i < samples.length; i++) {
      const t = i / rate - at
      const phase = tau * (hz * t + 0.034 * (1 - exp(-t * 140)))
      const env = smooth(t / 0.006) * exp(-Math.max(0, t - hold) / decay)
      const tone = sin(phase) + third * sin(3 * phase) + fifth * sin(5 * phase)
      samples[i] += level * env * tone * smooth((buffer.duration - i / rate) / 0.09)
    }
  }
  for (const [start, strength] of [
    [0, 1],
    [0.293, 0.92],
  ]) {
    ping(rightBell, start, 891, 0.146, 0.045, 0.147 * strength, 0.55, 0.28)
    ping(
      rightBell,
      start + 0.158,
      713,
      start ? 0.235 : 0.12,
      start ? 0.176 : 0.084,
      0.115 * strength,
      0.81,
      0.2,
    )
  }
  ping(facts, 0, 695, 0.107, 0.093, 0.059, 0.15, 0.09)
  ping(facts, 0, 1049, 0.201, 0.106, 0.092, 0.36, 0.22)
  ping(facts, 0, 1390, 0.207, 0.093, 0.092, 0.33, 0.11)
  return { choices, rightBell, facts }
}

// Two short electronic pips. The upper partials carry the reply through
// the moving wheels, even on speakers with very little bass.
export function makeCountdown(ctx) {
  const chime = ctx.createBuffer(1, Math.round(rate * 0.64), rate)
  const buzz = ctx.createBuffer(1, Math.round(rate * buzzer.length), rate)
  const { sin, exp, PI } = Math
  const tau = 2 * PI
  const bell = chime.getChannelData(0)
  for (const [delay, hz, hold, body] of [
    [0, 788, 0.058, 1],
    [0.08, 579, 0.078, 0.66],
  ]) {
    for (let i = Math.round(delay * rate); i < bell.length; i++) {
      const t = i / rate - delay
      const phase = tau * (hz * t + 0.026 * (1 - exp(-t * 120)))
      const env = smooth(t / 0.004) * exp(-Math.max(0, t - hold) / 0.026)
      const tone = body * sin(phase) + 0.94 * sin(3 * phase) + 0.47 * sin(5 * phase) + 0.16 * sin(7 * phase)
      bell[i] += 0.108 * env * tone
    }
  }
  // Bake the short reflections into the same cancellable sound. Locking
  // a choice cuts the tail too, without affecting the cave ambience.
  const delay = Math.round(rate * 0.158)
  for (let i = delay; i < bell.length; i++) {
    bell[i] += 0.44 * bell[i - delay]
    bell[i] *= smooth((bell.length - 1 - i) / (0.072 * rate))
  }
  const horn = buzz.getChannelData(0)
  for (let i = 0; i < horn.length; i++) {
    const t = i / rate
    // A sharp onset settles to two close, steady frequencies. Their beating
    // gives the alarm a rough edge even on a small phone speaker.
    const attack = 1.68 * (1 - exp(-t / 0.014))
    const p = tau * (736 * t + attack)
    const q = tau * (778 * t + attack)
    const env = smooth(t / 0.005) * smooth((buzzer.length - t) / 0.027)
    const alarm = sin(p) + 0.39 * sin(q) + 0.19 * sin(2 * p) + 0.26 * sin(3 * p) + 0.09 * sin(3 * q)
    horn[i] = 0.122 * env * alarm
  }
  return { chime, buzz }
}

// Four different materials. A low thump couples to the chassis, followed
// by short, high, direction-dependent reflections from the fractured ice,
// the lid latch, or a muffled scatter of packed snow.
export function makeImpacts(ctx) {
  const clips = {}
  const { exp, sin, PI } = Math
  for (const [name, length, count, pitch] of [
    ['frozenFloor', 0.54, 6, 138],
    ['shatter', 0.96, 54, 202],
    ['snowBurst', 0.72, 31, 111],
    ['lid', 0.66, 7, 163],
  ]) {
    const snow = name === 'snowBurst',
      ice = name === 'shatter',
      box = name === 'lid'
    const clip = ctx.createBuffer(2, Math.round(rate * length), rate)
    for (let side = 0; side < 2; side++) {
      const out = clip.getChannelData(side)
      let sand = 0,
        air = 0
      for (let i = 0; i < out.length; i++) {
        const t = i / rate
        const n = rand()
        air += 0.042 * (n - air)
        sand += (snow ? 0.133 : 0.43) * (n - sand)
        const attack = sin(2 * PI * (pitch * t * 0.54 + 1.54 * (1 - exp(-52 * t))))
        const body = 0.34 * attack * exp(-18 * t) + 0.12 * sin(2 * PI * pitch * 1.17 * t) * exp(-12 * t)
        const grit = (sand - air) * (snow ? 1.24 : 0.52) * exp(-(snow ? 6 : 15) * t)
        const metal = sin(2 * PI * (box ? 1040 : 1672) * t) * exp(-14 * t)
        out[i] = (body + grit + (snow ? 0 : 0.13 * metal) + 0.59 * n * exp(-135 * t)) * Math.min(1, t * 2500)
      }
      for (let j = 0; j < count; j++) {
        const start = Math.floor(
          rate *
            (box
              ? j < 3
                ? 0.013 * j
                : 0.214 + 0.019 * (j - 3)
              : 0.015 + Math.random() ** 2 * length * 0.68),
        )
        const hz =
          (ice ? 1040 : box ? 315 : snow ? 160 : 303) + Math.random() ** 2 * (ice ? 3800 : snow ? 530 : 1180)
        const gain = (ice ? 0.093 : snow ? 0.158 : 0.12) * (0.42 + Math.random() * 0.58)
        for (let n = start; n < out.length && n < start + rate * 0.26; n++) {
          const t = (n - start) / rate
          const p = 2 * PI * t * hz
          const tone = sin(p) + 0.48 * sin(p * 1.67) + 0.27 * sin(p * 2.1)
          out[n] +=
            gain *
            (tone * exp(-(snow ? 91 : ice ? 24 : 37) * t) + 1.6 * rand() * exp(-68 * t)) *
            Math.min(1, t * 1900)
        }
      }
      for (let n = 0; n < out.length; n++)
        out[n] = Math.tanh(out[n]) * Math.min(1, (out.length - 1 - n) / 444)
    }
    clips[name] = clip
  }
  return clips
}

// One stereo take for the flying sign. Keep the heavy body centred for
// phone speakers; the air, rattling links and tunnel reflections are wider.
export function makeTitle(ctx) {
  const { sin, exp, PI } = Math
  const tau = 2 * PI
  const flight = titleCue.hit - titleCue.appear
  const strike = Math.round(rate * flight)
  const length = strike + Math.round(rate * 1.28)
  const clip = ctx
    ? ctx.createBuffer(2, length, rate)
    : new AudioBuffer({ numberOfChannels: 2, length, sampleRate: rate })
  for (let ch = 0; ch < 2; ch++) {
    const wave = clip.getChannelData(ch)
    let low = 0,
      air = 0,
      grit = 0
    for (let i = 0; i < wave.length; i++) {
      const t = (i - strike) / rate
      const p = Math.min(1, i / strike)
      const n = rand()
      low += 0.032 * (n - low)
      air += (0.055 + 0.39 * p ** 3) * (n - air)
      grit += 0.17 * (n - grit)
      const rush = (air - low) * 0.39 + low * 0.52
      wave[i] = rush * p ** 2.7 * exp(-31 * Math.max(0, t))
      if (t < 0) continue
      // A sharp edge, two short wooden resonances, and a descending bass
      // impact with an audible midrange component even without a subwoofer.
      const phase = tau * (53 * t + 2.5 * (1 - exp(-49 * t)))
      const boom = (sin(phase) + 0.46 * sin(phase * 2.02) + 0.23 * sin(phase * 3.11)) * exp(-4.65 * t)
      const wood = (sin(tau * 219 * t) + 0.68 * sin(tau * (361 + 3 * ch) * t)) * exp(-17 * t)
      const snap = n * exp(-93 * t) + 1.8 * grit * exp(-12 * t)
      wave[i] += Math.min(1, t * 620) * (0.5 * boom + 0.17 * wood + 0.35 * snap + 0.36 * low * exp(-4 * t))
    }
    for (const [at, hz, volume] of [
      [0, 808, 0.085],
      [0.038, 1384, 0.055],
      [0.091, 1830, 0.048],
      [0.168, 1113, 0.03],
    ]) {
      const start = strike + Math.round(rate * at)
      for (let i = 0; i < rate * 0.47; i++) {
        const t = i / rate,
          a = tau * (hz + ch * 7) * t
        wave[start + i] +=
          volume *
          (sin(a) + 0.57 * sin(1.64 * a) + 0.25 * sin(2.71 * a)) *
          Math.min(1, t * 900) *
          exp(-15 * t)
      }
    }
    const delay = Math.round(rate * (0.117 + ch * 0.022))
    let room = 0
    for (let i = delay; i < wave.length; i++) {
      room += 0.29 * (wave[i - delay] - room)
      wave[i] = (wave[i] + room * 0.24) * Math.min(1, (wave.length - 1 - i) / 1800)
    }
  }
  return clip
}

// A taut link parts in the middle, then each loose end whips against its post.
// The secondary impacts travel outwards in stereo and decay into the cavern.
export function makeSnap(ctx) {
  const clip = ctx.createBuffer(2, rate * 0.84, rate)
  const { sin, exp, PI } = Math
  for (let side = 0; side < 2; side++) {
    for (const [at, hz, force] of [
      [0, 735, 0.42],
      [0.043, 1892, 0.16],
      [0.195, 1212, 0.14],
      [0.28, 910, 0.19],
      [0.357, 1745, 0.09],
      [0.468, 1380, 0.06],
    ]) {
      const onset = Math.round((at + (at ? side * 0.023 : 0)) * rate)
      const near = clip.getChannelData(side)
      const far = clip.getChannelData(1 - side)
      for (let i = onset; i < near.length && i < onset + rate * 0.35; i++) {
        const t = (i - onset) / rate
        const a = 2 * PI * (hz + side * 18) * t
        const ring = sin(a) + 0.61 * sin(1.83 * a) + 0.48 * sin(3.17 * a)
        const crack = rand() * exp(-82 * t) + 0.79 * sin(2 * PI * (270 - 940 * t) * t) * exp(-44 * t)
        const sample = force * (crack + 0.42 * ring * exp(-19 * t)) * Math.min(1, t * 2500)
        near[i] += sample
        far[i] += 0.28 * sample
      }
    }
  }
  return clip
}

// Stone sliding in a mortise. Match the scrape to the derivative of
// the gate's smoothstep, with a separate thud as it meets the stop.
export function makeGate(ctx) {
  const travel = startCue.gate - startCue.snap
  const clip = ctx.createBuffer(2, Math.round(rate * (travel + 0.26)), rate)
  const { sin, PI, exp } = Math
  for (let ch = 0; ch < 2; ch++) {
    const wave = clip.getChannelData(ch)
    let low = 0,
      dust = 0,
      phase = 0
    for (let i = 0; i < wave.length; i++) {
      const t = i / rate
      const u = Math.min(1, t / travel)
      const speed = 4 * u * (1 - u)
      const noise = rand()
      low += 0.025 * (noise - low)
      dust += 0.226 * (noise - dust)
      phase += ((2 * PI) / rate) * (43 + 16 * speed + 4.5 * low + 0.64 * ch)
      const rub = 0.67 + 0.19 * sin(phase * 0.179) + 0.14 * sin(phase * 0.446)
      const scrape = low * 0.83 + 0.119 * (dust - low) + 0.046 * sin(phase) + 0.021 * sin(phase * 2.278)
      const age = Math.max(0, t - travel)
      const knock = 0.29 * sin(2 * PI * (64 * age + 0.65 * (1 - exp(-88 * age)))) + 0.34 * dust + 0.37 * low
      wave[i] =
        speed * rub * scrape + knock * smooth(age / 0.006) * exp(-19 * age) * smooth((0.26 - age) / 0.084)
    }
  }
  return clip
}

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

// Render the falling title once. Spacing stays sample-accurate even when a
// slow frame straddles several letters. Only one pausable source is needed.
export function makeLoss(ctx) {
  const rate = 18000
  const { sin, exp, PI } = Math
  const tau = 2 * PI
  const clip = (seconds) => {
    const length = Math.round(seconds * rate)
    return ctx
      ? ctx.createBuffer(2, length, rate)
      : new AudioBuffer({ numberOfChannels: 2, length, sampleRate: rate })
  }
  const gameOver = clip(tuning.wrong - tuning.gameOver)
  const portcullis = clip(1.48),
    surf = clip(1.68),
    rockslide = clip(1.43),
    steam = clip(1.52)
  const last = tuning.letterImpact + 7 * tuning.letterStep
  for (let ch = 0; ch < 2; ch++) {
    const dir = ch ? 1 : -1
    const title = gameOver.getChannelData(ch)
    const grille = portcullis.getChannelData(ch)
    const rubble = rockslide.getChannelData(ch)
    const hiss = steam.getChannelData(ch)
    const spray = surf.getChannelData(ch)
    // The same mass has a lower, much longer ring on the last blow.
    function blow(wave, at, hz, level, heavy) {
      const start = Math.round(at * rate)
      const end = Math.min(wave.length - start, rate * (heavy ? 0.97 : 0.214))
      const span = heavy ? 0.62 : 0.158
      let grit = 0
      for (let j = 0; j < end; j++) {
        const t = j / rate
        const n = rand()
        grit += 0.41 * (n - grit)
        const phase = tau * hz * t
        const ring = sin(phase) + 0.73 * sin(phase * 1.621) + 0.46 * sin(phase * 2.845)
        const drum = sin(tau * ((heavy ? 53 : 97) * t + 2.37 * (1 - exp(-82 * t))))
        const steel = (heavy ? 0.27 : 0.44) * ring * exp((-2.85 * t) / span)
        const body = drum * exp((-3.7 * t) / span) + 0.9 * grit * exp((-8 * t) / span)
        const snap = n * 0.62 * exp(-115 * t)
        wave[start + j] += level * (steel + body + snap) * Math.min(1, j / 22)
      }
    }
    for (let k = 0; k < 8; k++) {
      const at = k * tuning.letterStep
      const pan = ((k % 4) - 1.5) * 0.28 * dir
      const end = k === 7
      let gust = 0
      for (let i = 0; i < rate * tuning.letterImpact; i++) {
        const p = i / (rate * tuning.letterImpact)
        gust += (rand() - gust) * (0.032 + 0.33 * p * p)
        const rush = gust + 0.106 * sin(p * (1340 - (483 + 21 * k) * p))
        title[Math.round(at * rate) + i] +=
          (k === 0 || k === 4 ? 0.24 : 0.13) * (1 + pan) * rush * sin(PI * p) ** 2
      }
      const hz = (end ? 253 : 673 + 171 * sin(3.94 * k)) + 2 * dir
      blow(title, at + tuning.letterImpact, hz, end ? 0.395 : 0.223 * (1 + pan), end)
    }
    // The last impact rolls away under the orchestral tail. Leave room
    // for the low brass, especially on phone speakers.
    let roar = 0
    const start = Math.round(last * rate)
    for (let i = start; i < title.length; i++) {
      const t = (i - start) / rate
      roar += 0.027 * (rand() - roar)
      const envelope = Math.min(1, t * 38) * exp(-3.7 * t * t)
      title[i] += envelope * 0.57 * roar
      // A glancing scrape follows the highlight across the letters.
      const u = (t - 0.26) / 0.67
      if (u > 0 && u < 1)
        title[i] +=
          0.048 * sin(PI * u) ** 2 * (1 + dir * (2 * u - 1)) * (roar * 4 + sin((13730 - 4200 * u) * u) * 0.09)
    }
    // The lattice races down the guides before ringing against the sill.
    const gate = 0.38
    for (let j = 0; j < 7; j++) blow(grille, 0.04 * j, 1234 + 497 * rand(), 0.045, false)
    blow(grille, gate, 492 + dir * 4, 0.272, true)
    for (let i = 0; i < grille.length; i++) {
      const t = i / rate - gate
      if (t < 0) {
        const p = t / gate + 1
        grille[i] += 0.053 * sin(5190 * p - (1432 + dir * 2) * p * p) * p * (1 + 0.7 * sin(77 * p))
      } else {
        const chime =
          sin(tau * t * (1238 + dir * 9)) + 0.62 * sin(tau * t * 1963) + 0.35 * sin(tau * t * 3678)
        grille[i] += 0.149 * exp(-7.42 * t) * chime
      }
    }
    // A crack under the last sleeper, followed by boulders and chips
    // striking alternating walls as the bed of the railway gives way.
    blow(rubble, 0, 187, 0.183, false)
    blow(rubble, 0.2, 98, 0.239, true)
    let rumble = 0
    for (let i = 0; i < rubble.length; i++) {
      const t = i / rate
      rumble += (rand() - rumble) * 0.036
      rubble[i] += rumble * 1.17 * Math.min(t * 5, 1) * exp(-2.48 * Math.max(t - 0.23, 0))
    }
    for (let i = 0; i < 36; i++) {
      const t = 0.074 + (i / 36) ** 1.48 * 1.14 + rand() * 0.021
      const pan = 1 + dir * 0.57 * sin(3.68 * i)
      const level = (0.092 + 0.033 * rand()) * pan * exp(-1.62 * t)
      blow(rubble, t, 365 + 254 * rand(), level, false)
    }
    // Unequal wall reflections scatter the transients into a stereo tail.
    for (const wave of [title, grille, rubble]) {
      const delay = Math.round(rate * (0.079 + dir * 0.009))
      let wall = 0
      for (let i = delay; i < wave.length; i++) {
        wall += 0.29 * (wave[i - delay] - wall)
        wave[i] = Math.tanh(wave[i] + 0.4 * wall) * Math.min(1, (wave.length - i) / (rate * 0.14))
      }
    }
    let vapour = 0,
      pressure = 0
    for (let i = 0; i < hiss.length; i++) {
      const t = i / rate
      const n = rand()
      vapour += (n - vapour) * 0.38
      const steamJet = 0.24 * (n - vapour) + 0.23 * vapour
      // The impact compresses the melt, then the near rim folds back in.
      pressure += (n - pressure) * 0.047
      const body = sin(tau * (46 * t + 1.8 * (1 - exp(-48 * t))))
      const slap = exp(-9.5 * Math.abs(t - 0.32 - dir * 0.026))
      hiss[i] =
        Math.min(1, t * 135) *
        (steamJet * exp(-3.35 * t) +
          0.265 * body * exp(-9.2 * t) +
          pressure * (1.53 * exp(-5.1 * t) + 0.78 * slap))
    }
    // Three receding slaps break through a drain of smaller bubbles.
    let low = 0,
      mid = 0
    for (let i = 0; i < spray.length; i++) {
      const t = i / rate
      const n = rand()
      low += 0.049 * (n - low)
      mid += 0.34 * (n - mid)
      const wave = Math.max(0, sin(11.9 * t + 1.38 + dir * 0.63))
      spray[i] = (low * 1.08 + mid * 0.22) * exp(-2.48 * t) * (0.22 + 0.91 * wave) * Math.min(1, t * 124)
    }
    // Cache sizes of popping bubbles, scattering each across both landings.
    const pop = new Float32Array(Math.ceil(rate * 0.068))
    for (let j = 0; j < 12; j++) {
      const hz = 125 + 500 * ((j + 0.5) / 12) ** 2
      for (let i = 0; i < pop.length; i++) {
        const t = i / rate
        pop[i] = exp(-69 * t) * sin(tau * hz * t * (1 + 9 * t))
      }
      for (let n = 0; n < 10; n++) {
        const offset = Math.floor((hiss.length - pop.length) * Math.random() ** 2)
        const amplitude = 0.187 * (1 - offset / hiss.length)
        for (let i = 0; i < pop.length; i++) {
          hiss[offset + i] += amplitude * pop[i]
          if (2 * i < pop.length) spray[offset + i] += 0.54 * amplitude * pop[2 * i]
        }
      }
    }
  }
  return { gameOver, portcullis, steam, surf, rockslide }
}

// Pre-render impacts into three short stereo buffers. Large pieces of stone
// break first. The little fragments tumble outwards, muffled by the water.
export function makeTreasury(ctx) {
  const fracture = ctx.createBuffer(2, 0.91 * rate, rate)
  const scatter = ctx.createBuffer(2, 1.27 * rate, rate)
  const shower = ctx.createBuffer(2, 1.89 * rate, rate)
  const tau = 2 * Math.PI
  function strike(buffer, time, duration, pan, level, hz, stone = false) {
    const start = Math.round(time * rate)
    const l = buffer.getChannelData(0)
    const r = buffer.getChannelData(1)
    const left = level * Math.sqrt((1 - pan) / 2)
    const right = level * Math.sqrt((1 + pan) / 2)
    let rumble = 0
    for (let i = 0; i < Math.min(duration * rate, l.length - start); i++) {
      const t = i / rate
      const u = t / duration
      const phase = t * tau * hz
      const noise = rand()
      rumble += (noise - rumble) * (0.032 + 0.11 * (1 - u) ** 4)
      const wave = stone
        ? 2.3 * rumble + 0.54 * Math.sin(phase * (1 - 0.28 * u)) + noise * Math.exp(-t * 140) * 0.51
        : Math.sin(phase) +
          0.42 * Math.sin(phase * 1.87) +
          (0.29 * Math.sin(phase * 2.48) + 0.67 * noise) * Math.exp(-t * 112)
      const v = wave * Math.min(1, t * 3200) * Math.exp(-u * 6.1) * (1 - u)
      l[i + start] += left * v
      r[i + start] += right * v
    }
  }
  // A dry, short crack at contact, then a lower, heavier transmission
  // through the axle as the two halves push apart. The second harmonic
  // gives the body of the blow some presence on a phone speaker.
  strike(fracture, 0, 0.09, 0, 0.37, 1230, true)
  strike(fracture, 0.004, 0.86, 0, 0.56, 76, true)
  strike(fracture, 0.042, 0.54, 0, 0.34, 152, true)
  strike(fracture, 0.119, 0.74, -0.16, 0.31, 62, true)
  for (let j = 0; j < 17; j++) {
    const t = j / 17
    strike(
      fracture,
      0.036 + 0.54 * t ** 1.22,
      0.33,
      (j % 2 ? -1 : 1) * (0.3 + t * 0.65),
      0.23 * (1 - t),
      142 + 460 * t + rand() * 26,
      true,
    )
  }
  for (const clip of [scatter, shower]) {
    const heavy = clip === shower
    const count = heavy ? 62 : 28
    for (let i = 0; i < count; i++) {
      const x = i / count
      const pan = rand() * 0.92
      const t = (heavy ? 1.46 : 0.88) * x ** 1.17
      const hz = 2780 + rand() * 1420
      const level = (0.074 + 0.036 * rand()) * (1 - 0.61 * x)
      strike(clip, t, 0.26, pan, level, hz)
      strike(clip, t + 0.092 + rand() * 0.055, 0.16, pan * 0.81, level * 0.52, hz * 1.05)
    }
  }
  return { fracture, scatter, shower }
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
