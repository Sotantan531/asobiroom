import { seed } from './surface.js'
import { blade, boulder, loft } from './landmarks.js'

const { abs, sin, cos, PI } = Math

// Follow the cut from inside the bore, across its broken lip and up the
// cliff. The first ring runs into the tunnel lining, hiding the join.
function escarpment(batch, at, rand) {
  const sections = [
    // depth, horizontal / vertical radius, skylight
    [2.71, 4.9, 5.8, 0.13],
    [1.66, 3.61, 4.52, 0.27],
    [0.55, 3.15, 4.05, 0.39],
    [-0.25, 2.83, 3.79, 0.51],
    [-0.64, 3.08, 4.03, 0.89],
    [-1.02, 3.62, 4.38, 1.16],
    [-0.53, 4.17, 4.77, 1.67],
    [-0.36, 5.21, 5.48, 1.04],
    [0.27, 6.71, 6.82, 1.53],
    [1.25, 9.65, 7.28, 1.26],
  ]
  let prev
  for (const [z, rx, ry, light] of sections) {
    const row = []
    for (let i = -23; i <= 23; i++) {
      const a = PI * Math.max(-0.5, Math.min(0.5, i / 32))
      const flake = 0.45 * sin(i * 1.34) + 0.35 * cos(i * 3.71 + rx) + rand() - 0.5
      const x = sin(a) * (rx + flake * 0.24)
      const y = cos(a) * (ry + flake * 0.23) - Math.max(0, abs(i) - 16) * 0.59
      const outcrop = Math.min(1, (rx - 2.56) * 0.5) * (0.8 * sin(i + rx) + flake)
      // A notch in the left skyline lets the sun through onto the approach.
      const notch = Math.max(0, Math.min(1, (-x - 2.9) * 0.59))
      const p = at(x, y * (1 - notch * 0.44), z + outcrop * (z > 1 ? 0.14 : 0.57))
      const j = row.length
      row.push(batch.vertex(p, i * 0.16, (rx - z) * 0.34, 7, light * (0.97 + flake * 0.24), 0))
      if (j && prev) batch.quad(prev[j - 1], prev[j], row[j], row[j - 1])
    }
    prev = row
  }

  // Flank the entrance with asymmetric buttresses and a distant broken ridge.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 9; i++)
      boulder(
        batch,
        at(sign * (5.6 + i * 1.34), -0.46, 1.1),
        1.25,
        4 + rand() * (sign < 0 ? 1.64 : 4),
        7,
        rand,
        0,
      )
    for (let i = 0; i < 13; i++) {
      const size = 0.49 + rand() * 0.93
      const x = sign * (2.96 + size + rand() * 2.42)
      boulder(
        batch,
        at(x, 0.83 * rand(), -0.93 - rand() * 1.84),
        size,
        1.51 + rand() * (sign < 0 ? 1.28 : 3.66),
        7,
        rand,
        0,
      )
    }
  }
}

function floor(batch, at, rand) {
  let prev
  for (let i = 0; i <= 22; i++) {
    const row = []
    const z = i * 0.5 - 8.2
    for (let j = -17; j <= 17; j++) {
      const x = j * 0.48
      const slope = Math.max(0, abs(x) - 1.55)
      const y = -0.4 + 0.07 * rand() + slope * (0.1 + 0.25 * rand()) - Math.max(z, 0) ** 2 * 0.49
      const light = (0.48 + 0.37 * rand()) * (z < -1.6 ? 1 : 0.55)
      const k = row.length
      row.push(batch.vertex(at(x, y, z), x * 0.48, z * 0.42, 8, light, 0))
      if (prev && k) batch.quad(prev[k - 1], prev[k], row[k], row[k - 1])
    }
    prev = row
  }

  for (const sign of [-1, 1]) {
    // Catwalks beside the ties. End the last boards before the drop.
    for (const x of [1.34, 2.06])
      batch.beam(at(sign * x, -0.32, -8), at(sign * x, -0.32, 1.89), 0.15, 0.24, 1, 0.67, 0)
    for (let i = 0; i < 30; i++) {
      const z = i * 0.322 - 7.66
      const y = -0.165 + rand() * 0.015
      batch.beam(
        at(sign * 1.14, y, z),
        at(sign * (2.21 + rand() * 0.12), y, z + rand() * 0.014),
        0.269 + rand() * 0.04,
        0.11,
        1,
        (0.62 + rand() * 0.25) * (z > -1.4 ? 0.57 : 1),
        0.06,
      )
    }
    for (let i = 0; i < 44; i++) {
      const size = rand() ** 2 * 0.59 + 0.08
      const x = sign * (2.19 + size * 0.94 + rand() * 1.21)
      boulder(batch, at(x, -0.11, -rand() * 7.1), size, size * (0.63 + rand()), i % 4 ? 7 : 8, rand, 0)
    }
  }
}

function lantern(batch, at, x, y, z, rand) {
  const origin = at(x, y, z)
  const casing = (rings, light, heat) => loft(batch, origin, rings, 8, 3, rand, 0, light, heat)
  casing(
    [
      [-0.28, 0.015],
      [-0.22, 0.16],
      [-0.17, 0.175],
      [-0.14, 0.118],
    ],
    0.87,
    0.58,
  )
  loft(
    batch,
    origin,
    [
      [-0.16, 0.106],
      [-0.08, 0.142],
      [0.15, 0.119],
    ],
    8,
    11,
    rand,
    0,
  )
  casing(
    [
      [0.123, 0.122],
      [0.14, 0.215],
      [0.22, 0.115],
      [0.28, 0.083],
      [0.286, 0.019],
    ],
    0.85,
    0.34,
  )
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * PI * 0.5
    const p = (h) => at(x + 0.151 * sin(a), y + h, z + 0.151 * cos(a))
    batch.beam(p(-0.179), p(0.151), 0.023, 0.023, 3, 0.67, 0.57)
  }
  batch.beam(at(x, y + 0.26, z), at(x, y + 0.56, z), 0.043, 0.049, 3, 1.21, 0.1)
}

function gantry(batch, at, z, rand, front) {
  const normal = at(0, 0, 1).sub(at(0, 0, 0))
  const span = front ? 2.05 : 2.34
  const top = front ? 3.05 : 3.37
  const sun = front ? 1.29 : 0.49
  const timber = (a, b, w, h) => batch.beam(a, b, w, h, 1, sun, front ? 0.38 : 0.11, normal)
  const pin = (x, y) =>
    batch.beam(at(x, y, z - 0.236), at(x, y, z - 0.357), 0.073, 0.073, 2, 0.86 * sun, 0.17)
  timber(at(-span - 0.68, top, z), at(span + 0.68, top, z), 0.47, 0.53)
  for (const sign of [-1, 1]) {
    const p = (dx, y, dz = 0) => at(sign * (span + dx), y, z + dz)
    timber(p(0.11, -1.17), p(0, top - 0.18), 0.39, 0.44)
    timber(p(0, top - 1.2), p(-1.03, top - 0.105), 0.215, 0.35)
    for (const h of [0.1, top - 1.22, top - 0.38]) {
      const offset = (top - h) * 0.028
      batch.beam(p(offset, h - 0.097), p(offset, h + 0.097), 0.43, 0.51, 3, 0.57 * sun, 0.19, normal)
      pin(sign * (span + offset), h)
    }
    for (const offset of [0, -0.875, 0.467]) {
      batch.beam(p(offset - 0.095, top), p(offset + 0.095, top), 0.5, 0.57, 3, 0.69 * sun, 0.12, normal)
      for (const dy of [-0.132, 0.132]) pin(sign * (span + offset), top + dy)
    }
    if (front) {
      batch.beam(p(0.12, 2.38, -0.33), p(-0.57, 2.38, -0.33), 0.07, 0.09, 3, 1.02, 0.52, normal)
      batch.beam(p(0, 2.39, -0.38), p(0, 2.39), 0.088, 0.084, 2, 1.1, 0.23)
      lantern(batch, at, sign * (span - 0.48), 1.82, z - 0.33, rand)
      timber(p(0, top - 0.37, 0.1), p(0.3, top + 0.03, 2.8), 0.24, 0.26)
    }
  }
}

// Ferns on the banks, broad leaves on the wet rim and hanging runners.
function vegetation(batch, at, rand) {
  function cluster(p, size, fern) {
    for (let j = 0; j < 7; j++) {
      const scale = size * (0.64 + rand() * 0.47)
      blade(
        batch,
        p,
        j * 2.4 + rand() * 0.34,
        scale,
        scale * (j * 0.17 - 0.36),
        scale * (fern ? 0.21 : 0.139),
        0.1 + rand() * 0.69,
        rand,
        fern,
      )
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const p = at(side * (2.49 + rand() * 0.65), 0.035, -0.81 - i * 0.83)
      cluster(p, 0.62 + rand() * 0.58, i % 3 === 0)
      if (i === 2 || i === 4)
        for (let j = 0; j < 5; j++)
          blade(batch, p, j * 1.62, 0.16 + rand() * 0.24, 0.54 + rand() * 0.23, 0.059, 2, rand)
    }
    for (let i = 0; i < 6; i++) {
      const x = side * (i * 0.55 + rand() * 0.33)
      const y = 4.48 * Math.sqrt(1 - (x / 3.7) ** 2)
      const p = at(x, y, -0.73)
      boulder(batch, p, 0.37 + rand() * 0.37, 0.4 + rand() * 0.53, 7, rand, 0)
      cluster(at(x, y + 0.22, -1.08), 0.48 + rand() * 0.37, i === 3)
      const n = 3 + Math.floor(rand() * 7)
      let last = p
      for (let j = 1; j <= n; j++) {
        const q = at(x + 0.13 * sin(i + j * 0.73), y - j * 0.173, -1.33 + 0.09 * sin(i + j * 0.5))
        batch.beam(last, q, 0.027, 0.025, 1, 0.58, 0)
        blade(batch, q, (j % 2 ? 1 : -1) * 1.07, 0.12 + 0.18 * rand(), -0.19, 0.082, rand() * 0.69, rand)
        last = q
      }
    }
  }
}

export function entrance(batch, at) {
  const rand = seed(41803)
  escarpment(batch, at, rand)
  floor(batch, at, rand)
  gantry(batch, at, -0.75, rand, true)
  gantry(batch, at, 2, rand, false)
  vegetation(batch, at, rand)
  // Bent palm silhouettes behind the lower ridge.
  for (const [x, h] of [
    [-5.1, 4.45],
    [-6.9, 5.25],
    [-8.55, 4.9],
  ]) {
    loft(
      batch,
      at(x, 0, 0),
      [
        [0, 0.25],
        [2, 0.17, -0.13],
        [3.3, 0.12, 0.04],
        [h, 0.086, 0.37],
      ],
      7,
      1,
      rand,
      0.09,
      0.84,
      0,
    )
    for (let i = 0; i < 10; i++)
      blade(
        batch,
        at(x + 0.37, h, 0),
        i * 2.4,
        1.27 + rand() * 0.55,
        rand() - 0.75,
        0.29,
        0.21 + rand() * 0.5,
        rand,
        true,
      )
  }
}
