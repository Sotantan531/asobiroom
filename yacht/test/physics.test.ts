import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { initPhysics, simulate, rest, upward, SPEC, type Pose } from '../src/physics.ts'
import { Studio } from '../src/studio.ts'
import { rebound } from './rebound.ts'

await initPhysics()

// Read the actual wells in the GLB instead of trusting a second list of labels.
const bytes = await readFile(new URL('../models/ivory.glb', import.meta.url))
const glb = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
const die = glb.scene.children[0]
const directions: T.Vector3[] = []
for (let axis = 0; axis < 3; axis++) {
  for (const side of [1, -1]) {
    let pits = 0
    const normal = new T.Vector3().setComponent(axis, side)
    const ray = new T.Raycaster()
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const p = normal
          .clone()
          .multiplyScalar(0.02)
          .setComponent((axis + 1) % 3, 0.0048 * i)
          .setComponent((axis + 2) % 3, 0.0048 * j)
        ray.set(p, normal.clone().negate())
        const [hit] = ray.intersectObject(die)
        assert.ok(hit.distance >= 0.00999 && hit.distance < 0.0109)
        if (hit.distance > 0.0104) pits++
      }
    assert(pits >= 1 && pits <= 6 && !directions[pits])
    directions[pits] = normal
  }
}

test('20 mm GLB: the 21 recessed pips match the simulation axes', () => {
  const up = new T.Vector3(0, 1, 0)
  for (let i = 1; i <= 6; i++) {
    const d = directions[i]
    assert.equal(d.dot(directions[7 - i]), -1)
    const q = new T.Quaternion().setFromUnitVectors(d, up)
    assert.equal(upward(q).face, i)
  }
})

test('rest rejects tilted, perched, stacked, escaped, or still moving dice', () => {
  const orientation = new T.Quaternion()
  const assess = (x: number, y: number, quiet = 15, elapsed = 1, rotation = orientation) =>
    rest({ position: { x, y, z: 0 }, rotation }, quiet, elapsed)
  assert.equal(assess(0, 0.01), 1)
  assert.equal(assess(0, 0.01, 14), null)
  assert.equal(assess(0, 0.01, 0, 2.41), 'timeout')
  assert.equal(
    assess(0, 0.01, 20, 1, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 4)),
    'tilt',
  )
  assert.equal(assess(SPEC.width / 2, SPEC.rail + SPEC.half), 'wall')
  assert.equal(assess(0.18, -0.02), 'escape')
  assert.equal(assess(0, 0.03), 'stack')
})

test('invalid parameters fail closed and strength remains bounded', () => {
  for (const n of [0, 1.2, 6, Number.NaN]) assert.throws(() => simulate(10, n), RangeError)
  assert.throws(() => simulate(10, 1, Number.NaN), RangeError)
  assert.throws(() => simulate(Infinity, 1), RangeError)
  assert.throws(() => simulate(10, 5, 0.5, true, 4 as never), RangeError)
  assert.deepEqual(simulate(9, 2, -10, false), simulate(9, 2, 0, false))
  assert.deepEqual(simulate(9, 3, 10, false), simulate(9, 3, 1, false))
})

function visibleFace(pose: Pose) {
  const q = new T.Quaternion().copy(pose.rotation)
  const face = directions.findIndex((n) => n && n.clone().applyQuaternion(q).y >= SPEC.minUp)
  assert(face > 0)
  return face
}

test('open cup releases above a square tray with a predominantly vertical trajectory', () => {
  assert.equal(SPEC.width, SPEC.depth)
  assert.equal(SPEC.width, 0.14)
  let height = 0,
    fall = 0,
    travel = 0,
    n = 0
  for (let i = 0; i < 10; i++) {
    const { frames } = simulate(i, 5, (i % 5) / 4)
    for (let k = 0; k < 5; k++) {
      const exit = frames.find((f) => {
        const cup = f.cup
        const p = new T.Vector3().copy(f.dice[k].position).sub(cup.position)
        return p.applyQuaternion(new T.Quaternion().copy(cup.rotation).invert()).y >= SPEC.cupHeight
      })!
      const low = frames.find((f) => f.time > exit.time && f.dice[k].position.y < 0.045)!
      const from = exit.dice[k].position,
        to = low.dice[k].position
      height += from.y
      fall += from.y - to.y
      travel += Math.hypot(from.x - to.x, from.z - to.z)
      n++
    }
  }
  assert(height / n > 0.1 && travel / fall < 0.2)
})

test('visible rebound after landing, including single-die rerolls', () => {
  for (const count of [1, 5]) {
    const heights = Array.from({ length: 32 }, (_, i) =>
      rebound(simulate((1856497 + Math.imul(i + 1, 0x9e3779b9)) >>> 0, count, 0.5), SPEC),
    )
    const mean = heights.reduce((sum, height) => sum + height, 0) / heights.length
    assert(mean > (count === 1 ? 0.003 : 0.007) && mean < 0.016)
  }
})

test('WASM replay with and without capture, four contact materials and legal final poses', (t) => {
  const kinds = new Set()
  let maxSpin = 0,
    minHeight = Infinity,
    minSeparation = Infinity,
    afterTurn = Infinity,
    n = 0
  for (let i = 0; i < 50; i++) {
    const count = (i % 5) + 1,
      strength = Math.floor(i / 5) / 9
    const shot = simulate(i, count, strength)
    const same = simulate(i, count, strength, false)
    assert.deepEqual(shot.faces, same.faces)
    assert.equal(shot.duration, same.duration)
    assert.deepEqual(shot.corrections, same.corrections)
    assert.equal(shot.frames.length, Math.round(shot.duration * SPEC.hz) + 1)
    assert.equal(shot.faces.length, count)
    assert(shot.duration > 1 && shot.duration < 4)
    for (const impact of shot.impacts) {
      kinds.add(impact.kind)
      assert(impact.time > 0 && impact.time <= shot.duration)
      assert(Number.isFinite(impact.x) && impact.speed > 0)
    }
    for (const [tick, frame] of shot.frames.entries()) {
      assert.equal(frame.time, tick / SPEC.hz)
      frame.dice.forEach((d, j) => {
        n++
        const p = new T.Vector3().copy(d.position)
        const q = new T.Quaternion().copy(d.rotation).normalize()
        if (tick > 0) {
          const prev = shot.frames[tick - 1].dice[j]
          maxSpin = Math.max(maxSpin, q.angleTo(new T.Quaternion().copy(prev.rotation).normalize()) * SPEC.hz)
        }
        if (Math.abs(p.x) < SPEC.width / 2 && Math.abs(p.z) < SPEC.depth / 2)
          minHeight = Math.min(minHeight, p.y)
        for (let k = 0; k < j; k++) {
          const distance = p.distanceTo(frame.dice[k].position)
          minSeparation = Math.min(minSeparation, distance)
          if (frame.time >= 0.6) afterTurn = Math.min(afterTurn, distance)
        }
      })
    }
    const last = shot.frames.at(-1)!
    assert.deepEqual(last.dice.map(visibleFace), shot.faces)
    for (const p of last.dice) {
      assert(Math.abs(p.position.y - SPEC.half) < 0.0008)
      assert(
        Math.abs(p.position.x) < SPEC.width / 2 - SPEC.half + 0.002 &&
          Math.abs(p.position.z) < SPEC.depth / 2 - SPEC.half + 0.002,
      )
    }
  }
  t.diagnostic(JSON.stringify({ samples: n, maxSpin, minHeight, minSeparation, afterTurn }))
  // During shaking, short contacts under load inside the cup can briefly
  // compress the pair by up to 1 mm. Check open-tray motion separately.
  assert(minHeight > 0.0095 && minSeparation > 0.019 && afterTurn > 0.0195 && maxSpin < 150)
  assert.deepEqual(kinds, new Set(['cup', 'wood', 'die', 'felt']))
})

// Replays found by the deterministic large-sample run. In each one exactly
// one die needs a second launch, with no consecutive impulses mid-flight.
for (const [seed, strength, fault, version] of [
  [50331940, 1, 'tilt', 1],
  [50331698, 1, 'stack', 1],
  [50332964, 1, 'escape', 1],
  [177415135, 0.25, 'tilt', 2],
  [220579457, 1, 'stack', 2],
  [3112418997, 1, 'escape', 2],
  [2670585667, 0.75, 'tilt', 3],
  [251607112, 0.75, 'stack', 3],
  [1595083440, 1, 'escape', 3],
] as const) {
  test('v' + version + ' relaunch only the affected die after ' + fault, () => {
    const result = simulate(seed, 5, strength, true, version)
    assert.equal(result.retries, 1)
    const [{ time, index, reason }] = result.corrections
    assert.equal(reason, fault)
    const first = Math.round(time * SPEC.hz)
    const before = result.frames[first].dice
    if (version === 3 && fault === 'escape') {
      // This die used to strike the outside of the rim twice in a row.
      // Its bottom must clear the rail on the way back into the tray.
      const crossing = result.frames.slice(first).find((f) => f.dice[index].position.x < SPEC.width / 2)
      assert(crossing && crossing.dice[index].position.y > SPEC.rail + Math.sqrt(3) * SPEC.half)
      assert(!result.impacts.some((h) => h.kind === 'wood' && h.time > time && h.time < crossing.time))
    }
    assert(
      result.frames.slice(first).some((f) => f.dice[index].position.y > before[index].position.y + 0.012),
    )
    for (const frame of result.frames.slice(first))
      frame.dice.forEach((p, i) => {
        if (i !== index) assert.deepEqual(p, before[i])
      })
    assert.deepEqual(result.frames.at(-1)!.dice.map(visibleFace), result.faces)
    assert.deepEqual(result.faces, simulate(seed, 5, strength, false, version).faces)
  })
}

test('a simultaneous pickup and tilt recovery leave all three accepted dice untouched', () => {
  const shot = simulate(2038576036, 5, 0.75)
  assert.deepEqual(
    shot.corrections.map((c) => [c.index, c.reason]),
    [
      [0, 'escape'],
      [3, 'tilt'],
    ],
  )
  const [outside, tilted] = shot.corrections
  assert.equal(outside.time, tilted.time)
  const frames = shot.frames.slice(Math.round(outside.time * SPEC.hz))
  for (const frame of frames)
    for (const index of [1, 2, 4]) assert.deepEqual(frame.dice[index], frames[0].dice[index])
  assert.deepEqual(shot.faces, simulate(2038576036, 5, 0.75, false).faces)
  assert.deepEqual(shot.frames.at(-1)!.dice.map(visibleFace), shot.faces)
})

test('Three.js throw playback at 24, 30, 60, 90, 120 Hz and skipping yields the same displayed faces', () => {
  const result = simulate(117, 3, 0.75)
  for (const fps of [24, 30, 60, 90, 120, 0]) {
    const dice = Array.from({ length: 5 }, () => new T.Object3D())
    const held = [false, true, false, true, false]
    // Exercise the actual interpolation path with Three transforms, no WebGL device.
    const stage = Object.assign(Object.create(Studio.prototype), {
      dice,
      held,
      home: [],
      faces: [0, 1, 0, 1, 0],
      moves: [],
      cup: new T.Group(),
    })
    stage.throwStart(result)
    if (fps) for (let t = 1 / fps; t < result.duration; t += 1 / fps) stage.throwAt(t)
    stage.throwAt(result.duration + 1)
    let k = 0
    dice.forEach((m, i) => {
      if (held[i]) {
        assert.equal(m.position.length(), 0)
        assert.equal(m.quaternion.w, 1)
      } else {
        const expected = result.frames.at(-1)!.dice[k]
        assert(m.position.distanceTo(expected.position) < 1e-8)
        assert.equal(visibleFace({ position: m.position, rotation: m.quaternion }), result.faces[k++])
      }
    })
  }
})
