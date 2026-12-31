import { currentPhysics, type PhysicsVersion } from './dimensions.ts'

// Ranked solo only. Tap is exactly 0.5. Drag/hold power changes by at most 0.02.
export const levels = 17
export const slots = 1024
export const strengthAt = (level: number) => Math.min(100, 38 + 4 * level) / 100
export const levelOf = (power: number) =>
  power >= 0.99 ? 16 : Math.max(0, Math.round((power * 100 - 38) / 4))
export const seedAt = (index: number) => Math.imul(index + 1, 0x9e3779b1) >>> 0

export type Ticket = { v: PhysicsVersion; time: number; axes: string; draws: string }
export type Proof = Ticket & { turns: [number, number, number, number][][] }
export function plan(ticket: Ticket, turn: number, roll: number, held: boolean[], power: number) {
  const bytes = atob(ticket.draws)
  if (bytes.length !== 64 || (ticket.v !== 1 && ticket.v !== currentPhysics)) throw Error('roll ticket')
  const pos = turn * 3 + roll
  const rotations = atob(ticket.axes)
  const axes = rotations.charCodeAt(pos * 2) | (rotations.charCodeAt(pos * 2 + 1) << 8)
  if (rotations.length !== 72 || axes >= 7776) throw Error('roll axes')
  const slot = bytes.charCodeAt(pos) | (((bytes.charCodeAt(36 + (pos >> 2)) >> (2 * (pos & 3))) & 3) << 8)
  const free = held.filter((h) => !h).length
  const hold = held.reduce((bits, h, i) => bits | (Number(h) << i), 0)
  const level = levelOf(power)
  const index = ((free - 1) * levels + level) * slots + slot
  return { axes, seed: seedAt(index), strength: strengthAt(level), level, hold }
}
export const pack = (dice: number[]) => dice.reduce((v, f, i) => v | (f << (3 * i)), 0)
