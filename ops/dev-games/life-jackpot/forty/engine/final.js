import { scenes } from './scenes.js';
import { byName } from './careers.js';
import { honors, RANKS, PEOPLE } from './records.js';
export function finish(s) {
  const t = s.stats,
    j = byName[s.job],
    history = s.history;
  const { titles, achievements } = honors(s);
  const friends =
    ['friend', 'rival', 'teacher']
      .filter((k) => history.some((h) => h.person === k))
      .map((k) => PEOPLE[k].name)
      .join('・') || 'これからの出会い';
  const wins = history.filter((h) => h.success),
    losses = history.filter((h) => !h.success);
  const best = wins.reduce((a, b) => (a.level > b.level ? a : b));
  const impact = (h) =>
    (h.choice ? 16 : 0) +
    (h.age === 33 ? 10 : 0) +
    (h.age >= 18 ? 3 : 0) +
    Object.values(h.changes)
      .filter((x) => x < 0)
      .reduce((n, d) => n + Math.min(-d, 8), 0);
  const worst = losses.reduce((a, b) => (a && impact(a) >= impact(b) ? a : b), null);
  const turning =
    history.find((h) => h.freeze === 10) || history.find((h) => h.revival) || history.find((h) => h.age === 28);
  const score = Math.round(
    t.幸福度 * 1.45 +
      t.健康 * 1.1 +
      Math.min(80, t.人脈) +
      Math.min(65, t.努力 * 0.65) +
      Math.min(90, t.経験 * 0.7) +
      Math.min(110, t.資産 / 65 + t.年収 / 35) +
      s.service * 21 +
      s.revivals * 12 +
      wins.length * 7 +
      (s.fulfilled ? 74 : 0) +
      (s.mastered ? 44 : 0) +
      (s.married ? 17 : 0),
  );
  const rank =
    (j.field === 10 && s.rewrite) || (s.sprout && s.rewrite)
      ? '？？？'
      : RANKS[[545, 620, 700, 780, 825, 865, 895, 925, 955].filter((n) => score >= n).length];
  const home =
    s.home === '実家' ? s.home : t.資産 > 12000 ? '丘の上の豪邸' : s.job === '山奥の仙人' ? '山の庵' : s.home;
  const car =
    t.資産 > 10000
      ? '深紅のスポーツカー'
      : s.children
        ? '家族のミニバン'
        : t.資産 > 2500
          ? '電気自動車'
          : t.資産 > 1200
            ? '小さな軽自動車'
            : '自転車';
  const catchphrase = headline(s, j, worst);
  const recap = (h) => (h ? h.age + '歳・' + h.title : '大きな挫折なし');
  return {
    rank,
    score,
    ending: j.work,
    epilogue: s.mastered
      ? scenes[j.name].moment +
        '。' +
        (s.trial === j.trial ? '24歳、あの初仕事が原点だった。' : '遠回りの先にこの景色があった。')
      : (s.goalAge ?? 40) + '歳、' + s.job + 'の手帳に残る次の目標は「' + j.work + '」。',
    catchphrase,
    job: s.job,
    role: s.role,
    home,
    city: s.city,
    car,
    family: s.family,
    friends,
    dream: s.dream + (s.fulfilled ? '（達成）' : '（挑戦中）'),
    title: titles[0],
    best: recap(best),
    worst: recap(worst),
    turning: recap(turning),
    titles,
    achievements,
  };
}

function headline(s, j, worst) {
  if (s.sprout) return '総資産100億円を超えても、夕飯はもやし炒め。';
  if (s.returned) return 'まさか、自分の会社に履歴書を書くとは。';
  if (s.home === '実家') return '世界を動かす社長の部屋は、実家の二階。';
  if (s.job === '宇宙文明の発見者' && s.mastered) return '共同創業者は、地球外生命体。';
  if (s.hundred) return '百回転んだ。百一回目に、景色が変わった。';
  if (s.job === '猫の付き人') return '再生回数も稼ぎも、うちの猫にはかなわない。';
  if (s.job === '山奥の仙人') return '難関大のその先は、山奥で霞を食べる日々。';
  if (s.job === '屋台の二代目エース') return 'あの日の勝負服を脱いで、今日は麺の湯切り。';
  if (s.job === '特許で暮らす自由人') return '子どものころの発明が、今も生活を支えている。';
  if (s.rewrite) return '巻き戻した記憶の先で、' + s.job + 'になった。';
  if (s.mastered && j.field === s.goal)
    return '5歳の「' + s.dream + '」が、' + (s.goalAge ?? 40) + '歳の仕事になった。';
  if (s.married && s.children) return '小さな手に引かれ、今日も仕事から家に帰る。';
  if (worst && worst.age < 34) return worst.age + '歳の「' + worst.title + '」でつまずき、今は' + s.job + '。';
  return s.dream + '。そう願った子は、' + s.job + 'になった。';
}
