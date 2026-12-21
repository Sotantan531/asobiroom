// Plucked pentatonic strings while the watch is visible. No metronome,
// cue or scheduled sound can give away midnight during the blind count.
export function createSound(toggle) {
  const key = 'new-year-jump-sound';
  let ctx,
    bus,
    music,
    enabled = true;
  try {
    enabled = localStorage.getItem(key) !== 'off';
  } catch {}
  function stop() {
    if (!bus) return;
    const old = bus,
      song = music;
    bus = null;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
    song.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
    setTimeout(() => {
      old.disconnect();
      song.disconnect();
    }, 100);
  }
  function open() {
    if (!enabled || document.hidden) return false;
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
      if (!bus) {
        bus = ctx.createGain();
        bus.gain.value = 0.66;
        music = ctx.createGain();
        music.gain.value = 0.66;
        bus.connect(globalThis.AsobiRoom?.output(ctx, 'effects') ?? ctx.destination);
        music.connect(globalThis.AsobiRoom?.output(ctx, 'music') ?? ctx.destination);
      }
      return true;
    } catch {
      return false;
    }
  }
  function tone(hz, duration, amount, delay = 0, type = 'sine', end = hz, target = bus) {
    const time = ctx.currentTime + delay;
    const node = ctx.createOscillator(),
      gain = ctx.createGain();
    node.type = type;
    node.frequency.setValueAtTime(hz, time);
    node.frequency.exponentialRampToValueAtTime(end, time + duration);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(amount, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    node.connect(gain).connect(target);
    node.start(time);
    node.stop(time + duration + 0.01);
  }
  function string(hz, delay, vol = 0.088, len = 0.86, target = bus) {
    tone(hz, len, vol, delay, 'triangle', hz * 0.996, target);
    tone(hz * 2, len * 0.59, vol * 0.44, delay, 'sine', hz * 1.995, target);
    tone(hz * 3.009, len * 0.24, vol * 0.26, delay, 'sine', hz * 3.009, target);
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
    if (open()) string(586, 0, 0.052, 0.28);
  };
  return {
    unlock: open,
    intro() {
      stop();
      if (!open()) return;
      for (const [t, n] of [
        [0, 146.83],
        [0.052, 220],
        [0.13, 293.66],
        [0.407, 440],
        [0.61, 493.88],
        [0.835, 587.33],
        [1.21, 369.99],
        [1.54, 329.63],
        [1.97, 220],
        [2.061, 293.66],
        [2.16, 440],
        [2.24, 659.26],
      ])
        string(n, t, 0.068, 0.72, music);
    },
    launch() {
      stop();
      if (!open()) return;
      tone(97, 0.099, 0.178, 0, 'triangle', 253);
      tone(364, 0.153, 0.066, 0.028, 'sine', 1014);
    },
    midnight(near) {
      if (!open()) return;
      // Inharmonic temple bell with a slow beat, then an ascending answer.
      for (const [r, amp, tail] of [
        [1, 0.22, 2.23],
        [1.008, 0.13, 1.88],
        [1.51, 0.1, 1.74],
        [2.033, 0.071, 1.47],
        [2.58, 0.049, 1.17],
        [4.18, 0.033, 0.72],
        [6.29, 0.041, 0.21],
      ])
        tone(146.83 * r, tail, amp);
      [293.66, 440, 587.33, 739.99, 880, 1174.66].forEach((n, i) =>
        string(n, 0.079 + i * 0.078, 0.095, 1.14, music),
      );
      if (near)
        for (const [t, n] of [
          [0.45, 1318.51],
          [0.68, 1760],
          [0.78, 2349.32],
        ])
          tone(n, 0.77, 0.043, t);
    },
    miss() {
      if (!open()) return;
      tone(207, 0.303, 0.116, 0.12, 'triangle', 133);
      tone(155, 0.39, 0.212, 0.26, 'sine', 94);
    },
    landing() {
      if (open()) tone(109, 0.125, 0.181, 0, 'triangle', 54);
    },
    page() {
      if (open()) string(493.88, 0, 0.06, 0.4);
    },
    stop,
    suspend() {
      stop();
      ctx?.suspend().catch(() => {});
    },
  };
}
