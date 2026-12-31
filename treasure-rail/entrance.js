import { seed } from './surface.js'
import { boulder, loft } from './landmarks.js'

const { abs, sin, cos, PI } = Math

// Enclose the boarding platform all the way behind the rider. Fold the
// last rings out into the first section of the steep tunnel.
function cavern(batch, at, rand) {
  let prev
  for (let j = 0; j <= 18; j++) {
    const z = -6.2 + j * 0.48
    const row = []
    for (let i = -22; i <= 22; i++) {
      const a = Math.max(-1.55, Math.min(1.55, (i * PI) / 34))
      const seam = 0.22 * sin(i * 1.7 + cos(j)) + 0.12 * cos(j * 3.33 + i * 0.48) + 0.18 * rand()
      const r = 3.18 + 0.43 * cos(z) + seam
      const x = sin(a) * r
      const y = 1.1 + cos(a) * (3.21 + seam) - Math.max(0, abs(i) - 16) * 0.82
      const light = 0.65 + 0.54 * rand()
      row.push(batch.vertex(at(x, y, z), i * 0.19, z * 0.32, 0, light, 0.17))
      const n = row.length - 1
      if (n && prev) batch.quad(prev[n - 1], prev[n], row[n], row[n - 1])
    }
    prev = row
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 26; k++) {
      const z = -4.8 + k * 0.29
      const r = 0.49 + rand() * 0.62
      boulder(
        batch,
        at(side * (2.62 + r * 0.83), -0.53 + rand() * 3.45, z),
        r,
        1.2 + rand() * 1.9,
        0,
        rand,
        0.21,
      )
      if (k % 2 === 0)
        boulder(batch, at(side * (1.7 + rand()), 4.14 + 0.25 * rand(), z), 0.58, 0.95 + rand(), 0, rand, 0.12)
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
      boulder(batch, at(x, -0.11, -rand() * 7.1), size, size * (0.63 + rand()), i % 4 ? 0 : 8, rand, 0.23)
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

export function entrance(batch, at) {
  const rand = seed(41803)
  cavern(batch, at, rand)
  floor(batch, at, rand)
  gantry(batch, at, -0.75, rand, true)
  gantry(batch, at, 2, rand, false)
  for (const side of [-1, 1]) {
    // Forged eye plates are centred on the fixed ends of the chain.
    const pin = (x, y, z) => at(side * x, y, z)
    batch.beam(pin(2.09, 1.16, -1.02), pin(2.09, 1.65, -1.02), 0.4, 0.1, 3, 0.88, 0.36)
    for (const h of [1.26, 1.54])
      batch.beam(pin(2.09, h, -1.06), pin(2.09, h, -1.14), 0.076, 0.076, 2, 0.94, 0.17)
    batch.beam(pin(2.09, 1.41, -1.11), pin(1.91, 1.41, -1.17), 0.12, 0.12, 2, 0.88, 0.23)
  }
}
