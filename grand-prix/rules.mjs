// A tournament stores inputs only. Scores, ties and the next seat are always
// derived from completed turns, including after restoring a local save.
import { disciplines, sport, sportScore } from './sport-shared.mjs';
export const events = Object.freeze({
  gunman: {
    title: '早撃ちガンマン', mode: '一発勝負', url: 'gunman.html',
    rules: 'FIRE! の合図で画面をタップ、またはスペースキー。反応が速いほど上位。100ms未満の予測撃ち、お手つき、時間切れは失格です。',
    min: 1000, max: 50000, direction: -1, format: value => (value / 10).toFixed(1) + ' ms'
  },
  'new-year-jump': {
    title: '年越しジャンプ', mode: '頂点の誤差', url: 'new-year-jump/index.html',
    rules: '途中で消える時計を頼りに、年越しの0.3秒前にジャンプボタンかスペースキー。跳んだ頂点と午前0時の差が小さいほど上位。未入力は失格です。',
    min: 0, max: 12000, direction: -1, format: value => '誤差 ' + value + ' ms'
  },
  'crystal-pop': {
    title: 'クリスタル・ポップ', mode: '5手のスコア', url: 'crystal-pop/index.html',
    rules: '隣の宝石を順にタップするかスワイプで交換。同色を3つ以上並べよう。全員同じ初期盤面から5手で高得点を狙います。',
    min: 0, max: 100000000, direction: 1, format: value => value.toLocaleString('ja-JP') + ' 点'
  },
  darts: {
    title: 'FLIGHTLINE DARTS', mode: '3投勝負', url: 'darts/index.html',
    rules: '盤の下半分から上へ短くスワイプかドラッグ。PCは矢印で位置を調整し、Spaceで強さを決めて離そう。全員20 gで3投の合計を競います。ブルは内外50点、トリプル20は60点。最高180点です。',
    min: 0, max: 180, direction: 1, format: value => value + ' 点'
  },
  'otoshidama-gacha': {
    title: 'お年玉ガチャ', mode: '運試し', url: 'otoshidama-gacha/index.html',
    rules: 'ポチ袋を一度だけ開こう。ゲーム内のレア度が高いほど上位。同じレア度なら同順位。通常の図鑑には登録されません。',
    min: 0, max: 5, direction: 1, format: value => ['N', 'R', 'SR', 'SSR', 'UR', 'SECRET'][value], luck: true
  },
  ...disciplines
});

export const payouts = [100, 75, 50, 30];
export const lengths = [2, 3, 5];
export const key = 'asobiroom.grand-prix.v1';
const own = (obj,k) => Object.prototype.hasOwnProperty.call(obj,k);
export const nameOK = s => typeof s === 'string' && s.trim() === s && s.length > 0 &&
  s.length <= 16 && !/[\p{Cc}\p{Bidi_Control}<>]/u.test(s);
const validEvent = id => typeof id === 'string' && own(events, id);
// Totals unreachable with three singles/doubles/triples, bulls or misses.
const impossibleVisits = new Set([163,166,169,172,173,175,176,178,179]);
export const validScore = (id,n) => validEvent(id) && (n===null || (Number.isSafeInteger(n) &&
  n>=events[id].min && n<=events[id].max && (id!=='darts' || !impossibleVisits.has(n)) &&
  (!sport(id) || sportScore(id,n))));

// Legacy callers have a five-title draw. The championship foyer selects
// the whole pool, with the same without-replacement and no-repeat rules.
export const championship = (count,luck,random=Math.random) => drawCourse(count,luck,random,true);
export function drawCourse(count, luck, random = Math.random, full = false) {
  const pool = Object.keys(events).filter(id => (full||!sport(id)) && (luck||!events[id].luck));
  const order = [];
  let bag = [];
  for (let i = 0; i < count; i++) {
    if (!bag.length) bag = [...pool];
    const candidates = bag.filter(id => id !== order.at(-1));
    const selected = candidates[Math.floor(random() * candidates.length)];
    order.push(selected);
    bag.splice(bag.indexOf(selected), 1);
  }
  return order;
}

export const tournamentID=value=>typeof value==='string'&&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export function create(names, team, course, seed) {
  if (!Array.isArray(names) || !names.every(nameOK) || ![2,3,4].includes(names.length) ||
      new Set(names).size !== names.length || typeof team !== 'boolean' || (team && names.length !== 4) ||
      !Array.isArray(course) || !lengths.includes(course.length) || !course.every(validEvent) ||
      !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('大会設定が正しくありません。');
  return { version: 1, names, team, course, seed, turns: [], round: 0 };
}

export function standings(state) {
  const { names, team, course, turns, round } = state;
  const players = names.map((name, i) => ({ name, i, group: team ? i % 2 : i, total: 0 }));
  const groups = team ? ['チーム A','チーム B'] : names;
  const table = groups.map((name, i) => ({ name, i, total: 0, rank: 1 }));
  const races = [];
  let live = players, contenders = [], index = 0;
  for (let r = 0; r <= round; ++r) {
    const sprint = r >= course.length;
    const id = sprint ? 'gunman' : course[r];
    const seats = live.filter(p => !sprint || contenders.includes(p.group));
    // Rotate the starter so the first person does not always have to go blind.
    const start = r % seats.length;
    const order = seats.slice(start).concat(seats.slice(0,start));
    const results = [];
    for (const player of order) {
      const turn = turns[index++];
      if (!turn) return { races, table, players, id, next: player, order, results, sprint };
      if (turn.retired) {
        player.retired = true;
        live = live.filter(p => p !== player);
      }
      results.push({ player, ...turn });
    }
    const higher = (a,b) => a.score !== null && (b.score === null || (a.score - b.score) * events[id].direction > 0);
    for (const row of results) {
      row.rank = row.score === null ? null : 1 + results.filter(other => higher(other,row)).length;
      row.points = row.rank === null ? 0 : payouts[row.rank - 1];
      if (!sprint) {
        row.player.total += row.points;
        table.find(g => g.i === row.player.group).total += row.points;
      }
    }
    results.sort((a,b) => (a.rank ?? 5) - (b.rank ?? 5));
    races.push({ id, results, sprint });
    for (const group of table) {
      group.out = !live.some(p => p.group === group.i);
      if (sprint && contenders.includes(group.i)) {
        // Tiebreak points compare tied leaders only. Keep their GP totals intact.
        group.sprint = results.filter(row => row.player.group === group.i).reduce((n,row) => n + row.points,0);
      }
    }
    const cmp = (a,b) => Number(a.out)-Number(b.out) || b.total-a.total || (b.sprint||0)-(a.sprint||0);
    table.sort(cmp);
    for (const row of table) row.rank = row.out ? null : 1 + table.filter(other => cmp(other,row) < 0).length;
    contenders = table.filter(g => g.rank === 1).map(g => g.i);
  }
  const decided = table.filter(g => !g.out).length <= 1 ||
    (round + 1 >= course.length && (contenders.length <= 1 || round >= course.length));
  return { races, table, players, results: races.at(-1).results, id: races.at(-1).id, decided, sprint: races.at(-1).sprint };
}

export function record(state, i, score, retired = false) {
  const { next, id } = standings(state);
  if (!next || next.i !== i || !validScore(id, score) || typeof retired !== 'boolean' ||
    (retired && score !== null)) throw Error('この結果は登録できません。');
  return { ...state, turns: [...state.turns, { i, score, retired }] };
}

export function advance(state) {
  const { next, decided } = standings(state);
  if (next || decided) throw Error('次の種目はありません。');
  return { ...state, round: state.round + 1 };
}

export function restore(raw) {
  const save = JSON.parse(raw);
  if (save.version !== 1 || !Array.isArray(save.turns) || save.turns.length > 24) throw Error('保存形式が異なります。');
  let state = create(save.names, save.team, save.course, save.seed);
  if(tournamentID(save.tournament))state.tournament=save.tournament;
  if(save.luck===true)state.luck=true;
  for (const turn of save.turns) {
    if (!standings(state).next) state = advance(state);
    state = record(state, turn.i, turn.score, turn.retired);
  }
  if (state.round < save.round) state = advance(state);
  if (save.round !== state.round) throw Error('大会記録が不正です。');
  return state;
}
