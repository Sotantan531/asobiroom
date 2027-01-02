// Keep the existing left/right values in saves, replay frames and keyboard
// tests. Zero means a missed answer, so a chosen centre has its own value.
export const CENTER = 2
export const direction = (side) => (side === CENTER ? 0 : side)
const two = Object.freeze([-1, 1])
const three = Object.freeze([-1, CENTER, 1])
export const lanes = (triple) => (triple ? three : two)
export const chosenLabel = (q) => q.options?.[lanes(q.options.length === 3).indexOf(q.side)]
