const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
// Procedural sound only. One reusable rolling bed; short voices disconnect on completion.
export class BowlingAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.rolling = null;
    this.enabled = true;
    this.pending = null;
    this.timer = null;
    this.volume = 0.42;
    this.music = true;
    this.seed = 5371;
    this.beat = 0;
    this.voices = new Set();
    this.paused = false;
  }
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  apply({ enabled, music, volume }, paused = false) {
    this.enabled = enabled;
    this.volume = volume;
    this.music = music;
    this.paused = paused;
    const on = enabled && volume > 0 && !paused;
    if (this.context) this.master.gain.setTargetAtTime(on ? volume : 0, this.context.currentTime, 0.012);
    if (!on) this.reset();
    this.schedule();
  }
  unlock() {
    if (!this.enabled || !this.volume || this.paused) return;
    if (!this.context) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      try {
        this.context = new AC();
      } catch {
        return;
      }
      this.master = this.context.createGain();
      this.master.gain.value = this.volume;
      this.compressor = this.context.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 14;
      this.compressor.ratio.value = 4;
      this.master.connect(this.compressor);
      this.compressor.connect((globalThis.AsobiRoom?.output(this.context, 'master') ?? this.context.destination));
      this.noise = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
      this.rollNoise = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
      const d = this.noise.getChannelData(0),
        rd = this.rollNoise.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < d.length; i++) {
        brown = (brown + (this.random() * 2 - 1) * 0.08) / 1.015;
        d[i] = this.random() * 2 - 1;
        rd[i] = brown * 2.8;
      }
    }
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
    this.schedule();
  }
  // Schedule a swung bass and quiet electric keys against audio time.
  // This clock never advances the physics or the challenge sequence.
  schedule() {
    playClock.clearInterval(this.musicTimer);
    this.musicTimer = 0;
    if (!this.context || !this.playing || !this.audible || !this.music) return;
    const beat = () => {
      const now = this.context.currentTime;
      if (!(this.nextBeat > now - 0.05)) this.nextBeat = now + 0.018;
      const eighth = 30 / 102;
      while (this.nextBeat < now + 0.15) {
        const i = this.beat % 8;
        const bar = (this.beat >> 3) % 4;
        const root = [65.4064, 82.4069, 87.3071, 73.4162][bar];
        const offset = Math.max(0, this.nextBeat - now);
        if ([0, 3, 5].includes(i)) {
          const f = root * (i === 5 ? 1.4983 : i === 3 ? 2 : 1);
          this.tone(f, offset, i === 0 ? 0.48 : 0.29, 0.045, 'triangle', f * 0.997, 'music');
        }
        if (i === 1 || i === 6) {
          const chord = bar % 2 ? [1, 1.18921, 1.4983, 1.7818] : [1, 1.25992, 1.4983, 1.88775];
          chord.forEach((m, n) => this.tone(root * 4 * m, offset + n * 0.009, 0.38, 0.015, 'sine', null, 'music'));
        }
        if (i % 2 === 0) this.noiseBurst(i === 2 || i === 6 ? 1850 : 6700, 0.069, 0.021, offset, 1, 'music');
        this.beat++;
        this.nextBeat += eighth * (i % 2 ? 0.88 : 1.12);
      }
    };
    beat();
    this.musicTimer = playClock.setInterval(beat, 95);
  }
  get audible() {
    return !!(this.context && this.volume && this.enabled && !this.paused);
  }
  reset() {
    playClock.clearTimeout(this.timer);
    this.timer = this.pending = null;
    playClock.clearInterval(this.musicTimer);
    this.musicTimer = 0;
    this.stopRoll();
    for (const voice of this.voices) voice.stop();
    this.voices.clear();
    this.nextBeat = 0;
  }
  fall(index) {
    const note = [261.626, 293.665, 329.628, 391.995, 440, 523.251, 587.33, 659.255, 783.991, 1046.502][index - 1];
    if (!this.audible || !note) return;
    // Simultaneous pin drops become a short ascending strum.
    this.nextNote = Math.min(
      this.context.currentTime + 0.095,
      Math.max(this.nextNote || 0, this.context.currentTime),
    );
    this.tone(note, this.nextNote - this.context.currentTime, 0.225, index === 10 ? 0.093 : 0.043, 'sine');
    this.nextNote += 0.023;
  }
  machine(kind) {
    if (kind === 'clack') {
      this.noiseBurst(1980, 0.099, 0.14);
      this.tone(295, 0, 0.16, 0.073, 'triangle', 97);
    } else if (kind === 'sweep') {
      this.noiseBurst(830, 0.29, 0.14);
      this.tone(108, 0, 0.26, 0.032, 'triangle', 133);
    } else this.tone(84, 0, 0.146, 0.031, 'triangle', 75);
  }
  channel(role) {
    return globalThis.AsobiRoom?.output(this.context, role, this.master) ?? this.master;
  }
  send() {
    this.tone(124, 0, 0.136, 0.145, 'triangle', 49);
    this.noiseBurst(415, 0.19, 0.21);
    this.startRoll();
  }
  tone(freq, offset = 0, duration = 0.18, volume = 0.06, type = 'triangle', endFreq = null, role = 'effects') {
    if (!this.audible) return;
    const c = this.context,
      t = c.currentTime + offset,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g);
    g.connect(this.channel(role));
    o.start(t);
    o.stop(t + duration + 0.01);
    this.voices.add(o);
    o.onended = () => {
      this.voices.delete(o);
      o.disconnect();
      g.disconnect();
    };
  }
  noiseBurst(frequency, duration, volume, offset = 0, rate = 1, role = 'effects') {
    if (!this.audible) return;
    const c = this.context,
      t = c.currentTime + offset,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    s.playbackRate.value = rate;
    f.type = 'bandpass';
    f.frequency.value = frequency;
    f.Q.value = 0.65;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    s.connect(f);
    f.connect(g);
    g.connect(this.channel(role));
    s.start(t, this.random() * 0.5, duration / rate);
    this.voices.add(s);
    s.onended = () => {
      this.voices.delete(s);
      s.disconnect();
      f.disconnect();
      g.disconnect();
    };
  }
  hit(velocity, info = {}) {
    if (!this.audible) return;
    if (info.ambient) {
      this.noiseBurst(1300, 0.11, 0.045);
      this.tone(520 + this.random() * 160, 0, 0.09, 0.012);
      return;
    }
    if (!this.pending) this.pending = { velocity, count: 0, ball: false };
    this.pending.velocity = Math.max(this.pending.velocity, velocity);
    this.pending.count++;
    this.pending.ball ||= info.kind === 'ball';
    if (!this.timer)
      this.timer = playClock.setTimeout(() => {
        this.timer = null;
        const p = this.pending;
        this.pending = null;
        if (!p) return;
        const power = Math.min(1, p.velocity / 8),
          thickness = Math.min(1, p.count / 5),
          pitch = 0.88 + this.random() * 0.24,
          scale = p.ball ? 1 : 0.6;
        this.noiseBurst(
          (p.ball ? 2100 : 1650) * pitch,
          0.085,
          (0.2 + 0.35 * power + 0.12 * thickness) * scale,
          0,
          pitch,
        );
        this.tone((p.ball ? 510 : 680) * pitch, 0, 0.115, (0.09 + 0.16 * power) * scale, 'triangle', 180 * pitch);
        this.tone(1400 * pitch, 0.004, 0.05, (0.035 + 0.045 * thickness) * scale, 'sine', 760 * pitch);
      }, 12);
  }
  startRoll() {
    this.stopRoll();
    if (!this.audible) return;
    const c = this.context,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      o = c.createOscillator(),
      og = c.createGain();
    s.buffer = this.rollNoise;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 280;
    g.gain.value = 0;
    o.type = 'triangle';
    o.frequency.value = 44;
    og.gain.value = 0.025;
    s.connect(f);
    f.connect(g);
    g.connect(this.channel('effects'));
    o.connect(og);
    og.connect(this.channel('effects'));
    s.start();
    o.start();
    this.rolling = { s, f, g, o, og };
  }
  updateRoll(speed) {
    if (!this.rolling || !this.context) return;
    const r = this.rolling,
      t = this.context.currentTime,
      v = Math.max(0, Math.min(1.3, speed / 8));
    r.g.gain.setTargetAtTime(0.13 * v, t, 0.06);
    r.og.gain.setTargetAtTime(0.022 * v, t, 0.06);
    r.f.frequency.setTargetAtTime(110 + speed * 29, t, 0.07);
    r.s.playbackRate.setTargetAtTime(0.55 + speed * 0.075, t, 0.07);
    r.o.frequency.setTargetAtTime(30 + speed * 4, t, 0.07);
  }
  stopRoll() {
    const r = this.rolling;
    if (!r || !this.context) return;
    this.rolling = null;
    const t = this.context.currentTime;
    r.g.gain.setTargetAtTime(0.0001, t, 0.045);
    r.og.gain.setTargetAtTime(0.0001, t, 0.045);
    r.s.stop(t + 0.22);
    r.o.stop(t + 0.22);
    r.s.onended = () => {
      r.s.disconnect();
      r.f.disconnect();
      r.g.disconnect();
      r.o.disconnect();
      r.og.disconnect();
    };
  }
  gutter() {
    this.tone(125, 0, 0.18, 0.075, 'triangle', 44);
    this.noiseBurst(280, 0.14, 0.12);
  }
  fanfare(kind) {
    if (kind === 'strike') {
      [130.813, 195.998, 246.941, 329.628].forEach((f, i) => this.tone(f, 0.04 + 0.022 * i, 0.76, 0.082, 'sine'));
      this.tone(100, 0.01, 0.29, 0.15, 'sine', 38);
    }
    const notes =
      kind === 'strike' ? [392, 523.25, 659.25, 784, 1046.5] : kind === 'spare' ? [392, 523.25, 784] : [];
    notes.forEach((f, i) => {
      this.tone(f, i * 0.065, 0.25, 0.07);
      this.tone(f * 2, i * 0.065, 0.18, 0.018, 'sine');
    });
    if (kind === 'strike' || kind === 'spare')
      for (let i = 0; i < (kind === 'strike' ? 4 : 2); i++)
        this.noiseBurst(700 + i * 150, 0.35, 0.13, i * 0.09, 0.9 + i * 0.04);
  }
}
