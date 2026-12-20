// The ending's optional "what if" theatre. Nothing in the simulator can
// unlock, update or overwrite a real result. All routes read a frozen set of
// tickets. Only the actually selected path is ever recorded by life.js.
import { ACTIVITIES, EXAM_CONFIG, CONTESTS, STAGES, JOBS } from './catalog.js';
import { selectExamBoost, examPoints, eventTier, drawJob } from './rules.js';
import { statDraw } from './spins.js';
import { ageOf, story, total } from './story.js';
import { applicationAt, educationFork, contestBase, growthTable, scoreBonus, targetAt } from './routes.js';

const challenges = [9, 14, 18, 19];
const matters = [3, 6, 9, 14, 16, 19];
const stageIndex = (age) => STAGES.findIndex((s) => s[0] === age);
const int = (n, max) => Number.isInteger(n) && n >= 0 && n < max;
const tickets = (a, k) => Array.isArray(a) && a.length === k && a.every((x) => int(x, 1000));
const equal = (a, b) => a?.length === b?.length && a.every((x, i) => x === b[i]);

export function capture(log, draw, forks, contests, pick) {
  // Old saves remain playable. Never guess which of several tickets led
  // to a number if a round predates this version.
  if (log.length !== STAGES.length || !int(draw, 1e6) || !log.every((e) => tickets(e.digits, 6))) return null;
  const offers = {},
    events = {},
    exams = {};
  for (const [age, s] of Object.entries(forks)) {
    if (!s.dealt) return null;
    offers[age] = s.dealt.map(([name]) => ACTIVITIES.findIndex(([n]) => n === name));
  }
  // The job and all of the actual outcomes are committed first. Prepare
  // values for *unvisited* exams/contests once, never when comparing.
  for (const age of [15, 18]) {
    const e = log[stageIndex(age)].exam;
    if (e && (!tickets(e.digits, e.subjects.length + 2) || !int(e.level, 3))) return null;
    const list = e ? e.digits.slice() : [];
    while (list.length < 7) list.push(pick());
    exams[age] = list;
  }
  for (const age of challenges) {
    const i = stageIndex(age),
      b = log[i].battle;
    events[age] = [
      CONTESTS.indexOf(contests[age]),
      b ? b.target : targetAt(i, pick()),
      b ? b.bonus : scoreBonus(pick()),
    ];
  }
  return { v: 1, draw, offers, events, exams };
}

function optionsFor(tape, age, edu) {
  const fork = educationFork(age, edu);
  if (fork) return fork;
  if (tape.offers[age]) return { title: '何に力を入れる？', options: tape.offers[age].map((i) => ACTIVITIES[i]) };
  return null;
}
function contest(event, stats) {
  const [k, target, bonus] = event,
    config = CONTESTS[k];
  const base = contestBase(config, stats);
  return { title: config.title, base, bonus, target, win: base + bonus >= target };
}
function enter(code, level, stats, rounds, digits) {
  const cfg = EXAM_CONFIG[code];
  const [name, line] = cfg.schools[level];
  const boost = selectExamBoost(stats, rounds, digits[0], digits[1]);
  const scores = cfg.subjects.map((subject, i) => examPoints(subject, stats, rounds, digits[2 + i], boost));
  const sum = total(scores);
  return {
    title: cfg.name + '・' + name,
    name,
    subjects: cfg.subjects,
    scores,
    total: sum,
    max: scores.length * 100,
    line,
    pass: sum >= line,
    boost: boost.kind,
    boostAdd: boost.add,
    level,
  };
}
// Edits are keyed by age, so taking a new exam doesn't shift a later
// selection. Reuse the player's future choices whenever they still exist.
// If a new route opens an unseen fork, let the player choose it in the UI.
export function follow(row, edits = {}) {
  const tape = row.parallel,
    log = [],
    nodes = [],
    bonuses = [];
  const stats = Array(6).fill(0);
  let edu = '',
    school = '',
    ids = [];
  for (const [i, stage] of STAGES.entries()) {
    const age = stage[0],
      original = row.log[i];
    const fork = optionsFor(tape, age, edu);
    let route = null,
      apply = null;
    if (fork) {
      const selected = edits[age]?.name ?? original.route;
      const choice = fork.options.find(([name]) => name === selected);
      const node = { age, i, ...fork, selected, previous: original.route, level: original.exam?.level };
      nodes.push(node);
      if (!choice) return { ask: node, nodes, log, stats };
      route = choice[0];
      ids = choice[1];
      if (applicationAt(age, choice[2])) apply = choice[2];
      else if (choice[2]) edu = choice[2];
    }
    const { freeze, fever, digits } = original;
    const v = digits.map((n, k) => {
      const extra = bonuses.some((b) => i <= b.until && b.ids.includes(k));
      const value = statDraw(n, growthTable(fever, ids.includes(k), extra), freeze);
      stats[k] += value;
      return value;
    });
    const tier = eventTier(stage, stats, i);
    const e = {
      age: ageOf(age, edu),
      stage: stage[1],
      value: stage[3][tier],
      story: story(i, tier),
      v,
      route,
      freeze,
      fever,
    };
    log.push(e);
    if (apply) {
      const level = edits[age]?.level ?? (original.route === route ? original.exam?.level : undefined);
      if (!int(level, 3)) return { ask: { ...nodes.at(-1), school: apply }, nodes, log, stats };
      const exam = enter(apply, level, stats, i + 1, tape.exams[age]);
      e.exam = exam;
      if (exam.pass) {
        edu = apply;
        school = exam.name;
        bonuses.push({ ids: [1, 5], until: i + 3 });
      } else {
        edu = apply === 'h' ? 'm' : 'h';
        school = '';
      }
    } else if (tape.events[age]) {
      const event = tape.events[age];
      e.battle = contest(event, stats);
      if (e.battle.win) bonuses.push({ ids: CONTESTS[event[0]].reward, until: i + 3 });
    }
  }
  const jobId = drawJob(edu, stats, tape.draw / 1e6, log).id;
  return { jobId, edu, school, log, stats, nodes };
}

function matches(a, b) {
  if (a.route !== b.route || a.age !== b.age || a.value !== b.value || !equal(a.v, b.v)) return false;
  if (!!a.exam !== !!b.exam || !!a.battle !== !!b.battle) return false;
  if (a.exam) {
    if (!equal(a.exam.scores, b.exam.scores)) return false;
    if (['title', 'boost', 'line', 'pass', 'total'].some((k) => a.exam[k] !== b.exam[k])) return false;
  }
  return !a.battle || ['title', 'base', 'target', 'bonus', 'win'].every((k) => a.battle[k] === b.battle[k]);
}
// Verify the recorded path before offering a comparison. Future changes to a
// weight table or corrupted tickets must never silently rewrite the past.
export function canCompare(row) {
  try {
    const t = row?.parallel;
    if (t?.v !== 1 || !int(t.draw, 1e6) || !JOBS[row.jobId - 1] || row.log.length !== STAGES.length) return false;
    if (!row.log.every((e) => tickets(e.digits, 6))) return false;
    if (![15, 18].every((age) => tickets(t.exams[age], 7))) return false;
    if (Object.keys(t.offers).length !== 3 || Object.keys(t.events).length !== 4) return false;
    for (const [age, offer] of Object.entries(t.offers)) {
      if (
        !matters.includes(+age) ||
        offer.length !== 3 ||
        new Set(offer).size !== 3 ||
        !offer.every((n) => int(n, ACTIVITIES.length))
      )
        return false;
    }
    for (const age of challenges) {
      const [index, target, bonus] = t.events[age];
      const delta = target - targetAt(stageIndex(age), 0);
      if (!int(index, CONTESTS.length) || CONTESTS[index].age !== age || !int(delta, 16) || !int(bonus - 1, 20))
        return false;
    }
    const result = follow(row);
    return (
      !result.ask &&
      result.jobId === row.jobId &&
      result.edu === row.edu &&
      result.school === row.school &&
      equal(result.stats, row.stats) &&
      result.log.every((e, i) => matches(e, row.log[i]))
    );
  } catch {
    return false;
  }
}

export function differences(a, b) {
  const stats = [a, b].map(() => Array(6).fill(0));
  return a.log.map((e, i) => {
    const f = b.log[i];
    for (let k = 0; k < 6; k++) {
      stats[0][k] += e.v[k];
      stats[1][k] += f.v[k];
    }
    const ai = e.exam,
      bi = f.exam,
      ac = e.battle,
      bc = f.battle;
    const changed = f.route !== e.route || ai?.title !== bi?.title || ai?.pass !== bi?.pass || ac?.win !== bc?.win;
    const delta = f.v.map((v, k) => v - e.v[k]);
    return {
      i,
      a: e,
      b: f,
      left: stats[0].slice(),
      right: stats[1].slice(),
      delta,
      changed,
      moved: changed || delta.some(Boolean) || ai?.total !== bi?.total || ac?.base !== bc?.base,
    };
  });
}
