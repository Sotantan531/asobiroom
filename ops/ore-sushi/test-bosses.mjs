// Exercise the actual barge, rig, skinning and contact path. Only the
// image loader is stubbed so these checks also run in CI without WebGL.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from '../../billiards/vendor/three.module.min.js'
import { pursuit, delivery } from '../../ore-sushi/bosses.js'
import { createPets } from '../../ore-sushi/pets.js'
import { HAND_HEIGHT, LIMIT, R, Run, plan, roundFor, smooth, speed, track } from '../../ore-sushi/rules.js'

function course(lap, seed = 13) {
  const run = new Run(5, undefined, seed)
  run.laps = lap
  run.round = roundFor(lap, seed)
  run.pace = speed(lap, run.fish)
  run.events = plan(lap, run.fish, seed)
  return run
}
function stage(fn) {
  const load = T.TextureLoader.prototype.load
  T.TextureLoader.prototype.load = () => new T.Texture()
  try {
    const scene = new T.Scene()
    const fleet = pursuit(scene, createPets(), () => new T.Mesh())
    return fn(scene, fleet)
  } finally {
    T.TextureLoader.prototype.load = load
  }
}
const laps = [3, 7, 11, 15, 19]
const v = new T.Vector3()

test('one passenger pursues the plate per boss section, including when seeking a replay', () => {
  stage((scene, fleet) => {
    const cast = new Map()
    for (const lap of [...laps, ...laps.map((i) => i + 20)]) {
      const run = course(lap, lap)
      const acts = run.events.filter((e) => e.boss)
      const first = acts[0],
        last = acts.at(-1)
      function seek(d) {
        run.distance = d
        const amount = fleet.draw(run, d / run.pace, false, 0, 0, 0, false)
        scene.updateMatrixWorld(true)
        return amount
      }
      // A late video can begin midway through the first shown reach.
      assert.equal(seek(last.contact), 1)
      const actor = fleet.rider
      if (cast.has(first.boss)) assert.equal(cast.get(first.boss), actor)
      cast.set(first.boss, actor)
      assert.equal(actor.hands.length, first.boss === 'chief' ? 4 : 2)
      const boat = scene.getObjectByName('宝船')
      assert.equal(boat.children.filter((o) => o.visible && o.isGroup).length, 1)
      assert.equal(actor.root.parent, boat)
      boat.traverse((mesh) => {
        if (!mesh.isMesh) return
        const g = mesh.geometry,
          n = g.attributes.position.count
        assert(g.index && g.index.count % 3 === 0 && g.index.array.every((i) => i < n))
        for (const attr of Object.values(g.attributes)) {
          assert.equal(attr.count, n)
          assert(attr.array.every(Number.isFinite))
        }
      })
      for (const e of acts) {
        assert.equal(seek(e.contact), 1)
        assert.equal(fleet.rider, actor)
        assert.equal(actor.hands.filter((h) => h.grip > 0.999).length, e.pair ? 2 : 1)
        const front = track(e.contact)
        const position = boat.getWorldPosition(v)
        assert(Math.abs(position.x - front.x) < 1e-6)
        assert(position.z > front.z + 0.5 && position.z < front.z + 0.7)
      }
      assert.equal(seek(last.contact + 0.79 * run.pace), 0)
      assert(!boat.parent.visible)
      assert(!actor.root.parent)
      // No stale cast members on the title screen or in older recordings.
      run.distance = first.contact
      assert.equal(fleet.draw(run, 0, true, 0, 0, 0, true), 0)
      run.classic = true
      assert.equal(fleet.draw(run, 0, false, 0, 0, 0, true), 0)
      assert(!boat.parent.visible)
    }
    assert.equal(cast.size, 5)
  })
})

test('boss reaches, lifts and jump clearances match the moving rim at both rails', () => {
  stage((scene, fleet) => {
    let samples = 0,
      index = 0,
      thumb = 0,
      paw = 0,
      clearance = 1
    // Exercise the reversed three- and two-paw sequences, the manager's
    // opening and closing pincer, and the second-cycle guests.
    for (const [lap, seed] of [...laps.map((i) => [i, 13]), [11, 2], [19, 2], [23, 5], [31, 7]]) {
      const run = course(lap, seed)
      for (const e of run.events.filter((e) => e.boss)) {
        const contact = (x, y, eta, end = 0) => {
          run.distance = e.contact - run.pace * eta
          run.caught = end ? e : null
          run.x = e.side * x
          run.y = y
          const carry = smooth((end - 0.28) / 0.94)
          const eat = e.boss === 'tiger' ? 0 : smooth((end - 1.7) / 1.91)
          fleet.draw(run, 14 + end - eta, false, end, carry, eat, false)
          scene.updateMatrixWorld(true)
          const actor = fleet.rider
          const plate = delivery(run, carry)
          const { x: px, z: pz } = track(plate.d, plate.x, plate.forward)
          if (carry) {
            // The late grab can be less than one plate from the curve.
            // The serving travels with the rigid deck, never around the bend.
            const origin = track(e.contact)
            assert(Math.abs(px - (origin.x - run.x * (1 - carry))) < 1e-6)
            assert(Math.abs(pz - (origin.z + 0.282 * carry)) < 1e-6)
          }
          const rim = plate.y + 0.017
          let a = 1,
            b = 1,
            p = 1
          const wrist = e.side < 0 ? 4 : 22
          const hand = actor.hands.find((h) => h.side === e.side && h.grip > 0.999)
          const held = eta === 0 && end <= 1.23 && (!e.pair || y <= HAND_HEIGHT)
          actor.root.traverseVisible((m) => {
            if (!m.isMesh) return
            const fingers = m.name === '客'
            const pad = m.name === 'reach' || m.name === 'rest'
            if (!fingers && !pad && m.name !== 'leg' && m !== actor.tips) return
            if (m.isSkinnedMesh) m.skeleton.update()
            const { position, skinIndex } = m.geometry.attributes
            for (let i = 0; i < position.count; i++) {
              const bone = fingers ? skinIndex.getY(i) : 0
              if (fingers && bone < 2) continue
              m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)
              // The entire encounter occurs on the straight at x=4.
              const side = Math.abs(v.x - 4)
              const floor = side < 0.236 ? 0 : side < 0.269 ? 0.022 : -0.03
              clearance = Math.min(clearance, v.y - floor)
              const radial = Math.hypot(v.x - px, v.z - pz) - R
              if (!eat && v.y >= plate.y + 0.014 && v.y <= plate.y + 0.072)
                assert(radial >= -0.029, 'hand touched the topping')
              if (!pad && !eat && v.y > plate.y && v.y < rim - 0.001)
                assert(radial >= -0.001, 'finger entered the ceramic rim')
              if (!held) continue
              const gap = Math.hypot(radial, v.y - rim)
              if (m.parent === hand.frame) {
                if (bone === wrist + 3) a = Math.min(a, gap)
                if (bone === wrist + 15) b = Math.min(b, gap)
              }
              if (pad && m.name === (e.side < 0 ? 'reach' : 'rest')) p = Math.min(p, gap)
            }
          })
          if (held) {
            if (e.boss === 'tiger') paw = Math.max(paw, p)
            else {
              index = Math.max(index, a)
              thumb = Math.max(thumb, b)
            }
          }
          if (!(clearance >= 0 && index < 0.002 && thumb < 0.002 && paw < 0.0025))
            assert.fail(JSON.stringify({ lap, beat: e.beat, x, y, eta, end, clearance, index, thumb, paw }))
          samples++
        }
        // Capture, mid-carry, set-down, release and the meal. Include the
        // very edge of a legal catch and the top of a tall shrimp jump.
        for (const x of [e.threshold, 0.09, LIMIT]) {
          for (const y of [0, e.pair ? HAND_HEIGHT : 0.312]) {
            for (const end of [0, 0.57, 0.86, 1.22]) contact(x, y, 0, end)
          }
        }
        for (const end of [1.52, 1.8, 2.18, 2.91, 3.42]) contact(LIMIT, 0, 0, end)
        for (const eta of [0.71, 0.47, 0.23, 0.1, 0.05, 0.024]) contact(LIMIT, 0, eta)
        if (e.pair) {
          for (const y of [0.049, 0.055, 0.08, 0.12, 0.25]) {
            for (const x of [-LIMIT, 0, LIMIT]) contact(x, y, 0)
          }
        }
      }
    }
    console.log({ samples, index, thumb, paw, clearance })
  })
})
