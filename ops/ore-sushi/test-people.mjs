// Run the real IK and transform the vertices of the skinned mesh on the CPU.
// The substitution only avoids loading an image outside the browser.
import * as T from '../../billiards/vendor/three.module.min.js'
import { createPerson, secondServing } from '../../ore-sushi/people.js'
import { faceModel } from '../../ore-sushi/guest-faces.js'
import { bodyModel, fingers } from '../../ore-sushi/guest-skin.js'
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
  '宇宙人',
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
test('eight diners and the visitor close their mouths after the bite and return to neutral when reused', () => {
  for (let style = 0; style < kinds.length; style++) {
    const g = faceModel(style, true)
    for (const mesh of [g, faceModel(style, false)]) {
      const n = mesh.attributes.position.count
      assert(mesh.index && mesh.index.count % 3 === 0 && mesh.index.array.every((i) => i < n))
      for (const attr of Object.values(mesh.attributes)) {
        assert.equal(attr.count, n)
        assert(attr.array.every(Number.isFinite))
      }
    }
    const { position } = g.attributes
    const morphs = g.morphAttributes.position
    assert.equal(morphs.length, 3)
    for (const attr of morphs) {
      assert.equal(attr.count, position.count)
      assert(attr.array.every(Number.isFinite))
    }
    // The smile raises both lip corners by millimetres, not centimetres.
    const grin = morphs[2]
    const lifts = [0, 0]
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      if (Math.abs(position.getY(i) + 0.064) > 0.008 || position.getZ(i) < 0.06 || Math.abs(x) > 0.04)
        continue
      const side = Number(x > 0)
      lifts[side] = Math.max(lifts[side], grin.getY(i))
    }
    assert(lifts.every((mm) => mm > 0.003 && mm < 0.009))
  }
  for (const { animate, person } of diners()) {
    const head = person.mouth.parent
    animate({ eat: 0.7, look: 1 })
    assert(head.morphTargetInfluences[0] > 0.95)
    animate({ eat: 1, look: 1 })
    assert.equal(head.morphTargetInfluences[0], 0)
    assert(head.morphTargetInfluences[1] >= 0.95 && head.morphTargetInfluences[2] > 0.99)
    animate({ far: true })
    animate({ look: 1 })
    assert.equal(head.morphTargetInfluences[2], 0)
  }
})
test('finger lengths vary by digit and the phalanges shorten towards the tip', () => {
  const lengths = fingers.slice(0, 4).map(([, , , proximal, middle, distal, radius]) => {
    assert(proximal > middle && middle > distal)
    const length = proximal + middle + distal
    assert(length / (2 * radius) > 3.5)
    return length
  })
  const [index, middle, ring, pinky] = lengths
  assert(middle > index && middle > ring && pinky < Math.min(index, ring))
})
test('five articulated pads share a continuous, unpatterned skin with the palm at every level of detail', () => {
  for (let style = 0; style < kinds.length; style++) {
    for (const [close, far] of [
      [true, false],
      [false, false],
      [false, true],
    ]) {
      const g = bodyModel(style, close, far)
      const { skinIndex, skinWeight, normal, position, uv } = g.attributes
      const indices = g.index.array
      for (const wrist of [4, 22]) {
        // Hand vertices are bound to adjacent joints, from the wrist outwards.
        const joints = new Set()
        const edges = new Map()
        for (let i = 0; i < indices.length; i++) {
          const a = indices[i]
          const joint = skinIndex.getY(a)
          if (joint < wrist || joint > wrist + 15) continue
          const parent = skinIndex.getX(a)
          if (parent >= wrist && skinWeight.getX(a) > 0) joints.add(parent)
          if (skinWeight.getY(a) > 0) joints.add(joint)
          // For each vertex of a closed surface, a neighbour must occur
          // exactly once in each direction. Check across the cuff too.
          const tri = i - (i % 3)
          for (const offset of [1, 2]) {
            const b = indices[tri + ((i + offset) % 3)]
            const key = a * position.count + b
            const mask = edges.get(key) ?? 0
            assert.equal(mask & offset, 0)
            edges.set(key, mask | offset)
          }
        }
        assert.equal(joints.size, 16)
        for (const mask of edges.values()) assert.equal(mask, 3)
        for (let i = 0; i < position.count; i++) {
          const joint = skinIndex.getY(i)
          if (joint < wrist || joint > wrist + 15) continue
          assert(v.fromBufferAttribute(normal, i).length() > 0.99)
          // The centre of the atlas's plain strip, even at the fingertips.
          assert.equal(uv.getX(i), Math.fround(16 / 352))
          assert.equal(uv.getY(i), 0.5)
        }
      }
    }
  }
})
test('the thumb and index pads meet the rim and clear the belt', () => {
  let cases = 0,
    index = 0,
    thumb = 0,
    clearance = 1
  for (const { k, mesh, animate } of diners()) {
    const targets = []
    for (const x of [0.085, 0.19, 0.04, 0, -0.001, -0.023, 0.235, 0.485, 0.295]) {
      for (const z of [0, 0.098, -0.098]) {
        // A second pinch is possible for both the student and greedy diners.
        if (z !== 0 && (![0, 1, 2, 4, 7].includes(k) || x > 0.235)) continue
        targets.push([x, z, 2])
      }
    }
    // Outer limits of a shuffled reach in the seat's frame, including
    // curvature. Children only reach once. Only the student can be 23 cm
    // off-centre, and only adult diners perform a full cross-lane chase.
    const extremes = [
      [0, 0.076],
      [0.02, 0.136],
    ]
    if ([0, 1, 2, 4, 7].includes(k)) extremes.push([-0.031, 0.076], [-0.031, 0.175])
    if (k === 0) extremes.push([0.006, 0.235])
    for (const [x, z] of extremes) {
      for (const time of [0, 1.5, 2, 3, 4, 5, 7, 8, 10]) targets.push([x, z, time], [x, -z, time])
    }
    // A single grasp follows the dish to the top of a shrimp jump.
    for (const y of [0.066, 0.207, 0.312, 0.334])
      for (const x of [0.01, 0.085, 0.235]) for (const z of [-0.136, 0, 0.136]) targets.push([x, z, 2, y])
    for (const [x, z, time, air] of targets) {
      const y = air ?? (x === 0.485 ? -0.013 : x === 0.295 ? 0.136 : 0.017)
      animate({ time, target: new T.Vector3(x, y, z), reach: 1, grip: 1, look: 1 })
      const { skinIndex, position } = mesh.geometry.attributes
      let a = 1,
        b = 1
      for (let j = 0; j < position.count; j++) {
        const i = skinIndex.getX(j),
          h = skinIndex.getY(j)
        const bone = i >= 7 && i < 20 && i % 3 === 1 ? i : h < 20 && h >= 7 && h % 3 === 1 ? h : 0
        if (!bone) continue
        mesh.localToWorld(mesh.getVertexPosition(j, v))
        const radial = Math.hypot(v.x - x + 0.085, v.z - z) - 0.085
        const d = Math.hypot(radial, v.y - y)
        // A fat fingertip can touch the rim while also passing through it.
        // The thumb rests on top and the other pads wrap around the outside.
        if (bone === 19) assert(v.y >= y - 0.001)
        else if (v.y <= y) assert(radial >= -0.001)
        if (bone === 7) a = Math.min(a, d)
        if (bone === 19) b = Math.min(b, d)
        if (y === 0.017) clearance = Math.min(clearance, v.y)
      }
      index = Math.max(a, index)
      thumb = Math.max(b, thumb)
      assert(a < 0.002 && b < 0.002, JSON.stringify({ k, x, y, z, time, a, b }))
      cases++
    }
  }
  console.log({ cases, index, thumb, clearance })
  assert(index < 0.002 && thumb < 0.002 && clearance > 0.001)
})
test('the chopsticks stay between opposing pads from the table to the mouth', () => {
  const intoGrip = new T.Matrix4()
  for (const { person, mesh, animate } of diners()) {
    for (const eat of [0.18, 0.24, 0.42, 0.57, 0.72, 0.97]) {
      animate({ eat, look: 1, target: new T.Vector3(0.485, -0.013, 0) })
      const { skinIndex } = mesh.geometry.attributes
      intoGrip.copy(person.tips.matrixWorld).invert().multiply(mesh.matrixWorld)
      const gaps = [Infinity, Infinity, Infinity, Infinity, Infinity]
      for (let i = 0; i < skinIndex.count; i++) {
        const digit = Math.floor((skinIndex.getY(i) - 5) / 3)
        if (digit < 0 || digit > 4) continue
        mesh.getVertexPosition(i, v).applyMatrix4(intoGrip).multiplyScalar(1000)
        // The taper runs from 37 mm to 146 mm. The index and middle
        // fingers guide one stick, the thumb and ring finger the other.
        if (v.z < 37 || v.z > 158) continue
        const t = Math.min(1, (v.z - 37) / 109)
        const shaft = (digit < 2 ? 1 : -1) * (10 - 5 * t)
        const gap = Math.hypot(v.x - shaft, v.y) - (2 + t)
        gaps[digit] = Math.min(gaps[digit], gap)
      }
      for (const finger of [0, 1, 2, 4]) {
        assert(Math.abs(gaps[finger]) < 1, JSON.stringify({ eat, finger, gaps }))
      }
    }
  }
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
      const watching = { time: 1.4 + t, watch: t, bearing: 2 * t - 1 }
      samples.push({ ...watching, rally: t }, { ...watching, surprise: t, rally: t / 2 })
      if (k === 3) samples.push({ ...watching, pointing: t, rally: t * (1 - t) })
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

test('both pinches share the same pose at the handoff and end on the moving rim', async () => {
  const { approach, rimInSeat } = await import('../../ore-sushi/motion.js')
  const { plan, R, speed, isPet } = await import('../../ore-sushi/rules.js')
  let handoffs = 0
  // On the new course the second grab can belong to a dog. Its paw
  // follows pawPose (tested separately), never the human hand IK.
  for (const seed of [0, 1, 9, 13, 29, 51, 104, 381])
    for (const laps of [0, 1, 3, 6, 12]) {
      for (let fish = 0; fish < 6; fish++) {
        for (const e of plan(laps, fish, seed)) {
          if (!e.retry || isPet(e)) continue
          const velocity = speed(laps, fish)
          const run = { x: 0.038 * e.side, y: 0.046, distance: e.contact, laps }
          const p = new T.Vector3(),
            q = p.clone()
          const pre = approach(run, e, 0, p)
          e.missed = true
          const post = approach(run, e, 0.196 / velocity, q)
          assert(p.distanceTo(q) < 1e-8)
          assert(Math.abs(pre.grip - post.grip) < 1e-8 && Math.abs(pre.reach - post.reach) < 1e-8)
          let first = false
          for (let step = 1; step <= 24; step++) {
            const k = step / 24
            run.distance = e.contact + 0.196 * k
            const { grip, reach } = approach(run, e, ((1 - k) * 0.196) / velocity, q)
            assert(p.distanceTo(q) < 0.013)
            p.copy(q)
            if (grip < 0.3) first = true
            if (step === 24) {
              assert(first && grip > 0.999 && reach > 0.999)
              const lip = rimInSeat(new T.Vector3(), e, run.distance, 0.038 + R, 0.063)
              assert(q.distanceTo(lip) < 1e-8)
            }
          }
          handoffs++
        }
      }
    }
  assert(handoffs > 150)
  console.log({ handoffs })
})

test('sample the in-game approach curve and withdrawal on both lane edges', async () => {
  const { approach } = await import('../../ore-sushi/motion.js')
  const { speed, types } = await import('../../ore-sushi/rules.js')
  const target = new T.Vector3()
  let count = 0
  const bad = []
  const sweeps = [
    [
      [-0.15, 0, 0.15],
      [
        0.95, 0.79, 0.62, 0.514, 0.34, 0.25, 0.21, 0.17, 0.148, 0.12, 0.1, 0.08, 0.06, 0.04, 0.02, 0, -0.04,
        -0.1, -0.2, -0.36,
      ],
    ],
    // Inspect the final reach at 5 ms and 1 cm intervals along the rail.
    [
      Array.from({ length: 10 }, (_, i) => 0.06 + 0.01 * i),
      Array.from({ length: 29 }, (_, i) => 0.1 - 0.005 * i),
    ],
  ]
  for (const { k, kind, mesh, animate } of diners()) {
    const person = kind === '宇宙人' ? 9 : types.indexOf(kind)
    assert(person >= 0)
    for (const [positions, seconds] of sweeps)
      for (const x of positions) {
        const run = { distance: 0, y: 0, x, laps: 11 }
        const event = {
          d: 1,
          retry: person === 1,
          move: kind === '宇宙人' ? 'alien' : 'hand',
          person,
          side: 1,
          pair: person === 5,
          threshold: person === 5 ? -0.006 : -0.086,
          warning: 1.02,
        }
        const contact = event.d - (event.retry ? 0.098 : 0)
        const v0 = speed(run.laps, 0)
        for (const sec of seconds) {
          run.distance = contact - v0 * sec
          const pose = approach(run, event, sec, target)
          if (sec < 0) {
            const f = T.MathUtils.smoothstep(-sec, 0, 0.42)
            pose.reach *= 1 - f
            pose.grip *= pose.reach
          }
          animate({ ...pose, target, second: person === 4 ? secondServing(sec) : null })
          const { position, skinIndex } = mesh.geometry.attributes
          for (let i = 0; i < position.count; i++) {
            const bone = skinIndex.getX(i)
            if (bone < 2 || bone >= 20) continue
            mesh.localToWorld(mesh.getVertexPosition(i, v))
            if (
              !Number.isFinite(v.x + v.y + v.z) ||
              (v.x > 0.269 && v.x < 0.59 && v.y < -0.03 && v.y > -0.08) ||
              (v.x >= 0.236 && v.x <= 0.269 && v.y < 0.022 && v.y > -0.06) ||
              (v.x < 0.236 && v.y < 0)
            ) {
              bad.push({ k, x, sec, bone, xyz: v.toArray() })
              break
            }
          }
          count++
        }
      }
  }
  console.log({ count, collisions: bad.length, samples: bad.slice(0, 5) })
  assert.equal(bad.length, 0)
})

test('sample the decoy reach, feint and extended pursuit against the table and both rails', async () => {
  const { approach } = await import('../../ore-sushi/motion.js')
  const { plan, speed } = await import('../../ore-sushi/rules.js')
  const target = new T.Vector3()
  let inspections = 0
  const bad = []
  const events = plan(1, 5).concat(plan(2, 5))
  for (const { k, kind, mesh, animate } of diners()) {
    if (![0, 1, 2, 4, 7].includes(k)) continue
    for (const move of ['choice', 'feint', 'chase', 'steal']) {
      const event = events.find((e) => e.move === move)
      const run = { x: 0, y: 0, distance: 0, laps: 1 }
      for (const offset of [-0.15, 0, 0.15])
        for (let f = 90; f >= -36; f--) {
          run.x = offset * event.side
          run.distance = event.contact - (f / 60) * speed(1, 5)
          const missed = event.retry && f < 0
          const sec = f / 60 + (missed ? 0.196 / speed(1, 5) : 0)
          const params = approach(run, { ...event, missed }, sec, target)
          if (sec < 0) {
            params.reach *= 1 - T.MathUtils.smoothstep(-sec, 0, 0.42)
            params.grip *= params.reach
          }
          animate({ ...params, kind, target, time: 3 - sec })
          const { position, skinIndex } = mesh.geometry.attributes
          for (let i = 0; i < position.count; i++) {
            const joint = skinIndex.getX(i)
            if (joint < 2 || joint >= 20) continue
            const { x, y, z } = mesh.localToWorld(mesh.getVertexPosition(i, v))
            if (
              !Number.isFinite(x + y + z) ||
              (x > 0.269 && x < 0.59 && y < -0.03 && y > -0.08) ||
              (x >= 0.236 && x <= 0.269 && y < 0.022 && y > -0.06) ||
              (x < 0.236 && y < 0)
            ) {
              bad.push({ k, move, offset, sec, joint, x, y, z })
              break
            }
          }
          inspections++
        }
    }
  }
  console.log({ inspections, collisions: bad.length, examples: bad.slice(0, 3) })
  assert.equal(bad.length, 0)
})

test('the articulated view bounds retain every visible sleeve and finger, including reflected diners', () => {
  const camera = new T.PerspectiveCamera(62, 390 / 844, 0.01, 18)
  const view = new T.Frustum()
  const box = new T.Box3()
  const matrix = new T.Matrix4()
  let excluded = 0,
    visible = 0
  for (const { person, mesh, animate } of diners()) {
    for (const side of [-1, 1]) {
      person.root.scale.x = side
      person.root.rotation.y = side * 0.12
      for (let i = 0; i <= 10; i++) {
        const t = i / 10
        person.root.position.z = 1 - 3.5 * t
        animate({
          target: new T.Vector3(0.085, 0.018 + 0.13 * t, -0.075),
          reach: Math.sin(Math.PI * t),
          grip: t,
          economical: true,
          time: 1 + t,
          far: i === 10,
        })
        box.makeEmpty()
        for (let j = 0; j < mesh.geometry.attributes.position.count; j++) {
          box.expandByPoint(mesh.getVertexPosition(j, v).applyMatrix4(mesh.matrixWorld))
        }
        for (const x of [-0.15, 0, 0.15]) {
          camera.position.set(x, 0.253, 0.526)
          camera.rotation.x = -0.185
          camera.updateMatrixWorld()
          view.setFromProjectionMatrix(
            matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
          )
          person.cull(view)
          if (view.intersectsBox(box)) {
            visible++
            assert(mesh.visible)
          }
          if (!mesh.visible) excluded++
          person.cull(null)
          assert(mesh.visible)
        }
      }
    }
  }
  assert(visible > 100 && excluded > 50)
})
