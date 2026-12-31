// Compare displayed motion, not renderer throughput. Pass another src/
// directory as an optional argument to replay the same unranked tap seeds.
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { rebound } from './rebound.ts'

const n = 300
for (const source of ['src', ...process.argv.slice(2)]) {
  const load = (file: string) => import(pathToFileURL(resolve(source, file)).href)
  const { initPhysics, simulate, upward, SPEC }: typeof import('../src/physics.ts') = await load('physics.ts')
  const { presentationTime, revealTime, throwTime } = await load('playback.ts')
  const { contacts } = await load('contacts.ts')
  await initPhysics()
  for (const count of [5, 1]) {
    let firstContact = 0,
      lastTurn = 0,
      readout = 0,
      changes = 0,
      totalPeak = 0,
      over6mm = 0
    for (let i = 1; i <= n; i++) {
      const seed = (1856497 + Math.imul(i, 0x9e3779b9)) >>> 0
      const shot = simulate(seed, count, 0.5)
      const { frames, impacts, duration } = shot
      const peak = rebound(shot, SPEC)
      totalPeak += peak
      if (peak > 0.006) over6mm++
      const first = impacts.find((e) => e.kind === 'felt' && e.speed >= 0.23)
      assert(first)
      const landing = presentationTime(first.time)
      firstContact += landing
      const cue = contacts(impacts, false).at(-1)?.time ?? 0
      readout += presentationTime(revealTime(duration, throwTime(cue)))
      // Count a change only when a different face points within ~28° of
      // vertical. Don't count rocking repeatedly across an edge. Start at
      // the first impact, include all dice and any actual recovery rolls.
      const firstFrame = frames.findIndex((f) => f.time >= first.time)
      const previous = frames[firstFrame - 1].dice.map((d) => upward(d.rotation).face)
      let latest = 0
      for (const frame of frames.slice(firstFrame)) {
        frame.dice.forEach((die, k) => {
          const top = upward(die.rotation)
          if (top.dot <= 0.88 || top.face === previous[k]) return
          previous[k] = top.face
          latest = presentationTime(frame.time) - landing
        })
      }
      if (latest) changes++
      lastTurn += latest
    }
    const ms = (sum: number) => Math.round((sum * 1000) / n)
    console.log({
      source,
      count,
      n,
      changes,
      firstFeltMs: ms(firstContact),
      landingToTurnMs: ms(lastTurn),
      readoutMs: ms(readout),
      meanPeakMm: Number(((1000 * totalPeak) / n).toFixed(2)),
      over6mm,
    })
  }
}
