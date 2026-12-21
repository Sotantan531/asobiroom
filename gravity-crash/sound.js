export const SINK_SECONDS = 1.48;

export function mixer() {
  const key = 'asobiroom.gravity-crash.audio.v1';
  let ac,
    master,
    bed,
    noise,
    muted = false,
    music = true,
    volume = 0.66,
    next = 0,
    beat = 0,
    pulse = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved) {
      muted = !!saved.muted;
      music = !!saved.music;
      if (Number.isFinite(saved.volume)) volume = Math.max(0, Math.min(1, saved.volume));
    }
  } catch {}
  function apply() {
    if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ac.currentTime, 0.019);
    if (bed) bed.gain.setTargetAtTime(music ? 0.52 : 0, ac.currentTime, 0.045);
    document.querySelector('#sound').textContent = muted || !volume ? '音 OFF' : '音 ON';
    document.querySelector('#sound').setAttribute('aria-pressed', String(!muted && volume > 0));
    document.querySelector('#music').checked = music;
    document.querySelector('#volume').value = Math.round(volume * 100);
    try {
      localStorage.setItem(key, JSON.stringify({ muted, music, volume }));
    } catch {}
  }
  function audio() {
    if (muted || !volume) return;
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain();
        bed = ac.createGain();
        master.gain.value = volume;
        bed.gain.value = music ? 0.52 : 0;
        bed.connect(globalThis.AsobiRoom?.output(ac, 'music', master) ?? master);
        master.connect((globalThis.AsobiRoom?.output(ac, 'master') ?? ac.destination));
        noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.63), ac.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
      }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
    } catch {}
  }
  function clang(power = 0.22, d = 0.23, cut = 1450) {
    if (!noise || muted || !volume || ac.state !== 'running') return;
    const t = ac.currentTime,
      src = ac.createBufferSource(),
      g = ac.createGain(),
      filter = ac.createBiquadFilter();
    src.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cut, t);
    filter.frequency.exponentialRampToValueAtTime(237, t + d);
    filter.Q.value = 1.82;
    g.gain.setValueAtTime(power, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(filter);
    filter.connect(g);
    g.connect(globalThis.AsobiRoom?.output(ac, 'effects', master) ?? master);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
      filter.disconnect();
    };
    src.start(t);
    src.stop(t + d + 0.01);
  }
  let downSound = null;
  function stopDownSound(fade = 0.1) {
    if (!downSound) return;
    const s = downSound;
    downSound = null;
    try {
      const t = ac.currentTime;
      s.g.gain.cancelScheduledValues(t);
      s.g.gain.setTargetAtTime(0.0001, t, fade / 3);
      for (const o of s.nodes) o.stop(t + fade + 0.04);
    } catch {}
  }
  function startDownSound(many = false) {
    stopDownSound(0.04);
    if (!ac || muted) return;
    try {
      const t = ac.currentTime,
        d = SINK_SECONDS,
        g = ac.createGain(),
        lp = ac.createBiquadFilter(),
        motor = ac.createOscillator(),
        sub = ac.createOscillator(),
        sweep = ac.createOscillator(),
        mg = ac.createGain(),
        sg = ac.createGain(),
        wg = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(many ? 0.24 : 0.2, t + 0.045);
      g.connect(globalThis.AsobiRoom?.output(ac, 'effects', master) ?? master);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1150, t);
      lp.frequency.exponentialRampToValueAtTime(290, t + d);
      lp.connect(g);
      motor.type = 'sawtooth';
      motor.frequency.setValueAtTime(160, t);
      motor.frequency.exponentialRampToValueAtTime(62, t + d);
      mg.gain.value = 0.36;
      motor.connect(mg);
      mg.connect(lp);
      sub.type = 'sine';
      sub.frequency.setValueAtTime(92, t);
      sub.frequency.exponentialRampToValueAtTime(35, t + d);
      sg.gain.value = 0.65;
      sub.connect(sg);
      sg.connect(g);
      sweep.type = 'triangle';
      sweep.frequency.setValueAtTime(460, t);
      sweep.frequency.exponentialRampToValueAtTime(65, t + d);
      wg.gain.setValueAtTime(0.32, t);
      wg.gain.exponentialRampToValueAtTime(0.008, t + d);
      sweep.connect(wg);
      wg.connect(lp);
      const nodes = [motor, sub, sweep];
      motor.onended = () => {
        for (const n of [...nodes, mg, sg, wg, lp, g])
          try {
            n.disconnect();
          } catch {}
      };
      for (const n of nodes) {
        n.start(t);
        n.stop(t + 6);
      }
      downSound = { g, nodes };
      tone(210, 0.27, 'triangle', 0.11, 0, 54);
    } catch {}
  }
  function tone(f, d = 0.12, type = 'sine', vol = 0.07, delay = 0, end = f, out = master) {
    if (!ac || muted) return;
    try {
      const o = ac.createOscillator(),
        g = ac.createGain(),
        t = ac.currentTime + delay;
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g);
      g.connect(out === master ? (globalThis.AsobiRoom?.output(ac, 'effects', master) ?? master) : out);
      o.onended = () => {
        o.disconnect();
        g.disconnect();
      };
      o.start(t);
      o.stop(t + d + 0.01);
    } catch {}
  }

  function effect(s, count = 1) {
    if (s === 'START') {
      [246.94, 369.99, 493.88, 739.99].forEach((f, k) => tone(f, 0.32, 'triangle', 0.086, k * 0.056));
    } else if (s === 'SAFE') {
      const n = Math.min(3, Math.max(count, 1)),
        base = [293.66, 369.99, 440][n - 1];
      tone(base / 2, 0.54, 'sine', 0.128, 0, base * 0.5);
      [1, 1.5, 2, 2.5, 3].slice(0, 2 + n).forEach((k, i) => {
        tone(k * base, 0.46, 'triangle', 0.086, i * 0.048);
        tone(k * base * 1.003, 0.68, 'sine', 0.052, i * 0.048 + 0.028);
      });
      clang(0.067, 0.21, 3270);
    } else if (s === 'CHANGE') {
      tone(329.63, 0.157, 'triangle');
      tone(493.88, 0.234, 'triangle', 0.076, 0.112);
    } else if (s === 'CRASH') {
      clang(0.57, 0.58, 3196);
      tone(136, 0.83, 'sawtooth', 0.096, 0, 31);
      tone(87, 0.97, 'sine', 0.25, 0, 26);
      [148, 183, 220].forEach((f, i) => tone(f, 0.62, 'triangle', 0.092, 0.21 + 0.059 * i, f * 0.44));
    } else if (s === 'DANGER') tone(170, 0.23, 'square', 0.025);
  }
  const bass = [73.416, 55, 65.406, 49],
    notes = [2, 3, 4.5, 5, 4.5, 3, 2, 1.5, 2, 3, 4, 6, 4, 3, 2.25, 2];
  function tick(phase, stress) {
    if (!ac || !master || muted || !volume || ac.state !== 'running') return;
    const t = ac.currentTime;
    if (stress && pulse < t) {
      pulse = t + 0.48;
      tone(102, 0.187, 'sine', 0.17, 0, 42);
      tone(75, 0.133, 'triangle', 0.081, 0.139, 44);
    }
    if (!music || ['ended', 'setup', 'planning', 'generating', 'crash'].includes(phase)) return;
    if (next < t - 0.22) next = t;
    while (next < t + 0.082) {
      const delay = Math.max(0, next - t),
        root = bass[(beat >> 3) % 4],
        f = root * notes[beat % notes.length];
      if (beat % 4 === 0) tone(root, 0.83, 'sine', 0.124, delay, root, bed);
      if (beat % 4 === 2) tone(196, 0.052, 'triangle', 0.046, delay, 55, bed);
      if (beat % 8 !== 1 && beat % 8 !== 4) tone(f, 0.337, 'triangle', 0.045, delay, f, bed);
      beat++;
      next += stress ? 0.244 : 0.313;
    }
  }
  const sound = document.querySelector('#sound');
  sound.onclick = () => {
    muted = volume > 0 ? !muted : false;
    if (!volume) volume = 0.66;
    apply();
    audio();
    tone(659, 0.153, 'triangle', 0.063);
  };
  document.querySelector('#music').onchange = (e) => {
    music = e.target.checked;
    apply();
    audio();
  };
  document.querySelector('#volume').oninput = (e) => {
    volume = Number(e.target.value) / 100;
    muted = !volume;
    apply();
    audio();
  };
  apply();
  return {
    audio,
    tone,
    effect,
    clang,
    tick,
    startDownSound,
    stopDownSound,
    hold() {
      ac?.suspend().catch(() => {});
    },
    destroy() {
      stopDownSound();
      ac?.close().catch(() => {});
    },
  };
}
