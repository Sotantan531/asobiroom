import { modes, chart, grade } from './flight.mjs';
import { stampBook, region, bound, orderOfDay, jst } from './stamps.mjs';
export { dispatchEvent, orderOfDay } from './stamps.mjs';

const validStars = (item) => bound(item, 3);
const fresh = (slot, current) =>
  !current ||
  slot.day > current.day ||
  (slot.day === current.day &&
    (slot.score > current.score ||
      (slot.score === current.score &&
        (slot.stars > current.stars || (slot.stars === current.stars && slot.tick < current.tick)))));

function validBest(run, area, mode) {
  if (
    !run ||
    !bound(run.day, 1_000_000) ||
    !bound(run.stars, 3) ||
    run.stars < 1 ||
    !bound(run.score, 5000) ||
    !bound(run.tick, 3600) ||
    run.tick < 600 ||
    !Array.isArray(run.trace) ||
    run.trace.length !== (1 + Math.ceil(run.tick / 8)) * 3
  )
    return false;
  const route = chart(area, mode, run.day);
  if (
    run.seed !== route.seed ||
    route.day !== run.day ||
    !bound(run.hits, route.gates.length) ||
    !bound(run.perfect, run.hits) ||
    run.hits < route.needed
  )
    return false;
  let previous = 0;
  for (let i = 0; i < run.trace.length; i += 3) {
    const at = run.trace[i],
      x = run.trace[i + 1],
      y = run.trace[i + 2];
    if (
      !bound(at, Math.round(route.length * 30)) ||
      !bound(Math.abs(x), 410) ||
      !bound(Math.abs(y), 283) ||
      at < previous ||
      at - previous > 46 ||
      typeof x !== 'number' ||
      typeof y !== 'number'
    )
      return false;
    previous = at;
  }
  return previous === Math.round(route.length * 30);
}

export function journal(io, prefix, legacy) {
  return extend(stampBook(io, prefix, legacy));
}
export function extend(storage) {
  const { game, stamp, read, write } = storage;
  function best(route) {
    const { area, mode } = route;
    if (!region(area) || !modes.includes(mode)) return null;
    const old = read('route.' + area + '.' + mode, (data) => validBest(data, area, mode));
    return old?.seed === route.seed && old.day === route.day ? old : null;
  }
  function deliver(run) {
    const { area, mode, seed, day } = run.route;
    const { stars, score, clear } = grade(run);
    if (!clear || !region(area) || !modes.includes(mode)) return false;
    const slot = {
      day,
      seed,
      score,
      stars,
      tick: run.tick,
      hits: run.hits,
      perfect: run.perfect,
      trace: run.trace.slice(),
    };
    if (!validBest(slot, area, mode)) return false;
    const check = (data) => validBest(data, area, mode);
    const key = area + '.' + mode;
    const old = read('route.' + key, check);
    const medals = read('stars.' + key, validStars) || 0;
    if (stars > medals) write('stars.' + key, stars, validStars);
    return fresh(slot, old) && write('route.' + key, slot, check);
  }
  function progress(area, games, day = jst()) {
    const group = games.filter((g) => g.area === area);
    const marks = group.map((g) => ({ id: g.id, ...game(g.id) }));
    const stamps = marks.filter((m) => m.played).length;
    const joint = marks.filter((m) => m.joint).length;
    const pair = marks.filter((m) => m.pair).length;
    const stars = modes.map((mode) => read('stars.' + area + '.' + mode, validStars) || 0);
    const trips = stars.filter((s) => s > 0).length;
    const level =
      trips >= 3 && stamps >= 7
        ? 4
        : trips >= 2 && stamps >= 3
          ? 3
          : trips && stamps
            ? 2
            : trips || stamps
              ? 1
              : 0;
    const task = orderOfDay(games, area, day);
    const posted = marks.some((m) => m.id === task.id && m.day === day);
    const daily = best(chart(area, 'today', day));
    return { area, stamps, joint, pair, stars, trips, marks, level, task, posted, daily };
  }
  return {
    game,
    stamp,
    best,
    deliver,
    progress,
    get temporary() {
      return storage.temporary;
    },
  };
}
