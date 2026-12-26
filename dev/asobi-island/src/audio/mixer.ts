type Cue = 'title' | 'beach' | 'jungle' | 'volcano' | 'race' | 'bonus' | 'awards' | 'victory';
type SceneTone = 'shore' | 'rainforest' | 'caldera';
type Loop = { src: AudioBufferSourceNode; gain: GainNode };
type OneShot = [string, number, number, number, number?];
// Sound effects are non-musical, local assets from the shared game library.
// Name, offset, clip length, relative rate and gain. No autoplay context on page load.
const fx: Record<string, OneShot> = {
  tap: ['arena', 0.812, 0.176, 1.26, 0.46],
  back: ['arena', 0.314, 0.17, 0.84, 0.39],
  accept: ['arena', 0.812, 0.398, 1, 0.56],
  count: ['arena', 0.812, 0.29, 0.86, 0.41],
  match: ['arena', 3.286, 1, 1.12, 0.67],
  unlock: ['arena', 4.313, 1.39, 1, 0.74],
  item: ['arena', 2.199, 0.84, 1.13, 0.64],
  coin: ['arena', 0.812, 0.396, 1.58, 0.7],
  start: ['arena', 1.226, 0.93, 1.14, 0.61],
  finish: ['arena', 5.713, 2, 1, 0.48],
  award: ['arena', 4.313, 1.34, 1.08, 0.72],
  win: ['arena', 5.713, 2, 1, 0.85],
  step: ['tabi', 0, 0.31, 1.12, 0.51],
  die: ['gear', 0.02, 0.32, 1.34, 0.74],
  land: ['soil', 0.01, 0.38, 1.16, 0.62],
  jump: ['arena', 0.533, 0.262, 1.04, 0.57],
  roll: ['gear', 0, 0.54, 1.04],
  settle: ['arena', 0.812, 0.397, 1.22, 0.66],
  hit: ['arena', 0, 0.284, 0.92, 0.76],
  trip: ['soil', 0, 0.36, 0.91, 0.84],
  splash: ['shore', 2.58, 0.87, 1.3, 0.94],
  charge: ['arena', 1.226, 0.91, 1.29, 0.49],
  brake: ['gear', 0.13, 0.23, 0.74, 0.44],
  slide: ['paper', 0, 0.54, 0.92, 0.65],
  boost: ['release', 0.03, 0.52, 0.97, 0.65],
  guard: ['gear', 0, 0.3, 0.91, 0.61],
  break: ['soil', 0.02, 0.5, 0.58, 0.74],
  fall: ['arena', 0.536, 0.26, 0.66, 0.6],
  crash: ['caldera', 1.74, 0.76, 0.87, 1],
  warn: ['arena', 0.314, 0.204, 0.74, 0.69],
  animal: ['rainforest', 1.2, 1.62, 1, 0.68],
};
const aliases: Record<string, string> = {
  block: 'guard',
  push: 'hit',
  caught: 'trip',
  derail: 'break',
  recover: 'jump',
  dash: 'charge',
  lose: 'fall',
  bounce: 'die',
  hoop: 'coin',
  collect: 'coin',
  grab: 'item',
  thud: 'hit',
  shoot: 'boost',
  drop: 'fall',
  rock: 'break',
  splashdown: 'splash',
  success: 'accept',
  bad: 'warn',
  error: 'warn',
  good: 'accept',
  animalCall: 'animal',
  gate: 'unlock',
};
export class Mixer {
  private ctx?: AudioContext;
  private effects?: AudioNode;
  private ambience?: GainNode;
  private buffers = new Map<string, Promise<AudioBuffer | undefined>>();
  private requested: (string | null)[] = [null, null];
  private live: (Loop | undefined)[] = [];
  private clocks = new Map<string, number>();
  private cues: [Cue, SceneTone | null] = ['title', 'shore'];
  private voices = new Set<AudioBufferSourceNode>();
  private generation = 0;
  constructor(public environment: number) {}
  open() {
    if (this.ctx) {
      if (!window.AsobiRoom.clock.paused && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const ctx = (this.ctx = new AudioContext());
      const env = (this.ambience = ctx.createGain());
      env.gain.value = this.environment / 100;
      env.connect(window.AsobiRoom.output(ctx, 'master'));
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -8;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.1;
      compressor.connect(window.AsobiRoom.output(ctx, 'effects'));
      this.effects = compressor;
      this.load('arena');
      this.play(...this.cues);
      ctx.resume().catch(() => {});
    } catch {
      /* A missing AudioContext leaves all controls usable. */
    }
  }
  setEnvironment(value: number) {
    this.environment = value;
    if (this.ctx) this.ambience?.gain.setTargetAtTime(value / 100, this.ctx.currentTime, 0.015);
  }
  private load(key: string) {
    const ctx = this.ctx!;
    let record = this.buffers.get(key);
    if (!record) {
      const dir = ['arena', 'soil', 'tabi', 'gear', 'release', 'paper'].includes(key) ? 'room' : 'audio';
      record = fetch('./' + dir + '/' + key + '.mp3')
        .then((r) => {
          if (!r.ok) throw Error('Optional audio asset unavailable');
          return r.arrayBuffer();
        })
        .then((data) => ctx.decodeAudioData(data))
        .catch(() => {
          this.buffers.delete(key);
          return undefined;
        });
      this.buffers.set(key, record);
      if (this.buffers.size > 8) {
        const stale = [...this.buffers.keys()].find(
          (k) => dir === 'audio' && k !== 'arena' && !this.requested.includes(k) && k !== key,
        );
        if (stale) this.buffers.delete(stale);
      }
    }
    return record;
  }
  play(music: Cue, environment: SceneTone | null) {
    this.cues = [music, environment];
    if (!this.ctx) return;
    void this.switch(0, music);
    void this.switch(1, environment);
  }
  private async switch(index: number, name: string | null) {
    if (this.requested[index] === name) return;
    this.requested[index] = name;
    const ctx = this.ctx!,
      old = this.live[index],
      time = ctx.currentTime;
    if (old) {
      old.gain.gain.cancelScheduledValues(time);
      old.gain.gain.setTargetAtTime(0, time, 0.12);
      old.src.stop(time + 0.68);
      this.live[index] = undefined;
    }
    if (!name) return;
    const data = await this.load(name);
    if (this.requested[index] !== name || this.ctx !== ctx) return;
    if (!data) {
      this.requested[index] = null;
      return;
    }
    const src = ctx.createBufferSource(),
      gain = ctx.createGain();
    src.buffer = data;
    src.loop = true;
    src.connect(gain);
    gain.connect(index === 0 ? window.AsobiRoom.output(ctx, 'music') : this.ambience!);
    const at = ctx.currentTime;
    gain.gain.setValueAtTime(0.01, at);
    gain.gain.linearRampToValueAtTime(index === 0 ? 0.49 : 0.84, at + 0.25);
    src.start(at);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
    };
    this.live[index] = { src, gain };
  }
  sound = (name: string, level = 1) => {
    const ctx = this.ctx;
    if (!ctx || window.AsobiRoom.clock.paused || this.voices.size > 15) return;
    const key = aliases[name] ?? name;
    const now = ctx.currentTime;
    if (now - (this.clocks.get(key) ?? -5) < (key === 'step' ? 0.09 : 0.05)) return;
    this.clocks.set(key, now);
    const [sample, at, length, speed, gain = 0.54] = fx[key] ?? fx.tap;
    const gen = this.generation;
    void this.load(sample).then((data) => {
      if (
        !data ||
        gen !== this.generation ||
        ctx !== this.ctx ||
        ctx.currentTime - now > 0.34 ||
        at >= data.duration
      )
        return;
      const src = ctx.createBufferSource(),
        env = ctx.createGain(),
        t = ctx.currentTime;
      src.buffer = data;
      src.playbackRate.value = speed;
      const amount = gain * level,
        span = Math.min(length, data.duration - at) / speed;
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(amount, t + 0.006);
      env.gain.setValueAtTime(amount, t + span * 0.8);
      env.gain.linearRampToValueAtTime(0, t + span);
      src.connect(env).connect(this.effects!);
      this.voices.add(src);
      src.onended = () => {
        this.voices.delete(src);
        src.disconnect();
        env.disconnect();
      };
      src.start(t, at, length);
    });
  };
  stopFX() {
    this.generation++;
    for (const src of this.voices) src.stop();
    this.voices.clear();
  }
  close() {
    this.stopFX();
    this.requested = [];
    this.buffers.clear();
    this.ctx?.close().catch(() => {});
    this.ctx = undefined;
  }
}
