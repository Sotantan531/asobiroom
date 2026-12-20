import { PUSH_PERIOD } from './layout.js';
// Four pairs of bars in C. A walking bass follows the moving plate. The
// second eighth of each beat is played late to give the brass a light swing.
const score = [
  [36, 40, 43, 45, 46, 45, 43, 40, 52, 58, 62],
  [41, 45, 48, 46, 43, 42, 41, 40, 57, 60, 63],
  [38, 41, 45, 46, 45, 41, 38, 36, 53, 60, 64],
  [31, 35, 38, 41, 43, 41, 38, 35, 53, 59, 62],
];
const lead = [
  72, 76, 79, 81, 84, 81, 79, 76, 77, 79, 81, 84, 86, 82, 79, 77, 74, 77, 81, 84, 86, 81, 77, 74, 71, 74, 77, 81,
  79, 77, 74, 71,
];
const scale = [60, 64, 67, 69, 72, 76, 79, 81, 84, 88, 91, 93, 96];
export const groove = {
  voices: {
    ivory: [0, 1, 0.54, 0.11, 0.14, 0.048, 0.022],
    nickel: [0, 1, 0.05, 0.07, 0.26, 0.026, 0.09, 0.004, 0.01, 0.019],
    horn: [0, 0.92, 0.58, 0.47, 0.26, 0.14, 0.072, 0.08, 0.08],
  },
  tempo: () => (60 * 8) / PUSH_PERIOD,
  play(beat, _, hot, dur, n, drum) {
    const k = beat % 16,
      s = score[(beat >> 4) % 4],
      swing = k % 2 ? 0.185 : 0;
    if (k % 2 === 0) {
      n(s[k >> 1], 2.82, 0.057, 'ivory', 0, 0.012);
      drum(111, 0.224, 0.068, 'sine', 45);
    }
    if ([0, 5, 6, 11, 14].includes(k)) {
      for (let j = 8; j < 11; j++) n(s[j], k === 0 ? 2.72 : 1.85, 0.019, 'ivory', swing + 0.022 * (j - 8), 0.012);
    }
    if (hot || beat % 32 > 14) {
      if ([0, 3, 5, 6, 7, 10, 13, 14].includes(k)) {
        const p = lead[(beat >> 1) % 32];
        n(p, 2.1, hot ? 0.029 : 0.019, 'horn', swing, 0.031);
        if (hot) n(p + 12, 2.8, 0.016, 'nickel', swing + 0.016);
      }
    }
    if (k % 4 === 2) {
      drum(1384, 0.24, 0.048, 'noise', 476, 0, 1.1);
      drum(200, 0.13, 0.023, 'triangle', 143, 0.009);
    }
    if (k % 4 === 0 || k % 4 === 3 || hot)
      drum(5760, k % 4 === 3 ? 0.093 : 0.167, 0.02, 'noise', 3261, dur * swing, 1.3);
  },
  effect({ tone, duck, hz }, type, n, pos) {
    const notes = (s, d = 0.054, v = 0.04, voice = 'nickel', length = 0.5) =>
      s.forEach((p, i) => tone(hz(p), length, v, i * d, voice));
    switch (type) {
      case 'start':
        notes([60, 64, 67, 72], 0.054, 0.062, 'ivory');
        break;
      case 'drop':
        tone(138, 0.106, 0.085, 0, 'sine', 65);
        tone(n ? 1593 : 1177, 0.18, 0.041, 0.007, 'nickel');
        tone(2500, 0.135, 0.036, 0.003, 'noise', 507, 0.002);
        tone(366, 0.48, 0.03, 0.12, 'noise', 1643, 0.14, 3);
        break;
      case 'launch':
        tone(584, 0.12, 0.04, 0, 'noise', 234);
        tone(n ? 1234 : 989, 0.13, 0.026, 0.021, 'nickel');
        break;
      case 'contact': {
        const v = Math.min(0.066, 0.009 + 0.012 * n),
          f = 1260 + n * 132;
        tone(f, 0.102, v, 0, 'noise', 400, 0.002);
        tone(f * 1.43, 0.16, v * 0.47, 0.006, 'sine');
        break;
      }
      case 'collect': {
        const p = scale[Math.min(scale.length - 1, Math.max(0, pos - 1))];
        tone(1200, 0.153, 0.034, 0, 'noise', 645, 0.002);
        notes(n === 5 ? [p, p + 7, p + 12] : [p, p + 12], 0.034, 0.056);
        break;
      }
      case 'arrive':
        tone(n === 5 ? 2637 : 1568, 0.18, 0.022, 0, 'sine');
        break;
      case 'ball':
        notes([55, 60, 64, 67, 72, 79], 0.04, 0.055, 'horn');
        break;
      case 'checker':
        notes([67 + n, 79 + n], 0.061, 0.049);
        break;
      case 'spin':
        tone(169, 0.48, 0.045, 0, 'triangle', 640);
        break;
      case 'stop':
        tone(157, 0.11, 0.092, 0, 'sine', 57);
        notes(
          [
            [60, 72],
            [67, 79],
            [64, 76],
          ][n],
          0.02,
          0.032,
          'ivory',
          0.24,
        );
        break;
      case 'reach':
        duck(0.34, 0.68);
        notes([72, 79, 84, 79, 84], 0.133, 0.043, 'nickel');
        break;
      case 'wheel':
        notes([60, 67, 71, 74], 0.112, 0.045, 'ivory');
        break;
      case 'tick':
        tone(447 + pos * 296, 0.098, 0.025 + 0.02 * pos, 0, 'ivory', 240);
        break;
      case 'blank':
        tone(195, 0.253, 0.033, 0, 'sine', 145);
        break;
      case 'jpc':
        notes([65, 69, 72, 76, 81, 84], 0.068, 0.066, 'horn');
        break;
      case 'award':
        duck(0.19, n === 300 ? 1.1 : 0.55);
        tone(100, 0.42, 0.123, 0, 'triangle', 38);
        notes([48, 60, 64, 67, 72, 76], 0.059, 0.069, 'horn', 0.7);
        notes([72, 76, 79, 84], 0.108, 0.04);
        if (n === 300) {
          for (const p of [67, 72, 76, 79]) tone(hz(p), 0.99, 0.052, 0.52, 'horn', hz(p), 0.094);
          tone(416, 0.95, 0.053, 0.12, 'noise', 4931, 0.54);
        }
        break;
      case 'payout':
        tone(hz(76 + (n % 2) * 3), 0.159, 0.021, 0, 'nickel');
        break;
      case 'refill':
        notes([60, 64, 67], 0.05, 0.037);
        break;
      case 'results':
        notes([60, 64, 67, 69, 72, 79], 0.062, 0.044, 'ivory');
        break;
      case 'angle':
        tone(n ? 432 : 325, 0.065, 0.018, 0, 'triangle', 288);
        break;
      case 'view':
        tone(690, 0.27, 0.04, 0, 'noise', 199, 0.021);
        break;
    }
  },
};
