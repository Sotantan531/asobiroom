// CPU self-play. No synthetic results, no drawing, no clock or storage involved.
import { createMatch, apply } from '../src/game/engine';
import { decide } from '../src/game/cpu';
import { standings, type Action } from '../src/game/state';
import { holdTime } from '../src/game/timing';
import { TrialRun } from '../src/game/trials';
import { simulate } from '../src/mini/factory';
import { available } from '../src/mini/catalog';
import { seats } from '../src/game/random';
import { writeFileSync } from 'node:fs';

const n = +(process.argv[2] ?? 10000),
  path = process.argv[3],
  seed = +(process.argv[4] ?? 1201);
const bins = () => [0, 0, 0, 0];
const first = bins(),
  last = bins(),
  start = bins(),
  mini = bins(),
  miniWins = bins(),
  winnerMini = bins();
const branch: Record<string, number[]> = { 8: [0, 0], 32: [0, 0], 48: [0, 0], 61: [0, 0] };
const gate = [0, 0],
  attempts = [0, 0],
  itemUses = Array(18).fill(0),
  gameCount: Record<string, number> = {};
let rounds = 0,
  high = 0,
  t = 0,
  items = 0,
  uses = 0,
  swaps = 0,
  back = 0,
  reversal = 0,
  humanDelay = 0,
  turns = 0,
  firstGoal = 0;
const stats = ({ total = n } = {}) => ({
  deck: available,
  total,
  seed,
  avgRounds: rounds / total,
  maxRounds: high,
  seconds: t / total,
  secondsWithOneHuman: (t + humanDelay) / total,
  leadChanges: swaps / total,
  comebackFromLastRound: back / total,
  comebackFrom10Tiles: reversal / total,
  firstToTemple: firstGoal / total,
  bySeat: start,
  byOpeningRollOrder: first,
  byFinalRollOrder: last,
  byMiniWinsRank: miniWins,
  winnerRankCounts: winnerMini,
  avgMiniRankBySeat: mini.map((v) => v / rounds),
  uses,
  items,
  usesPerMatch: uses / total,
  usesPerTurn: uses / turns,
  itemUses,
  gateAttempts: gate.map((g, i) => attempts[i] / g),
  branch,
  gameCount,
  // Carry integer denominators when combining sequential blocks of four difficulty levels.
  ...(process.env.ISLAND_BLOCKS
    ? { counts: { rounds, t, humanDelay, swaps, back, reversal, firstGoal, turns, mini, gate, attempts } }
    : {}),
});
const checkpoint = (count: number) => {
  const json = JSON.stringify(stats({ total: count }), null, 2);
  if (path) writeFileSync(path, json + '\n');
  else if (count === n) console.log(json);
};
const input = [null, null, null, null];
for (let k = 0; k < n; k++) {
  const level = k % 4;
  const s = createMatch(
    { mode: 'adventure', humans: 1, heroes: [0, 1, 2, 3], level, game: 9 },
    Math.imul(seed + k, 65537) >>> 0,
  );
  const opening: number[] = [],
    worst = bins(),
    ranks = seats.map(bins);
  let prev = -1,
    temple = -1;
  for (let j = 0; s.stage.type !== 'finish'; j++) {
    if (j >= 2000) throw Error('stuck at ' + JSON.stringify(s.stage) + ' seed ' + k);
    const st = s.stage;
    let a: Action;
    if (st.type === 'play') {
      const { id, seed, duel } = s.challenge;
      gameCount[id] = (gameCount[id] || 0) + 1;
      const game = simulate(id, seed, s.challenge.players);
      let ticks = 0;
      while (!game.done && ticks++ < 6000) game.tick(input, level);
      if (!game.done) throw Error('simulation did not settle ' + id);
      t += ticks / 60 + 4.5;
      if (!duel) {
        if (!opening.length) opening.push(...game.order);
        game.order.forEach((id, i) => {
          mini[id] += i + 1;
          ranks[id][i]++;
        });
      }
      a = { kind: 'played', result: { order: game.order, scores: game.scores } };
    } else if (st.type === 'trial') {
      const v = new TrialRun(st.trial);
      while (!v.done) v.tick(input, level);
      t += v.ticks / 60 + 2.15;
      a = { kind: 'resolved', results: v.results };
    } else {
      t += holdTime(st);
      if (st.type === 'draw' && s.round > 1) {
        const order = standings(s);
        if (prev !== -1 && prev !== order[0]) swaps++;
        prev = order[0];
        for (const p of s.players) worst[p.id] = Math.max(worst[p.id], s.players[prev].pos - p.pos);
      }
      a = decide(s, level);
      if (a.kind === 'use') itemUses[s.players[s.active].bag[a.slot]]++;
      if (a.kind === 'roll') turns++;
      if (st.type === 'branch') branch[st.n][Number(a.kind === 'choose')]++;
      if (st.type === 'lock' && temple === -1) temple = s.active;
      if (s.active === 0 && ['branch', 'shop', 'turn', 'pick', 'lock'].includes(st.type)) humanDelay += 2;
      if (st.type === 'brief') humanDelay += 3;
    }
    if (!apply(s, a)) throw Error('invalid ' + JSON.stringify([a, s.stage, s.players[s.active]]));
  }
  const w = s.winner;
  firstGoal += Number(temple === w);
  start[w]++;
  first[opening.indexOf(w)]++;
  last[s.order.indexOf(w)]++;
  back += Number(prev >= 0 && prev !== w);
  reversal += Number(worst[w] >= 10);
  high = Math.max(high, s.round);
  rounds += s.round;
  miniWins[s.players.filter((p) => p.wins > s.players[w].wins).length]++;
  for (let i = 0; i < 4; i++) winnerMini[i] += ranks[w][i];
  for (const p of s.players) {
    if (p.coins < 0 || p.bag.length > 3 || p.pos < 0 || p.pos > 80) throw Error('invariant violated');
    for (let i = 0; i < 2; i++) {
      gate[i] += Number(p.attempts[i] > 0);
      attempts[i] += p.attempts[i];
    }
    items += p.collected;
    uses += p.uses;
  }
  if ((k + 1) % 100 === 0 || k + 1 === n) checkpoint(k + 1);
}
