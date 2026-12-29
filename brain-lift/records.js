import { read, save, escape, stage, seconds } from './ui.js';
import { order } from './run.js';
const key = 'brain-lift.dev.v1.';
const remote =
  location.hostname === 'asobiroom-dev.aza106302.workers.dev' &&
  location.pathname.startsWith('/dev/brain-lift/');
const profile = window.asobiPlayer?.get?.() || read('asobiroom-player-v1', {});
const identities = read(key + 'players', {});
const identity = String(profile.id || 'guest');
const id = (identities[identity] ||= crypto.randomUUID());
save(key + 'players', identities);
export const player = { id, name: String(profile.name || 'ゲスト').slice(0, 16) };
// Unsuffixed boards contain the original 790 ms runs on both the device and D1.
export const board = (o) => [o.mode, o.input, o.seconds].join('-') + (o.fast === true ? '' : '-2200');
const getKey = (o) => key + player.id + '.' + board(o);
const blank = () => ({ plays: 0, finishes: 0, correct: 0, wrong: 0, clears: 0, best: null, peak: 1 });
const memory = new Map();
export const local = (o) => memory.get(getKey(o)) || read(getKey(o), blank());
const keep = (o, r) => {
  memory.set(getKey(o), r);
  save(getKey(o), r);
};
function payload(run) {
  return { id: run.id, playerId: player.id, board: board(run.opts), name: player.name };
}
async function request(path, body) {
  try {
    if (
      !remote ||
      (body && (profile.loggedOut || localStorage.getItem('asobiroom-community-publish-v1') === 'off'))
    )
      return null;
    const response = await fetch('./ranks' + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5500),
      cache: 'no-store',
    });
    if (response.ok) return await response.json();
  } catch {}
  return null;
}
export function start(run) {
  run.id = crypto.randomUUID();
  const r = local(run.opts);
  keep(run.opts, { ...r, plays: r.plays + 1 });
  const recent = read('asobiroom.catalog.recent.v1', {});
  save('asobiroom.catalog.recent.v1', { ...recent, 'brain-lift': Date.now() });
  if (!run.practice) run.post = request('/start', payload(run));
}
export function end(run) {
  if (!run.id || run.recorded) return;
  run.recorded = true;
  const { correct, wrong, best, final, durationMs, clearMs, history } = run;
  const r = local(run.opts);
  const score = { name: player.name, final, clearMs };
  run.pb = !r.best || order(score, r.best) < 0;
  const row = {
    plays: r.plays,
    finishes: r.finishes + 1,
    peak: Math.max(r.peak, best),
    correct: r.correct + correct,
    wrong: r.wrong + wrong,
    clears: r.clears + Number(!!clearMs),
    best: run.pb ? score : r.best,
  };
  keep(run.opts, row);
  if (!run.practice && history.length)
    run.post = run.post.then(() =>
      request('', { ...payload(run), final, best, correct, wrong, durationMs, clearMs, history }),
    );
}
export function fetchBoard(o) {
  return o.mode === 'practice' ? null : request('?board=' + board(o));
}
export function scoreText(row, endless) {
  return row ? stage(row.final, endless) + (row.clearMs ? ' ・ ' + seconds(row.clearMs) : '') : '—';
}
export function list(rows, endless) {
  return rows?.length
    ? '<ol class="scores">' +
        rows
          .map((row) => `<li><span>${escape(row.name)}</span><b>${scoreText(row, endless)}</b></li>`)
          .join('') +
        '</ol>'
    : '<p>まだ記録がありません。</p>';
}
