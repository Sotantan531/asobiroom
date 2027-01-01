import { seed } from './surface.js'
import { stem, torch } from './timbering.js'
import { boulder, loft, blade } from './landmarks.js'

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
      const y = 1.1 + cos(a) * (3.21 + seam + Math.max(0, z + 0.36) * 0.95) - Math.max(0, abs(i) - 16) * 0.82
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

function gantry(batch, at, z, rand) {
  const normal = at(0, 0, 1).sub(at(0, 0, 0))
  const span = 2.05
  const top = 3.17
  const sun = 1.29
  const timber = (a, b, w, h) => batch.beam(a, b, w, h, 1, sun, 0.38, normal)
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
    {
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
  gantry(batch, at, -0.75, rand)
  for (const side of [-1, 1]) {
    // Stone jambs stay fixed when the relief rises into the vault.
    for (let j = 0; j < 4; j++)
      boulder(
        batch,
        at(side * (2.92 + 0.15 * sin(j)), 0.06 + 1.42 * j, 5.84),
        1.38 + 0.16 * rand(),
        1.75 + 0.24 * rand(),
        0,
        rand,
        0.12,
      )
    torch(batch, (x, y, z) => at(x, y, z + 4.53), side * 2.47, 2.36, -0.41, 1.28)
    // The fine roots hug the weathered face and catch the opening light.
    for (let i = 0; i < 5; i++) {
      const vine = []
      const shift = i * 0.213
      const h = 3.88 + rand() * 1.95
      for (let j = 0; j <= 24; j++) {
        const y = 5.24 - (h * j) / 24
        const x = 1.97 + shift + 0.18 * cos(j * 0.43 + i * 0.35) + 0.094 * sin(1.061 * j + 7.2 * i)
        const point = at(side * x, y, 4.95 - 0.14 * i - 0.28 * sin(j * 0.53 + i))
        vine.push(point)
        if (j > 4 && j < 23 && (i + j) % 7 === 0) {
          for (let v = 0; v < 3; v++)
            blade(batch, point, v * 2.09 + i, 0.35 + rand() * 0.35, -0.28, 0.13, 0.22 + 0.35 * rand(), rand)
        }
      }
      stem(batch, vine, 0.031 + 0.014 * i, 6, 1, 0.82, 0, 0.47)
    }
    // Forged eye plates are centred on the fixed ends of the chain.
    const pin = (x, y, z) => at(side * x, y, z)
    batch.beam(pin(2.09, 1.16, -1.02), pin(2.09, 1.65, -1.02), 0.4, 0.1, 3, 0.88, 0.36)
    for (const h of [1.26, 1.54])
      batch.beam(pin(2.09, h, -1.06), pin(2.09, h, -1.14), 0.076, 0.076, 2, 0.94, 0.17)
    batch.beam(pin(2.09, 1.41, -1.11), pin(1.91, 1.41, -1.17), 0.12, 0.12, 2, 0.88, 0.23)
  }
}

// Eroded sandstone gate carved into the brow of the drop. From the
// platform the protruding snout and cheekbones frame the dark opening.
// Once under the ledge, its underside hides the descent until the lip.
export function gateRelief(batch, at) {
  const rand = seed(21812)
  function stone(x, y, z, w, h, d, tilt, light, ridge = 0) {
    const rows = 11,
      n = 22
    const phase = rand() * PI
    let previous
    const shape = (t) => Math.sign(t) * Math.abs(t) ** 0.82
    for (let i = 0; i <= rows; i++) {
      const v = i / rows
      const phi = (v - 0.5) * PI
      const yy = shape(sin(phi)),
        radius = shape(cos(phi))
      const ring = []
      for (let j = 0; j <= n; j++) {
        const angle = (j / n - 0.5) * 2 * PI
        const chips =
          1 +
          0.041 * sin(5 * angle + phi + phase) +
          0.017 * cos(9 * angle - 2.6 * phi + phase) +
          0.019 * cos(11 * angle + 4 * phi)
        const flute = ridge * Math.max(0, cos(angle)) * Math.cos(16 * angle + 0.62 * sin(phi * 3))
        const dx = w * radius * shape(sin(angle)) * chips
        const dy = h * yy * (1 + (chips - 1) * 0.52)
        const dz = d * radius * shape(cos(angle)) * (chips + flute)
        const p = at(x + dx * cos(tilt) - dy * sin(tilt), y + dx * sin(tilt) + dy * cos(tilt), z - dz)
        ring.push(batch.vertex(p, (j / n) * 2.13, v * 0.83, 0, light * (0.52 + 0.66 * v + flute), 0.025))
        if (j && previous) {
          if (i === 1) batch.index.push(previous[j - 1], ring[j], ring[j - 1])
          else if (i === rows) batch.index.push(previous[j - 1], previous[j], ring[j])
          else batch.quad(previous[j - 1], previous[j], ring[j], ring[j - 1])
        }
      }
      previous = ring
    }
  }
  stone(0, 5.28, 0.46, 2.68, 2.29, 1.64, 0, 0.95, 0.068)
  stone(0, 2.96, 0.35, 2.74, 0.846, 1.58, 0, 0.63)
  for (const side of [-1, 1]) {
    stone(side * 2.38, 3.17, 0.021, 0.87, 1.48, 1.48, side * 0.06, 0.84)
    stone(side * 2.08, 3.43, -0.32, 1.02, 1.17, 1.26, side * 0.34, 0.94)
    stone(side * 1.34, 3.74, -1.1, 0.87, 0.42, 0.68, side * 0.12, 0.32)
    stone(side * 1.39, 3.65, -1.54, 0.49, 0.299, 0.396, side * 0.18, 0.71)
    stone(side * 1.13, 4.19, -1.17, 1.26, 0.53, 0.822, side * 0.237, 1.04, 0.101)
    stone(side * 1.47, 2.891, -0.93, 0.784, 0.616, 0.634, -side * 0.46, 0.892)
    stone(side * 1.64, 2.13, -1.11, 0.258, 0.629, 0.327, -side * 0.12, 0.81)
  }
  stone(0, 3.94, -1.11, 0.625, 1.15, 0.736, -0.024, 0.92, 0.04)
  stone(0, 3.07, -1.47, 1.37, 0.664, 1.14, 0.042, 1.19)
  for (const k of [-1, 1]) {
    stone(0.61 * k, 2.827, -2.359, 0.224, 0.125, 0.099, k * 0.226, 0.54)
    stone(0.565 * k, 2.49, -1.434, 0.991, 0.353, 0.616, k * -0.066, 0.79)
    // The brow scroll and lower lid are cut at two depths. Terminate
    // both ends inside the stone so the lower edges can cast a shadow.
    for (const [x, y, z, r] of [
      [1.46, 4.39, -1.865, 0.45],
      [0.83, 4.21, -1.947, 0.293],
    ]) {
      const curl = [],
        profile = []
      for (let i = 0; i <= 22; i++) {
        const theta = i * 0.329 - 2.34,
          amp = r * (1 - i * 0.033)
        curl.push(
          at(
            k * (x + amp * cos(theta)),
            y + amp * sin(theta),
            z + 0.33 * (1 - Math.min(1, i / 4, (22 - i) / 4)),
          ),
        )
        profile.push(0.137 - 0.0036 * i)
      }
      stem(batch, curl, profile, 7, 0, 1.05, 0.023)
    }
    const lid = []
    for (let i = 0; i <= 10; i++) {
      const u = i / 10
      lid.push(at(k * (0.79 + 1.23 * u), 3.41 + 0.22 * u + 0.59 * (u - 0.5) ** 2, -1.59 - 0.28 * sin(u * PI)))
    }
    stem(batch, lid, 0.097, 7, 0, 0.89, 0.018)
    for (let j = 0; j < 4; j++) {
      const a = (j + 0.54) * 0.325
      stone(
        k * a,
        5.27 - 0.08 * j,
        -1.17 + 0.13 * a,
        0.139,
        0.64 - 0.06 * j,
        0.295,
        k * (a * 0.38),
        1.06,
        0.065,
      )
    }
  }
}
