// The 12 floors of the original prototype. No rendering or wall-clock time
// enters the route, combat or equipment calculation.
import { weights, feverWeights } from '../life-jackpot/catalog.js';
import { boostedTable, random1000 as randomInt } from '../life-jackpot/rules.js';
import { roll } from '../life-jackpot/spins.js';
export const labels = ['HP', 'ATK', 'DEF', 'MAG', 'SPD', 'LUK'];
export const letters = [...'BURST'];
export const STAGES = Array.from({ length: 12 }, (_, i) => [
  i + 1,
  ['霧の地下墓地', '古代の遺跡', '水晶の洞窟'][Math.floor(i / 4)],
]);
export const ROUTES = [
  { kind: 'fight', name: '魔物の足跡', desc: '通常戦闘 · 勝利でゴールド', ids: [1, 2], w: 32 },
  { kind: 'elite', name: '血染めの回廊', desc: '強敵 · 高額報酬・装備', ids: [1, 3], w: 12 },
  { kind: 'treasure', name: '黄金の宝物庫', desc: '装備とゴールドを獲得', ids: [5], w: 19 },
  { kind: 'rest', name: '静かな焚き火', desc: 'HPを最大値の45%回復', ids: [0, 2], w: 15 },
  { kind: 'merchant', name: '旅商人のテント', desc: '30Gで回復薬2個、足りなければ1個', ids: [5, 4], w: 9 },
  { kind: 'shrine', name: '古代の祭壇', desc: '魔力と運の強化・回復薬', ids: [3, 5], w: 8 },
  { kind: 'trap', name: '崩れかけた隠し道', desc: '素早さと運で罠回避 · 成功で報酬', ids: [4, 5], w: 10 },
];
const MONSTERS = [
  ['スライム', 'slime'],
  ['洞窟狼', 'wolf'],
  ['骸骨兵', 'knight'],
  ['石像ゴーレム', 'golem'],
  ['影の魔導士', 'mage'],
  ['深淵の騎士', 'knight'],
];
const BOSSES = [
  ['墓守の巨像', 'golem'],
  ['呪炎の魔導王', 'mage'],
  ['深淵の魔竜', 'dragon'],
];
export function monsterFor({ choice: route, index }, random1000 = randomInt) {
  const boss = route.kind === 'boss',
    elite = route.kind === 'elite',
    f = index + 1,
    pair = boss
      ? BOSSES[Math.floor(index / 4)]
      : MONSTERS[Math.min(5, Math.floor(index / 4) * 2 + Math.floor(random1000() / 500))],
    power = boss ? 1.7 : elite ? 1.35 : 1;
  return {
    name: pair[0],
    shape: pair[1],
    max: Math.round((24 + f * 9) * power),
    atk: Math.round((7 + f * 3.1) * power),
    def: Math.round((2 + f * 1.5) * power),
    mag: pair[1] === 'mage',
    boss,
    elite,
  };
}
export function chooseRoutes({ index, fever: feverMode, stats }, random1000 = randomInt) {
  if ((index + 1) % 4 === 0)
    return [
      { kind: 'boss', name: '封印の大扉', desc: '守護者に挑む · 攻撃と防御を強化', ids: [1, 2] },
      { kind: 'boss', name: '魔法陣の大扉', desc: '同じ守護者へ · 魔力とHPを強化', ids: [0, 3] },
    ];
  const pool = ROUTES.slice(),
    out = [];
  while (out.length < 3) {
    const total = pool.reduce(
      (a, b) =>
        a +
        b.w +
        (b.kind === 'treasure' || b.kind === 'shrine'
          ? (feverMode ? 12 : 0) + Math.min(12, Math.floor(stats[5] / 8))
          : 0),
      0,
    );
    let n = (random1000() / 1000) * total,
      j = 0;
    for (; j < pool.length - 1; j++) {
      n -=
        pool[j].w +
        (pool[j].kind === 'treasure' || pool[j].kind === 'shrine'
          ? (feverMode ? 12 : 0) + Math.min(12, Math.floor(stats[5] / 8))
          : 0);
      if (n < 0) break;
    }
    out.push(pool.splice(j, 1)[0]);
  }
  return out;
}
export const gearNames = ['生命の護符', '鋼の剣', '守護の盾', '賢者の杖', '疾風の靴', '幸運の指輪'];
export const enemyRoute = (kind) => ['fight', 'elite', 'boss'].includes(kind);
export function gear(s, i) {
  return s.equipment.reduce((sum, e) => sum + (e.i === i ? e.v : 0), 0);
}
export function stat(s, i) {
  return s.stats[i] + gear(s, i);
}
export function maxHP(s) {
  return 45 + s.stats[0] * 2 + gear(s, 0);
}
export const healing = (s) => Math.min(maxHP(s) - s.hp, Math.ceil(maxHP(s) * 0.45));
export const avoidance = (s) => Math.min(900, 350 + stat(s, 4) * 5 + stat(s, 5) * 3);
export const critical = (s) => Math.min(300, 50 + stat(s, 5) * 2);
export const evade = (s) => Math.min(350, stat(s, 4) * 2 + stat(s, 5));
export function newRun() {
  const s = {
    index: 0,
    phase: 'choose',
    stats: labels.map(() => 0),
    choice: null,
    log: [],
    fever: false,
    chain: 0,
    hp: 45,
    gold: 20,
    potions: 2,
    equipment: [],
    won: false,
    defeated: 0,
    draw: null,
    duel: null,
  };
  s.choices = chooseRoutes(s);
  return s;
}
export function boost(s, i, choice = s.choice) {
  return !!choice?.ids.includes(i);
}
export function odds(s, active, i) {
  return boostedTable(active ? feverWeights : weights, boost(s, i));
}
export function spin(s) {
  if (s.phase !== 'ready') return;
  const draw = roll((active, i) => odds(s, active, i), s.fever);
  // The dungeon uses single-step revivals and five BURST lamps.
  draw.revivalCounts.fill(1);
  draw.feverHits = draw.feverHits.map((hit, i) => (hit ? letters[i] : ''));
  s.draw = draw;
  s.phase = 'spin';
}
export function apply(s) {
  if (s.phase !== 'spin') return;
  const v = s.draw.pending;
  s.stats = s.stats.map((n, i) => n + v[i]);
  s.hp += v[0] * 2;
  s.log.push({ floor: s.index + 1, route: s.choice.name, kind: s.choice.kind, v, event: '探索前', turns: [] });
  s.fever = s.draw.feverNext;
  s.chain = s.draw.feverActive ? s.chain + 1 : 0;
  s.phase = 'result';
}
function item(rng) {
  const i = Math.floor((rng() * 6) / 1000),
    v = 4 + Math.floor((rng() * 7) / 1000);
  return { i, v, name: gearNames[i] };
}
function equip(s, e) {
  s.equipment.push(e);
  if (e.i === 0) s.hp += e.v;
  return e.name + ' ＋' + e.v;
}
export function advance(s, rng = randomInt) {
  if (s.phase === 'result') {
    const { kind } = s.choice;
    if (enemyRoute(kind)) {
      const e = monsterFor(s, rng);
      s.duel = { e, hp: e.max, turn: 0, guarded: false, last: null };
      s.phase = 'duel';
    } else {
      // Commit before animation even for ambushes and chest contents.
      const prize = kind === 'treasure' ? item(rng) : null;
      const escaped = kind === 'trap' ? rng() < avoidance(s) : null;
      s.duel = { event: kind, prize, escaped };
      s.phase = 'live';
    }
    return;
  }
  if (s.phase !== 'verdict') return;
  if (s.hp === 0 || s.index === 11) {
    s.won = s.hp > 0 && s.index === 11;
    s.phase = 'ending';
    return;
  }
  s.index++;
  s.phase = 'choose';
  s.choice = s.duel = s.draw = null;
  s.choices = chooseRoutes(s, rng);
}
function explore(s) {
  const { event, escaped, prize } = s.duel;
  let msg;
  if (event === 'rest') {
    const heal = healing(s);
    s.hp += heal;
    msg = '焚き火で HP ＋' + heal;
  } else if (event === 'treasure') {
    s.gold += 25;
    msg = equip(s, prize) + ' ・ 25G';
  } else if (event === 'merchant') {
    if (s.gold >= 30) {
      s.gold -= 30;
      s.potions += 2;
      msg = '30Gで回復薬を2個入手';
    } else {
      s.potions++;
      msg = '商人から回復薬を1個入手';
    }
  } else if (event === 'shrine') {
    s.potions++;
    msg = '祭壇の祝福 ・ 回復薬 ＋1';
  } else if (escaped) {
    s.gold += 35;
    msg = '罠を回避！ 35G獲得';
  } else {
    const d = Math.min(s.hp, Math.ceil(maxHP(s) * 0.18));
    s.hp -= d;
    msg = '罠で HP −' + d;
  }
  s.log.at(-1).event = msg;
  s.phase = 'verdict';
}
export function damage(s, act, n, crit = false) {
  if (act === 'potion') return 0;
  const { e, guarded } = s.duel;
  const raw = act === 'magic' ? stat(s, 3) * 0.94 + n + 5 - e.def * 0.44 : stat(s, 1) * 0.98 + n + 4 - e.def * 0.72;
  return Math.max(2, Math.round(raw * (act === 'guard' ? 0.45 : 1) * (crit ? 1.6 : 1) * (guarded ? 1.18 : 1)));
}
export function counter(s, act, n) {
  return Math.max(1, Math.round((s.duel.e.atk + n * 0.16 - stat(s, 2) * 0.42) * (act === 'guard' ? 0.35 : 1)));
}
export function swing(s, act = 'strike', rng = randomInt) {
  if (
    s.phase !== 'duel' ||
    !['strike', 'magic', 'guard', 'potion'].includes(act) ||
    (act === 'potion' && !s.potions)
  )
    return;
  const d = s.duel,
    e = d.e;
  const n = 1 + Math.floor((rng() * 20) / 1000);
  const crit = rng() < critical(s),
    dodge = rng() < evade(s);
  const dealt = damage(s, act, n, crit),
    enemy = Math.max(0, d.hp - dealt);
  const heal = act === 'potion' ? healing(s) : 0;
  const received = enemy > 0 && !dodge ? counter(s, act, n) : 0;
  const hp = Math.max(0, s.hp + heal - received);
  const prize = enemy === 0 && (e.elite || e.boss) ? item(rng) : null;
  d.move = {
    act,
    n,
    crit: act !== 'potion' && crit,
    dodge: dodge && enemy > 0,
    damage: dealt,
    received,
    heal,
    hp,
    enemy,
    prize,
  };
  s.phase = 'live';
}
export function settle(s) {
  if (s.phase !== 'live') return;
  if (s.duel.event) return explore(s);
  const d = s.duel,
    { e, move } = d;
  d.turn++;
  d.hp = move.enemy;
  s.hp = move.hp;
  if (move.act === 'potion') s.potions--;
  else d.guarded = move.act === 'guard';
  d.last = move;
  d.move = null;
  const entry = s.log.at(-1);
  entry.turns.push(move);
  if (!s.hp || !d.hp) {
    s.phase = 'verdict';
    if (s.hp) {
      s.defeated++;
      d.gold = 15 + (s.index + 1) * 3 + (e.boss ? 30 : e.elite ? 18 : 0);
      s.gold += d.gold;
      d.loot = move.prize ? equip(s, move.prize) : '';
      if (e.boss) {
        s.hp = Math.min(maxHP(s), s.hp + Math.ceil(maxHP(s) * 0.35));
        s.potions++;
      }
      entry.event = `${e.name} 撃破　${d.gold}G ${d.loot}`;
    } else entry.event = e.name + ' 敗北';
  } else {
    s.phase = 'duel';
    entry.event = e.name + ' と戦闘中';
  }
}
export const honor = (s) => (s.won ? '深淵の魔竜を討伐！' : '迷宮で力尽きた');
export function summary(s) {
  return [
    'DUNGEON JACKPOT',
    honor(s),
    `${s.index + 1}F　撃破 ${s.defeated}体　${s.gold}G　装備 ${s.equipment.length}個`,
    labels.map((l, i) => l + ' ' + s.stats[i]).join(' / '),
    ...s.log.map((e) => e.floor + 'F ' + e.route + '　' + e.event),
  ].join('\n');
}
