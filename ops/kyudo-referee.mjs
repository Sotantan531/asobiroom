// Every mutable field belongs to one room. Protocol 3 separates two fields
// and validates timed gestures. In-flight v1/v2 rooms retain their clocks.
import {
  PROTOCOL, TURN_MS, REJOIN_MS, WAIT_MS, REVIEW_MS, HYBRID_END, SERVER_MIND,
  matchOptions, scoreOrder, onlineRoster, eventTarget, lineAt, equipment, sampleDraw, moveAim, isEnteki,
} from '../kyudo-range/online-rules.js?v=kyudo20261227';
import { handoff, setLine, turnAngle } from '../kyudo-range/online-interval.js?v=kyudo20261227';
import { beginStroke, strokeBatch, validTime } from '../kyudo-range/online-stroke.js?v=kyudo20261227';
import { TEMPO, TARGET, STAGES, solveRelease, solveForOffset, shotVerdict } from '../kyudo-range/flight.js?v=kyudo20261227';
import { entekiLaneX, entekiTargetX } from '../kyudo-range/targets.js?v=kyudo20261227';
import { anchorAt, drawAlong, entekiYaw } from '../kyudo-range/anchor.js?v=kyudo20261227';
import { timingFor } from '../kyudo-range/shooting-profile.js?v=kyudo20261227';
import { compareMetres, compareEnkin, groundMeasurements } from '../kyudo-range/sen.js?v=kyudo20261227';
import { athlete, prepareAttempt, condition, remember } from '../kyudo-range/athletes.js?v=kyudo20261227';

export const RESULT_TTL = 120_000;
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const player = (name, ticket, now) => ({
  name, ticket, ready: false, roster: null, absentUntil: now + REJOIN_MS,
});
const modern = r => r.protocol >= 3;
const independent = r => modern(r) && r.options.progress !== 'alternate';
const active = r => r.turns || [r.turn];
const guest = (r, id) => r.members?.[id - 2];
export const participant = (r, id) => r.players[id] || guest(r, id);
function owner(r, seat, lane) {
  const id = r.players[seat].controls?.[lane];
  return id === -1 || guest(r, id)?.team === seat && !guest(r, id).left ? id : seat;
}

export function createRoom({ code, options, kind, name, ticket, protocol = PROTOCOL }, now) {
  return {
    code, kind, protocol, options: matchOptions(options, protocol), rev: 1, phase: 'lobby', expires: now + WAIT_MS,
    players: [player(name, ticket, now)], members: [], winner: null, reason: '', first: null,
    turn: null, round: null, last: null, history: [], serial: 0,
  };
}

export function joinRoom(r, { kind, name, ticket, role, team }, now) {
  if (r.kind !== kind || now >= nextEvent(r) || r.phase === 'ended') return false;
  if (role === 'support' || role === 'watch') {
    if (!modern(r) || kind !== 'private') return false;
    const watch = role === 'watch';
    if (watch ? !r.options.spectators : r.phase !== 'lobby' || ![0,1].includes(team) ||
        r.options.battle !== 'team' || !r.players[team] || r.players[team].ready) return false;
    const group = watch ? null : team;
    if (r.members.filter(p => p.team === group && !p.left).length >= (watch ? 10 : r.options.lanes - 1)) return false;
    // IDs remain unique for the life of the room, including stale sockets
    // which might still have the old seat in their attachment.
    if (r.members.length >= 48) return false;
    r.members.push({ name, ticket, team: group, absentUntil: now + REJOIN_MS });
  } else {
    if (r.phase !== 'lobby' || r.players.length !== 1) return false;
    r.players.push(player(name, ticket, now));
    r.expires = now + WAIT_MS;
  }
  r.rev++;
  return true;
}

export function nextEvent(r) {
  if (r.phase === 'ended') return r.expires;
  return Math.min(r.expires, ...r.players.map(p => p.absentUntil ?? Infinity),
    ...(r.members || []).map(p => p.absentUntil ?? Infinity),
    ...active(r).map(t => t?.cpuAt ?? Infinity));
}

export function publicRoom(r, id, now, protocol = PROTOCOL) {
  const team = id >= 2 ? guest(r, id)?.team : id;
  return {
    type: 'state', protocol, seat: team ?? 0, now, code: r.code, options: r.options,
    rev: r.rev, phase: r.phase, expires: r.expires, round: r.round, turn: r.turn,
    last: r.last, history: r.history, winner: r.winner, reason: r.reason,
    ...(modern(r) && {
      id, spectator: team == null, first: r.first, started: r.started, ended: r.ended,
      members: r.members.map(({ name, team, absentUntil, left }, i) => ({ name, team, absentUntil, left, id: i + 2 })),
      turns: r.turns, lasts: r.lasts, lines:r.lines,
    }),
    players: r.players.map(({ name, ready, roster, controls, absentUntil }) => ({ name, ready, roster, controls, absentUntil })),
  };
}

function end(r, winner, reason, now) {
  r.phase = 'ended';
  r.winner = winner;
  r.reason = reason;
  r.ended = now;
  r.expires = now + RESULT_TTL;
  r.turn = null;
  if (r.turns) r.turns = [null, null];
}

export function forfeit(r, id, reason, now) {
  if (r.phase === 'ended') return false;
  if (id >= 2) {
    const m = guest(r, id);
    if (!m || m.left) return false;
    m.left = true;
    m.absentUntil = null;
    if (m.team != null) {
      const captain = r.players[m.team];
      if (captain.controls) captain.controls = captain.controls.map(x => x === id ? m.team : x);
      for (const t of active(r)) if (t?.controller === id) t.controller = m.team;
    }
  } else end(r, r.phase === 'playing' ? 1 - id : null, reason, now);
  r.rev++;
  return true;
}

// Process due CPUs in timestamp order. A late alarm cannot consume a human
// packet arriving on the other field, nor can the caller choose the result.
export function expireRoom(r, now, rng = random) {
  let changed = false;
  for (let i = 0; i < 24 && r.phase !== 'ended'; i++) {
    const due = nextEvent(r);
    if (due > now) break;
    const absent = r.players.findIndex(p => p.absentUntil === due);
    if (absent >= 0) return forfeit(r, absent, 'disconnect', now);
    const extra = r.members?.findIndex(p => p.absentUntil === due);
    if (extra >= 0) {
      changed = forfeit(r, extra + 2, 'disconnect', now) || changed;
      continue;
    }
    const cpu = active(r).find(t => t?.cpuAt === due);
    if (cpu) {
      const cfg = equipment(r.players[cpu.seat].roster[cpu.lane], cpu.target);
      commit(r, cpu, cfg, due, rng);
      r.rev++;
      changed = true;
    } else {
      const late = active(r).filter(t => t && t.deadline === due);
      if (late.length === 2) {
        end(r, null, 'time', now);
        r.rev++;
        return true;
      }
      return forfeit(r, late[0]?.seat ?? r.turn?.seat, r.phase === 'lobby' ? 'waiting' : 'time', now);
    }
  }
  return changed;
}

export function presence(r, id, present, now) {
  if (r.phase === 'ended') return false;
  const p = participant(r, id);
  if (!p || p.left || (p.absentUntil == null) === present) return false;
  p.absentUntil = present ? null : now + (r.options.reconnect == null ? REJOIN_MS : r.options.reconnect * 1000);
  if (!present) {
    const turn = active(r).find(t => t?.controller === id);
    if (turn?.stroke) turn.stroke.key = 0;
  }
  if (!present && r.phase === 'lobby' && id < 2) p.ready = false;
  r.rev++;
  return true;
}

function newRound(r, kind, no) {
  const o = r.options;
  const lanes = () => [0, 1].map(() => Array.from({ length: o.lanes }, () => []));
  const arrows = kind === 'regular' ? o.arrows : kind !== 'team' ? 1 :
    no > 1 && o.tieRule === 'pair' ? 1 : o.tieArrows;
  r.round = {
    kind, no, cursor: 0, arrows,
    hits: [0, 0], points: [0, 0], distances: [null, null],
    rows: lanes(), scores: lanes(),
    ...(modern(r) && { count: [0,0], done: [false,false], impacts: lanes() }),
  };
  if (modern(r)) {
    r.turns = [null, null];
    r.lines = [null,null];
    r.clocks = [0,1].map(() => Array(o.lanes).fill(o.seconds * 1000));
    r.weather = {};
  }
}

function syncTurns(r) {
  // 'turn' is the oldest active arrow for compact primary displays. Both
  // fields remain independently addressable by the server-issued serial.
  r.turn = r.turns.filter(Boolean).sort((a,b) => a.id - b.id)[0] || null;
  r.expires = Math.min(...r.turns.map(t => t?.deadline ?? Number.MAX_SAFE_INTEGER));
}

function newTurn(r, at, rng, seat, chosen) {
  const { options: o, round } = r;
  const v3 = modern(r);
  const second = round.cursor % 2;
  seat ??= second ? 1 - r.first : r.first;
  const pair = v3 ? round.count[seat] : Math.floor(round.cursor / 2);
  const roster = r.players[seat].roster;
  const sharedMat = v3 && isEnteki(o.target) && o.battle === 'team';
  let line = lineAt(roster, round.arrows, pair, sharedMat);
  if (o.progress === 'free') {
    const rows = round.rows[seat];
    const lane = chosen ?? (rows[line.lane].length < round.arrows ? line.lane : rows.findIndex(row => row.length < round.arrows));
    const gender = roster[lane].gender;
    line = { lane, slot: sharedMat ? lane : roster.slice(0, lane).filter(p => p.gender === gender).length, gender, arrow: rows[lane].length + 1 };
  }
  const { lane, slot, arrow, gender } = line;
  // Match wind and neutral sight between corresponding shots even when a
  // field finishes before its opponent draws. The ledger is round-bounded.
  const prior = v3 ? r.weather[pair] : second && r.last.turn;
  const wind = prior ? prior.wind : o.wind === false ? 0 :
    (rng() * 2 - 1) * (isEnteki(o.target) ? STAGES.enteki.wind : 1.35);
  const initial = prior ? prior.initial : { x: .03 + rng() * .008, y: -(.006 + rng() * .009) };
  const t = {
    id: ++r.serial, at, seat, lane, slot, gender, arrow,
    target: eventTarget(o, round), kind: round.kind, no: round.no, arrows: round.arrows,
    wind, initial, aim: { ...initial }, began: null, focus: null,
    movedAt: at, charge: 0, speed: 0,
  };
  if (!v3) {
    r.turn = t;
    r.expires = at + TURN_MS;
    return;
  }
  if (sharedMat) {
    t.targetX = entekiTargetX(seat,o.lanes,true);
    t.shooterX = entekiLaneX(slot,seat,o.lanes,true);
  }
  r.weather[pair] = { wind, initial };
  const remaining = o.lanes * round.arrows - pair;
  const tension = o.pressure ? (round.no ? .10 : 0) + (remaining === 1 ? .09 : 0) +
    (o.lanes > 1 && slot === 0 && !pair ? .04 : 0) : 0;
  const budget = o.timer === 'none' ? null : o.timer === 'shot' ? o.seconds * 1000 : r.clocks[seat][o.timer === 'field' ? 0 : lane];
  Object.assign(t, {
    hot: round.no > 0 || remaining === 1 || arrow === round.arrows && round.rows[seat][lane].every(Boolean) ||
      pair >= o.lanes && round.hits[seat] === pair ||
      remaining <= o.lanes && Math.abs(round.hits[0]-round.hits[1]) <= 1,
    controller: owner(r, seat, lane), stand: 1 + Math.floor((arrow - 1) / 4),
    deadline: budget == null ? null : at + budget, focusEnabled: o.focus,
    mind: { ...SERVER_MIND, sway: 1 + tension, fill: 1 - tension / 2 },
    readyAt: at + TEMPO.prep * 1000, skipped: o.autoPrep,
  });
  if (o.lanes > 1) {
    if(o.progress!=='free'){
      for(let step=1;step<remaining && step<=2;step++){
        const p=lineAt(roster,round.arrows,pair+step,sharedMat);
        if(!sharedMat && p.gender!==gender || p.lane===lane || Math.floor((p.arrow-1)/4)+1!==t.stand)break;
        t[step===1?'next':'following']={lane:p.lane,arrow:p.arrow};
      }
    }
    setLine(r,t,sharedMat,r.lasts[seat]?.turn);
  }
  if (t.controller === -1) {
    const person = roster[lane];
    const a = athlete(person.name + ':' + lane, o.cpuSkill / 100, { skill: o.cpuSkill / 100 });
    const m = r.cpu[seat][lane] ??= condition(a, rng);
    const ctx = {
      lane, row: arrow - 1, lanes: o.lanes, phase: round.no ? 'teamTie' : 'normal', practice: !o.pressure,
      title: remaining === 1, teamHits: round.hits[seat], teamShots: pair, remaining,
      otherHits: round.hits[1-seat], otherShots: round.count[1-seat],
      matchKey: round.kind + round.no, standKey: t.stand,
    };
    // Keep the sampled physical offset private until release.
    const attempt = prepareAttempt({ ...person, ability: a }, m, ctx, rng);
    r.pending[seat] = { attempt, a, phase: ctx.phase };
    const firstOfPair = arrow % 2 === 1 && arrow < round.arrows;
    // Follow the same 1.3-second cycle as yatsugae.prepTime without
    // importing the renderer into the Worker.
    t.skipped = o.autoPrep || o.timer === 'shot' && o.seconds < 34;
    const prep = t.skipped ? 0 : (firstOfPair ? 14 : 12) * 1300;
    t.began = !t.plan || t.skipped ? at + 2300 + prep :
      t.plan.raise!=null ? Math.round(1000*t.plan.raise) : Math.ceil(Math.max(at,t.plan.breath*1000)+650);
    t.movedAt = t.began;
    t.focus = a.focus;
    const timing = timingFor(person, m.shots);
    t.cpuAt = Math.max(at+280,t.began+4000+Math.round(3200*attempt.hold*timing.kai));
    if (o.timer === 'shot') t.cpuAt = Math.min(t.cpuAt, t.deadline - 200);
  }
  r.turns[seat] = t;
  syncTurns(r);
}

function startRound(r, at, rng) {
  newTurn(r, at, rng);
  if (independent(r)) newTurn(r, at, rng, 1 - r.first);
}

function finishRound(r, now) {
  const { round, options: o } = r;
  const enkin = round.kind === 'enkin';
  const order = !enkin ? scoreOrder(round, o) : modern(r)
    ? compareEnkin(round.measures[0],round.measures[1],isEnteki(o.target)) : compareMetres(...round.distances);
  if (enkin && modern(r) && order === 0) round.repeated = true;
  r.history.push(round);
  if (r.history.length > 14) r.history.splice(1, 1);
  if (order) return end(r, order < 0 ? 0 : 1, round.kind, now);
  if (o.tieRule === 'draw' || o.tieLimit && ++r.ties > o.tieLimit) {
    const diff = o.tieEnd === 'hits' ? r.history[0].hits[0] - r.history[0].hits[1] : 0;
    return end(r, !diff ? null : diff > 0 ? 0 : 1, diff ? 'hits' : 'draw', now);
  }
  let kind = round.kind;
  if (kind === 'regular') kind = o.tie === 'hybrid' ? 'izume' : o.tie;
  if (kind === 'izume' && o.tie === 'hybrid' && round.kind === kind && round.no >= HYBRID_END) kind = 'enkin';
  // Retain alternating initiative across round boundaries in v3. Swapping
  // after an even number of arrows would let the same person shoot twice.
  if (!modern(r)) r.first = 1 - r.first;
  newRound(r, kind, kind === round.kind ? round.no + 1 : 1);
}

export function releaseShot(turn, cfg, now, rng = random) {
  // Keep this release local to its room. A Worker can alternate between
  // different distances and faces while the shared TARGET stays at 28 m.
  cfg = equipment(cfg, turn.target);
  const targetX = turn.targetX ?? (isEnteki(turn.target) ? 0 : TARGET.x);
  const x = turn.shooterX ?? targetX;
  const state = sampleDraw(turn, cfg, now);
  const { phase, age, charge, sway, kai, focus } = state;
  const early = state.phase !== 'kai';
  const anchor = !early || (phase === 'hiki' && age > TEMPO.daisan)
    ? anchorAt(cfg, turn.aim, sway, turn.wind, charge, x, 0, targetX) : undefined;
  const form = drawAlong(cfg, phase, age, x, 0, 1, anchor, entekiYaw(x,targetX));
  if (turn.drawForm) form.drawForm = turn.drawForm;
  if (turn.stroke?.fault != null) return {
    turn, at: now, until: now + REVIEW_MS, targetX, distance: null, early: true,
    shot: { contactTime: 0, ground: true },
    verdict: { hit:false, fault:true, label:'失・筈こぼれ', points:0, charge:0, kai:0, focus, target:turn.target },
  };
  const shot = solveRelease(cfg, form, turn.aim, turn.wind, charge, kai, sway, rng, { ...TARGET, x: targetX });
  const verdict = shotVerdict(shot, kai, charge, focus, cfg, early, !!shot.ground, turn.target, SERVER_MIND);
  const distance = shot.ground ? null : turn.controller == null ? Math.round(shot.error * 1000) : shot.error * 1000;
  return {
    turn, at: now, until: now + Math.ceil(shot.contactTime * 1000) + REVIEW_MS, targetX,
    shot, verdict, distance, early,
  };
}

function cpuRelease(r, turn, cfg, now) {
  const { seat, lane, target } = turn;
  const { attempt, phase, a } = r.pending[seat];
  const far = isEnteki(target);
  const targetX = turn.targetX ?? (far ? 0 : TARGET.x);
  const scale = far ? .5 / .18 : 1;
  const pose = anchorAt(cfg, { x: 0, y: 0 }, { x: 0, y: 0 }, turn.wind, 100, turn.shooterX ?? targetX, 0, targetX);
  const shot = solveForOffset(cfg, attempt.x * scale, attempt.y * scale, turn.wind, pose.origin, { ...TARGET, x: targetX });
  const verdict = shotVerdict(shot, (now - turn.began) / 1000 - 4, 100, turn.focus, cfg, false, shot.ground, target, SERVER_MIND);
  const m = r.cpu[seat][lane];
  remember(m, { ...attempt, hit: verdict.hit, type: target, ground: shot.ground }, phase, a);
  // The scorebook already contains history. Retain the statistical state only.
  m.history.length = m.impacts.length = 0;
  r.pending[seat] = null;
  return { turn, at: now, until: now + Math.ceil(shot.contactTime * 1000) + REVIEW_MS, targetX,
    shot, verdict, distance: shot.ground ? null : shot.error * 1000, early: false };
}

function commit(r, turn, cfg, now, rng, stamp = now) {
  const { round, options: o } = r;
  const last = r.last = turn.controller === -1 ? cpuRelease(r, turn, cfg, now) : releaseShot(turn, cfg, stamp, rng);
  const { seat, lane } = turn;
  // Older saved matches may predate the points ledger.
  if (!round.scores) {
    round.scores = round.rows.map(lanes => lanes.map(row => row.map(Number)));
    round.points = round.hits.slice();
  }
  const points = turn.target === 'enteki' ? last.verdict.points : Number(last.verdict.hit);
  round.points[seat] += points;
  round.scores[seat][lane].push(points);
  if (last.verdict.hit) round.hits[seat]++;
  round.rows[seat][lane].push(last.verdict.hit);
  if (round.kind === 'enkin') round.distances[seat] = last.distance;
  round.cursor++;
  if (modern(r)) {
    if(turn.plan && r.lines?.[seat]){
      const line=r.lines[seat];
      line.lower[lane]=last.at/1000+2.1;
      (line.turns??=[])[lane]=turnAngle(last,r.players[seat].roster[lane]);
      // Return input control at contact, while the outgoing archer
      // continues zanshin, lowering and their personal next nocking.
      if(turn.next && independent(r) && !last.verdict.fault)
        last.until=Math.max(now,last.at+Math.ceil(last.shot.contactTime*1000));
    }
    r.lasts[seat] = last;
    r.turns[seat] = null;
    round.count[seat]++;
    round.done[seat] = round.count[seat] === o.lanes * round.arrows;
    const { shot, verdict } = last;
    if (round.kind === 'enkin') {
      round.measures ??= [null, null];
      round.measures[seat] = {
        fault: !!verdict.fault, ground: shot.ground && !verdict.fault,
        distance: shot.ground ? null : shot.error,
        ...groundMeasurements(shot),
      };
    }
    round.impacts[seat][lane].push([shot.ground ? null : shot.offset.x, shot.ground ? null : shot.offset.y,
      Math.round(verdict.kai * 1000), Math.round(verdict.focus * 100)]);
    if (o.timer === 'field' || o.timer === 'archer') r.clocks[seat][o.timer === 'field' ? 0 : lane] -= now - turn.at;
  }
  if (round.cursor === 2 * o.lanes * round.arrows) {
    finishRound(r, now);
    if (r.phase !== 'ended') startRound(r, Math.max(...(r.lasts || [last]).map(l => l.until)), rng);
  } else if (!independent(r)) newTurn(r, last.until, rng);
  else if (!round.done[seat]) newTurn(r, last.until, rng, seat);
  else syncTurns(r);
}

const fields = {
  ready: ['type', 'roster', 'controls'],
  unready: ['type'], skip: ['type', 'id'], choose: ['type', 'id', 'lane'],
  begin: ['type', 'id', 'at', 'keyboard', 'side', 'ratio'],
  stroke: ['type', 'id', 'at', 'events'],
  aim: ['type', 'id', 'x', 'y', 'at'],
  release: ['type', 'id', 'x', 'y', 'at'],
  leave: ['type'],
};

function lobby(r, seat, packet, now, rng) {
  const { type: op, controls } = packet;
  const p = r.players[seat];
  if (!p) return false;
  if (op === 'unready' && p.ready) p.ready = false;
  else if (op === 'ready' && !p.ready && r.players.length === 2 && r.players.every(a => a.absentUntil == null)) {
    const roster = onlineRoster(packet.roster, r.options, p.name);
    if (!roster || packet.roster.length !== r.options.lanes) return false;
    if (modern(r) && controls !== undefined) {
      if (!Array.isArray(controls) || controls.length !== roster.length ||
          controls.some(id => id !== seat && !(id === -1 && r.kind === 'private') &&
            !(Number.isInteger(id) && guest(r,id)?.team === seat && !guest(r,id).left && guest(r,id).absentUntil == null))) return false;
      p.controls = controls.slice();
    } else p.controls = undefined;
    p.roster = roster;
    p.ready = true;
  } else return false;
  if (r.players.every(a => a.ready && a.absentUntil == null)) {
    r.phase = 'playing';
    const { first, designated } = r.options;
    r.first = first === 'host' ? 0 : first === 'guest' ? 1 : first === 'specified' ? designated :
      first === 'swap' ? 1 - designated : rng() < .5 ? 0 : 1;
    r.started = now;
    if (modern(r)) Object.assign(r, { lasts:[null,null], pending:[null,null], cpu:[[],[]], ties:0 });
    newRound(r, 'regular', modern(r) ? 0 : 1);
    startRound(r, now + 500, rng);
  }
  return true;
}

function receive(r, id, packet, now, rng) {
  const op = packet?.type;
  const who = participant(r, id);
  if (typeof op !== 'string' || !Object.hasOwn(fields, op) ||
      Object.keys(packet).some(k => !fields[op].includes(k)) ||
      r.phase === 'ended' || !who || who.left || who.absentUntil != null) return 'invalid';
  if (op === 'leave') {
    forfeit(r, id, 'leave', now);
    return 'state';
  }
  if (r.phase === 'lobby') {
    if (!lobby(r, id, packet, now, rng)) return 'invalid';
  } else {
    const t = active(r).find(t => t && t.id === packet.id);
    const v3 = modern(r);
    if (!t || now < t.at) return 'invalid';
    if (op === 'choose' && r.options.progress === 'free' && t.seat === id && t.began == null) {
      const lane = packet.lane;
      if (!Number.isInteger(lane) || !(r.round.rows[id][lane]?.length < r.round.arrows) ||
          t.lane === lane || r.options.timer === 'archer') return 'invalid';
      newTurn(r, t.at, rng, id, lane);
      r.rev++;
      return 'state';
    }
    const available=t.at+handoff(t)*1000;
    if ((t.controller ?? t.seat) !== id || now < available) return 'invalid';
    const stamp = v3 && packet.at !== undefined ? packet.at : now;
    if (!validTime(stamp, now) || stamp < available || stamp < t.movedAt) return 'invalid';
    if (op === 'skip' && (v3 || isEnteki(t.target)) && t.began == null && !t.skipped) {
      t.skipped = true;
    } else if (op === 'begin' && t.began == null) {
      if (v3) {
        if (!beginStroke(t, stamp, packet.keyboard ?? true, packet.side ?? -1, packet.ratio ?? 1, r.options.focus)) return 'invalid';
      } else {
        const breath = (now - t.at) / 1000 - TEMPO.prep;
        t.began = t.movedAt = now;
        t.focus = 1 - Math.abs(Math.cos(breath * 2 * Math.PI / 2.6));
      }
    } else if (op === 'stroke' && v3 && t.stroke && t.kaiAt == null) {
      if (!strokeBatch(t, packet.events, stamp)) return 'invalid';
      if (t.stroke.fault == null) return 'aim';
      commit(r, t, equipment(r.players[t.seat].roster[t.lane], t.target), now, rng, stamp);
    } else if (t.began != null && (op === 'aim' || op === 'release')) {
      if (v3 && (t.kaiAt == null && op === 'aim' || stamp < t.stroke.stamp)) return 'invalid';
      const cfg = equipment(r.players[t.seat].roster[t.lane], t.target);
      if (!moveAim(t, cfg, packet.x, packet.y, stamp)) return 'invalid';
      if (op === 'aim') return 'aim';
      commit(r, t, cfg, now, rng, stamp);
    } else return 'invalid';
  }
  r.rev++;
  return 'state';
}

export function referee(r, seat, packet, now, rng = random) {
  const changed = expireRoom(r, now, rng);
  const outcome = receive(r, seat, packet, now, rng);
  return changed ? 'state' : outcome;
}
