import { Vector3 } from '../billiards/vendor/three.module.min.js'
import { Batch, seed } from './surface.js'
import { boulder, blade, loft } from './landmarks.js'
import { station } from './course.js'
import { pose, smooth, tuning } from './ride.mjs'

// Dress the actual shelf below each cliff. Distances are measured from
// the resting point, in the local frame of the selected branch.
const p = (x, y, forward) => new Vector3(x, y, -forward)

function flow(batch, x, z, width, h, m, rand) {
  // A lip, a broken vertical curtain and a flared foot at the pool.
  const n = 18
  let prev
  for (let j = 0; j <= n; j++) {
    const t = j / n,
      level = h * t
    const row = []
    for (let i = 0; i <= 14; i++) {
      const u = i / 7 - 1
      const d =
        z +
        1.6 * t ** 8 -
        0.44 * (1 - t) ** 9 +
        0.085 * Math.sin(u * 17 + t) +
        0.051 * Math.sin(u * 31 + 5 * t)
      const w = width * (0.86 + 0.27 * (1 - t) ** 3 + 0.06 * Math.cos(t * 16))
      const at = p(x + u * w, level - 0.19 + 0.052 * rand(), d)
      row.push(batch.vertex(at, w * u * 0.54, level * 0.34, m))
      if (prev && i) batch.quad(prev[i - 1], prev[i], row[i], row[i - 1])
    }
    prev = row
  }
}

function grove(batch, root, size, rand) {
  const count = 9
  for (let i = 0; i < count; i++) {
    const length = size * (0.63 + rand() * 0.58)
    blade(
      batch,
      root,
      ((i + rand() * 0.55) * Math.PI * 2) / count,
      length,
      length * (rand() - 0.44),
      length * (0.13 + 0.14 * rand()),
      rand() * 0.63 + 0.34,
      rand,
      i % 4 === 0,
    )
  }
}

function shore(stage, material) {
  const batch = new Batch(),
    rand = seed(1512 + stage)
  const jungle = stage >= 2
  const z = jungle ? 8.4 : 7.8
  const stone = jungle ? 7 : 0
  // Broken columns and interlocking ledges behind the falls.
  for (let i = -6; i <= 6; i++) {
    const x = i * 1.32,
      y = jungle ? 6 + rand() * 6 : 5 + rand() * 5
    const location = p(x, -0.5, z + 2.36 + rand() * 0.65)
    loft(
      batch,
      location,
      [
        [-2, 1.81],
        [1, 1.61],
        [y * 0.63, 1.35],
        [y, 1.12],
        [y + 0.15, 0.06],
      ],
      9,
      stone,
      rand,
      0.13,
      0.92,
      0.56,
    )
    if (jungle) grove(batch, p(x, 3.4 + rand() * 2, z + 0.86), 1.85, rand)
  }
  for (const side of [-1, 1]) {
    const big = (stage % 2 ? -1 : 1) === side
    const fallX = side * (big ? 2.7 : 3.74)
    const width = (big ? 1.15 : 0.62) * (jungle ? 1.37 : 0.83)
    const height = jungle ? 6.6 : 5.3
    flow(batch, fallX, z - 0.74, width, height, jungle ? 10 : 9, rand)
    flow(batch, fallX + side * width * 1.34, z - 0.51, width * 0.16, height, jungle ? 10 : 9, rand)
    for (let i = 0; i < 10; i++) {
      const f = rand() * 6 + 0.32
      const x = side * (2.36 + rand() * 1.25 + f * 0.37)
      const size = 0.44 + rand() * 0.8
      const h = size * (jungle ? 1.2 : 1.65)
      boulder(batch, p(x, -0.37, f), size, h, stone, rand, 0.69)
      if (jungle && i % 2 === 0) grove(batch, p(x, h * 0.72 - 0.38, f), size * 1.45, rand)
      if (!jungle && i % 3 === 0)
        loft(
          batch,
          p(x, 0, f),
          [
            [-0.38, 0.62],
            [0.67, 0.46],
            [1.66, 0.24],
            [2.68 + rand(), 0.018],
          ],
          8,
          0,
          rand,
          0.21,
          0.83,
          0.64,
        )
    }
    for (let i = 0; i < 7; i++) {
      const x = side * (0.4 + rand() * 1.8)
      boulder(
        batch,
        p(x, -0.34, z - 1.48 + rand()),
        rand() * 0.47 + 0.39,
        rand() * 0.78 + 0.35,
        stone,
        rand,
        0.72,
      )
    }
    if (jungle) {
      const trunk = p(side * 4.26, 0.07, 5.09)
      loft(
        batch,
        trunk,
        [
          [-1, 0.36],
          [0.8, 0.27],
          [2.3, 0.19, -side * 0.49],
          [3.74, 0.12, -side * 1.1],
        ],
        10,
        1,
        rand,
        0.12,
        0.64,
        0,
      )
      grove(batch, p(side * 3.16, 3.76, 5.09), 2.32, rand)
    }
  }
  return batch.build(material)
}

export function basins(group, material) {
  const pools = []
  return (frame) => {
    const { phase, stage, age } = frame
    const active = phase === 'WRONG' && stage < 4
    const time = age + (stage === 3 ? tuning.plunge : 0) - tuning.riverContact
    material.uniforms.pool.value = active ? smooth((time + 0.28) / 0.49) : 0
    material.uniforms.ripple.value = active ? Math.max(time, 0) : 0
    for (const mesh of pools) if (mesh) mesh.visible = false
    if (!active) return
    if (!pools[stage]) {
      pools[stage] = shore(stage, material)
      group.add(pools[stage])
    }
    const mesh = pools[stage]
    const base = station(pose(stage, 'WRONG', tuning.wrong).d)
    mesh.visible = true
    mesh.quaternion.copy(base.q)
    mesh.position.copy(base.at(0, tuning.floors[stage]))
  }
}
