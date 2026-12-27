// Milliseconds on the same pausable clock used by Round. The title, trip and
// the enemy wind-up all finish before the 16 second answer clock begins.
export const entranceMs = (boss) => (boss ? 4000 : 2400)
export const travelMs = (index) => (index === 0 ? 1650 : 2450)
export const startsArea = (index, retry) => !retry && index % 3 === 0
export const levelName = (index) => (index === 9 ? 'FINAL' : 'LEVEL ' + (1 + Math.floor(index / 3)))
export const clamp = (x) => Math.max(0, Math.min(1, x))
export function smooth(a, b, x) {
  const k = clamp((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}
export const travelCover = (p) => smooth(0, 0.32, p) * (1 - smooth(0.64, 1, p))

// 56° vertical field of view. The casting plane is behind even the most
// distant reading plane. A word keeps the same dimensions until it breaks.
export const castDepth = 27
const viewHeight = 1.06342
export function approach(left, length, boss, aspect = 1) {
  const p = clamp(1 - left / 16000)
  const extent = Math.min((0.986 * aspect) / length, boss ? 0.4 : 0.46)
  // Give long names enough pixels even at the start of the clock.
  const initial = Math.max(0.208, Math.min(0.425, 0.083 / extent))
  const fraction = initial + (1 - initial) * (0.76 * p + 0.05 * p * p + 0.19 * p ** 6)
  const front = 3.55
  const size = front * extent
  const distance = front / fraction
  const start = boss ? 0.398 : 0.312
  const near = Math.min(0.637 - 0.524 * extent, boss ? 0.526 : 0.52)
  const target = start + (near - start) * (0.6 * p + 0.4 * p ** 4)
  const y = (0.5 - target) * viewHeight * distance
  return { distance, size, target, y }
}

// The rear of the extrusion recedes slightly downward. Project both edges so
// the kana follow the silhouette, including short glyphs and long names.
export function lowerEdge({ distance, size, y }, front = 0.5, back = 0.55) {
  return (
    0.5 +
    Math.max(
      (front * size - y) / (viewHeight * (distance - 0.089 * size)),
      (back * size - y) / (viewHeight * (distance + 0.089 * size)),
    )
  )
}
