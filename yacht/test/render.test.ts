import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { dieViews, movingDie } from '../src/motion.ts'
import { Studio } from '../src/studio.ts'
import { initPhysics, simulate, SPEC } from '../src/physics.ts'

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
