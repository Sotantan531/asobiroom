// Original eight-bar scores. Letters are in C, with an octave break at b/c
// between B4 and C5. Z=G#, X=F#, V=Bb. Dots breathe, hyphens tie notes.
// Melody, tempo, key shift, voicings and changes are independent of game RNG.
// In particular a resume never consumes one of the story's random numbers.
const sheets = {
  title: [
    '人生の扉',
    112,
    2,
    'grand',
    'horn',
    'CM Em FM G6 Am D7 Dm G7',
    'G-EdAd-g e--dB-G- A-c-e-f- d---G-A- c-B-AGAE X--A-d-A F-Ac-f-e d---.GAB',
  ],
  child: [
    'はじめての靴',
    94,
    0,
    'waltz',
    'box',
    'C6 FM C6 G Am Em F G6',
    'E-G-c- A--GA- E-.DCE D---.. C-E-A- G-E-DC F-AD-F G---.D',
  ],
  youth: [
    '風より一歩先に',
    154,
    -1,
    'pop',
    'reed',
    'F G6 Am Em F C D7 G',
    '.AA-cedc B---.G-d e-ced-cA B-G-E--- A-AGAc-g e-d-c-G- X-A-d-ef d---G-G-',
  ],
  adult: [
    '終電の向こうへ',
    106,
    3,
    'club',
    'keys',
    'Dm G7 CM A7 Dm E7 Am A7',
    '.A-d--cA ..B-G-D- E--G.B-d c-A--G-. F-.AD-F- E-B-d-Z- A---.c-e ..G-ED-C',
  ],
  draw: [
    '時を刻む歯車',
    119,
    -3,
    'clock',
    'harp',
    'Am Em FM G Am G6 F E7',
    'E-ABc-.E .G-B--.. F-cA--.. D-G-B-D. E-ABA-.E ..B-d-B. A--G.F-E B---.Z-.',
  ],
  hint: [
    '封蝋のしるし',
    85,
    -4,
    'mist',
    'flute',
    'Am FM E7 Am Dm Bdim E7 E7',
    'E---..AB c-A----. B--Z---. A---.... D---F-E- F--B.d-- Z--B-.d- e-----..',
  ],
  chance: [
    '鼓動の階段',
    141,
    2,
    'chase',
    'string',
    'Dm Em F G Am Bdim C E7',
    'D-F-ADFA E-G-BEGB F-A-cFAC G-B-dGBd A-c-eAce B-d-fBdf e-c-G-ED Z---B-cd',
  ],
  rush: [
    '追い風、全開',
    163,
    1,
    'rocket',
    'lead',
    'Am G F E7 Am C Dm E7',
    'A-Ace--A G-GBd--G F-FAc--F E-Z-B--E e-A-e-Ac g-c-g-ec f-A-d-fe e---Z-B-',
  ],
  awake: [
    '光の底から',
    133,
    -2,
    'grand',
    'string',
    'Am F G Em Dm Am F E7',
    'A---.BAE F-c-e--- d--cB-D- E---G-B- A---.GFE e--dce-d c-A-F--G B-Z-E---',
  ],
  freeze: [
    'あの日の空を取り戻せ',
    88,
    4,
    'slow',
    'horn',
    'FM G6 Am Em Dm C6 FM G6',
    'A---e-d- B---G--- c---e--d B-----.. A-d-f--- e---G--- A-B-c-e- d-----G-',
  ],
  memory: [
    '名前のない写真',
    73,
    5,
    'lullaby',
    'felt',
    'CM Em Am G6 F C Dm G7',
    'E---.G-. B-d-G--- A---E-A- D-----.. C-F-G-A- G-E-C-E- F-A-D--- ..B-G---',
  ],
  final: [
    '四十回目の朝',
    104,
    -1,
    'swing',
    'flute',
    'C6 Dm Em A7 Dm G7 C6 G6',
    'G--EAG-C D-F--A-c B-G-E-GB c---..A- d--cAF-D G-B-d-G- e---c--- d--B.G-.',
  ],
  top: [
    '星を渡る人',
    144,
    5,
    'royal',
    'horn',
    'C6 G6 Am Em F C D7 G',
    'c-Gc-e-g d---GABd e-Ac-e-d B---G--- A-e-f--e c-d-eg-c d-X-A-d- g---G-G-',
  ],

  mode0: [
    '才能開花・若葉のダンス',
    120,
    3,
    'waltz',
    'harp',
    'F C Dm G Em Am F G',
    'A-c-f- e-G-EC DA-F-A B---G- E-d-B- c-A--E F-G-Ac d--B-G',
  ],
  mode1: [
    '青春・汗と花火',
    158,
    4,
    'sprint',
    'lead',
    'C G Am F Dm Em F G7',
    'E.G-c-ed B-DG-B-d A-Aec-AE F---.AcA d-A-d-A- e--dB-G- A-GF-GAc d---GAB-',
  ],
  mode2: [
    'モテ期・街角の花束',
    103,
    1,
    'swing',
    'keys',
    'FM G6 Em Am Dm G7 CM C6',
    '.c-A.F-G B-d--G-A ..e-B-d- c---.A-G F-A--d-c .B-D.G-A E-G-B--- c---..E-',
  ],
  mode3: [
    '努力覚醒・もう一本',
    136,
    -3,
    'chase',
    'horn',
    'Am Dm F E7 Dm Am Bdim E7',
    'EA--EA-B AF--AD-E FA--FA-c B---Z--- DA--DF-A cA--Ec-e f-d-B-F- E---.EB-',
  ],
  mode4: [
    '内定・封筒のパレード',
    126,
    2,
    'club',
    'harp',
    'C6 E7 Am D7 Dm G7 C6 G',
    'C-EG.A-c B--ZEB-. c--A.E-G X-.A-d-A F-DFA--F G-d--B-. c---G-E- D-G--B-G',
  ],
  mode5: [
    '出世街道・ネオン高速',
    129,
    -2,
    'pop',
    'keys',
    'Dm G Em Am Dm G CM A7',
    'F--A.D-F G-GB-d-B E--G.B-G A-c--E-. A--FD-FA B--GD-GB c-e-d-c- A---.E-A',
  ],
  mode6: [
    '起業・ゼロをイチに',
    121,
    -5,
    'clock',
    'lead',
    'Am D7 G CM F Bdim E7 Am',
    'A-..E-Ac d-X-A--D G-.B.G-B c---.GE- F-A-.c-A B-D-.F-B E-Z-.B-d c--A....',
  ],
  mode7: [
    '人生逆転・夜を抜けろ',
    150,
    0,
    'sprint',
    'reed',
    'Am F Dm E7 Am C F G',
    'E--cB-AE F--AG-FC D--dA-FD E---Z-B- c-A-e-A- g-ec--G- f-A-c-ed d---G--B',
  ],
  mode8: [
    '黄金時代・輝く航路',
    128,
    3,
    'royal',
    'string',
    'C F Dm G7 Em Am FM G',
    'c---e--g f-c-A--- d---f--e d-B-G--- E---B-d- c--eA--- F---A-c- d---B---',
  ],
  mode9: [
    '神生・天の祝砲',
    169,
    4,
    'rocket',
    'horn',
    'F G C Am D7 G F G',
    'A-Ac-Afe d-BG-dgf e-ce-gce A-A-e--- X-AX-d-X G-dB-g-B A-cf-e-c d--G.d-g',
  ],
  mode10: [
    '運命再編・砂時計の裏側',
    97,
    -4,
    'slow',
    'box',
    'E7 Am G FM Dm Em F G',
    'e---Z-B- A-----.. G-d-B--- F-c-A--- D-F-d--- E-G-e--- A--GFA-c B-d-G---',
  ],
};

export const musicList = Object.fromEntries(Object.entries(sheets).map(([id, row]) => [id, row[0]]));

// 1, 3, 5, 7, 9 are chord members. 'x' is a strum. A letter in
// the low row means a root (r), a fifth (f), or a displaced octave (o).
const grooves = {
  grand: ['r..f..o.', 'x....x..', 'k.h.s.kh', 'string', 0],
  waltz: ['r.....', '..x.x.', 'k...t.', 'felt', 0.05],
  pop: ['r.rf.ro.', '..x..x.x', 'khs..ksH', 'pluck', 0],
  club: ['r..of.or', '.x..x.x.', 'khsk.hkH', 'keys', 0.08],
  clock: ['r...f...', '1.5.3.7.', 't.hh.t.h', 'pluck', 0],
  mist: ['r.......', 'x.......', 'k...t...', 'string', 0],
  chase: ['rfrfrfro', '...x..x.', 'k.khskth', 'string', 0],
  rocket: ['r.o.rffo', '15375735', 'khsHkhsh', 'pluck', 0],
  slow: ['r.....f.', 'x.......', 'k...h...', 'string', 0],
  lullaby: ['r.......', '..5..37.', '........', 'harp', 0.06],
  swing: ['r..fo.f.', '..x..x..', '.ht.h.tH', 'keys', 0.21],
  royal: ['r.orf.o.', 'x..x.x..', 'k.hks.ht', 'horn', 0],
  sprint: ['rfrf.oro', 'x..x..x.', 'khs.kksh', 'lead', 0.03],
};
const chord = {
  C: [36, 55, 60, 64, 67],
  CM: [36, 55, 59, 64, 67],
  C6: [36, 55, 57, 60, 64],
  Dm: [38, 53, 57, 60, 62],
  D7: [38, 54, 57, 60, 62],
  Em: [40, 55, 59, 62, 64],
  E7: [40, 56, 59, 62, 64],
  F: [41, 57, 60, 65, 69],
  FM: [41, 57, 60, 64, 67],
  G: [43, 55, 59, 62, 67],
  G6: [43, 55, 59, 62, 64],
  G7: [43, 55, 59, 62, 65],
  Am: [45, 57, 60, 64, 67],
  A7: [45, 55, 57, 61, 64],
  Bdim: [35, 53, 57, 59, 62],
};
const pitch = {
  C: 60,
  D: 62,
  E: 64,
  F: 65,
  X: 66,
  G: 67,
  Z: 68,
  A: 69,
  V: 70,
  B: 71,
  c: 72,
  d: 74,
  e: 76,
  f: 77,
  g: 79,
};
export const hz = (n) => 440 * 2 ** ((n - 69) / 12);

export function score(id) {
  const [, bpm, key, style, lead, sequence, melody] = sheets[id];
  const [bass, comp, kit, color, shuffle] = grooves[style];
  const changes = sequence.split(' ');
  const lines = melody.split(' ');
  const bar = bass.length;
  const step = 30 / bpm;
  // Dynamic articulation: a held wind note swells, while a plucked note
  // has its own decay. Strike a string just before the high voice answers.
  function play(i, { tone, noise }) {
    const b = Math.floor(i / bar) % 8;
    const j = i % bar;
    const echo = Math.floor(i / (8 * bar)) % 2;
    const x = chord[changes[b]];
    const start = j % 2 ? shuffle * step : 0;
    const hit = (m, timbre, duration, vol, side = 0, delay = 0) => {
      const f = hz(m + key);
      tone(start + delay, f, duration, vol, side, f, timbre);
    };
    if (bass[j] !== '.') {
      const low = bass[j] === 'r';
      const n = x[0] + (low ? 0 : bass[j] === 'o' ? 12 : 7);
      const length = (j === 0 && bass[2] === '.' ? 3.8 : 1.6) * step;
      hit(n, 'low', length, low ? 0.077 : 0.049);
    }
    const c = comp[j];
    if (c === 'x') {
      const pad = color === 'string';
      const length = pad ? step * (style === 'grand' ? 5 : 7.5) : step * 1.75;
      for (let v = 1; v <= 4; v++) {
        hit(x[v], color, length, pad ? 0.017 : 0.022, v < 3 ? -1 : 1, (v - 1) * (pad ? 0.021 : 0.008));
      }
    } else if (c !== '.') {
      const v = (Number(c) + 1) / 2;
      hit(x[v] + (echo && v === 1 ? 12 : 0), color, step * 2.5, 0.032, (j + b) % 2 ? -1 : 1);
    }
    const line = lines[b];
    const m = pitch[line[j]];
    if (m) {
      let d = 1;
      while (line[j + d] === '-') d++;
      const length = (d * 0.94 + 0.34) * step;
      hit(m, lead, length, j === 0 ? 0.076 : 0.067);
      // An answer moves to the opposite side on the second pass.
      if ((echo && d > 1) || (style === 'royal' && !j))
        hit(m + (m > 71 ? -12 : 12), 'box', step * 2.6, 0.023, b % 2 ? -1 : 1, step * 0.54);
    }
    // The long freeze starts after a deliberate complete cut. A harp
    // glissando opens under the brass on the first frame of light.
    if (id === 'freeze') {
      if (!j && (!b || b === 4)) {
        noise(0, 5160, 1.52, 0.098, 1, 0.82, 0.187, 7380);
        hit(x[0] - 12, 'low', step * 5, 0.087);
      }
      if (b % 2 === 0 && j < 6) {
        hit(x[(j % 4) + 1] + (j < 4 ? 0 : 12), 'harp', step * 2.8, 0.047, j % 2 ? 1 : -1);
        hit(x[((j + 1) % 4) + 1] + (j < 3 ? 0 : 12), 'box', step * 2.6, 0.027, j % 2 ? -1 : 1, 0.5 * step);
      }
    }
    const a = start;
    switch (kit[j]) {
      case 'k':
        tone(a, 153, 0.205, j === 0 ? 0.104 : 0.078, 0, 44, 'low');
        noise(a, 2780, 0.023, 0.042);
        break;
      case 's':
        noise(a, 1780, 0.178, 0.139, 1);
        noise(a + 0.014, 3900, 0.156, 0.057, -1);
        tone(a, 248, 0.124, 0.05, 0, 140);
        break;
      case 'h':
      case 'H':
        noise(a, 7750, kit[j] === 'H' ? 0.184 : 0.056, j % 2 ? 0.046 : 0.033, -1, 0.69);
        break;
      case 't':
        noise(a, 4120, 0.037, 0.064, 1);
        tone(a, 721, 0.041, 0.031, 1, 542, 'pluck');
        break;
    }
    if (j === bar - 1 && b === 7 && kit.includes('s')) {
      noise(a + step * 0.55, 2980, 0.115, 0.106, 1);
      tone(a + step * 0.57, 204, 0.156, 0.065, 0, 84, 'low');
    }
    if (!j && !(b % 4) && ['rocket', 'royal', 'sprint', 'grand'].includes(style)) {
      noise(0, 6740, 1.25, 0.084, 1, 0.55, 0.014, 4470);
      tone(0, 151, 0.87, 0.068, 0, 46);
    }
  }
  return { step, play, bars: lines, width: bar };
}
