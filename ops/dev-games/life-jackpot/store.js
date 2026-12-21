import { earned, keepLimit, summarize } from './milestones.js';
import { CONTESTS, JOBS, STAGES } from './catalog.js';
const root = 'asobiroom.life-jackpot.';
const keys = {
  book: root + 'jobs.v1',
  album: root + 'album.v1',
  honors: root + 'honors.v1',
  keeps: root + 'keeps.v1',
  checkpoint: root + 'continue.v1',
  pace: root + 'pace.v1',
  pin: root + 'goal.v1',
};
// null means absent. undefined means storage is unavailable, which must not
// be mistaken for a deliberate deletion in another tab.
function encoded(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return undefined;
  }
}
function decode(raw, base) {
  try {
    return JSON.parse(raw ?? 'null') ?? base;
  } catch {
    return base;
  }
}
function read(key, base) {
  return decode(encoded(key), base);
}
function loadRun(raw) {
  const row = decode(raw, null);
  return validSave(row) ? row : null;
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
function keepsakes() {
  const saved = read(keys.keeps, []);
  return Array.isArray(saved)
    ? saved.filter((x) => validCard(x) && typeof x.key === 'string').slice(0, keepLimit)
    : [];
}
function records(album, book, keeps) {
  const raw = read(keys.honors, {});
  const before = raw && typeof raw === 'object' ? raw : {};
  if (!validCard(before.best)) before.best = null;
  return summarize(before, [...album, ...keeps], book);
}
export function journal(viewer) {
  let book = readBook(),
    album = read(keys.album, []),
    lastSeen = viewer ? null : encoded(keys.checkpoint),
    checkpoint = loadRun(lastSeen);
  let problem = false,
    dirty = false;
  if (!Array.isArray(album)) album = [];
  album = album.filter(validCard).slice(0, 24);
  let kept = keepsakes(),
    honors = records(album, book, kept);
  // Compare exact saved content, including the pre-drawn spin. A different
  // tab may have advanced since this tab was suspended or put in bfcache.
  function refreshSave() {
    if (viewer) return false;
    const fresh = encoded(keys.checkpoint);
    if (fresh === undefined || fresh === lastSeen) return false;
    if (lastSeen === undefined && fresh === null) {
      // A previously unavailable store has appeared, empty. Keep the
      // current in-memory session until the next write.
      lastSeen = null;
      return false;
    }
    lastSeen = fresh;
    checkpoint = loadRun(fresh);
    return true;
  }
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
    get kept() {
      return kept;
    },
    get honors() {
      return honors;
    },
    keep(row, yes) {
      if (viewer || !validCard(row) || typeof row.key !== 'string') return 'invalid';
      this.sync();
      if (yes === kept.some((x) => x.key === row.key)) return 'unchanged';
      if (yes && kept.length >= keepLimit) return 'limit';
      const next = yes ? [row, ...kept] : kept.filter((x) => x.key !== row.key);
      // A failed write never drops a precious card from the on-screen collection.
      if (!write(keys.keeps, next)) return 'failed';
      kept = next;
      return yes ? 'saved' : 'removed';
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
      kept = keepsakes();
      honors = records(album, book, kept);
    },
    refreshSave,
    checkpoint(row) {
      if (viewer) return true;
      if (refreshSave()) return false;
      const raw = row ? JSON.stringify({ ...row, version: 1 }) : null;
      checkpoint = raw ? JSON.parse(raw) : null;
      if (raw === lastSeen) return true;
      try {
        if (raw === null) localStorage.removeItem(keys.checkpoint);
        else localStorage.setItem(keys.checkpoint, raw);
        lastSeen = raw;
      } catch {
        // Retain the in-memory checkpoint. A retry in this tab should not
        // report an external conflict because one of our own writes failed.
        problem = true;
      }
      return true;
    },
    record(row) {
      if (viewer) return false;
      this.sync();
      if (album.some((x) => x.key === row.key)) return album.find((x) => x.key === row.key).fresh;
      const before = earned(honors);
      const fresh = !book[row.jobId];
      book[row.jobId] = (book[row.jobId] || 0) + 1;
      dirty = !persist(keys.book, book);
      const card = { ...row, fresh, time: Date.now() };
      const next = summarize(honors, [card], book);
      card.medals = earned(next).filter((k) => !before.includes(k));
      card.record = !!(honors.best && next.best === card);
      honors = next;
      album = [card, ...album.slice(0, 23)];
      if (!persist(keys.album, album)) dirty = true;
      if (!persist(keys.honors, honors)) dirty = true;
      return fresh;
    },
  };
}
