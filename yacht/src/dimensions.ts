import type { Rotation } from './physics.ts'

// Old signed solo games must finish with the same physical conditions.
export const currentPhysics = 2
export type PhysicsVersion = 1 | typeof currentPhysics

export const SPEC = {
  half: 0.01,
  bevel: 0.0028,
  mass: 0.009,
  gravity: 8.55,
  hz: 120,
  width: 0.14,
  depth: 0.14,
  radius: 0.012,
  rail: 0.028,
  flare: 0.002,
  cupHeight: 0.075,
  cupRadius: 0.037,
  cupFlare: 0.002,
  cupBase: 0.005,
  leather: 0.003,
  settleTicks: 15,
  minUp: 0.997,
  maxSlide: 0.01,
  maxSpin: 0.75,
} as const

// The cup's timing scales approximately with sqrt(g/g0), keeping the pour
// over the tray as flight time increases. All lengths here are metres.
// Never retune an issued ranked ticket. Keep its original solver schedule.
export const tuning = {
  1: {
    gravity: 9.81,
    cupRate: 1,
    shakeFade: 0.29,
    stroke: 0.004,
    roll: 0.08,
    pitch: 0.09,
    feltBounce: 0.465,
    angularDrag: 1.1,
    rimTick: 68,
    impactStart: 0.555,
    impactEnd: 0.79,
    fineUntil: 0.97,
    checkFrom: 0.9,
  },
  2: {
    gravity: SPEC.gravity,
    cupRate: 0.935,
    shakeFade: 0.245,
    stroke: 0.009,
    roll: 0.095,
    pitch: 0.105,
    feltBounce: 0.62,
    angularDrag: 0.95,
    rimTick: 73,
    impactStart: 0.59,
    impactEnd: 0.81,
    fineUntil: 1.04,
    checkFrom: 0.93,
  },
} as const
export type Tuning = (typeof tuning)[PhysicsVersion]

// R(q)'s second row is the set of dot products of local +X,+Y,+Z with world up.
// Engraved model convention: 1/+Y, 2/+X, 3/+Z. Opposites always add to 7.
export function upward({ x, y, z, w }: Rotation) {
  const dx = 2 * (x * y + w * z),
    dy = 1 - 2 * (x * x + z * z),
    dz = 2 * (y * z - w * x)
  const dot = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz))
  const face =
    dot === Math.abs(dy) ? (dy > 0 ? 1 : 6) : dot === Math.abs(dx) ? (dx > 0 ? 2 : 5) : dz > 0 ? 3 : 4
  return { face, dot }
}
