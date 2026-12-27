import { integer, clean, jstDay } from './route.mjs'

const prefix = 'kt.atlas.v1.'
const days = [0, 1, 3, 7, 21]
const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const counter = (v) => integer(v, 0, 999_999)
const tick = (v = 0, n = 1) => Math.min(999_999, v + n)
const date = (v) => integer(v, 0, 1_000_024)
const validWord = (w) =>
  record(w) &&
  counter(w.plays) &&
  counter(w.lessons) &&
  counter(w.solved) &&
  counter(w.misses) &&
  w.plays > 0 &&
  w.lessons <= w.plays &&
  w.solved <= w.plays &&
  integer(w.step, 0, 4) &&
  date(w.last) &&
  date(w.due) &&
  (w.best == null ? w.solved === 0 : integer(w.best, 0, 16_000))
const validAreas = (v) => Array.isArray(v) && v.length === 16 && v.every((item) => integer(item, 0, 2))
const dailyKey = (row) => row.day + ':' + row.crew
function validHistory(v) {
  return (
    Array.isArray(v) &&
    v.length <= 150 &&
    v.every(
      (row) =>
        record(row) &&
        date(row.day) &&
        integer(row.crew, 1, 5) &&
        counter(row.plays) &&
        row.plays > 0 &&
        integer(row.clears, 0, row.plays) &&
        integer(row.best, 0, 14_000) &&
        (row.clears > 0 ? row.best >= 10_000 : row.best === 0),
    ) &&
    new Set(v.map(dailyKey)).size === v.length
  )
}
const catalog = (bank) => new Map(bank.flat().map((q) => [q.id, q]))
const emptyAreas = () => Array(16).fill(0)
export function oldAreas(records = {}) {
  const prior = emptyAreas()
  for (let c = 0; c < 4; c++) {
    const old = records[c]
    if (!record(old)) continue
    for (let i = 0; i < 4; i++) {
      if (counter(old.clears) && old.clears > 0)
        prior[4 * c + i] = counter(old.perfect) && old.perfect > 0 && old.perfect <= old.clears ? 2 : 1
      else if (integer(old.reached, 1, 10) && old.reached > (i + 1) * 3) prior[4 * c + i] = 1
    }
  }
  return prior
}
// Only a terminal answer counts. Repeating a correct answer immediately
// does not consume the next spaced review. Wrong or hinted answers make
// another review available immediately.
export function observe(old, entry, lesson = false, assisted = false, today = jstDay()) {
  if (
    !entry ||
    !Array.isArray(entry.wrong) ||
    !counter(entry.losses) ||
    !integer(today, 0, 1_000_000) ||
    (old && !validWord(old))
  )
    return null
  const solved = !assisted && Number.isFinite(entry.time) && entry.time >= 0 && entry.time < 16_000
  if ((!Number.isFinite(entry.time) || entry.time < 0 || entry.time >= 16_000) && !entry.losses) return null
  const first = clean(entry) && !assisted
  const last = Math.max(old?.last ?? 0, today)
  const advance = first && (!old || last >= old.due)
  const step = !first ? 0 : advance ? Math.min(4, (old?.step ?? 0) + 1) : old.step
  return {
    ...old,
    plays: tick(old?.plays),
    solved: tick(old?.solved, Number(solved)),
    lessons: tick(old?.lessons, Number(lesson)),
    misses: tick(old?.misses, entry.wrong.length + entry.losses),
    best: solved ? Math.min(old?.best ?? 16_000, Math.round(entry.time)) : (old?.best ?? null),
    step,
    last,
    due: !first ? last : advance ? last + days[step] : old.due,
  }
}
export function registry(bank, io, testing = false) {
  const index = catalog(bank),
    blocked = new Set(),
    memory = new Map()
  function read(key, empty, valid) {
    if (memory.has(key)) return memory.get(key)
    if (!blocked.has(key)) {
      try {
        const raw = io.getItem(prefix + key)
        if (raw == null) return empty()
        const item = JSON.parse(raw)
        if (item?.v === 1 && valid(item.data)) return item.data
      } catch {}
      blocked.add(key)
    }
    return empty()
  }
  function write(key, value, valid) {
    if (!valid(value)) return false
    if (!testing && !blocked.has(key)) {
      try {
        io.setItem(prefix + key, JSON.stringify({ v: 1, data: value }))
        return true
      } catch {
        blocked.add(key)
      }
    }
    memory.set(key, value)
    return true
  }
  const validPage = (level) => (p) =>
    record(p) && Object.entries(p).every(([id, w]) => index.get(id)?.level === level && validWord(w))
  const page = (level) => read('words.' + level, () => ({}), validPage(level))
  function answer(q, entry, lesson, assisted, day = jstDay()) {
    if (!q || index.get(q.id) !== q) return false
    const words = page(q.level)
    const next = observe(words[q.id], entry, lesson, assisted, day)
    return !!next && write('words.' + q.level, { ...words, [q.id]: next }, validPage(q.level))
  }
  const owned = () => read('beacons', emptyAreas, validAreas)
  function areas(records) {
    const past = oldAreas(records)
    return owned().map((area, i) => Math.max(area, past[i]))
  }
  function seal(course, n, logs) {
    const section = [2, 5, 8, 9].indexOf(n)
    if (!integer(course, 0, 3) || section === -1) return false
    let reward = 2
    for (let i = 3 * section; i <= n; i++) {
      const item = logs[i]
      if (!Number.isFinite(item?.time) || item.time < 0 || item.time >= 16_000) return false
      if (!clean(item)) reward = 1
    }
    const key = 4 * course + section
    const prior = owned()
    if (prior[key] >= reward) return false
    const next = prior.slice()
    next[key] = reward
    return write('beacons', next, validAreas)
  }
  function shelf(records = {}, seen = [], day = jstDay()) {
    const previous = new Set(Array.isArray(seen) ? seen : [])
    const missed = new Set(Array.isArray(records.missed) ? records.missed : [])
    const words = Object.assign({}, ...bank.map((_, i) => page(i + 1)))
    return [...index.values()].map((q) => {
      const w = words[q.id]
      const due = w ? w.due <= day : missed.has(q.id)
      return {
        q,
        w,
        due,
        seen: !!w || missed.has(q.id) || previous.has(q.id),
        solved: w?.solved > 0,
        retry: missed.has(q.id),
      }
    })
  }
  const validCharm = (choice) => integer(choice, -1, 15)
  function charm(records) {
    const chosen = read('charm', () => -1, validCharm)
    return areas(records)[chosen] ? chosen : -1
  }
  function wear(records, n) {
    return validCharm(n) && (n === -1 || !!areas(records)[n]) && write('charm', n, validCharm)
  }
  const history = () => read('days', () => [], validHistory)
  function finish(day, crew, win, score) {
    if (
      !integer(day, 0, 1_000_000) ||
      !integer(crew, 1, 5) ||
      typeof win !== 'boolean' ||
      !integer(score, win ? 10_000 : 0, 14_000)
    )
      return false
    const all = history(),
      keep = all.filter((row) => row.day !== day || row.crew !== crew)
    const old = all.find((row) => row.day === day && row.crew === crew)
    keep.push({
      day,
      crew,
      plays: tick(old?.plays),
      clears: tick(old?.clears, Number(win)),
      best: Math.max(old?.best ?? 0, win ? score : 0),
    })
    keep.sort((a, b) => b.day - a.day || a.crew - b.crew)
    return write(
      'days',
      keep.filter((row) => row.day > keep[0].day - 30),
      validHistory,
    )
  }
  return {
    answer,
    seal,
    areas,
    shelf,
    history,
    finish,
    charm,
    wear,
    get temporary() {
      return blocked.size > 0
    },
  }
}

// Reject unknown envelopes before a legacy save. Retain unknown question
// IDs and fields in recognised data for compatibility with other builds.
const idList = (v) =>
  Array.isArray(v) && v.every((id) => typeof id === 'string' && id.length > 0 && id.length < 1000)
export function validLegacy(key, value) {
  if (key === 'kt.history') return idList(value)
  if (key !== 'kt.records') return true
  if (!record(value) || 'v' in value || 'version' in value) return false
  if ('missed' in value && !idList(value.missed)) return false
  for (let i = 0; i < 4; i++) {
    if (!(i in value)) continue
    const r = value[i]
    if (!record(r)) return false
    for (const k of ['clears', 'perfect', 'reached'])
      if (k in r && !integer(r[k], 0, Number.MAX_SAFE_INTEGER)) return false
    if ('reached' in r && r.reached > 10) return false
    if ('fastest' in r && r.fastest != null && (!Number.isFinite(r.fastest) || r.fastest < 0)) return false
  }
  return true
}
