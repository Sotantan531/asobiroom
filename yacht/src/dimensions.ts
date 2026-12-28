import type { Rotation } from './physics.ts'

export const SPEC = {
  half: 0.01,
  bevel: 0.0028,
  mass: 0.009,
  gravity: 9.81,
  hz: 120,
  width: 0.206,
  depth: 0.136,
  radius: 0.012,
  rail: 0.024,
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
