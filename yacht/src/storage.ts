import { type Game, validate, totals, winners } from './rules.ts'
import { read, save, key, track, prefs, toast } from './common.ts'
export type Mode = 'solo' | 'cpu' | 'local' | 'online'
export type Setup = { mode: Mode; names: string[]; level: number }
export type Session = Setup & {
  game: Game
  id: string
  hands: [number, number[]][]
  pending?: { seed: number; strength: number }
}
export function restore() {
  const s = read<Session | null>(key + 'saved', null)
  if (
    s &&
    validate(s.game) &&
    !s.game.over &&
    ['solo', 'cpu', 'local'].includes(s.mode) &&
    Array.isArray(s.hands)
  )
    return s
  return null
}
export function persist(s: Session) {
  if (s.mode !== 'online') save(key + 'saved', s.game.over ? null : s)
}
export function getStats() {
  return read(key + 'stats', {
    best: 0,
    sum: 0,
    played: 0,
    matches: 0,
    wins: 0,
    yachts: 0,
    bonus: 0,
    highest: Array(12).fill(0) as number[],
    ids: [] as string[],
  })
}
export function record(s: Session, seat: number) {
  const stat = getStats(),
    g = s.game
  if (seat < 0 || stat.ids.includes(s.id)) return false
  const p = g.players[seat],
    t = totals(p.card)
  const improved = t.total > stat.best
  if (improved) stat.best = t.total
  stat.sum += t.total
  stat.played++
  if (g.players.length > 1) {
    stat.matches++
    const win = winners(g)
    if (win.length === 1 && win[0] === seat) stat.wins++
  }
  if (t.bonus) stat.bonus++
  stat.highest = stat.highest.map((v, i) => Math.max(v, p.card[i] ?? 0))
  stat.yachts += p.yachts
  stat.ids = [s.id, ...stat.ids.slice(0, 127)]
  save(key + 'stats', stat)
  track('clear')
  if (s.mode === 'solo' && prefs.share) {
    const id = read(key + 'id', crypto.randomUUID())
    save(key + 'id', id)
    fetch('./standings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name: p.name, hands: s.hands }),
      signal: AbortSignal.timeout(8000),
    })
      .then((r) => {
        if (!r.ok) throw Error()
      })
      .catch(() => toast('DEVランキングへ送信できませんでした'))
  }
  return improved
}
