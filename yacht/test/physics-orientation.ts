/**
 * Inspect the actual initial conditions before gravity and contacts.
 * Each component of a uniform unit vector is uniform on [-1, 1].
 * The fourth moment detects e.g. bias towards the diagonals of a cube,
 * which might still have equal second moments along X, Y and Z.
 */
import assert from 'node:assert/strict'
import { mock } from 'node:test'
import { Quaternion, Vector3 } from 'three'
import R from '@dimforge/rapier3d-compat'
import { initPhysics, simulate, upward } from '../src/physics.ts'

const n = 10000
const offset = process.argv[2] === '--single' ? 14000 : process.argv[2] === '--control' ? 24000 : 0
const count = offset ? 1 : 5
const moments = Array.from({ length: 15 }, () => ({ mean: 0, second: 0, fourth: 0 }))
const tops = Array(6).fill(0)
let dice = 0
const sample = (index: number, v: Vector3) => {
  for (let k = 0; k < 3; k++) {
    const x = v.getComponent(k)
    const m = moments[index * 3 + k]
    m.mean += x
    m.second += x ** 2
    m.fourth += x ** 4
  }
}

await initPhysics()
// Stop simulation immediately before its first integration. This inspects
// the live Rapier bodies without duplicating the random number generator.
const done = Symbol()
const step = mock.method(R.World.prototype, 'step', function (this: R.World) {
  this.forEachRigidBody((b) => {
    if (!b.isDynamic()) return
    const q = new Quaternion().copy(b.rotation()).normalize()
    const axis = new Vector3().copy(b.angvel()).normalize()
    for (let i = 0; i < 3; i++) sample(i, new Vector3().setComponent(i, 1).applyQuaternion(q))
    sample(3, axis)
    sample(4, axis.applyQuaternion(q.invert()))
    tops[upward(b.rotation()).face - 1]++
    dice++
  })
  throw done
})
try {
  for (let i = 0; i < n; i++) {
    const seed = (0x71ceadf9 + (offset + i + 1) * 0x9e3779b9) >>> 0
    try {
      simulate(seed, count, (i % 5) / 4, false)
    } catch (err) {
      if (err !== done) throw err
    }
  }
} finally {
  step.mock.restore()
}
assert.equal(dice, n * count)
for (const m of moments) {
  m.mean /= dice
  m.second /= dice
  m.fourth /= dice
}
console.log(JSON.stringify({ offset, dice, tops, moments }, null, 2))
for (const m of moments) {
  const error = 5 / Math.sqrt(dice)
  assert(Math.abs(m.mean) < error / Math.sqrt(3))
  assert(Math.abs(m.second - 1 / 3) < error * Math.sqrt(1 / 5 - 1 / 9))
  assert(Math.abs(m.fourth - 1 / 5) < error * Math.sqrt(1 / 9 - 1 / 25))
}
