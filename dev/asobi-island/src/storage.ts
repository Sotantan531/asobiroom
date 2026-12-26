import { available } from './mini/catalog';
import { modes, type Config, type Match } from './game/state';
import { Session } from './game/session';
import { items } from './game/items';
import { rules } from './game/trials';
import type { Tape } from './game/tape';
import { cap } from './game/random';
export const prefix = 'asobiroom.island.' + (__ISLAND_DEV__ ? 'dev.' : '') + 'v1.';
const is = (n: number, max: number, min = 0) => Number.isInteger(n) && n >= min && n <= max;
export const get = <T>(key: string, fallback: T): T => {
  try {
    const data = localStorage.getItem(prefix + key);
    return data === null ? fallback : (JSON.parse(data) ?? fallback);
  } catch {
    return fallback;
  }
};
export function set(key: string, data: unknown) {
  try {
    if (data === null) localStorage.removeItem(prefix + key);
    else localStorage.setItem(prefix + key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
export interface Prefs {
  quality: number;
  environment: number;
  fastCPU: boolean;
  motion: boolean;
}
export function preferences(): Prefs {
  const s = get<Partial<Prefs>>('settings', {});
  return {
    quality: is(s.quality!, 4) ? s.quality! : 0,
    environment: is(s.environment!, 100) ? s.environment! : 58,
    fastCPU: !!s.fastCPU,
    motion: s.motion !== false,
  };
}
export const defaultConfig = (): Config => ({
  mode: 'adventure',
  humans: 1,
  level: 1,
  game: 9,
  heroes: [0, 1, 2, 3],
});
const stages = [
  'tour',
  'draw',
  'brief',
  'play',
  'podium',
  'turn',
  'dice',
  'travel',
  'branch',
  'shop',
  'pick',
  'trial',
  'notice',
  'lock',
  'treasure',
  'finish',
];
const seats = (arr: number[], size?: number) =>
  Array.isArray(arr) &&
  arr.every((id) => is(id, 3)) &&
  new Set(arr).size === arr.length &&
  (size == null || arr.length === size);
export function configOK(c: Config) {
  return (
    Object.hasOwn(modes, c?.mode) &&
    seats(c.heroes, 4) &&
    is(c.humans, 4, 1) &&
    is(c.level, 3) &&
    available.includes(c.game)
  );
}
export interface Save {
  s: Match;
  ticks: number;
  tape?: Tape;
  updated: number;
}
export function valid(save: Save) {
  try {
    const { s, ticks, updated } = save;
    if (
      s.schema !== 1 ||
      !configOK(s.config) ||
      !is(ticks, 60 * 60 * 24) ||
      !Number.isFinite(updated) ||
      !is(s.round, 3000, 1) ||
      !is(s.active, 3) ||
      !seats(s.order)
    )
      return false;
    if (
      !Array.isArray(s.players) ||
      s.players.length !== 4 ||
      s.players.some(
        (p, i) =>
          p.id !== i ||
          !is(p.pos, 80) ||
          !is(p.coins, 1000000) ||
          !is(p.hero, 3) ||
          p.bag.length > 3 ||
          !p.bag.every((id) => items[id]) ||
          !Array.isArray(p.misses),
      )
    )
      return false;
    if (
      !seats(
        s.players.map((p) => p.hero),
        4,
      ) ||
      !Array.isArray(s.log) ||
      s.log.length > 300 ||
      !Array.isArray(s.pending)
    )
      return false;
    const st = s.stage,
      c = s.challenge;
    if (!stages.includes(st.type) || !available.includes(c.id) || !seats(c.players)) return false;
    if (st.type === 'trial' && (!Object.hasOwn(rules, st.trial.n) || !seats(st.trial.targets))) return false;
    if (st.type === 'travel' && (!st.moves.length || st.moves.some((m) => !is(m.from, 80) || !is(m.to, 80))))
      return false;
    if (st.type === 'shop' && st.offers.some((id) => !items[id])) return false;
    return true;
  } catch {
    return false;
  }
}
export function snapshot(session: Session): Save {
  return {
    s: session.s,
    ticks: session.practice ? 0 : session.ticks,
    tape: (session.inTrial || session.playing) && !session.practice ? session.recorder.data : undefined,
    updated: Date.now(),
  };
}
export function saveLocal(session: Session) {
  if (session.online || session.practice || session.s.stage.type === 'finish') return false;
  return set('resume', snapshot(session));
}
export function loadLocal() {
  const save = get<Save | null>('resume', null);
  return save && valid(save) && save.s.stage.type !== 'finish' ? save : null;
}
export function restore(session: Session, save: Save) {
  const running = session.trial ?? session.sim;
  const st = save.s.stage;
  if (session.practice || session.s.seq !== save.s.seq || session.s.stage.type !== st.type) return;
  if (save.tape && running) {
    session.recorder.seek(running, session.s.config.level, save.tape);
    if (running.done) session.endAt = save.ticks;
  }
  session.ticks = st.type === 'brief' ? 0 : cap(save.ticks, 0, 60 * 60 * 24);
}
export type RecordEntry = {
  score: number;
  date: number;
  level: number;
  hero: number;
  wins: number;
  plays: number;
};
export function recordFor(id: number) {
  const rec = get<RecordEntry | null>('game' + id, null);
  return rec && Number.isFinite(rec.score) && is(rec.hero, 3) && is(rec.level, 3) ? rec : null;
}
export function keepScore(s: Match, id: number) {
  const st = s.stage;
  if (st.type !== 'podium' || !st.order.includes(id)) return false;
  const key = s.challenge.id,
    rec = recordFor(key),
    score = st.scores[id],
    better = !rec || rec.score < score;
  const next = better ? { score, date: Date.now(), hero: s.players[id].hero, level: s.config.level } : rec;
  const stored = set('game' + key, {
    ...next,
    wins: (rec?.wins ?? 0) + Number(st.order[0] === id),
    plays: (rec?.plays ?? 0) + 1,
  });
  return stored && better;
}
