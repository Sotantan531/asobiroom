// Short, self-contained scores for the ten locations. Sound has no access
// to the deadline. Even the longest tail ends before the watch fades at 3s.
const locations = ['hearth', 'shrine', 'shrine', 'sky', 'hearth', 'snow', 'snow', 'hearth', 'hearth', 'sky'];
const hz = (key) => 440 * 2 ** ((key - 69) / 12);
const spectra = {
  reed: [1, 0.34, 0.16, 0.028, 0.061, 0.011],
  felt: [1, 0.44, 0.16, 0.074, 0.035, 0.015, 0.022],
  silk: [1, 0.52, 0.32, 0.18, 0.052, 0.08, 0.035, 0.023, 0.045, 0.01],
  air: [1, 0.09, 0.14, 0.013, 0.014],
};
export function createSound(toggle) {
  const key = 'new-year-jump-sound';
  let ctx, music, effects, noise, scene = 0, start = 0, enabled = true;
  const waves = {}, voices = new Set(), visits = new Map();
  // Never consume the random stream that selects the stage or clock length.
  let seed = 71113;
  function variation() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  }
  try {
    enabled = localStorage.getItem(key) !== 'off';
  } catch {}
  function open() {
    if (!enabled || document.hidden || globalThis.AsobiRoom?.clock?.paused) return false;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        for (const [type, partials] of Object.entries(spectra)) {
          const sin = Float32Array.from([0, ...partials]);
          waves[type] = ctx.createPeriodicWave(new Float32Array(sin.length), sin);
        }
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.61), ctx.sampleRate);
        const a = noise.getChannelData(0);
        for (let i = 0; i < a.length; i++) a[i] = variation() * 2;
        effects = ctx.createGain();
        music = ctx.createGain();
        effects.gain.value = 0.77;
        music.gain.value = 0.72;
        effects.connect(globalThis.AsobiRoom?.output(ctx, 'effects') ?? ctx.destination);
        music.connect(globalThis.AsobiRoom?.output(ctx, 'music') ?? ctx.destination);
      }
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
      start = ctx.currentTime + 0.004;
      return ctx.state !== 'closed' && !!music;
    } catch {
      return false;
    }
  }

  function stop(hard = false) {
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const v of voices) {
      if (hard || v.t > now || ctx.state !== 'running') {
        v.source.stop(now);
        v.dispose();
      } else {
        if (v.envelope.gain.cancelAndHoldAtTime) v.envelope.gain.cancelAndHoldAtTime(now);
        else v.envelope.gain.cancelScheduledValues(now);
        v.envelope.gain.setTargetAtTime(0, now, 0.004);
        v.source.stop(Math.min(now + 0.025, v.end));
      }
    }
  }
  // A pitched voice or a finite burst of filtered noise. The optional bend
  // is also used for the shifting resonances of fabric and shoe contact.
  function voice(bus, type, f, at, len, level, attack, pan, endHz = f, hold = 0) {
    if (voices.size >= 64) return;
    const t = start + at, end = t + len;
    const breath = type === 'noise';
    const source = breath ? ctx.createBufferSource() : ctx.createOscillator();
    let out = source;
    if (breath) {
      source.buffer = noise;
      out = ctx.createBiquadFilter();
      out.type = 'bandpass';
      out.Q.value = 0.93;
      source.connect(out);
    } else if (waves[type]) source.setPeriodicWave(waves[type]);
    out.frequency.setValueAtTime(f, t);
    if (endHz !== f) out.frequency.exponentialRampToValueAtTime(endHz, t + len * 0.65);
    if (type === 'reed' && len > 0.3) {
      // Ease into a narrow vibrato after the breath attack.
      const cents = new Float32Array(32);
      for (let i = 0; i < cents.length; i++) {
        const x = (i / (cents.length - 1)) * len;
        cents[i] = Math.min(x * 28, 9) * Math.sin(x * 33);
      }
      source.detune.setValueCurveAtTime(cents, t, len);
    }
    const envelope = ctx.createGain();
    const amp = envelope.gain;
    amp.setValueAtTime(0, t);
    amp.linearRampToValueAtTime(level, t + attack);
    if (hold) amp.linearRampToValueAtTime(level * 0.84, t + hold);
    // Keep some body in strings and bronze before the final fade.
    if (len >= 0.67 && hold < len * 0.3)
      amp.exponentialRampToValueAtTime(level * 0.18, t + len * 0.52);
    amp.exponentialRampToValueAtTime(0.00006, end);
    out.connect(envelope);
    const stereo = pan && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (stereo) {
      stereo.pan.value = pan;
      envelope.connect(stereo).connect(bus);
    } else envelope.connect(bus);
    const v = { source, envelope, t, end, dispose() {
      source.onended = null;
      source.disconnect();
      if (breath) out.disconnect();
      envelope.disconnect();
      stereo?.disconnect();
      voices.delete(v);
    } };
    source.onended = v.dispose;
    voices.add(v);
    source.start(t);
    source.stop(end);
  }
  function string(n, at, level, length, pan = 0, type = 'silk') {
    const f = hz(n);
    voice(music, type, f * 1.004, at, length, level, 0.009, pan, f);
    voice(music, 'sine', f * 2.008, at + 0.003, length * 0.49, level * 0.32, 0.003, pan);
    voice(music, 'noise', 2400, at, 0.058, level * 0.26, 0.002, pan, 850);
  }
  function flute(n, at, len, vol) {
    const f = hz(n);
    voice(music, 'noise', f * 2.5, at, Math.min(0.54, len), vol * 0.27, 0.054, 0.15, f * 3);
    voice(music, 'reed', f * 0.983, at + 0.014, len, vol, 0.075, 0.15, f * 1.004, len * 0.53);
    voice(music, 'air', f, at + 0.104, len * 0.95, vol * 0.22, 0.09, -0.43, f * 1.006, len * 0.56);
  }
  function frost(n, at, v) {
    const f = hz(n);
    for (const [ratio, amount, life] of [[1, 1, 0.83], [2.71, 0.28, 0.36], [5.18, 0.13, 0.17]])
      voice(music, 'sine', f * ratio, at, life, v * amount, 0.004, n % 2 ? -0.32 : 0.32);
  }
  function intro(stage = 0) {
    stop();
    scene = stage;
    if (!open()) return;
    const room = locations[stage] ?? 'hearth';
    const alternate = visits.get(room) || false;
    visits.set(room, !alternate);
    if (room === 'shrine') {
      string(50, 0, 0.137, 1.28, -0.18);
      string(57, 0.072, 0.088, 0.86, -0.28);
      voice(music, 'noise', 870, 0, 0.601, 0.061, 0.14, -0.22, 1510);
      flute(alternate ? 69 : 74, 0.165, 0.66, 0.116);
      flute(alternate ? 74 : 76, 0.635, 0.32, 0.09);
      flute(alternate ? 76 : 69, 0.902, 0.91, 0.124);
      string(alternate ? 64 : 62, 1.38, 0.1, 1.21, -0.28);
      string(57, 1.69, 0.085, 1.18, 0.24);
    } else if (room === 'snow') {
      const phrase = alternate ? [74, 81, 83, 78, 76, 74] : [78, 81, 74, 69, 73, 76];
      [0.03, 0.237, 0.354, 0.739, 1.23, 1.57].forEach((at, i) => frost(phrase[i], at, i % 3 ? 0.066 : 0.093));
      voice(music, 'air', 146.83, 0, 2.49, 0.11, 0.21, 0, 147, 0.98);
      voice(music, 'air', 220, 0.56, 1.93, 0.064, 0.17, -0.3, 219.6, 0.72);
    } else if (room === 'sky') {
      const chord = alternate ? [40, 47, 62, 66, 71] : [43, 50, 59, 69, 76];
      chord.forEach((m, i) => {
        const f = hz(m), pan = (i % 2 ? 1 : -1) * 0.27;
        voice(music, 'air', f * 0.991, i * 0.185, 2.75 - i * 0.19, 0.082, 0.31, pan, f, 1.08);
        voice(music, 'sine', f * 1.007, i * 0.185, 2.56 - i * 0.19, 0.039, 0.39, -pan, f * 1.002, 0.93);
      });
      frost(alternate ? 83 : 81, 1.39, 0.059);
    } else {
      const line = alternate ? [45, 52, 59, 61, 68, 69, 64] : [43, 50, 57, 59, 66, 74, 69];
      [0, 0.018, 0.103, 0.135, 0.472, 0.725, 1.305].forEach((at, i) =>
        string(line[i], at, i === 0 || i > 4 ? 0.134 : 0.084, 1.59 - i * 0.039, (i - 3) * 0.085, 'felt'),
      );
    }
  }

  function footstep(landing) {
    const wood = [0, 4, 7].includes(scene), snow = scene === 5;
    const f = (snow ? 136 : wood ? 212 : 276) * (1 + variation() * 0.11);
    const v = landing ? 0.23 : 0.15;
    voice(effects, 'felt', f, 0, wood ? 0.24 : 0.115, v, 0.003, -0.09, f * 0.64);
    voice(effects, 'sine', 119, 0.011, 0.24, v, 0.008, 0, 55);
    voice(effects, 'noise', snow ? 1410 : 2810, 0, snow ? 0.22 : 0.088, v * 0.86, 0.004, -0.1, 630);
    if (landing) {
      voice(effects, 'felt', f * 0.94, 0.04, 0.148, v * 0.59, 0.003, 0.2, f * 0.68);
    } else {
      voice(effects, 'noise', 469, 0.016, 0.346, 0.25, 0.09, 0.15, 3960);
      voice(effects, 'air', 222, 0.029, 0.234, 0.073, 0.038, 0.03, 848, 0.084);
    }
  }
  function midnight(near) {
    if (!open()) return;
    // Wooden striker and slowly beating, inharmonic bronze modes. A strong
    // midrange survives small phone speakers even if the low mode is lost.
    voice(effects, 'noise', 1752, 0, 0.114, 0.18, 0.002, 0, 410);
    voice(effects, 'felt', 156, 0, 0.286, 0.19, 0.004, 0, 69);
    for (const [ratio, amp, tail, pan] of [
      [1, 0.16, 2.75, -0.09], [1.007, 0.102, 2.55, 0.22], [1.512, 0.122, 2.12, -0.15],
      [2.018, 0.078, 1.76, 0.17], [2.613, 0.047, 1.35, -0.25], [4.121, 0.061, 1.08, 0.32],
      [6.277, 0.033, 0.63, 0.15], [9.481, 0.02, 0.35, -0.19],
    ]) voice(effects, 'sine', 146.83 * ratio, 0.003, tail, amp, 0.006, pan, 146.83 * ratio, 0.092);
    [50, 57, 66, 76].forEach((n, i) => string(n, 0.17 + i * 0.031, 0.086, 1.22, (i - 1.5) / 5));
    flute(81, 0.339, 0.37, 0.092);
    flute(near ? 86 : 78, 0.58, 0.924, 0.105);
    if (near) {
      frost(86, 0.607, 0.048);
      frost(93, 0.863, 0.033);
      for (let i = 0; i < 7; i++)
        voice(effects, 'noise', 3900 + 1800 * variation(), 0.368 + 0.075 * i, 0.136, 0.052, 0.002, variation());
    }
  }
  function sync() {
    toggle.textContent = enabled ? '♪ 音ON' : '♪ 音OFF';
    toggle.setAttribute('aria-pressed', String(!enabled));
  }
  sync();
  toggle.onclick = () => {
    enabled = !enabled;
    try {
      localStorage.setItem(key, enabled ? 'on' : 'off');
    } catch {}
    sync();
    stop();
    if (open()) voice(effects, 'felt', 586, 0, 0.27, 0.09, 0.003, 0);
  };
  return {
    unlock: open,
    intro,
    launch() {
      stop();
      if (open()) footstep(false);
    },
    midnight,
    miss() {
      if (!open()) return;
      voice(effects, 'reed', 349, 0.158, 0.165, 0.106, 0.023, -0.07, 329);
      voice(effects, 'reed', 263, 0.285, 0.312, 0.123, 0.034, 0.07, 201, 0.079);
    },
    landing() {
      if (open()) footstep(true);
    },
    page() {
      if (!open()) return;
      voice(effects, 'noise', 2360, 0, 0.124, 0.132, 0.019, -0.14, 6200);
      voice(effects, 'felt', 440 + 23 * variation(), 0.05, 0.164, 0.08, 0.003, 0.09);
    },
    stop,
    suspend() {
      stop(true);
      ctx?.suspend().catch(() => {});
    },
  };
}
