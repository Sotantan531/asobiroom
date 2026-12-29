import { slot, legacy } from './express/persistence.mjs'
const book = slot('asobiroom.dev.treasure-rail.v1', () => ({}), legacy)
export const data = book.value
export const save = () => book.save(data)
export const warning = () => book.issue
const list = Array.isArray(data.ranking) ? data.ranking : []
export const ranks = list.filter(
  (row) =>
    typeof row?.name === 'string' && Number.isInteger(row.score) && row.score >= 0 && row.score <= 10000,
)
function player() {
  try {
    const user = window.asobiPlayer?.get?.() || JSON.parse(localStorage.getItem('asobiroom-player-v1'))
    if (!user?.loggedOut && typeof user?.name === 'string' && user.name.trim()) return user.name.slice(0, 16)
  } catch {}
  return '探検家'
}
export function record(journey, at) {
  const { stage, practice, score, history } = journey,
    won = history.at(-1).ok
  const name = player(),
    record = !practice && score > (data.best || 0)
  if (!practice) {
    if (record) data.best = score
    if (won) data.clears = (data.clears || 0) + 1
    const item = ranks.find((x) => x.name === name)
    if (item) item.score = Math.max(score, item.score)
    else ranks.push({ name, score })
    ranks.sort((a, b) => b.score - a.score)
    ranks.splice(10)
    data.ranking = ranks
    save()
    window.AsobiNext?.finish({
      id: 'classic-' + at,
      mode: 'classic',
      label: '黄金の宝物庫',
      score,
      unit: 'pt',
      won,
      highlight: won,
    })
  }
  return { name, stage, practice, score, record, history, best: data.best || 0, clears: data.clears || 0 }
}
