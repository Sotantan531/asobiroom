import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { contacts } from '../src/contacts.ts'
import { initPhysics, simulate, SPEC, type Impact } from '../src/physics.ts'
import { throwTime } from '../src/playback.ts'

function hit(time: number, speed: number, kind: Impact['kind'] = 'felt', x = 0): Impact {
  return { time, speed, kind, x }
}

test('keep first landing and strongest later hits at their own time and location', () => {
  const raw = [
    hit(0.2, 1, 'cup'),
    hit(0.7, 1),
    hit(0.71, 2),
    hit(0.8, 0.4),
    hit(0.81, 0.6, 'wood'),
    hit(0.82, 0.9, 'felt', 0.035),
  ]
  assert.deepEqual(contacts(raw, true), [raw[1], raw[4], raw[5]])
  assert.equal(raw[3].speed, 0.4)
  assert.equal(raw[3].x, 0)
  // During slow motion the last two felt contacts are more than 26 ms apart.
  const slow = contacts(raw, false)
  assert.equal(slow.length, 4)
  for (const [i, j] of [1, 3, 4, 5].entries())
    assert(Math.abs(throwTime(slow[i].time) - raw[j].time) < 0.0001)
})

test('only the final distinct quiet tray impact can extend a roll', () => {
  const first = hit(0.7, 1)
  const last = hit(0.9, 0.13)
  const tail = [hit(0.85, 0.19), last, hit(0.92, 0.08)]
  assert.deepEqual(contacts([first, ...tail], true), [first, { ...last, soft: true }])
  assert.deepEqual(contacts(tail, true), [])
  assert.deepEqual(contacts([first, hit(0.71, 0.15)], true), [first])
  assert.deepEqual(contacts([first, hit(0.9, 0.15, 'cup')], true), [first])
})

test('Rapier timestamps are substep-accurate and only dice inside the cup are muffled', async () => {
  await initPhysics()
  let muffled = 0
  let substeps = 0
  let fineImpacts = 0
  for (let count = 1; count <= 5; count++) {
    const shot = simulate(42 + count, count)
    const server = simulate(42 + count, count, 0.5, false)
    assert.deepEqual(shot.faces, server.faces)
    assert.equal(shot.duration, server.duration)
    assert.deepEqual(shot.corrections, server.corrections)
    assert.equal(server.release, undefined)
    const exit = shot.frames.find(
      ({ cup, dice, time }) =>
        time >= 0.49 &&
        dice.every(({ position }) => {
          const inverse = new Quaternion().copy(cup.rotation).invert()
          return new Vector3().copy(position).sub(cup.position).applyQuaternion(inverse).y >= SPEC.cupHeight
        }),
    )
    assert.ok(exit)
    const strikes = shot.impacts.filter((h) => h.kind === 'cup').map((h) => h.time)
    assert.equal(shot.release, Math.max(exit.time, ...strikes))
    for (const h of shot.impacts) {
      const ticks = h.time * SPEC.hz
      // Only the first descent uses the finer 960 Hz collision clock.
      const landing = ticks > 72 && ticks <= 99
      const steps = ticks * (landing ? 8 : 4)
      assert(Math.abs(steps - Math.round(steps)) < 1e-8)
      if (landing && h.kind === 'felt' && Math.round(steps) % 2) fineImpacts++
      if (Math.abs(ticks - Math.round(ticks)) > 1e-8) substeps++
      if (h.kind === 'die' && h.time < 0.3) assert(h.muffled)
      if (h.muffled) {
        assert.equal(h.kind, 'die')
        assert(h.time < 0.7)
        muffled++
      }
    }
    const cues = contacts(shot.impacts, false)
    for (const [i, h] of cues.entries()) {
      if (i) assert(h.time >= cues[i - 1].time)
      assert(
        shot.impacts.some(
          (r) =>
            Math.abs(r.time - throwTime(h.time)) < 0.0001 &&
            h.speed === r.speed &&
            h.kind === r.kind &&
            h.x === r.x,
        ),
      )
    }
  }
  assert(muffled > 0 && substeps > 0 && fineImpacts > 0)
})
