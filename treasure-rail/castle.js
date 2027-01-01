import { Carving } from './temple-geometry.js'
import { riverRail } from './ride.mjs'
import { seed } from './surface.js'

// The ice palace shares the existing draw distance, switch, bridge and
// treasury. Its pointed vaults begin at the underside of the lake.
const ice = 14,
  roof = 15,
  snow = 16,
  lamp = 17,
  silver = 18
const sides = [-1, 1]
const { sin, cos, PI } = Math
function rib(g, x, y, z, w, h, width, depth, m) {
  const ring = (a) => {
    const t = (a * PI) / 2
    const px = x + w * sin(t)
    const py = y + h * cos(t) * (1 - 0.4 * Math.abs(a))
    const dx = width * sin(t)
    const dy = width * cos(t)
    return [
      [px, py, z],
      [px + dx, py + dy, z],
      [px + dx, py + dy, z - depth],
      [px, py, z - depth],
    ]
  }
  let row = ring(-1)
  for (let i = -7; i <= 8; i++) {
    const next = ring(i / 8)
    g.strip(row, next, m)
    row = next
  }
}

function crystal(g, x, y, z, r, height) {
  g.lathe(
    x,
    z,
    [
      [y, 0.92 * r],
      [y - height * 0.19, r, snow],
      [y - height * 0.34, r * 0.57, ice],
      [y - height, 0.004, silver],
    ],
    6,
  )
}

// Six faceted arms with a split at the tip. The same insignia repeats at
// the entrance and on the mullions, where light crosses the vault.
function flake(g, x, y, z, r) {
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    const point = (u, v, w) => [
      x + r * (u * cos(a) + v * sin(a)),
      y + r * (v * cos(a) - u * sin(a)),
      z + w * r,
    ]
    for (const k of sides) {
      g.face(
        [point(0, 0, 0.15), point(0.084 * k, 0.32, 0.06), point(0.049 * k, 0.82, 0.05), point(0, 1, 0)],
        k === 1 ? snow : lamp,
      )
      g.face(
        [point(0, 0.41, 0.081), point(0, 0.55, 0.08), point(0.36 * k, 0.796, 0), point(0.34 * k, 0.68, 0)],
        silver,
      )
    }
  }
}

function bay(g, near, rand) {
  for (let i = 0; i < 8; i++) {
    g.block(0, -0.564, i - 3.5, 7.51, 0.664, 1, ice, 0)
    g.block(0, 5.69, i - 3.5, 7.51, 0.71, 1, roof, 0)
  }
  for (const z of [-3.78, 0.22]) {
    rib(g, 0, 2.67, z, 2.54, 2.27, 0.38, 0.41, ice)
    if (near) rib(g, 0, 2.67, z + 0.038, 2.54, 2.27, 0.082, 0.46, silver)
    for (const s of sides) {
      g.block(s * 3.78, 2.44, z + 1.78, 0.55, 5.9, 4, roof, 0)
      g.block(s * 3.48, 2.84, z + 1.78, 0.14, 4.28, 2.49, ice)
      for (const i of [-1, 0, 1]) {
        const h = i ? 2.08 : 3.32
        g.block(s * 3.395, 2.46, z + 1.78 + i * 0.58, 0.067, h, 0.34, lamp)
        g.block(s * 3.35, 2.46, z + 1.78 + i * 0.58, 0.044, h, 0.083, roof)
      }
      const x = s * 2.83
      g.lathe(
        x,
        z - 0.205,
        [
          [-0.36, 0.61],
          [0.27, 0.62, roof],
          [0.43, 0.53, snow],
          [0.59, 0.32, silver],
          [2.4, 0.27, ice],
          [2.53, 0.43, silver],
          [2.74, 0.41, snow],
          [3.69, 0.57, ice],
          [5.49, 0.54, roof],
        ],
        near ? 10 : 6,
      )
      g.block(s * 3.21, 0.08, z + 1.78, 0.98, 0.55, 4, ice)
      g.block(s * 3.18, 0.36, z + 1.78, 1.01, 0.08, 4, snow)
      if (!near) continue
      // Clusters of prismatic ice grow up from the sills. Cut and tip
      // each crystal individually, keeping a clear bore for the cart.
      for (let i = 0; i < 7; i++) {
        const pos = g.position.length
        const dx = s * (2.86 + rand() * 0.31)
        const dz = z + 0.67 + i * 0.36
        const r = 0.081 + rand() * 0.123
        const h = 0.23 + rand() * 0.65 + 0.28 * (1 - Math.abs(i - 3) / 3)
        g.lathe(
          dx,
          dz,
          [
            [0.11, r * 1.17],
            [0.41, r, roof],
            [0.32 + h * 0.76, r, ice],
            [0.34 + h * 0.91, 0.57 * r, ice],
            [0.33 + h, 0.006, silver],
          ],
          6,
        )
        const lean = s * (rand() - 0.72) * 0.32
        const twist = (rand() - 0.5) * 0.56
        for (let j = pos; j < g.position.length; j += 3) {
          g.position[j] += (g.position[j + 1] - 0.34) * lean
          g.position[j + 2] += (g.position[j + 1] - 0.34) * twist
        }
      }
      for (const h of [0.62, 2.31, 3.61]) {
        const r = h > 3 ? 0.6 : 0.324
        g.lathe(
          x,
          z - 0.205,
          [
            [h - 0.026, r],
            [h + 0.02, r + 0.031, silver],
            [h + 0.041, r, snow],
          ],
          12,
        )
      }
      for (let j = 1; j <= 7; j++) {
        const a = j * 0.27
        crystal(g, s * a, 5.12 - a * 0.43, z - 0.148, 0.069 + rand() * 0.084, 0.29 + rand() * 0.73)
      }
      flake(g, x, 1.8, z + 0.146, 0.42)
    }
    flake(g, 0, 4.53, z + 0.12, 0.57)
  }
}

export function palaceHall(near) {
  const g = new Carving()
  bay(g, near, seed(620))
  return g.geometry()
}

// Use the actual crossbeams of both routes as attachments. The two
// halves share the ceiling at the switch but diverge as the cart banks.
export function palaceEaves(eaves) {
  const g = new Carving(),
    rand = seed(180)
  for (const { from, to } of eaves) {
    const dx = to[0] - from[0],
      dz = to[2] - from[2]
    const n = Math.floor(Math.hypot(dx, dz) * 2.47)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.28 + rand() * 0.44) / n
      const r = 0.05 + rand() * 0.084
      const h = 0.15 + (0.36 + 0.64 * Math.abs(2 * t - 1)) * rand() * 0.99
      crystal(g, from[0] + t * dx, from[1] + 0.026, from[2] + t * dz, r, h)
    }
  }
  return g.geometry()
}

// The walls of this atrium stay plumb while the railway pulls out of
// the dive. Level balconies and hanging icicles give the eye a
// fixed horizon, even before the exit hall is visible.
export function palaceDescent(entrance) {
  const g = new Carving(),
    rand = seed(3905)
  const length = entrance - riverRail.arcEnd
  for (let i = 0; i < 3; i++) {
    const offset = 4 + 8 * i
    const start = g.position.length
    bay(g, i < 2, rand)
    for (let j = start; j < g.position.length; j += 3) g.position[j + 2] += offset
  }
  const start = g.position.length
  const front = 24 - length
  const width = 5.89
  // Deep frozen floor under the final arc. The first complete rib of
  // the level gallery meets the arch on the far side of the well.
  // Fit the well to the actual join. Extending the run into the hall can
  // move its first bay several metres relative to the end of the arc.
  const lip = front - 0.45
  g.block(0, -1.33, (13.8 + lip) / 2, 13.1, 1.64, 13.8 - lip, ice)
  g.block(0, 12.36, front - 0.32, 13.2, 14.25, 0.77, roof)
  g.block(0, 8.91, 12.26, 13.2, 22.73, 1, ice)
  for (const side of sides) {
    g.block(side * width, 8.91, (12.45 + lip) / 2, 0.66, 22.73, 12.45 - lip, roof)
    g.block(side * 4.36, 0.02, (4.12 + lip) / 2, 2.5, 1.38, 4.12 - lip, ice)
    for (const h of [5.18, 9.88, 14.58, 19.28]) {
      g.block(side * 5.21, h, (4.1 + lip) / 2, 1.55, 0.46, 4.1 - lip, ice)
      g.block(side * 5.03, h + 0.21, (4 + lip) / 2, 1.31, 0.12, 4 - lip, snow)
    }
    g.block(side * 4.59, 2.4, front - 0.18, 2.47, 6.1, 0.51, ice)
    for (const z of [4.68, 8.19, 11.62]) {
      const x = side * 4.91
      g.lathe(
        x,
        z,
        [
          [-0.66, 0.77],
          [0.2, 0.83, roof],
          [0.42, 0.85, snow],
          [0.65, 0.58, silver],
          [4.58, 0.45, ice],
          [4.82, 0.62, silver],
          [5.06, 0.54, roof],
          [9.34, 0.44, ice],
          [9.6, 0.7, silver],
          [9.81, 0.44, roof],
          [14.16, 0.43, ice],
          [14.52, 0.68, snow],
          [14.89, 0.54, silver],
          [19.06, 0.41, ice],
          [19.38, 0.83, snow],
        ],
        8,
      )
      for (const h of [2.4, 7.1, 11.8, 16.5]) {
        for (const k of [-1, 0, 1]) {
          const height = k === 0 ? 3.44 : 2.41
          g.block(side * 5.43, h, z - 1.73 + k * 0.55, 0.19, height, 0.46, lamp)
          g.block(side * 5.29, h, z - 1.73 + k * 0.55, 0.12, height + 0.1, 0.078, ice)
        }
      }
    }
    for (const h of [5.18, 9.88, 14.58, 19.28]) {
      g.block(side * 5.21, h, 8.19, 1.55, 0.46, 8.19, ice)
      g.block(side * 5.03, h + 0.21, 8.19, 1.31, 0.12, 8.38, snow)
      for (let j = 0; j < 16; j++) {
        crystal(
          g,
          side * (4.65 + rand() * 0.31),
          h - 0.19,
          4.38 + j * 0.45,
          0.097 + 0.082 * rand(),
          0.32 + rand() * 0.93,
        )
      }
    }
    g.block(side * 3.1, 11.8, front + 0.08, 0.76, 13.06, 0.37, ice)
    g.block(side * 3.1, 11.8, front + 0.31, 0.124, 13.06, 0.17, lamp)
    for (const k of [1, 2, 3]) {
      g.block(side * k * 1.32, 10.31, 11.74, 0.27, 19.06, 0.31, silver)
      g.block(side * k * 1.32, 10.31, 11.54, 0.12, 19.06, 0.14, lamp)
    }
  }
  for (const h of [5.18, 9.88, 14.58]) {
    g.block(0, h + 0.29, front + 0.08, 10.3, 0.64, 0.66, ice)
    g.block(0, h + 0.55, front + 0.41, 10.3, 0.117, 0.26, snow)
    g.block(0, h, 11.41, 11.45, 0.42, 1.05, silver)
    g.block(0, h + 0.23, 11.32, 11.44, 0.09, 1.21, snow)
    flake(g, 0, h + 2.51, front + 0.37, 1.47)
    for (let j = 0; j < 26; j++)
      crystal(g, -4.28 + j * 0.336, h + 0.075, front + 0.37, 0.125, 0.31 + rand() * 0.66)
  }
  // The floor rosette is seen almost face-on from the vertical track.
  const plate = g.position.length
  flake(g, 0, 0, 0, 3.21)
  for (let j = plate; j < g.position.length; j += 3) {
    const y = g.position[j + 1]
    g.position[j + 1] = -0.43 + g.position[j + 2] * 0.27
    g.position[j + 2] = 8.14 - y
  }
  for (let j = start; j < g.position.length; j += 3) g.position[j + 2] += length
  return g.geometry()
}
