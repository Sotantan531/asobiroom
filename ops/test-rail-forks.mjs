// Run with node ops/test-rail-forks.mjs. Test the actual render meshes without a GL context.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Vector3,
} from '../billiards/vendor/three.module.min.js'
import { CENTER, direction, gate, legs, pose, tuning } from '../treasure-rail/ride.mjs'
import {
  dividerTip,
  forkAngle,
  forkPose,
  junctionAt,
  lens,
  routeFrame,
  routeKey,
  station,
} from '../treasure-rail/course.js'
import { particles } from '../treasure-rail/atmosphere.js'
import { palaceEaves } from '../treasure-rail/castle.js'
import { crossing } from '../treasure-rail/temple-geometry.js'
import { trackKit } from '../treasure-rail/track.js'
import { createWorld } from '../treasure-rail/world.js'

const choices = [-1, CENTER, 1]
const down = new Vector3(0, -1, 0)
const heads = [-tuning.gauge / 2, tuning.gauge / 2]
afterEach(() => routeFrame())

function near(value, expected, tolerance = 1e-7) {
  assert(Math.abs(value - expected) < tolerance, `${value} expected ${expected}`)
}
function shot(stage, side, metres, triple = true) {
  const age = tuning.rollIn + metres / tuning.rolling
  const routes = [1, 1, -1, 1].slice(0, stage).concat(side)
  return { stage, age, time: age, phase: 'SUSPENSE', side, triple, routes, ...pose(stage, 'SUSPENSE', age) }
}

test('all 243 histories keep speed, exit bearing, and a level centre line through every switch', () => {
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const aim = lens(camera)
  const keys = new Set()
  const view = new Vector3()
  for (let k = 0; k < 3 ** legs.length; k++) {
    const routes = legs.map((_, i) => choices[Math.floor(k / 3 ** i) % 3])
    routeFrame(routes, true)
    keys.add(routeKey(gate))
    let yaw = 0
    for (const [stage, { fork, straight }] of legs.entries()) {
      const side = routes[stage]
      const entry = station(fork)
      near(entry.f.x, Math.sin(yaw))
      near(entry.f.z, -Math.cos(yaw))
      let prior = entry.origin
      for (let n = 1; n <= 63; n++) {
        const d = (n * tuning.turn) / 63
        const frame = shot(stage, side, d)
        frame.routes = routes
        const row = station(frame.d)
        aim(frame, true)
        near(frame.speed, tuning.rolling)
        near(frame.d, fork + d)
        near(row.origin.distanceTo(prior), tuning.turn / 63, 0.0001)
        prior = row.origin
        if (side === CENTER) {
          near(camera.position.clone().sub(entry.origin).dot(entry.r), 0)
          near(camera.position.clone().sub(entry.origin).dot(entry.f), d)
          near(camera.getWorldDirection(view).dot(entry.r), 0)
          near(camera.matrixWorld.elements[1], 0)
          near(frame.bank, 0)
          near(frame.curve, 0)
        } else if (n === 13) assert(-side * frame.bank > 0.19)
      }
      yaw += direction(side) * forkAngle
      const exit = station(straight)
      near(exit.f.x, Math.sin(yaw))
      near(exit.f.z, -Math.cos(yaw))
      near(exit.at(0, 0, 31).distanceTo(station(straight + 31).origin), 0)
    }
  }
  assert.equal(keys.size, 243)
})

function visible(group) {
  group.updateMatrixWorld(true)
  const meshes = []
  group.traverseVisible((o) => {
    if (o.isMesh) meshes.push(o)
  })
  return meshes
}
function dispose(group) {
  group.traverse((m) => m.geometry?.dispose())
}

test('six running heads, one timber per sleeper, and no false switch after a timeout or mode change', () => {
  const group = new Group()
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const draw = trackKit(material)
  const ray = new Raycaster(new Vector3(), down, 0, 0.22)
  const probe = (meshes, origin, id) => {
    ray.ray.origin.copy(origin)
    return ray
      .intersectObjects(meshes, false)
      .filter(({ object, face }) => object.geometry.attributes.finish.getX(face.a) === id)
  }
  for (const [stage, { fork }] of legs.entries()) {
    for (const [side, triple] of [
      [-1, true],
      [CENTER, true],
      [1, true],
      [1, false],
      [0, true],
      [1, true],
    ]) {
      const f = shot(stage, side, 8, triple)
      draw(group, f)
      const meshes = visible(group)
      const entry = station(fork)
      const row = station(fork + 20)
      if (!side) {
        assert.equal(junctionAt(fork), undefined)
        near(row.origin.distanceTo(entry.at(0, 0, 20)), 0)
      }
      for (const arm of [-1, 0, 1]) {
        const offset = forkPose(20)
        const center = entry.at(arm * offset.x, 0, 20 - (arm ? offset.z : 0))
        const angle = arm * offset.yaw
        for (const x of heads) {
          const p = center
            .clone()
            .addScaledVector(entry.r, x * Math.cos(angle))
            .addScaledVector(entry.f, -x * Math.sin(angle))
            .addScaledVector(entry.u, 0.08)
          const count = probe(meshes, p, 18).length
          assert.equal(count > 0, arm === 0 ? !side || triple : !!side, 'Q' + (stage + 1) + ' arm ' + arm)
        }
      }
      if (!triple || !side) continue
      for (let i = Math.ceil((fork + 7) / tuning.tie); i * tuning.tie < fork + 17.9; i++) {
        const dist = i * tuning.tie - fork
        const spread = forkPose(dist)
        const z = dist - spread.z * 0.5
        const end = spread.x + 1.04
        for (const x of [-end, 0.129, end])
          assert.equal(probe(meshes, entry.at(x, 0, z + 0.02), 17).length, 1, 'support at ' + i)
      }
      draw(group, shot(stage, side, tuning.forkMouth + 1))
      const after = visible(group)
      for (const arm of [-1, 0, 1]) {
        const track = station(fork + tuning.forkMouth + 7, arm)
        for (const x of heads)
          assert.equal(probe(after, track.at(x, 0.08), 18).length > 0, arm === junctionAt(fork).selected)
      }
    }
  }
  dispose(group)
  material.dispose()
})

test('only a bend produces flange sparks, including after the same stage is replayed straight', () => {
  const scene = new Group()
  const update = particles(scene)
  const sparks = scene.getObjectByName('wheel-sparks')
  for (const side of [1, CENTER, -1, 0]) {
    const f = shot(2, side, 24)
    routeFrame(f.routes, f.triple)
    update(f, 800)
    assert.equal(sparks.visible, side === 1 || side === -1)
  }
  scene.traverse((o) => o.material?.dispose())
  dispose(scene)
})

function checkOpening(meshes, s, arm, label) {
  const eye = station(s, arm).at(0, tuning.eye)
  const ray = new Raycaster()
  for (const x of heads) {
    const ahead = station(s + 9, arm)
      .at(x)
      .sub(eye)
    ray.far = ahead.length()
    ray.set(eye, ahead.normalize())
    const hit = ray.intersectObjects(meshes, false)[0]
    assert(!hit, label + ' rail ' + x + ' at ' + s + ' blocked at ' + hit?.distance)
  }
}

test('both caverns and each jungle and ice fork leave the three sightlines and ridden track clear', () => {
  const material = new MeshBasicMaterial({ side: DoubleSide })
  for (const [stage, { fork }] of legs.slice(0, 4).entries()) {
    const group = new Group()
    const update = createWorld(group, material)
    for (const ice of stage < 2 ? [false] : [false, true]) {
      for (const side of choices) {
        const f = shot(stage, side, 8)
        routeFrame(f.routes, true)
        const label = 'Q' + (stage + 1) + ' ice ' + ice + ' choice ' + side
        const entry = station(fork)
        const eye = entry.at(0, tuning.eye)
        const { width, z } = dividerTip(true)
        update({ ...f, d: fork, ice }, 52)
        const throat = visible(group)
        for (const k of [-1, 0, 1]) {
          const to = entry.at(k * width, tuning.eye, z).sub(eye)
          const ray = new Raycaster(eye, to.normalize(), 0, 30)
          const distance = ray.intersectObjects(throat, false)[0]?.distance
          if (k) assert(distance > 21 && distance < 24, label + ' missing divider ' + k)
          else assert.equal(distance, undefined, label + ' blocked centre')
        }
        for (const t of [8, 15, 20, 24, 29, 37, 54, 75]) {
          update({ ...f, d: fork + t, ice }, 52)
          const meshes = visible(group)
          for (const arm of t <= 15 ? [-1, 0, 1] : [undefined])
            checkOpening(meshes, fork + t, arm, label + ' arm ' + arm)
        }
      }
    }
    dispose(group)
  }
  material.dispose()
})

test('the sun temple and ice palace have three covered, unobstructed passages all the way to the grilles', () => {
  const { fork, straight } = legs[4]
  const start = gate - fork,
    run = gate - straight
  const entry = Math.ceil((start + 4) / 8) * 8,
    end = Math.floor((run - 9) / 8) * 8
  const stone = crossing({ entry, start, run, end, turn: tuning.turn, pose: forkPose, triple: true })
  const { arms, clear, eaves } = stone.userData
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const walls = new Mesh(stone, material)
  const ice = new Mesh(palaceEaves(eaves), material)
  routeFrame([0, 0, 0, 0, CENTER], true)
  const group = new Group()
  group.position.copy(station(gate).origin)
  group.add(walls, ice)
  const meshes = visible(group)
  const floor = new Raycaster(new Vector3(), down, 0, 4)
  const roof = new Raycaster(new Vector3(), new Vector3(0, 1, 0), 0, 4)
  for (const arm of [-1, 0, 1]) {
    const range = arms[arm]
    assert(range?.count > 0)
    for (const t of [9, 17, 23, 25, clear - 0.01, clear + 0.01, 45, 68, 81]) {
      if (t > clear) stone.setDrawRange(range.start, range.count)
      else stone.setDrawRange(0, Infinity)
      checkOpening(meshes, fork + t, arm, 'temple ' + arm)
      const row = station(fork + t, arm)
      floor.ray.origin.copy(row.at(0.149, tuning.eye))
      roof.ray.origin.copy(floor.ray.origin)
      near(floor.intersectObject(walls)[0]?.point.y, -0.23, 0.0001)
      const height = roof.intersectObject(walls)[0]?.point.y
      assert(height > 3.8 && height < 4.47, 'open ceiling on arm ' + arm + ' at ' + t)
    }
  }
  dispose(group)
  material.dispose()
})
