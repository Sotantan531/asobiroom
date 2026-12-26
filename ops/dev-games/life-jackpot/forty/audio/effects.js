import { cues, soundtrack } from '../../foley.js';
import { hz } from './score.js';

// The old diary foley survives. Its cue positions used to be measured from
// a projector beat. Rebase to the actual first transient for live cut-ins.
const archive = cues.flat();
const labels = [
  '貯金箱 食器 ブランコ 潮騒 ピアノ',
  'つまずき 小走り 積み木 本の一枚 目覚まし時計',
  'テント 全力疾走 挨拶 たこあげ 流れ星',
  '紙飛行機 包み紙 ボール 発表会 表彰台',
  '答案用紙 散歩 花束 拍手 手紙',
  '消しゴム 短距離走 ロボット 対話の弦 号外',
  '山歩き 夜の足音 波打ち際 肩をたたく 郵便',
  '街の雑踏 呼びかけ コーヒー 撮影スタジオ 研究室',
  '旅立ち ペン サイン 面接 着信',
  '設計図 通勤列車 出版 舞台 招待状',
  '大海原 喫茶店 コンピューター 駅 宇宙遊泳',
  'そよ風 速い脈拍 返事 扉の向こうへ スポットライト',
]
  .join(' ')
  .split(' ');

export const soundList = {
  ...Object.fromEntries(['左', '中央', '右'].map((name, i) => ['tick' + i, name + '列の爪'])),
  ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => ['land' + i, '能力停止・' + (i + 1) + '音目'])),
  glint: '金の軌跡',
  jewel: '虹の結晶',
  collect: '六能力の集計',
  jackpot: '大成長',
  fever: 'フィーバー点火',
  ignite: '始動・低音キック',
  switch: '停止・ゲート',
  ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => ['charge' + (i + 1), 'チャージ 第' + (i + 1) + '段階'])),
  unleash: 'チャージ解放',
  vacuum: '最終リール・吸い込み',
  lastPulse: '最終リール・残響',
  ratchet: '逆転する時計の歯',
  prismBrake: '虹のロック',
  limitBreak: '限界突破・六連撃',
  goldChain: '金の連鎖',
  lever: 'ばねの反動',
  leverGold: '黄金スイッチ',
  start: 'リール始動',
  longStart: '始動遅れ',
  spin: 'リール回転',
  stop0: '左停止',
  stop1: '中停止',
  stop2: '右停止',
  stopSpecial: '特殊停止',
  stopAll: '同時停止',
  button: 'ボタン押下',
  push: '大型プッシュ',
  select: '進路決定',
  back: '戻る',
  begin: '人生開始',
  match: '図柄成立',
  small: '小役',
  chance: 'チャンス',
  omen: '予告音',
  confirm: '確定音',
  premium: '虹の祝福',
  freeze: '時間凍結',
  reverse: 'リール逆転',
  bonus: '上乗せ',
  count: '数字送り',
  multiply: '倍率',
  promote: '昇格',
  revive: '復活',
  crack: 'ひび',
  glass: 'ガラス破砕',
  metal: '鋼の衝突',
  impact: '低音衝撃',
  heart: '心臓の一拍',
  cheer: '歓声',
  rank: 'ランク発表',
  cut: '斜め斬り',
  fail: '暗転前の落下',
  success: '成功',
  flash: '発光',
  knock: 'ノック',
  shock: '衝撃波',
  rewind: '巻き戻し',
  gate: '黄金の門',
  rush: '突入',
  extend: '継続',
  end: '集計',
  perfect: '目押し成功',
  skip: '早送り',
  memory: '思い出',
  countdown: 'カウントダウン',
  light: '頭上の光',
  noise: '映像の乱れ',
  thunder: '雷鳴',
  rain: '雨粒',
  fire: '炎上',
  wind: '横風',
  spark: '火花',
  shard: '結晶の雨',
  ink: '筆の一閃',
  wings: '羽ばたき',
  aura: '覚醒の波動',
  blade: '抜刀',
  echo: '遠い合図',
  omenRise: '前兆の高まり',
  blink: '隠しランプ',
  veil: '幕を上げる',
  arrow: '矢のうなり',
  flashback: '記憶の断片',
  protect: '守りの鐘',
  giftbox: '贈り物',
  focus: '集中線',
  jump: '跳躍',
  breakthrough: '限界突破',
  unlock: '鍵が開く',
  achievement: '実績達成',
  book: '図鑑を開く',
  restart: '新しい朝',
  birth: '誕生',
  wedding: '誓いの鐘',
  pet: '猫の鳴き声',
  rocket: 'ロケット発射',
  camera: 'シャッター',
  graduation: '卒業',
  phone: 'スマホの通知',
  startup: '電源投入',
  ...Object.fromEntries(archive.map((key, i) => [key, labels[i]])),
};

function archived(at, { tone, noise }) {
  const pool = [];
  soundtrack(Math.floor(at / 5), at % 5, {
    note: (t, ...v) => pool.push([t, tone, v]),
    noise: (t, ...v) => pool.push([t, noise, v]),
  });
  const first = Math.min(...pool.map((row) => row[0]));
  for (const [t, fn, v] of pool) fn((t - first) * 0.38, ...v);
}

// Durations, offsets, filter sweeps and transients in seconds. All panning
// folds back to mono on a phone. Metallic partials are not harmonically locked.
export function effect(id, sink) {
  const old = archive.indexOf(id);
  if (old >= 0) return archived(old, sink);
  const { tone, noise } = sink;
  const impact = (t = 0, size = 1, p = 0) => {
    tone(t, 171, 0.48, 0.215 * size, p, 34, 'low');
    tone(t + 0.012, 83, 0.91, 0.093 * size, p, 37);
    noise(t, 550, 0.33, 0.19 * size, p, 0.8, 0.005, 122);
    noise(t, 3711, 0.062, 0.109 * size, p);
  };
  const plate = (t = 0, h = 362, vol = 0.085, p = 0, d = 0.8) => {
    noise(t, 2180, 0.074, 0.13, p, 0.98);
    for (const [i, r] of [1, 1.58, 2.68, 3.73, 5.66, 7.36].entries()) {
      tone(t, h * r, d / (1 + i * 0.45), vol / (1 + i * 0.52), p, h * r * 0.996, 'sine', 0.001);
    }
  };
  const joy = (notes, delta = 0.073, start = 0, kind = 'box', dur = 0.57, amp = 0.08) => {
    notes.forEach((n, i) => {
      if (n) tone(start + i * delta, hz(n), dur, amp, i % 2 ? -1 : 1, hz(n), kind);
    });
  };
  const spring = (t, f, a = 0.081, p = 0) => {
    tone(t, f, 0.073, a, p, f * 0.61, 'low');
    noise(t, 1730, 0.059, a * 1.36, p);
    tone(t + 0.032, f * 2.16, 0.085, a * 0.42, p, f * 1.89, 'pluck');
    noise(t + 0.037, 3783, 0.019, a * 0.9, p);
  };
  const rush = (t, d, p, q = 1) => {
    noise(t, 230, d, 0.22, p, 0.84, d * 0.25, 2530 * q);
    tone(t, 121, d, 0.054, p, 602 * q, 'triangle', d * 0.2);
    noise(t + d * 0.17, 811, d * 0.67, 0.239, -p, 1.27, d * 0.06, 7148);
  };
  const light = (t = 0, p = 0) => {
    for (const [i, f] of [1175, 1760, 2349].entries()) {
      tone(t + i * 0.049, f, 0.632, 0.049 - i * 0.009, p);
    }
  };
  const hammer = (t, p = 0) => {
    spring(t, 420, 0.138, p);
    tone(t + 0.01, 185, 0.178, 0.169, p, 92, 'low');
    noise(t + 0.012, 820, 0.102, 0.206, p);
    tone(t + 0.026, 732, 0.133, 0.038, p, 609);
    noise(t + 0.066, 3195, 0.046, 0.092, p);
  };
  const heartbeat = (t = 0) => {
    tone(t, 113, 0.251, 0.2, 0, 52, 'low', 0.011);
    noise(t, 216, 0.207, 0.164, 0, 0.82, 0.017, 92);
    tone(t + 0.181, 138, 0.179, 0.145, 0, 60, 'low', 0.012);
    noise(t + 0.173, 326, 0.111, 0.159);
  };
  const chips = (t, f = 0.9) => {
    for (let i = 0; i < 17; i++) {
      const h = f * (1210 + ((i * 1581) % 3476));
      const a = t + i * i * 0.00167;
      tone(a, h, 0.052 + (i % 3) * 0.044, 0.038, i % 2 ? 1 : -1, h * 0.94);
      noise(a, h * 1.4, 0.068, 0.058, i % 2 ? -1 : 1, 1.9);
    }
  };
  const handle = () => {
    spring(0, 214, 0.19, -1);
    noise(0.032, 822, 0.103, 0.15, 0, 1, 0.008, 1872);
    plate(0.085, 258, 0.067, 0, 0.21);
    tone(0.086, 93, 0.209, 0.118, 1, 45, 'low');
    spring(0.117, 521, 0.092, 1);
  };
  if (/^tick[0-2]$/.test(id)) {
    const k = +id.at(-1);
    spring(0, 390 + 43 * k, 0.093, k - 1);
    tone(0.008, 140, 0.083, 0.11, k - 1, 81, 'low');
    return;
  }
  if (/^land[0-5]$/.test(id)) {
    const n = +id.at(-1),
      f = hz([60, 64, 67, 71, 74, 79][n]);
    const p = (n % 3) - 1;
    tone(0, f * 2, 0.058, 0.049, p, f, 'sawtooth', 0.001);
    tone(0, f * 0.5, 0.168, 0.086, p, f * 0.5, 'felt');
    tone(0.004, f, 0.26, 0.089, p, f, 'keys');
    tone(0.01, f * 2.005, 0.116, 0.031, p, f * 2, 'sine');
    noise(0, 2300 + n * 310, 0.037, 0.065, p, 0.83);
    return;
  }
  // Tuned FM-like transients, gated sweeps and a short sub kick. Each step
  // is triggered by the cabinet clock, so releasing a hold leaves no queued riser.
  const kick = (t, a = 1) => {
    tone(t, 218, 0.226, 0.25 * a, 0, 47, 'sine', 0.001);
    tone(t + 0.008, 104, 0.165, 0.116 * a, 0, 52, 'triangle', 0.003);
    noise(t, 5600, 0.031, 0.096 * a, 0, 0.67, 0.001, 1020);
  };
  if (/^charge[1-6]$/.test(id)) {
    const n = +id.at(-1),
      p = n % 2 ? -1 : 1;
    const f = [0, 196, 247, 330, 440, 587, 784][n];
    tone(0, f, 0.176, 0.063, p, f * 1.012, 'sawtooth', 0.006);
    tone(0.005, f * 0.5, 0.19, 0.085, 0, f * 0.5, 'triangle');
    tone(0.04, f * 1.499, 0.119, 0.058, -p, f * 1.504, 'sine');
    noise(0, 580 + n * 375, 0.19, 0.087, p, 1.86, 0.05, 1300 + n * 690);
    if (n === 6) {
      kick(0.03, 0.58);
      light(0.09, 0);
    }
    return;
  }
  switch (id) {
    case 'ratchet':
      for (let i = 0; i < 7; i++) {
        const t = 0.045 * i + 0.009 * i * i;
        const f = 1760 * Math.pow(0.81, i);
        tone(t, f, 0.051, 0.063, i % 2 ? 1 : -1, f * 0.54, 'triangle', 0.001);
        noise(t, 3050, 0.042, 0.09, 0, 1.63, 0.001, 711);
      }
      break;
    case 'prismBrake':
      kick(0, 0.77);
      noise(0.015, 5850, 0.214, 0.11, 0, 0.71, 0.002, 520);
      for (let i = 0; i < 3; i++) {
        const f = 390 * (i + 1);
        tone(0.028 + i * 0.076, f, 0.26, 0.047, i - 1, f * 1.96, 'sawtooth');
        tone(0.11 + i * 0.076, f * 2, 0.239, 0.042, 1 - i, f * 2, 'sine');
      }
      break;
    case 'limitBreak':
      kick(0, 0.92);
      kick(0.38, 0.72);
      for (let i = 0; i < 6; i++) {
        const t = 0.05 + i * 0.086,
          p = i % 2 ? -1 : 1;
        const f = [262, 392, 524, 784, 1048, 1568][i];
        tone(t, f * 2, 0.138, 0.081, p, f, 'sawtooth', 0.001);
        tone(t + 0.027, f, 0.21, 0.074, -p, f * 1.007, 'sine');
        noise(t, 5100, 0.037, 0.064, p, 1.8, 0.001, 2060);
      }
      tone(0.48, 131, 0.37, 0.092, 0, 65, 'low');
      light(0.54, 0);
      break;
    case 'goldChain':
      tone(0, 690, 0.151, 0.061, -1, 1397, 'triangle');
      tone(0.06, 1397, 0.28, 0.047, 1, 2794, 'sine');
      noise(0.01, 1611, 0.18, 0.052, 0, 2, 0.005, 7320);
      break;
    case 'ignite':
      kick(0);
      spring(0.015, 306, 0.088, 0);
      for (const j of [0, 1, 2]) {
        tone(0.064 * j, 95 * Math.pow(1.52, j), 0.129, 0.058, j - 1, 457 * Math.pow(1.29, j), 'sawtooth');
        noise(0.062 * j, 670, 0.146, 0.096, j - 1, 1.32, 0.01, 4880);
      }
      break;
    case 'switch':
      kick(0, 0.66);
      tone(0.007, 871, 0.106, 0.08, 0, 182, 'triangle');
      break;
    case 'unleash':
      noise(0, 721, 0.274, 0.21, 0, 1.3, 0.019, 7188);
      kick(0.086);
      for (let i = 0; i < 4; i++) {
        const side = i % 2 ? 1 : -1;
        tone(0.082 + i * 0.064, 921 * Math.pow(1.33, i), 0.228, 0.062 - i * 0.008, side, 94 + i * 90, 'triangle');
        noise(0.096 + i * 0.064, 5850, 0.072, 0.122, side, 1, 0.002, 813);
      }
      tone(0.115, 67, 0.54, 0.104, 0, 46, 'low');
      break;
    case 'lastPulse':
      kick(0, 0.48);
      tone(0.013, 430, 0.205, 0.069, 0, 132, 'sine');
      break;
    case 'vacuum':
      kick(0, 0.61);
      kick(0.175, 0.37);
      noise(0.13, 211, 0.753, 0.137, 0, 1.51, 0.31, 5730);
      tone(0.091, 126, 0.73, 0.049, -1, 1511, 'triangle', 0.26);
      tone(0.105, 126, 0.745, 0.037, 1, 1537, 'sine', 0.28);
      break;
    case 'glint':
      tone(0, 1397, 0.209, 0.037, -1);
      tone(0.063, 2093, 0.27, 0.042, 1);
      break;
    case 'jewel':
      joy([83, 90, 95], 0.046, 0, 'harp', 0.45, 0.052);
      noise(0.063, 3200, 0.25, 0.068, 1, 0.56, 0.033, 6700);
      break;
    case 'collect':
      tone(0, 158, 0.19, 0.153, 0, 61, 'low');
      joy([60, 67, 76], 0.025, 0, 'felt', 0.35, 0.064);
      break;
    case 'jackpot':
      kick(0);
      kick(0.223, 0.62);
      impact(0, 0.49);
      tone(0.15, 98, 0.26, 0.049, 1, 196, 'sawtooth');
      joy([67, 74, 79, 83, 86], 0.039, 0.026, 'keys', 0.62, 0.07);
      light(0.25, 1);
      break;
    case 'fever':
      rush(0, 0.32, -1);
      joy([62, 69, 76, 81, 86], 0.06, 0.017, 'pluck', 0.5, 0.076);
      plate(0.31, 385, 0.043, 1, 0.48);
      break;
    case 'lever':
      handle();
      break;
    case 'leverGold':
      handle();
      joy([66, 73, 78, 81], 0.051, 0.079, 'harp');
      light(0.19, 1);
      break;
    case 'start':
      noise(0, 320, 0.31, 0.143, 0, 0.62, 0.018, 2151);
      for (const i of [0, 1, 2]) {
        tone(0.041 * i, 106 + i * 4, 0.217, 0.057, i - 1, 239 + i * 16, 'low', 0.024);
        spring(0.039 * i, 290 + i * 30, 0.06, i - 1);
      }
      break;
    case 'longStart':
      tone(0, 89, 0.72, 0.105, 0, 91, 'low', 0.13);
      noise(0, 271, 0.7, 0.178, 0, 0.78, 0.11, 853);
      for (let i = 0; i < 9; i++) spring(0.44 - (9 - i) ** 2 * 0.0054, 271 + i * 21, 0.052, (i % 3) - 1);
      rush(0.398, 0.37, -1);
      break;
    case 'stop0':
      hammer(0, -1);
      tone(0.023, 196, 0.241, 0.093, -1, 196, 'pluck');
      break;
    case 'stop1':
      hammer(0);
      tone(0.019, 294, 0.212, 0.085, 1, 294, 'felt');
      noise(0.043, 1551, 0.089, 0.071, -1);
      break;
    case 'stop2':
      hammer(0, 1);
      tone(0.017, 392, 0.235, 0.076, 1, 392, 'keys');
      tone(0.047, 586, 0.199, 0.053, -1);
      break;
    case 'stopSpecial':
      hammer(0);
      plate(0.03, 541, 0.069, 1);
      tone(0.059, 1127, 0.25, 0.057, -1, 1724);
      break;
    case 'stopAll':
      impact(0, 0.72);
      for (const i of [0, 1, 2]) spring(i * 0.014, 667 - i * 158, 0.087, i - 1);
      plate(0.057, 236, 0.064, 0, 0.419);
      break;
    case 'button':
      spring(0, 548, 0.092);
      break;
    case 'push':
      spring(0, 326, 0.133);
      noise(0.011, 530, 0.134, 0.25);
      impact(0.039, 0.77);
      plate(0.086, 483, 0.064);
      break;
    case 'select':
      joy([71, 78], 0.053, 0, 'pluck', 0.184, 0.093);
      break;
    case 'back':
      tone(0, 737, 0.187, 0.088, 0, 320, 'felt');
      break;
    case 'begin':
      joy([62, 69, 74, 78, 81], 0.069, 0, 'harp');
      joy([50, 57, 66], 0.011, 0.26, 'horn', 0.668, 0.054);
      break;
    case 'match':
      joy([74, 81, 86], 0.061, 0, 'keys');
      plate(0.12, 294, 0.044, 0, 0.25);
      break;
    case 'small':
      joy([76, 83], 0.082, 0, 'box', 0.407);
      break;
    case 'chance':
      rush(0, 0.172, -1);
      joy([64, 71, 76, 79], 0.068, 0.093, 'keys');
      break;
    case 'omen':
      tone(0, 363, 0.617, 0.063, -1, 356, 'flute');
      tone(0.091, 548, 0.593, 0.053, 1, 574, 'flute');
      tone(0.2, 1171, 0.327, 0.061, -1);
      break;
    case 'confirm':
      plate(0, 440, 0.061);
      joy([69, 76, 81, 85, 88], 0.058, 0.034, 'box', 0.765, 0.078);
      joy([45, 57, 64, 73], 0.023, 0.26, 'horn', 0.82, 0.05);
      break;
    case 'premium':
      rush(0, 0.329, 1);
      impact(0.221, 0.61);
      joy([54, 61, 66, 70, 73, 78, 82, 85, 89, 90], 0.052, 0.079, 'harp', 0.74);
      joy([42, 54, 61, 70], 0.014, 0.49, 'string', 1.36, 0.061);
      light(0.65, -1);
      light(0.83, 1);
      break;
    case 'freeze':
      noise(0, 6172, 0.197, 0.17, -1, 1.42, 0.002, 372);
      tone(0, 1152, 0.387, 0.063, 1, 86, 'triangle');
      tone(0.036, 298, 0.417, 0.106, -1, 35, 'low');
      spring(0.185, 651, 0.071);
      break;
    case 'reverse':
      for (let i = 0; i < 8; i++) {
        const f = 132 + 47 * i,
          t = 0.051 * i;
        noise(t, 570 + i * 247, 0.106, 0.092, i < 4 ? -1 : 1);
        tone(t, f, 0.156, 0.059, i < 4 ? -1 : 1, f * 1.7, 'pluck', 0.024);
      }
      rush(0.144, 0.406, 1);
      break;
    case 'bonus':
      plate(0, 325, 0.059, 0, 0.29);
      joy([60, 64, 69, 72, 76], 0.048, 0.034, 'box');
      break;
    case 'count':
      noise(0, 4278, 0.023, 0.121);
      tone(0, 922, 0.051, 0.086, 0, 1248);
      break;
    case 'multiply':
      joy([62, 69, 74, 0, 66, 73, 78, 85], 0.053, 0, 'pluck', 0.44);
      plate(0.37, 297, 0.05);
      break;
    case 'promote':
      rush(0, 0.207, -1, 0.66);
      joy([55, 62, 67, 71, 0, 60, 67, 72, 76, 84], 0.065, 0.052, 'horn', 0.345, 0.076);
      light(0.647);
      break;
    case 'revive':
      heartbeat();
      impact(0.283, 0.92);
      joy([50, 57, 62, 65, 69, 74, 78], 0.067, 0.256, 'reed', 0.526);
      chips(0.57);
      break;
    case 'crack':
      for (const [i, f] of [3477, 2124, 4331].entries()) {
        const t = i * i * 0.051;
        noise(t, f, 0.117, 0.218, i - 1, 1.54);
        tone(t, f * 0.57, 0.12, 0.054, i - 1, f * 0.119);
      }
      break;
    case 'glass':
      noise(0, 4537, 0.474, 0.305, 0, 0.55);
      plate(0, 928, 0.067, 1, 0.18);
      chips(0.031);
      break;
    case 'metal':
      plate();
      impact(0, 0.57);
      break;
    case 'impact':
      impact();
      break;
    case 'heart':
      heartbeat();
      break;
    case 'cheer':
      for (const p of [-1, 1]) {
        noise(0, 465, 1.27, 0.21, p, 0.84, 0.177, 981);
        noise(0.093, 1243, 1.18, 0.118, p, 1.27, 0.213, 1881);
        for (let i = 0; i < 8; i++) {
          const start = i * 0.043;
          const h = 332 + ((i * 93 + p * 46) % 270);
          tone(start, h, 0.58, 0.018, p, h * 1.63, 'flute', 0.157);
          noise(start + 0.22, 1715 + 173 * i, 0.078, 0.074, p, 0.71);
        }
      }
      break;
    case 'rank':
      for (let i = 0; i < 8; i++) noise(0.043 * i, 1341 + i * 132, 0.122, 0.154, i % 2 ? -1 : 1);
      impact(0.307, 0.67);
      joy([62, 69, 74, 78, 81], 0.032, 0.326, 'horn', 0.817, 0.071);
      break;
    case 'cut':
      rush(0, 0.174, -1);
      plate(0.084, 732, 0.067, 1, 0.377);
      break;
    case 'fail':
      tone(0, 263, 0.487, 0.084, -1, 143, 'low');
      tone(0.107, 222, 0.53, 0.087, 1, 81, 'triangle');
      noise(0.187, 701, 0.58, 0.099, 0, 1.35, 0.041, 134);
      break;
    case 'success':
      joy([67, 71, 74, 79], 0.081, 0, 'felt');
      joy([55, 62], 0.018, 0.225, 'harp');
      break;
    case 'flash':
      noise(0, 7366, 0.297, 0.133, 0, 0.74, 0.002, 2310);
      tone(0.016, 2021, 0.451, 0.041, 0, 2004);
      break;
    case 'knock':
      for (const t of [0, 0.169, 0.457]) {
        tone(t, 202, 0.115, 0.143, 1, 141, 'low');
        noise(t, 732, 0.113, 0.169, 1);
      }
      break;
    case 'shock':
      impact(0, 0.87);
      for (const p of [-1, 1]) noise(0.037, 173, 0.64, 0.229, p, 0.88, 0.09, 2500);
      tone(0.015, 47, 0.64, 0.115, 0, 163);
      break;
    case 'rewind':
      for (let i = 0; i < 13; i++) {
        const t = i * 0.047 + i * i * 0.0018;
        const f = 971 - i * 63;
        tone(t, f, 0.181, 0.066, (i % 3) - 1, f * 0.53, 'keys', 0.033);
        noise(t, 1310 + i * 81, 0.087, 0.109, (i % 3) - 1, 1.92, 0.026);
      }
      break;
    case 'gate':
      hammer(0, -1);
      hammer(0.14, 1);
      for (const p of [-1, 1]) {
        noise(0.072, 336, 1.28, 0.215, p, 1.41, 0.135, 1576);
        tone(0.127, 121, 1.113, 0.077, p, p < 0 ? 47 : 56, 'low');
      }
      light(0.63);
      break;
    case 'rush':
      impact(0, 0.84);
      joy([50, 62, 0, 62, 69, 74, 81], 0.073, 0, 'lead', 0.43);
      rush(0.158, 0.396, 1);
      break;
    case 'extend':
      joy([72, 70, 72, 79], 0.057, 0, 'pluck', 0.257);
      joy([55, 60, 64], 0.014, 0.17, 'keys');
      break;
    case 'end':
      joy([74, 69, 66, 64, 0, 62], 0.077, 0, 'harp');
      joy([50, 57, 66], 0.017, 0.378, 'string', 0.73, 0.056);
      break;
    case 'perfect':
      light();
      plate(0, 590, 0.045, -1, 0.262);
      break;
    case 'skip':
      for (const i of [0, 1]) {
        noise(0.061 * i, 1355, 0.119, 0.1, i ? 1 : -1, 0.93, 0.008, 3644);
        tone(0.062 * i, 836, 0.085, 0.038, i ? 1 : -1, 1536);
      }
      break;
    case 'memory':
      joy([79, 74, 83, 91], 0.168, 0, 'box', 0.924, 0.059);
      noise(0, 987, 0.854, 0.077, 1, 0.8, 0.148);
      break;
    case 'countdown':
      for (let i = 0; i < 3; i++) {
        tone(i * 0.276, 625, 0.173, 0.081, 0, 625, 'pluck');
        noise(i * 0.276, 982, 0.089, 0.086);
      }
      tone(0.838, 1250, 0.279, 0.083);
      break;
    case 'light':
      light(0.083, -1);
      joy([69, 76, 81], 0.046, 0, 'flute', 0.832, 0.041);
      break;
    case 'noise':
      for (let i = 0; i < 11; i += 1) {
        noise(i * 0.033, 352 + ((i * 1739) % 6717), 0.047, 0.087, i % 2 ? -1 : 1, 0.41);
      }
      break;
    case 'thunder':
      noise(0, 2807, 0.165, 0.165, 1);
      noise(0.038, 567, 1.65, 0.35, -1, 0.86, 0.034, 74);
      noise(0.17, 281, 1.37, 0.237, 1, 0.72, 0.18, 57);
      tone(0.013, 87, 1.64, 0.126, 0, 28, 'low');
      break;
    case 'rain':
      noise(0, 2670, 1.47, 0.119, -1, 0.5, 0.135);
      for (let i = 0; i < 20; i++) {
        const drop = 850 + ((3751 * i) % 3967);
        tone(i * 0.043, drop, 0.043, 0.025, (i % 3) - 1, drop * 1.8);
      }
      break;
    case 'fire':
      for (const p of [-1, 1]) {
        noise(0, 224, 0.761, 0.331, p, 0.57, 0.128, 667);
        for (let i = 0; i < 11; i++) noise(0.014 + i * 0.054 + p * 0.011, 821 + i * 266, 0.049, 0.091, p, 1.24);
      }
      break;
    case 'wind':
      noise(0, 422, 1.187, 0.144, -1, 1.265, 0.224, 1726);
      noise(0.169, 1561, 1.137, 0.161, 1, 1.46, 0.248, 372);
      break;
    case 'spark':
      chips(0, 1.26);
      break;
    case 'shard':
      for (let i = 0; i < 8; i++) plate(i * 0.076, 1423 - ((i * 137) % 487), 0.024, (i % 3) - 1, 0.071 + 0.033 * i);
      break;
    case 'ink':
      noise(0, 1822, 0.163, 0.173, -1, 0.72, 0.02, 166);
      noise(0.105, 782, 0.183, 0.24, 1, 1.25, 0.031, 2131);
      noise(0.233, 1226, 0.087, 0.153, 1);
      break;
    case 'wings':
      for (const t of [0, 0.214, 0.486]) {
        noise(t, 278, 0.273, 0.189, -1, 0.8, 0.043, 1111);
        noise(t + 0.109, 825, 0.211, 0.128, 1, 0.91, 0.043, 375);
      }
      break;
    case 'aura':
      for (const [i, n] of [45, 52, 57, 64, 72].entries()) {
        tone(i * 0.079, hz(n) / 2, 0.914, 0.061, i % 2 ? -1 : 1, hz(n), 'string', 0.163);
      }
      noise(0.236, 321, 1.014, 0.174, 0, 0.75, 0.142, 3376);
      break;
    case 'blade':
      noise(0, 2133, 0.358, 0.158, 1, 1.27, 0.078, 7511);
      tone(0.054, 1340, 0.637, 0.049, 1, 1875);
      plate(0.184, 615, 0.039, -1, 0.238);
      break;
    case 'echo':
      for (const [i, v] of [0.116, 0.068, 0.026].entries()) {
        tone(0.26 * i, 782, 0.416, v, i - 1, 775, 'flute');
        noise(0.26 * i, 3462, 0.083, v * 0.7, i - 1);
      }
      break;
    case 'omenRise':
      for (let i = 0; i < 4; i++) {
        tone(i * 0.134, 86, 0.534, 0.074, (i % 3) - 1, 136 + i * 101, 'reed', 0.102);
      }
      break;
    case 'blink':
      spring(0, 692, 0.073, 1);
      tone(0.014, 1478, 0.195, 0.047, 1);
      break;
    case 'veil':
      noise(0, 339, 0.473, 0.144, 0, 0.84, 0.024, 1112);
      for (let i = 0; i < 8; i++) spring(i * 0.043, 246 - i * 7, 0.032, i > 4 ? 1 : -1);
      break;
    case 'arrow':
      tone(0, 2231, 0.284, 0.049, -1, 213);
      noise(0.017, 3589, 0.243, 0.141, 1, 1.25, 0.049, 312);
      spring(0.188, 218, 0.107, 1);
      break;
    case 'flashback':
      joy([84, 0, 79, 76, 0, 79], 0.083, 0, 'felt', 0.38);
      for (const t of [0, 0.29, 0.474]) noise(t, 3533, 0.155, 0.086, 1, 0.58, 0.036, 412);
      break;
    case 'protect':
      plate(0, 267, 0.064, -1, 1.378);
      plate(0.352, 394, 0.043, 1, 1.07);
      break;
    case 'giftbox':
      spring(0, 187, 0.122);
      noise(0.064, 2166, 0.207, 0.139);
      joy([62, 74, 78, 86], 0.046, 0.13, 'box');
      break;
    case 'focus':
      for (const p of [-1, 1]) tone(0, 530 + p * 228, 0.367, 0.065, p, 742, 'triangle', 0.079);
      spring(0.237, 811, 0.081);
      break;
    case 'jump':
      tone(0, 113, 0.325, 0.103, -1, 831, 'pluck', 0.043);
      noise(0, 846, 0.212, 0.082);
      break;
    case 'breakthrough':
      impact(0, 0.65);
      chips(0.053, 0.81);
      joy([57, 69, 76, 81, 85], 0.084, 0.113, 'lead', 0.467);
      break;
    case 'unlock':
      spring(0, 452, 0.121);
      noise(0.023, 563, 0.177, 0.215, 0, 0.93, 0.038, 3177);
      spring(0.124, 728, 0.116);
      plate(0.167, 716, 0.049, 1, 0.471);
      break;
    case 'achievement':
      joy([72, 76, 79, 84, 0, 88], 0.074, 0, 'box');
      joy([60, 67], 0.014, 0.37, 'harp', 0.693);
      break;
    case 'book':
      noise(0, 1357, 0.24, 0.144, -1, 1.48, 0.049, 3671);
      noise(0.091, 2873, 0.236, 0.178, 1, 1.19, 0.032, 984);
      spring(0.215, 145, 0.121);
      break;
    case 'restart':
      for (const i of [0, 1, 2]) {
        tone(i * 0.117, 1318 + i * 38, 0.168, 0.044, 1, 1740 + i * 71, 'flute', 0.014);
      }
      joy([60, 67, 76], 0.14, 0.148, 'felt', 0.64);
      break;
    case 'birth':
      joy([83, 79, 74, 67], 0.14, 0, 'box', 0.73, 0.054);
      joy([55, 62, 74], 0.043, 0.18, 'string', 1.14, 0.041);
      break;
    case 'wedding':
      for (const [i, h] of [329, 494, 415].entries()) {
        plate(0.286 * i, h, 0.057, i - 1, 1.518);
        tone(0.286 * i, h * 0.5, 0.987, 0.054, i - 1, h * 0.5, 'horn');
      }
      break;
    case 'pet':
      tone(0, 515, 0.253, 0.108, -1, 852, 'reed', 0.054);
      tone(0.17, 826, 0.327, 0.096, 0, 414, 'reed', 0.041);
      noise(0.34, 1676, 0.153, 0.062);
      break;
    case 'rocket':
      for (const p of [-1, 1]) {
        noise(0, 166, 1.39, 0.321, p, 0.59, 0.258, 1412);
        tone(0.021, 63, 1.25, 0.084, p, 517 + p * 33, 'low', 0.209);
      }
      break;
    case 'camera':
      spring(0, 921, 0.116);
      noise(0.015, 3187, 0.148, 0.214, 0, 0.76);
      spring(0.097, 408, 0.129);
      break;
    case 'graduation':
      joy([62, 66, 64, 57], 0.23, 0, 'felt', 0.89);
      joy([50, 54, 52, 45], 0.23, 0.023, 'box', 0.92, 0.044);
      break;
    case 'phone':
      for (const t of [0, 0.262]) {
        tone(t, 148, 0.149, 0.109, 0, 150, 'low');
        noise(t, 277, 0.123, 0.072);
      }
      joy([79, 86], 0.104, 0.053, 'keys', 0.31);
      break;
    case 'startup':
      spring(0, 312, 0.111);
      tone(0.042, 113, 0.327, 0.083, 0, 518, 'low');
      joy([71, 78, 83], 0.061, 0.146, 'box', 0.444);
      break;
  }
}

// The first matching cue wins. One small sound per cut avoids playing a
// complete scene's worth of accents when several characters return at once.
const places = [
  [/結婚|式場|夫婦|挙式/, 'wedding'],
  [/出産|赤ちゃん|小さな手|お産/, 'birth'],
  [/雑音/, 'noise'],
  [/打席|ゴール|一蹴|球|部活|バスケ|初戦/, 'ball'],
  [/陸上|走|運動会|リレー/, 'sprint'],
  [/全国|優勝|金賞|県大会|決勝/, 'podium'],
  [/表彰|選挙/, 'applause'],
  [/スカウトの電話|恩師からの電話/, 'call'],
  [/電話|連絡|通知/, 'phone'],
  [/時計|眠|早朝/, 'clock'],
  [/屋上|公園|風景|七夕|空の旅/, 'breeze'],
  [/誕生日/, 'giftbox'],
  [/転校|寄り道/, 'walk'],
  [/転倒|つまずき|転んで/, 'stumble'],
  [/社名|社長|独立|配属/, 'city'],
  [/募金|おつかい|買い物|硬貨/, 'coin'],
  [/お弁当|食卓|もやし/, 'table'],
  [/星空|星の降る|流れ星|未来の自分/, 'wishes'],
  [/台風|嵐/, 'thunder'],
  [/雨|水害/, 'rain'],
  [/駅|切符/, 'station'],
  [/注文|集配|郵便/, 'post'],
  [/招待状|推薦状/, 'invitation'],
  [/救急|検診|検査室|病棟|手術|医療/, 'pulse'],
  [/失くさない鍵|防犯/, 'unlock'],
  [/オーディション|対決/, 'heart'],
  [/討論|相談会|同窓会|反抗期/, 'voices'],
  [/ニュース|号外|中継/, 'news'],
  [/筆|原画|連載/, 'ink'],
  [/台本|企画書|設計図/, 'write'],
  [/学年|黒板/, 'erase'],
  [/砂場|補助輪/, 'steps'],
  [/秘密基地|キャンプ/, 'tent'],
  [/音感|バンド|独奏|作曲|音楽|ピアノ/, 'piano'],
  [/合唱|発表会|プレゼン|交響/, 'recital'],
  [/図書|動物園/, 'page'],
  [/猫|ネコ/, 'pet'],
  [/発射|打ち上げ/, 'rocket'],
  [/宇宙|惑星|銀河/, 'orbit'],
  [/空港|旅|海外|飛行/, 'flight'],
  [/実験|研究|発明/, 'lab'],
  [/プログラム|開発|ゲーム|パソコン/, 'code'],
  [/ロボ/, 'robot'],
  [/絵|デザイン|建築/, 'draft'],
  [/本屋|出版|小説|マンガ|漫画|絵本|増刷/, 'publish'],
  [/舞台|ライブ|芸能/, 'stage'],
  [/動画|撮影|配信/, 'camera'],
  [/映画|主演/, 'studio'],
  [/卒業/, 'graduation'],
  [/試験|受験|入試|テスト/, 'paper'],
  [/勉強|教室|学校/, 'page'],
  [/恋|告白|デート/, 'bouquet'],
  [/事業|契約|起業|創業/, 'sign'],
  [/採用|面接/, 'interview'],
  [/内定|手紙|封筒/, 'letter'],
  [/発表/, 'recital'],
  [/列車|電車/, 'train'],
  [/料理|食堂|店|コーヒー/, 'cup'],
  [/山|村|田舎/, 'trail'],
  [/海|魚/, 'shore'],
  [/川|公園/, 'breeze'],
  [/友|出会い|再会/, 'greetings'],
  [/夢/, 'wishes'],
  [/家|自宅/, 'door'],
  [/独立|仕事|会社/, 'city'],
];
const people = {
  friend: 'friends',
  rival: 'run',
  teacher: 'answer',
  partner: 'hello',
  boss: 'call',
  investor: 'invitation',
  parents: 'table',
  guide: 'light',
  future: 'flashback',
};
export function storySound(row) {
  if (row.age === 0) return 'birth';
  // A postponed wedding has no bells, a lost match has no ovation.
  const forTitle = places.find(([pattern]) => pattern.test(row.title));
  const pair = forTitle ?? places.find(([pattern]) => pattern.test(row.text));
  if (row.success === false) {
    const miss = {
      wedding: 'rain',
      birth: 'clock',
      applause: 'steps',
      stage: 'studio',
      podium: 'run',
      bouquet: 'footsteps',
      giftbox: 'gift',
      recital: 'pulse',
      sign: 'paper',
      greetings: 'walk',
      graduation: 'page',
    };
    if (miss[pair?.[1]]) return miss[pair[1]];
  }
  return (
    pair?.[1] ??
    people[row.person] ??
    ['swing', 'gift', 'kite', 'walk', 'plane', 'station', 'draft', 'post', 'ocean'][row.stage - 1]
  );
}
