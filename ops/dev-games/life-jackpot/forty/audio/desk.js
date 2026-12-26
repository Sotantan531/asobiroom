import { ratchet, sampleRate } from '../../bearings.js';

// Harmonic spectrum, attack (s), body level, decay point and optional
// companion detune in cents. Percussive and sustained sounds have separate
// envelopes. All tables are band-limited by Web Audio at the device rate.
const timbres = {
  low: [[1, 0.51, 0.19, 0.091, 0.04, 0.016], 0.005, 0.25, 0.55],
  felt: [[1, 0.38, 0.17, 0.04, 0.053, 0.012, 0.03], 0.008, 0.18, 0.44, -4],
  keys: [[1, 0.18, 0.42, 0.15, 0.03, 0.01, 0.029, 0.012, 0.008], 0.004, 0.23, 0.46, 6],
  pluck: [[1, 0.47, 0.08, 0.18, 0.053, 0.026, 0.13, 0.055, 0.007], 0.002, 0.11, 0.31],
  harp: [[1, 0.55, 0.09, 0.128, 0.098, 0.05, 0.11, 0.046, 0.034, 0.017, 0.013], 0.003, 0.19, 0.34, 3],
  box: [[1, 0.038, 0.007, 0.082, 0.012, 0.083, 0.013, 0.021, 0.017], 0.002, 0.22, 0.47],
  flute: [[1, 0.17, 0.05, 0.01, 0.015, 0.004], 0.046, 0.81, 0.72, 8],
  reed: [[1, 0.128, 0.43, 0.147, 0.277, 0.043, 0.135, 0.01, 0.057], 0.023, 0.81, 0.64, -4],
  string: [[1, 0.63, 0.44, 0.23, 0.14, 0.085, 0.126, 0.049, 0.04, 0.027, 0.018], 0.104, 0.83, 0.86, -11],
  horn: [[1, 0.79, 0.44, 0.34, 0.09, 0.067, 0.07, 0.031], 0.038, 0.72, 0.72, 7],
  lead: [[1, 0.31, 0.19, 0.04, 0.215, 0.17, 0.048, 0.022, 0.08, 0.025, 0.039], 0.009, 0.58, 0.55, -8],
};

function approach(param, value, now, delay = 0.006) {
  param.cancelScheduledValues(now);
  param.setTargetAtTime(value, now, delay);
}

export function createDesk(ac, room) {
  const ceiling = ac.createDynamicsCompressor();
  ceiling.threshold.value = -13;
  ceiling.ratio.value = 5;
  ceiling.knee.value = 10;
  ceiling.attack.value = 0.002;
  ceiling.release.value = 0.16;
  // Final soft knee even for overlapping full-strength test cues.
  const safety = ac.createWaveShaper();
  safety.curve = Float32Array.from({ length: 2049 }, (_, k) => 0.91 * Math.tanh(((k - 1024) * 2.12) / 1024));
  ceiling.connect(safety).connect(room?.output?.(ac) ?? ac.destination);
  const wave = {};
  for (const [name, [partials]] of Object.entries(timbres)) {
    wave[name] = ac.createPeriodicWave(new Float32Array(partials.length + 1), Float32Array.of(0, ...partials));
  }
  const air = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = air.getChannelData(0);
  let random = 36599;
  for (let i = 0; i < data.length; i++) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    data[i] = random / 2147483648 - 1;
  }
  const motor = ac.createBuffer(1, sampleRate, sampleRate);
  ratchet(motor.getChannelData(0));
  let hissOffset = 0;
  function channel(role) {
    const music = role === 'music';
    const bus = ac.createGain();
    bus.connect(room?.output?.(ac, role, ceiling) ?? ceiling);
    const nodes = new Map();
    const sides = [-0.41, 0, 0.41].map((p) => {
      const s = ac.createStereoPanner?.() ?? ac.createGain();
      if (s.pan) s.pan.value = p;
      s.connect(bus);
      return s;
    });
    // Asymmetric early reflections. No delayed feedback through a freeze.
    let wet = null;
    function roomTone() {
      if (wet) return wet.input;
      const input = ac.createBiquadFilter();
      input.frequency.value = music ? 4140 : 3210;
      const end = ac.createGain();
      end.gain.value = music ? 0.23 : 0.091;
      for (const [i, d] of (music ? [0.071, 0.127, 0.198] : [0.043, 0.093]).entries()) {
        const tap = ac.createDelay(0.2);
        tap.delayTime.value = d;
        const level = ac.createGain();
        level.gain.value = 1 / (1 + i * 0.54);
        const position = ac.createStereoPanner?.() ?? ac.createGain();
        if (position.pan) position.pan.value = [-0.48, 0.57, -0.24][i];
        input.connect(tap).connect(level).connect(position).connect(end);
      }
      end.connect(bus);
      wet = { input, end };
      return input;
    }
    function stop() {
      const now = ac.currentTime;
      // Fade from the *current* envelope level, never jump back to the
      // peak after a cancelled ramp. Future attacks must remain silent.
      for (const [source, { gain, start }] of nodes) {
        if (start >= now) {
          gain.cancelScheduledValues(now);
          gain.setValueAtTime(0, now);
          source.stop(now);
        } else {
          if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
          else {
            const level = gain.value;
            gain.cancelScheduledValues(now);
            gain.setValueAtTime(level, now);
          }
          gain.linearRampToValueAtTime(0, now + 0.008);
          source.stop(now + 0.009);
        }
      }
      nodes.clear();
      if (wet) {
        const { input, end } = wet;
        approach(end.gain, 0, now, 0.002);
        // Retire delayed taps after the 8 ms release, even between quick
        // music changes. The old bus must not leak into the next phrase.
        setTimeout(() => {
          input.disconnect();
          end.disconnect();
        }, 20);
      }
      wet = null;
      engine = null;
    }
    function output(time) {
      let reflection;
      function emit(s, filter, t, duration, amp, pan, attack, sustain = 0.037, body = 0.47) {
        const start = time + t;
        const env = ac.createGain();
        const g = env.gain;
        const onset = Math.min(duration * 0.23, attack);
        g.value = 0;
        g.setValueAtTime(0, start);
        g.linearRampToValueAtTime(amp, start + onset);
        g.exponentialRampToValueAtTime(amp * sustain, start + duration * body);
        g.exponentialRampToValueAtTime(0.00001, start + duration);
        const chain = filter ? s.connect(filter) : s;
        chain.connect(env).connect(sides[1 + Math.sign(pan)]);
        if (duration >= 0.19) {
          if (!reflection) reflection = roomTone();
          env.connect(reflection);
        }
        nodes.set(s, { gain: g, start });
        s.onended = () => {
          s.disconnect();
          filter?.disconnect();
          env.disconnect();
          nodes.delete(s);
        };
        if (filter) s.start(start, (hissOffset = (hissOffset + 0.271) % 1));
        else s.start(start);
        s.stop(start + duration + 0.002);
      }
      function tone(t, f, d, a, p = 0, end = f, type = 'sine', attack) {
        if (nodes.size >= (music ? 64 : 112)) return;
        const osc = ac.createOscillator();
        const spec = timbres[type];
        if (spec) osc.setPeriodicWave(wave[type]);
        else osc.type = type;
        osc.frequency.setValueAtTime(f, time + t);
        if (f !== end) osc.frequency.exponentialRampToValueAtTime(end, time + t + d * 0.71);
        const twin = spec?.[4] && d > 0.16;
        emit(osc, null, t, d, a * (twin ? 0.82 : 1), p, attack ?? spec?.[1] ?? 0.004, spec?.[2], spec?.[3]);
        if ((type === 'box' || type === 'harp') && d > 0.185) {
          // Bright, inharmonic attack fades before the ringing fundamental.
          const h = f * (type === 'box' ? 2.756 : 3.012);
          tone(t, h, 0.068, a * 0.24, p, h * 0.994);
        }
        if (!twin) return;
        const shimmer = ac.createOscillator();
        shimmer.setPeriodicWave(wave[type]);
        shimmer.frequency.value = f;
        shimmer.detune.value = spec[4];
        emit(shimmer, null, t + 0.005, d, a * 0.36, -p, spec[1] + 0.004, spec[2], spec[3]);
      }
      function noise(t, f, d, a, p = 0, q = 0.8, attack = 0.004, end = f) {
        if (nodes.size >= (music ? 64 : 112)) return;
        const s = ac.createBufferSource();
        s.buffer = air;
        s.loop = true;
        const filter = ac.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(f, time + t);
        filter.Q.value = q;
        if (end !== f) filter.frequency.exponentialRampToValueAtTime(end, time + t + d * 0.75);
        emit(s, filter, t, d, a, p, attack, 0.166, 0.53);
      }
      return { tone, noise };
    }
    let engine;
    function reels(mask, audition = false) {
      const now = ac.currentTime;
      const count = (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
      if (!count) {
        if (engine) {
          approach(engine.gain, 0, now, 0.004);
          engine.source.stop(now + 0.025);
          engine = null;
        }
        return;
      }
      if (audition || !engine) {
        const source = ac.createBufferSource();
        source.buffer = motor;
        source.loop = !audition;
        source.playbackRate.value = 0.63;
        const level = ac.createGain();
        const gain = level.gain;
        gain.value = 0;
        const pan = ac.createStereoPanner?.() ?? ac.createGain();
        source.connect(level).connect(pan).connect(bus);
        nodes.set(source, { gain, start: now });
        source.onended = () => {
          nodes.delete(source);
          source.disconnect();
          level.disconnect();
          pan.disconnect();
        };
        source.start();
        const unit = { source, gain, pan: pan.pan };
        if (!audition) engine = unit;
        else {
          approach(gain, 0.4, now, 0.022);
          approach(source.playbackRate, 1.15, now, 0.076);
          gain.setTargetAtTime(0, now + 0.66, 0.041);
          return;
        }
      }
      approach(engine.gain, 0.29 * Math.sqrt(count / 3), now, 0.019);
      approach(engine.source.playbackRate, 0.9 + count * 0.084, now, 0.071);
      if (engine.pan) approach(engine.pan, ((((mask >>> 2) & 1) - (mask & 1)) * 0.38) / count, now, 0.03);
    }
    return {
      stop,
      output,
      reels,
      volume(v) {
        approach(bus.gain, v, ac.currentTime);
      },
    };
  }
  return { music: channel('music'), fx: channel('effects') };
}
