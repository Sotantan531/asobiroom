import { CONTESTS, JOBS, STAGES } from './catalog.js';
const root = 'asobiroom.life-jackpot.';
const keys = {
  book: root + 'jobs.v1',
  album: root + 'album.v1',
  checkpoint: root + 'continue.v1',
  pace: root + 'pace.v1',
  pin: root + 'goal.v1',
};
function read(key, base) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? base;
  } catch {
    return base;
  }
}
function write(key, data) {
  try {
    if (data === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
function validJob(id) {
  return Number.isInteger(id) && JOBS[id - 1]?.id === id;
}
function six(v, lo, hi) {
  return Array.isArray(v) && v.length === 6 && v.every((n) => Number.isInteger(n) && n >= lo && n <= hi);
}
function history(log) {
  return (
    Array.isArray(log) &&
    log.length <= 12 &&
    log.every(
      (e, i) =>
        e?.stage === STAGES[i][1] &&
        six(e.v, 1, 20) &&
        (!e.exam || (Array.isArray(e.exam.scores) && Array.isArray(e.exam.subjects))),
    )
  );
}
function validSave(s) {
  if (
    !s ||
    s.version !== 1 ||
    !STAGES[s.index] ||
    !Number.isInteger(s.index) ||
    typeof s.key !== 'string' ||
    !six(s.stats, 0, 240) ||
    !history(s.log)
  )
    return false;
  if (
    !s.life ||
    !Array.isArray(s.life.exams) ||
    !Array.isArray(s.routeLog) ||
    !Array.isArray(s.bonuses) ||
    !s.forks ||
    !s.contests
  )
    return false;
  if (![9, 14, 18, 19].every((age) => CONTESTS[s.contests[age]]?.age === age)) return false;
  if (
    ![
      'fork',
      'ready',
      'result',
      'examSelect',
      'examReady',
      'examResult',
      'battleReady',
      'battleResult',
      'jobReady',
      'jobResult',
    ].includes(s.phase)
  )
    return false;
  if (s.log.length !== s.index + (['ready', 'fork'].includes(s.phase) ? 0 : 1)) return false;
  if (s.phase === 'jobResult' && !validJob(s.life.job?.id)) return false;
  return s.stats.every((n, i) => s.log.reduce((v, e) => v + e.v[i], 0) === n);
}
function validCard(row) {
  return (
    !!row &&
    validJob(row.jobId) &&
    six(row.stats, 0, 240) &&
    history(row.log) &&
    row.log.length === 12 &&
    Number.isFinite(row.time)
  );
}
function readBook() {
  return Object.fromEntries(
    Object.entries(read(keys.book, {})).filter(([k, v]) => validJob(+k) && Number.isSafeInteger(v) && v > 0),
  );
}
export function journal(viewer) {
  let book = readBook(),
    album = read(keys.album, []),
    checkpoint = read(keys.checkpoint, null);
  let problem = false,
    dirty = false;
  if (!Array.isArray(album)) album = [];
  album = album.filter(validCard).slice(0, 24);
  if (!validSave(checkpoint)) checkpoint = null;
  if (viewer) checkpoint = null;
  function persist(key, data) {
    if (viewer) return true;
    const ok = write(key, data);
    if (!ok) problem = true;
    return ok;
  }
  let pin = read(keys.pin, null);
  if (!validJob(pin)) pin = null;
  let pace = read(keys.pace, 0);
  if (![0, 1, 2].includes(pace)) pace = 0;
  return {
    get pace() {
      return pace;
    },
    set pace(n) {
      pace = n;
      persist(keys.pace, n);
    },
    get problem() {
      return problem;
    },
    get pin() {
      return viewer ? null : JOBS[pin - 1] || null;
    },
    set pin(id) {
      pin = validJob(id) ? id : null;
      persist(keys.pin, pin);
    },
    get album() {
      return album;
    },
    get book() {
      return book;
    },
    get count() {
      return Object.keys(book).length;
    },
    get save() {
      return checkpoint;
    },
    sync() {
      if (dirty || viewer) return;
      book = readBook();
      const latest = read(keys.album, []);
      if (Array.isArray(latest)) album = latest.filter(validCard).slice(0, 24);
    },
    checkpoint(row) {
      if (viewer) return;
      checkpoint = row ? JSON.parse(JSON.stringify({ ...row, version: 1 })) : null;
      persist(keys.checkpoint, checkpoint);
    },
    record(row) {
      if (viewer) return false;
      this.sync();
      if (album.some((x) => x.key === row.key)) return album.find((x) => x.key === row.key).fresh;
      const fresh = !book[row.jobId];
      book[row.jobId] = (book[row.jobId] || 0) + 1;
      dirty = !persist(keys.book, book);
      album = [{ ...row, fresh, time: Date.now() }, ...album.slice(0, 23)];
      if (!persist(keys.album, album)) dirty = true;
      return fresh;
    },
  };
}
