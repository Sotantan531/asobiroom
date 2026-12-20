// Development version of BASEBALL JACKPOT. Keep training, the three-season
// bonus, batting, scouting and season totals independent from animation time.
import { weights, feverWeights } from '../life-jackpot/catalog.js';
import { boostedTable, random1000 } from '../life-jackpot/rules.js';
import { roll } from '../life-jackpot/spins.js';
export const STAGES = [
  [15, '高校入学'],
  [16, '夏の地方大会'],
  [17, '全国大会への挑戦'],
  [18, 'ドラフト選考'],
  [19, 'プロ・育成リーグ'],
  [20, '一軍定着'],
  [21, '初のレギュラー争い'],
  [22, '前半戦'],
  [23, 'オールスター選考'],
  [24, 'タイトル争い'],
  [25, 'リーグ優勝決定戦'],
  [26, '日本一への挑戦'],
  [27, '海外挑戦'],
  [28, '世界の強豪との対決'],
  [29, 'キャリアの集大成'],
  [30, '最終シーズン'],
];
export const TRAINING = [
  ['打撃フォーム改造', [0, 1], 'ミート・パワー'],
  ['筋力強化キャンプ', [1, 3], 'パワー・肩力'],
  ['走塁特訓', [2, 5], '走力・運'],
  ['守備職人の教え', [3, 4], '肩力・守備'],
  ['バントと小技', [0, 2], 'ミート・走力'],
  ['守備連携の練習', [2, 4], '走力・守備'],
  ['勝負強さを磨く', [0, 5], 'ミート・運'],
  ['長打力に特化', [1, 5], 'パワー・運'],
];
export const MATCHES = {
  2: ['全国大会決勝', 0.78, 19],
  3: ['ドラフト・最終選考', 0.82, 27],
  6: ['一軍レギュラー争い', 0.9, 42],
  9: ['タイトル決定の打席', 0.92, 61],
  10: ['リーグ優勝決定戦', 0.96, 72],
  11: ['日本一決定戦', 1, 78],
  12: ['海外球団の入団試験', 1, 84],
  13: ['世界選手権', 1, 94],
  15: ['ラストゲーム', 1, 108],
};
export function season({ career, index, stats }, random1000) {
  if (index < 4) return null;
  const ab = career.club.startsWith('独立') ? 280 : 420,
    mean = stats[0] / (index + 1),
    power = stats[1] / (index + 1),
    speed = stats[2] / (index + 1),
    luck = stats[5] / (index + 1),
    bat = Math.min(0.385, Math.max(0.16, 0.155 + mean * 0.014 + (random1000() / 1000 - 0.5) * 0.035)),
    hits = Math.round(ab * bat),
    hr = Math.min(hits, Math.max(0, Math.round(power * 3.2 - 6 + (random1000() / 1000) * 5))),
    sb = Math.max(0, Math.round(speed * 3 - 6 + luck * 0.5));
  career.ab += ab;
  career.hits += hits;
  career.hr += hr;
  career.sb += sb;
  return { ab, hits, hr, sb, avg: (hits / ab).toFixed(3) };
}

export const skill = ['ミート', 'パワー', '走力', '肩力', '守備', '運'];
export function drills(rng = random1000) {
  const pool = TRAINING.map((_, i) => i);
  return [0, 1, 2].map(() => pool.splice(Math.floor((rng() / 1000) * pool.length), 1)[0]);
}

export function newRun() {
  return {
    index: 0,
    phase: 'choose',
    stats: skill.map(() => 0),
    choices: drills(),
    choice: null,
    log: [],
    fever: false,
    chain: 0,
    until: -1,
    career: { club: '高校野球', hits: 0, ab: 0, hr: 0, sb: 0, awards: [], wins: 0 },
    draw: null,
    duel: null,
  };
}

export function boost(s, i, choice = s.choice) {
  return Number(Boolean(TRAINING[choice]?.[1].includes(i))) + Number(i < 2 && s.index <= s.until);
}
export function odds(s, active, i) {
  const power = boost(s, i);
  let t = active ? feverWeights : weights;
  for (let n = 0; n < power; n++) t = boostedTable(t, true);
  return t;
}
export function spin(s) {
  if (s.phase !== 'ready') return;
  const draw = roll((active, i) => odds(s, active, i), s.fever);
  commit(s, draw);
}
// The entire season, including independent-league plate appearances, belongs
// to this spin. Reloading or skipping the celebration must never reroll it.
export function commit(s, draw, rng = random1000) {
  if (s.phase !== 'ready') return;
  const stats = s.stats.map((v, i) => v + draw.pending[i]);
  const career = { ...s.career };
  const rec = season({ index: s.index, stats, career }, rng);
  s.draw = draw;
  s.resume = { career, stats, rec };
  s.phase = 'spin';
}
export function apply(s) {
  if (s.phase !== 'spin') return;
  const { stats, rec, career } = s.resume;
  const [age, stage] = STAGES[s.index];
  const sum = s.draw.pending.reduce((a, b) => a + b);
  const headline = rec
    ? `打率 ${rec.avg}　${rec.hr}本塁打`
    : sum >= 65
      ? '才能が開花！'
      : sum >= 40
        ? '着実に成長'
        : '基礎を積み重ねる';
  s.stats = stats;
  s.career = career;
  s.fever = s.draw.feverNext;
  s.chain = s.draw.feverActive ? s.chain + 1 : 0;
  s.log.push({ age, stage, head: headline, v: s.draw.pending, rec, choice: s.choice, club: career.club });
  s.resume = null;
  s.phase = 'result';
}
export function strength(stats, mul) {
  const [meet, power, speed, , , luck] = stats;
  return Math.round((meet * 0.38 + power * 0.32 + speed * 0.1 + luck * 0.2) * mul);
}
export function classify(base, target, bonus) {
  const margin = base + bonus - target;
  return margin >= 15 ? 'HR' : margin >= 0 ? 'HIT' : 'OUT';
}
export function forecast(base, target) {
  const need = target - base;
  return {
    need: Math.max(1, need),
    hit: Math.min(20, Math.max(0, 21 - need)) * 5,
    hr: Math.min(20, Math.max(0, 6 - need)) * 5,
  };
}
export function atBat(s, rng = random1000) {
  if (s.phase !== 'result' || !MATCHES[s.index]) return;
  const [title, mul, min] = MATCHES[s.index];
  s.duel = {
    title,
    base: strength(s.stats, mul),
    target: min + Math.floor(rng() / 100),
    index: s.index,
    bonus: null,
  };
  s.phase = 'duel';
}
export function swing(s, act, rng = random1000) {
  if (s.phase !== 'duel') return;
  const d = s.duel;
  d.bonus = 1 + Math.floor((rng() * 20) / 1000);
  d.outcome = classify(d.base, d.target, d.bonus);
  s.phase = 'live';
}
export function settle(s) {
  if (s.phase !== 'live') return;
  const d = s.duel,
    win = d.outcome !== 'OUT';
  if (win) {
    s.career.wins++;
    s.career.awards.push(d.title);
    s.until = s.index + 3;
  }
  if (s.index === 3) s.career.club = win ? 'プロ球団・ドラフト指名' : '独立リーグからプロを目指す';
  if (s.index === 12 && win) s.career.club = '海外リーグ';
  s.log.at(-1).duel = { ...d };
  s.phase = 'verdict';
}
export function advance(s) {
  if (s.phase === 'result' && MATCHES[s.index]) return atBat(s);
  if (!['result', 'verdict'].includes(s.phase)) return;
  if (s.index === 15) {
    s.phase = 'ending';
    return;
  }
  s.index++;
  s.choices = drills();
  s.choice = s.draw = s.duel = null;
  s.phase = 'choose';
}
export const avg = (career) => (career.ab ? (career.hits / career.ab).toFixed(3) : '.000');
export const title = (c) =>
  c.wins >= 7 ? '球界の伝説' : c.hr >= 220 ? '本塁打の名手' : c.wins >= 4 ? '球団のスター' : '努力の野球人生';
export const playName = { HR: '本塁打', HIT: '安打', OUT: 'アウト' };
export function coach(s) {
  const { index, until } = s;
  if (index <= until) return `勝利ボーナス あと${Math.min(16, until + 1) - index}回　ミート・パワー ↑`;
  const next = Object.keys(MATCHES)
    .map(Number)
    .find((i) => i >= index);
  return `${next === index ? '今季の勝負' : STAGES[next][0] + '歳の勝負'}　${MATCHES[next][0]}`;
}
export function summary(s) {
  const c = s.career;
  return [
    'BASEBALL JACKPOT',
    title(c),
    c.club + ' ／ ' + c.wins + '勝　通算打率 ' + avg(c),
    `安打 ${c.hits} ・ 本塁打 ${c.hr} ・ 盗塁 ${c.sb}`,
    skill.map((l, i) => l + ' ' + s.stats[i]).join(' / '),
    ...s.log.map(
      (e) =>
        `${e.age}歳 ${e.stage}　${e.head}（${TRAINING[e.choice][0]}）` +
        (e.duel ? '　' + playName[e.duel.outcome] : ''),
    ),
  ].join('\n');
}
