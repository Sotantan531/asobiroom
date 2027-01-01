// Exercise the same indexed and skinned meshes as the browser. Only texture
// I/O is stubbed. Coordinates in these tests are in the mirrored seat frame.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../billiards/vendor/three.module.min.js'
import { smooth, HAND_HEIGHT, R, plan } from '../../ore-sushi/rules.js'
import { createPets, pawPose } from '../../ore-sushi/pets.js'
import { approach, rimInSeat, carriedHeight } from '../../ore-sushi/motion.js'
const pets = createPets({ load: () => new T.Texture() })
const v = new T.Vector3(),
  q = v.clone()
test('complete indexed models with a weighted spine and two articulated forelegs each', () => {
  for (const pet of Object.values(pets)) {
    let bones = 0,
      vertices = 0
    pet.root.traverse((m) => {
      if (!m.isMesh) return
      const { index, attributes: a } = m.geometry
      const n = a.position.count
      assert(index && index.count % 3 === 0 && index.array.every((i) => i < n))
      vertices += n
      for (const attr of Object.values(a)) {
        assert.equal(attr.count, n)
        assert(attr.array.every(Number.isFinite))
      }
      if (!m.isSkinnedMesh) return
      bones += m.skeleton.bones.length
      for (let i = 0; i < n; i++) assert(Math.abs(a.skinWeight.getX(i) + a.skinWeight.getY(i) - 1) < 1e-6)
    })
    assert.equal(bones, 8)
    assert(vertices > 5000 && vertices < 18000)
  }
})

test('the two tap paths meet without a snap, also when jumping, with no sign change on a bend', () => {
  const e = plan(0, 0, 1).find((e) => e.move === 'dog')
  for (const side of [-1, 1])
    for (const offset of [-0.135, 0.135])
      for (const y of [0, HAND_HEIGHT, 0.15, 0.295]) {
        const first = { ...e, d: 8.6, side, offset, contact: 8.6 + offset - 0.098 }
        const second = { ...first, contact: first.contact + 0.196, missed: true }
        const run = {
          x: side * 0.081,
          y,
          distance: first.contact,
          eta: (e) => (e.contact - run.distance) / 1.1,
        }
        pawPose(run, first, 2, 0, 0, 0, v)
        pawPose(run, second, 2, 0, 0, 0, q)
        assert(v.distanceTo(q) < 1e-8)
        const p = v.clone()
        for (let i = 0; i <= 24; i++) {
          run.distance = first.contact + (0.196 * i) / 24
          pawPose(run, second, 2 + i / 120, 0, 0, 0, q)
          assert(p.distanceTo(q) < 0.016)
          if (i === 12) assert(q.y > v.y + 0.05)
          p.copy(q)
        }
      }
})
test('offset diner and paw contacts use the plate tangent across both curves', () => {
  let samples = 0
  for (const fish of [0, 3, 5])
    for (const seed of [1, 2, 4, 9, 13, 14, 61])
      for (let lap = 0; lap < 13; lap++) {
        for (const e of plan(lap, fish, seed)) {
          if (e.plate) continue
          const run = { x: e.side * 0.04, y: HAND_HEIGHT, distance: e.contact, eta: () => 0, laps: lap }
          for (const pass of e.retry ? [0, 1] : [0]) {
            if (pass) {
              e.missed = true
              e.contact += 0.196
              run.distance = e.contact
            }
            for (const height of e.pair ? [0, HAND_HEIGHT] : [0, HAND_HEIGHT, 0.19, 0.295]) {
              run.y = height
              if (e.move === 'dog' || e.move === 'cat') pawPose(run, e, 2, 0, 0, 0, v)
              else approach(run, e, 0, v)
              rimInSeat(q, e, run.distance, 0.04 + R, 0.017 + height)
              assert(v.distanceTo(q) < 1e-7, JSON.stringify({ e, v, q }))
              samples++
            }
          }
        }
      }
  console.log({ samples })
})

test('sweep the actual paw and foreleg meshes over the steel rail, near both plate edges and on the table', () => {
  const positions = [-0.15, -0.04, 0, 0.08, 0.124, 0.15],
    times = []
  for (let i = 0; i <= 40; i++) times.push([1.75 - i * 0.053, 0, false])
  for (let i = 0; i <= 13; i++) times.push([(0.196 / 1.08) * (1 - i / 13), 0, true])
  for (const air of [0, 0.191, 0.295]) for (let i = 0; i <= 35; i++) times.push([0, i * 0.05, false, air])
  let clearance = 1,
    maxGap = 0,
    samples = 0
  for (const [move, animal] of Object.entries(pets)) {
    const parts = animal.root.children.filter((m) => m.isMesh)
    for (const side of [1, -1])
      for (const x of positions)
        for (const offset of [-0.135, 0, 0.135])
          for (const [seconds, t, missed, air = 0] of times) {
            if ((move === 'cat' && missed) || (t && x <= -0.038) || (seconds < 0 && x >= -0.038)) continue
            const e = {
              move,
              offset,
              side,
              d: 8.6,
              retry: move === 'dog',
              threshold: -0.038,
              missed,
              warning: 1.62,
            }
            e.contact = e.d + offset + (e.retry ? (missed ? 0.098 : -0.098) : 0)
            const run = {
              x: x * side,
              y: air,
              distance: e.contact - 1.08 * seconds,
              caught: t > 0 ? e : null,
              eta: () => seconds,
            }
            const carry = smooth((t - 0.28) / 0.94)
            const y = carriedHeight(air, carry, true)
            animal.pose(run, e, 3.6 - seconds + t, carry, t, y, false)
            animal.root.updateMatrixWorld(true)
            const plateD = run.distance + (e.d - run.distance) * carry
            rimInSeat(q, e, plateD, x + (0.4 - x) * carry, y + 0.017)
            let gap = 1
            for (const m of parts) {
              if (m.isSkinnedMesh) m.skeleton.update()
              for (let i = 0; i < m.geometry.attributes.position.count; i++) {
                m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)
                // A curved seat at d=8.6 sits on the radius-two semicircle.
                const lateral = side * (2 - Math.hypot(2 - v.x * side, v.z))
                const h = lateral < 0.236 ? 0 : lateral < 0.269 ? 0.022 : -0.03
                if (lateral < 0.59) clearance = Math.min(clearance, v.y - h)
                if (m === animal.paw && t) {
                  const radius = Math.hypot(v.x - q.x, v.z - q.z)
                  gap = Math.min(gap, Math.hypot(radius - 0.0833, v.y - q.y))
                }
              }
            }
            if (t) maxGap = Math.max(maxGap, gap)
            if (!(clearance >= 0 && maxGap < 0.0025))
              assert.fail(JSON.stringify({ clearance, maxGap, move, side, x, offset, seconds, t, missed }))
            samples++
          }
  }
  console.log({ samples, clearance, maxGap })
})
