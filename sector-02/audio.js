import { makeFoley } from './foley.js?v=20261220';
import { LEVELS } from './rules.js?v=20261220';

// A low D and its slowly beating fifth. Reserve stereo motion and hard
// attacks for the actual footsteps, then let the escape resolve to D major.
export function createAudio(prefs) {
  let ac,
    master,
    foley,
    beat = 0,
    next = 0,
    rate = 0,
    cell = 0,
    winding = false;
  const voices = new Map();
  const volume = () => (prefs.sound ? (0.82 * prefs.volume) / 100 : 0);
  function init() {
    if (!prefs.sound) return;
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain();
        master.connect((globalThis.AsobiRoom?.output(ac, 'master') ?? ac.destination));
        master.gain.value = volume();
        foley = makeFoley(ac);
      } catch {
        ac?.close?.().catch(() => {});
        ac = null;
        return;
      }
    }
    if (ac.state === 'interrupted' || ac.state === 'suspended') ac.resume().catch(() => {});
  }
  function sync() {
    if (!ac) return;
    master.gain.setTargetAtTime(volume(), ac.currentTime, 0.012);
    if (!volume()) stop();
    else if (!prefs.music) stop('music');
  }
  function stop(bus) {
    for (const [source, voice] of voices)
      if (!bus || bus === voice.bus) {
        source.onended = null;
        try {
          source.stop();
        } catch {}
        voice.release();
      }
    if (!bus || bus === 'charge') winding = false;
  }
  function voice(src, gain, pan, when, duration, bus, filter = null) {
    if (voices.size >= 48) {
      const item = voices.keys().next().value;
      item.stop();
      voices.get(item).release();
    }
    const at = ac.currentTime + when;
    const output = globalThis.AsobiRoom?.output(ac, bus === 'music' ? 'music' : 'effects', master) ?? master;
    const stereo = pan ? ac.createStereoPanner?.() : null;
    if (filter) src.connect(filter).connect(gain);
    else src.connect(gain);
    if (stereo) {
      stereo.pan.value = pan;
      gain.connect(stereo).connect(output);
    } else gain.connect(output);
    function release() {
      if (!voices.delete(src)) return;
      src.onended = null;
      src.disconnect();
      filter?.disconnect();
      gain.disconnect();
      stereo?.disconnect();
    }
    src.onended = release;
    voices.set(src, { bus, release });
    src.start(at);
    src.stop(at + duration + 0.008);
  }
  function envelope(at, len, peak, rise) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.00001, at);
    g.gain.linearRampToValueAtTime(peak, at + rise);
    g.gain.exponentialRampToValueAtTime(0.00001, at + len);
    return g;
  }
  function note(hz, len, peak, delay = 0, pan = 0, end = hz, type = 'sine', rise = 0.005, bus = 'fx') {
    const at = ac.currentTime + delay,
      src = ac.createOscillator();
    src.type = type;
    src.frequency.setValueAtTime(hz, at);
    if (end !== hz) src.frequency.exponentialRampToValueAtTime(end, at + len);
    voice(src, envelope(at, len, peak, rise), pan, delay, len, bus);
  }
  function sample(buffer, peak = 1, pan = 0, rate = 1, delay = 0, bus = 'fx') {
    const src = ac.createBufferSource(),
      gain = ac.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    gain.gain.value = peak;
    voice(src, gain, pan, delay, buffer.duration / rate, bus);
  }
  function air(len, start, end, peak, delay = 0, pan = 0, rise = 0.013, bus = 'fx') {
    const src = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      t = ac.currentTime + delay;
    src.buffer = foley.dust;
    src.loop = true;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(start, t);
    filter.frequency.exponentialRampToValueAtTime(end, t + len);
    voice(src, envelope(t, len, peak, rise), pan, delay, len, bus, filter);
  }
  function bell(hz, delay, gain, pan = 0, bus = 'fx') {
    note(hz, 0.86, gain, delay, pan, hz * 0.998, 'sine', 0.003, bus);
    note(hz * 2.006, 0.54, gain * 0.33, delay, pan, hz * 1.999, 'sine', 0.002, bus);
    note(hz * 3.107, 0.231, gain * 0.127, delay, pan, hz * 3.09, 'sine', 0.002, bus);
  }
  function score(progress) {
    if (!prefs.music || ac.currentTime < next) return;
    const duration = progress >= 80 ? 0.583 : progress >= 50 ? 0.777 : 0.94;
    // Leave space between swells. Both the drift and the breath stay centered
    // so even quiet footsteps from the far end of the hall remain directional.
    if (beat % 4 === 0) {
      const bass = beat === 8 ? 69.296 : 73.416;
      note(bass, 5.6, 0.029, 0, 0, bass * 0.987, 'sine', 0.96, 'music');
      note(bass * 1.509, 4.75, 0.016, 0.08, 0, bass * 1.481, 'sine', 1.105, 'music');
      air(4.6, 119, 241, 0.036, 0, 0, 1.45, 'music');
    }
    if (beat === 3 || beat === 12) {
      const pitch = beat === 3 ? 293.66 : 277.18;
      note(pitch, 2.84, 0.006, 0.091, 0, pitch * 0.974, 'sine', 0.356, 'music');
      note(pitch * 2.017, 1.71, 0.002, 0.043, 0, pitch * 2.009, 'sine', 0.162, 'music');
    }
    beat = (beat + 1) % 16;
    next = ac.currentTime + duration;
  }
  function crank(s) {
    const count = Math.floor(s.energy);
    if (!s.charging && !winding) return;
    if (!winding) {
      cell = count;
      rate = ac.currentTime;
      winding = true;
    }
    if (count > cell) {
      cell = count;
      bell(count === LEVELS[s.level].capacity ? 880 : 587.33, 0.009, 0.053);
    }
    if (!s.charging) {
      stop('charge');
      return;
    }
    if (rate <= ac.currentTime) {
      const t = s.energy / LEVELS[s.level].capacity;
      sample(foley.click, 0.041, 0, 0.38 + t * 0.54, 0, 'charge');
      note(99 + t * 129, 0.22, 0.044, 0, 0, 133 + t * 129, 'triangle', 0.036, 'charge');
      rate = ac.currentTime + 0.194 - t * 0.068;
    }
  }
  function turn(side) {
    if (ac && volume()) air(0.232, 180, 620, 0.104, 0, side * 0.37, 0.035);
  }
  function play(event, data, s) {
    if (!ac || !volume()) return;
    if (event === 'paused' || event === 'home') {
      stop();
      return;
    }
    if (event === 'start' || event === 'resumed') {
      stop();
      beat = 0;
      next = ac.currentTime + 0.11;
      if (event === 'start') {
        sample(foley.click, 0.095, 0, 0.55);
        note(146.83, 0.62, 0.132, 0.02, 0, 73.42);
      }
    } else if (event === 'step') {
      next = Math.max(next, ac.currentTime + 0.51);
      // Preserve the original panning, even if an unlock chord is ringing.
      const i = data.stage - 1,
        pan = data.side * 0.85;
      sample(foley.steps[i], [0.118, 0.21, 0.204, 0.212][i], pan, 1, 0, 'steps');
      if (i === 3) note(97, 0.45, 0.067, 0.017, pan, 55, 'triangle', 0.071, 'steps');
    } else if (event === 'unlock') {
      const perfect = data === LEVELS[s.level].perfect;
      const base = [293.66, 349.23, 440, 523.25, 587.33][(s.successes - 1) % 5];
      sample(foley.click, 0.112);
      note(192, 0.151, 0.139, 0, 0, 68, 'triangle');
      bell(base * 2, 0.019, perfect ? 0.129 : 0.077);
      if (perfect) {
        bell(base * 3, 0.061, 0.056, -0.21);
        bell(base * 4, 0.102, 0.038, 0.21);
        sample(foley.click, 0.046, 0.09, 1.278, 0.083);
      }
      if (data > s.progress % 20 && s.progress >= 20) {
        sample(foley.click, 0.117, 0, 0.616, 0.196);
        note(222, 0.4, 0.087, 0.195, 0, 117);
      }
    } else if (event === 'pressure') {
      note(97, 0.93, 0.111, 0, 0, 53, 'triangle', 0.24);
    } else if (event === 'miss') {
      sample(foley.click, 0.149, 0, 0.69);
      air(0.319, 2400, 353, 0.276);
      note(1143, 0.263, 0.077, 0, 0, 797, 'triangle');
      note(668, 0.37, 0.073, 0.019, 0.04, 310, 'triangle');
    } else if (event === 'empty' || event === 'dry') {
      sample(foley.click, 0.067, 0, 0.441);
      note(143, 0.16, 0.112, 0.03, 0, 108, 'triangle');
    } else if (event === 'flash' || event === 'repel') {
      sample(foley.click, 0.09, 0, 1.333);
      air(0.22, 3640, 201, 0.334);
      note(147, 0.257, 0.179, 0, 0, 42);
      note(2790, 0.337, 0.027, 0.017, 0, 1617);
      if (event === 'repel') {
        stop('steps');
        const pan = data * 0.71;
        air(0.811, 1694, 172, 0.189, 0.059, pan, 0.21, 'retreat');
        note(241, 0.58, 0.092, 0.112, pan, 62, 'triangle', 0.065, 'retreat');
        // The figure stares for .45s before turning on the boards.
        sample(foley.steps[0], 0.091, pan, 0.829, 0.453, 'retreat');
        air(0.851, 634, 138, 0.115, 0.703, pan, 0.18, 'retreat');
      }
    } else if (event === 'caught') {
      stop();
      air(0.935, 647, 1853, 0.397);
      note(132, 0.941, 0.22, 0, 0, 35, 'triangle');
      note(91, 0.716, 0.093, 0.02, 0, 38, 'sawtooth');
      note(1231, 0.557, 0.063, 0.022, 0, 638, 'triangle');
      sample(foley.steps[3], 0.112, 0, 0.76);
    } else if (event === 'escape') {
      stop('steps');
      stop('music');
      stop('retreat');
      sample(foley.click, 0.13, 0, 0.47, 0.302);
      sample(foley.steps[0], 0.079, -0.32, 0.51, 0.521);
      air(3.8, 167, 681, 0.136, 0.459, 0, 0.94);
      // Footfalls follow the minima of the camera's 32-radian walk.
      for (let i = 0; i < 5; i++) {
        const time = 1.54 + (3.96 * (1.5 + 2 * i) * Math.PI) / 32;
        sample(foley.steps[1], 0.103 - i * 0.01, i % 2 ? 0.33 : -0.33, 1 + i * 0.038, time);
      }
      [293.66, 440, 587.33, 739.99, 880].forEach((f, i) => bell(f, 0.36 + i * 0.097, 0.082, i * 0.12 - 0.24));
      if (prefs.music) {
        [146.83, 220, 293.66, 369.994, 440].forEach((f, i) => {
          note(f, 4.64, 0.052, 0.59 + i * 0.21, 0, f * 1.002, 'sine', 1.38, 'music');
        });
        bell(587.33, 3.602, 0.051, 0, 'music');
        bell(880, 3.919, 0.035, 0, 'music');
      }
    } else if (event === 'win') {
      bell(587.33, 0, 0.088);
      bell(880, 0.085, 0.061);
    }
  }
  function update(s) {
    if (!ac || !volume() || s.phase !== 'play') return;
    score(s.progress);
    crank(s);
  }
  function dispose() {
    stop();
    master?.disconnect();
    ac?.close?.().catch(() => {});
    ac = master = foley = null;
  }
  return { init, sync, play, turn, stop, dispose, update };
}
