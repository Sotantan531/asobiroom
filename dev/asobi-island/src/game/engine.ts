import { available, chooseGame, featureIds, gameInfo } from '../mini/catalog';
import { branches, gates, shops, tiles, zone } from './board';
import { roll } from './dice';
import { find, money, move, mystery, note, notice, useItem } from './interactions';
import { inventory, items } from './items';
import { integer, pick, seats, shuffle } from './random';
import {
  current,
  seatName,
  standings,
  type Action,
  type Config,
  type Match,
  type MatchResult,
  type Travel,
} from './state';

const newSeed = (s: Match) => integer(s, 0x100000000);
export function createMatch(config: Config, seed: number): Match {
  if (config.heroes.slice().sort().join('') !== '0123' || config.heroes.length !== 4)
    throw Error('Choose four unique explorers');
  if (!Number.isInteger(config.humans) || config.humans < 1 || config.humans > 4)
    throw Error('Invalid party size');
  const s: Match = {
    schema: 1,
    config: { ...config, heroes: [...config.heroes] },
    seed: seed >>> 0,
    seq: 0,
    stage: { type: 'tour' },
    players: seats.map((id) => ({
      id,
      hero: config.heroes[id],
      human: id < config.humans,
      pos: 0,
      coins: 10,
      earned: 0,
      bag: [],
      gate: [],
      attempts: [0, 0],
      misses: [],
      shield: -1,
      protection: -1,
      slow: false,
      distance: 0,
      wins: 0,
      medals: 0,
      lives: config.mode === 'survival' ? 2 : 1,
      pendingGate: 0,
      uses: 0,
      shortcuts: 0,
      points: 0,
      collected: 0,
    })),
    round: 1,
    active: 0,
    order: [...seats],
    orderIndex: 0,
    gameHistory: [],
    challenge: { id: config.game, players: [...seats], seed: 0, duel: false, teams: false },
    remaining: 0,
    reroll: false,
    used: false,
    mods: {},
    bridge: 3,
    brokenAt: 0,
    traps: [],
    log: [],
    after: 'end',
    pending: [],
    winner: -1,
    lastRound: [],
    eliminated: [],
  };
  if (config.mode !== 'adventure') newRound(s);
  return s;
}
function newRound(s: Match) {
  if (s.brokenAt && s.brokenAt < s.round) {
    s.bridge = 3;
    s.brokenAt = 0;
  }
  const { mode, game } = s.config,
    single = mode === 'free' || mode === 'record';
  const lead = Math.max(...s.players.map((p) => p.pos));
  const area = mode === 'king' ? Math.floor((s.round - 1) / 2) % 3 : -1;
  const candidates =
    mode === 'king' && s.round === 7
      ? featureIds
      : area !== -1
        ? available.filter((id) => gameInfo(id).area === area && !featureIds.includes(id))
        : available;
  const id =
    single && available.includes(game)
      ? game
      : chooseGame(
          s,
          lead,
          s.round,
          s.gameHistory,
          candidates,
          mode === 'king' ? 'king' : mode === 'adventure' ? 'board' : 'series',
        );
  s.challenge = {
    id,
    seed: newSeed(s),
    duel: false,
    teams: false,
    players: s.players.filter((p) => p.lives > 0).map((p) => p.id),
  };
  s.gameHistory.push(id);
  s.stage = { type: single ? 'brief' : 'draw' };
}
function duel(s: Match, n: number) {
  const peers = shuffle(
    s,
    seats.filter((i) => i !== s.active),
  );
  const players = [s.active, ...peers].slice(0, n === 73 || n === 50 ? 4 : 2);
  s.challenge = {
    id: chooseGame(s, n, 1, s.gameHistory),
    players,
    teams: n === 50,
    duel: true,
    seed: newSeed(s),
  };
  s.gameHistory.push(s.challenge.id);
  // The event has its own podium. Neither the movement order nor earned dice are reassigned.
  s.stage = { type: 'brief' };
}
function podium(s: Match, result: MatchResult) {
  const { players, teams, duel: bonus, id } = s.challenge;
  if (
    result.order.length !== 4 ||
    result.order.slice().sort().join(',') !== '0,1,2,3' ||
    result.scores.length !== 4 ||
    !result.scores.every(Number.isFinite)
  )
    return false;
  const order = result.order.filter((i) => players.includes(i));
  const gains = seats.map(() => 0);
  if (bonus) {
    if (teams) {
      const score = (a: number, b: number) => result.order.indexOf(a) + result.order.indexOf(b);
      const d = score(players[0], players[1]) - score(players[2], players[3]);
      const first = d === 0 ? Math.floor(players.indexOf(order[0]) / 2) : Number(d > 0);
      for (const seat of players) gains[seat] = Math.floor(players.indexOf(seat) / 2) === first ? 12 : 3;
    } else for (const [k, seat] of order.entries()) gains[seat] = [15, 6, 3, 1][k];
    for (const i of order) money(s.players[i], gains[i]);
  } else {
    s.order = order;
    s.orderIndex = 0;
    s.active = order[0];
    const last = order[order.length - 1],
      mode = s.config.mode;
    for (const [k, seat] of order.entries()) {
      const p = s.players[seat];
      const pts = [5, 3, 2, 1][k] * (mode === 'king' && s.round === 7 ? 2 : 1);
      if (mode === 'adventure') {
        gains[seat] = [6, 4, 3, 2][k];
        money(p, gains[seat]);
      } else gains[seat] = pts;
      p.points += pts;
      p.medals += order.length - 1 - k;
      p.wins += Number(k === 0);
    }
    if (mode === 'survival' && --s.players[last].lives === 0) s.eliminated.push(last);
  }
  note(s, gameInfo(id).title + '　1位 ' + seatName(s, order[0]));
  s.stage = { type: 'podium', scores: result.scores.slice(), order, gains };
  return true;
}
function afterPodium(s: Match) {
  if (s.challenge.duel) {
    nextSeat(s);
    return;
  }
  const { mode } = s.config;
  if (mode === 'adventure') {
    beginTurn(s);
    return;
  }
  const rounds = { free: 1, five: 5, ten: 10, king: 7, survival: Infinity, record: 1 }[mode];
  if (s.round >= rounds || (mode === 'survival' && s.eliminated.length >= 3)) {
    s.winner = standings(s)[0];
    s.active = s.winner;
    s.stage = { type: 'finish' };
  } else {
    s.round++;
    newRound(s);
  }
}

function nextSeat(s: Match) {
  if (++s.orderIndex >= s.order.length) {
    s.lastRound = standings(s);
    s.round++;
    newRound(s);
  } else beginTurn(s);
}
function beginTurn(s: Match) {
  s.active = s.order[s.orderIndex];
  s.remaining = 0;
  s.used = false;
  s.mods = {};
  s.reroll = false;
  s.pending = [];
  const p = current(s);
  if (p.pos === 80) {
    lock(s);
    return;
  }
  if (p.pendingGate) {
    gate(s, p.pos);
    return;
  }
  s.stage = { type: 'turn' };
}
function lock(s: Match) {
  const p = current(s);
  // Symmetric unopened locks. Only the server/engine draws a success, at selection time.
  if (s.order[0] === p.id && p.misses.length < 2) {
    const n = pick(
      s,
      [0, 1, 2].filter((i) => !p.misses.includes(i)),
    );
    p.misses.push(n);
    note(s, 'ミニゲーム1位！ はずれの鍵穴をひとつ除外');
  }
  s.stage = { type: 'lock' };
}
function unlock(s: Match, index: number) {
  const p = current(s);
  if (![0, 1, 2].includes(index) || p.misses.includes(index)) return false;
  if (integer(s, 3 - p.misses.length) === 0) {
    note(s, '最後の鍵で伝説の宝箱を開けた！');
    s.winner = p.id;
    s.stage = { type: 'treasure' };
  } else {
    p.misses.push(index);
    notice(s, '鍵が合わなかった！', '次は残った' + (3 - p.misses.length) + '個から選ぼう', 'bad');
  }
  return true;
}
function offer(s: Match, n: number) {
  const p = current(s);
  if (gates.includes(n) && !p.gate.includes(n)) {
    gate(s, n);
    return;
  }
  if (shops.includes(n)) {
    s.stage = { type: 'shop', n, offers: inventory(s, zone(n)) };
    return;
  }
  if (branches.includes(n)) {
    s.stage = { type: 'branch', n };
    return;
  }
  if (n === 80) {
    lock(s);
    return;
  }
  land(s);
}
function gate(s: Match, n: number) {
  const p = current(s);
  p.pendingGate = n;
  const count = ++p.attempts[n === 25 ? 0 : 1];
  s.remaining = 0;
  trial(s, n, [p.id], count);
}
function trial(s: Match, n: number, targets = [s.active], attempt = 1) {
  s.stage = { type: 'trial', trial: { n, targets, attempt, seed: newSeed(s) } };
}
function applyTravel(s: Match, moves: Travel[], stop: 'end' | 'visit' | 'arrive' | 'step' | 'gate' | 'next') {
  s.stage = { type: 'travel', moves, stop };
}
function advance(s: Match) {
  const p = current(s);
  if (s.remaining <= 0) {
    land(s);
    return;
  }
  let dest = p.pos;
  while (s.remaining > 0 && dest < 80) {
    dest++;
    s.remaining--;
    if (
      branches.includes(dest) ||
      shops.includes(dest) ||
      (gates.includes(dest) && !p.gate.includes(dest)) ||
      s.traps.some((t) => t.n === dest && t.owner !== p.id)
    )
      break;
  }
  applyTravel(s, [move(s, p.id, dest, 'step')], 'visit');
}
function visit(s: Match) {
  const p = current(s),
    n = p.pos;
  const index = s.traps.findIndex((t) => t.n === n && t.owner !== p.id);
  if (index !== -1) {
    const trap = s.traps.splice(index, 1)[0];
    if (p.shield !== -1) {
      const reflect = p.shield === 8;
      p.shield = -1;
      const other = s.players[trap.owner];
      if (reflect && other.pos < 80) s.pending.push(move(s, other.id, other.pos - 2, 'slip', false));
      notice(s, reflect ? '反射ミラー！' : 'バリア！', items[trap.item].name + 'を防いだ', 'good', 'resolve');
      return;
    }
    if (trap.item === 15) money(p, -3);
    const mv = move(s, p.id, n - (trap.item === 4 ? 2 : 3), 'slip', false);
    s.pending.push(mv);
    notice(s, items[trap.item].name + 'に引っかかった！', mv.to + 'マス目へ戻る', 'bad', 'end', undefined, n);
    return;
  }
  offer(s, n);
}
function arrive(s: Match) {
  const p = current(s);
  if (p.pos === 80) {
    lock(s);
    return;
  }
  if (gates.includes(p.pos) && !p.gate.includes(p.pos)) {
    gate(s, p.pos);
    return;
  }
  nextSeat(s);
}
function displace(s: Match, to: number, via: Travel['via'] = 'fly') {
  const p = current(s),
    n = p.pos;
  const mv = move(s, p.id, to, via);
  note(s, tiles[n].title + '　' + mv.to + 'マス目へ', n);
  s.remaining = 0;
  applyTravel(s, [mv], 'arrive');
}
function shop(s: Match, index: number) {
  if (s.stage.type !== 'shop' || !s.stage.offers.includes(index)) return false;
  const p = current(s),
    { price, name } = items[index];
  if (p.bag.length >= 3 || p.coins < price) return false;
  money(p, -price);
  p.bag.push(index);
  p.collected++;
  notice(s, name + 'を購入！', 'コイン −' + price + '枚', 'item', 'step', index);
  return true;
}
function branch(s: Match, n: number) {
  const p = current(s);
  if (n === 8 && p.coins < 8) return false;
  p.shortcuts++;
  if (n === 8) {
    money(p, -8);
    displace(s, 17, 'dolphin');
  }
  if (n === 32) s.stage = { type: 'pick', n };
  if (n === 48 || n === 61) trial(s, n);
  return true;
}
function choose(s: Match, n: number, index: number) {
  if (![0, 1, 2].includes(index)) return false;
  const p = current(s);
  if (n === 32) {
    const to = shuffle(s, [42, 35, 28])[index];
    if (to === 35) money(p, 20);
    s.pending.push(move(s, p.id, to, 'portal'));
    notice(
      s,
      ['太陽', '月', '星'][index] + 'の扉',
      to + 'マス目へ' + (to === 35 ? ' ＋20枚' : ''),
      to === 28 ? 'bad' : 'good',
      'arrive',
      undefined,
      n,
    );
  } else if (n === 43) {
    if (index === 0) find(s, 1, '青のクリスタル');
    if (index === 1) notice(s, '赤のクリスタル', 'コイン' + money(p, 16) + '枚を発見！');
    if (index === 2) displace(s, n + 4, 'spring');
  } else if (n === 7) {
    const val = shuffle(s, [0, 1, 2])[index];
    if (val === 1) notice(s, 'あまいヤシの実', 'コイン' + money(p, 10) + '枚をゲット！');
    else {
      const ok = val === 0;
      const mv = move(s, p.id, n + (ok ? 6 : -3), ok ? 'spring' : 'slip');
      s.pending.push(mv);
      notice(
        s,
        ok ? '黄金のヤシの実！' : 'こつん！ 直撃だ！',
        mv.to + 'マス目へ',
        ok ? 'good' : 'bad',
        'arrive',
        undefined,
        n,
      );
    }
  } else return false;
  return true;
}
function land(s: Match) {
  const p = current(s),
    n = p.pos,
    t = tiles[n],
    around = (lo: number, hi: number) => s.players.filter((q) => q.pos >= lo && q.pos <= hi).map((q) => q.id);
  switch (t.kind) {
    case 'coin':
      notice(s, 'コインを発見！', '＋' + money(p, Number(t.title.match(/\d+/)![0])) + '枚');
      return;
    case 'advance':
    case 'back':
      displace(
        s,
        n + (t.kind === 'advance' ? 1 : -1) * parseInt(t.title),
        t.kind === 'advance' ? 'fly' : 'slip',
      );
      return;
    case 'item':
      find(s, n === 66 ? 1 : n === 76 ? 2 : 0, t.title);
      return;
    case 'mystery':
      if (n !== 78) {
        mystery(s, n);
        return;
      }
      break;
    case 'reroll':
      s.reroll = true;
      s.used = true;
      s.mods = {};
      notice(s, 'もう一度！', '白いサイコロを1つ振れるよ', 'action', 'roll');
      return;
    case 'duel':
      duel(s, n);
      return;
    case 'goal':
      lock(s);
      return;
  }
  switch (n) {
    case 7:
    case 43:
      s.stage = { type: 'pick', n };
      return;
    case 18:
      trial(s, n, around(14, 20));
      return;
    case 21:
    case 53:
    case 64:
    case 74:
      trial(s, n);
      return;
    case 28: {
      const effect = integer(s, 3);
      if (effect === 0 && p.bag.length) {
        const lost = p.bag.splice(integer(s, p.bag.length), 1)[0];
        notice(s, 'いたずらザル！', items[lost].name + 'を取られた！', 'bad', 'end', lost);
      } else if (effect === 2) find(s, 1, 'サルからプレゼント！');
      else notice(s, 'いたずらザル！', 'コインを' + -money(p, -6) + '枚取られた！', 'bad');
      return;
    }
    case 37:
      trial(s, n, around(33, 37));
      return;
    case 45: {
      if (s.bridge === 0) {
        notice(s, '修復中の吊り橋', '仮の板を渡って無事に到着！', 'action');
        return;
      }
      s.bridge--;
      if (s.bridge === 0) {
        s.brokenAt = s.round;
        s.pending = around(44, 46).map((id) => move(s, id, 38, 'fall'));
        notice(s, '吊り橋が崩れた！', '橋の上の' + s.pending.length + '人が落下！', 'bad', 'end', undefined, n);
      } else notice(s, '吊り橋がきしんだ！', 'あと' + s.bridge + '回止まると崩れるよ', 'action');
      return;
    }
    case 62:
      displace(s, pick(s, [73, 68, 65, 58]), 'spring');
      return;
    case 72:
      trial(s, n, around(56, 79));
      return;
    case 78: {
      const to = pick(s, [80, 79, 78, 75]);
      if (to === 78) notice(s, '最後の運試し', '今回はその場でひと休み。', 'action');
      else displace(s, to, 'portal');
      return;
    }
    default:
      note(s, n + 'マス目に到着');
      nextSeat(s);
  }
}
function resolve(s: Match, results: number[]) {
  if (
    s.stage.type !== 'trial' ||
    results.length !== 4 ||
    results.some((v) => !Number.isInteger(v) || v < 0 || v > 3)
  )
    return false;
  const p = current(s),
    { n, targets, attempt } = s.stage.trial;
  const rank = results[p.id],
    ok = rank > 0;
  if (n === 25 || n === 55) {
    const success = ok || attempt >= 3;
    if (success) {
      p.gate.push(n);
      p.pendingGate = 0;
      money(p, 5);
    }
    notice(
      s,
      success ? '関門突破！' : 'もうひと息！',
      success
        ? 'コイン＋5枚　次は' + (n === 25 ? 'ジャングル' : '火山') + 'へ！'
        : '次の手番で再挑戦。少しやさしくなるよ。',
      success ? 'good' : 'bad',
    );
    return true;
  }
  if (n === 48 || n === 61) {
    const val = n === 48 ? [44, 51, 53, 55][rank] : [57, 67, 71, 71][rank];
    const label =
      n === 48
        ? ['MISS', 'GOOD', 'GREAT', 'PERFECT'][rank]
        : ['線路が崩れた！', '銀の線路！', '金の線路！', '金の線路！'][rank];
    s.pending = [move(s, p.id, val, n === 48 ? 'vine' : 'cart')];
    s.remaining = 0;
    notice(s, label, val + 'マス目へ！', ok ? 'good' : 'bad', 'arrive', undefined, n);
    return true;
  }
  const moves: Travel[] = [];
  for (const seat of targets) {
    const q = s.players[seat],
      success = results[seat] > 0;
    const destination =
      n === 18
        ? q.pos + (success ? 3 : -4)
        : n === 21
          ? success
            ? q.pos
            : 15
          : n === 37
            ? q.pos - (success ? 0 : 5)
            : n === 53
              ? q.pos - (success ? 0 : 3)
              : n === 64
                ? success
                  ? q.pos
                  : 59
                : n === 72
                  ? q.pos - (success ? 0 : 4)
                  : n === 74
                    ? success
                      ? 69
                      : 61
                    : q.pos;
    if (destination !== q.pos) moves.push(move(s, seat, destination, destination > q.pos ? 'spring' : 'fall'));
  }
  s.pending = moves;
  const self = moves.find((t) => t.seat === p.id);
  const result = targets.length > 1 ? targets.filter((i) => results[i] !== 0).length + '人成功！　' : '';
  notice(
    s,
    ok ? (n === 53 ? 'つるから脱出！' : n === 74 ? '岩につかまった！' : '成功！') : 'しまった！',
    result + (self && self.to !== n ? seatName(s) + 'は' + self.to + 'マス目へ' : 'そのままキープ！'),
    ok ? 'good' : 'bad',
    'arrive',
    undefined,
    n,
  );
  return true;
}
function continued(s: Match) {
  switch (s.after) {
    case 'turn':
    case 'roll':
      s.stage = { type: 'turn' };
      break;
    case 'step':
      if (s.remaining > 0) advance(s);
      else nextSeat(s);
      break;
    case 'arrive':
      arrive(s);
      break;
    case 'resolve':
      offer(s, current(s).pos);
      break;
    case 'land':
      land(s);
      break;
    default:
      nextSeat(s);
  }
}
function next(s: Match) {
  const phase = s.stage;
  switch (phase.type) {
    case 'tour':
      newRound(s);
      break;
    case 'draw':
      s.stage = { type: 'brief' };
      break;
    case 'brief':
      s.stage = { type: 'play' };
      break;
    case 'podium':
      afterPodium(s);
      break;
    case 'dice':
      s.remaining = phase.toss.total;
      advance(s);
      break;
    case 'travel':
      if (phase.stop === 'visit') visit(s);
      else if (phase.stop === 'arrive') arrive(s);
      else if (phase.stop === 'next') continued(s);
      else nextSeat(s);
      break;
    case 'notice':
      if (s.pending.length) applyTravel(s, s.pending.splice(0), 'next');
      else continued(s);
      break;
    case 'treasure':
      s.stage = { type: 'finish' };
      break;
    default:
      return false;
  }
  return true;
}
function perform(s: Match, a: Action) {
  const phase = s.stage,
    p = current(s);
  switch (a.kind) {
    case 'next':
      return next(s);
    case 'played':
      return phase.type === 'play' && podium(s, a.result);
    case 'resolved':
      return resolve(s, a.results);
    case 'roll': {
      if (phase.type !== 'turn') return false;
      const toss = roll(s, s.reroll ? 3 : s.order.indexOf(p.id), s.reroll ? 1 : s.round, {
        ...s.mods,
        slow: p.slow,
      });
      p.slow = false;
      s.mods = {};
      s.stage = { type: 'dice', toss };
      note(s, (toss.match ? 'ゾロ目！ ' : '') + toss.total + 'マス進む');
      return true;
    }
    case 'use':
      return phase.type === 'turn' && useItem(s, a.slot, a.target);
    case 'choose':
      if (phase.type === 'branch') return a.index === 0 && branch(s, phase.n);
      if (phase.type === 'pick') return choose(s, phase.n, a.index);
      if (phase.type === 'lock') return unlock(s, a.index);
      return false;
    case 'buy':
      return shop(s, a.item);
    case 'pass':
      if (phase.type !== 'branch' && phase.type !== 'shop') return false;
      if (s.remaining > 0) advance(s);
      else nextSeat(s);
      return true;
  }
  return false;
}
/** The caller must be authoritative for 'played' and 'resolved'. Network packets never carry them. */
export function apply(s: Match, a: Action) {
  const ok = perform(s, a);
  if (ok) s.seq++;
  return ok;
}
/** Privileged navigation stays in the DEV build. Normal state uses only apply(). */
export function landOnCurrent(s: Match) {
  offer(s, current(s).pos);
}
