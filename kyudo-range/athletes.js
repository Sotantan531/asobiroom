// Competition model. All traits are in [0,1] unless signed. A throw samples
// physical offsets (m). Neither a desired result nor a score enters adjudication.
import { bowFor, kgFor } from './bows.js?v=kyudo20261227';
import { containsOffset, targetPoint, TARGETS } from './targets.js?v=kyudo20261227';

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const normal = (rng) => Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-12))) * Math.cos(2 * Math.PI * rng());
export function randomStream(key) {
  let seed = 2166136261;
  for (const ch of String(key)) seed = Math.imul(seed ^ ch.codePointAt(0), 16777619);
  return () => {
    let v = seed += 0x6d2b79f5;
    seed >>>= 0;
    v = Math.imul(v ^ (v >>> 15), v | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

export const TRAITS = {
  '安定型': { stability: .97, volatility: .06, rhythm: .93, group: .89 },
  '爆発型': { stability: .19, volatility: .98, rhythm: .32, chain: .7 },
  'エース': { skill: .935, stability: .94, volatility: .12, group: .95, focus: .94, endurance: .88 },
  '勝負強い': { clutch: .99, pressure: .94, focus: .85 },
  '緊張型': { clutch: .04, pressure: .12, mental: .31 },
  'スロースターター': { progression: .95, endurance: .91 },
  '先行型': { progression: -.94, endurance: .41 },
  '連鎖型': { chain: .98, recovery: .24, mental: .48 },
  '立て直し型': { recovery: .98, mental: .92, chain: .1 },
  'ムラ型': { formRange: .96, volatility: .77, stability: .44 },
};

export function athlete(key, mean, override = {}) {
  const rng = randomStream(key);
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const main = pick(Object.keys(TRAITS));
  const second = pick(Object.keys(TRAITS).filter(t => t !== main && t !== 'エース'));
  const mixed = rng() < .52;
  const base = {
    // The mixture contains a small elite tail even in the beginner pool.
    // Center the remaining archers before generating their individual skill.
    skill: clamp(mean + clamp((mean-.44)*.145,-.055,.046) + normal(rng) * .085, .08, .974),
    stability: .65, focus: .67, mental: .63, pressure: .64, recovery: .61,
    endurance: .68, group: .64, rhythm: .67, clutch: .53, chain: .27,
    volatility: .34, formRange: .32, progression: 0,
  };
  for (const k of Object.keys(base)) {
    if (k === 'skill') continue;
    const v = TRAITS[main][k] ?? (mixed ? TRAITS[second][k] : undefined);
    base[k] = clamp((v ?? base[k]) + normal(rng) * (v === undefined ? .15 : .045), k === 'progression' ? -1 : .015, .99);
  }
  // An occasional exceptionally skilled athlete, even within a weaker college.
  if (main === 'エース') base.skill = clamp(.92 + normal(rng) * .02 + (mean - .55) * .10, .86, .975);
  const angle = pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]) + normal(rng) * .27;
  const bias = .006 + rng() ** 1.4 * .067;
  return Object.freeze({
    // Extremely strong and weak groups are pulled inwards by the bounded
    // skill range and the elite tail. Calibrate the spread before sampling,
    // separately from a player's stance, gear and in-match mental state.
    spreadAdjustment: .064 * clamp((.39-mean)/.19) - .025*clamp((mean-.77)/.08) - .18*clamp((mean-.85)/.10),
    elite: clamp((mean-.85)/.10),
    ...base, trait: mixed ? main + '・' + second : main,
    biasX: bias * Math.cos(angle), biasY: bias * Math.sin(angle),
    axis: (rng() - .5) * .38, tempo: .89 + rng() * .23, hold: .6 + rng() * .99,
    ...override,
  });
}
export function condition(a, rng = Math.random) {
  const meet = normal(rng) * a.formRange;
  return {
    meet, form: meet, matchForm: 0, standForm: 0, noise: 0,
    confidence: 0, fatigue: 0, tension: 0, anxiety: 0, boost: 0, correction: 0,
    shots: 0, hits: 0, perfect: 0, run: 0, missRun: 0, longest: 0, longestMiss: 0,
    history: [], impacts: [], lastImpact: null, splits: {}, blockShots: 0, blockHits: 0,
  };
}

export function phaseGroup(phase) {
  if (phase === 'qualifier') return 'qualifier';
  if (/Tie$|^(izume|enkin|rankRace)$/.test(phase)) return 'tie';
  return phase === 'normal' ? 'normal' : 'final';
}

// Only completed arrows at or before the start of this turn are observable.
export function stakes(ctx, m) {
  if (ctx.practice) return 0;
  const { lane, lanes, phase, teamHits, teamShots, otherHits, otherShots, remaining } = ctx;
  let p = { normal: .04, qualifier: .17, final: .45, tie: .85 }[phaseGroup(phase)];
  if (lane === 0 || lane === lanes - 1) p += .09;
  if (lanes > 1 && teamShots && ctx.teammateMisses === 0) p -= .04;
  if (ctx.otherRun >= 3) p += .08;
  if (ctx.otherRun >= 5) p += .04;
  if (ctx.title) p += .23;
  if (remaining <= lanes) p += .14;
  if (remaining === 1) p += .11;
  if (m.blockHits === 3 && m.blockShots === 3) p += .25;
  if (teamShots >= 2 && (teamHits === teamShots || ctx.teammateMisses >= 2)) p += .15;
  if (otherShots > 0) {
    const margin = teamHits - otherHits;
    if (otherHits / otherShots > .8) p += .12;
    if (Math.abs(margin) <= 1) p += remaining <= lanes ? .22 : .1;
    else if (margin > lanes) p -= .16;
    else if (margin < -lanes) p += .08;
  }
  return clamp(p, 0, 1.45);
}

export function prepareAttempt(person, m, ctx, rng = Math.random) {
  const a = person.ability;
  if (ctx.matchKey !== m.matchKey) {
    m.matchKey = ctx.matchKey;
    m.matchForm = .46 * m.matchForm + a.formRange * normal(rng) * .8;
    // Shoot-offs follow the preceding fixture almost immediately.
    m.fatigue *= phaseGroup(ctx.phase)==='tie' ? .985 : .78;
    m.standKey = null;
  }
  if (m.standKey !== ctx.standKey) {
    m.standKey = ctx.standKey;
    m.standForm = .32 * m.standForm + .947 * normal(rng);
    m.blockHits = m.blockShots = 0;
  }
  const p = stakes(ctx, m);
  m.tension = clamp(.45 * m.tension + .55 * p * (1 - a.pressure) + .13 * m.anxiety);
  m.noise = .76 * m.noise + .65 * normal(rng) * (1 - a.stability);
  m.form = .30 * m.meet + .25 * m.matchForm + .81 * a.volatility ** 1.6 * m.standForm + .15 * m.noise;
  const progression = a.progression * (.34 - .86 * Math.exp(-m.shots / 5));
  const stress = m.tension * .48 - .46 * p * (a.clutch - .46) + m.anxiety * (1 - a.mental) * .22;
  const fatigue = m.fatigue * (1 - a.endurance) * .38;
  // Invert the radial CDF of an isotropic normal at 18 cm. Form changes
  // log dispersion across a stand. Compensate its curvature near high skill.
  const sigma0 = .18 / Math.sqrt(-2 * Math.log1p(-a.skill));
  const shape = .81 * a.volatility ** 1.6;
  const calibration = clamp((-Math.log1p(-a.skill) - .95) * shape ** 2, -.23, .38);
  const gear = bowFor(person);
  const strain = (kgFor(person) - 15) / 25;
  const jitter = normal(rng) * (1 - a.focus) * .13;
  // Residual motor variation remains even with a large confidence boost.
  // A near-perfect draw can still miss, and no outcome is forced.
  const role = (a.clutch-.5) * (ctx.lane===ctx.lanes-1?.065:ctx.lane===0?.04:0);
  const end = ctx.row%4===3 ? .045 : ctx.row%4===0 ? -.045 : 0;
  const adversity = ctx.otherHits>ctx.teamHits ? .055*(a.recovery-.5) : 0;
  const sigma = Math.max(.054 + .011*(a.elite||0), sigma0 * Math.exp(clamp(
    (a.spreadAdjustment||0) + stress - role - adversity - end*a.progression + fatigue - progression - m.form - calibration - a.chain * m.confidence * .40 +
    jitter - m.boost * 2 + (gear.sway - 1) * .27 + strain * .11 + (.65 - a.group) * .16 -
    .10 * a.recovery * Number(m.missRun > 0) - .035, -1.55, 1.2)));
  const systematic = (1 - .25*(a.elite||0)) * (1 - m.correction) * clamp(1 + m.tension - .45 * m.form, .4, 2.2);
  const dx = a.biasX * systematic + sigma * Math.exp(a.axis) * normal(rng);
  const dy = a.biasY * systematic + sigma * Math.exp(-a.axis) * normal(rng) - .025 * fatigue;
  const rhythm = clamp(a.tempo + normal(rng) * (1 - a.rhythm) * .15, .72, 1.3);
  const hold = clamp(a.hold * rhythm * (1 - .20 * m.tension) + jitter, .35, 2);
  return { x: dx, y: dy, sigma, rhythm, hold, pressure: p, tension:m.tension, sway: clamp(sigma * .026, .0005, .008) };
}

export function outcome(sample, type, groundHeight = -.115) {
  const ground = targetPoint(sample.x, sample.y, type, {x:0,y:TARGETS[type].height ?? .27,z:0}).y < (TARGETS[type].range===60?0:groundHeight);
  return {
    ...sample, ground, type,
    hit: !ground && containsOffset(type, sample.x, sample.y),
    distance: ground ? Infinity : Math.hypot(sample.x, sample.y),
  };
}

export function remember(m, attempt, phase, a) {
  const { hit, x, y } = attempt;
  const split = m.splits[phaseGroup(phase)] ??= { shots: 0, hits: 0 };
  split.shots++;
  split.hits += Number(hit);
  m.shots++;
  m.hits += Number(hit);
  m.run = hit ? m.run + 1 : 0;
  m.missRun = hit ? 0 : m.missRun + 1;
  m.longest = Math.max(m.longest, m.run);
  m.longestMiss = Math.max(m.longestMiss, m.missRun);
  m.blockHits += Number(hit);
  if (++m.blockShots === 4 && m.blockHits === 4) m.perfect++;
  m.history.push(hit);
  m.lastImpact = { x, y, hit, ground: attempt.ground, type: attempt.type, fault: attempt.fault };
  m.impacts.push(m.lastImpact);
  if (!a) return; // The controlled archer never inherits CPU psychology.
  m.anxiety = clamp(m.anxiety * (1 - a.recovery * .63) + (hit ? -.13 : .38 * (1 - a.mental)));
  m.confidence = clamp(.67 * m.confidence + (hit ? .16 : -.36 * (1 - a.recovery * .6)), -1, 1);
  m.boost *= .35;
  m.correction *= .2;
  m.fatigue = clamp(m.fatigue + .022 * (1.4 - a.endurance));
}
