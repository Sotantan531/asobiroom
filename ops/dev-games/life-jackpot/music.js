import { progression, lifeScore, keysFor, tempo, stepSeconds } from './song.js';
import { mechanism } from './bearings.js';
import { soundtrack } from './foley.js';
// "Harbor at midnight" – original 8-bar arrangement. All times are AudioContext seconds.
// Voice envelopes stop themselves. Unlocking twice never starts a second transport.
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const changes = [
  [41, 57, 60, 64, 67],
  [43, 59, 62, 65, 69],
  [40, 55, 59, 62, 67],
  [45, 60, 64, 67, 71],
  [38, 57, 60, 64, 65],
  [43, 55, 59, 64, 65],
  [36, 55, 59, 62, 64],
  [45, 57, 61, 64, 67],
];
const tune = [
  [0, 76, 4, 72, 7, 69, 10, 72, 14, 79],
  [2, 77, 6, 74, 10, 71, 12, 69],
  [0, 67, 3, 71, 6, 74, 9, 76, 13, 74],
  [0, 72, 7, 71, 11, 69],
  [0, 65, 4, 69, 7, 72, 12, 76],
  [2, 74, 6, 69, 10, 71, 14, 79],
  [0, 76, 4, 74, 6, 72, 12, 67],
  [0, 69, 3, 72, 6, 73, 10, 76, 12, 79, 14, 81],
];
const contest = [
  [38, 57, 60, 64, 65],
  [40, 56, 59, 62, 64],
  [45, 57, 60, 64, 67],
  [43, 55, 59, 62, 65],
];
const end = progression.slice(0, 8);
const arrivals = [72, 76, 79, 81, 84, 88];
const patterns = {
  start: [60, 64, 67, 74, 76],
  fork: [64, 72, 79],
  exam: [62, 65, 69, 76],
  success: [72, 76, 79, 84],
  fever: [60, 67, 72, 76, 79, 84, 88, 91],
  final: [55, 60, 67, 71, 72, 76, 79, 84],
  ready: [67, 72],
  book: [84, 91],
  retry: [72, 67, 64, 67, 72],
  minor: [69, 67, 64],
  gold: [72, 76, 79, 84],
  prism: [72, 76, 79, 83, 86, 88, 91],
  rank: [79, 86],
  freeze: [55, 60, 64, 67, 74, 76, 79],
  new: [72, 76, 79, 83, 86, 88, 91, 96],
};
export function score(room, clock) {
  let ac,
    fx,
    music,
    hammer,
    wings,
    reverb,
    fluff,
    keys,
    pluck,
    low,
    transport = 0;
  let time = 0,
    tick = 0,
    mode = 'intro',
    chapter = 0,
    hot = false,
    enabled = true,
    quiet = true;
  const voices = new Set();
  const wheels = mechanism(() => (live() && audible(fx) ? fx : null));
  function wave(values) {
    return ac.createPeriodicWave(new Float32Array(values.length), Float32Array.from(values));
  }
  function setup() {
    ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -11;
    limiter.knee.value = 12;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.14;
    // Transparent +7 dB for the quiet arrangement. Only stacked transients reach
    // the curved shoulder; leave headroom even when all six ranks change at once.
    const safety = ac.createWaveShaper();
    safety.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = (i / 2048 - 1) * 2.24;
      const a = Math.abs(x);
      return a <= 0.5 ? x : Math.sign(x) * (0.5 + 0.39 * Math.tanh((a - 0.5) / 0.39));
    });
    limiter.connect(safety);
    safety.connect(room?.output(ac) ?? ac.destination);
    function channel(name, volume) {
      const g = ac.createGain();
      g.gain.value = volume;
      g.connect(room?.output(ac, name, limiter) ?? limiter);
      return g;
    }
    fx = channel('effects', 0.88);
    music = channel('music', 0.69);
    // A small stage, still centred in mono. The panners are reused for
    // every vignette and follow the shared effects slider directly.
    wings = [-0.26, 0, 0.26].map((pan) => {
      const out = ac.createStereoPanner?.() ?? ac.createGain();
      if (out.pan) out.pan.value = pan;
      out.connect(fx);
      return out;
    });
    // Short damped room tail, no feedback loop or remote impulse.
    function wash(dest, amount) {
      const send = ac.createGain(),
        delay = ac.createDelay(0.4),
        filter = ac.createBiquadFilter();
      send.gain.value = amount;
      filter.frequency.value = 3400;
      delay.delayTime.value = 0.144;
      send.connect(delay).connect(filter).connect(dest);
      return send;
    }
    hammer = wash(fx, 0.13);
    reverb = wash(music, 0.16);
    fluff = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.35), ac.sampleRate);
    const noise = fluff.getChannelData(0);
    let q = 317;
    for (let i = 0; i < noise.length; i++) {
      q = (Math.imul(q, 1664525) + 1013904223) >>> 0;
      noise[i] = q / 2147483648 - 1;
    }
    keys = wave([0, 1, 0.28, 0.126, 0.015, 0.06, 0.03, 0, 0.011, 0.011]);
    low = wave([0, 0.95, 0.38, 0.16, 0.08, 0.035, 0.01]);
    pluck = wave([0, 1, 0.58, 0.041, 0.14, 0.028, 0.044, 0.001, 0.004, 0.012]);
    ac.addEventListener('statechange', () => {
      if (ac.state === 'running') pump();
    });
  }
  function unlock() {
    if (!enabled) return;
    try {
      if (!ac) setup();
      if (ac.state !== 'running' && !clock.paused) ac.resume().catch(() => {});
      syncTransport();
    } catch {
      enabled = false;
    }
  }
  function live() {
    return !!(enabled && ac && ac.state !== 'closed' && !clock.paused);
  }
  function env(source, chain, to, t, d, amount, attack = 0.005, send = null, filter = null) {
    const a = ac.createGain();
    // A cancelled future attack must not expose the default unity gain.
    a.gain.value = 0;
    a.gain.setValueAtTime(0.00001, t);
    a.gain.linearRampToValueAtTime(amount, t + Math.min(d * 0.33, attack));
    a.gain.exponentialRampToValueAtTime(0.00001, t + d);
    chain.connect(a);
    a.connect(to);
    if (send) a.connect(send);
    const v = { source, bus: to, a, start: t, cancelled: false };
    voices.add(v);
    source.onended = () => {
      voices.delete(v);
      source.disconnect();
      filter?.disconnect();
      a.disconnect();
    };
    source.start(t);
    source.stop(t + d + 0.012);
  }
  function audible(to) {
    const levels = room?.levels;
    return !levels?.muted && levels?.master !== 0 && levels?.[to === music ? 'music' : 'effects'] !== 0;
  }
  function note(to, pitch, d, amount, t, type = 'sine', bend = pitch, send = null, attack = 0.005) {
    if (voices.size > 112 || !Number.isFinite(pitch) || !pitch || !audible(to)) return;
    const o = ac.createOscillator();
    if (typeof type === 'string') o.type = type;
    else o.setPeriodicWave(type);
    o.frequency.setValueAtTime(pitch, t);
    if (pitch !== bend) o.frequency.exponentialRampToValueAtTime(bend, t + d * 0.83);
    env(o, o, to, t, d, amount, attack, send);
  }
  function dust(to, t, f, d, vol, q = 0.8, attack = 0.002) {
    if (voices.size > 112 || !audible(to)) return;
    const s = ac.createBufferSource(),
      filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = f;
    filter.Q.value = q;
    s.buffer = fluff;
    s.connect(filter);
    env(s, filter, to, t, d, vol, attack, null, filter);
  }
  function tone(f, d = 0.08, level = 0.035, delay = 0, type = 'sine', bend = f) {
    if (live()) note(fx, f, d, level, ac.currentTime + delay, type, bend);
  }
  function silence(all = false, backingOnly = false, pictureOnly = false) {
    if (!ac) return;
    if (!backingOnly && !pictureOnly) wheels.stop();
    const t = ac.currentTime;
    for (const v of voices) {
      if (pictureOnly && !wings.includes(v.bus)) continue;
      if (backingOnly ? v.bus !== music : !all && v.bus === music) continue;
      if (v.cancelled) continue;
      v.cancelled = true;
      const param = v.a.gain;
      const future = t <= v.start;
      if (future) {
        param.cancelScheduledValues(t);
        param.setValueAtTime(0, t);
      } else {
        // Cancelling an exponential ramp alone brings a decaying note
        // back to its attack level. Fade from its actual amplitude.
        if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
        else {
          const level = param.value;
          param.cancelScheduledValues(t);
          param.setValueAtTime(level, t);
        }
        param.setTargetAtTime(0, t, 0.004);
      }
      try {
        v.source.stop(future ? t : t + 0.024);
      } catch {}
    }
  }
  function endStory() {
    silence(false, false, true);
  }
  // Schedule against the same beat as the moving stamp. Keep these dry:
  // the scene can change while the last sound is still in the future.
  function memory(step, tier) {
    if (!live() || room?.levels.muted || room?.levels.effects === 0) return;
    endStory();
    const origin = ac.currentTime - Math.min(ac.outputLatency || ac.baseLatency || 0, 0.08);
    const at = (beat) => origin + beat * stepSeconds * 4;
    soundtrack(step, tier, {
      note(beat, f, d, vol, side = 0, bend = f, color = 'sine', attack = 0.004) {
        const wave = color === 'keys' ? keys : color === 'low' ? low : color === 'pluck' ? pluck : color;
        note(wings[side + 1], f, d, vol, at(beat), wave, bend, null, attack);
      },
      noise(beat, f, d, vol, side = 0, q = 0.8, attack = 0.003) {
        dust(wings[side + 1], at(beat), f, d, vol, q, attack);
      },
    });
  }
  let sheet = null,
    pointer = null,
    pendingLight = 0,
    holding = false;
  function clearLight() {
    if (pendingLight) clock.clearTimeout(pendingLight);
    pendingLight = 0;
  }
  // Only one queued marker can be inside the 140 ms lookahead.
  function light(scene, at) {
    if (!pointer || !ac || scene.bar >= 12 || scene.pos !== 0) return;
    clearLight();
    const i = scene.bar;
    pendingLight = clock.setTimeout(
      () => {
        pendingLight = 0;
        if (live() && !holding && sheet && room?.levels.music !== 0 && !room?.levels.muted) pointer?.(i);
      },
      Math.max(0, (at - ac.currentTime) * 1000),
    );
  }
  function seek(bar, offsetMS = 0, pause = false, follow = false) {
    if (!sheet || sheet.starts[bar] === undefined) return;
    const wanted = sheet.starts[bar] + Math.floor(Math.max(0, offsetMS) / (stepSeconds * 1000));
    if (follow && !holding && !pause && tick >= wanted && tick <= wanted + 1 && ac) {
      const gap = time - ac.currentTime + (wanted - tick) * stepSeconds;
      if (Math.abs(gap) < 0.085) return;
    }
    holding = pause;
    tick = Math.min(sheet.ticks.length - 1, wanted);
    clearLight();
    if (ac) {
      silence(false, true);
      time = ac.currentTime + 0.012;
    }
    syncTransport();
  }
  // Align the next scene with its audible downbeat. A backgrounded, muted
  // or unavailable context never gets to block the visual playback clock.
  function untilScene(bar, fallback) {
    if (!sheet || sheet.starts[bar] === undefined || !live() || !transport || holding || ac.state !== 'running')
      return fallback;
    const wait = (sheet.starts[bar] - tick) * stepSeconds + time - ac.currentTime;
    const audible = 1000 * (wait + Math.min(0.08, ac.outputLatency || ac.baseLatency || 0));
    return Math.abs(audible - fallback) < 260 ? Math.max(20, audible) : fallback;
  }
  function transportStep(t, i, beat) {
    if (!live() || quiet || room?.levels.muted || room?.levels.music === 0) return;
    const scene = sheet?.ticks[i];
    if (mode === 'harbor') {
      // "Last ferry". The counter-melody and brush pattern gradually
      // join the quay bells as the collection fills.
      const j = i % 16,
        b = (i >> 4) % 8;
      const [root, ...pitches] = changes[[0, 2, 3, 5, 0, 5, 6, 6][b]];
      if (!j || j === 10) {
        const f = hz(root + (j ? 7 : 0));
        note(music, f, beat * 6, 0.049, t, low, f, null, 0.016);
      }
      if (j === 2 || j === 9) {
        pitches.forEach((n, k) => note(music, hz(n), beat * 7, 0.019, t + k * 0.026, keys, hz(n), reverb, 0.033));
      }
      if (j === 0 || j === 6 || j === 12) {
        const n = pitches[(j / 6 + b) % 4] + 12;
        note(music, hz(n), beat * 5, 0.028, t, pluck, hz(n), reverb, 0.022);
        note(music, hz(n) * 2.005, beat * 2, 0.007, t, 'sine');
      }
      if (chapter > 0 && j % 4 === 3) dust(music, t, 4321, 0.13, 0.012);
      if (chapter >= 5 && [4, 11, 15].includes(j)) {
        const n = pitches[(b + 1 + (j >> 2)) % 4];
        note(music, hz(n), beat * 4, 0.025, t, 'sine', hz(n), reverb, 0.025);
      }
      if (chapter >= 21 && j === 4) dust(music, t, 1875, 0.24, 0.026);
      if (chapter === 100 && j % 2 === 0) {
        const n = pitches[((j >> 1) + 3) % 4] + 24;
        note(music, hz(n), beat * 3, 0.008, t, 'sine', hz(n), reverb);
      }
      return;
    }
    const bar = scene?.bar ?? Math.floor(i / 16) % 8,
      u = scene ? scene.pos % 16 : i % 16,
      arc = mode.startsWith('battle') || mode.startsWith('exam'),
      last = mode === 'ending' || mode.startsWith('job');
    const group = scene ? progression : arc ? contest : last ? end : changes;
    const [bass, ...chord] = group[bar % group.length];
    const pads = last || chapter >= 1 || arc || hot,
      drive = chapter >= 3 || arc || hot;
    const off = (u % 2) * beat * 0.07;
    if ([0, 6, 10].includes(u) || (hot && u === 14)) {
      const root = bass + (u === 6 ? 12 : u === 10 ? 7 : 0);
      note(music, hz(root), beat * (u === 0 ? 6 : 3.8), 0.07, t, low, hz(root), null, 0.014);
    }
    if ([0, 10].includes(u) || ((drive || pads) && u === 6)) {
      for (const [i, n] of chord.entries()) {
        const f = hz(n + (arc ? 12 : 0));
        note(music, f, (u === 0 ? 9 : 6) * beat, 0.026 - i * 0.002, t + i * 0.012, keys, f, reverb, 0.017);
      }
    }
    if (scene) {
      light(scene, t);
      if (scene.pitch) {
        const f = hz(scene.pitch),
          down = scene.pos === 0;
        note(music, f, beat * scene.length, down ? 0.062 : 0.039, t + off, pluck, f, reverb, 0.009);
        note(
          music,
          f / 2,
          beat * (scene.length + 2),
          down ? 0.029 : 0.016,
          t + off + 0.008,
          keys,
          f / 2,
          reverb,
          0.013,
        );
        if (scene.bright) note(music, f * 2.002, beat * 2.6, 0.008, t + off, 'sine');
      }
    } else if (!arc && !hot) {
      const phrase = tune[bar];
      for (let n = 0; n < phrase.length; n += 2) {
        if (u !== phrase[n] || (!last && chapter < 3 && n > 4)) continue;
        const f = hz(phrase[n + 1] + (last && bar % 2 === 0 ? 12 : 0));
        note(music, f, beat * (last ? 7 : 5), last ? 0.028 : 0.031, t + off, keys, f, reverb, 0.008);
        if (last || chapter >= 7) note(music, f * 2.002, beat * 1.5, 0.005, t + off, 'sine');
      }
    } else if ((hot && u % 2 === 0) || (!hot && [2, 5, 8, 12, 15].includes(u))) {
      const f = hz(chord[(bar + (u >> 1)) % 4] + 12);
      note(music, f, beat * 2.85, 0.022, t + off, pluck, f, reverb);
    }
    if (u % 8 === 0 || (drive && [6, 14].includes(u)))
      note(music, 132, 0.165, drive ? 0.079 : 0.049, t, 'sine', 42);
    if (pads && u % 8 === 4) {
      dust(music, t, 2300, 0.16, 0.039);
      note(music, 185, 0.1, 0.018, t + 0.005, 'triangle', 135);
      if (hot) dust(music, t + 0.018, 3400, 0.11, 0.023);
    }
    if (drive && (u % 2 === 0 || hot)) {
      dust(music, t + off, 6700, u === 14 ? 0.145 : 0.058, u % 4 === 2 ? 0.023 : 0.012, 1.18);
    }
  }
  // The idle title, a silent mix and the jackpot freeze need no periodic wake-ups.
  function syncTransport() {
    if (!ac || !enabled || quiet || holding || !audible(music)) {
      clearLight();
      if (transport) clock.clearInterval(transport);
      transport = 0;
      return;
    }
    if (!transport) {
      time = ac.currentTime + 0.012;
      transport = clock.setInterval(pump, 52);
    }
    pump();
  }
  document.addEventListener('asobi:mix', () => {
    if (ac) {
      if (!audible(fx)) silence();
      if (!audible(music)) silence(false, true);
    }
    syncTransport();
  });
  function pump() {
    if (!transport || !live() || ac.state !== 'running') return;
    const t = ac.currentTime;
    if (time < t - 0.035) time = t + 0.02;
    const step =
      15 /
      (mode === 'harbor'
        ? 91
        : hot
          ? 134
          : mode === 'ending'
            ? tempo
            : mode.startsWith('battle')
              ? 124
              : mode.startsWith('exam')
                ? 115
                : 105);
    while (time < t + 0.14) {
      transportStep(Math.max(time, t), tick, step);
      time += step;
      tick = (tick + 1) % (sheet?.ticks.length ?? 128);
    }
  }
  function duck(db = 0.42, seconds = 0.5) {
    if (!ac) return;
    const now = ac.currentTime;
    music.gain.cancelScheduledValues(now);
    music.gain.setTargetAtTime(db, now, 0.02);
    if (!quiet) music.gain.setTargetAtTime(0.69, now + seconds, 0.13);
  }
  function scene(phase, age, fever = false, history = null, marker = null) {
    if (phase !== 'result') endStory();
    if (sheet || history || phase === 'harbor' || mode === 'harbor') {
      clearLight();
      sheet = phase === 'ending' ? lifeScore(history) : null;
      pointer = marker;
      holding = false;
      tick = 0;
      if (ac) {
        silence(false, true);
        time = ac.currentTime + 0.012;
      }
    }
    if (mode !== phase && phase === 'ending') tick = 0;
    if (mode === 'intro' && phase !== 'intro') tick = 0;
    mode = phase;
    chapter = age;
    hot = fever && phase !== 'ending';
    quiet = phase === 'intro';
    duck(quiet ? 0 : phase.endsWith('Spin') || phase === 'spin' ? 0.34 : 0.56, 0.4);
    if (quiet) silence(true);
    syncTransport();
  }
  // Clock escapement, brittle ice and the final shower of falling glass.
  // Trigger at the painted frame so pausing or braking cannot leave behind
  // a delayed sequence of notes after the clock has gone.
  function chill(cue, i = 0) {
    if (!live()) return;
    const t = ac.currentTime;
    if (cue === 'lock') {
      dust(fx, t, 3420, 0.066, 0.024, 1.9);
      note(fx, 494, 0.096, 0.051, t, 'triangle', 165);
      note(fx, 1568, 0.61, 0.043, t + 0.014, 'sine', 1318, hammer);
      note(fx, 1976, 0.35, 0.018, t + 0.024, 'sine', 1568);
    } else if (cue === 'star') {
      const a = hz([72, 79, 83, 86, 88, 91][i]);
      note(fx, a, 0.39, 0.023, t, 'sine', a, hammer);
      note(fx, a * 2.007, 0.093, 0.007, t, 'sine', a * 2.007);
      dust(fx, t, 3250, 0.052, 0.009, 2.8);
    } else {
      dust(fx, t, 1625, 0.191, 0.045, 0.74);
      dust(fx, t + 0.017, 6980, 0.38, 0.019, 1.2);
      note(fx, 131, 0.26, 0.061, t, 'sine', 53);
      for (let j = 0; j < 9; j++) {
        const h = [2637, 4186, 1976, 3136, 2349, 3951, 1568, 2093, 1318][j];
        note(
          fx,
          h,
          0.14 + 0.033 * j,
          0.018 / (1 + j * 0.23),
          t + j * (0.006 + j * 0.003),
          'sine',
          h * (1 - 0.004 * j),
          hammer,
        );
      }
    }
  }
  // Downbeat as the mascot lands after the eight-note climb.
  function finaleBell() {
    if (!live()) return;
    const t = ac.currentTime;
    dust(fx, t, 5600, 0.32, 0.013, 0.84);
    note(fx, 131, 0.21, 0.06, t, 'sine', 67);
    for (const h of [392, 659, 784, 1046]) {
      note(fx, h, 0.52, 0.021, t, pluck, h, hammer);
      note(fx, h * 2.012, 0.185, 0.006, t, 'sine');
    }
  }
  function freeze(on) {
    quiet = on;
    syncTransport();
    duck(on ? 0 : 0.28, 0.5);
    if (!on) chord('freeze', 0.067);
  }
  function chord(kind, gap = 0.072) {
    if (!live()) return;
    const t = ac.currentTime,
      seq = patterns[kind] || patterns.start;
    if (seq.length >= 4) duck(0.27, gap * seq.length + 0.12);
    seq.forEach((n, i) => {
      const f = hz(n),
        at = t + i * gap;
      note(fx, f, i === seq.length - 1 ? 0.88 : 0.44, 0.065, at, pluck, f, hammer);
      note(fx, f * 2.01, 0.18, 0.009, at, 'sine');
      if (i === 0 && seq.length > 3) note(fx, f * 0.5, 0.56, 0.063, t, low, f * 0.5);
    });
  }
  let lastFanfare = -Infinity;
  function detent(i, v = 0, step = i, keyed = false) {
    if (!live()) return;
    const t = ac.currentTime;
    const pitch = hz(arrivals[Math.min(5, step)]),
      heavy = v >= 10;
    dust(fx, t, v ? 2100 : 1170, 0.046, v ? 0.13 : 0.083, 1.16);
    note(fx, v ? 195 : 245, 0.097, v ? 0.083 : 0.042, t, 'triangle', 52);
    note(fx, heavy ? 122 : 94, 0.18, heavy ? 0.13 : 0.055, t, 'sine', 49);
    if (!v) {
      note(fx, 360 + i * 46, 0.075, 0.025, t + 0.01, keys);
      return;
    }
    // Six quick stops can otherwise overlap six complete arpeggios.
    // On a swipe the key already rang at touch time. Let the detent
    // answer it, then leave room for the final downbeat and the music.
    if (keyed) {
      const f = hz(keysFor(chapter)[i]);
      note(fx, f / 2, heavy ? 0.36 : 0.21, heavy ? 0.079 : 0.052, t + 0.002, keys, f / 2, hammer);
      if (heavy) note(fx, f * (v >= 15 ? 2 : 1), 0.32, 0.033, t + 0.036, pluck, f * (v >= 15 ? 2 : 1), hammer);
      return;
    }
    note(fx, pitch, 0.41, 0.063, t + 0.004, keys, pitch, hammer);
    note(fx, pitch * 2.009, 0.18, 0.013, t + 0.004, 'sine');
    if (heavy && t - lastFanfare > 0.32) {
      lastFanfare = t;
      chord(v >= 15 ? 'prism' : 'gold', v >= 15 ? 0.049 : 0.063);
    }
  }
  function touch(i, delay) {
    if (!live()) return;
    const t = ac.currentTime + delay,
      f = hz(keysFor(chapter)[i]);
    note(fx, f, 0.47, 0.067, t, pluck, f, hammer, 0.003);
    note(fx, f * 2.006, 0.15, 0.013, t, 'sine');
    dust(fx, t, 3700, 0.038, 0.063, 1.2);
  }
  function gather(index) {
    if (!live()) return;
    const t = ac.currentTime,
      [bass, a, b, c, d] = progression[index];
    note(fx, hz(bass), 0.68, 0.104, t, low);
    [a, b, c, d, a + 12, c + 12].forEach((n, i) => {
      const f = hz(n);
      note(fx, f, 0.4, 0.049, t + i * 0.074, keys, f, hammer);
    });
  }
  // Use the same notes as a future memory, before any number is drawn.
  function charge(index, i, stacked) {
    if (!live()) return;
    const f = hz(keysFor(index)[i]),
      t = ac.currentTime;
    note(fx, f, 0.44, 0.038, t, keys, f, hammer);
    note(fx, 2.003 * f, 0.24, 0.01, t, 'sine');
    if (stacked) note(fx, f / 2, 0.61, 0.041, t, pluck, f / 2, hammer);
  }
  function star(index, lead, full) {
    if (!live()) return;
    const t = ac.currentTime,
      f = hz(keysFor(index)[lead]);
    note(fx, f, full ? 1.26 : 0.68, full ? 0.083 : 0.036, t, pluck, f, hammer);
    note(fx, f * 2.003, 0.54, full ? 0.021 : 0.01, t, 'sine');
    if (full) {
      const root = hz(progression[index][0] + 12);
      note(fx, root, 0.86, 0.077, t, low);
      note(fx, f / 2, 0.81, 0.066, t, keys, f / 2, hammer);
      dust(fx, t, 5600, 0.235, 0.041, 0.6);
      duck(0.36, 0.36);
    }
  }
  // Paper fibres, the wax snap, and the tiny pawl on the last drum.
  // Decays are finite, on the same paused effects bus as ordinary spins.
  function paper(notch = 0) {
    if (!live()) return;
    const t = ac.currentTime;
    if (notch) {
      const f = 260 + 87 * notch;
      dust(fx, t, 1610 + notch * 410, 0.08, 0.096, 1.65);
      note(fx, f, 0.082, 0.037, t, 'triangle', f * 0.42);
      return;
    }
    dust(fx, t, 790, 0.19, 0.15, 0.63);
    note(fx, 329, 0.088, 0.095, t, 'triangle', 91);
    note(fx, 141, 0.19, 0.074, t, 'sine', 63);
    for (let i = 0; i < 7; i++) {
      const at = t + 0.019 + i * 0.022;
      dust(fx, at, 1900 + 290 * i, 0.082, 0.065 + i * 0.004, 1.26);
      dust(fx, at + 0.016, 1270 + i * 78, 0.105, 0.054, 1.9);
    }
    const at = t + 0.158;
    note(fx, 390, 0.116, 0.054, at, 'sine', 199);
    note(fx, 784, 0.42, 0.046, at + 0.024, keys, 784, hammer);
    note(fx, 1176, 0.31, 0.022, at + 0.044, 'sine', 1176, hammer);
  }
  let lastKnock = -Infinity;
  function travel(slot, late = false) {
    if (!live()) return;
    const t = ac.currentTime;
    if (t - lastKnock < 0.037) return;
    const pressure = late ? 1.32 : Math.min(1, (t - lastKnock) * 6 + 0.25);
    lastKnock = t;
    const f = 398 + (slot % 3) * 42;
    note(fx, 159, 0.099, 0.066 * pressure, t, 'sine', 69);
    note(fx, f, 0.048, 0.03 * pressure, t, 'triangle', f * 0.68);
    dust(fx, t + 0.006, 2360, 0.057, 0.081 * pressure, 1.45);
    if (late) note(fx, hz(72 + (slot % 3) * 2), 0.27, 0.039, t + 0.026, keys);
  }
  // Only the published subtotal can trigger this cue. Two felt mallets
  // count down to the last mark while the score bar points to the target.
  function countdown() {
    if (!live()) return;
    const t = ac.currentTime;
    duck(0.19, 0.574);
    for (const offset of [0, 0.316]) {
      const at = t + offset;
      note(fx, 109, 0.207, 0.083, at, low, 62, null, 0.016);
      note(fx, 151, 0.137, 0.043, at + 0.092, 'sine', 80);
      dust(fx, at + 0.009, 510, 0.09, 0.069, 1.26);
    }
    note(fx, 392, 0.286, 0.022, t + 0.334, 'triangle', 524, null, 0.057);
  }
  // The score steps use the on-screen tally. A slow frame can skip a
  // lamp, never queue a backlog of clicks after the score has stopped.
  function tally(count, crossed, landing = false) {
    if (!live()) return;
    const t = ac.currentTime;
    if (landing) {
      duck(0.23, 0.346);
      note(fx, 153, 0.138, 0.092, t, 'triangle', 52);
      dust(fx, t, 1620, 0.071, 0.09, 1.3);
      return;
    }
    const scale = [60, 62, 64, 67, 69];
    const f = hz(scale[Math.floor((count - 1) / 2) % 5] + 12 * Math.floor((count - 1) / 10));
    note(fx, f, 0.114, 0.034, t, keys);
    dust(fx, t, 900 + count * 77, 0.037, 0.033, 0.88);
    if (crossed) {
      note(fx, 196, 0.3, 0.052, t, low, 392);
      note(fx, hz(86), 0.37, 0.034, t + 0.014, pluck, hz(86), hammer);
    }
  }
  function fanfare(margin) {
    if (!live()) return;
    const t = ac.currentTime;
    if (margin < 0) {
      // A warm unresolved cadence. Keep the rhythm for the next spin.
      for (const [j, n] of [69, 67, 64].entries()) note(fx, hz(n), 0.43, 0.045, t + j * 0.119, keys, hz(n), hammer);
      return;
    }
    const exact = margin === 0;
    chord(exact ? 'fever' : 'success', exact ? 0.061 : 0.082);
    note(fx, 196, 0.29, 0.078, t, 'triangle', 98);
    dust(fx, t + 0.04, 2760, 0.534, 0.071, 0.65, 0.028);
    for (const [i, n] of [67, 71, 74].entries())
      note(fx, hz(n), 0.62, 0.028, t + 0.247 + i * 0.046, keys, hz(n), hammer);
    if (exact) note(fx, 881, 0.64, 0.024, t + 0.44, 'sine', 1762);
  }
  function seal() {
    if (!live()) return;
    const t = ac.currentTime;
    note(fx, 186, 0.208, 0.093, t, 'triangle', 66);
    dust(fx, t, 876, 0.093, 0.081, 1.64);
    for (const [i, f] of [784, 1046.5, 1318.5, 1568].entries())
      note(fx, f, 0.634, 0.038, t + 0.094 * i, keys, f, hammer);
  }
  function suspense(restart) {
    if (!live()) return;
    const t = ac.currentTime;
    if (!restart) {
      duck(0.088, 0.35);
      note(fx, 114, 0.32, 0.138, t, low, 52);
      note(fx, 84, 0.18, 0.06, t + 0.104, 'sine', 53);
      dust(fx, t, 860, 0.14, 0.11, 0.75);
      return;
    }
    note(fx, 165, 0.26, 0.096, t, low, 332);
    [72, 76, 79].forEach((n, j) => note(fx, hz(n), 0.41, 0.051, t + 0.048 * j, pluck, hz(n), hammer));
    dust(fx, t + 0.023, 3200, 0.2, 0.079, 0.82);
  }
  function pull() {
    if (!live()) return;
    const t = ac.currentTime;
    note(fx, 160, 0.22, 0.12, t, 'triangle', 48);
    for (let j = 0; j < 6; j++) {
      dust(fx, t + 0.01 * j, 790 + j * 305, 0.081, 0.11 - j * 0.011, 1.2);
      note(fx, 132 + j * 65, 0.047, 0.048, t + 0.017 * j, 'sine', 115 + j * 82);
    }
  }
  // Route a preview through this game's existing music volume, compressor
  // and pause-aware AudioContext. The movie itself uses only its own PCM.
  let sample;
  function stopSample() {
    if (!sample) return;
    const active = sample;
    sample = null;
    const t = ac.currentTime;
    active.g.gain.cancelScheduledValues(t);
    active.g.gain.setTargetAtTime(0.00001, t, 0.004);
    try {
      active.src.stop(t + 0.026);
    } catch {}
  }
  function audition(buffer, position) {
    stopSample();
    if (!buffer || !live() || position >= buffer.duration) return;
    const src = ac.createBufferSource(),
      g = ac.createGain();
    const start = ac.currentTime;
    src.buffer = buffer;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(0.58, start + 0.011);
    src.connect(g).connect(music);
    sample = { src, g };
    src.onended = () => {
      src.disconnect();
      g.disconnect();
      if (sample?.src === src) sample = null;
    };
    src.start(start, position);
    return () => (sample?.src === src && ac.state === 'running' ? position + ac.currentTime - start : null);
  }
  // Play the first note from each recorded bar. Pause the band just once.
  // A replay may take over while a finger is held. Only the original score
  // can be resumed, so a stale pointer-up never moves the new playhead.
  function instrument() {
    const source = sheet;
    if (!source || mode !== 'ending') return null;
    unlock();
    seek(0, 0, true);
    const sameSong = () => source === sheet && holding;
    let previous = -Infinity;
    function pluckKey(i, solo) {
      if (!sameSong() || !live()) return;
      if (!audible(solo ? music : fx)) return;
      const first = source.ticks[source.starts[i]];
      if (!first?.pitch) return;
      const t = ac.currentTime;
      const f = hz(first.pitch);
      const rapid = t - previous < 0.084;
      const out = solo ? music : fx;
      const v = solo ? 0.105 : rapid ? 0.044 : 0.075;
      const duration = rapid ? 0.23 : solo ? 0.75 : 0.53;
      if (solo) {
        const [root, ...bed] = progression[i];
        note(out, hz(root), 0.59, 0.063, t, low);
        for (const [n, k] of bed.entries())
          note(out, hz(k), 0.69, 0.018, t + 0.009 * n, keys, hz(k), reverb, 0.016);
      }
      note(out, f, duration, v, t, pluck, f, solo ? reverb : hammer, 0.005);
      note(out, f * 2.002, 0.19, first.bright ? 0.019 : 0.009, t + 0.004, 'sine');
      if (!rapid) dust(out, t, 2800, 0.034, 0.011, 1.82);
      previous = t;
    }
    return {
      pluck: pluckKey,
      resume(bar) {
        if (sameSong()) seek(bar);
      },
    };
  }
  function toggle() {
    enabled = !enabled;
    if (enabled) unlock();
    else {
      stopSample();
      silence(true);
      syncTransport();
    }
    return enabled;
  }
  return {
    audition,
    wheels,
    stopSample,
    endStory,
    instrument,
    memory,
    scene,
    seek,
    untilScene,
    chill,
    finaleBell,
    freeze,
    chord,
    unlock,
    detent,
    touch,
    gather,
    charge,
    star,
    tone,
    toggle,
    paper,
    travel,
    countdown,
    tally,
    fanfare,
    seal,
    suspense,
    pull,
    silence,
  };
}
