import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { dieViews, movingDie } from '../src/motion.ts'
import { Studio } from '../src/studio.ts'
import { initPhysics, simulate, SPEC, upward } from '../src/physics.ts'
import { inBasis, orient } from '../src/orient.ts'

test('an intermediate felt strike is drawn at its exact pose, also with held dice and ranked axes', async () => {
  await initPhysics()
  const held = [false, true, false, true, false]
  const dice = held.map(() => new T.Object3D())
  const stage = Object.assign(Object.create(Studio.prototype), {
    dice,
    held,
    cup: new T.Group(),
    moves: [],
    home: [],
    faces: [],
  })
  const shot = simulate(51, 3)
  const anchors = shot.frames.flatMap(({ time, landings }) =>
    Object.entries(landings ?? {}).map(([key, hit]) => ({
      time,
      hit,
      free: Number(key),
      rotation: inBasis(hit.rotation, 2),
    })),
  )
  assert(anchors.length > 0)
  orient(shot, 2 + 2 * 6 + 2 * 36)
  stage.throwStart(shot)
  for (const { time, hit, free, rotation } of anchors) {
    assert(hit.time > time && hit.time < time + 1 / SPEC.hz)
    assert(shot.impacts.some((e) => e.kind === 'felt' && e.time === hit.time && e.x === hit.position.x))
    stage.throwAt(hit.time)
    const m = dice[free * 2]
    assert(m.position.distanceTo(hit.position) < 1e-9)
    assert.deepEqual(m.quaternion.toArray(), new T.Quaternion().copy(rotation).toArray())
    for (const i of [1, 3]) assert.equal(dice[i].position.length(), 0)
  }
})

test('holding the cup lifts and tumbles only free dice, with clearance for the rounded shells', () => {
  const radius = Math.sqrt(3) * (SPEC.half - SPEC.bevel) + SPEC.bevel
  for (const held of [
    Array(5).fill(false),
    [true, false, true, false, false],
    [true, true, false, true, true],
  ]) {
    const dice = held.map(() => new T.Object3D())
    const stage = Object.assign(Object.create(Studio.prototype), {
      held,
      dice,
      cup: new T.Group(),
      drag: new T.Vector2(0.01, -0.006),
      grab: dice.map(() => ({ position: new T.Vector3(), rotation: new T.Quaternion() })),
    })
    const tops = dice.map(() => new Set<number>())
    const heights: number[] = []
    for (let ms = 350; ms <= 1750; ms += 10) {
      stage.preview(ms, 0.7)
      heights.push(stage.cup.position.y)
      const inverse = stage.cup.quaternion.clone().invert()
      dice.forEach((die, i) => {
        if (held[i]) {
          assert(die.position.length() === 0 && die.quaternion.w === 1)
          return
        }
        const p = die.position.clone().sub(stage.cup.position).applyQuaternion(inverse)
        assert(p.y > SPEC.cupBase + radius && p.y < SPEC.cupHeight - radius)
        assert(Math.hypot(p.x, p.z) + radius < SPEC.cupRadius)
        for (let j = 0; j < i; j++)
          if (!held[j]) assert(die.position.distanceTo(dice[j].position) > 2 * radius)
        const top = upward(die.quaternion)
        if (top.dot > 0.88) tops[i].add(top.face)
      })
    }
    assert(Math.max(...heights) - Math.min(...heights) > 0.01)
    assert(tops.every((faces, i) => held[i] || faces.size >= 2))
  }
})

test('all camera octants share the GLB vertices and retain every visible surface', async () => {
  const bytes = await readFile(new URL('../models/ivory.glb', import.meta.url))
  const glb = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const geometry = (glb.scene.children[0] as T.Mesh).geometry
  for (const source of [geometry, movingDie(geometry)]) {
    const all = new T.Mesh(source)
    const views = dieViews(source)
    for (const [octant, subset] of views.entries()) {
      assert.equal(subset.getAttribute('position'), source.getAttribute('position'))
      assert.equal(subset.getAttribute('normal'), source.getAttribute('normal'))
      assert(subset.getIndex()!.count < source.getIndex()!.count)
      const visible = new T.Mesh(subset)
      for (const axis of [0, 1, 2]) {
        const eye = new T.Vector3(octant & 1 ? 1 : -1, octant & 2 ? 1 : -1, octant & 4 ? 1 : -1)
        eye.setComponent(axis, eye.getComponent(axis) * 6)
        for (const aim of [new T.Vector3(), new T.Vector3(0.0048, -0.0048, 0.0048)]) {
          const ray = new T.Raycaster(eye, aim.sub(eye).normalize())
          assert.equal(ray.intersectObject(visible)[0].distance, ray.intersectObject(all)[0].distance)
        }
      }
    }
  }
})

test('cup presentation never leaves an active contact or sweeps a trailing die', async () => {
  await initPhysics()
  for (const count of [1, 2, 3, 4, 5])
    for (const seed of [3, 87, 117]) {
      const shot = simulate(seed, count, 0.5)
      const stage = Object.assign(Object.create(Studio.prototype), {
        cup: new T.Group(),
        held: [],
        dice: Array.from({ length: count }, () => new T.Object3D()),
        moves: [],
        home: [],
        faces: [],
      })
      stage.throwStart(shot)
      assert(shot.impacts.every((h) => h.kind !== 'cup' || h.time <= stage.liftAt))
      assert(stage.slideAt >= stage.liftAt && stage.slideAt < 0.75)
      stage.throwAt(stage.slideAt)
      for (const die of stage.dice) {
        const offset = die.position
          .clone()
          .sub(stage.cup.position)
          .applyQuaternion(stage.cup.quaternion.clone().invert())
        assert(offset.y > SPEC.cupHeight + Math.sqrt(3) * SPEC.half)
      }
      for (const frame of shot.frames.filter((f) => f.time > 0.55 && f.time < 0.8)) {
        stage.throwAt(frame.time)
        frame.dice.forEach((die, i) => assert(stage.dice[i].position.distanceTo(die.position) < 1e-8))
      }
    }
})
