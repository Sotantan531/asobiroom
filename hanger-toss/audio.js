import { readValue, store } from './records.js?v=20261220';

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
  let ctx,
    master,
    notes,
    score,
    noise,
    active = false,
    nextBeat = 0,
    beat = 0;
  // Separate gain buses let the chords decay after mute and prevent a burst
  // of old sounds on resume.
  function apply() {
    if (!ctx) return;
    for (const [node, gain] of [
      [master, enabled ? 0.84 : 0],
      [score, music],
      [notes, fx],
    ])
      node.gain.setTargetAtTime(gain, ctx.currentTime, 0.018);
  }
  function connect() {
    if (!enabled || !Context || document.hidden) return;
    if (!ctx) {
      try {
        ctx = new Context();
        master = ctx.createGain();
        notes = ctx.createGain();
        score = ctx.createGain();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -15;
        compressor.knee.value = 11;
        compressor.ratio.value = 4;
        notes.connect(globalThis.AsobiRoom?.output(ctx, 'effects', master) ?? master);
        score.connect(globalThis.AsobiRoom?.output(ctx, 'music', master) ?? master);
        master.connect(compressor);
        compressor.connect((globalThis.AsobiRoom?.output(ctx, 'master') ?? ctx.destination));
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.35), ctx.sampleRate);
        const channel = noise.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
        master.gain.value = 0;
        apply();
      } catch {
        ctx = null;
        return;
      }
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  }
  function set(sound, vol = fx, bgm = music) {
    enabled = sound;
    fx = vol;
    music = bgm;
    apply();
    store('trick-shot-sound', String(enabled));
    store(volumeKey, JSON.stringify({ fx, music }));
    connect();
  }
  function envelope(source, bus, t, level, life, rise) {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.00001, t);
    amp.gain.exponentialRampToValueAtTime(level, t + rise);
    amp.gain.exponentialRampToValueAtTime(0.00001, t + life);
    source.connect(amp);
    amp.connect(bus);
    return amp;
  }
  function tone(frequency, level = 0.18, life = 0.3, delay = 0, wave = 'sine', end = frequency, bus = notes) {
    const t = ctx.currentTime + delay,
      o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(frequency, t);
    if (end !== frequency) o.frequency.exponentialRampToValueAtTime(end, t + life * 0.76);
    const amp = envelope(o, bus, t, level, life, bus === score ? 0.024 : 0.004);
    o.onended = () => {
      o.disconnect();
      amp.disconnect();
    };
    o.start(t);
    o.stop(t + life + 0.01);
  }
  function sweep(high, low, length, level) {
    const sound = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      now = ctx.currentTime;
    sound.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(high, now);
    filter.frequency.exponentialRampToValueAtTime(low, now + length);
    filter.Q.value = 1.9;
    sound.connect(filter);
    const amp = envelope(filter, notes, now, level, length, 0.019);
    sound.onended = () => {
      amp.disconnect();
      filter.disconnect();
      sound.disconnect();
    };
    sound.start(now);
    sound.stop(now + length);
  }
  function chime(f, v = 0.19, span = 0.73, delay = 0) {
    tone(f, v, span, delay);
    tone(f * 2.008, v * 0.39, span * 0.73, delay);
    tone(f * 3.05, v * 0.13, span * 0.23, delay);
  }
  function play(type, x = 0) {
    if (!enabled || !ctx || !fx || document.hidden) return;
    const intensity = Math.max(0.23, Math.min(1, x / 3));
    switch (type) {
      case 'ui':
        tone(605, 0.085, 0.09, 0, 'sine', 742);
        break;
      case 'begin':
        chime(392, 0.14, 0.29);
        chime(587, 0.16, 0.42, 0.09);
        break;
      case 'launch':
        sweep(1120 + x * 4, 350, 0.32, 0.39);
        tone(192, 0.12, 0.21, 0, 'triangle', 320 + x);
        break;
      case 'metal':
        chime(954 + x * 18, 0.135 * intensity, 0.32);
        sweep(4920, 1126, 0.07, 0.27 * intensity);
        break;
      case 'wood':
        sweep(1850, 240, 0.15, 0.58 * intensity);
        tone(239, 0.22 * intensity, 0.17, 0, 'triangle', 119);
        break;
      case 'hook':
        chime(659, 0.17, 0.56);
        chime(988, 0.11, 0.53, 0.048);
        break;
      case 'swing':
        chime([392, 523, 659, 784, 1047][x] || 784, 0.14, 0.51);
        break;
      case 'detach':
        tone(407, 0.08, 0.24, 0, 'sine', 253);
        break;
      case 'rack':
      case 'clear':
        (type === 'rack' ? [523, 659, 784] : [392, 523, 659, 784, 988, 1175, 1568]).forEach((f, i) =>
          chime(f, 0.165, 0.85 + i * 0.058, i * 0.063),
        );
        tone(196, 0.25, 0.84, 0.05, 'triangle');
        break;
      case 'slow':
        sweep(3690, 672, 0.32, 0.25);
        chime(494, 0.19, 1.41);
        chime(741, 0.13, 1.48, 0.066);
        break;
    }
  }
  // A four-bar fingerpicked loop. Schedule on the audio clock, not by frames.
  const changes = [
    [130.81, 196, 246.94, 329.63],
    [110, 164.81, 261.63, 329.63],
    [87.31, 174.61, 220, 329.63],
    [98, 196, 293.66, 349.23],
  ];
  function tick() {
    if (!enabled || !ctx || !active || !music || ctx.state !== 'running' || document.hidden) return;
    if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + 0.025;
    while (nextBeat < ctx.currentTime + 0.19) {
      const idx = beat % 8,
        bar = (beat >> 3) % 4;
      const Hz = changes[bar][[0, 2, 1, 3, 0, 1, 2, 3][idx]];
      const delay = nextBeat - ctx.currentTime;
      if (idx !== 7 || bar % 2 === 0) {
        tone(Hz, 0.156, 0.97, delay, 'sine', Hz, score);
        tone(Hz * 2, 0.049, 0.65, delay, 'triangle', Hz * 2, score);
        if (idx === 3 && bar % 2 === 0) tone(Hz * 3, 0.049, 0.92, delay + 0.017, 'sine', Hz * 3, score);
      }
      nextBeat += idx % 2 ? 0.29 : 0.34;
      beat = (beat + 1) % 32;
    }
  }
  function running(value) {
    if (value && !active) {
      nextBeat = 0;
      beat = 0;
    }
    active = value;
  }
  function suspend() {
    if (ctx) void ctx.suspend().catch(() => {});
  }
  function dispose() {
    active = false;
    if (ctx) void ctx.close().catch(() => {});
    ctx = null;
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
