// "Drive" (150 bpm, 16 bars) and "Summit" are original instrumental recordings
// generated with Sound for this game. The reactive parts and mechanical noises
// are built once on the first gesture. All layers use the Web Audio clock.
const RATE = 24000;
const TAU = Math.PI * 2;
const BAR = 4 * 60 / 150;
const clamp = x => Math.max(0, Math.min(1, Number(x) || 0));

function render(context, duration, score) {
  const buffer = context.createBuffer(1, Math.round(RATE * duration), RATE);
  const data = buffer.getChannelData(0);
  // Damped partial with a smooth attack and optional pitch slide.
  function tone(t, hz, seconds, amp, to = hz, attack = .002, decay = 3) {
    let phase = 0;
    const offset = Math.round(t * RATE), n = Math.round(seconds * RATE);
    for (let i = 0; i < n && i + offset < data.length; i++) {
      const x = i / n;
      phase += (hz + (to - hz) * x) * TAU / RATE;
      const envelope = Math.min(1, i / (attack * RATE)) * (1 - x) ** decay;
      data[offset + i] += Math.sin(phase) * envelope * amp;
    }
  }
  // Strike a resonator with filtered noise. Its bandwidth determines whether
  // we hear a metal ring, a pneumatic hiss or a broad rush of air.
  function air(t, hz, seconds, amp, q = 1, attack = .003, decay = 2) {
    const offset = Math.round(t * RATE), n = Math.round(seconds * RATE);
    const w = hz * TAU / RATE, alpha = Math.sin(w) / (2 * q);
    const a = 2 * Math.cos(w) / (1 + alpha), b = (alpha - 1) / (1 + alpha);
    const gain = Math.sqrt(alpha / (1 + alpha)) * amp;
    let y1 = 0, y2 = 0, x1 = 0, x2 = 0;
    for (let i = 0; i < n && i + offset < data.length; i++) {
      const x = 2 * Math.random() - 1;
      const y = a * y1 + b * y2 + (x - x2) * gain;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      data[offset + i] += y * Math.min(1, i / (RATE * attack)) * (1 - i / n) ** decay;
    }
  }
  function bell(t, hz, seconds, amp) {
    tone(t, hz, seconds, amp);
    tone(t, hz * 2.008, seconds * .46, amp * .29);
    tone(t + .006, hz * 3.06, seconds * .21, amp * .13);
    tone(t + .042, hz * .997, seconds * .76, amp * .27);
  }
  score({ tone, air, bell });
  // 2 ms edge guard, including recordings cut off by the loop boundary.
  for (let i = 0; i < 48; i++) data[data.length - 1 - i] *= i / 48;
  return buffer;
}

function makeLibrary(ctx) {
  const sample = (duration, score) => render(ctx, duration, score);
  return {
    count: sample(.23, ({ bell, tone }) => {
      bell(0, 440, .22, .22);
      tone(0, 135, .13, .22, 56);
    }),
    start: sample(.55, ({ bell, air }) => {
      air(0, 810, .27, .09);
      bell(0, 659, .29, .20);
      bell(.049, 880, .48, .21);
    }),
    question: sample(.13, ({ tone }) => {
      tone(0, 480, .047, .105, 790);
      tone(.031, 988, .088, .093);
    }),
    answer: sample(.075, ({ tone, air }) => {
      tone(0, 390, .068, .16, 145);
      air(0, 1520, .048, .12, 1.8);
    }),
    correct: sample(.49, ({ bell, tone }) => {
      tone(0, 244, .125, .18, 81);
      bell(0, 659.25, .303, .22);
      bell(.075, 880, .41, .29);
    }),
    final: sample(.94, ({ bell, air }) => {
      [440, 659, 880, 1318].forEach((hz, i) => bell(i * .073, hz, .69, .22 - .026 * i));
      air(.16, 2850, .66, .059, .64, .10);
    }),
    wrong: sample(.29, ({ tone, air }) => {
      for (const hz of [146, 156]) {
        tone(0, hz, .232, .23, hz * .61, .006, 1);
        tone(0, hz * 3, .215, .095, hz * 1.86, .008, 1);
      }
      air(0, 90, .24, .23);
    }),
    launch: sample(.42, ({ tone, air }) => {
      air(0, 480, .088, .16);
      tone(.012, 117, .235, .19, 63);
      air(.031, 2050, .34, .083, .61, .066);
      tone(.023, 190, .32, .084, 595, .088, 1);
    }),
    pass: sample(.135, ({ air, tone }) => {
      air(0, 550, .13, .23, .72, .034, 1);
      tone(.019, 382, .096, .064, 153);
    }),
    slide: sample(.24, ({ air, tone }) => {
      air(0, 1150, .184, .118, .69, .028, 1);
      tone(.006, 142, .14, .07, 278, .033, 1);
      air(.134, 450, .103, .11);
      tone(.14, 93, .09, .108, 57);
    }),
    chime: sample(.55, ({ bell, tone }) => {
      bell(0, 1109, .41, .13);
      bell(.061, 880, .48, .16);
      tone(0, 124, .172, .17, 66);
    }),
    release: sample(.235, ({ air, tone }) => {
      for (const t of [0, .037]) {
        air(t, 1920, .074, .11, 1.3);
        tone(t, 740, .111, .086, 612);
        tone(t, 137, .18, .16, 72);
      }
      air(.04, 2880, .19, .1, .77, .021);
    }),
    brake: sample(.36, ({ air, tone }) => {
      air(0, 740, .344, .19, .8, .045, 1);
      for (const hz of [490, 877, 931, 1640])
        tone(0, hz, .31, .044, hz * .63, .041, 1);
      air(.015, 3160, .278, .107, 1.2, .053);
    }),
    impact: sample(.71, ({ air, tone }) => {
      tone(0, 132, .096, .32, 53, .003, 1);
      tone(.021, 68, .56, .34, 32, .034, 2);
      air(0, 146, .59, .263, .7);
      air(.005, 972, .237, .19);
      for (const t of [.016, .094, .191, .244]) {
        air(t, 1860, .095, .111);
        tone(t, 345, .26, .116, 319);
        tone(t, 573, .179, .057);
      }
    }),
    warning: sample(.42, ({ tone }) => {
      for (const t of [0, .16]) {
        tone(t, 740, .18, .149, 740, .01, 1);
        tone(t, 1480, .12, .044, 1480, .01, 1);
      }
    }),
    tick: sample(.124, ({ tone, air }) => {
      tone(0, 880, .122, .21, 880, .003, 2);
      air(0, 1220, .054, .11);
    }),
    end: sample(.92, ({ tone, bell }) => {
      bell(0, 392, .412, .21);
      bell(.138, 293.66, .67, .24);
      tone(.131, 147, .715, .218);
      tone(.131, 74, .78, .205);
    }),
    rooftop: sample(1.1, ({ air, tone }) => {
      tone(0, 127, .26, .23, 53);
      air(.03, 910, .68, .12, .62, .093);
      air(.12, 3560, .95, .064, 1.4, .19);
    }),
    // Drive gears and falling air, rate and level adjusted in update().
    motor: sample(1, ({ tone }) => {
      for (const [hz, a] of [[65,.21],[130,.087],[194,.041],[328,.043],[781,.012]])
        tone(0, hz, 1, a, hz, .001, 0);
    }),
    wind: sample(1.6, ({ air }) => {
      air(0, 105, 1.6, .169, .52, .003, 0);
      air(0, 360, 1.6, .101, .95, .003, 0);
      air(0, 1140, 1.6, .04, .54, .003, 0);
    }),
    cable: sample(1.2, ({ air }) => {
      air(0, 374, 1.2, .105, 14, .003, 0);
      air(0, 923, 1.2, .057, 19, .003, 0);
      for (let i = 0; i < 20; i++) air(i * .06, 2130, .05, .067, 1.2);
    }),
    // Two-bar layers all start together, even when initially silent.
    bass: sample(2 * BAR, ({ tone, air }) => {
      for (let i = 0; i < 8; i++) {
        const t = i * .4;
        tone(t + .18, 110, .21, .126, 109, .013, 2);
        tone(t + .18, 220, .16, .044);
        air(t + .203, 3400, .095, .055, .63);
        if (i % 2) {
          air(t, 1220, .148, .106, .52);
          tone(t, 205, .21, .096, 144);
        }
      }
    }),
    top: sample(2 * BAR, ({ bell, air }) => {
      for (let i = 0; i < 8; i++) {
        const t = i * .4;
        bell(t, i % 2 ? 659.25 : 880, .289, .066);
        bell(t + .205, 440, .18, .068);
        air(t + .303, 3930, .072, .04);
      }
    }),
    summitPulse: sample(2 * BAR, ({ tone }) => {
      for (let i = 0; i < 16; i++) {
        for (const hz of [220, 329.63, 442, 551]) {
          tone(i * .2, hz, .198, .056, hz * .997, .045, 2);
        }
      }
    }),
    pressure: sample(2 * BAR, ({ tone, air }) => {
      for (let i = 0; i < 16; i++) {
        const t = i * .2;
        tone(t, i % 2 ? 1100 : 1318, .083, .073);
        air(t, 2450, .067, .097);
        if (i % 4 === 0) tone(t, 103, .26, .167, 55);
      }
    }),
  };
}

const target = (param, x, now, tau = .028) => param.setTargetAtTime(x, now, tau);

export class LiftAudio {
  constructor() {
    this.music = this.effects = 1;
    this.voices = new Set();
    this.loops = {};
    this.files = {};
  }

  async init() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context || this.disposed) return;
    if (!this.ctx) {
      let ctx;
      try { ctx = new Context({ latencyHint: 'interactive' }); }
      catch { return; }
      this.ctx = ctx;
      this.resume();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.knee.value = 4;
      limiter.ratio.value = 10;
      limiter.attack.value = .002;
      limiter.release.value = .125;
      const shared = globalThis.AsobiRoom?.output;
      limiter.connect(shared?.(ctx) ?? ctx.destination);
      for (const channel of ['music', 'effects']) {
        const bus = this[channel + 'Bus'] = ctx.createGain();
        bus.gain.value = this[channel];
        bus.connect(shared?.(ctx, channel, limiter) ?? limiter);
      }
      this.score = ctx.createGain();
      this.score.connect(this.musicBus);
      this.samples = makeLibrary(ctx);
    } else this.resume();
    // Failed optional files are retried on the next play, never per question.
    if (!this.loading) {
      this.abort = new AbortController();
      const timeout = setTimeout(() => this.abort.abort(), 5000);
      this.loading = Promise.all(['drive', 'summit'].map(async name => {
        if (this.files[name]) return;
        try {
          const url = new URL('./audio/' + name + '.mp3', import.meta.url);
          const res = await fetch(url, { signal: this.abort.signal });
          if (!res.ok || this.disposed) return;
          const file = await this.ctx.decodeAudioData(await res.arrayBuffer());
          if (this.disposed) return;
          this.files[name] = file;
          if (name === 'drive' && this.playing) this.startBed();
        } catch { /* The controls and synthesized cues still work offline. */ }
      })).finally(() => {
        clearTimeout(timeout);
        this.loading = null;
      });
    }
    await this.loading;
  }

  volume(music, effects) {
    this.music = clamp(music);
    this.effects = clamp(effects);
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const key of ['music', 'effects']) {
      const gain = this[key + 'Bus'].gain;
      if (!this.voices.size) {
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(this[key], now);
      } else target(gain, this[key], now, .009);
    }
  }

  voice(buffer, bus, level, loop = false, offset = 0, pan = 0) {
    const c = this.ctx;
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = buffer;
    src.loop = loop;
    gain.gain.value = level;
    src.connect(gain);
    if (pan && c.createStereoPanner) {
      const panner = c.createStereoPanner();
      panner.pan.value = pan;
      gain.connect(panner).connect(bus);
    } else gain.connect(bus);
    const voice = { src, gain: gain.gain };
    this.voices.add(voice);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
      this.voices.delete(voice);
    };
    if (!loop && (buffer === this.samples.pass || buffer === this.samples.launch))
      src.playbackRate.value = .97 + Math.random() * .06;
    src.start(loop ? Math.max(c.currentTime, this.epoch) : c.currentTime, offset);
    return voice;
  }

  startBed() {
    const track = this.files.drive;
    if (!track || this.loops.drive) return;
    const offset = Math.max(0, this.ctx.currentTime - this.epoch) % track.duration;
    this.loops.drive = this.voice(track, this.score, .75, true, offset);
  }

  start() {
    if (this.playing) this.stop();
    this.playing = true;
    this.epoch = this.ctx.currentTime + .004;
    this.score.gain.cancelScheduledValues(this.ctx.currentTime);
    this.score.gain.value = 1;
    this.startBed();
    for (const key of ['bass', 'top', 'summitPulse', 'pressure', 'motor', 'wind', 'cable']) {
      const bus = ['motor', 'wind', 'cable'].includes(key) ? this.effectsBus : this.score;
      this.loops[key] = this.voice(this.samples[key], bus, 0, true);
    }
  }

  play(event) {
    if (!this.ctx || !this.samples[event]) return;
    const now = this.ctx.currentTime;
    let pan = 0;
    if (event === 'start') this.start();
    if (event === 'pass') {
      // Skip inaudibly close transients after dropped frames or long falls.
      if (now - this.lastPass < .055) return;
      this.lastPass = now;
      this.left = !this.left;
      pan = this.left ? -.55 : .55;
    }
    if (event === 'wrong') {
      this.falling = true;
      target(this.score.gain, .075, now, .021);
    }
    if (event === 'rooftop' && this.files.summit)
      this.voice(this.files.summit, this.musicBus, .89);
    this.voice(this.samples[event], this.effectsBus, .86, false, 0, pan);
  }

  update({ floor, speed, motion, remaining }) {
    if (!this.playing) return;
    const t = this.ctx.currentTime;
    const falling = motion === 'fall';
    const velocity = Math.abs(speed);
    const lift = clamp(velocity / 12), drop = clamp(velocity / 28);
    const loops = this.loops;
    const tier = floor >= 9.5 ? 3 : floor >= 6.5 ? 2 : floor >= 3.5 ? 1 : 0;
    const hurry = remaining <= 10;
    if (tier !== this.tier || hurry !== this.hurry || falling !== this.falling) {
      this.tier = tier;
      this.hurry = hurry;
      this.falling = falling;
      target(this.score.gain, falling ? .075 : 1, t, falling ? .023 : .091);
      target(loops.bass.gain, tier >= 1 ? .88 : 0, t, .07);
      target(loops.top.gain, tier >= 2 ? .92 : 0, t, .07);
      target(loops.summitPulse.gain, tier >= 3 ? 1 : 0, t, .07);
      target(loops.pressure.gain, hurry ? 1 : 0, t, .07);
    }
    if (velocity === this.velocity && falling === this.wasFalling) return;
    this.velocity = velocity;
    this.wasFalling = falling;
    target(loops.motor.gain, falling ? 0 : .82 * lift, t);
    target(loops.motor.src.playbackRate, .69 + 1.57 * lift, t);
    target(loops.wind.gain, falling ? drop : .26 * lift, t);
    target(loops.wind.src.playbackRate, .71 + .94 * drop, t);
    target(loops.cable.gain, falling ? .93 * lift : .37 * lift, t);
    target(loops.cable.src.playbackRate, .67 + 1.27 * drop, t);
  }

  pause() { this.ctx?.suspend().catch(() => {}); }
  resume() { this.ctx?.resume().catch(() => {}); }

  stop() {
    this.playing = false;
    this.tier = this.velocity = this.lastPass = undefined;
    this.loops = {};
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const { src, gain } of this.voices) {
      target(gain, 0, now, .005);
      src.stop(now + .032);
    }
    this.voices.clear();
  }

  dispose() {
    this.disposed = true;
    this.abort?.abort();
    this.stop();
    this.ctx?.close().catch(() => {});
    this.ctx = this.samples = null;
    this.files = {};
  }
}
