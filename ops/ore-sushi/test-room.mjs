// Run with node --test ops/ore-sushi/test-room.mjs. No network or GPU.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from '../../billiards/vendor/three.module.min.js'
import { createRoom } from '../../ore-sushi/room.js'
import { LENGTH, seats, track } from '../../ore-sushi/rules.js'

const room = createRoom(track, LENGTH, seats, {
  load(url) {
    const art = readFileSync(new URL(url))
    assert.equal(art.toString('ascii', 8, 12), 'WEBP')
    return new T.Texture()
  },
})
room.root.updateMatrixWorld(true)
const surfaces = []
room.root.traverse((mesh) => {
  if (mesh.isMesh && !mesh.material.transparent) surfaces.push(mesh)
})

test('every visible room face has finite indexed geometry and valid texture coordinates', () => {
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  for (const mesh of surfaces) {
    const { attributes, index } = mesh.geometry
    for (const attribute of Object.values(attributes)) {
      assert.equal(attribute.count, attributes.position.count)
      assert(attribute.array.every(Number.isFinite))
    }
    for (const key of mesh.material.lightMap ? ['uv', 'uv1'] : ['uv']) {
      assert(attributes[key].array.every((x) => x >= 0 && x <= 1))
    }
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(attributes.position, index.array[i])
      b.fromBufferAttribute(attributes.position, index.array[i + 1])
      c.fromBufferAttribute(attributes.position, index.array[i + 2])
      assert(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-16)
    }
  }
})

test('the full plate footprint at each seat lies on the worktop, including the bends', () => {
  const ray = new T.Raycaster()
  ray.ray.direction.set(0, -1, 0)
  for (const { d, side } of seats) {
    for (const x of [0.316, 0.4, 0.484]) {
      const p = track(d, side * x)
      ray.ray.origin.set(p.x, 0.25, p.z)
      const [hit] = ray.intersectObjects(surfaces, false)
      assert(hit)
      assert(Math.abs(hit.point.y + 0.03) < 0.00001)
    }
  }
})

test('tightly culled sections keep in-frame vertices and restore every original index', () => {
  const original = surfaces.map((o) => o.geometry.index.array.slice())
  // Radial caps may include duplicate seam vertices outside the index.
  const referenced = original.map((array, i) => {
    const mask = new Uint8Array(surfaces[i].geometry.attributes.position.count)
    for (const index of array) mask[index] = 1
    return mask
  })
  const rig = new T.Group(),
    camera = new T.PerspectiveCamera(58, 0.5625, 0.01, 18)
  const point = new T.Vector3(),
    projection = new T.Matrix4(),
    view = new T.Matrix4()
  rig.add(camera)
  let peak = 0
  for (let i = 0; i < 80; i++) {
    const d = (i * LENGTH) / 40,
      p = track(d)
    rig.position.set(p.x, 0, p.z)
    rig.rotation.y = p.yaw
    camera.position.set(0.13 * Math.sin(i), 0.266, 0.495)
    camera.rotation.set(-0.25, i % 8 ? 0 : 1, 0, 'YXZ')
    camera.aspect = i < 40 ? 0.5625 : 1.8
    camera.updateProjectionMatrix()
    room.update(d, i, camera)
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    let count = 0
    for (const [id, { geometry, visible, matrixWorld }] of surfaces.entries()) {
      const n = visible ? Math.min(geometry.index.count, geometry.drawRange.count) : 0
      count += n
      if (n === geometry.index.count) continue
      const used = new Uint8Array(geometry.attributes.position.count)
      for (let j = 0; j < n; j++) used[geometry.index.array[j]] = 1
      projection.multiplyMatrices(view, matrixWorld)
      for (let j = 0; j < used.length; j++) {
        if (used[j] || !referenced[id][j]) continue
        point.fromBufferAttribute(geometry.attributes.position, j).applyMatrix4(projection)
        assert(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) >= 1)
      }
    }
    assert(count > 0)
    peak = Math.max(count, peak)
  }
  assert(peak < original.reduce((sum, arr) => sum + arr.length, 0))
  room.update(0, 0)
  for (let i = 0; i < surfaces.length; i++) {
    assert(surfaces[i].visible)
    assert.deepEqual(surfaces[i].geometry.index.array, original[i])
  }
})

test('room surfaces recover if the lightmap or print atlas cannot be fetched', () => {
  const rejects = []
  const fallback = createRoom(track, LENGTH, seats, {
    load(url, onLoad, onProgress, onError) {
      rejects.push(onError)
      return new T.Texture()
    },
  })
  assert.equal(rejects.length, 2)
  for (const reject of rejects) reject()
  fallback.root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.material.transparent) return
    assert.equal(mesh.material.map, null)
    assert.equal(mesh.material.lightMap, null)
    assert.equal(mesh.material.color.getHex(), 0xffffff)
  })
})

test('both rails and the belt stay closed and cover the same view across bends and the lap seam', async (t) => {
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    delete globalThis.document
  })
  const { makeBelt } = await import('../../ore-sushi/belt.js')
  const stage = new T.Scene()
  const move = makeBelt(stage)
  assert.equal(stage.children.length, 3)
  for (const [i, piece] of stage.children.entries()) {
    const g = piece.geometry,
      cols = i ? 17 : 2
    const rows = g.attributes.position.count / cols - 1
    const stride = (cols - 1) * 6
    const slices = []
    assert(g.index.count / 2 / stride < rows * 0.7)
    for (let j = 0; j < g.index.count / 2; j += stride) {
      const a = g.index.getX(j) / cols,
        b = (g.index.getX(j + 2) - 1) / cols
      assert.equal(a, slices.at(-1)?.[1] || 0)
      assert(Number.isInteger(b) && b > a && b <= rows)
      if (b - a > 1) {
        for (let col = 0; col < cols; col++)
          for (const key of ['position', 'uv', 'normal']) {
            const attr = g.attributes[key]
            const u = new T.Vector3().fromBufferAttribute(attr, a * cols + col)
            const v = new T.Vector3().fromBufferAttribute(attr, b * cols + col)
            for (let k = a + 1; k < b; k++) {
              const test = new T.Vector3().fromBufferAttribute(attr, k * cols + col)
              const point = u.clone().lerp(v, (k - a) / (b - a))
              for (let dim = 0; dim < attr.itemSize; dim++)
                assert(Math.abs(test.getComponent(dim) - point.getComponent(dim)) < 0.00002, key)
            }
          }
      }
      slices.push([a, b])
    }
    assert.equal(slices.at(-1)[1], rows)
    for (let n = -10; n <= rows * 4 + 5; n++) {
      const d = 1 + (LENGTH * n) / (4 * rows)
      move(d)
      const start = g.drawRange.start / stride
      const last = start + g.drawRange.count / stride - 1
      assert(Number.isInteger(start) && Number.isInteger(last))
      const from = (n / 4 + rows) % rows
      const to = slices[last % slices.length][1] + (last >= slices.length ? rows : 0)
      assert(slices[start][0] <= from + 0.001 && to >= from + (10.8 * rows) / LENGTH)
      assert((last + 1) * stride <= g.index.count)
    }
  }
})
