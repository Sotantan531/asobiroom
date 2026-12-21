// Independent paths for the original 12 turns. 0 = choose without
// an exam, + = pass, - = fail. A failure can preserve a qualification,
// but must not turn an otherwise incompatible course into a recommendation.
import assert from 'node:assert/strict';
import { JOBS, STAGES, EDU } from './life-jackpot/catalog.js';
import { eligibleJobs } from './life-jackpot/rules.js';
import { educationFork } from './life-jackpot/routes.js';
import { journey, direction, roads, stations, guidance } from './life-jackpot/compass.js';

const examples = [
  ['p', 'p0'],
  ['m', 'm0 m0'],
  ['m', 'm0 h-'],
  ['h', 'm0 h+ h0'],
  ['h', 'm0 h+ u-'],
  ['h', 'm0 h+ v-'],
  ['h', 'm0 h+ l-'],
  ['u', 'm0 h+ u+ u0'],
  ['v', 'm0 h+ v+ v0'],
  ['l', 'm0 h+ l+ l0'],
  ['s', 'm0 h+ v+ s0'],
  ['d', 'm0 h+ u+ d0'],
  ['d', 'm0 h+ l+ d0'],
].map(([end, s]) => ({ end, tokens: s.split(' ') }));
const stringify = (end, steps) => end + '=' + steps.join(' ');
assert.deepEqual(
  new Set(
    roads.map((r) =>
      stringify(
        r.edu,
        r.steps.map((s) => s.course + (s.pass === null ? '0' : s.pass ? '+' : '-')),
      ),
    ),
  ),
  new Set(examples.map((p) => stringify(p.end, p.tokens))),
);
const allowed = (j, e) => j.edu === '*' || j.edu.includes(e);
function frame(prefix, apply = '') {
  const routeLog = [],
    log = [];
  const ages = [12, 15, 18, 20];
  let edu = '',
    i = 0;
  const path = [...prefix, ...(apply ? [apply + '?'] : [])];
  for (const [age, stage] of STAGES) {
    if (age === ages[i] && i >= path.length) break;
    const item = { age, stage, v: Array(6).fill(15) };
    if (age === ages[i]) {
      const [to, verdict] = path[i++];
      const option = educationFork(age, edu).options.find((opt) => opt[2] === to);
      routeLog.push({ age, name: option[0], ids: option[1] });
      if (verdict === '?') {
        log.push(item);
        break;
      }
      if (verdict !== '0') item.exam = { pass: verdict === '+' };
      if (verdict !== '-') edu = to;
    }
    log.push(item);
  }
  return {
    index: apply ? log.length - 1 : Math.min(11, log.length),
    phase: apply ? 'examReady' : 'fork',
    routeLog,
    log,
    life: { edu, application: apply },
  };
}

const distinct = new Set();
let forks = 0,
  waiting = 0;
for (const { tokens } of examples) {
  for (let i = 0; i < tokens.length; i++) {
    const prefix = tokens.slice(0, i),
      key = prefix.join(' ');
    if (distinct.has(key)) continue;
    distinct.add(key);
    const alternatives = examples.filter((p) => prefix.every((v, j) => p.tokens[j] === v));
    const state = frame(prefix);
    const ctx = journey(state);
    const choices = educationFork(ctx.age, state.life.edu).options;
    for (const job of JOBS) {
      const d = direction(job, ctx);
      const best = alternatives.filter((p) => allowed(job, p.end) && p.tokens.slice(i).every((t) => t[1] !== '-'));
      const compatible = choices.filter(([, , e]) => best.some((p) => p.tokens[i][0] === e));
      const proposed = (compatible.length === choices.length ? [] : compatible).map(([name]) => name);
      assert.deepEqual(d.target.slice().sort(), proposed.sort(), job.id + ' path ' + key);
      assert.equal(
        d.status === 'ready',
        alternatives.every((p) => allowed(job, p.end)),
      );
      assert.equal(
        d.status === 'out',
        alternatives.every((p) => !allowed(job, p.end)),
      );
      assert(guidance(ctx, d));
      const rail = stations(ctx, d);
      assert(rail.length <= 4 && !rail.some((s) => !s.title || !s.note));
      forks++;
    }
    for (const e of new Set(alternatives.filter((p) => p.tokens[i][1] === '+').map((p) => p.tokens[i][0]))) {
      const pre = frame(prefix, e),
        ctx = journey(pre);
      const yes = alternatives.filter((p) => p.tokens[i] === e + '+');
      const no = alternatives.find((p) => p.tokens[i] === e + '-');
      for (const job of JOBS) {
        const d = direction(job, ctx);
        assert.equal(d.status === 'conditional', allowed(job, no.end) && !yes.some((p) => allowed(job, p.end)));
        assert.equal(!!d.needsPass, !allowed(job, no.end) && yes.some((p) => allowed(job, p.end)));
        assert(stations(ctx, d).some((s) => s.age === ctx.age && s.state === 'pending'));
        const fake = { ...pre, reserved: { scores: [100, 100, 100, 100, 100], job: 99, parallel: 'unreleased' } };
        assert.deepEqual(direction(job, journey(fake)), d);
        waiting++;
      }
    }
  }
}
let grades = 0;
for (const edu of Object.keys(EDU)) {
  for (let n = 12; n <= 240; n++) {
    const stats = Array.from({ length: 6 }, (_, i) => 12 + ((n + i * 71 - 12) % 229));
    const log = STAGES.map(([age], j) => ({ age, v: stats.map((x) => Math.floor(x / 12) + (j < x % 12 ? 1 : 0)) }));
    const ctx = journey({ index: 11, phase: 'jobReady', log, life: { edu } });
    const expected = new Set(eligibleJobs(edu, stats, log).map((x) => x.job.id));
    for (const job of JOBS) {
      const d = direction(job, ctx);
      assert.equal(d.eligible, expected.has(job.id));
      assert.equal(d.status === 'ready', allowed(job, edu));
      assert.equal(d.limit, d.g.needed > 0);
      grades++;
    }
  }
}
const stage = frame(['m0', 'h+', 'u+']);
const near = stage.log.map((s) => ({ ...s, v: Array(6).fill(2) }));
const limit = direction(JOBS[98], journey({ ...stage, log: near }));
assert.equal(limit.limit, true);
assert.equal(limit.target.length, 0);
const user = direction(JOBS[98], journey(frame([])));
assert.deepEqual(user.target, ['中学校へ進む']);
const missed = direction(
  JOBS[98],
  journey({
    ...stage,
    phase: 'ready',
    life: { edu: 'd' },
    routeLog: [...stage.routeLog, { age: 20, name: '中退して別の道へ' }],
  }),
);
assert.equal(missed.status, 'out');
console.log(
  'PASS',
  roads.length,
  'paths,',
  forks,
  'choices,',
  waiting,
  'unopened exams,',
  grades,
  'final job checks',
);
