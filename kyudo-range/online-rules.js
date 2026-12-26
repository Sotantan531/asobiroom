// Wire contract for the archery room. Keep independent of rendering, the DOM,
// identity tokens and any persistent Asobiroom profile data.
import {
  ARROWS, BOWS, MODELS, DEFAULTS, FEATHERS, GRIPS, THREADS, TSUNOMI, TEMPO, TARGETS, chargeStep, swayAt,
} from './flight.js?v=kyudo20261227';

import { ENTEKI_LANES } from './targets.js?v=kyudo20261227';
import { normalizeForm } from './shooting-profile.js?v=kyudo20261227';
export const PROTOCOL = 3;
export const isEnteki = (target) => target === 'enteki' || target === 'entekiKasumi' || target === 'entekiLine';
export const ENTEKI_AIM_LIMIT = 0.046;
export const WAIT_MS = 180_000;
export const REJOIN_MS = 45_000;
export const TURN_MS = 65_000;
export const REVIEW_MS = 2_200;
export const HYBRID_END = 6;
export const SERVER_MIND = Object.freeze({ sway: 1, fill: 1, breath: 1 });
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const pick = (v, valid, base) => valid.includes(v) ? v : base;
const number = (v, min, max, base) => Number.isFinite(v) ? clamp(v, min, max) : base;
const key = (v, options, base) => typeof v === 'string' && Object.hasOwn(options, v) ? v : base;
const color = (v, base) => typeof v === 'string' && /^#[a-f\d]{6}$/i.test(v) ? v : base;
const MODEL_IDS = Object.keys(MODELS);
const HAIR = ['short', 'parted', 'crop', 'bob', 'bun', 'pony'];

// Same publication policy as asobi-player.js. Apply it again in the Worker
// so no account session, contact details or unfiltered roster is broadcast.
const prohibitedName = /(?:https?:\/\/|www\.|[^\s@]+@[^\s@]+\.[^\s@]+|(?:\d[\s()-]?){9,}|死\s*ね|し\s*ね|シ\s*ネ|殺\s*す|こ\s*ろ\s*す|コ\s*ロ\s*ス|自殺\s*しろ|kill\s*yourself|\bkys\b|fuck|nigg)/iu;
export function displayName(name, fallback = 'ゲスト') {
  if (typeof name !== 'string') return fallback;
  const value = name.normalize('NFKC').trim();
  return value && value.length <= 16 && !/[\p{Cc}\p{Cf}<>]/u.test(value) &&
    !prohibitedName.test(value) ? value : fallback;
}

// Canonical order is also the random-pairing key. Exclude settings irrelevant
// to the selected competition so compatible players share one queue.
export function matchOptions(o = {}, version = PROTOCOL) {
  const team = o?.battle === 'team';
  const target = pick(o?.target, ['standard', 'star', 'enteki', 'entekiKasumi'], 'standard');
  const far = isEnteki(target);
  const legacy = version < 3;
  const tie = team && !legacy ? 'team' : far && !legacy ? pick(o?.tie, ['enteki','enkin'], 'enteki') : far ? 'enteki' : team ? 'team' : pick(o?.tie, ['izume', 'hybrid', 'enkin'], 'hybrid');
  const small = pick(o?.izumeSmallAt, [0, 4, 5, 6, 9], 5);
  const integer = (v, a, b, fallback) => Number.isInteger(v) && v >= a && v <= b ? v : fallback;
  const progress = team ? pick(o?.progress, ['independent','alternate','free'], 'independent') : 'alternate';
  const first = progress === 'alternate' ? pick(o?.first, ['host','guest','specified','swap'], 'random') : 'host';
  const pointTie = target === 'enteki' ? pick(o?.pointTie,['hits','shoot','rank'],'rank') : 'rank';
  const tieRule = pick(o?.tieRule, team ? ['draw','repeat','single','pair'] : ['draw'],
    team ? target === 'enteki' && pointTie === 'rank' ? 'single' : 'pair' : 'play');
  const timer = pick(o?.timer, ['none','shot','archer','field'], 'shot');
  return {
    ...(!legacy && {
      progress, first, designated: ['specified','swap'].includes(first) && o?.designated === 1 ? 1 : 0,
      tieRule, tieLimit: tieRule === 'draw' ? 0 : integer(o?.tieLimit, 0, 50, 0),
      tieEnd: o?.tieEnd === 'hits' ? 'hits' : 'draw',
      pointTie,
      timer, seconds: timer === 'none' ? 0 : integer(o?.seconds, 12, 7200, timer === 'shot' ? 65 : 600),
      reconnect: integer(o?.reconnect, 0, 180, 45), spectators: o?.spectators === true,
      wind: o?.wind !== false, focus: o?.focus !== false, pressure: o?.pressure !== false,
      autoPrep: o?.autoPrep === true, cpuSkill: integer(o?.cpuSkill, 10, 95, 65),
    }),
    battle: team ? 'team' : 'individual',
    lanes: !team ? 1 : far && !legacy ? ENTEKI_LANES : integer(o?.lanes, legacy ? 3 : 2, 6, 3),
    arrows: legacy ? pick(o?.arrows, [2, 4], team ? 2 : 4) : integer(o?.arrows, 1, 40, team ? 2 : 4),
    target,
    division: pick(o?.division, ['male', 'female', 'separate'], 'male'),
    tieArrows: legacy ? (!far && team && o?.tieArrows === 2 ? 2 : 1) : team && ['pair','repeat'].includes(tieRule) ? 2 : 1,
    tie,
    izumeSmallAt: far || team || tie === 'enkin' || (tie === 'hybrid' && small > HYBRID_END) ? 0 : small,
  };
}

export function matchLabel(o) {
  const team = o.battle === 'team';
  const gender = { male: '男子', female: '女子', separate: team && isEnteki(o.target) ? '男女混成' : '男女別立ち' }[o.division];
  const face = isEnteki(o.target) ? TARGETS[o.target].name + '（60m）' : TARGETS[o.target].name;
  const method = o.tieRule === 'draw' ? '同中は引き分け' :
    team ? ({ pair: '一手の後は一本競射', repeat: '一手競射', single: '一本競射' }[o.tieRule] || '同中は各' + o.tieArrows + '射') :
    o.tie === 'enteki' ? '一本競射' : o.tie === 'enkin' ? '遠近競射' : o.tie === 'hybrid' ? '射詰' + HYBRID_END + '本後に遠近' : '射詰';
  const tie = (o.target === 'enteki' && o.pointTie === 'rank' ? '同点は的中数と高得点の本数、' :
    o.target === 'enteki' && o.pointTie !== 'shoot' ? '同点は的中数、' : o.target === 'entekiKasumi' ? '的中制・' : '') + method;
  const small = o.izumeSmallAt ? '（' + o.izumeSmallAt + '本目から八寸）' : '';
  return [gender, team ? o.lanes + (isEnteki(o.target) ? '人立・各射場1的' : '人団体') : '個人', '各' + o.arrows + '射', face, tie + small, {independent:'両射場独立',alternate:'一射交代',free:'自由練習'}[o.progress]].filter(Boolean).join(' ／ ');
}

// Negative means the front field leads. Compare every band from
// highest to lowest only after total score and hits are both tied.
export function scoreOrder(round, options) {
  const hits = round.hits[1] - round.hits[0];
  if (options.target !== 'enteki') return hits;
  const points = round.points[1] - round.points[0];
  if (points || options.pointTie === 'shoot') return points;
  if (hits || options.pointTie !== 'rank') return hits;
  const scores = round.scores.map(rows => rows.flat());
  for (const value of [10,9,7,5,3]) {
    const [front, back] = scores.map(list => list.filter(x => x === value).length);
    if (front !== back) return back - front;
  }
  return 0;
}

export function onlineRoster(list, o, owner) {
  if (!Array.isArray(list) || list.length < o.lanes) return null;
  const members = [];
  for (let i = 0; i < o.lanes; i++) {
    const p = list[i];
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    const gender = o.division === 'separate' ? (p.gender === 'female' ? 'female' : 'male') : o.division;
    const kg = Math.round(number(p.kg ?? p.weight, 10, 40, 13));
    const name = displayName(p.name, o.lanes === 1 ? owner : displayName(owner + ' ' + (i + 1), '部員' + (i + 1)));
    members.push({
      name, gender, kg, weight: kg,
      ...(p.shooting ? {shooting: normalizeForm(p.shooting)} : {}),
      college: typeof p.college === 'string' && /^[A-Z]$/.test(p.college) ? p.college : 'A',
      style: p.style === 'shamen' ? 'shamen' : 'shomen',
      model: pick(p.model, MODEL_IDS, 'shiranagi'),
      bow: key(p.bow, BOWS, 'glass'),
      bowSize: pick(p.bowSize, ['nami','nobi'], 'nami'),
      bowString: pick(p.bowString, ['kise','yuki','kohaku'], 'kise'),
      finish: pick(p.finish, ['urushi', 'smoked', 'natural'], 'urushi'),
      arrow: key(p.arrow, ARROWS, 'dural'),
      feather: key(p.feather, FEATHERS, 'white'),
      thread: key(p.thread, THREADS, 'red'),
      grip: key(p.grip, GRIPS, 'brown'),
      torque: number(p.torque, 0, 1, 0.5),
      tsunomi: key(p.tsunomi, TSUNOMI, 'normal'),
      hair: pick(p.hair, HAIR, gender === 'female' ? 'bun' : 'short'),
      hairColor: color(p.hairColor, '#282220'),
      face: pick(p.face, [0, 1, 2, 3], 0),
      height: number(p.height, 1.52, 1.93, gender === 'female' ? 1.62 : 1.72),
      build: number(p.build, 0.88, 1.14, 1),
      customUniform: p.customUniform === true,
      uniformTop: color(p.uniformTop, DEFAULTS.uniformTop),
      uniformHakama: color(p.uniformHakama, DEFAULTS.uniformHakama),
      uniformInner: color(p.uniformInner, DEFAULTS.uniformInner),
      patch: color(p.patch, '#aa692a'),
    });
  }
  return members;
}

// The roster index remains stable in the scorebook even when a mixed club
// takes its male and female lines separately. Everyone in the current line
// shoots exactly once before its following arrow.
export function lineAt(roster, arrows, index, together = false) {
  if (together) {
    const lane = index % roster.length;
    return { gender:roster[lane].gender, slot:lane, lane, arrow:Math.floor(index/roster.length)+1 };
  }
  for (const gender of ['male', 'female']) {
    const members = roster.map((p, i) => p.gender === gender ? i : -1).filter((i) => i >= 0);
    if (index < members.length * arrows) {
      const slot = index % members.length;
      return { gender, members, slot, lane: members[slot], arrow: Math.floor(index / members.length) + 1 };
    }
    index -= members.length * arrows;
  }
  throw new RangeError('競技の射順が無効です');
}

export function equipment(p, target = 'standard') {
  return { ...DEFAULTS, ...p, target, mode: isEnteki(target) ? 'enteki' : 'shrine' };
}

export function eventTarget(o, round) {
  if (round.kind === 'enkin' && o.progress) return isEnteki(o.target) ? 'entekiLine' : 'line';
  return round.kind === 'izume' && o.izumeSmallAt > 0 && round.no >= o.izumeSmallAt ? 'small' : o.target;
}

export function roundLabel(round) {
  if (round.kind === 'regular') return '本戦';
  if (round.kind === 'enkin') return '遠近競射';
  if (round.kind === 'team') return (round.no > 1 ? '再競射　' : '同中　') +
    (round.arrows === 2 ? '一手競射' : '一本競射') + '　第' + round.no + '回';
  return { team: '団体競射', izume: '射詰', enkin: '遠近', enteki: '遠的競射' }[round.kind] + ' ' + round.no + '回目';
}

export function anchorTime(turn) {
  if (turn.stroke) return turn.kaiAt ?? Infinity;
  return turn.began + (TEMPO.uchi + TEMPO.hiki) * 1000;
}

// The server owns elapsed time. Aim is a sequence of bounded stick positions
// rather than client-provided stamina, draw length, power, sway or result.
export function sampleDraw(turn, cfg, now) {
  const t = Math.max(0, (now - turn.at) / 1000);
  let phase, age, kai = 0;
  if (turn.began == null || now < turn.began) {
    phase = t < (turn.plan && turn.continuing ? 0 : TEMPO.prep) ? 'prep' : 'breathe';
    age = phase === 'prep' ? t : t - TEMPO.prep;
  } else if (turn.stroke) {
    if (turn.kaiAt != null && now >= turn.kaiAt) {
      phase = 'kai';
      age = kai = (now - turn.kaiAt) / 1000;
    } else {
      phase = turn.stroke.pose < TEMPO.uchi ? 'uchi' : 'hiki';
      age = turn.stroke.pose - (phase === 'hiki' ? TEMPO.uchi : 0);
    }
  } else {
    age = Math.max(0, (now - turn.began) / 1000);
    if (age < TEMPO.uchi) {
      phase = 'uchi';
    } else if (age < TEMPO.uchi + TEMPO.hiki) {
      phase = 'hiki';
      age -= TEMPO.uchi;
    } else {
      phase = 'kai';
      age = kai = Math.max(0, (now - anchorTime(turn)) / 1000);
    }
  }
  if (phase === 'breathe' && turn.readyAt) age = (now - turn.readyAt) / 1000;
  const charge = phase === 'kai' ? integrateCharge(turn, cfg, now).charge : 0;
  const focus = turn.focus ?? (turn.focusEnabled === false ? 1 : phase === 'breathe' ? 1 - Math.abs(Math.cos(age * 2 * Math.PI / 2.6)) : 0);
  const sway = phase === 'kai' ? swayAt(cfg, t, kai, focus, turn.mind || SERVER_MIND) : { x: 0, y: 0 };
  return { phase, age, kai, focus, charge, sway, t };
}

// Reuse complete ticks only, never a fractional render frame. The clock and
// stick samples remain authoritative even on a high-refresh-rate display.
const chargeCache = new WeakMap();
function integrateCharge(turn, cfg, now) {
  const start = anchorTime(turn);
  let { charge, speed, movedAt } = turn;
  // Exponential decay is evaluated analytically up to kai. From kai the
  // same charge kernel as practice is integrated in a bounded 120 Hz loop.
  let dt = Math.max(0, (now - movedAt) / 1000);
  const pre = clamp((start - movedAt) / 1000, 0, dt);
  speed *= Math.exp(-pre * 9);
  dt -= pre;
  let age = Math.max(0, (movedAt - start) / 1000);
  // After 18s all supported bows are fully depleted. Bound cost even when
  // a sleeping tab renders a stale packet well after the turn deadline.
  if (age + dt > 20) return { charge: 0, speed: 0 };
  if (dt <= 0) return { charge, speed };
  const ticks = Math.floor(dt * 120);
  const step = 1 / 120;
  const decay = Math.exp(-9 * step);
  const cached = chargeCache.get(turn);
  const bow = [cfg.model, cfg.kg, cfg.weight, cfg.bow].join('/');
  let tick = 0;
  if (cached && cached.movedAt === movedAt && cached.start === start && cached.bow === bow &&
      cached.initialSpeed === turn.speed && cached.initialCharge === turn.charge && cached.tick <= ticks) {
    ({ charge, speed, tick } = cached);
  }
  while (tick < ticks) {
    speed *= decay;
    const elapsed = age + ++tick * step;
    const settling = 1 - .72 * (turn.stroke?.penalty || 0) * clamp(1 - elapsed / 4, 0, 1);
    charge = chargeStep(charge, step * settling, speed, elapsed, turn.mind || SERVER_MIND, cfg);
  }
  chargeCache.set(turn, {
    movedAt, start, bow, initialSpeed: turn.speed, initialCharge: turn.charge, tick, speed, charge,
  });
  const tail = dt - ticks * step;
  if (tail > 1e-9) {
    speed *= Math.exp(-tail * 9);
    charge = chargeStep(charge, tail, speed, age + dt, turn.mind || SERVER_MIND, cfg);
  }
  return { charge, speed };
}

export function moveAim(turn, cfg, x, y, now) {
  if (![x, y].every(Number.isFinite) || now < turn.movedAt) return false;
  if (isEnteki(turn.target)
    ? Math.max(Math.abs(x), Math.abs(y)) > ENTEKI_AIM_LIMIT
    : Math.abs(x) > 0.1 || y < -0.12 || y > 0.1) return false;
  const next = integrateCharge(turn, cfg, now);
  const seconds = Math.max(1 / 120, (now - turn.movedAt) / 1000);
  const d = Math.hypot(x - turn.aim.x, y - turn.aim.y);
  const scale = d > 0 ? Math.min(1, (1.4 * seconds) / d) : 1;
  turn.aim.x += (x - turn.aim.x) * scale;
  turn.aim.y += (y - turn.aim.y) * scale;
  turn.speed = Math.max(next.speed, Math.min(5, d * scale * 12 / seconds));
  turn.movedAt = now;
  turn.charge = next.charge;
  return true;
}
