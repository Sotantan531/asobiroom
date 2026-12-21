// Little sounds from the chapter drawings. Time is in projector beats, not
// seconds. Durations and the colour of a material stay independent of tempo.
// Each cell follows the same row and column as picture.js and story.js.
export const cues = [
  'coin table swing tide piano',
  'stumble steps tower page clock',
  'tent run greetings kite wishes',
  'plane gift ball recital podium',
  'paper walk bouquet applause letter',
  'erase sprint robot voices news',
  'trail footsteps shore friends post',
  'city hello cup studio lab',
  'flight write sign interview call',
  'draft train publish stage invitation',
  'ocean café code station orbit',
  'breeze pulse answer door spotlight',
].map((row) => row.split(' '));

// Host owns the audio graph, including muting, panning and cleanup. All
// events fit in a single short lookahead. None can outlive a chapter change.
export function soundtrack(step, tier, { note, noise }) {
  const name = cues[step]?.[tier];
  if (!name) return;
  // Giving the detents and victory chord a head start keeps details distinct.
  const glass = (t, f, amp, side = 0) => {
    for (const [ratio, d, a] of [
      [1, 0.34, 1],
      [1.013, 0.27, 0.36],
      [2.54, 0.17, 0.35],
      [3.82, 0.09, 0.14],
    ])
      note(t, f * ratio, d, amp * a, side);
    noise(t, 3860, 0.033, amp * 1.22, side);
  };
  const wood = (t, f, amp, side = 0) => {
    note(t, f, 0.13, amp, side, f * 0.92);
    note(t, f * 2.73, 0.077, amp * 0.54, side, f * 2.47);
    noise(t, f * 4.2, 0.064, amp * 1.38, side, 1.5);
  };
  const tap = (t, side, weight = 1) => {
    noise(t, 1390, 0.153, 0.09 * weight, side, 1.1, 0.019);
    note(t + 0.019, 124, 0.17, 0.065 * weight, side, 51);
    noise(t + 0.051, 611, 0.098, 0.073 * weight, side, 0.72);
  };
  const air = (t, f, level, side) => {
    for (let i = 0; i < 4; i++)
      noise(
        t + i * 0.132,
        f * (0.68 + 0.29 * i),
        0.31,
        level * [0.48, 0.72, 1, 0.45][i],
        i < 2 ? side : -side,
        0.69,
        0.09,
      );
  };
  const bird = (t, f, side) => {
    note(t, f, 0.103, 0.018, side, f * 1.56, 'sine', 0.022);
    note(t + 0.14, f * 1.23, 0.149, 0.014, side, f * 0.86, 'sine', 0.032);
  };
  const steps = (t, stride, weight) => {
    tap(t, -1, weight);
    tap(t + stride, 1, weight * 0.91);
    tap(t + 2 * stride, -1, weight * 0.74);
  };
  const post = (t, level = 1) => {
    noise(t, 1650, 0.126, 0.115 * level, -1, 1.03, 0.032);
    noise(t + 0.102, 4100, 0.139, 0.071 * level, 1, 1.38, 0.042);
    noise(t + 0.23, 950, 0.15, 0.128 * level, 1, 0.77, 0.018);
    wood(t + 0.4, 418, 0.056 * level, 0);
  };
  const ink = (t, k) => {
    for (let j = 0; j < 4; j++) {
      noise(t + j * 0.175, 2670 - 195 * (j % 2), 0.1, 0.062, j < 2 ? -1 : 1, 1.34, 0.028);
      noise(t + j * 0.175 + 0.073, 1120 + 180 * j, 0.082, 0.054, j < 2 ? -1 : 1, 2.3, 0.023);
    }
    wood(t + 0.76, k, 0.039, 1);
  };
  const melody = (t, notes, delta = 0.25, amp = 0.041) => {
    notes.forEach((n, i) => {
      const f = 440 * 2 ** ((n - 69) / 12);
      note(t + delta * i, f, 0.39, amp, i % 2 ? 1 : -1, f, 'keys', 0.007);
      note(t + delta * i, f * 2.003, 0.24, amp * 0.21, 0);
    });
  };
  const clap = (t, amount) => {
    for (let i = 0; i < amount; i++) {
      const a = t + i * 0.086 + 0.049 * Math.sin(i * 2),
        side = i % 2 ? 1 : -1;
      noise(a, 1030 + 47 * i, 0.108, 0.115, side, 0.97);
      noise(a + 0.019, 2290 - i * 44, 0.104, 0.08, -side, 0.84);
    }
  };
  const hello = (t, f) => {
    note(t, f, 0.172, 0.033, -1, f * 1.33, 'pluck', 0.027);
    note(t + 0.32, f * 1.505, 0.177, 0.039, 1, f * 1.16, 'pluck', 0.034);
  };
  const robot = (t, k) => {
    wood(t, 424, 0.031, -1);
    [1, 1.49, 1.25, 2].forEach((r, i) =>
      note(t + 0.097 + i * 0.133, k * r, 0.093, 0.033, i < 2 ? -1 : 1, k * r * 1.04, 'triangle', 0.014),
    );
  };
  const wheels = (t, f, count = 3) => {
    air(t - 0.144, 759, 0.058, 1);
    for (let i = 0; i < count; i++) {
      const a = t + i * 0.393,
        p = i === 0 ? -1 : 1;
      wood(a, f + 9 * i, 0.046, p);
      wood(a + 0.139, f * 0.705, 0.044, p);
    }
  };
  const beat = (t) => {
    note(t, 112, 0.29, 0.083, 0, 48, 'low', 0.014);
    note(t + 0.21, 133, 0.159, 0.062, 0, 61, 'sine', 0.01);
    noise(t, 285, 0.175, 0.071, 0, 0.84, 0.029);
  };
  switch (name) {
    case 'coin':
      // The falling star crosses the piggy bank slot at 92% of its two-beat arc.
      glass(1.84, 1388, 0.038, -1);
      wood(1.942, 325, 0.043, -1);
      glass(2.111, 1630, 0.021, -1);
      break;
    case 'table':
      glass(1.11, 956, 0.028, -1);
      glass(1.31, 1122, 0.022, -1);
      wood(1.76, 754, 0.043, 1);
      wood(1.91, 627, 0.039, 1);
      break;
    case 'swing':
      air(1.164, 1080, 0.067, 1);
      note(1.188, 622, 0.23, 0.021, 1, 896, 'triangle', 0.065);
      note(1.96, 842, 0.24, 0.024, -1, 541, 'triangle', 0.047);
      break;
    case 'tide':
      air(0.935, 1750, 0.079, -1);
      bird(1.68, 1214, 1);
      break;
    case 'piano':
      melody(1, [60, 64, 67, 72, 76]);
      break;
    case 'stumble':
      tap(0.986, -1, 1.04);
      wood(1.33, 165, 0.072, 0);
      tap(1.956, 1, 0.79);
      break;
    case 'steps':
      steps(1, 0.47, 1);
      break;
    case 'tower':
      wood(0.995, 556, 0.061, -1);
      wood(1.23, 432, 0.051, -1);
      wood(1.418, 314, 0.042, 0);
      break;
    case 'page':
      post(1.267, 0.85);
      break;
    case 'clock':
      robot(0.93, 671);
      glass(1.783, 1587, 0.023, -1);
      glass(1.94, 1587, 0.024, 1);
      break;
    case 'tent':
      air(0.963, 1408, 0.08, 1);
      wood(1.75, 398, 0.041, -1);
      bird(1.77, 1527, 1);
      break;
    case 'run':
      steps(0.98, 0.266, 0.89);
      noise(1.87, 1810, 0.25, 0.064, 1, 1.7, 0.042);
      break;
    case 'greetings':
      hello(1.18, 392);
      hello(1.812, 523);
      break;
    case 'kite':
      air(1.197, 837, 0.081, -1);
      note(1.4, 627, 0.296, 0.021, 1, 1115, 'sine', 0.08);
      break;
    case 'wishes':
      melody(1.25, [72, 79, 76, 83], 0.188, 0.029);
      break;
    case 'plane':
      air(0.981, 1963, 0.092, -1);
      noise(1.587, 3219, 0.089, 0.057, 1, 0.9);
      break;
    case 'gift':
      wood(1, 633, 0.054, -1);
      wood(1.118, 421, 0.058, 0);
      glass(1.77, 1046, 0.025, 1);
      break;
    case 'ball':
      for (const a of [1, 2]) {
        note(a, 176, 0.24, 0.09, -1, 62, 'low');
        note(a, 344, 0.12, 0.034, -1, 213);
        noise(a, 1626, 0.081, 0.09, -1, 0.7);
      }
      break;
    case 'recital':
      melody(1, [62, 67, 70, 74, 79]);
      break;
    case 'podium':
      clap(1.176, 8);
      glass(1.556, 1318, 0.021, 1);
      break;
    case 'paper':
      post(1.065);
      ink(1.458, 510);
      break;
    case 'walk':
      steps(1.094, 0.402, 0.94);
      bird(1.629, 1566, -1);
      break;
    case 'bouquet':
      air(0.986, 2387, 0.071, -1);
      glass(1.739, 1180, 0.026, 1);
      break;
    case 'applause':
      clap(0.964, 11);
      break;
    case 'letter':
      post(0.912);
      melody(1.61, [76, 79, 84], 0.204, 0.027);
      break;
    case 'erase':
      ink(0.971, 673);
      noise(1.938, 970, 0.247, 0.12, 0, 1, 0.053);
      break;
    case 'sprint':
      steps(0.973, 0.244, 1.05);
      tap(1.69, 1, 0.91);
      tap(1.937, -1, 0.688);
      break;
    case 'robot':
      robot(1.377, 520);
      break;
    case 'voices':
      hello(1.211, 494);
      hello(1.794, 392);
      break;
    case 'news':
      air(0.98, 1308, 0.074, -1);
      melody(1.43, [67, 72, 74, 79], 0.194, 0.029);
      break;
    case 'trail':
      wood(1.035, 398, 0.039, -1);
      air(1.296, 1520, 0.052, 1);
      bird(1.57, 1395, -1);
      break;
    case 'footsteps':
      steps(1.11, 0.51, 0.88);
      break;
    case 'shore':
      air(0.92, 1229, 0.094, -1);
      air(1.589, 2052, 0.073, 1);
      break;
    case 'friends':
      hello(1.097, 524);
      tap(1.75, 1, 0.737);
      break;
    case 'post':
      post(1.34);
      glass(1.92, 1568, 0.024, 1);
      break;
    case 'city':
      steps(1.09, 0.386, 0.89);
      note(1.622, 392, 0.29, 0.016, 1, 381, 'keys', 0.04);
      break;
    case 'hello':
      hello(1.315, 440);
      break;
    case 'cup':
      wood(1.182, 288, 0.052, -1);
      glass(1.216, 1080, 0.027, -1);
      noise(1.53, 984, 0.285, 0.063, -1, 0.71, 0.056);
      break;
    case 'studio':
      beat(1);
      hello(1.624, 658);
      break;
    case 'lab':
      robot(0.98, 440);
      robot(1.674, 585);
      break;
    case 'flight':
      air(1, 719, 0.09, -1);
      air(1.58, 844, 0.083, 1);
      break;
    case 'write':
      ink(1, 441);
      post(1.889, 0.81);
      break;
    case 'sign':
      wood(1.161, 342, 0.056, -1);
      wood(1.351, 556, 0.043, -1);
      bird(1.54, 1317, 1);
      break;
    case 'interview':
      hello(1.005, 349);
      air(1.52, 2150, 0.069, 1);
      break;
    case 'call':
      for (let i = 0; i < 3; i++) {
        const a = 1 + i / 3;
        note(a, 168, 0.157, 0.044, -1, 142, 'low');
        note(a, 879, 0.152, 0.025, -1);
        note(a + 0.131, 1175, 0.127, 0.019, -1);
      }
      break;
    case 'draft':
      ink(0.94, 526);
      noise(1.818, 1975, 0.187, 0.102, 1, 0.5, 0.047);
      break;
    case 'train':
      wheels(1.047, 164);
      break;
    case 'publish':
      wood(1, 397, 0.053, -1);
      post(1.486, 0.99);
      break;
    case 'stage':
      clap(1.248, 7);
      break;
    case 'invitation':
      air(1.03, 1733, 0.07, -1);
      glass(1.631, 1321, 0.022, 1);
      glass(1.995, 1560, 0.02, -1);
      break;
    case 'ocean':
      air(0.942, 1087, 0.07, 1);
      note(1.206, 262, 0.61, 0.029, -1, 258, 'keys', 0.093);
      break;
    case 'café':
      glass(1.03, 1169, 0.029, 1);
      hello(1.409, 392);
      break;
    case 'code':
      robot(1.204, 785);
      wood(1.989, 560, 0.037, 1);
      break;
    case 'station':
      wheels(1.14, 209, 2);
      melody(1.492, [72, 76, 79], 0.201, 0.027);
      break;
    case 'orbit':
      for (const [k, f] of [329.63, 493.88, 739.99, 987.77].entries())
        note(1 + k * 0.255, f, 0.557, 0.024, k % 2 ? 1 : -1, f * 1.018, 'sine', 0.062);
      break;
    case 'breeze':
      air(1.174, 1277, 0.066, -1);
      bird(1.742, 1775, 1);
      break;
    case 'pulse':
      beat(0.98);
      beat(1.87);
      break;
    case 'answer':
      post(1, 0.76);
      hello(1.636, 439);
      break;
    case 'door':
      wood(1.026, 644, 0.047, -1);
      wood(1.194, 295, 0.063, -1);
      air(1.508, 915, 0.061, 1);
      note(1.526, 132, 0.346, 0.048, 1, 75, 'low');
      break;
    case 'spotlight':
      wood(1.175, 485, 0.065, 0);
      note(1.199, 118, 0.37, 0.071, 0, 53, 'low');
      clap(1.43, 9);
      break;
  }
}
