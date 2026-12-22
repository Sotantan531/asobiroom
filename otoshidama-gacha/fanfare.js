// A little swing combo plays to the envelope animation. It rests while the
// player reads. The short instrument samples are synthesized once, locally.
const pitch = (midi) => 440 * 2 ** ((midi - 69) / 12);
function instruments(ctx) {
  const rate = 22050;
  let seed = 1954;
  // Keep the sound's randomness independent of the prize draws.
  const noise = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1);

  // Render damped modes of each instrument. The two-pole recurrence
  // avoids expensive sin/exp per sample on the first interaction.
  function sample(seconds, modes, texture) {
    const n = Math.ceil(seconds * rate);
    const sound = ctx
      ? ctx.createBuffer(2, n, rate)
      : new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: rate });
    const left = sound.getChannelData(0), right = sound.getChannelData(1);
    for (const [frequency, level, decay] of modes) {
      const angle = (2 * Math.PI * frequency) / rate;
      const r = Math.exp(-decay / rate);
      const a = 2 * r * Math.cos(angle), b = r * r;
      let previous = -level * Math.sin(angle) / r, current = 0;
      for (let i = 0; i < n; i++) {
        const y = a * current - b * previous;
        left[i] += y;
        previous = current;
        current = y;
      }
    }
    if (texture) texture(left);
    // A centred direct sound with early reflections from the room.
    for (let i = 0; i < n; i++) {
      const x = left[i];
      const tail = Math.min(1, (n - i) / 480);
      left[i] = (x + (i >= 239 ? right[i - 239] * 0.16 : 0) + (i >= 781 ? left[i - 781] * 0.13 : 0)) * tail;
      right[i] = (x + (i >= 379 ? left[i - 379] * 0.17 : 0) - (i >= 923 ? right[i - 923] * 0.11 : 0)) * tail;
    }
    return sound;
  }
  function click(data) {
    let strength = 0.19;
    for (let i = 0; i < 810; i++) {
      data[i] += noise() * strength;
      strength *= 0.995;
    }
  }
  const vibes = sample(1.25, [
    [523.25, 0.82, 3.36], [524.32, 0.23, 4.1], [1048, 0.12, 8.7],
    [2100, 0.31, 12], [2796, 0.074, 31], [5197, 0.17, 41],
  ], click);
  const bass = sample(0.91, [
    [110, 0.78, 4.85], [220.2, 0.58, 5.9], [330.6, 0.38, 8.54], [443, 0.22, 12.9],
    [556, 0.15, 17], [776, 0.13, 26], [293, 0.19, 40], [1260, 0.082, 49],
  ], click);
  const reed = sample(0.49, [
    [392, 0.91, 1.7], [396.9, 0.1, 2.1], [784, 0.15, 3.4], [1176, 0.49, 1.9],
    [1960, 0.18, 2.3], [2744, 0.09, 4.9],
  ]);
  const paper = sample(0.31, [], (data) => {
    // Crinkle and release. Each fold snaps briefly above two softer scrapes.
    for (const [start, length, strength] of [
      [0, 0.09, 0.56], [0.11, 0.196, 0.41], [0.018, 0.009, 0.94],
      [0.038, 0.016, 0.7], [0.074, 0.017, 0.63], [0.125, 0.012, 0.8], [0.17, 0.01, 0.88],
    ]) {
      let slow = 0, fast = 0;
      const first = Math.floor(start * rate);
      for (let i = 0; i < length * rate; i++) {
        fast += 0.64 * (noise() - fast);
        slow += 0.12 * (fast - slow);
        const u = i / (length * rate);
        data[first + i] += (fast - slow) * strength * Math.min(1, 7 * u) * (1 - u);
      }
    }
  });
  const stamp = sample(0.24, [
    [132, 0.79, 25], [194, 0.4, 48], [337, 0.57, 57],
    [828, 0.25, 58], [1703, 0.19, 132],
  ], click);
  return { vibes, bass, reed, paper, stamp };
}

// Bb6, Gm9, Cm9, F13. Each entry pairs a bass note and two-note shell
// with its own response. The last row turns back to the home chord.
const bars = [
  [34, 62, 67, [77, 74, 70, 72, 74]],
  [31, 58, 65, [69, 74, 77, 72, 70]],
  [36, 63, 70, [74, 70, 67, 65, 63]],
  [41, 63, 69, [67, 69, 72, 74, 77]],
];

export function createFanfare(button) {
  const key = 'asobiroom.otoshidama.sound.v1';
  let enabled = true, audio, bank, routes;
  let turn = 0, beat = 0, flutter = 0, lastBatch = -1, lastFlip = -1, batchPull = false;
  const voices = new Map();
  try {
    enabled = localStorage.getItem(key) !== 'off';
  } catch {}
  // Prepare the samples during loading without unlocking audio or creating
  // a context. On a fast first tap or an older browser resume() does it.
  window.requestIdleCallback?.(() => {
    if (bank || !enabled || document.hidden || !window.AudioBuffer) return;
    try {
      bank = instruments();
    } catch {}
  });
  function label() {
    button.textContent = enabled ? '音 ON' : '音 OFF';
    button.setAttribute('aria-pressed', String(enabled));
  }
  function resume() {
    if (!enabled || document.hidden || globalThis.AsobiRoom?.clock?.paused) return;
    try {
      if (!audio || audio.state === 'closed') {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const master = ctx.createGain();
        master.gain.value = 0.68;
        master.connect(globalThis.AsobiRoom?.output(ctx, 'master') ?? ctx.destination);
        routes = {
          music: globalThis.AsobiRoom?.output(ctx, 'music', master) ?? master,
          effects: globalThis.AsobiRoom?.output(ctx, 'effects', master) ?? master,
        };
        bank ??= instruments(ctx);
        audio = ctx;
      }
      if (audio.state !== 'running') audio.resume().catch(() => {});
    } catch {}
  }
  function stop(replacing = false) {
    // Soften a retrigger, but never leave notes active on mute or film seek.
    for (const [voice, gain] of voices) {
      if (replacing && audio.state === 'running' && gain.gain.cancelAndHoldAtTime) {
        const at = audio.currentTime;
        gain.gain.cancelAndHoldAtTime(at);
        gain.gain.linearRampToValueAtTime(0, at + 0.008);
        voice.stop(at + 0.009);
      } else {
        voice.stop();
        voice.disconnect();
        gain.disconnect();
        voice.onended = null;
        voices.delete(voice);
      }
    }
    lastBatch = lastFlip = -1;
  }
  const audible = () => enabled && audio && audio.state !== 'closed' && !document.hidden;
  function play(source, delay, duration, volume, role, release = 0.036, attack = 0.002) {
    const start = audio.currentTime + delay;
    const end = start + duration;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + attack);
    gain.gain.setValueAtTime(volume, Math.max(start + attack, end - release));
    gain.gain.linearRampToValueAtTime(0, end);
    source.connect(gain).connect(routes[role]);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      voices.delete(source);
    };
    voices.set(source, gain);
    source.start(start);
    source.stop(end + 0.005);
  }
  function sample(name, rate, delay, duration, volume, role = 'music') {
    if (!audible() || voices.size >= 32) return;
    const source = audio.createBufferSource();
    source.buffer = bank[name];
    const start = audio.currentTime + delay;
    if (name === 'reed' || name === 'bass') {
      source.playbackRate.setValueAtTime(rate * (name === 'reed' ? 0.944 : 1.031), start);
      source.playbackRate.exponentialRampToValueAtTime(rate, start + 0.03);
    } else source.playbackRate.value = rate;
    play(source, delay, duration, volume, role, 0.048, name === 'reed' ? 0.019 : 0.002);
  }
  const vibe = (midi, delay, volume = 0.09) => sample('vibes', pitch(midi) / 523.25, delay, 0.69, volume);
  const bass = (midi, delay, volume = 0.14) => sample('bass', pitch(midi) / 110, delay, 0.42, volume);
  const reed = (midi, delay, life = 0.15) => sample('reed', pitch(midi) / 392, delay, life, 0.086);
  function fold(delay, duration, volume, role = 'effects') {
    const speed = [0.94, 1.03, 0.76, 1.15, 0.89][flutter++ % 5];
    sample('paper', speed, delay, duration, volume, role);
  }
  function seal(delay, volume) {
    sample('stamp', [0.98, 1.06, 1, 0.91][flutter++ % 4], delay, 0.22, volume, 'effects');
  }
  function chord(bar, time, volume = 0.06) {
    vibe(bar[1], time, volume);
    vibe(bar[2], time + 0.012, volume);
  }

  // The completion film supplies its own absolute pitches, bass, fireworks
  // and look-ahead schedule. Keep them all cancellable on seek and pause.
  function note(hz, delay, duration, volume, type = 'sine', end = hz, role = 'effects') {
    if (!audible() || voices.size >= 32) return;
    if (!hz) return fold(delay, duration, volume, role);
    const source = audio.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(hz, audio.currentTime + delay);
    if (end !== hz)
      source.frequency.exponentialRampToValueAtTime(end, audio.currentTime + delay + duration * 0.52);
    play(source, delay, duration, volume, role, duration - 0.01);
  }
  function melody(hz, delay, duration, volume, type) {
    note(hz, delay, duration, volume, type, hz, 'music');
  }
  function pluck(hz, at, volume = 0.09) {
    sample('vibes', hz / 523.25, at, 0.9, volume * 1.25);
  }

  function windUp(special, batch) {
    batchPull = batch;
    if (batch && !special) return;
    stop(true);
    fold(0, special ? 0.28 : 0.18, 0.155);
    const [root] = bars[turn % bars.length];
    bass(root + 7, 0);
    if (special) {
      vibe(root + 31, 0.078);
      vibe(root + 34, 0.164, 0.06);
    }
  }
  function untie(rare) {
    fold(0, 0.2, 0.2);
    seal(0.054, 0.083);
    reed(rare ? 75 : 69, 0.04, 0.12);
    if (rare) vibe(81, 0.128);
  }
  function rise(rare) {
    const step = batchPull ? 0.22 : 0.34;
    const bar = bars[turn % bars.length];
    const root = bar[0];
    bass(root + 7, 0);
    chord(bar, 0.02);
    reed(root + 31, step * 0.66);
    bass(root - 1, step, 0.104);
    vibe(root + 38, step * 1.66);
    if (rare) {
      vibe(root + 43, step * 2);
      reed(root + 35, step * 2.25, step * 0.55);
    }
  }
  function flip(tier) {
    resume();
    if (!audible() || audio.currentTime - lastFlip < 0.047) return;
    lastFlip = audio.currentTime;
    fold(0, 0.16, 0.15);
    const root = [62, 65, 67, 70, 74, 77][tier] ?? 62;
    vibe(root, 0.027);
    if (tier >= 3) vibe(root + 7, 0.091, 0.065);
  }
  function nextCard() {
    // The animation supplies the pulse. With reduced motion the 40 ms
    // callbacks are faster than a roll, so leave space between the notes.
    if (!audible() || audio.currentTime - lastBatch < 0.102) return;
    lastBatch = audio.currentTime;
    const bar = bars[Math.floor(beat / 8) % bars.length];
    const i = beat++ % 8;
    if (i % 2 === 0) bass([bar[0], bar[0] + 7, bar[0] + 12, bar[0] + 7][i / 2], 0, 0.102);
    else fold(0, 0.081, 0.085);
    if (i === 1 || i === 6) chord(bar, 0.014, 0.045);
    const n = [0, -1, 1, 2, -1, 3, 4, -1][i];
    if (n === -1) return;
    const delay = i % 2 ? 0.045 : 0;
    const response = Math.floor((beat - 1) / 32) % 3;
    if ((response === 1 && n < 2) || (response === 2 && n > 2)) {
      reed(bar[3][4 - n], delay, 0.12);
    } else vibe(bar[3][n], delay, 0.086);
  }
  function stamp(special, rare, milestone, batch) {
    if (!special && batch) return nextCard();
    stop(true);
    const bar = bars[turn++ % bars.length];
    const [root, , , line] = bar;
    const accent = rare || milestone;
    seal(0, accent ? 0.33 : 0.26);
    fold(0.012, 0.089, 0.11);
    bass(root, 0.012);
    chord(bar, 0.037);
    if (!special && !accent) {
      vibe(line[0], 0.055);
      vibe(line[1], 0.204, 0.067);
      return;
    }
    const step = batch ? 0.17 : 0.325;
    reed(line[0], 0.017, step * 0.59);
    vibe(line[1], step * 0.66);
    reed(line[2], step, step * 0.84);
    if (accent) {
      bass(root + 7, step);
      vibe(line[3], step * 1.66);
      chord(bar, step * 2);
      vibe(line[4] + 12, step * 2 + 0.024);
      if (!batch) bass(root + 12, step * 2);
    }
    if (milestone && !batch) {
      reed(root + 31, 0.86);
      vibe(root + 36, 0.985);
      vibe(root + 43, 1.006, 0.066);
    }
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
      vibe(70, 0);
    }
  };
  return {
    resume, stop, windUp, untie, rise, stamp, flip,
    pluck, melody, note,
    get enabled() { return enabled; },
    toggle: () => button.click(),
  };
}
