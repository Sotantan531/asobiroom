// Everything is synthesized on the first user gesture. The detuned low
// score stays below the moving HRTF footsteps and distant voices.
import { distance, hearingRange, relativeSound, enemyFootVolume } from './layout.js?v=20261223garden';

export function soundscape(prefs) {
  let ac,
    master,
    game,
    windBuffer,
    air,
    crumble,
    pulseAt = 0,
    lastAccent = -1;
  const track = (role) => globalThis.AsobiRoom?.output(ac, role, master) ?? master;
  const voices = new Map(),
    activeSteps = new Set();
  const enabled = () => ac && prefs.sound && prefs.volume > 0;
  function unlock() {
    if (!ac && prefs.sound) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain();
        master.connect((globalThis.AsobiRoom?.output(ac, 'master') ?? ac.destination));
        master.gain.value = (0.89 * prefs.volume) / 100;
      } catch {
        ac = null;
      }
    }
    if (ac?.state === 'suspended' || ac?.state === 'interrupted') ac.resume().catch(() => {});
  }
  function volume() {
    if (!ac) return;
    master.gain.setTargetAtTime(prefs.sound ? (0.89 * prefs.volume) / 100 : 0, ac.currentTime, 0.018);
  }
  function voice(src, nodes, positioned = null) {
    if (voices.size >= 56) {
      const victim = Array.from(voices.keys()).find((x) => !x.loop);
      if (victim) voices.get(victim)(true);
    }
    function release(stop) {
      if (!voices.delete(src)) return;
      if (positioned) activeSteps.delete(positioned);
      src.onended = null;
      if (stop)
        try {
          src.stop();
        } catch {}
      src.disconnect();
      for (const n of nodes) n?.disconnect();
    }
    voices.set(src, release);
    src.onended = () => release(false);
  }
  function stop() {
    for (const release of voices.values()) release(true);
    game = null;
  }
  function noise(duration, fn) {
    const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * duration), ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = fn(i / ac.sampleRate, Math.random() * 2 - 1);
    return b;
  }
  function note(hz, duration, peak, delay = 0, end = hz, wave = 'sine', pan = 0, rise = 0.009, role = 'effects') {
    const src = ac.createOscillator(),
      g = ac.createGain(),
      at = ac.currentTime + delay;
    const spatial = pan ? ac.createStereoPanner?.() : null;
    src.type = wave;
    src.frequency.setValueAtTime(hz, at);
    if (end !== hz) src.frequency.exponentialRampToValueAtTime(end, at + duration);
    g.gain.setValueAtTime(0.00001, at);
    g.gain.linearRampToValueAtTime(peak, at + rise);
    g.gain.exponentialRampToValueAtTime(0.00001, at + duration);
    src.connect(g);
    if (spatial) {
      spatial.pan.value = pan;
      g.connect(spatial).connect(track(role));
    } else g.connect(track(role));
    voice(src, [g, spatial]);
    src.start(at);
    src.stop(at + duration + 0.025);
  }
  function gust(len, start, end, peak, when = 0) {
    air ??= noise(1, (_, x) => x);
    const src = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain(),
      at = ac.currentTime + when;
    src.buffer = air;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(start, at);
    f.frequency.exponentialRampToValueAtTime(end, at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + 0.013);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(f).connect(g).connect(track('effects'));
    voice(src, [f, g]);
    src.start(at);
    src.stop(at + len);
  }
  function wind() {
    let v = 0;
    windBuffer ??= noise(2, (_, n) => (v = (v + n * 0.06) / 1.025));
    const src = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    src.buffer = windBuffer;
    src.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 180;
    g.gain.value = 0;
    g.gain.setTargetAtTime(0.075, ac.currentTime, 0.22);
    src.connect(f).connect(g).connect(track('effects'));
    voice(src, [f, g]);
    src.start();
  }
  function begin(g, resume = false) {
    stop();
    unlock();
    if (!enabled()) return;
    game = g;
    lastAccent = -1;
    volume();
    wind();
    pulseAt = g.clock + 0.18;
    if (!resume) {
      note(160, 0.4, 0.064, 0, 80);
      gust(0.54, 430, 1200, 0.073);
    }
  }
  function positionStep(v) {
    if (!game || !ac) return;
    const { p, angle } = game;
    const x = v.follow?.x ?? v.x,
      z = v.follow?.z ?? v.z,
      dx = x - p.x,
      dz = z - p.z,
      gap = Math.hypot(dx, dz),
      { right, front } = relativeSound(dx, dz, angle),
      now = ac.currentTime;
    const loud =
      v.kind === 'laugh'
        ? 0.19 * Math.pow(Math.max(0, 1 - gap / 36), 0.8)
        : v.kind === 'arrest'
          ? 0.18 * Math.max(0, 1 - gap / hearingRange) ** 0.74
          : enemyFootVolume(gap);
    v.gain.gain.setTargetAtTime(enabled() ? loud : 0, now, 0.025);
    if (v.hrtf) {
      const x = right,
        y = v.kind === 'laugh' ? 0.35 : -0.6,
        z = -front;
      if (v.spatial.positionX) {
        v.spatial.positionX.setTargetAtTime(x, now, 0.025);
        v.spatial.positionY.setTargetAtTime(y, now, 0.025);
        v.spatial.positionZ.setTargetAtTime(z, now, 0.025);
      } else v.spatial.setPosition(x, y, z);
    } else if (v.spatial)
      v.spatial.pan.setTargetAtTime(Math.max(-0.95, Math.min(0.95, right / Math.max(0.52, gap))), now, 0.025);
    const cutoff = (v.kind === 'laugh' ? 3400 : 3200) / (1 + gap * 0.023);
    v.filter.frequency.setTargetAtTime(v.hrtf ? cutoff : cutoff * (front < 0 ? 0.5 : 1), now, 0.025);
  }
  function spatialSample(buffer, monster, kind, rate = 1) {
    const src = ac.createBufferSource(),
      gain = ac.createGain(),
      filter = ac.createBiquadFilter();
    let spatial = null,
      hrtf = false;
    try {
      spatial = ac.createPanner();
      spatial.panningModel = 'HRTF';
      spatial.distanceModel = 'inverse';
      spatial.rolloffFactor = 0;
      spatial.refDistance = 1;
      spatial.maxDistance = 36;
      hrtf = true;
    } catch {
      spatial = ac.createStereoPanner?.() || null;
    }
    src.buffer = buffer;
    src.playbackRate.value = rate;
    filter.type = 'lowpass';
    filter.frequency.value = 2400;
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    if (spatial) {
      gain.connect(spatial);
      spatial.connect(track('effects'));
    } else gain.connect(track('effects'));
    const v = {
      x: monster.x,
      z: monster.z,
      follow: kind === 'laugh' ? monster : null,
      kind,
      spatial,
      hrtf,
      filter,
      gain,
    };
    activeSteps.add(v);
    positionStep(v);
    voice(src, [filter, gain, spatial], v);
    src.start();
  }
  // Six stone impact variations: heavy thud, broadband grit and a short dragging tail.
  function buildStoneStep(variant) {
    const sr = ac.sampleRate,
      b = ac.createBuffer(1, Math.ceil(sr * 0.37), sr),
      out = b.getChannelData(0);
    let low = 0,
      mid = 0,
      prev = 0,
      gravel = 0;
    const weight = 0.86 + variant * 0.045;
    for (let i = 0; i < out.length; i++) {
      const t = i / sr,
        n = Math.random() * 2 - 1;
      low += 0.045 * (n - low);
      mid += 0.24 * (n - mid);
      gravel = 0.89 * gravel + 0.11 * (Math.random() * 2 - 1);
      const attack = Math.min(1, t / 0.0025),
        thump = Math.exp(-t * 35),
        scrape = Math.exp(-Math.max(0, t - 0.045) * 14) * Math.min(1, t / 0.035),
        grain = (mid - low) * (0.6 + 0.4 * Math.sin(2 * Math.PI * (29 + variant * 3) * t));
      const ticks = (Math.random() < 0.004 ? Math.random() * 2 - 1 : 0) * Math.exp(-t * 16),
        ring =
          (Math.sin(2 * Math.PI * (108 + variant * 7) * t) * 0.12 +
            Math.sin(2 * Math.PI * (182 + variant * 13) * t) * 0.06) *
          Math.exp(-t * 31);
      out[i] =
        attack *
        weight *
        (0.82 * low * thump +
          0.42 * (mid - prev) * Math.exp(-t * 65) +
          ring +
          0.29 * grain * scrape +
          0.1 * gravel * scrape +
          ticks * 0.28);
      prev = mid;
    }
    let peak = 0;
    for (const x of out) peak = Math.max(peak, Math.abs(x));
    if (peak > 0.001) for (let i = 0; i < out.length; i++) out[i] *= 0.78 / peak;
    return b;
  }
  let stoneSamples = null,
    lastStone = -1;
  function stoneFootstep(monster) {
    if (!game || distance(monster, game.p) >= hearingRange) return;
    stoneSamples ??= [];
    lastStone = (lastStone + 1 + Math.floor(Math.random() * 5)) % 6;
    stoneSamples[lastStone] ??= buildStoneStep(lastStone);
    spatialSample(stoneSamples[lastStone], monster, 'step', 0.93 + Math.random() * 0.14);
  }
  // Five procedural human-like laughter profiles: glottal pulses, formant resonances,
  // breath noise, variable syllable timing, and a short diffuse echo.
  const laughProfiles = [
    { pitch: 123, formants: [520, 1250, 2380], beats: [0.25, 0.23, 0.3, 0.45], breath: 0.23, fall: 0.29 },
    {
      pitch: 205,
      formants: [780, 1580, 2800],
      beats: [0.16, 0.18, 0.19, 0.23, 0.32],
      breath: 0.18,
      fall: 0.19,
    },
    { pitch: 158, formants: [390, 1120, 2300], beats: [0.39, 0.28, 0.43], breath: 0.58, fall: 0.34 },
    { pitch: 93, formants: [610, 1020, 2130], beats: [0.23, 0.28, 0.22, 0.53], breath: 0.39, fall: 0.23 },
    {
      pitch: 248,
      formants: [590, 1810, 2920],
      beats: [0.19, 0.31, 0.16, 0.27, 0.36],
      breath: 0.31,
      fall: 0.42,
    },
  ];
  let laughSamples = [],
    lastLaugh = -1;
  function buildLaugh(profile) {
    const sr = ac.sampleRate,
      gaps = profile.beats.map(() => 0.045 + Math.random() * 0.065),
      duration = profile.beats.reduce((a, b, i) => a + b + gaps[i], 0.24) + 0.52,
      b = ac.createBuffer(1, Math.ceil(duration * sr), sr),
      out = b.getChannelData(0);
    let start = 0.11,
      phase = 0,
      previous = 0,
      noiseLow = 0;
    const damp = [90, 140, 230];
    const filters = profile.formants.map((hz, i) => {
      const r = Math.exp((-Math.PI * damp[i]) / sr);
      return { a: 2 * r * Math.cos((2 * Math.PI * hz) / sr), b: -r * r, g: 1 - r, y1: 0, y2: 0 };
    });
    for (let j = 0; j < profile.beats.length; j++) {
      const len = profile.beats[j],
        base = profile.pitch * (0.94 + Math.random() * 0.13) * (1 - j * 0.026);
      for (let i = Math.floor(start * sr); i < Math.min(out.length, Math.floor((start + len) * sr)); i++) {
        const t = i / sr - start,
          u = Math.max(0, Math.min(1, t / len)),
          freq =
            base *
            (1 +
              0.18 * Math.sin(Math.PI * u) -
              profile.fall * u +
              0.032 * Math.sin(2 * Math.PI * 7 * t) +
              0.014 * Math.sin(2 * Math.PI * 19 * t));
        phase = (phase + freq / sr) % 1;
        const pulse = phase < 0.62 ? Math.sin((Math.PI * phase) / 0.62) ** 1.8 : 0,
          noise = Math.random() * 2 - 1;
        noiseLow = 0.75 * noiseLow + 0.25 * noise;
        const env = Math.min(1, u / 0.12) * Math.pow(Math.max(0, 1 - u), 0.8),
          exc = (pulse - previous) * 3 + profile.breath * (noise - noiseLow) * 0.45;
        previous = pulse;
        let sample = 0;
        for (let k = 0; k < filters.length; k++) {
          const f = filters[k],
            y = f.a * f.y1 + f.b * f.y2 + f.g * exc;
          f.y2 = f.y1;
          f.y1 = y;
          sample += y * [1, 0.58, 0.26][k];
        }
        out[i] = Math.tanh(sample * 0.95) * env * (0.88 + 0.12 * Math.sin(2 * Math.PI * 17 * t));
      }
      start += len + gaps[j];
    }
    const delay = Math.floor(sr * 0.19),
      delay2 = Math.floor(sr * 0.31);
    for (let i = delay; i < out.length; i++)
      out[i] += 0.19 * out[i - delay] + (i >= delay2 ? 0.11 * out[i - delay2] : 0);
    let peak = 0;
    for (const x of out) peak = Math.max(peak, Math.abs(x));
    if (peak > 0.0001) for (let i = 0; i < out.length; i++) out[i] *= 0.8 / peak;
    return b;
  }
  function distantLaugh() {
    if (!game) return;
    const { p, hunters } = game;
    const nearby = hunters.filter((h) => distance(h, p) < 32);
    if (!nearby.length) return;
    lastLaugh = (lastLaugh + 1 + Math.floor(Math.random() * 4)) % 5;
    if (!laughSamples[lastLaugh]) laughSamples[lastLaugh] = buildLaugh(laughProfiles[lastLaugh]);
    const source = nearby[Math.floor(Math.random() * nearby.length)];
    spatialSample(laughSamples[lastLaugh], source, 'laugh', 0.96 + Math.random() * 0.08);
  }

  function tick() {
    if (!game || !enabled()) return;
    for (const v of activeSteps) positionStep(v);
    if (prefs.music && game.clock >= pulseAt) {
      // A six-bar, almost still D minor ostinato. No changes based on the
      // hunter positions: the footsteps remain the only tracking cue.
      const bar = Math.floor(game.clock / 4.8) % 6;
      const bass = [73.42, 73.42, 65.41, 58.27, 55, 65.41][bar];
      note(bass, 6.48, 0.018, 0, bass * 0.997, 'sine', -0.16, 1.48, 'music');
      note(bass * 1.502, 5.16, 0.008, 0.14, bass * 1.5, 'sine', 0.23, 1.24, 'music');
      note([293.66, 220, 261.63, 329.63, 220, 196][bar], 3.56, 0.0038, 1.23, undefined, 'triangle', 0.32, 0.84, 'music');
      pulseAt = game.clock + 4.8;
    }
  }
  function play(kind, data, g = game) {
    if (!enabled()) return;
    switch (kind) {
      case 'stoneFoot':
        stoneFootstep(data);
        break;
      case 'laugh':
        distantLaugh();
        break;
      case 'step':
        note(145, 0.075, 0.029, 0, 75, 'triangle');
        note(300 + Math.random() * 45, 0.043, 0.012, 0, 162, 'triangle');
        gust(0.119, 1290, 512, 0.024);
        break;
      case 'freeze':
        if (!game || g.clock - lastAccent < 0.12) break;
        lastAccent = g.clock;
        crumble ??= noise(0.39, (t, x) => {
          const snap = Math.exp(-t * 66) * x,
            tail = Math.exp(-t * 11) * Math.sin(1199 * t) * Math.sin(432 * t);
          return snap * 0.79 + tail * 0.36 + x * (Math.random() < 0.041 ? 0.76 : 0.056) * Math.exp(-t * 10);
        });
        spatialSample(crumble, data, 'arrest', 0.86 + Math.random() * 0.12);
        break;
      case 'dash':
        gust(0.46, 175, 1440, 0.095);
        note(117, 0.41, 0.064, 0, 43);
        break;
      case 'recharged':
        note(293.66, 0.21, 0.018);
        note(440, 0.24, 0.012, 0.062);
        break;
      case 'seal': {
        const f = [293.66, 349.23, 440, 523.25, 587.33, 698.46, 880, 1046.5][g.found - 1];
        note(f, 0.79, 0.087, 0, f, 'triangle');
        note(f * 1.5, 0.79, 0.053, 0.042);
        note(f * 2, 0.91, 0.041, 0.103);
        // Ring of the shard finding its slot, 410 ms into the flight.
        note(f * 2, 0.32, 0.027, 0.41);
        if (g.unlocked) {
          gust(0.38, 2360, 471, 0.083, 0.42);
          [146.83, 220, 293.66, 349.23, 440, 587.33].forEach((hz, i) => note(hz, 1.73, 0.039, 0.46 + 0.055 * i));
        }
        break;
      }
      case 'picked':
        note(490, 0.29, 0.072);
        note(735, 0.35, 0.046, 0.075);
        break;
      case 'scan':
        note(790, 0.35, 0.057, 0, 1460);
        note(1560, 0.37, 0.018, 0.172);
        break;
      case 'spent':
        note(524, 0.26, 0.035, 0, 262);
        break;
      case 'warning':
        note(580, 0.2, 0.045, 0, 301, 'square');
        note(580, 0.17, 0.036, 0.209, 290, 'triangle');
        break;
      case 'locked':
        gust(0.31, 1470, 234, 0.095);
        note(150, 0.21, 0.043, 0, 65, 'triangle');
        break;
      case 'preview':
        note(349.23, 0.33, 0.06);
        note(523.25, 0.35, 0.032, 0.08);
        break;
      case 'finish':
        stop();
        if (data === 'caught') {
          gust(0.56, 2400, 370, 0.31);
          note(162, 0.76, 0.139, 0, 84, 'sawtooth');
          note(615, 0.43, 0.056, 0, 319, 'square');
          note(93, 1.1, 0.111, 0.08, 37);
        } else if (data === 'spikes') {
          gust(0.47, 643, 2810, 0.189);
          note(154, 0.48, 0.117, 0, 80, 'sawtooth');
          note(1136, 0.59, 0.042, 0.06, 877);
        } else {
          gust(0.73, 280, 2510, 0.071);
          [146.83, 220, 293.66, 369.99, 440, 587.33, 880].forEach((f, i) => note(f, 2.3, 0.049, 0.071 * i, f, 'sine', 0, 0.009, 'music'));
        }
        break;
    }
  }
  return {
    begin,
    play,
    stop,
    tick,
    volume,
    unlock,
    dispose() {
      stop();
      ac?.close().catch(() => {});
      ac = null;
    },
  };
}
