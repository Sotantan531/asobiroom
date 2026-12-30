import { Vector3 } from '../billiards/vendor/three.module.min.js'
import { Batch, seed } from './surface.js'
import { station } from './course.js'
import { bridgeStart, gate, legs, smooth, tuning } from './ride.mjs'

const fracture = legs[4].takeoff
const lip = gate - 2
const seams = [bridgeStart, fracture - 3.1, fracture + 2.25, fracture + 5.6, fracture + 9.4, lip]

// Riveted stringers run directly beneath the sleepers. The two end
// spans are socketed into rock, the three central spans can shear off.
export function stringers(batch, a, b) {
  const { at } = station(a)
  const length = b - a
  for (const sign of [-1, 1]) {
    const x = sign * 0.76
    for (const [y, w, h] of [
      [-0.37, 0.21, 0.065],
      [-0.53, 0.068, 0.25],
      [-0.69, 0.19, 0.068],
    ]) {
      batch.beam(at(x, y), at(x, y, length), w, h, 3, 1.06, 0.62)
    }
    for (const z of [0.1, length - 0.1]) {
      batch.beam(at(x - 0.18, -0.53, z), at(x + 0.18, -0.53, z), 0.18, 0.35, 3, 1.42, 0.3)
    }
    for (let z = 0.5; z < length; z += 1.5) {
      const to = Math.min(length, z + 1.47)
      batch.beam(at(x, -0.64, z), at(-x, -0.64, to), 0.069, 0.11, 3, 1.25, 0.4)
    }
  }
}

function fragments(material) {
  const rand = seed(671),
    pieces = []
  for (let j = 0; j < 6; j++) {
    const b = new Batch()
    for (let i = 0; i < 8; i++) {
      const x = (rand() - 0.5) * 2.5,
        z = (rand() - 0.5) * 2,
        y = rand() * 0.85
      const start = new Vector3(x, y, z)
      const tip = start.clone().add(new Vector3(rand() * 0.45 - 0.19, rand() * 0.34, rand() * 0.31))
      const size = 0.024 + 0.043 * rand()
      b.beam(start, tip, size, size, i % 3 ? 17 : 19, 1.25, 0.44)
    }
    const mesh = b.build(material)
    const side = j % 2 ? 1 : -1
    pieces.push({ mesh, side, forward: 1.9 + rand() * 4, spin: rand() * 4 + 3, up: 2 + rand() * 4 })
  }
  return pieces
}

// Pivot each rigid segment around its broken joint in the exit frame.
// The unrevealed bridge is independent of the answer and route history.
export function bridgeKit(material, buildRail) {
  let sections = [],
    chips = [],
    key
  return (group, frame, bearing) => {
    const { stage, phase, age, d } = frame
    const inRange = stage === 4 && d > bridgeStart - 25 && d < lip + 3
    if (material.uniforms?.bridge)
      material.uniforms.bridge.value = inRange
        ? smooth((d - bridgeStart + 21) / 17) * (1 - smooth((d - lip + 6) / 8))
        : 0
    if (!inRange || key !== bearing) {
      for (const { mesh } of sections.concat(chips)) {
        group.remove(mesh)
        mesh.geometry.dispose()
      }
      sections = []
      chips = []
      if (!inRange) return false
      key = bearing
      sections = seams.slice(1).map((b, i) => {
        const a = seams[i]
        const mesh = buildRail(a, b, material, true, 1, 0, false, true)
        const pivot = station(i === 3 ? b : a)
        // Unrotate into local space so the hinge works on every branch.
        mesh.geometry.translate(-pivot.origin.x, -pivot.origin.y, -pivot.origin.z)
        mesh.geometry.applyQuaternion(pivot.q.clone().invert())
        mesh.userData.span = i
        group.add(mesh)
        return { mesh, pivot }
      })
    }
    const falling = phase === 'WRONG'
    sections.forEach(({ mesh, pivot }, i) => {
      mesh.visible = true
      mesh.position.copy(pivot.origin)
      mesh.quaternion.copy(pivot.q)
      if (!falling || i === 0 || i === 4) return
      const t = Math.max(0, age - [0, 0.057, 0, 0.113][i])
      const hinge = smooth(t / 0.55)
      mesh.rotateX((i === 3 ? 1 : -1) * hinge * (i === 2 ? 0.71 : 1.32))
      mesh.rotateZ((i === 2 ? -1 : 1) * t * (i === 2 ? 3.2 : 0.75))
      const free = Math.max(0, t - (i === 2 ? 0 : 0.21))
      // The girders separate outward into side shafts before the rider
      // reaches the prison floor. Never draw them through the gate.
      mesh.position.y -= free * free * (i === 2 ? 18 : 16)
      mesh.position.addScaledVector(pivot.r, (i === 2 ? 2.35 : -2.52) * free)
      mesh.visible = mesh.position.y > tuning.floors[4] + 1.4
    })
    if (falling && !chips.length) {
      chips = fragments(material)
      for (const { mesh } of chips) group.add(mesh)
    }
    if (chips.length) {
      const origin = station(fracture)
      for (const { mesh, side, forward, up, spin } of chips) {
        mesh.visible = falling && age < tuning.dungeonContact
        if (!mesh.visible) continue
        mesh.position.copy(
          origin.at(side * age * spin * 0.5, age * (up - 13 * age) - 0.18, forward + age * 2.1),
        )
        mesh.quaternion.copy(origin.q)
        mesh.rotateX(age * spin)
        mesh.rotateZ(side * age * spin * 0.57)
      }
    }
    return true
  }
}
