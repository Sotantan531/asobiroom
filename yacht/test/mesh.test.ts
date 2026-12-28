import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { movingDie } from '../src/motion.ts'
import { Studio } from '../src/studio.ts'
import { SPEC, upward } from '../src/dimensions.ts'

test('exported die is closed, oriented, normalised and centred on its collider', async () => {
  const file = await readFile(new URL('../models/ivory.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '')
  const mesh = scene.children[0] as T.Mesh
  const full = mesh.geometry
  const moving = movingDie(full)
  assert(moving.getIndex()!.count < full.getIndex()!.count * 0.5)
  for (const [key, attribute] of Object.entries(full.attributes))
    assert.equal(moving.getAttribute(key), attribute)
  checkMesh(full)
  checkMesh(moving)
})

function checkMesh(g: T.BufferGeometry) {
  const pos = g.getAttribute('position'),
    norm = g.getAttribute('normal')
  const color = g.getAttribute('color'),
    faces = g.getIndex()!.array
  const edges = new Set<number>()
  let red = 0,
    ink = 0
  g.computeBoundingBox()
  for (let axis = 0; axis < 3; axis++) {
    assert(Math.abs(g.boundingBox!.max.getComponent(axis) - SPEC.half) < 1e-8)
    assert(Math.abs(g.boundingBox!.min.getComponent(axis) + SPEC.half) < 1e-8)
  }
  const n = new T.Vector3()
  const used = new Set(faces)
  for (const i of used) {
    assert(Math.abs(n.fromBufferAttribute(norm, i).length() - 1) < 0.0001)
    if (color.getY(i) < 0.02 && color.getX(i) > 0.2) {
      assert(pos.getY(i) > 0.0093)
      red++
    } else if (color.getX(i) < 0.02) ink++
  }
  assert(red > 0 && ink === red * 20)
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  for (let i = 0; i < faces.length; i += 3) {
    a.fromBufferAttribute(pos, faces[i])
    b.fromBufferAttribute(pos, faces[i + 1])
    c.fromBufferAttribute(pos, faces[i + 2])
    n.fromBufferAttribute(norm, faces[i])
    assert(b.sub(a).cross(c.sub(a)).dot(n) > 1e-12)
    for (let j = 0; j < 3; j++) {
      const key = faces[i + j] * pos.count + faces[i + ((j + 1) % 3)]
      assert(!edges.has(key))
      edges.add(key)
    }
  }
  for (const k of edges) assert(edges.has((k % pos.count) * pos.count + Math.floor(k / pos.count)))
  assert.equal(used.size - edges.size / 2 + faces.length / 3, 2)
}

test('interrupting keeps and releasing after a reroll leaves no overlaps or changed faces', () => {
  const dice = Array.from({ length: 5 }, () => new T.Object3D())
  const s = Object.assign(Object.create(Studio.prototype), {
    dice,
    mode: 'play',
    cup: new T.Group(),
    clock: 0,
    web: {},
  })
  const values = [2, 5, 6, 4, 3]
  s.reset(values, [true, true, false, false, false])
  // Two holds whose former locations were both occupied by subsequent rolls.
  s.home[0].position = s.home[1].position = { ...s.home[2].position }
  s.keep(0, false)
  s.keep(1, false)
  for (let i = 0; i < 60; i++) {
    s.clock += 35
    s.keep(3, i % 2 === 0)
    s.animateKeeps(s.clock)
    for (const d of dice) assert(d.position.y <= 0.0521)
  }
  s.animateKeeps(s.clock + 400)
  dice.forEach((d, i) => {
    assert.equal(upward(d.quaternion).face, values[i])
    assert(Math.abs(d.position.y - SPEC.half) < 1e-7)
    for (let j = 0; j < i; j++) assert(d.position.distanceTo(dice[j].position) > 0.02)
  })
})
