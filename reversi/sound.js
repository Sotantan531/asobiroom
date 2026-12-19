// A short body resonance and a noisy attack give the pieces a physical
// contact sound. Melodic notes are triggered by the visible landings.
export function createSound(button) {
  let ac,
    master,
    impact,
    muted = false;
  const voices = new Set();
  const key = 'asobiroom.reversi.muted';
  try {
    muted = localStorage.getItem(key) === '1';
  } catch {}
  function label() {
    button.textContent = muted ? '音 OFF' : '音 ON';
    button.setAttribute('aria-pressed', String(!muted));
  }
  function unlock() {
    if (muted) return;
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain();
        master.gain.value = 0.64;
        master.connect(ac.destination);
        impact = ac.createBuffer(1, Math.round(ac.sampleRate * 0.055), ac.sampleRate);
        const samples = impact.getChannelData(0);
        let last = 0;
        for (let i = 0; i < samples.length; i++) {
          const t = i / ac.sampleRate,
            r = Math.random() * 2 - 1;
          samples[i] = (r - last * 0.66) * Math.exp(-96 * t);
          last = r;
        }
      }
      if (ac.state !== 'running') ac.resume().catch(() => {});
    } catch {}
  }
  function stop() {
    for (const voice of voices) {
      try {
        voice.stop();
      } catch {}
    }
    voices.clear();
  }
  function tone(hz, duration, amplitude, delay = 0, fall = 1, attack = 0.003) {
    if (!ac || !master || muted || document.hidden || voices.size >= 36) return;
    const node = hz ? ac.createOscillator() : ac.createBufferSource(),
      gain = ac.createGain(),
      t = ac.currentTime + delay;
    if (hz) {
      node.frequency.setValueAtTime(hz, t);
      if (fall !== 1) node.frequency.exponentialRampToValueAtTime(hz * fall, t + duration * 0.65);
    } else node.buffer = impact;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(amplitude, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    node.connect(gain);
    gain.connect(master);
    voices.add(node);
    node.onended = () => {
      voices.delete(node);
      gain.disconnect();
      node.disconnect();
    };
    node.start(t);
    node.stop(t + duration + 0.01);
  }
  function pluck(hz, at = 0, gain = 0.095, duration = 0.64) {
    tone(hz, duration, gain, at);
    tone(hz * 2.008, duration * 0.59, gain * 0.32, at);
  }
  function place(side) {
    tone(0, 0.046, 0.18);
    tone(side === 1 ? 310 : 392, 0.145, 0.28, 0, 0.78);
    tone(side === 1 ? 848 : 1010, 0.073, 0.096, 0.001, 0.83);
  }
  function land(rank, count, special, last) {
    tone(0, 0.045, 0.102);
    tone(545 + 35 * rank, 0.094, 0.135, 0, 0.79);
    pluck([440, 554.37, 659.25, 739.99, 880, 1108.73][rank - 1], 0, 0.078 + 0.013 * Math.min(3, count), 0.37);
    if (last && special) {
      pluck(220, 0.021, 0.105, 0.76);
      pluck(659.25, 0.05, 0.065, 0.76);
      pluck(880, 0.128, 0.075, 0.72);
    }
  }
  function phrase(kind) {
    if (kind === 'invalid') {
      tone(150, 0.13, 0.091, 0, 0.64);
      return;
    }
    if (kind === 'undo') {
      pluck(493.88);
      pluck(329.63, 0.08);
      return;
    }
    if (kind === 'pass') {
      pluck(329.63);
      pluck(440, 0.11);
      return;
    }
    const song = {
      start: [220, 329.63, 554.37],
      win: [220, 440, 554.37, 659.25, 880, 1108.73],
      draw: [246.94, 329.63, 440, 493.88],
      loss: [246.94, 369.99, 329.63, 220],
    }[kind];
    if (song) song.forEach((hz, i) => pluck(hz, i * 0.105, 0.09, 0.85));
  }
  button.onclick = () => {
    muted = !muted;
    label();
    try {
      localStorage.setItem(key, muted ? '1' : '0');
    } catch {}
    if (muted) stop();
    else {
      unlock();
      pluck(554.37);
    }
  };
  label();
  return { unlock, stop, place, land, phrase };
}
