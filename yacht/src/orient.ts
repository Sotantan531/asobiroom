import type { Rotation, Throw } from './physics.ts'
import { upward } from './dimensions.ts'

// Fixed local coordinates for the engraved mesh. Cube symmetry preserves
// its rounded collider, inertia, trajectory, angular velocity and contacts.
// Apply from the very first pose, including recovery frames. Held dice are
// never present in this throw. The visible upward normal decides the score.
const h = Math.SQRT1_2
const basis = [
  [0, 0, 0, 1],
  [0.5, 0.5, 0.5, 0.5],
  [-0.5, -0.5, -0.5, 0.5],
  [h, -h, 0, 0],
  [h, 0, -h, 0],
  [0, h, -h, 0],
]
export function inBasis({ x, y, z, w }: Rotation, index: number) {
  const [a, b, c, d] = basis[index]
  return {
    x: w * a + x * d + y * c - z * b,
    y: w * b - x * c + y * d + z * a,
    z: w * c + x * b - y * a + z * d,
    w: w * d - x * a - y * b - z * c,
  }
}
export function orient(shot: Throw, axes: number) {
  for (let i = 0; i < shot.faces.length; i++) {
    const index = axes % 6
    axes = Math.floor(axes / 6)
    for (const frame of shot.frames) {
      const die = frame.dice[i]
      die.rotation = inBasis(die.rotation, index)
      const hit = frame.landings?.[i]
      if (hit) hit.rotation = inBasis(hit.rotation, index)
    }
    shot.faces[i] = upward(shot.frames.at(-1)!.dice[i].rotation).face
  }
}
