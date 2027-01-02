import { slot, legacy } from './persistence.mjs'
const book = slot('asobiroom.dev.treasure-rail.v1', () => ({}), legacy)
export const data = book.value
export const save = () => book.save(data)
export const warning = () => book.issue
// Keep the original v1 records in place. Sound and display preferences
// are common to both adventures, scores and seen cards never cross over.
export const records = (triple) => (triple ? (data.three ??= {}) : data)
export const ranks = (triple) => {
  const { ranking } = records(triple)
  return Array.isArray(ranking)
    ? ranking.filter(
        (r) => typeof r?.name === 'string' && Number.isInteger(r.score) && r.score >= 0 && r.score <= 10000,
      )
    : []
}
function player() {
  try {
    const user = window.asobiPlayer?.get?.() || JSON.parse(localStorage.getItem('asobiroom-player-v1'))
    if (!user?.loggedOut && typeof user?.name === 'string' && user.name.trim()) return user.name.slice(0, 16)
  } catch {}
  return '探検家'
}
export function record(journey, at) {
  const { stage, practice, score, history, triple } = journey,
    won = history.at(-1).ok
  const book = records(triple)
  const name = player(),
    record = !practice && score > (book.best || 0)
  if (!practice) {
    if (record) book.best = score
    if (won) book.clears = (book.clears || 0) + 1
    const list = ranks(triple)
    const item = list.find((x) => x.name === name)
    if (item) item.score = Math.max(score, item.score)
    else list.push({ name, score })
    list.sort((a, b) => b.score - a.score)
    book.ranking = list.slice(0, 10)
    save()
    const mode = triple ? 'triple' : 'classic'
    window.AsobiNext?.finish({
      id: mode + '-' + at,
      mode,
      label: triple ? '3択ラッシュ' : '黄金の宝物庫',
      score,
      unit: 'pt',
      won,
      highlight: won,
    })
  }
  return {
    name,
    stage,
    practice,
    score,
    record,
    history,
    triple,
    best: book.best || 0,
    clears: book.clears || 0,
  }
}
