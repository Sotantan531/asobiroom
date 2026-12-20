// The launch, board hit and the award each have a separate transient.
// A single master handles mute, including notes scheduled for later.
let audioContext,
  master,
  air,
  musicLoop = null,
  quiet = false;
const voices = new Set();
try {
  quiet = localStorage.getItem('flightline-muted') === '1';
} catch {}
function setLevel() {
  $('sound').textContent = quiet || !kit.volume ? '音 OFF' : '音 ON';
  $('sound').setAttribute('aria-pressed', String(!quiet && !!kit.volume));
  if (!master) return;
  master.gain.setTargetAtTime(quiet ? 0 : kit.volume, audioContext.currentTime, 0.009);
  if (quiet || !kit.volume) stopAudio();
}
function unlockSound() {
  if (!kit.volume || quiet) return;
  try {
    if (!audioContext) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      const ac = (audioContext = new Context());
      master = ac.createGain();
      master.gain.value = kit.volume;
      master.connect((globalThis.AsobiRoom?.output(ac, 'master') ?? ac.destination));
      air = ac.createBuffer(1, Math.round(0.3 * ac.sampleRate), ac.sampleRate);
      const a = air.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    }
    if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
  } catch {}
}
function stopAudio() {
  for (const v of voices) {
    try {
      v.stop();
    } catch {}
  }
  voices.clear();
  musicLoop = null;
}
function voice(node, delay, duration, level, filter = null, attack = 0.004) {
  const t = audioContext.currentTime + delay,
    gain = audioContext.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(level, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  if (filter) {
    node.connect(filter);
    filter.connect(gain);
  } else node.connect(gain);
  gain.connect(globalThis.AsobiRoom?.output(audioContext, 'effects', master) ?? master);
  voices.add(node);
  node.onended = () => {
    voices.delete(node);
    node.disconnect();
    filter?.disconnect();
    gain.disconnect();
  };
  node.start(t);
  node.stop(t + duration + 0.015);
}
function canHear() {
  return master && !quiet && kit.volume && !document.hidden && voices.size < 48;
}
function note(freq, end, delay, duration, type, level) {
  if (!canHear()) return;
  const o = audioContext.createOscillator(),
    t = audioContext.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(end, t + duration);
  voice(o, delay, duration, level);
}
function noise(from, to, time, amp, attack) {
  if (!canHear()) return;
  const o = audioContext.createBufferSource(),
    f = audioContext.createBiquadFilter();
  const t = audioContext.currentTime;
  o.buffer = air;
  f.type = 'bandpass';
  f.Q.value = 1.15;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + time);
  voice(o, 0, time, amp, f, attack);
}
function launchSound(cpu) {
  if (!paused()) startMusic();
  noise(cpu ? 850 : 1400, 4100, cpu ? 0.224 : 0.18, 0.215, 0.048);
  note(340, 970, 0, 0.14, 'sine', 0.041);
}
function impactSound(h, bust) {
  noise(h.n ? 3800 : 1200, 150, 0.079, 0.5, 0.001);
  note(h.n ? 262 : 153, 82, 0, 0.09, 'triangle', 0.41);
  note(h.n ? 812 : 298, 219, 0.001, 0.05, 'sine', 0.23);
  if (bust) {
    note(220, 110, 0.044, 0.245, 'triangle', 0.22);
    note(164, 82, 0.15, 0.24, 'triangle', 0.21);
    return;
  }
  const tones =
    h.n === 25
      ? h.m === 2
        ? [587.33, 880, 1174.66]
        : [523, 784, 1046]
      : h.m === 3
        ? [493.88, 622.25, 739.99]
        : h.m === 2
          ? [392, 587.33]
          : h.n
            ? [329.63]
            : [];
  tones.forEach((f, i) => {
    note(f, f * 0.999, 0.017 + i * 0.044, 0.242, 'triangle', 0.17);
    note(f * 2.01, f * 1.99, 0.018 + i * 0.044, 0.126, 'sine', 0.052);
  });
  if (h.n === 25) {
    note(110, 52, 0.028, 0.46, 'sine', 0.41);
    note(293.66, 293.66, 0.106, 0.46, 'sine', 0.11);
  }
}
function awardSound(name) {
  const root = [392, 440, 349, 466, 294, 415, 523, 587][Object.keys(palette).indexOf(name)] || 440;
  [0, 4, 7, 12, 16, 19].forEach((n, i) => {
    const f = root * 2 ** (n / 12);
    note(f, f, 0.24 + i * 0.095, i === 5 ? 0.48 : 0.16, 'triangle', 0.22);
  });
  [0, 3, 6].forEach((i) => note(root / 4, root / 8, 0.22 + i * 0.09, 0.13, 'triangle', 0.32));
  [0, 4, 7].forEach((n) => note(root * 2 ** (n / 12), root * 2 ** (n / 12), 0.73, 0.48, 'sine', 0.1));
}
function arcadeCue(kind) {
  const melody = {
    start: [392, 494, 587, 784],
    turn: [440, 660],
    draw: [523, 440, 392],
    finish: [523, 659, 784, 1047, 988, 1047],
  }[kind];
  melody.forEach((f, i) => {
    const beat = kind === 'finish' ? 0.125 : 0.075,
      last = i === melody.length - 1;
    note(f, f, i * beat, last ? 0.35 : 0.1, 'square', 0.075);
    note(f / 2, f / 2, i * beat, last ? 0.4 : 0.13, 'triangle', 0.24);
  });
}

// Optional four-bar backing track. Render once, then loop sample-accurately
// without a JS metronome. Keep it low behind the impact chords.
let backing;
function makeBacking() {
  const rate = 22050,
    beat = 60 / 108;
  const b = audioContext.createBuffer(1, Math.round(rate * beat * 16), rate);
  const a = b.getChannelData(0),
    tau = 2 * Math.PI;
  for (let i = 0; i < 32; i++) {
    const f = [98, 73.416, 82.407, 65.406][i >> 3];
    const start = Math.round(i * beat * 0.5 * rate);
    for (let n = 0; n < rate * 0.48; n++) {
      const t = n / rate,
        attack = Math.min(1, t * 152),
        k = (n + start) % a.length;
      let v = Math.random() * 0.025 * Math.exp(-55 * t);
      if (i % 4 === 0) v += 0.19 * Math.sin(tau * (49 * t + 0.91 * (1 - Math.exp(-75 * t)))) * Math.exp(-13 * t);
      if (i % 8 === 0 || i % 8 === 3 || i % 8 === 6)
        v += 0.15 * Math.sin(f * tau * t * (i % 8 === 3 ? 2 : 1)) * Math.exp(-9 * t);
      if (i % 4 === 2) {
        v += 0.039 * (Math.random() * 2 - 1) * Math.exp(-33 * t);
        for (const ratio of [2, 3, 4.5]) v += 0.019 * Math.sin(tau * t * f * ratio) * Math.exp(-15 * t);
      }
      a[k] += v * attack;
    }
  }
  return b;
}
function startMusic() {
  if (!kit.music || !canHear() || musicLoop || paused() || over) return;
  backing ??= makeBacking();
  const loop = audioContext.createBufferSource(),
    gain = audioContext.createGain();
  loop.loop = true;
  loop.buffer = backing;
  gain.gain.value = 0.49;
  loop.connect(gain);
  gain.connect(globalThis.AsobiRoom?.output(audioContext, 'music', master) ?? master);
  voices.add(loop);
  loop.onended = () => {
    voices.delete(loop);
    loop.disconnect();
    gain.disconnect();
  };
  loop.start();
  musicLoop = loop;
}
function toggleMute() {
  quiet = kit.volume ? !quiet : false;
  if (!kit.volume) {
    kit.volume = 0.5;
    storeKit();
  }
  try {
    localStorage.setItem('flightline-muted', quiet ? '1' : '0');
  } catch {}
  setLevel();
  unlockSound();
  if (!quiet) {
    note(659, 659, 0, 0.18, 'triangle', 0.19);
    if (countedDartsMatch) startMusic();
  }
}
