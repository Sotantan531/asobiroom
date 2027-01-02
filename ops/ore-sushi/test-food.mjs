// node --test ops/ore-sushi/test-food.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from '../../billiards/vendor/three.module.min.js'
import { R, dishes, riceTypes, plateTypes } from '../../ore-sushi/rules.js'

// Cosmetic indices are distinct from the six physical presets of each part.
const cuts = [...dishes.map(([name]) => name), '炙りサーモン', '幻の大トロ']
const blends = riceTypes.length + 2
const glazes = plateTypes.length + 3

// Audit the actual meshes in Node. Image decoding / shader compilation are
// covered by browser checks. Replace the DOM-dependent decoder on import.
const load = T.TextureLoader.prototype.load
T.TextureLoader.prototype.load = (url) => {
  const bytes = readFileSync(new URL(url))
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
  return new T.Texture()
}
const { createDish } = await import('../../ore-sushi/food.js').finally(() => {
  T.TextureLoader.prototype.load = load
})

function topology({ index, attributes }) {
  const { position, normal, uv, color } = attributes
  for (const attr of [position, normal, uv, color]) {
    assert.equal(attr.count, position.count)
    assert(attr.array.every(Number.isFinite))
  }
  assert(uv.array.every((x) => x >= 0 && x <= 1))
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  const face = new T.Vector3(),
    outward = new T.Vector3()
  let volume = 0
  for (let i = 0; i < index.count; i += 3) {
    const i0 = index.getX(i),
      i1 = index.getX(i + 1),
      i2 = index.getX(i + 2)
    a.fromBufferAttribute(position, i0)
    b.fromBufferAttribute(position, i1)
    c.fromBufferAttribute(position, i2)
    volume += a.dot(face.crossVectors(b, c)) / 6
    face.crossVectors(b.sub(a), c.sub(a))
    assert(face.length() > 1e-14, 'collapsed triangle')
    outward
      .fromBufferAttribute(normal, i0)
      .add(b.fromBufferAttribute(normal, i1))
      .add(c.fromBufferAttribute(normal, i2))
    assert(face.dot(outward) > 0, 'inconsistent winding')
  }
  assert(volume > 0, 'inward facing surface')
}

function plateSurface(plate) {
  const positions = plate.geometry.getAttribute('position')
  const profile = [[0, 0.008]]
  let rim = 0
  for (let i = 0; i < positions.count; i++) {
    const r = Math.hypot(positions.getX(i), positions.getZ(i))
    const dr = r - profile.at(-1)[0]
    if (dr < -1e-7) break // reached the underside
    // Use the highest fluted point on each ring as the clearance bound.
    if (dr > 1e-7) profile.push([r, positions.getY(i)])
    else profile.at(-1)[1] = Math.max(profile.at(-1)[1], positions.getY(i))
    rim = Math.max(rim, positions.getY(i))
  }
  assert(Math.abs(profile.at(-1)[0] - R) < 1e-6, 'collision radius disagrees with rim')
  assert(Math.abs(rim - 0.017) < 0.00025, 'finger target above or below rim')
  return (r) => {
    for (let i = 1; i < profile.length; i++) {
      const [r0, h0] = profile[i - 1],
        [r1, h1] = profile[i]
      if (r < r1) return h0 + ((h1 - h0) * (r - r0)) / (r1 - r0)
    }
    assert.fail('food outside plate')
  }
}

function audit(index, low, pattern = null) {
  const { root, plate, sushi, customize, separate } = createDish(index, low)
  if (pattern !== null) {
    customize(2, pattern)
    separate(0.039)
    separate(0)
  }
  root.updateMatrixWorld()
  const surface = plateSurface(plate)
  const p = new T.Vector3(),
    m = new T.Matrix4()
  const inverse = sushi.matrixWorld.clone().invert()
  const direction = new T.Vector3(),
    ray = new T.Raycaster()
  const ribbon = index === 2 && sushi.children.at(-1)
  let clearance = Infinity,
    triangles = 0
  root.traverse((mesh) => {
    if (!mesh.isMesh) return
    const { geometry } = mesh
    const count = mesh.isInstancedMesh ? mesh.count : 1
    topology(geometry)
    triangles += (count * geometry.index.count) / 3
    if (mesh === plate) return
    for (let i = 0; i < count; i++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(i, m)
      else m.identity()
      m.premultiply(mesh.matrixWorld)
      for (let j = 0; j < geometry.attributes.position.count; j++) {
        p.fromBufferAttribute(geometry.attributes.position, j).applyMatrix4(m)
        clearance = Math.min(clearance, p.y - surface(Math.hypot(p.x, p.z)))
        if (ribbon && mesh !== ribbon) {
          // Rice and omelette must stay under the nori, even near its lower fold.
          const local = direction.copy(p).applyMatrix4(inverse)
          if (Math.abs(local.z) < 0.008 && local.y > 0.00035) {
            direction.set(local.x, local.y - 0.024, 0)
            if (direction.length() > 0.016) {
              direction.transformDirection(sushi.matrixWorld)
              ray.set(p.addScaledVector(direction, 0.04), direction.negate())
              const hit = ray.intersectObject(ribbon, false)[0]
              assert(hit && hit.distance < 0.04001, 'food piercing egg ribbon')
            }
          }
        }
        if (index === 4 && mesh.isInstancedMesh && mesh.name !== 'kernels') {
          p.applyMatrix4(inverse)
          if (p.y < 0.039) {
            const envelope = (Math.abs(p.x) / 0.024) ** (2 / 0.71) + (Math.abs(p.z) / 0.036) ** (2 / 0.71)
            assert(envelope < 1, 'roe outside nori below rim')
          }
        }
      }
    }
  })
  assert(clearance >= -1e-6 && clearance < 0.0005, 'food contact with plate')
  assert(triangles <= (low ? 2500 : 40000), 'dish exceeds mobile triangle budget')
  const copy = createDish(index, low)
  if (pattern !== null) copy.customize(2, pattern)
  assert.equal(plate.geometry, copy.plate.geometry)
  assert.notEqual(sushi.position, copy.sushi.position)
  if (!low) {
    sushi.position.y += 0.05
    plate.onBeforeRender()
    copy.plate.onBeforeRender()
    assert.equal(plate.morphTargetInfluences[0], 1, 'contact shadow left on empty plate')
    assert.equal(copy.plate.morphTargetInfluences[0], 0)
  }
}
for (const [index, name] of cuts.entries()) {
  for (const low of [false, true]) test(name + (low ? ' · obstacle' : ' · hero'), () => audit(index, low))
}
test('reassembling the omelette and the gunkan preserves rim size, food contact and gameplay budget', () => {
  audit(2, false, 0)
  audit(4, false, 0)
})
function mockCanvas(t) {
  // Ignore paint commands in this geometry/resource check. The atlas build
  // (parts.py --prizes) compiles the shaders and draws the real glazes.
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    delete globalThis.document
  })
}
test('every food clears the tallest cut-glass facets when reassembled', (t) => {
  mockCanvas(t)
  for (const index of cuts.keys()) audit(index, false, 8)
})
test('every topping can take every rice and plate, then return to stock without affecting other orders', (t) => {
  mockCanvas(t)
  const forms = new Set(),
    finishes = new Set()
  for (const index of cuts.keys()) {
    const a = createDish(index),
      b = createDish(index)
    for (const dish of [a, b]) dish.customize(0, 0)
    const kernels = a.sushi.getObjectByName('kernels')
    const original = b.sushi.getObjectByName('kernels')
    const colours = new Set()
    const parts = a.sushi.children.map((piece) => piece.position.y)
    for (let rice = 0; rice < blends; rice++) {
      for (let plate = 0; plate < glazes; plate++) {
        a.customize(rice, plate)
        const { geometry, material } = a.plate
        if (!forms.has(geometry)) {
          topology(geometry)
          plateSurface(a.plate)
          assert.equal(geometry.index.count, b.plate.geometry.index.count, 'unexpected extra plate faces')
          forms.add(geometry)
        }
        finishes.add(material)
        assert.equal(material === b.plate.material, plate === 0)
        assert.equal(geometry === b.plate.geometry, plate < plateTypes.length)
        assert.equal(a.plate.morphTargetInfluences.length, 1)
        a.sushi.visible = false
        a.plate.onBeforeRender()
        assert.equal(a.plate.morphTargetInfluences[0], 1, 'shadow left on empty plate')
        a.sushi.visible = true
        a.plate.onBeforeRender()
        assert.equal(a.plate.morphTargetInfluences[0], 0)
      }
      colours.add(JSON.stringify(kernels.instanceColor.array.slice(0, 147)))
      assert(kernels.instanceColor.array.every(Number.isFinite))
      a.separate(0.039)
      if (index >= 6) {
        const [, , cut, garnish] = a.sushi.children
        assert.equal(cut.position.y, 0.039)
        assert.equal(garnish.position.y, cut.position.y)
      }
      assert(kernels.count > 343 && kernels.count <= kernels.instanceColor.count)
      assert.equal(original.count, index === 4 ? 49 : 343)
      if (rice !== 0) assert.notEqual(kernels.material, original.material)
      a.separate(0)
      assert.equal(kernels.count, original.count)
      assert.deepEqual(
        a.sushi.children.map((piece) => piece.position.y),
        parts,
      )
    }
    assert.equal(colours.size, blends)
    a.customize(0, 0)
    assert.equal(a.plate.geometry, b.plate.geometry)
    assert.equal(a.plate.material, b.plate.material)
    assert.equal(kernels.instanceColor, original.instanceColor)
    assert.equal(kernels.material, original.material)
    assert.equal(a.sushi.children.length, b.sushi.children.length)
  }
  assert.equal(forms.size, 3 * 4, '3 contact footprints × 4 reliefs, shared between orders')
  assert.equal(finishes.size, glazes)
})

test('low-resolution gameplay preserves every kernel and all prize colours, then restores the photo mesh', (t) => {
  mockCanvas(t)
  for (const [index] of cuts.entries()) {
    const dish = createDish(index)
    dish.customize(6, 7)
    const kernels = dish.sushi.getObjectByName('kernels')
    const { geometry, count, instanceMatrix, instanceColor } = kernels
    dish.compactRice(true)
    assert(kernels.geometry.index.count < geometry.index.count / 2)
    topology(kernels.geometry)
    assert.equal(kernels.count, count)
    assert.equal(kernels.instanceMatrix, instanceMatrix)
    assert.equal(kernels.instanceColor, instanceColor)
    dish.compactRice(false)
    assert.equal(kernels.geometry, geometry)
  }
})
