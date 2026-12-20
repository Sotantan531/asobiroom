// "First Pitch" – a straight-eighth ballpark organ part in B flat.
// Sixteen bars split the call, its answer and a two-bar turnaround.
const changes = [
  [46, 50, 53, 57],
  [43, 50, 53, 58],
  [39, 46, 50, 55],
  [41, 48, 51, 57],
  [46, 50, 53, 60],
  [38, 48, 54, 57],
  [43, 50, 53, 58],
  [41, 48, 51, 57],
  [39, 46, 50, 55],
  [41, 48, 51, 57],
  [38, 45, 48, 53],
  [43, 50, 53, 58],
  [36, 46, 51, 55],
  [41, 48, 51, 57],
  [46, 50, 53, 60],
  [41, 48, 51, 57],
];
const melody = [
  [65, 0, 70, 0, 72, 74, 0, 0],
  [0, 0, 72, 70, 65, 0, 62, 0],
  [63, 0, 67, 0, 70, 0, 74, 0],
  [72, 0, 0, 0, 69, 0, 0, 0],
  [0, 65, 70, 0, 74, 0, 77, 0],
  [78, 0, 76, 0, 74, 0, 72, 0],
  [70, 0, 0, 67, 62, 0, 0, 0],
  [0, 0, 60, 63, 65, 0, 69, 0],
  [70, 0, 0, 0, 67, 70, 0, 74],
  [75, 0, 0, 0, 72, 69, 0, 72],
  [74, 0, 72, 69, 65, 0, 0, 62],
  [70, 0, 67, 0, 62, 0, 0, 0],
  [60, 0, 63, 0, 67, 70, 0, 0],
  [69, 0, 72, 0, 75, 0, 77, 0],
  [74, 0, 0, 70, 65, 0, 62, 0],
  [60, 0, 0, 0, 0, 0, 0, 0],
];
export const organ = {
  voices: {
    stands: [0, 0.89, 0.38, 0.24, 0.35, 0.09, 0.13, 0, 0.07],
    brass: [0, 1, 0.48, 0.57, 0.28, 0.27, 0.15, 0.05, 0.035],
    chime: [0, 1, 0, 0.19, 0.035, 0.08],
  },
  bell: 'chime',
  lock: [58, 62, 65, 70, 74, 77],
  up: [65, 70, 74],
  fanfare: [58, 62, 65, 70, 74, 77, 82],
  tempo: (scene, hot) => (scene === 'duel' ? 128 : hot ? 123 : scene === 'ending' ? 104 : 111),
  play(k, scene, hot, dt, n, drum) {
    const bar = k >> 3,
      j = k % 8;
    const [root, ...chord] = changes[bar];
    const inning = scene === 'duel';
    const a = hot || inning ? 0.031 : 0.022;
    if (j % 2 === 0) n(root - 12 + (j === 2 ? 7 : j === 6 ? 12 : 0), 2.2, 0.085, 'triangle');
    if ((inning ? [1, 3, 5, 7] : [0, 3, 5]).includes(j))
      chord.forEach((m, i) => n(m + 12, inning ? 1.04 : 1.84, a * 0.7, 'stands', 0.045 + i * 0.018));
    if (!inning && melody[bar][j])
      n(melody[bar][j], j === 0 ? 2.7 : 1.87, a * 1.36, scene === 'ending' ? 'brass' : 'stands', 0, 0.023);
    if (hot && j % 4 === 2) n(chord[1] + 24, 1.54, 0.018, 'chime', 0.041);
    if (j === 0 || j === 4 || (inning && j === 7)) drum(120, 0.21, 0.124, 'sine', 39);
    if (j % 4 === 2) {
      drum(1200, 0.165, 0.036, 'noise', 820);
      drum(4800, 0.139, 0.013, 'noise', 2200, 0.016);
      drum(174, 0.133, 0.034, 'triangle', 121);
    }
    if (j % 2 || inning) drum(8100, j === 7 ? 0.15 : 0.065, 0.012, 'noise', 5700);
  },
  effect({ tone, duck, hz }, event, result) {
    if (event === 'glove') {
      tone(590, 0.13, 0.077, 0, 'noise', 150);
      tone(113, 0.14, 0.08, 0.005, 'sine', 56);
    }
    if (event === 'pitch') {
      duck(0.2, 0.73);
      tone(350, 0.45, 0.065, 0, 'noise', 1920, 0.22, 1.5);
    }
    if (event === 'bat') {
      const hard = result === 'HR';
      duck(0.1, 0.29);
      // Short wood resonances plus the high, dry crack. No baked audio assets.
      tone(352, 0.15, 0.16, 0, 'triangle', 273);
      tone(1120, 0.092, 0.085, 0.001, 'sine', 950);
      tone(2030, 0.117, 0.137, 0.002, 'noise', 610);
      tone(hard ? 72 : 95, 0.48, 0.152, 0, 'sine', 38);
      if (hard) tone(2310, 0.46, 0.033, 0.024, 'sine', 2520);
      tone(320, 0.48, 0.05, 0.059, 'noise', 1480, 0.11);
    }
    if (event === 'stands') {
      duck(0.23, 0.54);
      const win = result !== 'OUT',
        big = result === 'HR';
      for (let i = 0; i < 4; i++)
        tone(
          370 + i * 262,
          win ? 1.89 : 1.1,
          win ? 0.042 : 0.025,
          0.03 * i,
          'noise',
          win ? 990 + i * 255 : 256,
          0.29,
          1.9,
        );
      if (win) tone(1580, 1.1, 0.013, 0.14, 'sine', 2020, 0.27);
      const notes = big ? [65, 70, 74, 77, 74, 77, 82] : win ? [65, 69, 70, 74] : [65, 62, 58];
      notes.forEach((n, i) =>
        tone(hz(n), i === notes.length - 1 ? 0.92 : 0.31, 0.043, 0.14 + i * 0.104, win ? 'brass' : 'stands'),
      );
    }
    if (event === 'cheer') for (let i = 0; i < 3; i++) tone(850, 0.19, 0.064, i * 0.133, 'noise', 560);
  },
};
