// A short transient, two modes of the wedge and the low resonance of
// the board. Start notes on visible contact so slow frames stay in sync.
export function createSound(button) {
  let ac,
    master,
    impact,
    muted = false;
  const voices = new Set();
  const key = 'asobiroom.shogi.muted';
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
        master.connect((globalThis.AsobiRoom?.output(ac, 'master') ?? ac.destination));
        impact = ac.createBuffer(1, Math.round(ac.sampleRate * 0.14), ac.sampleRate);
        const samples = impact.getChannelData(0);
        let last = 0;
        for (let i = 0; i < samples.length; i++) {
          const t = i / ac.sampleRate,
            r = Math.random() * 2 - 1;
          samples[i] = (r - last * 0.66) * Math.exp(-36 * t);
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
  function tone(hz, duration, amplitude, delay = 0, fall = 1, attack = 0.003, role = 'effects') {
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
    gain.connect(globalThis.AsobiRoom?.output(ac, role, master) ?? master);
    voices.add(node);
    node.onended = () => {
      voices.delete(node);
      gain.disconnect();
      node.disconnect();
    };
    node.start(t);
    node.stop(t + duration + 0.01);
  }
  function string(hz, at = 0, amp = 0.081, length = 0.81) {
    tone(hz, length, amp, at, 0.995, 0.003, 'music');
    tone(hz * 2.003, length * 0.64, amp * 0.39, at, 0.998, 0.003, 'music');
    tone(hz * 3.027, length * 0.32, amp * 0.24, at, 1, 0.003, 'music');
  }
  function tap(size, amp = 1) {
    const f = 650 / size;
    tone(0, 0.044, 0.19 * amp, 0.001);
    tone(f * 0.46, 0.142, 0.21 * amp, 0.001, 0.89);
    tone(f, 0.09, 0.195 * amp, 0.001, 0.92, 0.001);
    tone(f * 2.32, 0.084, 0.108 * amp, 0, 0.97, 0.001);
    tone(f * 4.38, 0.048, 0.082 * amp, 0.001, 1, 0.001);
  }
  // A sparse call and response. Let thinking time be quiet, and give
  // promotions and check their own space above the sound of the board.
  const ground = [146.83, 220, 261.63, 196, 146.83, 174.61, 196, 220];
  const reply = [293.66, 440, 523.25, 587.33, 440, 349.23, 293.66, 220];
  let phraseStep = 0;
  function strike(anim, size) {
    const bar = phraseStep++ % ground.length;
    if (!anim.check && !anim.m.promote) {
      string(ground[bar], 0.095, 0.043, 1.74);
      if (anim.gone || bar % 2) string(reply[bar], 0.238, 0.031, 1.18);
    }
    tap(size);
    if (anim.gone) tone(164, 0.29, 0.107);
    if (anim.m.promote) {
      string(587.33, 0.031);
      string(880, 0.094, 0.081, 1.04);
    }
    if (anim.check) {
      string(196, 0.026, 0.13, 0.86);
      string(392, 0.032, 0.098);
      string(659.25, 0.064, 0.082, 0.85);
    }
  }
  function phrase(key) {
    if (key === 'start') phraseStep = 0;
    if (key === 'select') {
      tap(0.695, 0.31);
      return;
    }
    if (key === 'invalid') {
      tone(194, 0.16, 0.081, 0, 0.71);
      return;
    }
    if (key === 'turn') {
      tone(0, 0.125, 0.12, 0, 1, 0.042);
      tone(392, 0.186, 0.055, 0.012, 1.5, 0.035);
      return;
    }
    const line = {
      start: [196, 293.66, 392, 440],
      undo: [587.33, 392],
      win: [196, 293.66, 440, 587.33, 659.25, 880],
      loss: [329.63, 293.66, 220, 196],
      draw: [293.66, 392, 329.63, 293.66],
    }[key];
    line?.forEach((n, i) => string(n, i * 0.118, 0.096, 1.18));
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
      string(440);
    }
  };
  label();
  return { unlock, stop, strike, phrase };
}
