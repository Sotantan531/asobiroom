// Integral of smoothstep. The slope is the playback speed, shared by
// visible positions and sound. No decision here depends on a face or role.
function ramp(value: number, length: number) {
  if (value <= 0) return 0
  if (value >= length) return value - length / 2
  const t = value / length
  return length * t * t * t * (1 - 0.5 * t)
}

// Full-speed gather, 40% descent, then 30% through the bounce and last
// turns. Return to normal speed as the remaining wobble dies away.
const tip = 0.42,
  settle = 1.9,
  finish = 2.24
export function throwTime(seconds: number) {
  const back = ramp(seconds - settle, finish - settle)
  return seconds - 0.6 * (ramp(seconds - tip, 0.2) - back) - 0.1 * (ramp(seconds - 0.96, 0.24) - back)
}
const lag = finish - throwTime(finish)

// Invert the presentation curve for the sound mixer once per distinct impact.
// Bracket from the actual curve, including the late contacts of a single die.
export function presentationTime(contact: number) {
  if (contact <= tip) return contact
  if (contact >= finish - lag) return contact + lag
  let low = contact,
    high = contact + lag
  for (let j = 0; j < 14; j++) {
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
  const limit = played < tip || played > settle ? 0.21 : 0.12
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
