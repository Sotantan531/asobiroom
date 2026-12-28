// Original procedural score and foley. Short mono samples are rendered once on
// demand. Phrases run on the audio clock, independent of game frame rate.
const RATE = 22050;
const TAU = Math.PI * 2;
const random = (a, b) => a + Math.random() * (b - a);
const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, Number(n) || 0));

// Constant-peak band pass. Compensate bandwidth so a narrow glass resonance
// and a wide burst of air have comparable levels with the same noise input.
function band(data, input, start, hz, q, gain) {
  const w = TAU * hz / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const a = 2 * Math.cos(w) / (1 + alpha), b = (alpha - 1) / (1 + alpha);
  const scale = gain * Math.sqrt(alpha / (1 + alpha));
  let y1 = 0, y2 = 0, x1 = 0, x2 = 0;
  for (let i = 0; i < input.length; ++i) {
    const y = a * y1 + b * y2 + scale * (input[i] - x2);
    x2 = x1;
    x1 = input[i];
    data[start + i] += y;
    y2 = y1;
    y1 = y;
  }
}

// Voice on the intercom and the player's breathing share the same formant
// bank. A subharmonic and unstable pitch turn the voice into the attack shriek.
const vowels = {
  a: [790, 1210, 2560], i: [290, 2210, 3100], u: [355, 1330, 2410],
  e: [525, 1830, 2520], o: [480, 860, 2360], m: [250, 980, 2110]
};

// Polynomial envelopes are inexpensive to render on the first interaction.
function fall(u, order) {
  return order === 3 ? u * u * u : order === 2 ? u * u : order === 1 ? u : 1;
}

function render(ctx, name) {
  const [seconds, score] = cues[name];
  const length = Math.round(RATE * seconds);
  const buffer = ctx
    ? ctx.createBuffer(1, length, RATE)
    : new AudioBuffer({ length, numberOfChannels: 1, sampleRate: RATE });
  const data = buffer.getChannelData(0);
  const span = (start, duration) => Math.min(data.length - start, Math.round(RATE * duration));
  // Damped partial, optionally gliding in pitch. All times are in seconds.
  function ring(at, hz, duration, level, end = hz, attack = .002, decay = 3) {
    const start = Math.round(at * RATE), n = span(start, duration);
    const delta = (end - hz) / n, rise = Math.max(1, RATE * attack);
    let phase = 0;
    for (let i = 0; i < n; ++i) {
      phase += TAU / RATE * (hz + i * delta);
      data[start + i] += level * Math.sin(phase) * Math.min(1, i / rise) * fall(1 - i / n, decay);
    }
  }
  function air(at, hz, duration, level, q = 1, attack = .006, decay = 2) {
    const start = Math.round(at * RATE), n = span(start, duration);
    const input = new Float32Array(n), rise = Math.max(1, RATE * attack);
    for (let i = 0; i < n; ++i) {
      input[i] = random(-1, 1) * Math.min(1, i / rise) * fall(1 - i / n, decay);
    }
    band(data, input, start, hz, q, level);
  }
  function voice(at, v, duration, level, pitch = 0, end = pitch, grit = 0) {
    const start = Math.round(at * RATE), n = span(start, duration);
    const input = new Float32Array(n);
    let phase = 0;
    for (let i = 0; i < n; ++i) {
      const t = i / n;
      const vibrato = Math.sin(TAU * i * 5.7 / RATE) * (.013 + grit * .052);
      phase += (pitch + t * (end - pitch)) * (1 + vibrato) / RATE;
      const pulse = 5 * Math.max(0, 1 - phase % 1 * 11) * (1 - grit * (Math.floor(phase) % 2));
      const noise = random(-1, 1) * (pitch ? .16 + .38 * grit : 1);
      input[i] = Math.min(1, t * 10, (1 - t) * 4) * (pitch ? pulse + noise : noise);
    }
    vowels[v].forEach((hz, j) => band(data, input, start, hz, hz / (90 + j * 50), level * [1, .65, .3][j]));
  }
  score({ ring, air, voice });
  // Feather both ends of one-shots. Sine loops end on whole periods.
  const fade = name === 'vent' ? 600 : ['drone', 'tension', 'lamps'].includes(name) ? 0 : 64;
  for (let i = 0; i < fade; ++i) {
    data[i] *= i / fade;
    data[data.length - 1 - i] *= i / fade;
  }
  return buffer;
}

// The same small, out-of-tune celesta is heard over the public address
// speakers throughout the shift. Notes are pitched and timed by the mixer.
const cues = {
  box: [1.52, ({ ring, air }) => {
    air(.001, 2460, .061, .04, 1.4, .002);
    ring(0, 523.25, 1.49, .128, 517.5);
    ring(.013, 526, 1.48, .057, 515);
    ring(0, 1047, .683, .048, 1041);
    ring(0, 1418, .61, .031, 1407);
    ring(.001, 2220, .28, .023, 2210);
    ring(.076, 524, 1.4, .034, 517, .016);
  }],
  vent: [2.53, ({ air }) => {
    air(0, 79, 2.53, .049, 2.3, 0, 0);
    air(0, 227, 2.53, .022, .9, 0, 0);
    air(0, 1260, 2.53, .01, .7, 0, 0);
  }],
  lamps: [.5, ({ ring }) => {
    ring(0, 100, .5, .019, 100, 0, 0);
    ring(0, 200, .5, .013, 200, 0, 0);
    ring(0, 300, .5, .008, 300, 0, 0);
    ring(0, 604, .5, .003, 604, 0, 0);
  }],
  // Out-of-phase motor and bowed-glass partials. Slow beats depend on which
  // lights the player has left on and the distance to the closest mannequin.
  drone: [2, ({ ring }) => {
    for (const [hz, level] of [[48, .041], [73.5, .043], [108, .013], [146, .024], [146.5, .012], [220, .013]]) {
      ring(0, hz, 2, level, hz, 0, 0);
    }
  }],
  tension: [2, ({ ring }) => {
    for (const [hz, level] of [[55, .053], [110, .027], [110.5, .013], [155.5, .036], [292, .019], [310.5, .01], [443, .008]]) {
      ring(0, hz, 2, level, hz, 0, 0);
    }
  }],
  creak: [1.6, ({ ring, air }) => {
    air(0, 317, 1.5, .082, 9, .28);
    ring(.06, 462, 1.41, .042, 534, .33);
    ring(.18, 934, 1.36, .026, 1040, .42);
    air(.39, 2500, .55, .025, 15, .1);
  }],
  tick: [.434, ({ ring, air }) => {
    // Two unsynchronised clocks in the watch display.
    air(.001, 3180, .039, .114, 1.31, .001);
    ring(.004, 1730, .079, .082);
    ring(.018, 991, .095, .071);
    air(.234, 2510, .044, .042, 1.6, .001);
    ring(.235, 1302, .135, .043);
  }],
  spring: [.76, ({ ring, air }) => {
    for (const [at, hz] of [[0, 1698], [.052, 1360], [.149, 1004]]) {
      air(at, hz, .082, .104, 1.31, .001);
      ring(at, hz, .127, .069, hz * .89);
    }
    ring(.215, 438, .531, .106, 258);
    air(.231, 290, .383, .143, 2.47);
  }],
  heart: [.41, ({ ring, air }) => {
    ring(0, 94, .184, .24, 45, .012);
    air(.004, 138, .136, .108, 2, .017);
    ring(.144, 83, .235, .176, 42, .021);
    air(.144, 121, .158, .068, 2, .014);
  }],
  shoe: [.31, ({ ring, air }) => {
    air(.002, 880, .11, .05);
    ring(.016, 117, .18, .091, 66);
    air(.025, 215, .16, .10, .9);
    air(.074, 1520, .19, .056, 1, .018);
  }],
  clack: [.48, ({ ring, air }) => {
    // A hollow resin heel against tile, then the knee joint snapping straight.
    ring(.001, 131, .21, .233, 72);
    ring(.002, 414, .17, .145, 382);
    ring(.001, 913, .105, .091, 848);
    air(.001, 2210, .073, .173, 1.17, .001);
    air(.009, 305, .211, .141, 2.1);
    ring(.071, 775, .101, .101, 749);
    air(.072, 1240, .087, .16, 1.1, .001);
    air(.128, 1660, .288, .043, 2.3, .063);
  }],
  joint: [.327, ({ ring, air }) => {
    for (const t of [0, .038, .123]) {
      ring(t, 533, .162, .131, 482);
      ring(t, 1670, .116, .074);
      air(t, 1120, .105, .18, .95, .002);
    }
  }],
  start: [3.67, ({ ring, air, voice }) => {
    // Incomplete opening announcement: carrier click, お客様… and a dropout.
    air(0, 718, .12, .17, 3, .001);
    ring(.002, 232, .137, .105, 166);
    air(.022, 1500, 3.3, .036, .93, .17, 1);
    voice(.20, 'o', .216, .047, 188, 211);
    air(.424, 3590, .072, .078, 1.1, .001);
    voice(.441, 'i', .134, .033, 212, 220);
    voice(.489, 'a', .171, .046, 218, 234);
    air(.66, 2122, .082, .08, .9, .002);
    voice(.68, 'u', .101, .036, 216, 202);
    air(.744, 4210, .197, .099, 1.32);
    voice(.857, 'a', .192, .044, 196, 194);
    voice(1.026, 'm', .136, .027, 193, 189);
    voice(1.112, 'a', .295, .047, 194, 167);
    voice(1.668, 'o', .225, .048, 178, 192);
    voice(1.873, 'e', .275, .04, 184, 159);
    voice(2.179, 'a', .432, .038, 151, 121, .54);
    voice(2.559, 'i', .693, .033, 122, 75, .66);
    air(2.839, 2240, .39, .087, .9, .04);
    air(3.17, 500, .14, .13);
  }],
  alarm: [3.36, ({ ring, air, voice }) => {
    // Closing PA (閉店の、お時間です). The amplifier fails on the last syllable.
    air(0, 476, .17, .123, 2);
    air(.14, 1533, 3, .025, 1, .02, 0);
    air(.39, 1340, .12, .061);
    voice(.46, 'e', .222, .037, 198, 225);
    voice(.65, 'i', .111, .026, 220, 211);
    air(.76, 3140, .063, .078, .87, .001);
    voice(.77, 'e', .207, .036, 214, 216);
    voice(.951, 'm', .194, .032, 216, 191);
    voice(1.098, 'o', .216, .035, 196, 172);
    voice(1.501, 'o', .173, .042, 180, 199);
    air(1.653, 2880, .171, .087, 1.2, .002);
    voice(1.707, 'i', .157, .036, 216, 190);
    air(1.878, 1450, .088, .074);
    voice(1.911, 'a', .173, .036, 211, 180);
    voice(2.065, 'm', .157, .035, 180, 164);
    voice(2.25, 'e', .433, .042, 164, 91, .39);
    air(2.57, 3610, .284, .088, .77);
    air(2.81, 480, .386, .196);
    ring(2.87, 89, .47, .25, 40);
  }],
  switch: [1.13, ({ ring, air }) => {
    // Ceramic rocker, switchboard contactor, last fluorescent ballast wind-down.
    for (const t of [0, .063]) {
      air(t, 1030, .103, .194, 1.17, .002);
      ring(t, 579, .147, .13, 505);
      ring(t, 1670, .068, .075);
    }
    air(.14, 440, .313, .171, .92, .001);
    ring(.142, 159, .315, .254, 97);
    ring(.161, 300, .874, .069, 59, .043, 2);
    ring(.161, 610, .597, .039, 391, .028, 2);
    air(.277, 150, .821, .092, 2.79, .108);
  }],
  on: [.42, ({ ring, air }) => {
    air(0, 1887, .083, .173, 1.23, .001);
    ring(.004, 702, .112, .124, 695);
    ring(.028, 664, .372, .054, 1680, .017);
    air(.019, 1921, .239, .053);
  }],
  off: [.251, ({ ring, air }) => {
    air(0, 971, .129, .167, 1.02, .001);
    ring(.002, 542, .163, .131, 418);
    air(.048, 1333, .084, .097);
  }],
  empty: [.55, ({ ring, air }) => {
    for (const t of [0, .122]) {
      ring(t, 290, .19, .12, 195);
      air(t, 1270, .092, .133, 1.3, .001);
    }
    ring(.221, 533, .306, .067, 192);
  }],
  stun: [.868, ({ ring, air }) => {
    air(0, 1720, .329, .182, .71, .002);
    ring(.007, 613, .219, .105, 1310);
    for (const [t, hz] of [[.049, 438], [.102, 781], [.213, 569]]) {
      air(t, 2743, .103, .129);
      ring(t, hz, .283, .141, hz * .82);
    }
    air(.221, 267, .612, .134, 2.7);
    ring(.229, 107, .579, .183, 49);
  }],
  hit: [1.236, ({ ring, air, voice }) => {
    air(0, 620, .384, .31, 1.14, .001);
    ring(.001, 128, .816, .299, 38);
    for (let i = 0; i < 8; ++i) {
      const f = random(1190, 3360);
      ring(random(.008, .294), f, .52, .065, f * .966);
    }
    air(.21, 1710, .53, .131, 1, .12);
    voice(.426, 'a', .532, .059, 131, 79, .74);
    voice(.591, 'o', .578, .053);
  }],
  caught: [1.6, ({ air, ring, voice }) => {
    // A splintering jaw under two overlapping shrieks, then dead air.
    air(0, 480, .74, .42, .86, .003);
    air(.008, 2460, .38, .223, .82);
    ring(.004, 143, .815, .414, 34);
    ring(.01, 87, 1.29, .295, 43, .02);
    voice(.018, 'a', .75, .158, 128, 83, .89);
    voice(.04, 'e', .497, .12, 486, 590, .58);
    voice(.293, 'a', .661, .116, 314, 130, .75);
    ring(.033, 1129, .55, .078, 897, .05);
    ring(.064, 579, .814, .09, 235, .091);
    air(.23, 1240, .68, .146, 4, .08);
    air(.84, 153, .48, .267);
    air(.991, 1392, .071, .174, 1.4, .001);
    ring(.85, 91, .66, .242, 38);
  }],
  ui: [.128, ({ air, ring }) => {
    ring(.001, 1173, .061, .071, 925);
    air(.002, 2470, .047, .069);
    ring(.038, 579, .086, .048);
  }],
  unlocked: [1.06, ({ air, ring }) => {
    air(0, 580, .184, .219, 1.2, .002);
    ring(.005, 128, .337, .235, 83);
    air(.109, 1203, .144, .143, 1, .001);
    ring(.132, 659.26, .37, .13);
    ring(.327, 987.77, .714, .117);
    ring(.331, 1978, .434, .039);
  }],
  locked: [.531, ({ air, ring }) => {
    for (const t of [.001, .171]) {
      ring(t, 162, .314, .158, 110);
      ring(t, 669, .154, .058);
      air(t, 573, .167, .149, 1.1, .001);
    }
  }],
  wait: [.215, ({ air, ring }) => {
    air(.003, 704, .171, .127);
    ring(.005, 195, .209, .097, 126);
  }],
  door: [1.733, ({ air, ring }) => {
    // Motor engaging, corrugated shutter across the guide, hard end stop.
    air(0, 311, .201, .238, 1.3, .001);
    ring(.001, 131, .214, .203, 77);
    ring(.059, 136, 1.348, .093, 178, .094, 1);
    air(.075, 540, 1.337, .115, 1.58, .219, 1);
    ring(.26, 1082, 1.196, .053, 714, .229, 1);
    for (let i = 0; i < 16; ++i) {
      const t = .147 + i * .077;
      air(t, 1614, .106, .087, .96, .001);
      ring(t, 341, .119, .087, 253);
    }
    air(1.348, 390, .38, .216, 1.41);
    ring(1.35, 117, .378, .241, 62);
    air(1.436, 2572, .221, .073);
  }],
  knock: [.84, ({ ring, air }) => {
    for (const t of [0, .181, .514]) {
      ring(t, 444, .195, .13, 398);
      ring(t, 214, .206, .123, 178);
      ring(t, 1441, .29, .047);
      air(t, 827, .135, .137, .86, .002);
    }
  }],
  whisper: [1.83, ({ voice, air }) => {
    voice(0, 'o', .28, .084);
    voice(.23, 'i', .34, .078);
    voice(.354, 'a', .392, .095);
    air(.7, 3840, .364, .084, 1, .072);
    voice(.863, 'a', .317, .081);
    voice(1.127, 'm', .199, .07, 109, 81, .7);
    voice(1.217, 'a', .601, .079);
  }],
  flicker: [.498, ({ air, ring }) => {
    for (const t of [0, .054, .195]) {
      air(t, 3320, .08, .097, .93, .001);
      ring(t, 100, .19, .151, 99);
      ring(t, 300, .119, .065);
      air(t + .015, 1223, .24, .069, 6.7);
    }
  }],
  win: [3.98, ({ ring, air, voice }) => {
    // Outside air, a breath, then one more movement behind the shutter.
    air(.017, 388, 3.9, .068, 1, .568, 1);
    air(0, 1460, 3.5, .043, 1.5, .7);
    voice(.08, 'a', .382, .047, 115, 79, .66);
    voice(.123, 'o', .776, .053);
    for (const t of [3.023, 3.193]) {
      ring(t, 246, .369, .141, 190);
      air(t, 521, .285, .125, .91, .002);
    }
  }]
};

// A stereo impulse for the empty sales floor. The delay between left and right taps
// gives metallic sounds a sense of distance without smearing footsteps.
function reflections(ctx) {
  const sr = ctx.sampleRate;
  const impulse = ctx.createBuffer(2, Math.round(sr * .87), sr);
  for (let side = 0; side < 2; ++side) {
    const data = impulse.getChannelData(side);
    for (let i = Math.round(sr * .018); i < data.length; ++i) {
      const decay = 1 - i / data.length;
      data[i] = random(-1, 1) * decay * decay * decay * decay * .004 * Math.sqrt(48000 / sr);
    }
    data[Math.round(sr * (.013 + .006 * side))] = .147;
    data[Math.round(sr * (.035 - .009 * side))] = -.098;
    data[Math.round(sr * (.071 + .031 * side))] = .063;
  }
  return impulse;
}

export function createAudio() {
  let ctx, master, effects, music, impulse, scene;
  let disposed = false, playing = false, level = .7;
  const samples = new Map(), sources = new Set(), last = new Map();

  // Prepare expensive clips one per idle period on the title screen. This
  // does not create an AudioContext or play anything before the user gesture.
  const queue = ['vent', 'lamps', 'drone', 'tension', 'start', 'box', 'alarm', 'caught'];
  let idle;
  function warm() {
    if (disposed || playing) return;
    const name = queue.shift();
    try {
      if (!samples.has(name)) samples.set(name, render(null, name));
    } catch { return; } // Older Safari can still synthesize on demand.
    if (queue.length) idle = requestIdleCallback(warm);
  }
  if (globalThis.AudioBuffer && globalThis.requestIdleCallback) idle = requestIdleCallback(warm);

  function setup() {
    const room = globalThis.AsobiRoom;
    const bus = ctx.createBiquadFilter();
    bus.type = 'highpass';
    bus.frequency.value = 32;
    bus.Q.value = .65;
    // Bounded soft saturation on the combined signal, before user volume.
    const ceiling = ctx.createWaveShaper();
    ceiling.curve = Float32Array.from({ length: 4097 }, (_, i) => .77 * Math.tanh((i - 2048) / 1750));
    master = ctx.createGain();
    master.gain.value = level;
    bus.connect(ceiling).connect(master).connect(room?.output(ctx) ?? ctx.destination);
    effects = room?.output(ctx, 'effects', bus) ?? bus;
    music = room?.output(ctx, 'music', bus) ?? bus;
  }

  function unlock() {
    if (disposed) return;
    if (!ctx) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      try { ctx = new Audio(); } catch { return; }
      setup();
    }
    if (ctx.state !== 'running' && !globalThis.AsobiRoom?.clock?.paused) ctx.resume().catch(() => {});
    if (playing && !scene) begin();
  }

  function volume(value) {
    level = clamp(value);
    if (!master) return;
    if (ctx.state === 'suspended') master.gain.setValueAtTime(level, ctx.currentTime);
    else master.gain.setTargetAtTime(level, ctx.currentTime, .009);
  }

  function send(name, target, gain = 1, pan = 0, rate = 1, loop = false, delay = 0) {
    if (!samples.has(name)) samples.set(name, render(ctx, name));
    const source = ctx.createBufferSource();
    source.buffer = samples.get(name);
    source.loop = loop;
    source.playbackRate.value = rate;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(amp);
    const stereo = pan && ctx.createStereoPanner?.();
    if (stereo) {
      stereo.pan.value = clamp(pan, -1, 1);
      amp.connect(stereo).connect(target);
    } else amp.connect(target);
    sources.add(source);
    source.onended = () => {
      sources.delete(source);
      source.disconnect();
      amp.disconnect();
      if (stereo) stereo.disconnect();
    };
    source.start(ctx.currentTime + delay);
    return amp.gain;
  }

  function begin() {
    const fx = ctx.createGain(), score = ctx.createGain();
    const hall = ctx.createGain(), bed = ctx.createGain(), box = ctx.createGain();
    fx.gain.value = score.gain.value = 0;
    fx.connect(effects);
    score.connect(music);
    hall.connect(fx);
    bed.connect(score);
    box.connect(bed);
    const reverb = ctx.createConvolver();
    reverb.normalize = false;
    reverb.buffer = impulse ??= reflections(ctx);
    hall.connect(reverb).connect(fx);
    const vent = ctx.createGain();
    vent.connect(hall);
    const heels = ctx.createBiquadFilter();
    heels.type = 'lowpass';
    heels.frequency.value = 1800;
    heels.Q.value = .65;
    const direction = ctx.createStereoPanner?.();
    if (direction) heels.connect(direction).connect(hall);
    else heels.connect(hall);
    send('vent', vent, .83, -.44, 1, true);
    send('vent', vent, .65, .54, 1.036, true);
    const lamps = send('lamps', hall, .2, 0, 1, true);
    const drone = send('drone', bed, .78, 0, 1, true);
    const tension = send('tension', bed, .07, .17, 1, true);
    const now = ctx.currentTime;
    scene = {
      fx, score, hall, bed, box, vent, lamps, drone, tension, heels, direction,
      pan: 0, finish: false, alarm: false, rush: Infinity, hold: now,
      mix: now, heart: now, shoe: now, clack: now, foot: 1, creak: now + random(6, 10),
      theme: now + 3.8, verse: 0, crowd: now, ticking: false, pendulum: 1
    };
    for (const bus of [fx, score]) bus.gain.setTargetAtTime(1, now, .04);
  }

  function active(value) {
    if (disposed) return;
    playing = !!value;
    if (!ctx) return;
    if (playing) {
      if (!scene) begin();
      return;
    }
    const now = ctx.currentTime, suspended = ctx.state === 'suspended';
    if (scene) {
      for (const bus of [scene.fx, scene.score]) {
        if (suspended) bus.gain.setValueAtTime(0, now);
        else bus.gain.setTargetAtTime(0, now, .004);
      }
    }
    for (const source of sources) source.stop(now + (suspended ? 0 : .032));
    sources.clear();
    scene = null;
    last.clear();
  }

  // Semitones relative to C5. Notes start on the audio clock even on slow
  // devices. Later phrases drift progressively flat, like a worn tape.
  function phrase(bus, notes, gain, detune = 1) {
    for (const [delay, pitch] of notes) {
      const rate = 2 ** (pitch / 12) * detune * random(.995, 1.005);
      send('box', bus, gain, random(-.29, .29), rate, false, delay);
    }
  }

  function update({ danger, pan, speed, progress, light, lit, area, nearest, moving = true } = {}) {
    const s = scene;
    if (!s || s.finish) return;
    const t = ctx.currentTime;
    s.pan = clamp(pan, -1, 1);
    if (t < s.mix) return;
    s.mix = t + .025;
    const d = clamp(danger), p = clamp(progress), v = clamp(speed);
    // Coming back from a pause at the exit should not replay the closing PA.
    if (p === 1 && !s.alarm && s.rush === Infinity) s.rush = t + (nearest?.delay || 0);
    const end = s.alarm || p === 1;
    const rush = t >= s.rush;
    const hush = end && !rush;
    s.direction?.pan.setTargetAtTime(s.pan * .94, t, .032);
    s.heels.frequency.setTargetAtTime(790 + d * d * 8400, t, .086);
    s.lamps.setTargetAtTime(lit && !end ? .87 : 0, t, .094);
    s.vent.gain.setTargetAtTime(end ? .12 : .9 - .36 * p - .23 * d, t, .26);
    s.drone.setTargetAtTime(hush ? .18 : .72 + .069 * Math.sin(t * .31) - .26 * d, t, .29);
    s.tension.setTargetAtTime(hush ? .05 : .06 + .37 * p + .74 * d + (rush ? .22 : 0), t, .14);
    s.box.gain.setTargetAtTime(end ? 0 : (.66 - .4 * p) * (1 - d), t, .18);
    // The clock department is shop 3 in floor.js. Leaving it is quiet, but
    // cutting its power makes the mechanism run down half a beat later.
    if (area === 3 && lit) {
      if (!s.ticking) s.tick = t;
      if (t >= s.tick) {
        send('tick', s.hall, .84, .29 * s.pendulum, s.pendulum > 0 ? 1 : .87);
        s.tick = Math.max(t + .75, s.tick + 1);
        s.pendulum *= -1;
      }
      s.ticking = true;
    } else if (s.ticking) {
      if (area === 3) send('spring', s.hall, 1, -.32, 1, false, .48);
      s.ticking = false;
    }
    if (t >= s.theme && !end) {
      const melody = s.verse++ % 2
        ? [[0, 5], [.42, 4], [1.01, 2], [1.8, -3], [2.69, 1], [3.13, 2]]
        : [[0, -3], [.5, 2], [.91, 5], [1.65, 9], [2.47, 5], [2.92, 4], [3.94, -2]];
      phrase(s.box, melody, .94, 1 - .142 * p);
      s.theme = t + random(8, 12);
    }
    if (t >= s.heart && (d > .14 || rush)) {
      send('heart', s.fx, .08 + .77 * d + (rush ? .12 : 0));
      s.heart = t + .93 - d * .48;
    }
    if (t >= s.shoe && v > .08) {
      s.foot *= -1;
      send('shoe', s.hall, .5 + .55 * v, .24 * s.foot, random(.92, 1.08));
      s.shoe = t + .59 - v * .31;
    }
    // Two heel strikes per 1.16 m gait cycle in mannequin.js. Use distance
    // instead of time for the visible figure, skipping any missed frames.
    const footfall = nearest ? Math.floor(nearest.step / .58) : null;
    const mobile = nearest === undefined ? moving
      : nearest && !nearest.delay && !nearest.stun && !nearest.lit && nearest.pace > .08;
    // A different nearest figure can already be mid-stride.
    const landed = footfall === null || (s.actor === nearest.i && s.contact !== footfall);
    s.actor = nearest?.i;
    s.contact = footfall;
    if (!hush && t >= s.clack && t >= s.hold && mobile && landed && d > .08) {
      const level = .124 + d * 1.03;
      send('clack', s.heels, level, 0, random(.84, 1.11));
      if (Math.random() < .37) send('joint', s.heels, level * .56, 0, random(.86, 1.2), false, .083);
      s.clack = t + (nearest ? .104 : random(.91, 1.08) * (.51 - .289 * d));
    }
    if (rush && t >= s.crowd) {
      // Loose, asynchronous steps behind the nearest, louder heel strike.
      send('clack', s.hall, random(.17, .31), random(-.91, .91), random(.71, 1.32));
      s.crowd = t + random(.064, .166);
    }
    if (t >= s.creak) {
      if (d < .18 && !end) {
        send('creak', s.hall, light ? .51 : .84, random(-.87, .87), random(.7, 1.36));
      }
      s.creak = t + random(6, 13);
    }
  }

  function play(event, rallyDelay) {
    if (event === 'far') event = 'ui';
    if (!ctx || disposed || (!scene && event !== 'ui') || !Object.hasOwn(cues, event)) return;
    const t = ctx.currentTime;
    const cooldown = ['locked', 'wait', 'stun', 'empty'].includes(event) ? .245 : .085;
    if (t - (last.get(event) ?? -1) < cooldown) return;
    last.set(event, t);
    if (event === 'ui') {
      if (!globalThis.AsobiRoom?.clock?.paused) send(event, effects);
      return;
    }
    const s = scene;
    if (s.finish) return;
    if (event === 'caught' || event === 'win') {
      s.finish = true;
      s.bed.gain.setTargetAtTime(0, t, .045);
      s.hall.gain.setTargetAtTime(0, t, .04);
      send(event, s.fx, event === 'caught' ? .78 : 1);
      if (event === 'win') phrase(s.score, [[.26, -10], [.805, -3], [1.19, 2], [1.75, 4], [2.06, 2]], .79);
    } else if (event === 'alarm') {
      if (s.alarm) return;
      s.alarm = true;
      s.rush = t + (Number.isFinite(rallyDelay) ? rallyDelay : 3);
      s.box.gain.setTargetAtTime(0, t, .055);
      // An original music-box setting of the traditional public-domain Scottish
      // tune Auld Lang Syne (蛍の光). It buckles on the final note.
      phrase(s.hall, [[0, -5], [.37, 0], [.97, 0], [1.16, 0], [1.38, 4], [1.87, 2], [2.29, 0], [2.73, -1]], 1.24);
      send(event, s.hall, .8);
    } else if (event === 'door') {
      s.crowd = s.clack = Infinity;
      send(event, s.fx);
    } else if (event === 'knock' || event === 'whisper') {
      const side = s.pan || (Math.random() > .5 ? .77 : -.77);
      send(event, s.hall, .84, side, random(.89, 1.04));
    } else if (event === 'stun' || event === 'hit') {
      s.hold = t + .46;
      // The protective hit in rules.js freezes the entire crowd for 2.65 s.
      if (event === 'hit') s.crowd = s.hold = t + 2.65;
      send(event, s.hall, 1, s.pan * .73);
    } else {
      send(event, s.hall);
    }
  }

  function dispose() {
    if (disposed) return;
    active(false);
    disposed = true;
    if (idle !== undefined) globalThis.cancelIdleCallback?.(idle);
    master?.disconnect();
    ctx?.close().catch(() => {});
    sources.clear();
    samples.clear();
    ctx = master = effects = music = impulse = null;
  }

  return { unlock, volume, active, update, play, dispose };
}
