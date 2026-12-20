import { startRoom, el } from '../jackpot/room.js';
import { icons } from '../life-jackpot/paint.js';
import * as model from './adventure.js';
import * as art from './combat.js';
import { music } from './minstrel.js';
const { STAGES, labels, letters, maxHP, gear, enemyRoute, critical, evade, healing, counter, damage } = model;
const skin = {
  labels,
  letters,
  symbols: ['heart', 'blade', 'shield', 'spells', 'wind', 'clover'],
  colors: ['#a1edb8', '#ffb6a3', '#b2d9ff', '#d9afff', '#a8f0f6', '#f9d87e'],
};
Object.assign(icons, {
  blade: 'M3 21L9 15M6 11L13 18M9 12L16 3L22 2L21 8L12 15ZM4 17L7 20',
  shield: 'M12 2L21 6L20 14Q19 19 12 22Q4 19 4 13L3 6ZM12 6V18M7 10H17',
  spells: 'M12 5L17 10L12 16L7 10ZM2 3L3 6L6 7L3 8L2 11L1 8M17 3L21 2L20 6M6 17L12 21L20 16M12 16V21',
  wind: 'M3 8H14C22 8 21 0 16 3M2 12H17C24 12 22 19 19 18M5 16H12C18 16 15 24 10 20',
  elite: 'M4 12L2 2L9 7L15 6L22 2L20 14L12 22L4 14ZM5 10L11 13L12 20L13 13L19 10',
  fight: 'M2 2L8 3L20 20M3 8L2 2M3 8L17 19M14 18L20 13M22 2L16 3L13 6M22 2L21 8L17 11M4 13L10 18M8 15L4 21',
  treasure: 'M2 10Q2 5 7 5H17Q22 5 22 10V20H2ZM3 12H21M7 5V19M17 5V19M11 12V15H13V12',
  rest: 'M5 16Q2 11 7 7Q6 10 9 11Q13 6 11 2Q17 4 16 10L19 8Q23 14 17 17M3 21L20 17M4 17L21 21',
  merchant: 'M3 10L5 4H19L22 10Q20 14 17 11Q14 14 12 11Q9 14 7 11Q3 14 3 10ZM5 13V21H19V13M10 20V16H14V20',
  shrine: 'M12 2L18 9L12 17L6 9ZM12 5V12M3 12L5 18H19L21 12M4 22H20',
  trap: 'M12 3L22 20H2ZM12 9V13M12 16V17',
  boss: 'M3 21V9Q12 -4 21 9V21H3ZM6 19V10Q12 3 18 10V19M12 8V20M9 13V15M15 13V15',
});
const verbs = { strike: '剣撃', magic: '魔法', guard: '防御', potion: '回復薬' };
const effects = {
  fight: '魔物との戦闘',
  elite: '強敵との戦闘',
  treasure: '宝箱の中身',
  merchant: '旅商人との取引',
  rest: '焚き火の回復',
  trap: '罠の判定',
  shrine: '祭壇の祝福',
  boss: '守護者との戦闘',
};
const tip = {
  fight: '勝利でゴールド',
  elite: '強敵を倒して装備と大金を入手',
  treasure: '装備1個と25Gを入手',
  rest: '最大HPの45%を回復',
  shrine: '回復薬を1個入手',
  boss: '勝つと装備と薬を入手、HPも回復',
};
const after = (s) => (s.hp === 0 || s.index === 11 ? '冒険結果へ' : '次の階層へ');
const details = (s, c) =>
  c.kind === 'merchant'
    ? s.gold >= 30
      ? '30Gで回復薬2個を購入'
      : '商人から薬を1個もらう'
    : c.kind === 'trap'
      ? `SPD・LUKで回避 → 35G`
      : tip[c.kind];
function banner(s, view) {
  const [floor, stage] = STAGES[s.index];
  const earned = (view[0] - s.stats[0]) * 2;
  return {
    stage,
    counter: floor + 'F',
    sub: 'FLOOR ' + String(floor).padStart(2, '0') + ' / 12',
    metrics: [
      ['HP', `${s.hp + earned}/${maxHP(s) + earned}`],
      ['所持金', s.gold + 'G'],
      ['薬', s.potions],
      ['装備', s.equipment.length],
    ],
  };
}
function ask(s) {
  const floor = s.index + 1,
    boss = floor % 4 === 0;
  const next = 4 * Math.ceil(floor / 4);
  const name = boss ? model.monsterFor({ choice: { kind: 'boss' }, index: s.index }).name : '';
  return {
    ask: boss ? 'どの扉から挑む？' : 'どの道を進む？',
    tag: boss ? `守護者　${name}` : `守護者まで あと ${next - floor} 階`,
    note: boss
      ? '進む前に強化を選ぼう'
      : s.hp < maxHP(s) * 0.36
        ? 'HPが少ない。回復を優先しよう'
        : '道を選んで能力を強化',
    tip: boss ? 'どちらの扉も同じ守護者に通じる' : '矢印の能力は高い数字が出やすい',
  };
}
function option(s, o) {
  const { kind, name, ids } = o;
  return {
    name,
    ids,
    mark: kind,
    info: kind === 'boss' ? (ids[0] === 1 ? '剣撃と防御を強化' : 'HPと魔法を強化') : details(s, o),
  };
}
function ready(s) {
  const o = s.choice;
  return [o.name, o.ids.map((i) => labels[i]).join('・') + ' の高い出目が増加', details(s, o)];
}
function result(s) {
  const sum = s.draw.pending.reduce((a, b) => a + b);
  const o = s.choice;
  return [
    `TOTAL ＋${sum}`,
    '能力強化完了',
    o.kind === 'trap' ? `罠の回避率 ${(model.avoidance(s) / 10).toFixed(1)}%` : o.name + ' ・ ' + details(s, o),
    sum >= 64 ? 3 : 1,
  ];
}
const range = (fn, s, a) => fn(s, a, 1) + '〜' + fn(s, a, 20);
function recap(m) {
  return (
    (m.heal || m.act === 'potion' ? '回復 ＋' + m.heal : `${m.crit ? '会心！ ' : ''}${m.damage}ダメージ`) +
    ' ・ ' +
    (m.enemy === 0 ? '撃破' : m.dodge ? '回避' : `被弾 −${m.received}`)
  );
}
function duel(s, _, p) {
  const d = s.duel,
    e = d.e;
  const playing = s.phase === 'live',
    end = s.phase === 'verdict',
    m = d.move;
  const label = playing ? 'スキップ' : end ? after(s) : '剣撃　' + range(damage, s, 'strike');
  if (d.event) {
    const bonus = playing ? '探索中…' : s.log.at(-1).event;
    return {
      title: s.choice.name,
      badge: playing ? 'EXPLORE' : 'RESULT',
      label,
      news: [effects[d.event], bonus, s.hp ? '冒険の記録に保存' : 'HPが尽きた', s.hp ? 2 : 0],
      metrics: [
        ['HP', s.hp + '/' + maxHP(s)],
        ['装備', s.equipment.length + '個'],
        ['薬', s.potions + '個'],
      ],
    };
  }
  const player = m && p >= 0.744 ? m.hp : m && p >= 0.385 ? s.hp + m.heal : s.hp;
  const target = m && p >= 0.385 ? m.enemy : d.hp;
  const title = e.name,
    badge = (e.boss ? 'BOSS' : e.elite ? 'ELITE' : 'BATTLE') + ' ・ ' + (d.turn + (end ? 0 : 1)) + '手目';
  const metrics = [
    ['あなた', player + ' / ' + maxHP(s)],
    ['出目', m ? (p >= 0.385 ? '＋' + m.n : '？') : d.last ? '＋' + d.last.n : '1〜20'],
    ['敵 HP', target + ' / ' + e.max],
  ];
  if (end) {
    const msg = s.hp ? `${e.name} 撃破！` : 'HPが尽きた…';
    return {
      title,
      badge,
      metrics,
      label,
      news: [
        s.hp ? `勝利　${d.gold}G 獲得` : 'DEFEAT',
        msg,
        s.hp ? (d.loot || d.turn + '手で勝利') + (e.boss ? ' ・ 薬と回復' : '') : recap(d.last),
        s.hp ? (e.boss ? 3 : 2) : 0,
      ],
    };
  }
  const bonus = d.guarded ? '次の攻撃 ×1.18' : `会心 ${critical(s) / 10}% ・ 回避 ${evade(s) / 10}%`;
  const plan = `反撃 ${range(counter, s, 'strike')}　防御時 ${range(counter, s, 'guard')}`;
  const actions = [
    ['magic', '魔法 ' + range(damage, s, 'magic'), playing],
    ['guard', '防御', playing],
    ['potion', '薬 ＋' + healing(s), !s.potions || playing],
  ];
  const news = playing
    ? ['TURN ' + (d.turn + 1), verbs[m.act], plan]
    : [bonus, d.last ? recap(d.last) : '行動を選ぼう', plan];
  return { title, badge, metrics, actions, news, label };
}

function sequence(s) {
  const d = s.duel,
    m = d.move;
  if (d.event) {
    const bad = d.event === 'trap' && !d.escaped;
    return {
      duration: 1210,
      steps: [
        [
          0.42,
          ({ audio, field, fx }) => {
            audio.effect(bad ? 'enemy' : d.event === 'rest' ? 'potion' : 'loot');
            if (!bad) fx.burst(field, { level: 1, color: '#b3ffe6' });
          },
        ],
      ],
    };
  }
  return {
    duration: 1810,
    steps: [
      [0.145, ({ audio }) => audio.effect(m.act)],
      [
        0.385,
        ({ update, field, fx, call, audio, compact }) => {
          update();
          const potion = m.act === 'potion';
          if (!potion) {
            audio.effect('contact', m.crit);
            if (!compact) fx.shake(field, m.crit ? 3.4 : 1.25);
          }
          call(
            verbs[m.act],
            potion ? 'HP ＋' + m.heal : (m.crit ? '会心！ ' : '') + m.damage + 'ダメージ',
            m.enemy ? '敵の反撃…' : 'とどめの一撃！',
            m.crit ? 3 : 2,
          );
        },
      ],
      [
        0.744,
        ({ field, fx, call, audio, update, compact }) => {
          if (!m.enemy) {
            audio.effect('win', d.e.boss);
            fx.burst(field, { level: d.e.boss ? 3 : 2, all: d.e.boss });
            return;
          }
          update();
          audio.effect(m.dodge ? 'dodge' : m.act === 'guard' ? 'block' : 'enemy');
          if (!m.dodge && !compact) fx.shake(field, m.act === 'guard' ? 0.72 : 1.7);
          call(d.e.name + ' の反撃', m.dodge ? '回避！' : `HP −${m.received}`, recap(m));
        },
      ],
    ],
  };
}
function history(zone, s) {
  const kit = el('section');
  kit.append(
    el('h3', '冒険者の装備'),
    el('p', s.equipment.map((e) => e.name + ' ＋' + e.v).join(' ／ ') || 'まだ装備はありません'),
  );
  const t = el('table');
  const line = el('tr');
  for (const x of ['能力', '素の値', '装備', '合計']) line.append(el('th', x));
  t.append(line);
  labels.forEach((k, i) => {
    const tr = el('tr');
    tr.append(el('th', k));
    for (const v of [s.stats[i], '＋' + gear(s, i), i === 0 ? maxHP(s) : model.stat(s, i)]) tr.append(el('td', v));
    t.append(tr);
  });
  kit.append(t, el('p', '最大HPは45 ＋ HPの素の値 × 2 ＋ 装備。'));
  zone.append(kit);
  for (const e of s.log.slice().reverse()) {
    const row = el('section');
    row.append(
      el('h3', e.floor + 'F　' + e.route),
      el('b', e.event),
      el('p', labels.map((l, i) => l + ' ＋' + e.v[i]).join('　')),
    );
    if (e.turns.length) {
      const turns = el('details');
      turns.append(el('summary', e.turns.length + '手の戦いを見る'));
      e.turns.forEach((m, i) => turns.append(el('p', `${i + 1}. ${verbs[m.act]} ＋${m.n}　${recap(m)}`)));
      row.append(turns);
    }
    zone.append(row);
  }
}
function rules(zone) {
  for (const [title, detail] of [
    [
      '目的は12階の魔竜討伐',
      '毎階、道を選び、回して能力を強化してから探索します。4階・8階・12階は必ず守護者との戦闘です。倒すと装備と薬を入手し、最大HPの35%を回復します。',
    ],
    [
      '能力と装備',
      'HPは体力、ATKは剣撃、DEFは被ダメージ軽減、MAGは魔法、SPDは回避、LUKは会心と回避に影響。装備の補正は「冒険の記録」に表示します。',
    ],
    [
      '戦闘の読み方',
      '行動ごとに＋1〜20の出目を抽選。ボタンの数値は通常ダメージの範囲です。会心で1.6倍になり、敵にとどめを刺すと反撃を受けません。',
    ],
    [
      '防御と回復',
      '防御は剣撃の45%で攻撃、反撃の被害を35%にし、次の攻撃を1.18倍にします。回復薬は最大HPの45%を回復しますが、敵の反撃があります。薬を使っても次の攻撃の強化は残ります。',
    ],
    [
      '探索と罠',
      '宝箱や強敵から装備を集めよう。罠の回避はSPDとLUKで最大90%。失敗すると最大HPの18%を失います。HPが0になると冒険終了です。',
    ],
  ])
    zone.append(el('h3', title), el('p', detail));
}
startRoom({
  id: 'dungeon-jackpot',
  model,
  skin,
  art,
  place: art.place,
  music,
  count: 12,
  isEvent: (i) => (i + 1) % 4 === 0,
  record: '冒険の記録',
  manual: '冒険の手引き',
  warning: '今の探索を終えて1階から出発します。前回の冒険の記録は次の冒険終了まで残ります。',
  notice: '今の階と戦闘の出目をこの端末で保存します。',
  valid: (s) =>
    Number.isInteger(s.hp) &&
    s.hp >= 0 &&
    Array.isArray(s.equipment) &&
    s.equipment.every((e) => e && labels[e.i]) &&
    s.choices.length >= 2 &&
    s.choices.every((a) => a && effects[a.kind]) &&
    (s.phase === 'choose' || s.choice?.ids?.length > 0) &&
    s.log.every((e) => e.v?.length === 6 && Array.isArray(e.turns)),
  next: (s) => (enemyRoute(s.choice.kind) ? '戦闘へ' : '探索する'),
  ask,
  choice: option,
  banner,
  duel,
  ready,
  result,
  sequence,
  history,
  rules,
  after: (s, { audio, skip }) => {
    if (s.hp === 0) audio.effect('down');
    else if (skip && s.phase === 'verdict') audio.effect('loot');
  },
  finalChord(s, { audio, fx, card }) {
    if (s.won) {
      audio.effect('win', true);
      fx.burst(card, { all: true, level: 3 });
    } else {
      audio.effect('down');
    }
  },
  ending: (s) => ({
    tag: s.won ? 'DUNGEON CLEAR' : 'GAME OVER',
    name: model.honor(s),
    description: `${s.index + 1}F　撃破 ${s.defeated}体　装備 ${s.equipment.length}個　${s.gold}G`,
  }),
});
