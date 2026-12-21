// Four signals. The same dry sound is sent to either ear, preserving the
// game's left/right convention even if the player has turned their head.
import { TAU, rng, smooth } from './forms.js?v=20261220';

export function makeFoley(ac) {
  const random = rng(61725),
    sr = ac.sampleRate;
  function build(duration, synth) {
    const b = ac.createBuffer(1, Math.ceil(sr * duration), sr),
      v = b.getChannelData(0);
    let low = 0,
      hi = 0,
      phase = 0;
    const step = (f) => (phase += (TAU * f) / sr);
    const lp = 1 - Math.exp((-TAU * 663) / sr),
      hp = 1 - Math.exp((-TAU * 3670) / sr);
    for (let i = 0; i < v.length; i++) {
      const white = random() * 2 - 1,
        time = i / sr;
      low += (white - low) * lp;
      hi += (white - hi) * hp;
      const gain = smooth(time / 0.003) * smooth((duration - time) / 0.018);
      v[i] = gain * synth(time, step, low, hi - low, white - hi);
    }
    return b;
  }
  // Timber bending. Short sticks and slips interrupt the climb in pitch.
  const wood = build(0.54, (t, step, low, air) => {
    const x = t / 0.54;
    const f = 171 + 106 * Math.sin(x * 2.82) + Math.sin(x * 37) * 8 + low * 14;
    const a = step(f),
      v = Math.sin(x * Math.PI) ** 0.63 * (0.69 + 0.28 * Math.sin(68 * x + x * x * 59));
    return v * (0.72 * Math.sin(a) + 0.172 * Math.sin(2.087 * a) + 0.164 * Math.cos(4.73 * a) + 0.39 * air);
  });
  // A heavy heel followed by a toe. Low harmonics carry on small speakers.
  const foot = build(0.405, (t, step, low, air) => {
    const thud = step(66 + 115 * Math.exp(-t * 41));
    const heel = Math.exp(-t * 11.8),
      toe = Math.exp(-Math.abs(t - 0.146) * 31);
    return (
      heel * (Math.sin(thud) * 0.76 + 0.23 * Math.sin(2.05 * thud) + 0.42 * low) +
      toe * (0.41 * Math.sin(thud * 1.55) + low * 1.1 + air * 0.21) +
      0.82 * air * Math.exp(-t * 77)
    );
  });
  const breath = build(0.837, (t, step, low, air) => {
    const x = Math.sin(Math.PI * smooth(t / 0.395)),
      y = Math.sin(Math.PI * smooth((t - 0.314) / 0.523));
    const wheeze = step(109 + 12 * y + 34 * x + low * 18);
    const throat = 0.52 * low + 0.32 * air + 0.12 * Math.sin(wheeze) + 0.069 * Math.sin(wheeze * 3.12);
    return x * (throat + 0.46 * air) + y * (throat + low * 1.33 + 0.158 * air) * 1.29;
  });
  const scrape = build(0.731, (t, step, low, air, edge) => {
    const drag = step(387 - 235 * t + 46 * Math.sin(t * 9) + air * 28);
    const grit = 0.46 + 0.29 * Math.sin(t * 178) + 0.24 * Math.cos(t * 308);
    const v = (0.73 + 0.27 * grit) * smooth(t / 0.053) * smooth((0.731 - t) / 0.21);
    return (
      v *
      (0.44 * air +
        0.24 * edge +
        0.17 * low +
        0.51 * Math.sin(drag) +
        0.23 * Math.cos(2.87 * drag) +
        0.18 * Math.sin(6.09 * drag))
    );
  });
  const click = build(0.17, (t, step, low, air, edge) => {
    const ring = step(1780 - 316 * t);
    return (
      Math.exp(-t * 39) * (0.5 * Math.sin(ring) + 0.39 * Math.sin(1.71 * ring) + air + edge * 0.53) +
      Math.exp(-Math.abs(t - 0.048) * 71) * (0.47 * Math.cos(0.38 * ring) + 0.56 * air + low)
    );
  });
  const dust = build(1.87, (_t, _step, low, air, edge) => 0.43 * low + 0.66 * air + 0.45 * edge);
  return { steps: [wood, foot, breath, scrape], click, dust };
}
