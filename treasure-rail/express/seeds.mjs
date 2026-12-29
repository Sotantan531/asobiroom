// All route draws use integers. The 31-bit seed is safe for the shared challenge links.
export function roll(seed) {
  let cursor = seed >>> 0
  return function (n) {
    cursor = (cursor + 0x6d2b79f5) >>> 0
    let x = Math.imul(cursor ^ (cursor >>> 15), 1 | cursor)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return Math.floor((((x ^ (x >>> 14)) >>> 0) / 4294967296) * n)
  }
}
export const integer = (v, max, min = 0) => Number.isSafeInteger(v) && v >= min && v <= max
export const validSeed = (n) => integer(n, 2147483647, 1)
export const dateKey = (ms) => new Date(ms + 32400000).toISOString().slice(0, 10)
export function todaySeed(at) {
  const day = Math.floor((at + 32400000) / 86400000)
  return roll(day ^ 0x25427831)(2147483647) + 1
}
export const freshSeed = () => 1 + Math.floor(Math.random() * 2147483647)
