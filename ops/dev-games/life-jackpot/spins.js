import { cueLevels, FREEZE_RATE, letters } from './catalog.js';
import { random1000, fxPlan, cueFor, CUE_TIMES, makeCuePlan, revivalSteps } from './rules.js';
function restrictedPick(n, current) {
  const table = current.slice(9),
    sum = table.reduce((a, b) => a + b, 0);
  let x = (n * sum) / 1000;
  for (let j = 0; j < table.length; j++) {
    x -= table[j];
    if (x < 0) return j + 10;
  }
  return 20;
}
function pick(n, table) {
  let a = 0;
  for (let i = 0; i < table.length; i++) {
    a += table[i];
    if (n < a) return i + 1;
  }
  return 20;
}

export function statDraw(n, table, freeze = false) {
  return freeze ? restrictedPick(n, table) : pick(n, table);
}

// Draw only on a committed spin. Controls alter the presentation, never this selection.
export function roll(currentTable, carried, D = null) {
  const feverHits = D
    ? D.fever
      ? letters.slice()
      : D.reach
        ? letters.map((l, i) => (i === 4 ? '' : l))
        : letters.map(() => '')
    : carried
      ? letters.slice()
      : letters.map((l) => (random1000() < 450 ? l : ''));
  const feverActive = carried || feverHits.every(Boolean);
  const feverNext = feverActive && (D ? D.continue !== false : random1000() < 750);
  const globalFreeze = D ? !!D.freeze : random1000() < FREEZE_RATE;
  // Store the six percentile tickets, not a seed or a second draw. They
  // stay aligned with the same stat even when a different route is selected.
  const digits = D ? undefined : Array.from({ length: 6 }, () => random1000());
  const pending = D
    ? D.values.slice()
    : digits.map((n, i) => statDraw(n, currentTable(feverActive, i), globalFreeze));

  const roundCue = globalFreeze ? cueLevels[4] : random1000() < 350 ? cueFor(pending) : null;
  const cuePlan =
    D && !globalFreeze
      ? D.cue === undefined
        ? null
        : {
            first: D.first ?? D.cue,
            top: D.cue,
            lead: D.first !== undefined ? 1050 : 0,
            duration: CUE_TIMES[D.cue] + (D.first !== undefined ? 1050 : 0),
          }
      : globalFreeze
        ? { first: 4, top: 4, lead: 0, duration: CUE_TIMES[4] }
        : roundCue
          ? makeCuePlan(pending, random1000(), random1000())
          : null;
  const styles = pending.map((v, i) =>
      globalFreeze
        ? 'global'
        : D
          ? i === 0
            ? D.style || 'normal'
            : 'normal'
          : fxPlan(v, v >= 10 ? random1000() : 0),
    ),
    revivalCounts = styles.map((s) => (s === 'revival' ? (D ? D.steps || 1 : revivalSteps(random1000())) : 1));

  return {
    carried,
    feverHits,
    feverActive,
    feverNext,
    globalFreeze,
    pending,
    styles,
    revivalCounts,
    cuePlan,
    digits,
  };
}
export function schedule(
  { carried, feverHits, feverActive, globalFreeze, pending, styles, revivalCounts, cuePlan },
  fast,
) {
  const reach = feverHits.slice(0, 4).every(Boolean),
    fTimes = fast ? [80, 130, 180, 230, 280] : [430, 660, 890, 1120, reach ? 2300 : 1350],
    feverEnd = fTimes[4],
    mainStart = feverEnd + (feverActive && !carried && !fast ? 1550 : 160),
    normal = pending.map((v, i) => i).filter((i) => pending[i] < 10),
    special = pending.map((v, i) => i).filter((i) => pending[i] >= 10),
    order = [...normal, ...special],
    times = Array(6).fill(0);
  let next = mainStart + (fast ? 140 : cuePlan ? (globalFreeze ? 600 : 0) + cuePlan.duration + 350 : 1150);
  for (const i of order) {
    times[i] =
      next +
      (pending[i] >= 10 && !fast && !globalFreeze
        ? styles[i] === 'cutin'
          ? 2100
          : 2850 + (styles[i] === 'revival' ? (revivalCounts[i] - 1) * 280 : 0)
        : 0);
    next = times[i] + (fast ? 90 : globalFreeze ? 420 : pending[i] >= 10 ? (pending[i] >= 15 ? 1650 : 1200) : 210);
  }
  const holdAt = mainStart + 600,
    holdMs = globalFreeze && !fast ? 2400 : 0,
    end = next + (fast ? 100 : globalFreeze ? 1550 : 350);

  return { reach, fTimes, feverEnd, mainStart, special, order, times, holdAt, holdMs, end };
}
