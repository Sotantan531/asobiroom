// Pentatonic placement tones keep the original ascending scale over a soft
// syncopated marimba, suspended pads and a bass pulse.
const chords = [
  [36, 48, 55, 62],
  [33, 52, 57, 60],
  [29, 48, 55, 57],
  [31, 50, 55, 60],
];
const lead = [60, 64, 67, 69, 72, 76, 74, 67, 64, 67, 69, 72, 76, 79, 74, 72];
const keys = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
export const stratus = {
  voices: {
    cloud: [0, 1, 0.29, 0.07, 0.03, 0.06],
    crystal: [0, 1, 0, 0.02, 0.24, 0.053, 0.01, 0.025],
    air: [0, 0.86, 0, 0.55, 0, 0.22, 0.073],
  },
  tempo: (_, high) => (high ? 103 : 94),
  play(i, _, high, dur, n, drum) {
    const [root, ...triad] = chords[(i >> 4) % 4];
    const t = i % 16;
    if (t === 0) triad.forEach((pitch, j) => n(pitch, 17.5, 0.019, 'air', j * 0.023, 0.29));
    if ([0, 7, 10].includes(t)) n(root + 12 + (t === 7 ? 7 : 0), 4.75, 0.052, 'sine');
    if ([0, 3, 6, 9, 13].includes(t)) n(lead[(i >> 1) % lead.length], 3.4, 0.034, 'cloud');
    if (high && t % 4 === 3) n(triad[i % 3] + 24, 2.7, 0.017, 'crystal', 0.35);
    if (i % 4 === 0) drum(104, 0.28, 0.065, 'sine', 37);
    if (i % 4 === 2) {
      drum(2230, 0.139, 0.021, 'noise', 1054);
      drum(3870, 0.072, 0.015, 'noise', 1808, 0.016);
    }
  },
  effect({ tone, duck }, type, count) {
    if (type === 'start') tone(keys[0], 0.39, 0.073, 0, 'cloud');
    if (type === 'drop') {
      tone(keys[0], 0.29, 0.067, 0, 'cloud');
      tone(124, 0.159, 0.074, 0, 'sine', 42);
      tone(753, 0.224, 0.054, 0.004, 'noise', 162);
    }
    if (type === 'perfect') {
      const root = keys[count % 8];
      tone(133, 0.171, 0.102, 0, 'sine', 61);
      tone(root, 0.42, 0.095, 0.01, 'crystal');
      tone(root * 1.5, 0.49, 0.049, 0.035, 'sine');
      tone(root * 2, 0.54, 0.032, 0.06, 'cloud');
      tone(root, 0.32, 0.014, 0.2, 'cloud');
    }
    if (type === 'restore' || type === 'height') {
      duck(0.31, 0.46);
      tone(68, 0.488, 0.089, 0, 'sine', 39);
      [523, 659, 784, 1047].forEach((hz, j) => tone(hz, 0.7, 0.068, j * 0.064, 'crystal'));
      tone(390, 0.62, 0.037, 0.019, 'noise', 3000, 0.23);
    }
    if (type === 'miss') {
      duck(0.15, 0.72);
      [130, 87].forEach((hz, j) => tone(hz, 0.43, 0.086, j * 0.088, 'triangle'));
      tone(880, 0.63, 0.033, 0.02, 'noise', 111);
    }
  },
};
