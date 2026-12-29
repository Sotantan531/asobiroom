// Deterministic, offline synthesis. The worker supplies raw samples, never a
// URL or an oscillator tied to the render loop. All times are in seconds.
const TAU = Math.PI * 2;
export function random(seed) {
  let state = 81173;
  for (const c of String(seed)) state = (Math.imul(state, 31) + c.charCodeAt(0)) | 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export function sound(id, seconds, rate = 24000) {
  const data = new Float32Array(Math.ceil(seconds * rate));
  const rand = random(id), noise = () => rand() * 2 - 1;

  // Render one decaying partial. A struck body rings down exponentially.
  // A small pitch fall is useful for large moving masses or a shoe heel.
  function mode(at, hz, amplitude, decay, fall = 0, rise = .0018) {
    const index = Math.round(at * rate);
    const end = Math.min(data.length, Math.round((at + decay * 7 + rise) * rate));
    const step = TAU * hz / rate, k = Math.exp(-1 / (rate * decay));
    const riseBy = 1 / (rate * rise);
    let stepFlex = TAU * fall / rate, position = 0, level = 0;
    for (let i = index; i < end; i++) {
      data[i] += amplitude * Math.sin(position) * level;
      position += step + stepFlex;
      stepFlex *= k;
      if (level < 1) level = Math.min(1, level + riseBy);
      else amplitude *= k;
    }
  }

  // Cascaded low and high cut with a shaped excitation envelope.
  function band(at, length, low, high, volume, attack, decay, mod) {
    const start = Math.round(rate * at), end = Math.min(data.length, start + Math.round(length * rate));
    const up = 1 / (Math.max(.0001, attack) * rate);
    const down = decay > 0 ? Math.exp(-1 / (decay * rate)) : 1;
    const a = 1 - Math.exp(-TAU * high / rate), b = 1 - Math.exp(-TAU * low / rate);
    let lp = 0, dc = 0, level = 0;
    for (let i = start; i < end; i++) {
      lp += a * (noise() - lp);
      dc += b * (lp - dc);
      const sample = (lp - dc) * level * volume * Math.min(1, (end-i) / 80);
      data[i] += mod ? mod((i-start) / rate) * sample : sample;
      if (level < 1) level = Math.min(1, level + up);
      else volume *= down;
    }
  }

  // A chirp or a rubbing resonance with an arbitrary, time-varying pitch.
  function sweep(at, length, hz, volume) {
    const start = Math.round(rate * at), end = Math.min(data.length, start + Math.round(rate * length));
    let phase = 0;
    for (let i = start; i < end; i++) {
      const u = (i-start) / (end-start);
      data[i] += Math.sin(phase) * volume(u);
      phase += hz(u) * TAU / rate;
    }
  }
  function finish(loop = false) {
    // Loop only the friction / weather tracks. Equal-power splice removes
    // the dead spot at the boundary that a pair of fades would introduce.
    let out = data;
    if (loop) {
      const fade = Math.floor(.14 * rate), size = data.length - fade;
      out = data.slice(0,size);
      for (let i = 0; i < fade; i++) {
        const theta = Math.PI * .5 * i / fade;
        out[i] = data[i + size] * Math.cos(theta) + data[i] * Math.sin(theta);
      }
    } else {
      const end = Math.min(data.length, Math.floor(rate * .03));
      for (let i = 0; i < end; i++) data[data.length - 1 - i] *= i / end;
    }
    let peak = .00001;
    for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
    for (let i = 0; i < out.length; i++) out[i] *= .8 / peak;
    return {rate, channels:[out]};
  }
  return {mode, band, sweep, rand, noise, rate, data, finish};
}
