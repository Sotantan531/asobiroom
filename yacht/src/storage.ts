import { type Game, validate, totals, winners } from './rules.ts'
import { read, save, key, track, player } from './common.ts'
import { submitSolo } from './rankings.ts'
import type { Proof } from './roll-input.ts'
import type { PhysicsVersion } from './dimensions.ts'
export type Mode = 'solo' | 'cpu' | 'local' | 'online'
export type Setup = { mode: Mode; names: string[]; level: number }
export type Session = Setup & {
  game: Game
  id: string
  owner?: string
  hands: [number, number[]][]
  proof?: Proof
  pending?: { seed: number; strength: number; version?: PhysicsVersion }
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
  track(s.owner && s.owner !== player()?.get().id ? 'end' : 'clear')
  if (s.mode === 'solo') submitSolo(s, t.total)
  return improved
}
