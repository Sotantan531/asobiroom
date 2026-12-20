import { room, clock } from '../arcade/hall.js';
import { clamp } from './route.js';

// Separate score, electric fixtures and spatial effects. Noise is generated
// once, outside the random stream that determines the next blackout.
export function intercom(prefs, update) {
  let ac, master, fx, music, tonePad, vent, pan, near, glass, floor, air;
  let beat = 0,
    next = 0,
    breath = 0,
    heart = 0,
    distance = 0,
    pace = 0,
    voiceAt = -1;
  let phase = 'title';
  const voices = new Set();
  const to = (param, v, s = 0.07) => param.setTargetAtTime(v, ac.currentTime, s);
  function group(target, level = 1) {
    const gain = ac.createGain();
    gain.gain.value = level;
    gain.connect(target);
    return gain;
  }
  function clip(kind, length, seed) {
    const data = ac.createBuffer(1, Math.ceil(ac.sampleRate * length), ac.sampleRate),
      v = data.getChannelData(0);
    let y = 0;
    for (let i = 0; i < v.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const x = seed / 2147483648 - 1;
      y = y * 0.943 + x * 0.057;
      v[i] = kind === 'air' ? x : kind === 'boots' ? y * 2.5 + x * 0.21 : y * 1.89;
    }
    return data;
  }
  function unlock() {
    const Device = window.AudioContext || window.webkitAudioContext;
    if (!Device || prefs.sound === false || clock.paused) return;
    if (!ac) {
      try {
        ac = new Device();
        const limiter = ac.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.knee.value = 13;
        limiter.ratio.value = 6;
        limiter.attack.value = 0.004;
        limiter.release.value = 0.176;
        limiter.connect(room?.output(ac, 'master') ?? ac.destination);
        master = group(limiter, 0.9);
        fx = room?.output(ac, 'effects', master) ?? master;
        music = room?.output(ac, 'music', master) ?? master;
        tonePad = group(music, 0);
        glass = clip('ring', 2.11, 47);
        floor = clip('boots', 0.54, 843);
        air = clip('air', 1.6, 19);
        const hum = ac.createOscillator();
        hum.frequency.value = 99.75;
        const buzzer = ac.createOscillator();
        buzzer.frequency.value = 150.2;
        buzzer.type = 'triangle';
        vent = group(fx, 0);
        hum.connect(vent);
        buzzer.connect(group(vent, 0.43));
        hum.start();
        buzzer.start();
        pan = ac.createStereoPanner?.() ?? ac.createGain();
        pan.connect(fx);
        near = group(pan, 0);
        const drone = ac.createBufferSource();
        drone.buffer = glass;
        drone.loop = true;
        drone.playbackRate.value = 0.79;
        const hollow = ac.createBiquadFilter();
        hollow.type = 'bandpass';
        hollow.frequency.value = 284;
        hollow.Q.value = 1.8;
        drone.connect(hollow).connect(near);
        drone.start();
        next = 0;
      } catch {
        ac?.close().catch(() => {});
        ac = null;
        return;
      }
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  function mute(on) {
    if (!on) unlock();
    if (ac) to(master.gain, on ? 0 : 0.9, 0.009);
    update();
  }
  function note(source, target, t, length, volume, attack, filter = null, side = 0) {
    if (voices.size >= 36) return;
    let channel = target;
    if (side && ac.createStereoPanner) {
      channel = ac.createStereoPanner();
      channel.pan.value = side;
      channel.connect(target);
    }
    const gain = group(channel, 0);
    if (filter) source.connect(filter).connect(gain);
    else source.connect(gain);
    gain.gain.setValueAtTime(0.00005, t);
    gain.gain.linearRampToValueAtTime(volume, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.00005, t + length);
    voices.add(source);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      filter?.disconnect();
      if (channel !== target) channel.disconnect();
      voices.delete(source);
    };
    source.start(t);
    source.stop(t + length + 0.01);
  }
  function sine(from, toHz, length, volume, offset = 0, kind = 'sine', bus = fx, attack = 0.004, side = 0) {
    const t = ac.currentTime + offset,
      o = ac.createOscillator();
    o.type = kind;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(toHz, t + length);
    note(o, bus, t, length, volume, attack, null, side);
  }
  function rush(buffer, from, toHz, length, volume, offset = 0, side = 0, attack = 0.003) {
    const t = ac.currentTime + offset,
      b = ac.createBufferSource(),
      f = ac.createBiquadFilter();
    b.buffer = buffer;
    f.type = 'bandpass';
    f.Q.value = 1.19;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(toHz, t + length);
    note(b, fx, t, length, volume, attack, f, side);
  }
  function knock(hz, lag = 0) {
    sine(hz, hz * 0.68, 0.24, 0.097, lag, 'triangle');
    rush(floor, 2650, 680, 0.128, 0.147, lag);
  }
  function event(name, g) {
    if (!ac || clock.paused || prefs.sound === false) return;
    switch (name) {
      case 'align':
        sine(683, 742, 0.09, 0.04);
        break;
      case 'warning':
        sine(418, 399, 0.264, 0.063);
        sine(418, 399, 0.23, 0.038, 0.28);
        break;
      case 'flicker':
        if (ac.currentTime - voiceAt < 0.081) return;
        voiceAt = ac.currentTime;
        rush(air, 3310, 680, 0.13, 0.19);
        sine(180, 81, 0.131, 0.097);
        break;
      case 'cut':
        knock(151);
        sine(86, 32, 0.94, 0.218);
        rush(glass, 1131, 112, 0.79, 0.38, 0.07);
        to(vent.gain, 0, 0.009);
        to(tonePad.gain, 0.08, 0.014);
        break;
      case 'fake':
        rush(air, 270, 3410, 0.235, 0.204);
        sine(208, 267, 0.212, 0.061);
        break;
      case 'return':
        knock(99);
        sine(219, 390, 0.51, 0.055, 0.067);
        sine(586, 586, 0.69, 0.039, 0.096);
        break;
      case 'enter':
        sine(391, 392, 0.44, 0.083);
        break;
      case 'newRoom':
        sine(392, 392, 0.46, 0.073);
        sine(587, 587, 0.57, 0.066, 0.092);
        break;
      case 'save':
        to(tonePad.gain, 0, 0.006);
        to(near.gain, 0, 0.009);
        rush(air, 1640, 63, 0.512, 0.178);
        sine(125, 36, 0.59, 0.228);
        [293.66, 440, 659.25].forEach((v, i) => sine(v, v, 1.12, 0.093, 0.16 + i * 0.087));
        break;
      case 'caught': {
        quiet();
        const v = prefs.soft ? 0.28 : 1;
        rush(air, 2320, 183, 0.61, 0.49 * v);
        rush(glass, 433, 1179, 0.93, 0.56 * v, 0.029);
        sine(121, 31, 0.84, 0.27 * v);
        sine(197, 83, 0.43, 0.093 * v, 0.046, 'sawtooth');
        break;
      }
      case 'clear':
        quiet();
        knock(237);
        rush(air, 92, 2054, 1.3, 0.15, 0.034, 0, 0.26);
        [146.83, 220, 293.66, 369.99, 440, 659.25, 880].forEach((v, i) =>
          sine(v, v, 1.7, 0.117, 0.083 * i + 0.059),
        );
        break;
    }
  }
  function quiet() {
    if (!ac) return;
    for (const v of [vent, tonePad, near]) to(v.gain, 0, 0.035);
  }
  function scene(name) {
    phase = name;
    next = 0;
    beat = 0;
    heart = distance = breath = pace = 0;
    if (name !== 'play') quiet();
  }
  function tick(g) {
    if (!ac || clock.paused || prefs.sound === false || phase !== 'play') return;
    const t = ac.currentTime,
      p = g.power;
    const threat = p.dark && !g.room ? clamp(1 - g.danger / 16) : 0;
    const calm = clamp((g.time - g.nearAt - 0.36) * 1.45);
    if (g.time >= pace) {
      pace = g.time + 0.061;
      const enemy = g.enemies[g.nearest];
      const angle =
        ((enemy.x - g.player.x) * Math.cos(g.yaw) - (enemy.z - g.player.z) * Math.sin(g.yaw)) /
        Math.max(0.1, g.danger);
      if (pan.pan) to(pan.pan, clamp(angle, -1, 1));
      to(near.gain, p.dark ? (0.7 * calm * (g.room ? 0.5 : 1)) / (1 + 0.41 * g.danger) : 0);
      to(vent.gain, (0.013 + 0.022 * p.power) * (p.dark ? 0.12 : 1));
      to(tonePad.gain, calm * (0.66 + 0.33 * threat));
    }
    if (next < t) next = t + 0.026;
    // A low five-note phrase with a detuned answer. Rest at the end of
    // each cycle. A close pursuer compresses the space between beats.
    while (next < t + 0.105) {
      const j = beat % 10,
        hz = [73.42, 110, 146.83, 155.56, 98][Math.floor(j / 2)],
        lag = next - t;
      if (!(j % 2)) {
        sine(hz, hz * 0.991, 2.49, 0.078, lag, 'sine', tonePad, 0.128);
        sine(hz * 2.013, hz * 2, 1.85, 0.04, lag + 0.017, 'sine', tonePad, 0.247);
      } else if ((j === 3 || j === 7) && p.dark)
        sine(hz * 3, hz * 3.016, 0.876, 0.042, lag, 'triangle', tonePad, 0.071);
      next += 0.597 - 0.25 * threat;
      beat++;
    }
    if (g.walk >= distance + 0.764) {
      distance = g.walk;
      const s = Math.floor(g.walk / 0.764) % 2 ? 0.16 : -0.16;
      rush(floor, g.room ? 943 : 533, 193, 0.24, 0.23, 0, s);
      sine(g.room ? 159 : 126, 56, 0.179, 0.093, 0.018, 'sine', fx, 0.004, s);
    }
    if (g.time >= breath && (g.moving || g.energy < 0.85)) {
      breath = g.time + 0.65 + 0.95 * g.energy;
      rush(air, 710, 1440, 0.59, 0.043 + 0.29 * (1 - g.energy) ** 1.7, 0, 0, 0.134);
    }
    if (threat > 0 && heart <= t) {
      heart = t + 0.856 - 0.39 * threat;
      sine(84, 35, 0.211, 0.2 * threat);
      sine(90, 38, 0.146, 0.153 * threat, 0.12);
    }
  }
  return {
    unlock,
    scene,
    tick,
    event,
    mute,
    dispose() {
      quiet();
      ac?.close().catch(() => {});
    },
  };
}
