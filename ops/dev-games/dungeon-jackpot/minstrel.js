// "Vault of Stars". A plucked ostinato in D minor with an answering glass
// voice. The same figure re-enters a fifth above on BURST.
const chords = [
  [38, 45, 53, 57, 64],
  [34, 41, 53, 57, 62],
  [36, 43, 52, 55, 60],
  [33, 40, 49, 52, 58],
  [38, 45, 53, 57, 65],
  [41, 48, 53, 57, 64],
  [31, 38, 50, 55, 58],
  [33, 40, 49, 52, 57],
];
const lead = [
  [74, 0, 0, 0, 69, 0, 72, 0],
  [70, 0, 0, 0, 0, 0, 0, 0],
  [67, 0, 69, 0, 72, 0, 76, 0],
  [73, 0, 0, 0, 69, 0, 0, 0],
  [77, 0, 76, 0, 74, 0, 0, 0],
  [72, 0, 0, 0, 69, 0, 65, 0],
  [67, 0, 0, 0, 70, 0, 69, 0],
  [64, 0, 0, 0, 61, 0, 0, 0],
];
export const music = {
  voices: {
    lute: [0, 1, 0.28, 0.18, 0.03, 0.13, 0.02, 0.012, 0.008],
    glass: [0, 1, 0.06, 0.016, 0.072, 0.031, 0.015, 0.07],
    choir: [0, 0.78, 0.061, 0.32, 0.19, 0.032, 0.002, 0.011],
  },
  bell: 'glass',
  lock: [57, 62, 65, 69, 74, 77],
  up: [65, 69, 74],
  fanfare: [50, 57, 62, 65, 69, 74, 77],
  tempo: (scene, hot) => (scene === 'duel' ? 127 : hot ? 109 : scene === 'ending' ? 77 : 88),
  play(i, scene, hot, dt, tone, drum) {
    const bar = (i >> 3) % 8,
      step = i % 8,
      combat = scene === 'duel';
    const change = chords[bar],
      pick = [1, 2, 4, 3, 1, 3, 2, 3][step];
    if (step === 0) {
      tone(change[0], 10, 0.085, 'sine', 0, 0.14);
      tone(change[1], 8, 0.026, 'choir', 0.17, 0.28);
      if (!combat) tone(change[2], 11, 0.022, 'choir', 0.02, 0.43);
    }
    if (!combat && lead[bar][step]) {
      tone(lead[bar][step], 4, 0.032, 'glass', 0, 0.023);
      tone(lead[bar][step], 4.8, 0.009, 'glass', 1.48, 0.032);
    }
    const shift = hot && step % 4 === 3 ? 7 : 0;
    tone(
      change[combat && step % 2 === 0 ? 1 : pick] + (i >= 64 ? 12 : 0) + shift,
      2.7,
      combat ? 0.046 : 0.034,
      'lute',
    );
    if (hot && step % 2) tone(change[4] + 12, 2, 0.012, 'glass', 0.25);
    if (step === 0 || (combat && [3, 4, 6].includes(step))) {
      drum(105, 0.39, 0.13, 'sine', 38);
      drum(293, 0.26, 0.029, 'noise', 83);
    }
    if (combat && step % 4 === 2) {
      drum(213, 0.23, 0.045, 'triangle', 109);
      drum(1651, 0.167, 0.037, 'noise', 790);
    }
  },
  effect({ tone, duck, hz }, event, strong) {
    if (event === 'enter') {
      duck(0.31, 0.44);
      tone(104, 0.92, 0.105, 0, 'choir', 46, 0.09);
      tone(680, 0.86, 0.081, 0.046, 'noise', 85, 0.18);
    }
    if (event === 'strike' || event === 'guard') {
      tone(320, 0.23, 0.12, 0, 'noise', 2250, 0.105);
      tone(348, 0.26, 0.052, 0.02, 'triangle', 85);
    }
    if (event === 'magic' || event === 'potion') {
      [62, 65, 69, 74, 81].forEach((v, i) => tone(hz(v), 0.57, 0.049, i * 0.052, 'glass'));
      tone(194, 0.36, 0.076, 0, 'sine', 927, 0.085);
    }
    if (event === 'contact') {
      duck(0.13, 0.37);
      tone(125, 0.32, 0.132, 0, 'sine', 39);
      tone(2356, 0.23, 0.107, 0, 'noise', 165);
      [914, 1514, 2096].forEach((v, i) => tone(v, strong ? 0.75 : 0.36, 0.03, i * 0.012, 'sine', v * 0.82));
      if (strong) {
        tone(117, 0.56, 0.065, 0.053, 'triangle', 58);
        tone(72, 0.41, 0.083, 0.103, 'sine', 49);
      }
    }
    if (event === 'enemy') {
      tone(426, 0.34, 0.097, 0, 'noise', 73);
      tone(193, 0.25, 0.096, 0, 'triangle', 61);
    }
    if (event === 'dodge') {
      tone(1200, 0.223, 0.056, 0, 'noise', 130);
      tone(531, 0.133, 0.044, 0, 'sine', 289);
    }
    if (event === 'block') {
      [691, 1047, 1754].forEach((v) => tone(v, 0.47, 0.043, 0, 'sine'));
      tone(122, 0.25, 0.121, 0.004, 'sine', 64);
    }
    if (event === 'win' || event === 'loot') {
      duck(0.3, 0.61);
      const notes = strong ? [50, 53, 57, 62, 65, 69, 74, 81] : [62, 65, 69, 74];
      notes.forEach((v, i) => tone(hz(v), 0.72, 0.056, i * 0.069, 'glass'));
      if (strong) tone(59, 1.8, 0.097, 0, 'choir', 73, 0.08);
    }
    if (event === 'down') {
      duck(0.18, 0.68);
      [57, 53, 50, 45, 38].forEach((v, i) => tone(hz(v), 1, 0.069, i * 0.145, 'choir'));
    }
  },
};
