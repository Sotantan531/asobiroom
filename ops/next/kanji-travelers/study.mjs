// No learner input is sent to a service or kept in the word log.
// A practice can be launched for any accepted reading in the existing deck.
export const readings = (q) => [q.reading, ...q.alternatives]
export function keysFor(reading) {
  return Array.from(reading.normalize('NFD'), (k) => (k === '\u3099' ? '゛' : k === '\u309a' ? '゜' : k))
}
export function keyGroups(reading) {
  return Array.from(reading, (k) => ({ kana: k, buttons: keysFor(k) }))
}
export function kana(value) {
  return String(value)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (letter) => String.fromCodePoint(letter.codePointAt(0) - 0x60))
}
export const zones = ['全難度', 'LEVEL 1', 'LEVEL 2', 'LEVEL 3', 'FINAL']
export const views = {
  all: '全漢字',
  today: '復習どき',
  seen: '出会った',
  solved: '正解した',
  waiting: 'まだ正解なし',
  new: '未発見',
  missed: '通常の復習',
  perfect: '４段階達成',
}
export function find(rows, filters = {}) {
  const { query = '', level = 0, category = '', status = 'all' } = filters
  const parts = kana(query).trim().split(/\s+/).filter(Boolean)
  return rows.filter((item) => {
    const { q, w, seen, due, retry, solved } = item
    if ((level && level !== q.level) || (category && category !== q.category)) return false
    const pass = {
      all: true,
      today: due,
      seen,
      solved,
      waiting: seen && !solved,
      new: !seen,
      missed: retry,
      perfect: w?.step === 4,
    }
    if (!pass[status]) return false
    if (!parts.length) return true
    const fields = kana([q.text, ...readings(q), q.category, q.meaning, q.note].join(' '))
    return parts.every((part) => fields.includes(part))
  })
}
function priority(a, b) {
  // Failed reviews first, then overdue ones. Among equally urgent reviews
  // return to a word with more mistakes, or a slower successful shot.
  return (
    Number(b.due) - Number(a.due) ||
    Number(a.solved) - Number(b.solved) ||
    (a.w?.step ?? 0) - (b.w?.step ?? 0) ||
    (a.w?.due ?? 0) - (b.w?.due ?? 0) ||
    (b.w?.misses ?? 0) - (a.w?.misses ?? 0) ||
    (b.w?.best ?? 0) - (a.w?.best ?? 0)
  )
}
export function plan(rows, count = 5) {
  const sorted = [...rows].sort(priority)
  const first = sorted[0],
    due = sorted.filter((row) => row.due)
  if (!first) return []
  const queue = due.length ? due : sorted
  const chosen = []
  // Present more than one category before repeating when there is a choice.
  while (queue.length && chosen.length < count) {
    const prev = chosen.at(-1)
    const n = queue.findIndex((item) => item.q.category !== prev?.category)
    chosen.push(queue.splice(n < 0 ? 0 : n, 1)[0].q)
  }
  return chosen
}
export function summary(rows) {
  const met = rows.filter((item) => item.seen).length
  const due = rows.filter((item) => item.due).length
  const solved = rows.filter((item) => item.solved).length
  const mastered = rows.filter((item) => item.w?.step === 4).length
  const slow = rows.filter((item) => item.w?.best != null).sort((a, b) => b.w.best - a.w.best)
  const suggestion = plan(
    due
      ? rows
      : met > solved
        ? rows.filter((item) => item.seen && !item.solved)
        : slow.length
          ? slow.slice(0, 12)
          : rows,
    1,
  )[0]
  return { met, due, solved, mastered, suggestion, total: rows.length }
}
