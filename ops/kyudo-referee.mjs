// All mutable fields in this file belong to one match. The Worker persists
// committed events. No client-controlled hit, distance or rank enters scoring.
import {
  PROTOCOL, TURN_MS, REJOIN_MS, WAIT_MS, REVIEW_MS, HYBRID_END, SERVER_MIND,
  matchOptions, onlineRoster, eventTarget, lineAt, equipment, sampleDraw, moveAim, isEnteki,
} from '../kyudo-range/online-rules.js?v=kyudo20261227';
import { TEMPO, TARGET, STAGES, solveRelease, shotVerdict } from '../kyudo-range/flight.js?v=kyudo20261227';
import { anchorAt, drawAlong } from '../kyudo-range/anchor.js?v=kyudo20261227';

export const RESULT_TTL = 120_000;
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const player = (name, ticket, now) => ({
  name, ticket, ready: false, roster: null, absentUntil: now + REJOIN_MS,
});

export function createRoom({ code, options, kind, name, ticket }, now) {
  return {
    code, kind, options: matchOptions(options), rev: 1, phase: 'lobby', expires: now + WAIT_MS,
    players: [player(name, ticket, now)], winner: null, reason: '', first: null,
    turn: null, round: null, last: null, history: [], serial: 0,
  };
}

export function joinRoom(r, { kind, name, ticket }, now) {
  if (r.kind !== kind || r.phase !== 'lobby' || r.players.length !== 1 || now >= nextEvent(r)) return false;
  r.players.push(player(name, ticket, now));
  r.expires = now + WAIT_MS;
  r.rev++;
  return true;
}

export function nextEvent(r) {
  if (r.phase === 'ended') return r.expires;
  return Math.min(r.expires, ...r.players.map((p) => p.absentUntil ?? Infinity));
}

export function publicRoom(r, seat, now, protocol = PROTOCOL) {
  return {
    type: 'state', protocol, seat, now, code: r.code, options: r.options,
    rev: r.rev, phase: r.phase, expires: r.expires, round: r.round, turn: r.turn,
    last: r.last, history: r.history, winner: r.winner, reason: r.reason,
    players: r.players.map(({ name, ready, roster, absentUntil }) => ({ name, ready, roster, absentUntil })),
  };
}

function end(r, winner, reason, now) {
  r.phase = 'ended';
  r.winner = winner;
  r.reason = reason;
  r.expires = now + RESULT_TTL;
  r.turn = null;
}

export function forfeit(r, seat, reason, now) {
  if (r.phase === 'ended') return false;
  end(r, r.phase === 'playing' ? 1 - seat : null, reason, now);
  r.rev++;
  return true;
}

export function expireRoom(r, now) {
  if (r.phase === 'ended' || now < nextEvent(r)) return false;
  const absent = r.players.findIndex((p) => p.absentUntil != null && p.absentUntil <= now);
  if (absent >= 0 && r.players[absent].absentUntil <= r.expires) {
    return forfeit(r, absent, 'disconnect', now);
  }
  return forfeit(r, r.turn?.seat, r.phase === 'lobby' ? 'waiting' : 'time', now);
}

export function presence(r, seat, present, now) {
  if (r.phase === 'ended') return false;
  const p = r.players[seat];
  if ((p.absentUntil == null) === present) return false;
  p.absentUntil = present ? null : now + REJOIN_MS;
  // Before the first arrow a disconnected seat must explicitly confirm
  // again. A peer cannot start a match against an absent player.
  if (!present && r.phase === 'lobby') p.ready = false;
  r.rev++;
  return true;
}

function newRound(r, kind, no) {
  const o = r.options;
  const lanes = () => [0, 1].map(() => Array.from({ length: o.lanes }, () => []));
  r.round = {
    kind, no, cursor: 0,
    arrows: kind === 'regular' ? o.arrows : kind === 'team' ? o.tieArrows : 1,
    hits: [0, 0], points: [0, 0], distances: [null, null],
    rows: lanes(), scores: lanes(),
  };
}

function newTurn(r, at, rng) {
  const { options, round } = r;
  const pair = Math.floor(round.cursor / 2);
  // Each pair uses the same crosswind and initial aim. Swap initiative each
  // tie to avoid a fixed advantage for the second archer.
  const second = round.cursor % 2;
  const seat = second ? 1 - r.first : r.first;
  const { lane, slot, arrow, gender } = lineAt(r.players[seat].roster, round.arrows, pair);
  const wind = second ? r.last.turn.wind : (rng() * 2 - 1) * (isEnteki(options.target) ? STAGES.enteki.wind : 1.35);
  const initial = second ? r.last.turn.initial : { x: 0.03 + rng() * 0.008, y: -(0.006 + rng() * 0.009) };
  r.turn = {
    id: ++r.serial, at, seat, lane, slot, gender, arrow,
    target: eventTarget(options, round), kind: round.kind, no: round.no,
    wind, initial, aim: { ...initial }, began: null, focus: null,
    movedAt: at, charge: 0, speed: 0,
  };
  r.expires = at + TURN_MS;
}

function finishRound(r, now) {
  const { round, options: o } = r;
  const enkin = round.kind === 'enkin';
  // A grounded arrow is below every measurable arrow. Two invalid arrows
  // or equal millimetre readings require another shared-target shoot-off.
  const scores = enkin ? round.distances.map((d) => d == null ? -Infinity : -d) :
    o.target === 'enteki' && round.points[0] !== round.points[1] ? round.points : round.hits;
  r.history.push(round);
  // Preserve regulation and the latest ties, keeping long shoot-offs bounded
  // without choosing a winner after an arbitrary number of arrows.
  if (r.history.length > 14) r.history.splice(1, 1);
  if (scores[0] !== scores[1]) {
    end(r, scores[0] > scores[1] ? 0 : 1, round.kind, now);
    return;
  }
  let kind = round.kind;
  if (kind === 'regular') kind = o.tie === 'hybrid' ? 'izume' : o.tie;
  if (kind === 'izume' && o.tie === 'hybrid' && round.kind === kind && round.no >= HYBRID_END) kind = 'enkin';
  r.first = 1 - r.first;
  newRound(r, kind, kind === round.kind ? round.no + 1 : 1);
}

export function releaseShot(turn, cfg, now, rng = random) {
  // Keep this release local to its room. A Worker can alternate between
  // different distances and faces while the shared TARGET stays at 28 m.
  cfg = equipment(cfg, turn.target);
  const targetX = isEnteki(turn.target) ? 0 : TARGET.x;
  const state = sampleDraw(turn, cfg, now);
  const { phase, age, charge, sway, kai, focus } = state;
  const early = state.phase !== 'kai';
  const anchor = !early || (phase === 'hiki' && age > TEMPO.daisan)
    ? anchorAt(cfg, turn.aim, sway, turn.wind, charge, targetX) : undefined;
  const form = drawAlong(cfg, phase, age, targetX, 0, 1, anchor);
  const shot = solveRelease(cfg, form, turn.aim, turn.wind, charge, kai, sway, rng, { ...TARGET, x: targetX });
  const verdict = shotVerdict(shot, kai, charge, focus, cfg, early, !!shot.ground, turn.target, SERVER_MIND);
  const distance = shot.ground ? null : Math.round(shot.error * 1000);
  return {
    turn, at: now, until: now + Math.ceil(shot.contactTime * 1000) + REVIEW_MS, targetX,
    shot, verdict, distance, early,
  };
}

function commit(r, cfg, now, rng) {
  const { round, turn } = r;
  const last = r.last = releaseShot(turn, cfg, now, rng);
  const seat = turn.seat;
  // A near match persisted before protocol v2 only has the hit ledger.
  if (!round.scores) {
    round.scores = round.rows.map((lanes) => lanes.map((row) => row.map(Number)));
    round.points = round.hits.slice();
  }
  const points = turn.target === 'enteki' ? last.verdict.points : Number(last.verdict.hit);
  round.points[seat] += points;
  round.scores[seat][turn.lane].push(points);
  if (last.verdict.hit) round.hits[seat]++;
  round.rows[seat][turn.lane].push(last.verdict.hit);
  if (round.kind === 'enkin') round.distances[seat] = last.distance;
  round.cursor++;
  if (round.cursor === 2 * r.options.lanes * round.arrows) finishRound(r, now);
  if (r.phase !== 'ended') newTurn(r, last.until, rng);
}

const fields = {
  ready: ['type', 'roster'],
  unready: ['type'],
  skip: ['type', 'id'],
  begin: ['type', 'id'],
  aim: ['type', 'id', 'x', 'y'],
  release: ['type', 'id', 'x', 'y'],
  leave: ['type'],
};

export function referee(r, seat, packet, now, rng = random) {
  if (expireRoom(r, now)) return 'state';
  const op = packet?.type;
  if (typeof op !== 'string' || !Object.hasOwn(fields, op) ||
      Object.keys(packet).some((k) => !fields[op].includes(k)) ||
      r.phase === 'ended' || !r.players[seat] || r.players[seat].absentUntil != null) return 'invalid';
  if (op === 'leave') {
    forfeit(r, seat, 'leave', now);
    return 'state';
  }
  if (r.phase === 'lobby') {
    const p = r.players[seat];
    if (op === 'unready' && p.ready) p.ready = false;
    else if (op === 'ready' && !p.ready && r.players.length === 2 && r.players.every((a) => a.absentUntil == null)) {
      const roster = onlineRoster(packet.roster, r.options, p.name);
      if (!roster || packet.roster.length !== r.options.lanes) return 'invalid';
      p.roster = roster;
      p.ready = true;
    } else return 'invalid';
    if (r.players.length === 2 && r.players.every((a) => a.ready && a.absentUntil == null)) {
      r.phase = 'playing';
      r.first = rng() < 0.5 ? 0 : 1;
      newRound(r, 'regular', 1);
      newTurn(r, now + 500, rng);
    }
  } else {
    const t = r.turn;
    if (t.seat !== seat || t.id !== packet.id || now < t.at + TEMPO.prep * 1000) return 'invalid';
    // Both screens can finish nocking early. Keep the original breath
    // clock, draw, and expiry so skipping cannot grant a timing bonus.
    if (op === 'skip' && isEnteki(t.target) && t.began == null && !t.skipped) {
      t.skipped = true;
    } else if (op === 'begin' && t.began == null) {
      const breath = (now - t.at) / 1000 - TEMPO.prep;
      t.began = t.movedAt = now;
      t.focus = 1 - Math.abs(Math.cos(breath * 2 * Math.PI / 2.6));
    } else if (t.began != null && (op === 'aim' || op === 'release')) {
      const cfg = equipment(r.players[seat].roster[t.lane], t.target);
      if (!moveAim(t, cfg, packet.x, packet.y, now)) return 'invalid';
      if (op === 'aim') return 'aim';
      commit(r, cfg, now, rng);
    } else return 'invalid';
  }
  r.rev++;
  return 'state';
}
