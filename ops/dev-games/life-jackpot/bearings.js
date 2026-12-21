// One mono turn of the escapement. Sixteen teeth, a felted return 12 ms
// after each tap and a low continuous whir. No external sample or game RNG.
export const sampleRate = 24000;
const teeth = 16;
export function ratchet(data) {
  const tau = Math.PI * 2;
  const pitch = sampleRate / teeth;
  const click = new Float32Array(pitch);
  const motor = new Float32Array(pitch);
  for (let i = 0; i < pitch; i++) {
    const t = i / sampleRate;
    motor[i] = 0.044 * Math.sin(tau * 80 * t) + 0.027 * Math.sin(tau * 176 * t) + 0.014 * Math.sin(tau * 224 * t);
    const loose = Math.max(0, t - 0.012);
    click[i] =
      (1 - Math.exp(-t * 2850)) *
        (Math.sin(tau * 194 * t) * 0.37 * Math.exp(-t * 161) +
          Math.sin(tau * 760 * t) * 0.21 * Math.exp(-t * 286) +
          Math.sin(tau * 1557 * t) * 0.19 * Math.exp(-t * 447)) +
      Math.sin(tau * 542 * loose) * 0.118 * Math.exp(-loose * 258);
  }
  let seed = 49326,
    felt = 0,
    sheen = 0,
    base = 0,
    mean = 0;
  for (let k = 0; k < teeth; k++) {
    const weight = [0.9, 0.68, 0.74, 0.6, 1, 0.64, 0.65, 0.62][k % 8];
    for (let i = 0; i < pitch; i++) {
      const j = k * pitch + i;
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      felt += 0.12 * (noise - felt);
      sheen += 0.51 * (noise - sheen);
      base += 0.04 * (felt - base);
      const tick = click[i] + (sheen - felt) * 0.18 * Math.max(0, 1 - i / 86);
      const edge = Math.min(1, j / 35, (data.length - 1 - j) / 35);
      data[j] = motor[i] + edge * (tick * weight + (felt - base) * 0.195);
      mean += data[j];
    }
  }
  mean /= data.length;
  for (let j = 0; j < data.length; j++) data[j] -= mean;
  return data;
}

// Use unwrapped travel, not the winning number. A stopped drum wraps to its
// final face (0–19), so include only still-moving lanes in the mix.
export function motion(from, positions, locked, ms) {
  let amount = 0,
    balance = 0,
    fastest = 0;
  if (ms > 0 && ms < 200)
    for (let i = 0; i < 6; i++) {
      if (locked[i]) continue;
      const speed = (Math.abs(positions[i] - from[i]) * 1000) / ms;
      const power = Math.min(1, speed / 16);
      fastest = Math.max(fastest, speed);
      amount += power;
      balance += power * ((i % 3) - 1);
    }
  return {
    rate: 0.54 + 0.98 * Math.min(1, fastest / 46),
    gain: 0.051 * Math.sqrt(amount / 6),
    pan: amount ? (0.32 * balance) / amount : 0,
  };
}

export function mechanism(destination) {
  let buffer, source, level, stereo;
  const prior = new Float64Array(6);
  let stamp = 0;

  function start(out, now, rate, pan) {
    const ac = out.context;
    if (!buffer) {
      buffer = ac.createBuffer(1, sampleRate, sampleRate);
      ratchet(buffer.getChannelData(0));
    }
    const wheel = (source = ac.createBufferSource());
    const amp = (level = ac.createGain());
    const side = (stereo = ac.createStereoPanner?.());
    wheel.buffer = buffer;
    wheel.loop = true;
    wheel.playbackRate.value = rate;
    amp.gain.value = 0;
    wheel.connect(amp);
    if (side) {
      side.pan.value = pan;
      amp.connect(side).connect(out);
    } else amp.connect(out);
    wheel.onended = () => {
      wheel.disconnect();
      amp.disconnect();
      side?.disconnect();
    };
    wheel.start(now);
  }

  function stop() {
    if (!source) return;
    const now = level.context.currentTime;
    level.gain.cancelScheduledValues(now);
    level.gain.setTargetAtTime(0, now, 0.005);
    source.stop(now + 0.032);
    source = level = stereo = null;
  }
  function begin(positions, time) {
    stop();
    prior.set(positions);
    stamp = time;
  }
  function track(positions, locked, time) {
    const dt = time - stamp;
    if (dt < 22) return;
    const out = destination();
    const speed = out && motion(prior, positions, locked, dt);
    prior.set(positions);
    stamp = time;
    if (!out) return stop();
    if (!source && !speed.gain) return;
    const now = out.context.currentTime;
    if (!source) start(out, now, speed.rate, speed.pan);
    if (speed.gain) {
      source.playbackRate.setTargetAtTime(speed.rate, now, 0.048);
      stereo?.pan.setTargetAtTime(speed.pan, now, 0.044);
    }
    // Fade automatically if the renderer stalls while the sound clock
    // continues. A resumed frame must never replay the missing teeth.
    level.gain.cancelScheduledValues(now);
    level.gain.setTargetAtTime(speed.gain, now, speed.gain ? 0.021 : 0.012);
    level.gain.setTargetAtTime(0, now + 0.124, 0.027);
  }
  return { begin, track, stop };
}
