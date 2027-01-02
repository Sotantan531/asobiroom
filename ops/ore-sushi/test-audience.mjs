// Run the real gallery rig and its arm / leg constraints without WebGL.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from '../../billiards/vendor/three.module.min.js'
import { createAudience } from '../../ore-sushi/audience.js'
import { cameraLight, souvenir, spectatorModel } from '../../ore-sushi/souvenirs.js'
import { clamp, LENGTH, mod, roundFor, seats, track } from '../../ore-sushi/rules.js'

const v = new T.Vector3(),
  a = new T.Vector3(),
  b = new T.Vector3()
const transform = new T.Matrix4()
function audience() {
  const root = new T.Group()
  const { update, spectate } = createAudience(root, track, LENGTH, seats)
  function frame(run, time = 0, view = null, low = false, reduced = false) {
    // Same range as scene.guests. Stress the full set of empty seats
    // without requiring that a particular attack draw leaves one empty.
    if (run)
      for (const seat of seats) {
        const ahead = mod(seat.d - run.distance + 1, LENGTH) - 1
        if (ahead >= -0.85 && ahead <= 5.5) spectate(seat, run, ahead)
      }
    const load = T.TextureLoader.prototype.load
    T.TextureLoader.prototype.load = () => new T.Texture()
    try {
      const course = run && mod(run.distance, LENGTH)
      update(run, time, view, low, reduced, run?.round.boss && course > 12 && course < 18 ? 1 : 0)
    } finally {
      T.TextureLoader.prototype.load = load
    }
    root.updateMatrixWorld(true)
    return root.children.filter((o) => o.visible)
  }
  return { root, frame, spectate }
}

function at(number, d = 0, seed = 13) {
  const laps = number - 1
  return {
    laps,
    seed,
    distance: laps * LENGTH + d,
    ticks: 1000,
    x: 0,
    round: roundFor(laps, seed),
    nextRound: roundFor(laps + 1, seed),
  }
}
test('combined distant meshes and instanced accessories retain valid, finite triangles', () => {
  const styles = [0, 1, 2, 4, 6, 7].flatMap((style) => {
    const near = spectatorModel(style),
      far = spectatorModel(style, true)
    assert(far.index.count < near.index.count * 0.64)
    assert.equal(near.attributes.position, far.attributes.position)
    return [near, far]
  })
  const objects = ['phone', 'invasion', 'sale', 'party', 'cats'].map(souvenir)
  for (const g of [...styles, ...objects, cameraLight()]) {
    const { position, skinIndex, skinWeight } = g.attributes
    const index = g.index.array
    assert(index.every((i) => i < position.count))
    for (const attribute of Object.values(g.attributes)) {
      assert.equal(attribute.count, position.count)
      assert(attribute.array.every(Number.isFinite))
    }
    if (skinIndex) {
      assert(index.length / 3 < 4500)
      assert(skinIndex.array.every((n) => n < 45))
      const w = skinWeight.array
      for (let i = 0; i < w.length; i += 4) assert(Math.abs(w[i] + w[i + 1] + w[i + 2] + w[i + 3] - 1) < 1e-6)
    }
    for (let i = 0; i < index.length; i += 3) {
      v.fromBufferAttribute(position, index[i])
      a.fromBufferAttribute(position, index[i + 1])
      b.fromBufferAttribute(position, index[i + 2])
      assert(a.sub(v).cross(b.sub(v)).lengthSq() > 1e-16)
    }
  }
})

test('growing audience, filming and kitchen staff reset for the title, first lap and classic replays', () => {
  const { root, frame } = audience()
  assert(!frame(null).length)
  assert(!frame(at(1)).length)
  assert.equal(root.children.length, 0)
  const people = (n) => frame(at(n)).filter((o) => o.isSkinnedMesh).length
  assert(people(2) > 0)
  assert(people(5) > people(2))
  assert(people(10) > people(5))
  assert(people(20) > people(10))
  assert(!frame(at(6)).some((o) => o.name === 'phone'))
  const film = frame(at(7))
  assert(film.some((o) => o.name === 'LED'))
  assert.equal(film.filter((o) => o.name === '撮影').length, film.find((o) => o.name === 'phone').count)
  for (const [low, quiet] of [
    [true, false],
    [false, true],
  ]) {
    const subdued = frame(at(7), 0, null, low, quiet)
    assert(subdued.some((o) => o.name === 'phone'))
    assert(!subdued.some((o) => o.name === 'LED'))
  }
  assert(frame(at(8, 7)).some((o) => o.name === '応援の店員'))
  assert(!frame(at(24), 0, { intersectsSphere: () => false }).length)
  assert(!frame({ ...at(24), classic: true }).length)
  assert(!frame(null).length)
  assert(!frame(at(1)).length)
})

test('spectators across the seam keep the same hats, phones and stance during the transition', () => {
  const { frame, spectate } = audience()
  const d = 1e-5
  const before = at(6, LENGTH - d)
  assert(spectate(seats[1], before, seats[1].d + d))
  frame(null)
  function snapshot(run) {
    return frame(run, 12).map((o) =>
      o.isSkinnedMesh
        ? [o.name, ...o.position.toArray(), ...o.skeleton.bones[38].quaternion.toArray()]
        : [o.name, o.count],
    )
  }
  const first = snapshot(at(10, LENGTH - d))
  const second = snapshot(at(11, d))
  assert.equal(first.length, second.length)
  for (const [i, row] of first.entries()) {
    assert.equal(row[0], second[i][0])
    for (let k = 1; k < row.length; k++) assert(Math.abs(row[k] - second[i][k]) < 0.001)
  }
})

function lane(p) {
  return Math.abs(Math.hypot(p.x - 2, p.z - clamp(p.z, -6, 0)) - 2)
}
test('skinned spectators and props stay off the belt, hold the phone and keep both soles planted', () => {
  const { root, frame } = audience()
  const accessories = new Set()
  let peak = 0
  for (let i = 0; i < 36; i++) {
    const run = at(20 + (i % 12), (LENGTH * i) / 36)
    run.x = 0.15 * Math.sin(4 * i)
    if (i % 3 === 1) run.perfectAt = run.ticks - 35
    if (i % 7 === 0) run.caught = true
    const visible = frame(run, i * 0.34)
    const phone = visible.find((o) => o.name === 'phone')
    let id = 0
    for (const actor of visible) {
      const { geometry: g, skeleton, name } = actor
      const position = g.attributes.position
      if (actor.isInstancedMesh) {
        accessories.add(name)
        assert(actor.count > 0 && actor.count <= actor.instanceMatrix.count)
        for (let j = 0; j < actor.count; j++) {
          actor.getMatrixAt(j, transform)
          for (let k = 0; k < position.count; k++) {
            v.fromBufferAttribute(position, k).applyMatrix4(transform)
            assert(lane(v) > 0.27)
          }
        }
        continue
      }
      skeleton.update()
      if (name === '撮影') {
        phone.getMatrixAt(id++, transform)
        transform.invert()
        for (const [j, s] of [
          [4, -1],
          [22, 1],
        ]) {
          v.setFromMatrixPosition(skeleton.bones[j].matrixWorld).applyMatrix4(transform)
          assert(v.distanceTo(a.set(0.164 * s, -0.009, -0.078)) < 0.001)
          const finger = skeleton.bones[j + 3],
            thumb = skeleton.bones[j + 15]
          // Fingers and thumbs on opposite faces of the case.
          assert(v.setFromMatrixPosition(finger.matrixWorld).applyMatrix4(transform).z > 0.007)
          assert(v.setFromMatrixPosition(thumb.matrixWorld).applyMatrix4(transform).z < -0.007)
        }
      }
      let left = Infinity,
        right = Infinity
      for (let k = 0; k < position.count; k++) {
        actor.getVertexPosition(k, v).applyMatrix4(actor.matrixWorld)
        const offset = lane(v)
        assert(offset > 0.27)
        assert(offset > 0.59 || v.y > -0.03 || v.y < -0.071)
        const bone = g.attributes.skinIndex.getX(k)
        if (bone === 41) left = Math.min(left, v.y)
        if (bone === 44) right = Math.min(right, v.y)
      }
      for (const y of [left, right]) assert(Math.abs(y + 0.7295) < 0.0001)
    }
    assert.equal(id, phone?.count || 0)
    peak = Math.max(peak, visible.filter((o) => o.isSkinnedMesh).length)
  }
  assert.deepEqual([...accessories].sort(), ['LED', 'cats', 'invasion', 'party', 'phone', 'sale'])
  assert.equal(root.children.length, peak + accessories.size)
  for (let i = 0; i < 36; i++) frame(at(20 + (i % 12), (LENGTH * i) / 36), i * 0.34)
  assert.equal(root.children.length, peak + accessories.size)
})
