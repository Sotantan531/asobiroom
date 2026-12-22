// Short pentatonic phrases leave silence while the player reads a prize.
export function createFanfare(button) {
  const key = 'asobiroom.otoshidama.sound.v1';
  let enabled = true,
    audio,
    master,
    paper,
    beat = 0;
  const voices = new Set();
  try {
    enabled = localStorage.getItem(key) !== 'off';
  } catch {}
  function label() {
    button.textContent = enabled ? '音 ON' : '音 OFF';
    button.setAttribute('aria-pressed', String(enabled));
  }
  function resume() {
    if (!enabled || document.hidden) return;
    try {
      if (!audio) {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        master = audio.createGain();
        master.gain.value = 0.62;
        master.connect(globalThis.AsobiRoom?.output(audio, 'master') ?? audio.destination);
        paper = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.21), audio.sampleRate);
        const samples = paper.getChannelData(0);
        let seed = 1954,
          last = 0;
        for (let i = 0; i < samples.length; i++) {
          seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
          const next = seed / 2147483648 - 1;
          samples[i] = (next - last) * (0.24 + 0.07 * Math.sin(i * 0.03));
          last = next;
        }
      }
      if (audio.state !== 'running') audio.resume().catch(() => {});
    } catch {}
  }
  function stop() {
    for (const voice of voices) voice.stop();
    voices.clear();
  }
  function note(hz, delay, duration, volume, type = 'sine', end = hz, role = 'effects') {
    if (!enabled || !master || document.hidden || voices.size >= 32) return;
    const t = audio.currentTime + delay;
    const source = hz ? audio.createOscillator() : audio.createBufferSource();
    if (hz) {
      source.type = type;
      source.frequency.setValueAtTime(hz, t);
      if (end !== hz) source.frequency.exponentialRampToValueAtTime(end, t + duration * 0.52);
    } else source.buffer = paper;
    const env = audio.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(volume, t + (hz ? 0.005 : 0.026));
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    source.connect(env).connect(globalThis.AsobiRoom?.output(audio, role, master) ?? master);
    source.onended = () => {
      source.disconnect();
      env.disconnect();
      voices.delete(source);
    };
    voices.add(source);
    source.start(t);
    source.stop(t + duration + 0.01);
  }
  function melody(hz, delay, duration, volume, type) {
    note(hz, delay, duration, volume, type, hz, 'music');
  }
  function pluck(hz, at, v = 0.09) {
    melody(hz, at, 0.68, v, 'triangle');
    melody(hz * 2.013, at, 0.32, v * 0.38);
    melody(hz * 3.02, at, 0.13, v * 0.14);
  }
  function windUp(special, batch) {
    if (!batch || special) stop();
    if (batch && !special) return;
    if (special) {
      note(165, 0, 0.26, 0.18, 'sine', 68);
      [293.66, 440, 493.88].forEach((hz, i) => pluck(hz, i * 0.093, 0.077));
    } else note(0, 0, 0.135, 0.12);
  }
  function untie(rare) {
    note(0, 0, 0.21, 0.16);
    pluck(587.33, 0.04);
    if (rare) pluck(880, 0.11);
  }
  function rise(rare) {
    [440, 587.33, 739.99, 880, 1174.66].forEach((hz, i) => melody(hz, i * 0.055, 0.46, rare ? 0.071 : 0.042));
  }
  function flip(tier) {
    resume();
    note(0, 0, 0.13, 0.085);
    const root = [293.66, 329.63, 440, 493.88, 587.33, 739.99][tier];
    pluck(root, 0.015, 0.092);
    if (tier >= 3) pluck(root * 1.5, 0.08, 0.056);
  }
  function stamp(special, rare, milestone, batch) {
    if (!special && batch) {
      melody([440, 493.88, 587.33, 739.99, 880, 739.99, 587.33, 493.88][beat++ % 8], 0, 0.23, 0.077, 'triangle');
      return;
    }
    stop();
    note(special ? 162 : 130, 0, 0.29, 0.21, 'sine', 58);
    note(0, 0, 0.065, 0.19);
    const phrase =
      rare || milestone
        ? [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98]
        : special
          ? [293.66, 440, 587.33, 880]
          : [440, 587.33];
    phrase.forEach((hz, i) => pluck(hz, i * 0.048, 0.11));
    if (rare || milestone) [587.33, 739.99, 880].forEach((hz) => melody(hz, 0.5, 1.26, 0.062));
  }
  label();
  button.onclick = () => {
    enabled = !enabled;
    label();
    try {
      localStorage.setItem(key, enabled ? 'on' : 'off');
    } catch {}
    if (!enabled) stop();
    else {
      resume();
      pluck(587.33, 0);
    }
  };
  return {
    resume, stop, windUp, untie, rise, stamp, flip,
    pluck, melody, note,
    get enabled() { return enabled; },
    toggle: () => button.click(),
  };
}
