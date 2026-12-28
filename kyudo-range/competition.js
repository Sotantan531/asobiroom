// Game-specific tournament formats. Slot numbers are zero based internally.
import { compareEnkin } from './sen.js?v=kyudo20261229';
export const MAX_LANES = 6;
export const LANE_SPACING = 1.5;
export const POSITIONS_BY_SIZE = {
  1: ['射手'],
  2: ['大前','落'],
  3: ['大前', '中', '落'],
  4: ['大前', '弐的', '落前', '落'],
  5: ['大前', '弐的', '中', '落前', '落'],
  6: ['大前', '弐的', '参的', '四的', '落前', '落'],
};
export function selectTarget(cfg, match) {
  if (match?.phase === 'enkin') return 'line';
  return match?.phase === 'izume' && cfg.izumeSmallAt > 0 && match.izume >= cfg.izumeSmallAt
    ? 'small' : cfg.target;
}
export function placeRoster(candidates, lanes, fields) {
  let cursor = 0, gender;
  return candidates.map(person => {
    // A new division starts at the next field, including incomplete stands.
    if (gender && gender !== person.gender) cursor = Math.ceil(cursor / lanes) * lanes;
    gender = person.gender;
    const stand = Math.floor(cursor / lanes);
    const slot = { lane: cursor++ % lanes, field: fields[stand % fields.length], block: Math.floor(stand / fields.length) };
    return { ...person, slot };
  });
}

export function splitCutoff(teams, count) {
  const ordered = [...teams].sort((a,b) => b.score - a.score);
  const cutoff = ordered[count - 1].score;
  const above = ordered.filter(p => p.score > cutoff);
  const tied = ordered.filter(p => p.score === cutoff);
  return { ordered, above, tied, slots: count - above.length, cutoff };
}

export const millimetres = r => Number.isFinite(r.distance) ? Math.round(r.distance * 1000) : Infinity;
export function compareDistance(a,b) {
  return compareEnkin(a,b);
}
export const tieSize=(cfg,index=0)=>cfg.battle==='team' && cfg.tieArrows===2 && index>0 ? 1 : cfg.tieArrows;
export function distanceGroups(results) {
  const groups = [];
  for (const r of [...results].sort(compareDistance)) {
    if (groups.length && compareDistance(groups.at(-1)[0], r) === 0) groups.at(-1).push(r);
    else groups.push([r]);
  }
  return groups;
}

export function leagueDraw(finalists) {
  if (finalists.length !== 8 || new Set(finalists.map(t => t.id)).size !== 8) throw Error('決勝リーグは8枠です');
  const teams = finalists.map(r => ({ ...r, qualifyingHits: r.score, wins: 0, losses: 0, hits: 0, score: 0 }));
  const pairs = [];
  let ring = teams.map(r => r.id);
  for (let round = 0; round < 7; round++) {
    pairs.push(ring.slice(0,4).map((id,i) => [id, ring[7-i]]));
    ring = [ring[0], ring.at(-1), ...ring.slice(1,-1)];
  }
  return { teams, pairs, logs: [], round: 0, pairIndex: 0 };
}

export function recordLeague(league, a, b, sa, sb, ties = []) {
  if (league.logs.some(r => [r.a,r.b].includes(a.id) && [r.a,r.b].includes(b.id))) throw Error('対戦記録の重複');
  const [x, y] = ties.at(-1) || [sa,sb];
  if (x === y) throw Error('同中は競射で決着が必要です');
  const winner = x > y ? a : b;
  winner.wins++;
  winner.score += 2;
  (winner === a ? b : a).losses++;
  // Only scheduled arrows count towards aggregate hits.
  a.hits += sa;
  b.hits += sb;
  league.logs.push({ round: league.round + 1, a:a.id, b:b.id, sa, sb, ties, winner:winner.id });
}

export function rankedGroups(teams, value = t => t.score, second = t => t.hits) {
  const sorted = [...teams].sort((a,b) => value(b) - value(a) || second(b) - second(a));
  const groups = [];
  for (const team of sorted) {
    const prior = groups.at(-1)?.[0];
    if (prior && value(prior) === value(team) && second(prior) === second(team)) groups.at(-1).push(team);
    else groups.push([team]);
  }
  return groups;
}
