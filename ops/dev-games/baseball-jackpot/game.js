import { preview } from './preview.js';
import { startRoom, el } from '../jackpot/room.js';
import { icons } from '../life-jackpot/paint.js';
import * as model from './league.js';
import * as art from './stadium.js';
import { organ } from './organ.js';
const { skill, STAGES, TRAINING, MATCHES, playName, forecast, boost, avg } = model;
const skin = {
  symbols: ['baseball', 'slugger', 'runner', 'arm', 'mitten', 'clover'],
  labels: skill,
  colors: ['#a7dcff', '#ffaba3', '#8febba', '#ddb6ff', '#ffdb80', '#a7eff1'],
  letters: Array.from('FEVER'),
};
Object.assign(icons, {
  baseball:
    'M2 12a10 10 0 1 1 20 0a10 10 0 1 1 -20 0M6 4Q14 12 6 20 M18 4Q10 12 18 20 M7 8l3 -2M7 16l3 2M17 8l-3 -2 M17 16l-3 2',
  slugger:
    'M2 19L5 22M4 20L9 15L16 4Q20 0 22 4Q23 7 20 8L11 16L6 21 M11 12 L13 14 M2 8L6 7L7 3L8 7L11 8L8 9L7 12L6 9Z',
  runner: 'M2 15Q5 13 6 7L10 5L13 10L20 13Q23 14 22 18L21 19L3 19Z M3 16H21M13 8L10 11M16 10L13 13M1 6H3M1 10H4',
  arm: 'M7 20C12 23 20 19 21 15L19 7L14 3L11 5L13 8L16 8L15 13Q10 9 7 14L5 13L2 15L4 19ZM8 14Q12 11 14 15',
  mitten:
    'M5 18L2 9Q2 6 5 7L7 11L7 5Q8 2 10 4L11 9L12 3Q14 1 15 4L15 10L17 5Q19 3 20 6L19 12Q23 9 22 13L18 20L7 21ZM8 18H16 M11 14Q15 12 16 15',
});
const club = (c) =>
  c.club.startsWith('独立')
    ? '独立'
    : c.club.startsWith('プロ')
      ? 'プロ'
      : c.club.startsWith('海外')
        ? '海外'
        : '高校';
const delta = (v) => v.reduce((a, b) => a + b);
const next = (s) => (s.index === 15 ? '通算成績を見る' : '次のシーズンへ');
function banner(s) {
  const [age, stage] = STAGES[s.index],
    c = s.career;
  return {
    counter: age + '歳',
    stage,
    sub: `SEASON ${String(s.index + 1).padStart(2, '0')} / 16　${club(c)}`,
    metrics: [
      ['勝負', c.wins + '勝'],
      ['安打', c.hits],
      ['本塁打', c.hr],
      ['盗塁', c.sb],
    ],
  };
}
function ready(s) {
  const [name, ids, desc] = TRAINING[s.choice];
  const doubles = ids.filter((i) => boost(s, i) === 2).map((i) => skill[i]);
  return [
    name,
    desc + ' ↑',
    doubles.length ? doubles.join('・') + ' は勝利ボーナスと重複' : '6つの能力をそれぞれ ＋1〜20',
  ];
}
function result(s) {
  const r = s.log.at(-1),
    rec = r.rec;
  return [
    'TOTAL ＋' + delta(r.v),
    r.head,
    rec ? `${rec.ab}打数 ${rec.hits}安打　盗塁 ${rec.sb}` : TRAINING[s.choice][0] + ' の成果',
    Math.max(...r.v) >= 15 ? 3 : 1,
  ];
}
function resultCall(s) {
  const { outcome: o, base, bonus, target } = s.duel;
  const win = o !== 'OUT';
  const header = `打力 ${base} ＋ ${bonus}　目標 ${target}`;
  let msg = win ? 'ミートとパワーを次の3年間強化' : '次のシーズンに備えよう';
  if (s.index === 3) msg = win ? 'プロ球団からドラフト指名！' : '独立リーグで再出発';
  if (s.index === 12) msg = win ? '海外リーグへの移籍が決定！' : '現在の所属で現役を続行';
  if (s.index >= 13)
    msg = win && s.index < 15 ? '残りのシーズンは打撃成長を強化' : s.career.club + '・通算 ' + s.career.wins + '勝';
  return [
    header,
    o === 'HR' ? 'ホームラン！' : win ? '決勝タイムリー！' : '打ち取られた…',
    msg,
    o === 'HR' ? 3 : win ? 2 : 0,
  ];
}
function duel(s, replay, p) {
  const { title, base, target, bonus } = s.duel;
  const done = s.phase === 'verdict' && !replay;
  const active = s.phase === 'live' || replay;
  const { hit, hr, need } = forecast(base, target);
  const chance = `勝率 ${hit}%　本塁打率 ${hr}%`;
  const hint =
    hit === 0 ? '今の打力では届かない' : hit === 100 ? '勝利確定！　本塁打を狙え' : '＋' + need + '以上で勝利';
  return {
    title,
    badge: replay ? 'SLOW REPLAY' : `第 ${Object.keys(MATCHES).indexOf(String(s.index)) + 1} 打席`,
    metrics: [
      ['打力', base],
      ['一打', done || p >= 0.48 ? '＋' + bonus : '＋？'],
      ['合計', done || p >= 0.48 ? base + bonus : '―'],
      ['目標', target],
    ],
    news: done
      ? resultCall(s)
      : active
        ? [replay ? 'SLOW REPLAY' : 'PITCH', '投球開始', '一打の抽選は ＋1〜20']
        : ['MATCH POINT', hint, chance],
    label: active ? 'スキップ' : done ? next(s) : '勝負の一打',
  };
}
function sequence(s) {
  const o = s.duel.outcome;
  return {
    duration: 3260,
    steps: [
      [
        0.25,
        ({ audio, compact }) => {
          if (!compact) audio.effect('pitch');
        },
      ],
      [
        0.48,
        ({ audio, fx, field, call, update, compact }) => {
          update();
          if (!compact) fx.shake(field, o === 'HR' ? 3 : 1.2);
          audio.effect('bat', o);
          call('CONTACT', '打った！', `打力 ${s.duel.base} ＋ ${s.duel.bonus}`, 2);
        },
      ],
      [
        0.84,
        ({ audio, fx, field }) => {
          if (o === 'OUT') audio.effect('glove');
          else fx.burst(field, { level: o === 'HR' ? 3 : 2, all: o === 'HR' });
          audio.effect('stands', o);
        },
      ],
    ],
  };
}
function history(zone, s, totals) {
  const { career: c } = s;
  const header = el('section');
  header.append(
    el('h3', c.club),
    el('p', `通算打率 ${avg(c)}　${c.ab}打数 ${c.hits}安打　${c.hr}本塁打　${c.sb}盗塁`),
  );
  if (c.wins) header.append(el('p', '勝った勝負　' + c.awards.join(' / ')));
  if (!s.log.length) header.append(el('p', '練習を終えると、ここに成長の記録が残ります。'));
  zone.append(header);
  for (const e of s.log.slice().reverse()) {
    const row = el('section', '', 'score'),
      r = e.rec;
    row.append(
      el('b', e.age + '歳　' + e.stage),
      el('span', TRAINING[e.choice][0] + '　合計 ＋' + delta(e.v)),
      el('p', skill.map((l, i) => l + ' ＋' + e.v[i]).join('　')),
    );
    if (r) row.append(el('span', `打率 ${r.avg}　${r.ab}打数 ${r.hits}安打　${r.hr}本塁打　${r.sb}盗塁`));
    if (e.duel) {
      const d = e.duel;
      row.append(el('em', d.title + '　' + playName[d.outcome] + `（${d.base}＋${d.bonus} / 目標 ${d.target}）`));
    }
    zone.append(row);
  }
}
function rules(zone) {
  zone.append(
    el('h3', '15歳から30歳までの16シーズン'),
    el(
      'p',
      '毎年3つの練習から1つを選びます。矢印は＋10以上の数字が出やすい能力。勝利特典と重なる能力には矢印が2本付き、さらに伸びやすくなります。',
    ),
    el('h3', '9つの勝負は、目標以上なら勝ち'),
    el(
      'p',
      '予想勝率は練習後の成長・相手の目標・最後の一打を含む目安。表示によって実際の抽選は変わりません。ミート38%・パワー32%・走力10%・運20%の合計に大会補正を掛けて四捨五入したものが打力。打力に等確率で＋1〜20を加え、目標を15点以上上回ると本塁打です。',
    ),
    el(
      'p',
      '勝つと次の3シーズンはミートとパワーの高い出目が増えます。連勝で期限を更新します。18歳はドラフト、27歳は海外挑戦。負けても選手生活は続きます。',
    ),
    el('h3', '通算成績と称号'),
    el(
      'p',
      '19歳からは毎シーズン、育成後の能力から打率・安打・本塁打・盗塁を集計。独立リーグは年280打数、プロと海外は420打数です。勝負の打席の成績は別に数えます。',
    ),
    el(
      'p',
      '7勝以上で「球界の伝説」、次に通算220本塁打で「本塁打の名手」、4勝以上で「球団のスター」。肩力と守備も含めて自分だけの選手を育てましょう。',
    ),
  );
}
startRoom({
  id: 'baseball-jackpot',
  model,
  skin,
  art,
  place: art.place,
  music: organ,
  count: 16,
  isEvent: (i) => !!MATCHES[i],
  record: '選手の記録',
  manual: '練習と勝負',
  replay: true,
  warning: '今の選手の途中記録を、新しい選手に入れ替えます。前回の通算成績は次の引退まで残ります。',
  notice: 'ここまでの選手生活を端末に保存します。',
  valid: (s) =>
    s.career &&
    Array.isArray(s.career.awards) &&
    (s.phase === 'choose' || TRAINING[s.choice]) &&
    s.choices.length === 3 &&
    s.choices.every((i) => Number.isInteger(i) && TRAINING[i]) &&
    s.log.every((e) => Number.isInteger(e.choice) && TRAINING[e.choice] && e.v?.length === 6) &&
    (s.phase !== 'result' || s.log.length === s.index + 1) &&
    (s.phase !== 'spin' || s.resume?.stats?.length === 6),
  ask: (s) => ({
    ask: 'どの練習をする？',
    tag: model.coach(s),
    note: '伸ばす能力を2つ選ぼう',
    tip: '矢印は高い出目のチャンス。重なるとさらに強化',
  }),
  choice: (s, i) => ({ name: TRAINING[i][0], ids: TRAINING[i][1], info: preview(s, i) }),
  banner,
  ready,
  result,
  duel,
  sequence,
  next: (s) => (MATCHES[s.index] ? '勝負の打席へ' : next(s)),
  ending: (s) => ({
    tag: `CAREER　${s.career.wins} 勝 / 9 試合`,
    name: model.title(s.career),
    description: s.career.club + '　通算打率 ' + avg(s.career),
  }),
  history,
  rules,
});
