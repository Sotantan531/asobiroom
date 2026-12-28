/**
 * Node process CPU cost, excluding browser recording and audio events.
 * Optionally pass a previous checkout's src/physics.ts for a paired run.
 * This is not billed Cloudflare execution time or a frame rate measurement.
 */
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import * as current from '../src/physics.ts'
const list = [current]
if (process.argv[2]) list.push(await import(pathToFileURL(resolve(process.argv[2])).href))
for (const { initPhysics } of list) await initPhysics()
for (let i = 0; i < 40; i++) for (const { simulate } of list) simulate(i, 5, 0.5, false)
const samples: number[][] = list.map(() => [])
const n = 300
for (let i = 0; i < n; i++) {
  const seed = (0x71ceadf9 + (i + 1) * 0x9e3779b9) >>> 0
  for (let j = 0; j < list.length; j++) {
    const k = (i + j) % list.length
    const start = process.cpuUsage()
    list[k].simulate(seed, 5, (i % 5) / 4, false)
    const { user, system } = process.cpuUsage(start)
    samples[k].push((user + system) / 1000)
  }
}
console.log(
  JSON.stringify(
    samples.map((row, i) => {
      row.sort((a, b) => a - b)
      return {
        width: list[i].SPEC.width,
        n,
        avgMs: row.reduce((a, b) => a + b, 0) / n,
        p95Ms: row[Math.ceil(n * 0.95) - 1],
      }
    }),
    null,
    2,
  ),
)
