// node --test ops/ore-sushi/test-food.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from '../../billiards/vendor/three.module.min.js'
import { R, dishes } from '../../ore-sushi/rules.js'

// Audit the actual meshes in Node. Image decoding / shader compilation are
// covered by browser checks. Here only replace the DOM-dependent decoder.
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
    if (dr > 1e-7) profile.push([r, positions.getY(i)])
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

function audit(index, low) {
  const { root, plate, sushi } = createDish(index, low)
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
        if (index === 4 && mesh.isInstancedMesh) {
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
for (const [index, [name]] of dishes.entries()) {
  for (const low of [false, true]) test(name + (low ? ' · obstacle' : ' · hero'), () => audit(index, low))
}
