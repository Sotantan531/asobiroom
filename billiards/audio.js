const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
// Original electric-piano voicings. SFX and the rhythm section share a
// musical key and one Web Audio clock. No network assets or game RNG.
const chords = [
  [196, 246.94, 293.66, 369.99],
  [174.61, 220, 261.63, 329.63],
  [164.81, 207.65, 246.94, 311.13],
  [174.61, 220, 277.18, 349.23],
  [196, 246.94, 293.66, 440],
  [174.61, 220, 329.63, 392],
  [164.81, 207.65, 293.66, 369.99],
  [146.83, 220, 261.63, 349.23],
];
const key = 'asobiroom.billiards.audio.v1';
export class PoolAudio {
  constructor() {
    this.musicOn = this.sfxOn = true;
    this.ctx = null;
    this.timer = 0;
    this.bar = 0;
    this.next = 0;
    this.lastHit = this.lastRail = -1;
    try {
      const prefs = JSON.parse(localStorage.getItem(key));
      this.musicOn = prefs?.music !== false;
      this.sfxOn = prefs?.sfx !== false;
    } catch {}
  }
  unlock() {
    if ((!this.musicOn && !this.sfxOn) || document.hidden) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!this.ctx) {
      try {
        this.ctx = new Audio({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      const ctx = this.ctx;
      this.bgm = ctx.createGain();
      this.fx = ctx.createGain();
      this.fx.connect(globalThis.AsobiRoom?.output(ctx, 'effects') ?? ctx.destination);
      this.bgm.connect(globalThis.AsobiRoom?.output(ctx, 'music') ?? ctx.destination);
      this.bgm.gain.value = +this.musicOn;
      this.fx.gain.value = +this.sfxOn;
      this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.16), ctx.sampleRate);
      const a = this.noise.getChannelData(0);
      let n = 91;
      for (let i = 0; i < a.length; i++) {
        n = (n * 16807) % 2147483647;
        a[i] = n / 1073741824 - 1;
      }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    if (this.musicOn && !this.timer) this.music();
  }
  toggle(sfx) {
    if (sfx) this.sfxOn = !this.sfxOn;
    else this.musicOn = !this.musicOn;
    try {
      localStorage.setItem(key, JSON.stringify({ sfx: this.sfxOn, music: this.musicOn }));
    } catch {}
    this.unlock();
    this.sync();
  }
  sync() {
    if (!this.ctx) return;
    if (!this.musicOn || document.hidden) {
      playClock.clearTimeout(this.timer);
      this.timer = 0;
    }
    const t = this.ctx.currentTime;
    this.fx.gain.setTargetAtTime(+this.sfxOn, t, 0.008);
    this.bgm.gain.setTargetAtTime(+this.musicOn, t, 0.025);
    if (document.hidden || (!this.musicOn && !this.sfxOn)) this.pause();
    else this.unlock();
  }
  pause() {
    playClock.clearTimeout(this.timer);
    this.timer = 0;
    this.ctx?.suspend().catch(() => {});
  }
  music() {
    const now = this.ctx.currentTime;
    if (this.next < now) this.next = now + 0.03;
    if (this.next - now < 0.21) {
      const t = this.next,
        b = this.bar++ % chords.length;
      const chord = chords[b],
        beat = 0.6;
      const play = (hz, beatAt, duration, volume, type = 'sine') =>
        this.note(hz, t + beatAt * beat, duration, volume, type, this.bgm);
      play(chord[0] / 2, 0, 0.86, 0.046);
      play(chord[2] / 2, 2, 0.65, 0.028);
      play(chords[(b + 1) % chords.length][0] / 2, 3.68, 0.22, 0.017);
      chord.forEach((hz, i) => {
        play(hz, 0.04 * i, 1.83, 0.016);
        play(hz * 2, 0.04 * i, 0.33, 0.002, 'triangle');
      });
      [1.66, 2.66, 3].forEach((e, i) => play(chord[(b + i) % 4] * (i === 0 ? 1 : 2), e, 0.57, 0.011));
      for (const step of [1, 2.66, 3]) this.brush(t + step * beat, 0.094, 0.012, 4200, this.bgm);
      this.next += 4 * beat;
    }
    this.timer = playClock.setTimeout(
      () => {
        this.timer = 0;
        if (this.musicOn && !document.hidden) this.music();
      },
      Math.max(36, (this.next - now - 0.16) * 1000),
    );
  }
  fade(source, destination, time, duration, volume, attack) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.00001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.00001, time + duration);
    source.connect(gain).connect(destination);
  }
  note(freq, t, d, v, type = 'sine', dest = this.fx, tail = 0) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (tail) osc.frequency.exponentialRampToValueAtTime(tail, t + d);
    this.fade(osc, dest, t, d, v, dest === this.bgm ? 0.023 : 0.0025);
    osc.start(t);
    osc.stop(t + d + 0.01);
  }
  brush(t, d, v, f, dest = this.fx) {
    const src = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter();
    src.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.value = f;
    filter.Q.value = 1;
    src.connect(filter);
    this.fade(filter, dest, t, d, v, 0.001);
    src.start(t);
    src.stop(t + d);
  }
  get ready() {
    return this.sfxOn && this.ctx && !document.hidden;
  }
  tick() {
    if (this.ready) this.note(700, this.ctx.currentTime, 0.063, 0.021, 'sine', this.fx, 480);
  }
  cue(speed) {
    if (!this.ready) return;
    const t = this.ctx.currentTime,
      k = Math.min(1, 0.22 + speed * 0.15);
    this.note(174, t, 0.133, 0.17 * k, 'triangle', this.fx, 77);
    this.note(952, t, 0.058, 0.05 * k);
    this.brush(t, 0.066, 0.34 * k, 1280);
  }
  collide(speed) {
    if (!this.ready || speed < 0.13) return;
    const t = this.ctx.currentTime;
    if ((t - this.lastHit < 0.016 && speed < 2.5) || t === this.lastHit) return;
    this.lastHit = t;
    const v = Math.min(0.094, 0.014 + speed * 0.029);
    this.note(1180 + Math.min(260, speed * 36), t, 0.047, v);
    this.note(674, t, 0.075, v * 0.74, 'triangle');
    this.brush(t, 0.026, v * 2, 3220);
  }
  rail(speed) {
    if (!this.ready || speed < 0.2 || this.ctx.currentTime - this.lastRail < 0.037) return;
    const t = (this.lastRail = this.ctx.currentTime);
    this.note(279, t, 0.11, Math.min(0.081, speed * 0.033), 'triangle', this.fx, 155);
    this.brush(t, 0.046, 0.075, 820);
  }
  pocket(chain, scratch = false) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.note(175, t, 0.25, 0.13, 'sine', this.fx, 65);
    this.brush(t, 0.125, 0.17, 876);
    this.note(362, t + 0.079, 0.178, 0.06, 'triangle');
    if (!scratch) {
      const root = [392, 493.88, 587.33, 739.98, 784][Math.min(4, chain - 1)];
      [1, 1.5, 2].forEach((n, i) => this.note(n * root, t + 0.086 + i * 0.064, 0.61, 0.044 - i * 0.007));
    }
  }
  foul() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.note(220, t, 0.24, 0.052, 'triangle');
    this.note(164.81, t + 0.165, 0.34, 0.046);
  }
  coin() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    for (const offset of [0, 0.056, 0.136]) this.note(1770 - offset * 1200, t + offset, 0.23, 0.026);
  }
  win() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    [392, 493.88, 587.33, 783.99, 987.77].forEach((n, i) => this.note(n, t + i * 0.09, 0.75, 0.058, 'triangle'));
    for (const hz of chords[0]) this.note(hz, t + 0.45, 1.4, 0.044);
  }
}
