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

// Preserve the release and first bounce even if a shader compilation or
// GC stall would skip over them. The simulation and scoring never use this.
export const frameStep = (seconds: number, played = 0.6) => {
  // Keep the full cadence through the cup shake. Only limit long stalls
  // tightly near the release, where a single jump could hide the landing.
  const limit = played < 0.43 || played > 0.95 ? 0.21 : 0.12
  return Math.max(0, Math.min(limit, seconds))
}

// A short readout after the last visible wobble still lets the solver
// verify the full rest interval. No extra impact plays on confirmation.
export function revealTime(duration: number, lastImpact: number) {
  return Math.min(duration, Math.max(duration - 0.065, lastImpact + 0.04))
}

export const effectTime = (
  category: number,
  pts: number,
  bonus: boolean,
  yacht: boolean,
  reduced: boolean,
) => {
  if (!pts) return 90
  if (reduced) return 140
  if (yacht) return 1650
  if (bonus) return 810
  // The five-of-a-kind reveal has already happened before confirmation.
  return [510, 545, 565, 675, 260][category - 7] ?? 245
}
