import * as T from '../billiards/vendor/three.module.min.js'
import { Batch, seed } from './surface.js'
import { boulder, loft } from './landmarks.js'
import { station } from './course.js'
import { lavaPits, legs, smooth } from './ride.mjs'
import { eruption } from './eruption.js'

const { PI, cos, sin, abs } = Math
// Mine coordinates, in metres. z increases along the outgoing tangent.
const point = (x, y, z) => new T.Vector3(x, y, -z)

// Dark basalt prisms with a broken cap, a wider foot and irregular
// fracture planes. Duplicate the vertices of adjoining facets for sharp
// ridges. The warm light is strongest where the foot meets the lake.
function pillar(b, rand, x, z, floor, top, radius, depth, glow) {
  const n = 6 + Math.floor(rand() * 3)
  const turn = rand() * 2 * PI
  const tilt = (rand() - 0.5) * 0.41
  const cut = (rand() - 0.5) * 0.45
  const h = top - floor
  const loop = Array.from({ length: n }, (_, i) => {
    const a = turn + (2 * PI * (i + rand() * 0.27)) / n
    const thickness = 0.85 + 0.22 * rand()
    return [radius * thickness * sin(a), depth * thickness * cos(a)]
  })
  const tone = 0.64 + 0.48 * rand()
  let prev
  const bands = [
    [0, 1.22],
    [0.12, 1.04],
    [0.45, 0.95],
    [0.49, 0.99],
    [0.83, 0.94],
    [0.96, 0.87],
    [1, 0.68],
  ]
  for (const [u, w] of bands) {
    const row = loop.map(([dx, dz]) => {
      const y = floor + h * u + (dx * tilt + dz * cut) * u
      return point(x + dx * w + tilt * radius * u, y, z + dz * w)
    })
    const heat = glow * (0.39 + 0.87 * (1 - smooth((u * h - 1) / 8)))
    if (prev)
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n
        b.face(
          prev[j],
          prev[k],
          row[k],
          row[j],
          13,
          tone * (u === 0.49 ? 0.56 : 1),
          heat,
          0.34 * radius,
          row[j].distanceTo(prev[j]) * 0.24,
        )
      }
    prev = row
  }
  const start = b.positions.length / 3
  for (const p of prev) b.vertex(p, p.x * 0.22, p.z * 0.22, 13, tone, glow * 0.42)
  for (let j = 2; j < n; j++) b.index.push(start, start + j - 1, start + j)
}

// A sheet of lava rolls over a split ledge, narrows in free fall, then
// fans out over the lake. Each rivulet follows a different channel.
export function cascade(b, rand, x, z, floor, top, width, side = 0) {
  let last
  const phase = rand() * 6
  const h = top - floor
  for (let j = 0; j <= 28; j++) {
    const t = j / 28
    const row = []
    for (let i = 0; i <= 12; i++) {
      const u = i / 6 - 1
      const w = width * u * (0.76 + 0.32 * t ** 4 + 0.56 * (1 - t) ** 6 + 0.045 * cos(t * 21 + phase))
      const swell = 0.085 * cos(11 * u + phase) + 0.059 * sin(17 * u + 5 * t) + 0.21 * (1 - u * u)
      const reach = 1.4 * (1 - t) ** 2 + swell + 1.03 * (1 - t) ** 12 - 1.9 * t ** 16
      const y = floor - 0.22 + (h + 0.22) * t
      const p = side ? point(x - side * reach, y, z + w) : point(x + w, y, z - reach)
      row.push(b.vertex(p, u * 0.5 + 0.5, t * h * 0.169, 14, 1.0, phase))
      if (last && i) b.quad(last[i - 1], last[i], row[i], row[i - 1])
    }
    last = row
  }
}

// This cavern belongs exclusively to a missed turn. The entrance
// and the impact stay fixed in the coordinate frame of the last rail.
function stonework(stage, material) {
  const b = new Batch()
  const rand = seed(7811 + stage * 471)
  const { lip, far, floor, rest } = lavaPits[stage]
  // Follow the seam in the basalt. The two banks do not share a radius
  // and the throat widens into a caldera just before the landing.
  function rim(z, side) {
    const t = z - rest
    const neck = smooth((z - lip - 1.6) / 6)
    const flow = smooth(Math.abs(t) / 6)
    const meander = (stage ? -1 : 1) * (2.12 * sin(0.27 * t) + 0.85 * sin(0.48 * t + 0.37))
    const reach = 1.09 + 0.91 * cos(0.31 * t + side * 2 + stage) + 0.56 * sin(0.72 * t - 0.41 * side)
    return neck * (meander * flow + side * (0.24 + reach * 1.32 - 0.93 * flow))
  }
  for (const end of [-1, 1]) {
    const edge = end === -1 ? lip : far
    for (let j = -9; j <= 9; j++) {
      const x = j * 1.19
      // Carry the near shelf under the last ties. The far end closes
      // against the vault, so the next tunnel cannot show through it.
      const top =
        end === -1
          ? (stage === 0 ? -3.36 : -11.28) * smooth((abs(x) - 1.03) / 5) - 1.18 - rand() * 0.23
          : 5.28 + 1.32 * sin(x * 0.82 + stage) + rand() * 2.21
      const z =
        edge +
        end * (1.49 + rand() * 0.63) +
        smooth((abs(x) - 1.22) / 6) * (end < 0 ? 3.13 : -4.23) * (1 + 0.48 * sin(0.48 * x + stage))
      pillar(b, rand, x, z, floor - 2, top - 0.56, 1.55, 2.41, 0.93)
      boulder(b, point(x, top - 0.9, z), 1.56, 0.89, 13, rand, 0.81)
    }
    // Ground under the last sleepers runs up to the sharp break in the rock.
    for (let j = 0; j < 3; j++) {
      const z = edge + end * (0.25 + j * (end < 0 ? 0.23 : 1.16))
      for (let k = -2; k <= 2; k++) {
        const x = k * (end < 0 ? 0.67 : 1.11)
        const y = k === 0 ? -1.43 : abs(k) === 1 ? -1.37 : -1.21
        boulder(b, point(x, y, z), end < 0 ? 0.86 : 1.24, 0.72 + rand() * 0.28, 13, rand, 0.83)
      }
    }
  }
  for (const side of [-1, 1]) {
    // Receding layers of rock leave a narrow channel through the cliffs.
    for (let j = 0; j < 23; j++) {
      const z = lip + ((far - lip) * j) / 22
      const height = (0.5 + rand() * 0.5) * 9 + 0.9 * sin(z * 0.83)
      const offset = rim(z, side)
      const x = offset + side * (8.21 + 1.61 * rand())
      pillar(b, rand, x, z, floor - 2, height, 2.69, 2.51, 1.06)
      const toe = 5.33 + rand() * 1.53
      const y = floor + (2.35 - floor) * (0.37 + rand() * 0.62)
      pillar(b, rand, offset + side * toe, z, floor - 1.8, y, 1.43, 1.69, 0.93)
      // Embed each projecting crag in its own basalt column.
      const spur = Math.min(y - 0.2, floor - 1.41 + rand() * (2.88 - floor))
      boulder(b, point(offset + side * (toe - 0.61 + rand()), spur, z), 1.94, 2.34, 13, rand, 1.03)
      const base = offset + side * (3.47 + rand() * 2.54)
      pillar(
        b,
        rand,
        base,
        z + rand(),
        floor - 1.33,
        floor + rand() * 3.25 + 0.41,
        0.67 + rand() * 0.63,
        1.31,
        1.22,
      )
      if (j % 2 === 1)
        loft(
          b,
          point(side * (2.36 + rand() * 2.8), 10, z),
          [
            [4, 1.84],
            [0, 1.36],
            [-2.6, 0.85],
            [-4.31 - rand() * 1.96, 0.012],
          ],
          7,
          13,
          rand,
          0.19,
          0.71,
          0.54,
        )
    }
    // A pair of falling streams face the landing, with a different
    // distribution of smaller vents and buttresses in each cavern.
    const wide = side === (stage ? 1 : -1)
    const x = side * (wide ? 3.8 : 5.2)
    const height = wide ? -2.94 : floor * 0.34
    const z = rest + (wide ? 10.45 : 11.51)
    const w = wide ? 1.36 : 0.76
    pillar(b, rand, x, z + 2.91, floor - 2, height + 0.07, 2.54, 2.32, 1.54)
    cascade(b, rand, x, z, floor, height, w)
    cascade(b, rand, x + side * w * 1.4, z + 0.42, floor, height - 0.25, w * 0.23)
    for (let n = 0; n < 3; n++) {
      const f = lip + ((n + 0.66) * (rest - lip)) / 3 + rand() * 1.34 + side * 1.99
      const top = n === 1 ? 2.83 : -1.95 - rand() * 3.0
      const overhang = 5.52 + rand() * 0.42 + side * rim(f, side)
      pillar(b, rand, side * (overhang + 1.84), f, floor - 1.53, top, 1.7, 1.27, 1.96)
      cascade(b, rand, side * overhang, f, floor, top, 0.47 + rand() * 0.47, side)
    }
    for (let n = 0; n < 17; n++) {
      const x = side * (1.92 + rand() * 3.4)
      const z = rest + 3.6 + rand() * 6.1
      boulder(b, point(x, floor - 0.31, z), 0.38 + rand() * 0.6, 0.31 + rand() * 0.81, 13, rand, 1.12)
    }
  }
  const mesh = b.build(material)
  mesh.name = 'basalt-cliffs'
  return mesh
}

function lake(stage, material) {
  const { floor, far, landing } = lavaPits[stage]
  const b = new Batch()
  let prev
  for (let j = 0; j <= Math.ceil(far + 5) * 2; j++) {
    const z = j * 0.5
    const row = []
    for (let i = -24; i <= 24; i++) {
      const x = i * 0.5
      row.push(b.vertex(point(x, floor, z), x, z - landing, 15))
      if (prev && i > -24) b.quad(prev[i + 23], prev[i + 24], row[i + 24], row[i + 23])
    }
    prev = row
  }
  const mesh = b.build(material)
  mesh.name = 'magma-lake'
  return mesh
}

export function chasms(group, material) {
  const pits = []
  return (frame) => {
    const impact = material.uniforms.impact.value
    impact.set(-1, 0)
    for (const mesh of pits) if (mesh) mesh.visible = false
    const { stage, phase } = frame
    const pit = lavaPits[stage]
    if (!pit || phase !== 'WRONG') return
    if (frame.age >= pit.contact)
      impact.set(frame.age - pit.contact, frame.reduced || frame.comfort ? 0.26 : 1)
    if (!pits[stage]) {
      const gorge = new T.Group()
      const plume = eruption(pit, material, stage)
      gorge.name = 'lava-chasm'
      gorge.add(stonework(stage, material), lake(stage, material), plume)
      gorge.update = plume.update
      group.add(gorge)
      pits[stage] = gorge
    }
    const base = station(legs[stage].takeoff)
    const mesh = pits[stage]
    mesh.visible = true
    mesh.update(frame)
    mesh.position.copy(base.origin)
    mesh.quaternion.copy(base.q)
  }
}
