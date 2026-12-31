import { Quaternion, Vector3 } from 'three'
import type { Throw } from '../src/physics.ts'

// Track the bottom of each rounded shell in the captured 120 Hz poses.
// The centre also rises when a cube just rolls over an edge. Subtract the
// projected support to distinguish that rotation from leaving the felt.
export function rebound(shot: Throw, { half, bevel }: { half: number; bevel: number }) {
  const q = new Quaternion()
  const up = new Vector3()
  const landed = shot.faces.map(() => false)
  const peak = shot.faces.map(() => 0)
  const stop = shot.corrections[0]?.time ?? shot.duration
  for (const { time, dice } of shot.frames) {
    if (time < 0.5) continue
    if (time > stop) break // A recovery toss is not a bounce.
    dice.forEach(({ position, rotation }, i) => {
      up.set(0, 1, 0).applyQuaternion(q.copy(rotation).normalize().invert())
      const edge = (half - bevel) * (Math.abs(up.x) + Math.abs(up.y) + Math.abs(up.z))
      const gap = position.y - bevel - edge
      if (landed[i]) peak[i] = Math.max(peak[i], gap)
      else if (gap <= 0.00125) landed[i] = true
    })
  }
  return Math.max(...peak)
}
