// node ops/dev-games/test-forty-engine.mjs [number of lives] [filename under forty-qa]
import { spinTime, movieTime } from './forty-duration.mjs';
import { routes } from './life-jackpot/forty/moments.js';
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import {
  create,
  next,
  draw,
  finish,
  JOBS,
  EVENTS,
  MODES,
  SKILLS,
  TITLES,
  ACHIEVEMENTS,
  ENDINGS,
  STATS,
  RANKS,
  AGES,
} from './life-jackpot/forty/engine/index.js';

import { plan, omens, cuts, seals } from './life-jackpot/forty/direction.js';
import { previewEnding } from './life-jackpot/forty/engine/preview.js';
const N = Number(process.argv[2] || 100000);
if (!Number.isSafeInteger(N) || N < 1) throw Error('Use a positive integer');
const zero = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));
const catalog = { JOBS, MODES, SKILLS, TITLES, ACHIEVEMENTS, ENDINGS, EVENTS };
for (const [key, rows] of Object.entries(catalog)) {
  const ids = rows.map((row) => (key === 'EVENTS' ? row.id : row.name));
  assert(!ids.some((id) => !id));
  assert.equal(rows.length, new Set(ids).size, key);
}
for (const { name } of ENDINGS) assert.equal(finish(previewEnding(name)).ending, name);
for (const e of EVENTS) {
  let s = create(4321);
  while (next(s).age < e.age) s = draw(s);
  const h = draw(s, 0, false, { event: e.id }).history.at(-1);
  if (e.job) assert.equal(h.job, e.job);
  assert.equal(h.id, e.id);
  assert.equal(h.age, e.age);
}
const r = {
  lives: N,
  inputs:
    'seed 0…N−1. Separate reproducible PRNG for uniform valid choices and 50% timing on timing events. Additional counterfactual cases excluded from these distributions.',
  ranks: zero(RANKS),
  exams: {},
  jobs: zero(JOBS.map((j) => j.name)),
  entries: zero(MODES.map((m) => m.name)),
  phases: {},
  freeze: zero(Array.from({ length: 11 }, (_, i) => i)),
  levels: {},
  plannedOmens: zero(omens),
  plannedCuts: zero(cuts),
  plannedSeals: zero(seals),
  firstFreezeExamples: {},
  firstRankExamples: {},
  events: zero(EVENTS.map((e) => e.id)),
  skills: zero(SKILLS.map((e) => e.name)),
  titles: zero(TITLES.map((e) => e.name)),
  achievements: zero(ACHIEVEMENTS.map((e) => e.name)),
  revivals: {},
  promotions: {},
  recoveryEffects: zero(routes.map((x) => x[5])),
  openings: {},
  setbacks: {},
  totalDraws: 0,
  abilityRolls: { fever: 0, faces: zero(Array.from({ length: 20 }, (_, i) => i + 1)), focus: zero([0, 1, 2, 3, 4, 5]) },
  rewrite: 0,
  comeback: 0,
  lateDream: 0,
  forcedChoiceComparisons: {},
  maxModeRun: 0,
};
const add = (dict, k) => (dict[k] = (dict[k] || 0) + 1);
const nominal = [];
const income = [],
  wealth = [],
  scores = [];
function stats(dist) {
  dist.sort((a, b) => a - b);
  return Object.fromEntries([
    ['mean', +(dist.reduce((s, v) => s + v, 0) / dist.length).toFixed(2)],
    ...[0, 0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 0.999, 1].map((q) => [
      'p' + q * 100,
      dist[Math.floor(q * (dist.length - 1))],
    ]),
  ]);
}
function subset(dict, name, s, f) {
  const v = (dict[name] ??= { n: 0, meanScore: 0, meanIncome: 0, ratioSOrAbove: 0 });
  v.n++;
  v.meanScore += f.score;
  v.meanIncome += s.stats.年収;
  v.ratioSOrAbove += +(RANKS.indexOf(f.rank) >= 4);
}
function run(seed, intervene = 0, strict = false) {
  let duration = 0;
  let x = (seed + 1) >>> 0,
    s = create(seed),
    p,
    streak = 0,
    last = '';
  const rnd = () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
  while ((p = next(s))) {
    const selected = Math.floor(rnd() * p.choices.length),
      timed = rnd() < 0.5;
    const choice = p.age === 28 && intervene ? intervene - 1 : selected;
    const prev = s;
    s = draw(s, choice, timed);
    if (!strict) continue;
    const h = s.history.at(-1);
    assert.equal(h.age, AGES[prev.history.length]);
    assert.equal(h.gains.length, 6);
    assert.equal(s.growthTurns, s.history.length);
    assert.equal(!!h.fever, h.letters === '11111');
    if (h.fever) r.abilityRolls.fever++;
    assert(h.focus >= 0 && h.focus < 6);
    add(r.abilityRolls.focus, h.focus);
    h.gains.forEach((v, i) => {
      assert(Number.isInteger(v) && v >= 1 && v <= 20);
      assert.equal(s.talents[i], (prev.talents?.[i] ?? 0) + v);
      add(r.abilityRolls.faces, v);
    });
    assert.equal(h.stage, p.stage);
    assert(prev.history.length + 1 === s.history.length);
    if (h.level >= 4 || h.revival || h.freeze || h.promotion) assert(h.success);
    if (h.level >= 4) assert(Object.values(h.changes).some((n) => n > 0));
    if (h.freeze === 10) assert(s.rewrite && h.level === 6 && h.memory < h.age);
    if (h.age < 18) assert(!h.job && s.stats.年収 === 0);
    if (h.age === 21) {
      assert(s.offers.length >= 2);
      assert.equal(new Set(s.offers).size, s.offers.length);
    }
    if (s.training) assert(s.university && s.stats.年収 === 0 && h.age === 22);
    if (s.children) assert(s.married);
    if (h.age >= 22) assert(h.job);
    if (h.age === 24 || h.age === 33) assert.equal(EVENTS.find((e) => e.id === h.id).job, h.job);
    assert(h.memory < h.age);
    const show = plan(s);
    duration += spinTime(s, p, show);
    if (h.revival) add(r.recoveryEffects, routes.find((row) => row[0].test(h.revival))[5]);
    assert.ok(show.symbol);
    if (h.exam) {
      const x = h.exam;
      let total = 0,
        max = 0;
      for (const paper of x.papers) {
        assert.equal(
          paper.points,
          paper.subjects.reduce((sum, u) => sum + u.points, 0),
        );
        assert.equal(
          paper.max,
          paper.subjects.reduce((sum, u) => sum + u.max, 0),
        );
        assert(paper.subjects.every((u) => Number.isInteger(u.points) && u.points >= 0 && u.points <= u.max));
        total += paper.points;
        max += paper.max;
      }
      assert.equal(total, x.total);
      assert.equal(max, x.max);
      assert.equal(h.success, total >= x.border || !!h.revival);
      if (h.revival) assert(total < x.border && (x.extra + total === x.border || x.waitlist === total));
      const key = [
        h.age,
        ...(h.age === 15 || h.age === 18 ? [x.school] : []),
        x.kind,
        x.papers.map((g) => g.subjects.length).join('+'),
      ].join(' ');
      const v = (r.exams[key] ??= { count: 0, pass: 0, revival: 0, min: max, max: 0 });
      v.count++;
      v.pass += +h.success;
      v.revival += +!!h.revival;
      v.min = Math.min(v.min, x.border);
      v.max = Math.max(v.max, x.border);
    }
    assert.equal(show.seal >= 0, h.level >= 4);
    if (show.seal >= 0) add(r.plannedSeals, seals[show.seal]);
    if (show.omen >= 0) add(r.plannedOmens, omens[show.omen]);
    add(r.plannedCuts, cuts[show.cut]);
    if (h.freeze) r.firstFreezeExamples[h.freeze] ??= { seed, age: h.age };
    for (const k of STATS) {
      const n = s.stats[k];
      assert(Number.isSafeInteger(n) && n >= 0);
      assert.equal(prev.stats[k] + (h.changes[k] || 0), n);
    }
    if (seed < 100) {
      // Simulate a reload before revealing the next spin. Timing and input are data,
      // the renderer never passes a speed or skip flag.
      const restored = draw(JSON.parse(JSON.stringify(prev)), choice, timed);
      assert.deepEqual(JSON.parse(JSON.stringify(restored)), JSON.parse(JSON.stringify(s)));
    }
    if (h.mode && ['突入', '昇格'].includes(h.phase)) add(r.entries, h.mode);
    if (h.mode) add(r.phases, h.phase);
    streak = h.mode && h.mode === last ? streak + 1 : 1;
    last = h.mode;
    r.maxModeRun = Math.max(r.maxModeRun, streak);
    add(r.freeze, h.freeze);
    add(r.events, h.id);
    add(r.levels, h.level);
    if (h.revival) add(r.revivals, h.revival);
    if (h.promotion) add(r.promotions, h.promotion);
    r.totalDraws++;
  }
  if (strict) nominal.push((duration + movieTime(s)) / 1000);
  return s;
}
const started = performance.now();
for (let i = 0; i < N; i++) {
  const s = run(i, 0, true),
    f = finish(s);
  assert.equal(s.history.length, AGES.length);
  assert.equal(draw(s), s);
  assert(f.title && f.ending && f.job && f.rank && f.epilogue);
  add(r.ranks, f.rank);
  r.firstRankExamples[f.rank] ??= s.seed;
  add(r.jobs, s.job);
  for (const k of s.skills) add(r.skills, k);
  for (const k of f.titles) add(r.titles, k);
  for (const k of f.achievements) add(r.achievements, k);
  income.push(s.stats.年収);
  wealth.push(s.stats.資産);
  scores.push(f.score);
  subset(r.openings, s.history[0].title, s, f);
  subset(r.setbacks, s.earlyLosses, s, f);
  if (s.rewrite) r.rewrite++;
  if (s.earlyLosses >= 3 && RANKS.indexOf(f.rank) >= 4) r.comeback++;
  if (s.fulfilled && s.changed) r.lateDream++;
}
r.elapsedSeconds = +((performance.now() - started) / 1000).toFixed(3);
r.incomeManYen = stats(income);
r.assetsManYen = stats(wealth);
r.score = stats(scores);
r.nominalSeconds = stats(nominal);
for (let i = 0; i < Math.min(5000, N); i++)
  for (let arm = 1; arm <= 3; arm++) {
    const s = run(i, arm);
    subset(r.forcedChoiceComparisons, s.history.find((h) => h.age === 28).choice, s, finish(s));
  }
for (const dict of [r.openings, r.setbacks, r.forcedChoiceComparisons]) {
  for (const v of Object.values(dict))
    for (const k of ['meanScore', 'meanIncome', 'ratioSOrAbove']) v[k] = +(v[k] / v.n).toFixed(4);
}
for (const [key, m] of Object.entries(r))
  if (
    [
      'entries',
      'freeze',
      'incomeManYen',
      'assetsManYen',
      'ranks',
      'score',
      'forcedChoiceComparisons',
      'setbacks',
      'elapsedSeconds',
      'maxModeRun',
    ].includes(key)
  )
    console.log(key, m);
for (const k of ['jobs', 'skills', 'events', 'titles', 'achievements'])
  console.log(
    k,
    'unseen:',
    Object.keys(r[k]).filter((key) => !r[k][key]),
  );
if (N >= 100000) {
  for (const k of ['jobs', 'skills', 'events', 'titles', 'achievements', 'freeze', 'entries', 'ranks'])
    assert(
      Object.values(r[k]).every((n) => n > 0),
      'unreached entry in ' + k,
    );
  assert(r.maxModeRun <= 4);
}
if (process.argv[3])
  writeFileSync(new URL('./forty-qa/' + process.argv[3], import.meta.url), JSON.stringify(r, null, 2) + '\n');
