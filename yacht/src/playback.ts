// Map elapsed presentation time to Rapier seconds. Keep the cup shake quick,
// then ease into the fall. Use absolute time so a dropped frame adds no drift.
// Audio and poses read the same clock. Long recovery rolls return to full speed.
export function throwTime(seconds: number) {
  const ramp = (value: number, length: number) => {
    if (value <= 0) return 0
    if (value >= length) return value - length / 2
    const t = value / length
    return length * t * t * t * (1 - 0.5 * t)
  }
  return seconds - 0.36 * (ramp(seconds - 0.44, 0.21) - ramp(seconds - 1.32, 0.38))
}

// Invert the presentation curve for the sound mixer once per distinct impact.
// The curve shifts a contact by at most 0.35 s. Error <0.1 ms after 12 steps.
export function presentationTime(contact: number) {
  if (contact <= 0.44) return contact
  let low = contact,
    high = contact + 0.35
  for (let j = 0; j < 12; j++) {
    const mid = (low + high) / 2
    if (throwTime(mid) < contact) low = mid
    else high = mid
  }
  return (low + high) / 2
}

import type { Impact } from './physics.ts'
export function contacts(all: Impact[], reduced: boolean) {
  const result: Impact[] = []
  const latest = new Map<Impact['kind'], Impact>()
  // Ignore the initial conditions inside the cup, while the visible dice
  // are still being gathered. Collapse substep noise before reaching Web Audio.
  for (const hit of all) {
    if (hit.time < 0.18 || hit.speed < 0.23) continue
    const previous = latest.get(hit.kind)
    if (previous && hit.time - previous.time < (hit.kind === 'cup' ? 0.046 : 0.026)) {
      if (hit.speed > previous.speed) {
        previous.speed = hit.speed
        previous.x = hit.x
      }
      continue
    }
    const item = { ...hit }
    latest.set(hit.kind, item)
    result.push(item)
  }
  if (!reduced) for (const hit of result) hit.time = presentationTime(hit.time)
  return result
}

export const effectTime = (
  category: number,
  pts: number,
  bonus: boolean,
  yacht: boolean,
  reduced: boolean,
) =>
  reduced ? 155 : yacht ? 1900 : bonus ? 940 : !pts ? 145 : category === 11 ? 370 : category >= 7 ? 690 : 310
