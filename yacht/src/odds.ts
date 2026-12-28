import { scores } from './rules.ts'

// Base-6 face counts are unique for any multiset of at most five dice.
// Store hands by size, with the 210 possible keeps before the 252 full hands.
const weight = [0, 1, 6, 36, 216, 1296, 7776]
export const key = (dice: number[]) => dice.reduce((sum, face) => sum + weight[face], 0)
export const hands: number[][] = []
function append(dice: number[], size: number) {
  if (dice.length === size) {
    hands.push(dice)
    return
  }
  for (let face = dice.at(-1) ?? 1; face <= 6; face++) append([...dice, face], size)
}
for (let size = 0; size <= 5; size++) append([], size)
export const start = hands.findIndex((dice) => dice.length === 5)
const ids = new Uint16Array(key([6, 6, 6, 6, 6]) + 1)
hands.forEach((dice, i) => {
  ids[key(dice)] = i
})
export const handIndex = (dice: number[]) => ids[key(dice)]
export const values = hands.slice(start).map(scores)

// links[6*i...6*i+5] enumerates adding each individual face. Averaging down
// these links counts all ordered rolls (including duplicates) exactly once.
const links = new Uint16Array(start * 6)
for (let i = 0; i < start; i++) {
  const base = key(hands[i])
  for (let f = 1; f <= 6; f++) links[6 * i + f - 1] = ids[base + weight[f]]
}

export function averageRolls(ev: Float64Array) {
  for (let i = start - 1; i >= 0; i--) {
    let sum = 0
    for (let j = i * 6; j < i * 6 + 6; j++) sum += ev[links[j]]
    ev[i] = sum / 6
  }
}

// A subset of a keep is also a legal keep. Propagate the maximum through
// the same lattice, preserving immediate scoring as an option on full hands.
export function bestKeeps(ev: Float64Array) {
  for (let j = 0; j < links.length; j++) {
    const v = ev[(j / 6) | 0]
    const child = links[j]
    if (v > ev[child]) ev[child] = v
  }
}

/** Apply two optional rerolls, then the compulsory first throw. */
export function fullTurn(ev: Float64Array) {
  for (let i = 0; i < 2; i++) {
    averageRolls(ev)
    bestKeeps(ev)
  }
  averageRolls(ev)
  return ev[0]
}

// 'need' counts points still needed to reach 63, never below zero.
// Two thresholds reachable by exactly the same upper-section subtotals have
// the same policy value. Canonicalize them before packing the table.
export const stride = 64
export const targets: number[][] = [[]]
for (let mask = 0; mask < 64; mask++) {
  const possible = new Set([0])
  for (let i = 1; i <= 6; i++)
    if (mask & (1 << (i - 1))) {
      for (const subtotal of [...possible]) {
        for (let count = 1; count <= 5; count++) possible.add(subtotal + count * i)
      }
    }
  targets[mask] = Array.from({ length: stride }, (_, i) => i).filter(
    (need) => need === 0 || possible.has(need - 1),
  )
}
