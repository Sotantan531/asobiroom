// Run the real IK and transform the vertices of the skinned mesh on the CPU.
// The substitution only avoids loading an image outside the browser.
import * as T from '../../billiards/vendor/three.module.min.js'
import { createPerson, secondServing } from '../../ore-sushi/people.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const kinds = [
  '腹ペコ大学生',
  '普通の客',
  '普通の客',
  '子ども',
  '寿司マニア',
  '大食い選手',
  '店員',
  'グループ客',
]
const v = new T.Vector3()
function diners() {
  const load = T.TextureLoader.prototype.load
  T.TextureLoader.prototype.load = () => new T.Texture()
  try {
    return kinds.map((kind, k) => {
      const person = createPerson(k === 7 ? 12 : k)
      const mesh = person.root.getObjectByName('客')
      assert.equal(mesh.skeleton.bones.length, 38)
      function animate(params) {
        person.pose({ kind, time: 2, ...params })
        person.root.updateMatrixWorld(true)
        mesh.skeleton.update()
      }
      return { k, kind, person, mesh, animate }
    })
  } finally {
    T.TextureLoader.prototype.load = load
  }
}
test('the thumb and index pads meet the rim and clear the belt', () => {
  let cases = 0,
    index = 0,
    thumb = 0,
    clearance = 1
  for (const { k, mesh, animate } of diners()) {
    for (const x of [0.085, 0.19, 0.04, 0, -0.001, 0.235, 0.485, 0.295]) {
      for (const z of [0, 0.098, -0.098]) {
        if (z !== 0 && (k !== 0 || x > 0.235)) continue
        const y = x === 0.485 ? -0.013 : x === 0.295 ? 0.136 : 0.017
        animate({ target: new T.Vector3(x, y, z), reach: 1, grip: 1, look: 1 })
        const { skinIndex, position } = mesh.geometry.attributes
        let a = 1,
          b = 1
        for (let j = 0; j < position.count; j++) {
          const i = skinIndex.getX(j),
            h = skinIndex.getY(j)
          const bone = i >= 7 && i < 20 && i % 3 === 1 ? i : h < 20 && h >= 7 && h % 3 === 1 ? h : 0
          if (!bone) continue
          mesh.localToWorld(mesh.getVertexPosition(j, v))
          const d = Math.hypot(Math.hypot(v.x - x + 0.085, v.z - z) - 0.085, v.y - y)
          if (bone === 7) a = Math.min(a, d)
          if (bone === 19) b = Math.min(b, d)
          if (y === 0.017) clearance = Math.min(clearance, v.y)
        }
        index = Math.max(a, index)
        thumb = Math.max(b, thumb)
        cases++
      }
    }
  }
  console.log({ cases, index, thumb, clearance })
  assert(index < 0.002 && thumb < 0.002 && clearance > 0.001)
})
test('sample idle, lean, reach, lift, second plate and eating poses against solid surfaces', () => {
  const profiles = [
    ...[0, 0.25, 0.5, 0.75, 1].map((look) => ({ look })),
    ...[0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].flatMap((r) =>
      [0.085, 0.235].map((x) => ({
        reach: r,
        look: 1,
        grip: Math.max(0, (r - 0.82) / 0.18),
        target: new T.Vector3(x, 0.017 + 0.06 * (1 - r), 0.07 * (1 - r)),
      })),
    ),
    ...[0, 0.25, 0.5, 0.75, 1].map((eat) => ({ eat, look: 1, target: new T.Vector3(0.485, -0.013, 0) })),
  ]
  let count = 0
  const bad = []
  for (const { k, mesh, animate } of diners()) {
    const samples = profiles.slice()
    for (let tick = 0; tick <= 80; tick++) {
      const t = tick / 80
      const target = new T.Vector3(0.085 + 0.4 * t, 0.017 + 0.137 * Math.sin(t * Math.PI) - 0.03 * t, 0)
      samples.push({ reach: 1, look: 1, grip: 1, target })
      if (k === 5) {
        const sec = 1 - t,
          second = secondServing(sec)
        assert(
          Math.hypot(1.31 * sec - second.z, Math.max(0, second.x - 0.15), second.y) > 0.17,
          'serving in path',
        )
        samples.push({ reach: t, grip: Math.max(0, (t - 0.9) * 10), look: 1, second })
      }
    }
    for (const [j, pose] of samples.entries()) {
      animate(pose)
      const { position } = mesh.geometry.attributes
      const collisions = new Set()
      for (let i = 0; i < position.count; i++) {
        const { x, y, z } = mesh.localToWorld(mesh.getVertexPosition(i, v))
        if (!Number.isFinite(x + y + z)) throw Error('invalid skinning')
        if (x > 0.269 && x < 0.59 && y < -0.03 && y > -0.08) collisions.add('table')
        if (x >= 0.236 && x <= 0.269 && y < 0.022 && y > -0.06) collisions.add('rail')
        if (x < 0.236 && y < 0) collisions.add('belt')
      }
      if (collisions.size) bad.push([k, j, [...collisions].join(',')])
      count++
    }
  }
  console.log({ count, collisions: bad.length, samples: bad.slice(0, 10) })
  assert.equal(bad.length, 0)
})
