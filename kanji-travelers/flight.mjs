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

// 56° vertical field of view. Keep the same physical dimensions from launch
// to impact. Choose the closest plane using the HUD and cockpit clearances,
// and project the text centre lower on the screen as impact approaches.
export function approach(left, length, boss, aspect = 1) {
  const p = clamp(1 - left / 16000)
  const extent = Math.min((0.978 * aspect) / length, boss ? 0.409 : length === 1 ? 0.493 : 0.471)
  const initial = length >= 4 ? 0.51 : length === 3 ? 0.464 : 0.385
  const fraction = initial + (1 - initial) * (0.77 * p + 0.13 * p * p + 0.1 * p ** 6)
  const front = 3.61,
    size = front * extent
  const distance = front / fraction
  const fall = 0.5 * p * p + 0.5 * p ** 5
  const start = boss ? 0.443 : 0.352
  const near = Math.min(0.67 - 0.524 * extent, (boss ? 0.48 : 0.43) + Math.min(1, (length - 1) * 0.5) * 0.084)
  const target = start + (near - start) * fall
  return { distance, size, target, y: (0.5 - target) * 1.06342 * distance }
}
