import { Vector3 } from '../billiards/vendor/three.module.min.js'
import { Batch, seed } from './surface.js'
import { boulder, blade, loft } from './landmarks.js'
import { iceShore } from './ice.js'
import { station } from './course.js'
import { pose, smooth, tuning, lakeCenter, legs, cliffLip } from './ride.mjs'
import { spray } from './eruption.js'

// Dress the actual shelf below each cliff. Distances are measured from
// the resting point, in the local frame of the selected branch.
const p = (x, y, forward) => new Vector3(x, y, -forward)

function flow(batch, x, z, width, h, rand) {
  // Ribbons leave the same lip and separate as the water gathers speed.
  // The outer streams hit the rocks first and kick out over the pool.
  const upper = h > 10
  const n = upper ? 49 : 21
  const lobes =
    width < 0.45
      ? [[0, 0.8]]
      : [
          [-0.89, 0.095],
          [-0.54, 0.31],
          [0.046, 0.38],
          [0.56, 0.22],
          [0.87, 0.085],
        ]
  for (const [c, radius] of lobes) {
    const phase = rand() * 6.28
    const count = radius > 0.26 ? 6 : 3
    const spread = 0.12 + rand() * 0.17
    let prev
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        level = h * t
      const foot = (1 - t) ** (upper ? 18 : 6)
      const split = 1 - t ** 3
      const bow = (upper ? 3.16 * t ** 18 : 1.63 * t ** 6) - spread * Math.sqrt(1 - t)
      const arc = width * (c * (0.88 + spread * split) + Math.sin(4.8 * t + phase) * split * 0.068)
      const row = []
      for (let i = 0; i <= count; i++) {
        const u = (2 * i) / count - 1
        const ripple = Math.sin(phase + u * 4.55 + t * 6.1)
        const d =
          z +
          bow -
          (0.94 + spread * 1.9) * foot -
          (1 - u * u) * radius * 0.51 +
          0.1 * ripple +
          c * 0.39 * Math.sin(phase + 3 * t)
        const w = width * radius * (1.22 - 0.42 * split + 1.3 * foot + 0.1 * ripple)
        const drift = -0.29 * Math.sign(x) * (1 - t) ** 2
        const at = p(x + arc + u * w + drift, level - 0.26 + 0.095 * rand(), d)
        row.push(batch.vertex(at, u * width * radius + phase, level * 0.34, 10, u, foot))
        if (prev && i) batch.quad(prev[i - 1], prev[i], row[i], row[i - 1])
      }
      prev = row
    }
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

// The far bank rises all the way to the canopy. Its upper cascades feed
// the shorter falls in front, on either side of the splashdown.
function headwall(batch, stage) {
  const rand = seed(497 + stage)
  const stream = stage === 2 ? 3.2 : -3.2
  for (let i = -9; i <= 9; i++) {
    const x = i * 1.94,
      z = 14 + rand() * 1.32,
      rim = Math.abs(x - stream) < 2.6 || Math.abs(x + stream * 1.35) < 1.62,
      h = rim ? 32.4 : 33 + rand() * 6
    loft(
      batch,
      p(x, 0, z),
      [
        [-2, 2.37],
        [6, 2.16],
        [10, 2.25],
        [18, 2],
        [19, 2.3],
        [25, 1.79],
        [h - 2, 2.17],
        [h, 1.89],
        [h + 0.48, 0.02],
      ],
      9,
      7,
      rand,
      0.12,
      1.1,
      0.71,
    )
    if (!rim) {
      for (const y of [11, 20, h]) {
        const height = y + rand() * 1.64
        boulder(batch, p(x, height - 1.4, z - 1.43), 1.24 + rand(), 2.16, 7, rand, 0.83)
        grove(batch, p(x, height, z - 2.54), 1.9 + rand(), rand)
      }
    }
    grove(batch, p(x, h + 0.3, z + 0.94), 3.4, rand)
  }
  for (const [x, width] of [
    [stream, 2.16],
    [-stream * 1.35, 1.18],
  ]) {
    flow(batch, x, 11.1, width, 33, rand)
    for (const side of [-1, 1]) {
      const offset = x + side * width * 1.18
      for (const y of [19, 31.7]) {
        const toe = p(offset, y, 12.42)
        boulder(batch, toe, 1.24, 2.88, 7, rand, 0.88)
        grove(batch, p(offset, y + 1.94, 11.66), 1.44, rand)
      }
    }
  }
  flow(batch, stream * 1.68, 11.16, 0.32, 33, rand)
}

function shore(stage, material) {
  const batch = new Batch(),
    rand = seed(1512 + stage)
  const z = 8.4
  const stone = 7
  // Broken columns and interlocking ledges behind the falls.
  for (let i = -6; i <= 6; i++) {
    const x = i * 1.32,
      y = 6 + rand() * 6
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
    grove(batch, p(x, 3.4 + rand() * 2, z + 0.86), 1.85, rand)
  }
  for (const side of [-1, 1]) {
    const big = (stage % 2 ? -1 : 1) === side
    const fallX = side * (big ? 2.7 : 3.74)
    const width = (big ? 1.15 : 0.62) * 1.37
    const height = 6.6
    flow(batch, fallX, z - 0.74, width, height, rand)
    flow(batch, fallX + side * width * 1.34, z - 0.51, width * 0.16, height, rand)
    for (const offset of [-0.73, 0.39, 1.1]) {
      const x = fallX + side * width * offset
      const h = 0.62 + rand() * 0.88
      boulder(batch, p(x, -0.18, z - 1.19), 0.38 + rand() * 0.44, h, stone, rand, 0.54)
    }
    for (let i = 0; i < 10; i++) {
      const f = rand() * 6 + 0.32
      const x = side * (2.36 + rand() * 1.25 + f * 0.37)
      const size = 0.44 + rand() * 0.8
      const h = size * 1.2
      boulder(batch, p(x, -0.37, f), size, h, stone, rand, 0.69)
      if (i % 2 === 0) grove(batch, p(x, h * 0.72 - 0.38, f), size * 1.45, rand)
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
  headwall(batch, stage)
  // Bend the whole hanging valley, including the waterfalls. Keeping
  // the same horizontal offset at every height leaves the falls plumb.
  for (let j = 0; j < batch.positions.length; j += 3) {
    const x = batch.positions[j],
      z = -batch.positions[j + 2]
    const fold = 1.32 * Math.sin(0.38 * x + stage) + 0.51 * Math.cos(x * 0.87) - Math.min(6.8, 0.043 * x * x)
    batch.positions[j + 2] -= fold * smooth(z / 7.4)
  }
  return batch.build(material)
}

export function basins(group, material) {
  const pools = []
  return (frame) => {
    const { phase, stage, age } = frame
    // Both routes across the last span see the same precipice. The ice
    // palace has its own crevasse, including on the successful crossing.
    const palace = frame.ice && stage === 4 && ['CROSSING', 'ARRIVAL', 'WRONG'].includes(phase)
    const active = (stage === 3 && phase === 'PLUNGE') || (phase === 'WRONG' && (stage === 2 || stage === 3))
    const flight = age + (stage === 3 && phase === 'WRONG' ? tuning.plunge : 0)
    const time = flight - tuning.riverContact
    material.uniforms.gorge.value = active ? smooth(flight / (tuning.riverLaunch - 0.19)) : 0
    material.uniforms.pool.value = active && !frame.ice ? smooth((time + 0.28) / 0.49) : 0
    material.uniforms.ripple.value = active && !frame.ice ? Math.max(time, 0) : 0
    for (const mesh of pools) if (mesh) mesh.visible = false
    if (!active && !palace) return
    const site = stage + (frame.ice ? 2 : 0)
    const rest = frame.ice && stage === 3 ? lakeCenter : pose(stage, 'WRONG', tuning.wrong).d
    if (!pools[site]) {
      pools[site] = frame.ice ? iceShore(stage, material) : shore(stage, material)
      pools[site].name = palace ? 'ice-crevasse' : frame.ice ? 'ice-bank' : 'river-bank'
      if (!palace) {
        const ice = frame.ice
        const { riverLaunch: launch, riverContact: contact, floors, eye } = tuning
        const floor = floors[stage]
        const path = stage === 3 ? 'PLUNGE' : 'WRONG'
        const { speed } = pose(stage, path, launch)
        const start = legs[stage].verdict
        const landing = pose(stage, path, contact).d - start
        const lip = cliffLip(stage)
        // Match the acceleration of the falling eye. The shelf is
        // anchored at the resting point, the fragments at the last tie.
        const gravity = (2 * (eye - floor - (ice ? 1.64 : 0.48))) / (contact - launch) ** 2
        const debris = spray(
          { river: true, ice, gravity, launch, contact, speed, floor, landing, lip },
          seed(9721 + stage),
        )
        debris.name = 'rim-debris'
        debris.position.set(0, -floor, rest - start)
        pools[site].add(debris)
        pools[site].update = (t, still) => {
          if (still || t > contact + 1.48) {
            debris.visible = false
            return
          }
          // Q3 slows horizontally during the fall. Let the fragments
          // lose momentum with the rider, keeping their relative scatter.
          const drag =
            stage === 2 && t > launch && t < contact
              ? lip + speed * (t - launch) - (pose(stage, path, t).d - start)
              : 0
          debris.position.z = rest - start + drag
          debris.update(t)
        }
      }
      group.add(pools[site])
    }
    const mesh = pools[site]
    const base = station(rest)
    mesh.update?.(flight, frame.reduced || frame.comfort)
    mesh.visible = true
    mesh.quaternion.copy(base.q)
    mesh.position.copy(base.at(0, tuning.floors[stage]))
  }
}
