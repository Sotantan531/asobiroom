import type { Impact } from './physics.ts'
import { presentationTime } from './playback.ts'

// Match the visual gathering interval in Studio.throwAt. The dice follow
// scripted arcs during this interval rather than the simulated cup motion.
const gather = 0.21
const spacing = 0.026

export function contacts(all: Impact[], reduced: boolean): Impact[] {
  const hits: Impact[] = []
  let landing: Impact | undefined
  let tail: Impact | undefined
  const timed = (hit: Impact) => ({ ...hit, time: reduced ? hit.time : presentationTime(hit.time) })
  for (const hit of all) {
    if (hit.time < gather || hit.speed < 0.12) continue
    if (hit.speed < 0.23) {
      if (landing && hit.kind !== 'cup' && !hit.muffled) tail = hit
      continue
    }
    const cue = timed(hit)
    if (hit.kind === 'felt') landing ??= cue
    hits.push(cue)
  }

  // Reserve the first landing. For each subsequent cluster, the strongest
  // hit keeps its own timestamp, pan and timbre. Suppress nearby duplicates
  // in presentation time so slow motion can reveal separate bounces.
  const result: Impact[] = []
  if (landing) result.push(landing)
  for (const cue of hits.sort((a, b) => b.speed - a.speed)) {
    const gap = cue.kind === 'cup' ? 0.046 : spacing
    if (!result.some((h) => h.kind === cue.kind && Math.abs(h.time - cue.time) < gap)) result.push(cue)
  }
  result.sort((a, b) => a.time - b.time)

  // Use at most one late, quiet contact. The solver confirms rest after
  // a dwell interval, so triggering a sound at confirmation would be late.
  if (tail) {
    const cue = timed(tail)
    if (cue.time - result.at(-1)!.time >= spacing) result.push({ ...cue, soft: true })
  }
  return result
}
