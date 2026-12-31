/**
 * Repeatable distribution audit. Run separately from short CI checks:
 * node test/physics-sample.ts [fullThrows=10000] [partialThrowsEach=1000] [offset=0]
 * node test/physics-sample.ts --single (independent follow-up, 10,000 more seeds)
 * node test/physics-sample.ts --control (second follow-up, next 10,000 seeds)
 *
 * One row for each possible number of unheld dice. No score evaluation,
 * face-conditioned resampling or failed throws excluded from the sample.
 */
import assert from 'node:assert/strict'
import { initPhysics, simulate } from '../src/physics.ts'

const seed0 = 0x71ceadf9
const single = process.argv[2] === '--single' || process.argv[2] === '--control'
const offset = single ? (process.argv[2] === '--single' ? 14000 : 24000) : Number(process.argv[4] ?? 0)
assert(Number.isSafeInteger(offset) && offset >= 0 && offset < 2 ** 32)
let seed = (seed0 + Math.imul(offset, 0x9e3779b9)) >>> 0
const full = single ? 10000 : Number(process.argv[2] ?? 10000)
const partial = Number(process.argv[3] ?? Math.floor(full / 10))
assert(Number.isSafeInteger(full) && full > 0 && Number.isSafeInteger(partial) && partial > 0)
const six = () => [0, 0, 0, 0, 0, 0]
function summarize(count: number, n: number) {
  const bySlot = Array.from({ length: count }, six),
    all = six()
  const pairs = []
  for (let a = 0; a < count; a++)
    for (let b = a + 1; b < count; b++)
      pairs.push({ a, b, xy: 0, same: 0, table: Array.from({ length: 6 }, six) })
  const reasons = { tilt: 0, escape: 0, stack: 0, wall: 0, timeout: 0 }
  const examples: Record<string, number[]> = {}
  const wallTime: number[] = []
  let corrected = 0,
    retries = 0,
    totalDuration = 0,
    maxDuration = 0,
    yachts = 0
  for (let i = 0; i < n; i++) {
    // A full-period additive sequence. Distinct unsigned seeds across all rows.
    seed = (seed + 0x9e3779b9) >>> 0
    const strength = (i % 5) / 4
    const begin = performance.now()
    const { faces, corrections, duration } = simulate(seed, count, strength, false)
    wallTime.push(performance.now() - begin)
    for (const { reason } of corrections) {
      reasons[reason]++
      examples[reason] ??= [seed, count, strength]
    }
    if (corrections.length) corrected++
    retries += corrections.length
    totalDuration += duration
    maxDuration = Math.max(maxDuration, duration)
    assert.equal(faces.length, count)
    if (count === 5 && new Set(faces).size === 1) yachts++
    faces.forEach((face, j) => {
      assert(Number.isInteger(face) && face >= 1 && face <= 6)
      bySlot[j][face - 1]++
      all[face - 1]++
    })
    for (const p of pairs) {
      const a = faces[p.a],
        b = faces[p.b]
      p.xy += a * b
      p.same += Number(a === b)
      p.table[a - 1][b - 1]++
    }
  }
  const m = bySlot.map((row) => {
    const mean = row.reduce((s, v, i) => s + (i + 1) * v, 0) / n
    const variance = row.reduce((s, v, i) => s + v * (i + 1 - mean) ** 2, 0) / n
    return { mean, variance }
  })
  const tests = pairs.map(({ a, b, xy, same, table }) => {
    const r = (xy / n - m[a].mean * m[b].mean) / Math.sqrt(m[a].variance * m[b].variance)
    let chi = 0
    for (let x = 0; x < 6; x++)
      for (let y = 0; y < 6; y++) {
        const expected = (bySlot[a][x] * bySlot[b][y]) / n
        chi += (table[x][y] - expected) ** 2 / expected
      }
    return { a, b, r, same, independenceChi25: chi }
  })
  const expected = (n * count) / 6
  const chi5 = all.reduce((sum, f) => sum + (f - expected) ** 2 / expected, 0)
  wallTime.sort((a, b) => a - b)
  return {
    count,
    n,
    all,
    bySlot,
    chi5,
    tests,
    corrected,
    retries,
    reasons,
    examples,
    duration: totalDuration / n,
    maxDuration,
    yachts: count === 5 ? yachts : undefined,
    elapsedMs: wallTime.reduce((a, b) => a + b, 0) / n,
    p95Ms: wallTime[Math.ceil(n * 0.95) - 1],
  }
}
await initPhysics()
for (let i = 0; i < 20; i++) simulate(i, 5, 0.5, false)
const samples = single
  ? [summarize(1, full)]
  : [5, 4, 3, 2, 1].map((count) => summarize(count, count === 5 ? full : partial))
console.log(JSON.stringify({ node: process.version, seed0, offset, samples }, null, 2))
// Broad regression alarms, not a certificate of randomness.
for (const s of samples) {
  if (s.n < 1000) continue
  assert(s.chi5 < 30, 'Review face distribution')
  assert(
    s.tests.every((p) => Math.abs(p.r) < 5 / Math.sqrt(s.n) && p.independenceChi25 < 75),
    'Review pair dependence',
  )
  assert(s.retries < 0.05 * s.n * s.count, 'Review recovery rate')
}
