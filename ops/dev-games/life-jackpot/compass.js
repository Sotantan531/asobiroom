// A guide to the education requirements, not a predictor of future spins.
// Build the paths from the same choices as the game. Keep failed exams as
// possible outcomes, but never offer "fail on purpose" as a way to a job.
import { educationFork, applicationAt } from './routes.js';
import { STAGES, EDU } from './catalog.js';
import { goals } from './story.js';

export const milestones = [12, 15, 18, 20];
const labels = {
  12: { m: '中学校', p: '架空ルート' },
  15: { h: '高校', m: '経験を積む' },
  18: { h: '就職・活動', u: '大学', v: '専門学校', l: '資格課程' },
  20: { u: '卒業', v: '卒業', l: '修了', s: '別の道へ', d: '別の道へ' },
};

function paths(edu = '', steps = [], position = 0) {
  const age = milestones[position];
  const fork = age && educationFork(age, edu);
  if (!fork) return [{ edu, steps }];
  return fork.options.flatMap(([name, , course]) => {
    const exam = applicationAt(age, course);
    const title = labels[age][course];
    return (exam ? [true, false] : [null]).flatMap((pass) => {
      // A failed entrance exam keeps the preceding qualification.
      const to = pass === false ? edu : course;
      const step = { age, name, course, title, pass, to };
      return paths(to, [...steps, step], position + 1);
    });
  });
}
export const roads = paths();
const allows = (job, edu) => job.edu === '*' || (!!edu && job.edu.includes(edu));
const totalAt = STAGES.length;
const stepAt = (route, age) => route.steps.find((s) => s.age === age);

// Read the public decisions and finished results only. Never consult a
// reserved draw, the random source, selected job or the what-if tape.
export function journey({ index = 0, phase = 'intro', life = {}, routeLog = [], log = [] } = {}) {
  const age = STAGES[index]?.[0] ?? 0;
  const visited = new Map(routeLog.filter((x) => x && milestones.includes(x.age)).map((x) => [x.age, x.name]));
  const results = new Map(log.filter((x) => x.exam).map((x) => [x.age, x.exam.pass]));
  const stats = Array(6).fill(0);
  for (const item of log) item.v.forEach((v, i) => (stats[i] += v));
  const complete = log.length === totalAt;
  const fixed = phase === 'fork' && !!educationFork(age, life.edu);
  const options = roads.filter((r) => {
    if (complete && r.edu !== life.edu) return false;
    for (const [t, name] of visited) {
      const step = stepAt(r, t);
      if (!step || step.name !== name || (results.has(t) && results.get(t) !== step.pass)) return false;
    }
    return true;
  });
  const passes = (r) => r.steps.every((s) => s.pass !== false || results.has(s.age));
  return {
    stats,
    age,
    fixed,
    visited,
    results,
    options,
    passes,
    edu: life.edu,
    exam: life.application || null,
    complete,
    left: totalAt - log.length,
  };
}

export function direction(job, ctx) {
  const { stats, age, visited, options, passes, edu, exam, complete, left } = ctx;
  const g = goals(job, stats);
  const allowed = options.filter((r) => allows(job, r.edu));
  const favorable = allowed.filter(passes);
  const sealed = complete ? allows(job, edu) : options.length > 0 && allowed.length === options.length;
  const status = sealed ? 'ready' : !allowed.length ? 'out' : !favorable.length ? 'conditional' : 'open';
  const limit = g.needed > left * job.ids.length * 20;
  const eligible = sealed && !g.needed;
  const active = ctx.fixed && status === 'open' && !limit;
  // A choice gets the crosshair only if the route still works after
  // successful exams and at least one of the alternatives closes it.
  const picks = active ? [...new Set(favorable.map((r) => stepAt(r, age)?.name).filter(Boolean))] : [];
  const guided = !!picks.length && picks.length < educationFork(age, edu).options.length;
  const target = guided ? picks : [];
  const future = milestones.filter((t) => !visited.has(t) && t >= age);
  const upcoming = future.find(
    (t) =>
      favorable.some((r) => stepAt(r, t)) &&
      options.some((r) => {
        const name = stepAt(r, t)?.name;
        return name && !favorable.some((s) => stepAt(s, t)?.name === name);
      }),
  );
  const choices = upcoming ? [...new Set(favorable.map((r) => stepAt(r, upcoming)?.title).filter(Boolean))] : [];
  const next = choices.length ? upcoming + '歳　' + (choices.length === 1 ? choices[0] : '進路選択') : '';
  const needsPass = !!exam && status === 'open' && !allowed.some((r) => stepAt(r, age)?.pass === false);
  function heading() {
    if (job.edu === '*') return '進路は自由';
    if (status === 'out') return '今回は進路が対象外';
    if (status === 'conditional') return '合格後は対象外';
    if (sealed) return '進路条件クリア';
    if (needsPass) return '入試合格が必要';
    return next || '進路を確認';
  }
  const title = heading();
  function tip() {
    if (status === 'out' || status === 'conditional') return title;
    if (limit) return complete ? '能力があと' + g.needed + '点必要だった' : '能力不足で今回は候補外';
    if (eligible) return complete ? '最終抽選の候補入り！' : '進路と能力を達成！';
    if (guided) return picks.length === 1 ? '次の選択　' + choices[0] : '的マークの進路が対象';
    if (needsPass) return '入試に合格すると前進！';
    if (g.needed) return g.names + ' あと' + g.needed;
    return next || title;
  }
  return { g, limit, eligible, status, target, needsPass, next, title, hint: tip(), favorable, allowed };
}

// Four stops on the card. Show the path already taken even when the
// target became unavailable. A pending exam retains a hollow marker.
export function stations(ctx, d) {
  const out = [];
  for (const t of milestones) {
    if (ctx.visited.has(t)) {
      const step = stepAt(ctx.options[0] || { steps: [] }, t);
      if (!step) continue;
      const known = ctx.results.has(t);
      const state = known ? (ctx.results.get(t) ? 'passed' : 'failed') : step.pass === null ? 'taken' : 'pending';
      out.push({
        age: t,
        state,
        title: step.title,
        note: known ? (ctx.results.get(t) ? '合格' : '不合格') : state === 'pending' ? '入試' : '選択済',
      });
      continue;
    }
    if (d.status === 'out' || d.status === 'conditional' || d.status === 'ready') break;
    const future = d.favorable.map((r) => stepAt(r, t)).filter(Boolean);
    if (!future.length) break;
    const choices = [...new Set(future.map((s) => s.title))];
    const same = choices.length === 1;
    const title = same ? choices[0] : '複数の道';
    out.push({
      age: t,
      state: ctx.age === t && ctx.fixed ? 'now' : 'future',
      title,
      note: future.every((s) => s.pass === true) ? '要合格' : same ? '進路' : choices.length + '通り',
    });
  }
  return out;
}

export function guidance(ctx, d) {
  const list = d.favorable.length ? d.favorable : d.allowed;
  const possible = [...new Set(list.map((r) => EDU[r.edu]))];
  if (d.limit)
    return ctx.complete
      ? '能力があと' + d.g.needed + '点足りませんでした。'
      : '残り' + ctx.left + '回で毎回＋20でも、必要な合計に届きません。';
  if (d.status === 'out') return 'この人生の進路では候補に入りません。別の職業を選ぶか、次の人生で挑戦できます。';
  if (d.status === 'conditional') return '受験中の課程に合格すると、この職業の進路条件から外れます。';
  if (d.eligible)
    return ctx.complete ? '今回の最終抽選の候補です。' : '条件を満たしました。最後の抽選で候補に入ります。';
  if (d.status === 'ready') return '進路の条件を満たしています。得意な能力を伸ばそう。';
  if (d.needsPass) return '受験する学校の難易度にかかわらず、合格すると次の進路に進めます。';
  if (possible.length > 1) return '目標に合う進路　' + possible.join('・');
  if (d.target.length === 1) return '今回の分岐では「' + d.target[0] + '」が目標の進路につながります。';
  return 'これから選ぶ進路の目安です。入試のある学校では合格が必要です。';
}
