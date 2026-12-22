import { readValue, store } from './records.js?v=20261220';

// Record one small instrument bank per context. Pitch, length and articulation
// are performed on the audio clock. Contacts never generate PCM on the game loop.
function instruments(ctx) {
  // A single short bank uses under 0.7 MiB of float PCM. Web Audio resamples it.
  const rate = 24000;
  let seed = 1967;
  const noise = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1);
  const { sin, exp, PI, tanh } = Math;
  const tau = 2 * PI;
  function record(duration, wave, room = 0) {
    const n = Math.ceil(duration * rate);
    const buffer = ctx.createBuffer(room ? 2 : 1, n, rate);
    const left = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) {
      left[i] = wave(i / rate) * Math.min(1, i / 9, (n - 1 - i) / 360);
    }
    if (room) {
      // Early reflections baked into the sample. Keep the direct hit centred.
      const right = buffer.getChannelData(1);
      right.set(left);
      for (let i = n - 1; i >= 876; i--) {
        right[i] += room * (left[i - 383] + 0.48 * left[i - 876]);
        left[i] += room * (left[i - 287] + 0.56 * left[i - 695]);
      }
    }
    return buffer;
  }
  // A tine with a brief bright attack, and a damped, round-wound bass string.
  const keys = record(1.09, (t) => {
    const p = tau * 329.63 * t;
    const bark = sin(p + 1.09 * sin(p * 2.002) * exp(-15 * t));
    return (1 - exp(-490 * t)) * exp(-2.44 * t) *
      (0.55 * bark + 0.37 * sin(p * 1.0028) + 0.15 * sin(2.007 * p) * exp(-6 * t));
  }, 0.23);
  const bass = record(0.95, (t) => {
    const p = tau * 98 * t + 0.28 * (1 - exp(-74 * t));
    const body = sin(p) + exp(-3 * t) * (0.45 * sin(p * 2.001) + 0.29 * sin(p * 3.003) + 0.13 * sin(p * 5.01));
    return tanh(1.12 * body + 0.13 * noise() * exp(-114 * t)) * (1 - exp(-600 * t)) * exp(-2.44 * t);
  });
  const kick = record(0.38, (t) =>
    exp(-10.1 * t) * tanh(1.94 * sin(tau * (54 * t + 1.46 * (1 - exp(-58 * t))))) +
    0.16 * noise() * exp(-380 * t));
  let low = 0, last = 0;
  const snare = record(0.23, (t) => {
    const s = noise();
    low += 0.47 * (s - low);
    return (s * 0.14 + low * 0.71) * exp(-23 * t) +
      exp(-33 * t) * (0.58 * sin(tau * 199 * t) + 0.35 * sin(tau * 371 * t));
  }, 0.21);
  const hat = record(0.18, (t) => {
    const s = noise();
    const h = (s - last) * 0.34 + 0.14 * sin(tau * 5701 * t) * sin(tau * 2318 * t);
    last = s;
    return h * exp(-33 * t);
  });
  // Filtered air, fast at release and darker as the hanger recedes.
  let air = 0, body = 0, rumble = 0;
  const whoosh = record(0.41, (t) => {
    const gust = sin(PI * Math.min(1, t / 0.31));
    const speed = 0.083 + gust * (0.42 - t);
    air += (noise() - air) * speed;
    body += (air - body) * speed;
    rumble += (body - rumble) * 0.074;
    return (body - rumble) * exp(-1.9 * t) * (0.61 * gust * gust + 0.3 * sin(PI * t / 0.41));
  });
  // Inharmonic modes of a thin steel tube and a much shorter wooden knock.
  const steel = record(0.55, (t) => {
    const p = tau * 712 * t;
    return 0.24 * sin(p) * exp(-13 * t) + 0.14 * sin(p * 1.014) * exp(-8 * t) +
      0.28 * sin(p * 2.614) * exp(-21 * t) + 0.23 * sin(p * 4.72) * exp(-47 * t) +
      0.19 * sin(p * 7.609) * exp(-71 * t) + 0.26 * sin(p * 0.433) * exp(-29 * t) +
      0.61 * noise() * exp(-154 * t);
  }, 0.22);
  const wood = record(0.22, (t) => {
    const p = tau * 221 * t + (1 - exp(-173 * t));
    return exp(-39 * t) * (0.62 * sin(p) + 0.48 * sin(p * 0.572)) +
      exp(-56 * t) * (0.47 * sin(p * 2.24) + 0.28 * sin(p * 3.91)) + 0.52 * noise() * exp(-139 * t);
  }, 0.17);
  return { keys, bass, kick, snare, hat, whoosh, steel, wood };
}

// 94 bpm, sixteen bars. Bass roots, electric piano voicings and short answering
// lines are in MIDI notes; the empty bars leave room for the throws.
const chart = [
  [38, [53, 60, 64, 69], []],
  [43, [53, 59, 64, 69], [[7, 74], [10, 71], [14, 69]]],
  [36, [52, 59, 62, 67], [[2, 67]]],
  [45, [55, 58, 61, 64], [[9, 64], [12, 67], [15, 69]]],
  [38, [53, 57, 60, 67], [[2, 72], [6, 69]]],
  [43, [53, 57, 59, 64], []],
  [40, [55, 59, 62, 66], [[5, 71], [7, 74], [11, 78]]],
  [45, [55, 59, 62, 64], [[3, 76], [6, 74]]],
  [34, [53, 57, 60, 62], [[7, 72], [10, 74]]],
  [45, [52, 55, 60, 64], [[0, 76], [6, 72], [9, 69]]],
  [43, [53, 58, 62, 69], []],
  [45, [55, 61, 64, 69], [[5, 73], [11, 76]]],
  [38, [53, 60, 64, 69], [[1, 77], [6, 76], [10, 72]]],
  [40, [55, 59, 62, 67], [[3, 71], [7, 67]]],
  [41, [53, 57, 62, 67], []],
  [36, [52, 57, 60, 67], [[6, 67], [9, 69], [12, 72]]],
];
// Slots are sixteenths. Each bass note specifies offset, interval and gate.
const groove = [
  { keys: [0, 7, 10], bass: [[0, 0, 4], [6, 12, 1], [9, 7, 2], [14, 0, 2]], kick: [0, 6, 9] },
  { keys: [2, 6, 13], bass: [[0, 0, 3], [5, 7, 2], [8, 12, 2], [11, 7, 2]], kick: [0, 8, 11] },
  { keys: [0, 5, 11], bass: [[0, 0, 5], [7, 7, 1], [10, 12, 3]], kick: [0, 7, 10] },
  { keys: [2, 8], bass: [[0, 0, 2], [3, 7, 2], [6, 0, 3], [12, 12, 1]], kick: [0, 6, 11] },
];
const sixteenth = 60 / 94 / 4;
const pitch = (interval) => 2 ** (interval / 12);

export function soundtrack(initial) {
  const Context = window.AudioContext || window.webkitAudioContext;
  const volumeKey = 'hanger-toss-mix-v1';
  let enabled = initial,
    fx = 0.72,
    music = 0.29;
  try {
    const saved = JSON.parse(readValue(volumeKey));
    if (saved && [saved.fx, saved.music].every((x) => Number.isFinite(x) && x >= 0 && x <= 1))
      ({ fx, music } = saved);
  } catch {}

  let ctx, master, notes, score, duck, bank;
  let active = false, nextBeat = 0, step = 0, pass = 0;
  let section = Math.floor(Math.random() * 4);
  const voices = new Map();
  const hits = { wood: -1, metal: -1, miss: -1, ui: -1 };

  function apply() {
    if (!ctx) return;
    for (const [node, gain] of [
      [master, enabled ? 0.72 : 0],
      [score, music * 0.57],
      [notes, fx],
    ]) {
      node.gain.cancelScheduledValues(ctx.currentTime);
      node.gain.setTargetAtTime(gain, ctx.currentTime, 0.014);
    }
  }

  function connect() {
    if (!enabled || !Context || document.hidden) return;
    if (!ctx) {
      try {
        ctx = new Context();
        master = ctx.createGain();
        notes = ctx.createGain();
        score = ctx.createGain();
        duck = ctx.createGain();
        duck.connect(score);
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -15;
        compressor.knee.value = 11;
        compressor.ratio.value = 4;
        notes.connect(globalThis.AsobiRoom?.output(ctx, 'effects', master) ?? master);
        score.connect(globalThis.AsobiRoom?.output(ctx, 'music', master) ?? master);
        master.connect(compressor);
        compressor.connect(globalThis.AsobiRoom?.output(ctx, 'master') ?? ctx.destination);
        bank = instruments(ctx);
        master.gain.value = 0;
        apply();
      } catch {
        dispose();
        return;
      }
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  }

  // Stop future notes too. Keep the result sting on its own bus when gameplay ends.
  function release(bus, hard = false) {
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [source, voice] of voices) {
      if (bus && voice.bus !== bus) continue;
      if (hard || voice.start >= now) {
        source.stop(now);
        source.disconnect();
        voice.amp.disconnect();
      } else {
        voice.amp.gain.cancelScheduledValues(now);
        voice.amp.gain.setTargetAtTime(0, now, 0.006);
        source.stop(now + 0.032);
      }
      voices.delete(source);
    }
  }

  function set(sound, vol = fx, bgm = music) {
    enabled = sound;
    fx = vol;
    music = bgm;
    if (!enabled) release();
    else {
      if (!music) release(duck);
      if (!fx) release(notes);
    }
    apply();
    store('trick-shot-sound', String(enabled));
    store(volumeKey, JSON.stringify({ fx, music }));
    connect();
  }

  function hit(sample, at, level, speed = 1, gate = Infinity, bus = notes) {
    // Reserve the last eight voices for effects on busy shots.
    if (voices.size >= (bus === duck ? 28 : 36)) return;
    const source = ctx.createBufferSource();
    const amp = ctx.createGain();
    const gated = gate < sample.duration / speed;
    source.buffer = sample;
    source.playbackRate.value = speed;
    amp.gain.value = level;
    if (gated) {
      const end = at + gate;
      amp.gain.setValueAtTime(level, end - Math.min(0.044, gate * 0.6));
      amp.gain.linearRampToValueAtTime(0, end);
    }
    source.connect(amp).connect(bus);
    source.onended = () => {
      source.disconnect();
      amp.disconnect();
      voices.delete(source);
    };
    voices.set(source, { amp, bus, start: at });
    source.start(at);
    if (gated) source.stop(at + gate);
  }

  function soften(at, amount, hold) {
    if (!music || globalThis.AsobiRoom?.levels?.effects === 0) return;
    duck.gain.cancelScheduledValues(at);
    duck.gain.setTargetAtTime(amount, at, 0.017);
    duck.gain.setTargetAtTime(1, at + hold, 0.105);
  }

  function play(type, x = 0) {
    if (type === 'begin') {
      // Each retry gets another section, even if sound effects are disabled.
      // A pause alone keeps our place in the song.
      release(notes);
      nextBeat = 0;
      step = section * 64;
      section = (section + 1) % 4;
    }
    if (!enabled || !ctx || !fx || document.hidden || globalThis.AsobiRoom?.clock?.paused) return;
    const t = ctx.currentTime;
    if (typeof hits[type] === 'number') {
      // Five hangers can strike in one simulation frame.
      if (t - hits[type] < (type === 'miss' ? 0.25 : 0.029)) return;
      hits[type] = t;
    }
    const speed = 0.97 + Math.random() * 0.06;
    const strength = Math.max(0.2, Math.min(1, Math.sqrt(Math.abs(x) / 5)));
    const { keys, steel, wood, whoosh, kick } = bank;
    switch (type) {
      case 'ui':
        hit(wood, t, 0.125, 2.1 * speed, 0.075);
        break;
      case 'begin':
        hit(wood, t, 0.20, 1.28 * speed);
        hit(wood, t + 0.075, 0.14, 1.91 * speed);
        break;
      case 'launch': {
        const force = Math.max(0, Math.min(1, x / 230));
        hit(wood, t, 0.1 + force * 0.11, 1.55 * speed, 0.062);
        hit(whoosh, t, 0.36 + force * 0.59, speed * (0.73 + force * 0.57));
        soften(t, 0.69, 0.14);
        break;
      }
      case 'metal':
        hit(steel, t, 0.37 * strength, speed * (0.9 + 0.17 * strength));
        hit(wood, t, 0.19 * strength, 1.3 * speed);
        break;
      case 'wood':
        hit(wood, t, 0.43 * strength, speed * (0.82 + 0.19 * strength));
        if (strength > 0.58) hit(wood, t + 0.034, 0.16 * strength, 1.37 * speed);
        break;
      case 'hook':
        hit(wood, t, 0.25, 1.07 * speed);
        hit(steel, t, 0.23, 1.23 * speed, 0.17);
        hit(steel, t + 0.064, 0.21, 1.61 * speed);
        soften(t, 0.45, 0.3);
        break;
      case 'swing':
        hit(whoosh, t, 0.26, 0.67 * speed);
        hit(steel, t + 0.037, 0.165, pitch(Math.min(x, 4) * 2 - 5) * speed, 0.36);
        break;
      case 'detach':
        hit(steel, t, 0.15, 0.59 * speed);
        hit(wood, t + 0.078, 0.15, 0.79 * speed);
        break;
      case 'miss':
        hit(whoosh, t, 0.17, 0.61 * speed);
        break;
      case 'rack':
      case 'clear': {
        const final = type === 'clear';
        if (final) release(notes);
        soften(t, 0.43, 0.32);
        hit(kick, t, 0.29, 1.33);
        hit(steel, t, 0.15, 1.65);
        const phrase = final ? [62, 69, 74, 76, 81] : [62, 67, 69];
        phrase.forEach((key, i) => hit(keys, t + [0, 0.055, 0.12, 0.252, 0.266][i], 0.161, pitch(key - 64)));
        if (final) hit(bank.bass, t + 0.25, 0.194, pitch(-5));
        break;
      }
      case 'slow':
        hit(whoosh, t, 0.35, 0.45);
        hit(steel, t + 0.07, 0.26, 0.51);
        hit(steel, t + 0.21, 0.17, 0.77);
        break;
    }
  }

  function arrange(at) {
    const slot = step % 16, bar = Math.floor(step / 16);
    const [root, chord, answer] = chart[bar];
    const pattern = groove[(bar + pass) % 4];
    const { kick, snare, hat, bass, keys } = bank;
    const sparse = bar >= 8 && bar < 10;
    if (pattern.kick.includes(slot)) hit(kick, at, slot === 0 ? 0.54 : 0.39, 1, Infinity, duck);
    if (slot === 4 || slot === 12) hit(snare, at + 0.013, sparse ? 0.15 : 0.29, slot === 4 ? 1 : 0.962, Infinity, duck);
    if (slot === 15 && bar % 4 === 3) hit(snare, at, 0.13, 1.12, 0.08, duck);
    if (!sparse && slot % 2 === 0) {
      const open = slot === 14 && (bar + pass) % 2 === 0;
      hit(hat, at + 0.005, slot % 4 === 0 ? 0.075 : 0.113, open ? 0.69 : 1, open ? 0.18 : 0.069, duck);
    }
    for (const [s, interval, gate] of pattern.bass) {
      if (s === slot) hit(bass, at, s === 0 ? 0.38 : 0.3, pitch(root + interval - 43), gate * sixteenth, duck);
    }
    if (pattern.keys.includes(slot) && (!sparse || slot < 5)) {
      const accent = slot < 3;
      chord.forEach((n, i) => {
        hit(keys, at + i * 0.009, accent ? 0.152 : 0.115, pitch(n - 64), accent ? 0.71 : 0.21, duck);
      });
    }
    for (const [s, note] of answer) {
      if (s === slot) hit(keys, at + 0.01, 0.185, pitch(note - 64), 0.47, duck);
    }
  }

  function tick() {
    if (!enabled || !ctx || !active || !music || ctx.state !== 'running' || document.hidden) return;
    const now = ctx.currentTime;
    if (nextBeat < now) nextBeat = now + 0.025;
    while (nextBeat < now + 0.19) {
      arrange(nextBeat);
      nextBeat += sixteenth + (step % 2 ? -0.017 : 0.017);
      if (++step === chart.length * 16) {
        step = 0;
        pass = (pass + 1) % 4;
      }
    }
  }

  function running(value) {
    if (active === value) return;
    active = value;
    if (!active) release(duck);
    nextBeat = 0;
  }
  function suspend() {
    release(null, true);
    nextBeat = 0;
    if (ctx) void ctx.suspend().catch(() => {});
  }
  function dispose() {
    active = false;
    for (const name of Object.keys(hits)) hits[name] = -1;
    release(null, true);
    if (ctx) void ctx.close().catch(() => {});
    ctx = bank = master = notes = score = duck = null;
  }
  return {
    connect,
    set,
    play,
    running,
    tick,
    suspend,
    dispose,
    get enabled() {
      return enabled;
    },
    get fx() {
      return fx;
    },
    get music() {
      return music;
    },
  };
}
