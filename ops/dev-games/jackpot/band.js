// A single, lazily-unlocked mixing desk. The arrangement and sound design live
// with each game. AudioContext time is paused with the cabinet clock.
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
export function band(room, clock, arrange) {
  let ac,
    music,
    fx,
    noise,
    beat = 0,
    cursor = 0,
    job = 0,
    scene = 'intro',
    hot = false,
    ice = false;
  const sounding = new Set();
  const voices = {};
  function init() {
    ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -13;
    limiter.knee.value = 12;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.14;
    limiter.connect(room?.output(ac) ?? ac.destination);
    function bus(role, amount) {
      const g = ac.createGain();
      g.gain.value = amount;
      g.connect(room?.output(ac, role, limiter) ?? limiter);
      return g;
    }
    music = bus('music', 0.84);
    fx = bus('effects', 1);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const x = noise.getChannelData(0);
    let seed = 7221;
    for (let i = 0; i < x.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      x[i] = seed / 2147483648 - 1;
    }
    for (const [name, coef] of Object.entries(arrange.voices)) {
      voices[name] = ac.createPeriodicWave(new Float32Array(coef.length), Float32Array.from(coef));
    }
  }
  function unlock() {
    try {
      if (!ac) init();
      if (ac.state !== 'running' && !clock.paused) ac.resume().catch(() => {});
      sync();
    } catch {}
  }
  function available() {
    return ac && ac.state !== 'closed' && !clock.paused;
  }
  function voice(bus, t, f, d, vol, type = 'sine', end = f, attack = 0.005, q = 0.65) {
    if (!available() || !bus || sounding.size >= 102) return;
    const amp = ac.createGain();
    let n, filter;
    if (type === 'noise') {
      n = ac.createBufferSource();
      n.buffer = noise;
      filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = q;
      n.connect(filter);
      filter.connect(amp);
    } else {
      n = ac.createOscillator();
      if (voices[type]) n.setPeriodicWave(voices[type]);
      else n.type = type;
      n.connect(amp);
    }
    const pitch = (filter || n).frequency;
    pitch.setValueAtTime(f, t);
    if (end !== f) pitch.exponentialRampToValueAtTime(end, t + d * 0.84);
    amp.gain.setValueAtTime(0.00001, t);
    amp.gain.linearRampToValueAtTime(vol, t + Math.min(attack, d * 0.6));
    amp.gain.exponentialRampToValueAtTime(0.00001, t + d);
    amp.connect(bus);
    const v = { n, bus, amp };
    sounding.add(v);
    n.onended = () => {
      sounding.delete(v);
      n.disconnect();
      filter?.disconnect();
      amp.disconnect();
    };
    n.start(t);
    n.stop(t + d + 0.01);
  }
  function tone(f, d = 0.11, v = 0.044, delay = 0, type = 'sine', bend = f, attack = 0.005, q) {
    if (available()) voice(fx, ac.currentTime + delay, f, d, v, type, bend, attack, q);
  }
  function silence(bus = fx) {
    if (!ac) return;
    const t = ac.currentTime;
    for (const v of sounding)
      if (bus === true || v.bus === bus) {
        v.amp.gain.cancelScheduledValues(t);
        v.amp.gain.setTargetAtTime(0.00001, t, 0.008);
        try {
          v.n.stop(t + 0.042);
        } catch {}
      }
  }
  const muted = () => room?.levels.muted || room?.levels.master === 0 || room?.levels.music === 0;
  function pump() {
    if (!available() || ice || muted()) return;
    const now = ac.currentTime;
    if (cursor < now - 0.09) cursor = now + 0.015;
    while (cursor < now + 0.133) {
      const t = Math.max(cursor, now);
      const tick = 30 / arrange.tempo(scene, hot);
      arrange.play(
        beat,
        scene,
        hot,
        tick,
        (note, len, amount, type = 'sine', offset = 0, attack = 0.01) =>
          voice(music, t + offset * tick, hz(note), tick * len, amount, type, hz(note), attack),
        (f, len, v, type = 'noise', bend = f, delay = 0, q) =>
          voice(music, t + delay, f, len, v, type, bend, 0.004, q),
      );
      cursor += tick;
      beat = (beat + 1) % 128;
    }
  }
  function sync() {
    if (!ac || scene === 'intro' || ice || muted()) {
      if (job) {
        clock.clearInterval(job);
        job = 0;
        silence(music);
      }
      return;
    }
    if (!job) {
      cursor = ac.currentTime + 0.012;
      job = clock.setInterval(pump, 49);
    }
    pump();
  }
  function setScene(next, on = false) {
    if (next !== scene) {
      silence(music);
      cursor = (ac?.currentTime ?? 0) + 0.014;
      beat = 0;
    }
    scene = next;
    hot = on;
    sync();
  }
  function duck(level = 0.32, length = 0.45) {
    if (!available()) return;
    const g = music.gain,
      t = ac.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(level, t, 0.015);
    g.setTargetAtTime(0.84, t + length, 0.09);
  }
  const effect = (name, ...args) => {
    if (available()) arrange.effect({ tone, duck, hz }, name, ...args);
  };
  function pull() {
    tone(227, 0.15, 0.064, 0, 'triangle', 92);
    tone(1600, 0.09, 0.061, 0.037, 'noise', 350);
    tone(65, 0.27, 0.09, 0.075, 'sine', 39);
  }
  function detent(i, v, step = i) {
    const root = hz(arrange.lock[step % 6]);
    tone(145, 0.099, 0.095, 0, 'triangle', 53);
    tone(952, 0.053, 0.048, 0.006, 'noise', 380);
    tone(root, 0.35, 0.06, 0.01, arrange.bell);
    if (v >= 10) {
      tone(root * 1.5, 0.36, 0.036, 0.052);
      tone(root * 2, 0.42, 0.032, 0.106);
    }
  }
  function chord(kind, gap = 0.066) {
    const notes = kind === 'fever' ? arrange.fanfare : arrange.up;
    notes.forEach((n, i) => tone(hz(n), 0.5, 0.047, i * gap, arrange.bell));
  }
  document.addEventListener('asobi:mix', sync);
  document.addEventListener('asobi:resume', sync);
  return {
    unlock,
    scene: setScene,
    tone,
    silence,
    pull,
    detent,
    chord,
    effect,
    duck,
    freeze(on) {
      ice = on;
      sync();
    },
  };
}
