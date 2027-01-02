import * as T from '../billiards/vendor/three.module.min.js'

const { sin, cos, PI, min, sqrt } = Math
const stone = 0,
  bronze = 1,
  gold = 2,
  dark = 3,
  pale = 4,
  light = 5,
  pavement = 6,
  jade = 7

// One draw per architectural bay. The second channel is baked accessibility.
// Flat faces meet at real chamfers, including the curved mouldings of the basin.
export class Carving {
  position = []
  finish = []
  index = []

  face(points, m, ao = 1) {
    const base = this.position.length / 3
    for (const p of points) {
      this.position.push(...p)
      this.finish.push(m, ao)
    }
    for (let i = 2; i < points.length; ++i) this.index.push(base, base + i - 1, base + i)
  }
  strip(a, b, m, ao = 1) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      this.face([a[i], b[i], b[j], a[j]], m, ao)
    }
  }
  block(x, y, z, w, h, d, m = stone, bevel = 0.032, ao = 1) {
    const a = w * 0.5,
      b = d * 0.5,
      u = y - h * 0.5,
      v = y + h * 0.5
    const r = min(bevel, a * 0.37, b * 0.37, h * 0.34)
    const row = (level, delta) => {
      const l = a - delta,
        k = b - delta,
        t = r - delta * 0.5
      const pts = r
        ? [
            [-l + t, -k],
            [l - t, -k],
            [l, -k + t],
            [l, k - t],
            [l - t, k],
            [-l + t, k],
            [-l, k - t],
            [-l, -k + t],
          ]
        : [
            [-l, -k],
            [l, -k],
            [l, k],
            [-l, k],
          ]
      return pts.map(([dx, dz]) => [x + dx, level, z + dz])
    }
    const lo = row(u, 0),
      hi = row(v - r, 0)
    this.strip(lo, hi, m, ao)
    if (r) this.strip(hi, row(v, r), m, ao)
    this.face(row(v, r).reverse(), m, ao)
    this.face(lo, m, ao * 0.44)
  }
  lathe(x, z, profile, n = 24) {
    let row
    for (const [h, r, m, ao] of profile) {
      const next = Array.from({ length: n }, (_, i) => {
        const a = (i * PI * 2) / n
        return [x + cos(a) * r, h, z + sin(a) * r]
      })
      if (row) this.strip(row, next, m, ao)
      row = next
    }
  }
  // The split line of the sun is also the edge of each moving door leaf.
  sun(x, y, z, size, side = 0, n = 16, core = gold) {
    const point = (angle, r, t) => [x + sin(angle) * r * size, y + cos(angle) * r * size, z + t * size]
    const count = side ? n / 2 : n
    const rings = [
      [0.006, 0.24, core],
      [0.184, 0.225, core],
      [0.32, 0.17, core],
      [0.36, 0.123, gold],
      [0.39, 0.17, pale],
      [0.43, 0.156, gold],
      [0.45, 0.03, bronze],
    ]
    for (let i = 0; i < count; i++) {
      const a = ((i + (side === -1 ? n / 2 : 0)) * 2 * PI) / n,
        b = a + (2 * PI) / n
      for (let j = 1; j < rings.length; j++) {
        const [r, h, m] = rings[j],
          [u, v] = rings[j - 1]
        this.face([point(a, u, v), point(b, u, v), point(b, r, h), point(a, r, h)], m)
      }
      this.face([[x, y, z + 0.24 * size], point(b, 0.006, 0.24), point(a, 0.006, 0.24)], core)
      const tip = point((a + b) / 2, i % 2 ? 0.77 : 1, 0.018)
      const ridge = point((a + b) / 2, 0.48, 0.148)
      const left = point(a, 0.403, 0.02),
        right = point(b, 0.403, 0.02)
      this.face([left, ridge, tip], gold)
      this.face([tip, ridge, right], gold, 0.68)
      this.face([left, right, ridge], bronze)
    }
    if (side) {
      for (const a of [0, PI]) {
        for (let j = 1; j < rings.length; j++) {
          const [r, h] = rings[j],
            [u, v] = rings[j - 1]
          this.face([point(a, u, 0), point(a, r, 0), point(a, r, h), point(a, u, v)], bronze, 0.58)
        }
      }
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.position, 3))
    g.setAttribute('finish', new T.Float32BufferAttribute(this.finish, 2))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}

function brazier(g, x, z, near) {
  g.lathe(
    x,
    z,
    [
      [-0.24, 0.47],
      [-0.2, 0.54, bronze],
      [-0.14, 0.54, gold],
      [-0.1, 0.47, bronze],
      [-0.04, 0.29, gold],
      [0.08, 0.26, bronze],
      [0.12, 0.39, gold],
      [0.24, 0.55, bronze],
      [0.46, 0.645, bronze],
      [0.49, 0.71, gold],
      [0.54, 0.71, gold],
      [0.57, 0.605, pale],
      [0.49, 0.585, bronze],
      [0.49, 0.01, light],
    ],
    near ? 24 : 12,
  )
  if (!near) return
  g.sun(x, 0.306, z + 0.59, 0.23, 0, 12)
  for (const side of [-1, 1]) {
    const centre = x + side * 0.704
    for (let i = 0; i < 12; i++) {
      const ring = (a, r) => [centre + r * cos(a), 0.316 + r * sin(a), 0.1 + z]
      const a = (i * PI) / 6,
        b = a + PI / 6
      const [k, l] = ring(a, 0.131),
        [u, v] = ring(b, 0.131)
      const p = [k, l, z + 0.13],
        q = [u, v, z + 0.13]
      g.face([ring(a, 0.103), ring(b, 0.103), q, p], bronze)
      g.face([p, q, ring(b, 0.156), ring(a, 0.156)], gold)
    }
    g.block(x + side * 0.63, 0.434, z + 0.091, 0.187, 0.117, 0.167, gold)
  }
}

function pillar(g, x, z, near, compact = false) {
  const start = g.position.length
  g.block(x, 5.7, z, 1.86, 11.7, 1.86, stone, 0.12, 0.8)
  for (const [y, w, h, m] of [
    [0.09, 2.61, 0.65, stone],
    [0.523, 2.38, 0.217, bronze],
    [0.764, 2.16, 0.26, stone],
    [0.957, 2.2, 0.14, gold],
    [9.36, 2.25, 0.32, bronze],
    [9.7, 2.55, 0.48, stone],
    [10.126, 2.8, 0.386, gold],
    [10.58, 2.97, 0.52, stone],
  ])
    g.block(x, y, z, w, h, w, m, near ? 0.06 : 0)
  for (let n = 0; n < 4; n++) {
    const y = 2.046 + n * 2.047
    g.block(x, y - 1, z, 2.05, 0.153, 2.05, gold, near ? 0.03 : 0)
    if (!near) continue
    // Relief meanders wrap from the front to the rail-facing surface.
    for (const side of [false, true]) {
      const strip = (a, b, w, h, m) => {
        const s = Math.sign(x)
        if (side) g.block(x - s * 0.974, y + b, z + a, 0.105, h, w, m, 0)
        else g.block(x + a, y + b, z + 0.974, w, h, 0.105, m, 0)
      }
      for (const h of [-0.78, 0.78]) strip(0, h, 1.71, 0.092, gold)
      for (const dir of [-1, 1]) {
        const gild = (a, b, w, h) => strip(a * dir, b * dir, w, h, gold)
        gild(-0.762, -0.052, 0.139, 1.32)
        gild(-0.364, 0.536, 0.655, 0.142)
        gild(-0.1, 0.359, 0.139, 0.268)
        gild(-0.397, 0.233, 0.317, 0.135)
        gild(-0.49, 0.08, 0.133, 0.18)
      }
      strip(0, 0, 0.24, 0.24, bronze)
    }
  }
  if (compact) {
    // The pilasters are built to the same order as the monumental columns.
    // Seat them on the floor, then scale about their own axis.
    for (let i = start; i < g.position.length; i += 3) {
      g.position[i] = x + (g.position[i] - x) * 0.51
      g.position[i + 1] = (g.position[i + 1] + 0.23) * 0.458 - 0.23
      g.position[i + 2] = z + (g.position[i + 2] - z) * 0.51
    }
  }
}

// Each course of the vault projects farther into the aisle than the one
// below it. A cut underside, short reveal and raised lip give the old
// lintels a silhouette from both directions, even on the inside turn.
function corbel(g, x, side, z, height, depth, detailed = true) {
  const cut = (l, y, front) => [x - l * side, height + y, z + front]
  const rows = [
    [0, -1.18, 0.212],
    [0.25, -1.17, 0.242, bronze],
    [0.53, -0.91, 0.263, stone],
    [0.53, -0.806, 0.268, gold],
    [0.75, -0.795, 0.316, bronze],
    [0.96, -0.568, 0.32, stone],
    [0.96, -0.49, 0.325, gold],
    [1.17, -0.481, 0.348, bronze],
    [1.48, -0.196, 0.351, stone],
    [1.48, 0.004, 0.31, bronze],
  ]
  for (let i = 1; i < rows.length; i++) {
    const [l, y, d, m] = rows[i]
    const [r, u, t] = rows[i - 1]
    const a = d * depth,
      b = t * depth
    g.face([cut(r, u, b), cut(l, y, a), cut(l, y, -a), cut(r, u, -b)], m, 0.66)
    for (const k of [-1, 1]) {
      const cheek = [cut(0, u, k * b), cut(l, y, k * a), cut(0, y, k * a)]
      if (r) cheek.splice(1, 0, cut(r, u, k * b))
      g.face(cheek, m)
    }
  }
  if (!detailed) return
  // Sun-carved studs on the sloping cheek, with a recessed outer rim.
  const at = (l, y, z) => cut(l, y, z * depth)
  for (let i = 0; i < 3; i++) {
    const x = 0.223 + i * 0.321,
      y = -1.01 + i * 0.331,
      z = [0.23, 0.305, 0.336][i]
    const jewel = [
      [x - 0.113, y],
      [x, y - 0.106],
      [x + 0.113, y],
      [x, y + 0.106],
    ]
    for (let j = 0; j < 4; j++)
      g.face([at(...jewel[j], z), at(...jewel[(j + 1) % 4], z), at(x, y, z + 0.058)], j < 2 ? bronze : gold)
  }
}

// Two short spans share a single eight-metre draw. Recessed lions alternate
// with fire bowls, leaving a clear sight line between the paired pilasters.
export function corridor(near) {
  const g = new Carving()
  const bevel = near ? 0.035 : 0
  g.block(0, -0.589, 0, 7.5, 0.718, 8, pavement, 0)
  g.block(0, 5.09, 0, 7.59, 0.66, 8, stone, 0, 0.58)
  for (const z of [-3.81, 0.19]) {
    g.block(0, 4.55, z, 7.36, 0.436, 0.69, bronze, bevel)
    g.block(0, 4.323, z, 6.25, 0.076, 0.59, gold, 0)
  }
  for (const s of [-1, 1]) {
    g.block(3.9 * s, 2.25, 0, 0.68, 5.12, 8, stone, 0, 0.77)
    for (const [y, h, m, w] of [
      [0.09, 0.66, bronze, 0.4],
      [0.432, 0.084, gold, 0.48],
      [0.641, 0.046, gold, 0.16],
      [3.27, 0.062, gold, 0.16],
      [3.77, 0.331, bronze, 0.32],
      [3.952, 0.072, gold, 0.42],
      [4.162, 0.325, stone, 0.68],
      [4.336, 0.074, gold, 0.92],
    ])
      g.block(3.56 * s, y, 0, w, h, 8, m, 0)
    for (const z of [-3.81, 0.19]) {
      pillar(g, 3.19 * s, z, near, true)
      corbel(g, 2.83 * s, s, z, 4.331, 1.38, near)
      // A faceted stone socket holds the pale centre of a ceiling boss.
      g.lathe(
        1.886 * s,
        z + 2,
        [
          [4.51, 0.012],
          [4.536, 0.089, pale],
          [4.59, 0.182, gold],
          [4.62, 0.247, bronze],
          [4.748, 0.39, gold],
          [4.79, 0.431, stone],
        ],
        8,
      )
      g.block(0.521 * s, 4.71, z + 2, 0.979, 0.15, 3.037, bronze, bevel)
      g.block(0.963 * s, 4.618, z + 2, 0.068, 0.074, 3.041, gold, 0)
      for (const side of [-1, 1]) {
        g.block(3.505 * s, 1.963, z + 2 + side * 1.115, 0.192, 2.524, 0.086, gold, 0)
        g.block(3.506 * s, 1.963 + side * 1.164, z + 2, 0.178, 0.091, 2.171, gold, 0)
      }
    }
    // Sunburst relief on the wall behind the brazier, facing into the aisle.
    if (near) {
      const from = g.position.length
      g.sun(0, 2.091, 0, 0.971, 0, 16)
      for (let i = from; i < g.position.length; i += 3) {
        const x = g.position[i]
        g.position[i] = s * (3.546 - g.position[i + 2])
        g.position[i + 2] = 2.19 + s * x
      }
    }
    g.block(2.986 * s, 0.074, -1.81, 1.669, 0.608, 2.134, stone, bevel, 0.78)
    g.block(2.986 * s, 0.406, -1.81, 1.719, 0.081, 2.179, gold, bevel)
    g.block(2.986 * s, 0.496, -1.81, 1.653, 0.105, 2.121, stone, bevel, 0.71)
    brazier(g, 2.85 * s, 2.32, near)
  }
  return g.geometry()
}

// Hide the width change behind a solid lintel as the sanctuary opens.
export function threshold() {
  const g = new Carving()
  for (const s of [-1, 1]) {
    g.block(s * 5.727, 2.17, 0, 4.99, 5.17, 0.65, stone, 0.048)
    g.block(s * 3.208, 2.1, 0, 0.23, 4.731, 0.807, gold)
  }
  g.block(0, 7.614, 0, 16.7, 6.32, 0.65, stone, 0.048)
  g.block(0, 4.414, 0, 7.17, 0.31, 0.93, bronze)
  g.block(0, 4.248, 0, 6.81, 0.056, 0.795, gold)
  return g.geometry()
}

// The short treasury beyond the bridge consists of three eight-metre bays.
export function bay(near) {
  const g = new Carving()
  for (const s of [-1, 1]) {
    g.block(8.25 * s, 5.28, 0, 0.66, 11.52, 8, stone, 0, 0.32)
    for (const h of [0.4, 4.45, 7.55, 9.94]) g.block(7.89 * s, h, 0, 0.33, 0.25, 8, bronze, 0)
    g.block(4.03 * s, 11.4, 0, 8.06, 1.2, 8, stone, 0, 0.57)
    g.block(4.14 * s, 10.33, 0, 8.28, 0.91, 1.04, bronze, 0.08)
    g.block(4.08 * s, 9.846, 0, 8.16, 0.105, 1.112, gold, 0)
    g.block(6.2 * s, 9.51, 0, 1.2, 1, 8, bronze, 0.075)
    g.lathe(
      3.9 * s,
      2.7,
      [
        [10.017, 0.008],
        [10.15, 0.266, light],
        [10.29, 0.381, pale],
        [10.31, 0.453, bronze],
        [10.54, 0.761, gold],
        [10.831, 0.97, stone],
      ],
      12,
    )
    pillar(g, 6 * s, 0, near)
    g.block(5.06 * s, 0.101, 2.58, 2.6, 0.719, 2.54, stone, 0.066, 0.8)
    g.block(5.06 * s, 0.46, 2.58, 2.67, 0.121, 2.6, gold)
    g.block(5.06 * s, 0.558, 2.58, 2.56, 0.105, 2.5, stone)
    g.block(5.21 * s, -0.589, 0, 5.58, 0.718, 8, pavement, 0)
    g.block(1.212 * s, -0.589, 0, 2.422, 0.718, 8, pavement, 0)
    brazier(g, 2.85 * s, 2.32, near)
  }
  return g.geometry()
}

export function portal(side) {
  const g = new Carving()
  const plate = (x, y, z, w, h, d, m, b) => g.block((x - 5) * side, y, z, w, h, d, m, b)
  plate(2.5, 4.89, -0.37, 5, 10.312, 0.76, bronze, 0.024)
  plate(2.5, 0.085, 0.031, 4.996, 0.174, 0.234, bronze, 0.029)
  for (const [x, w] of [
    [0.142, 0.28],
    [0.46, 0.146],
    [4.465, 0.139],
    [4.835, 0.33],
  ]) {
    plate(x, 5, 0.126, w, 9.999, 0.256, gold)
  }
  for (const y of [0.317, 0.818, 9.171, 9.676]) plate(2.5, y, 0.171, 4, 0.227, 0.226, gold)
  for (const y of [2.825, 7.166]) {
    plate(2.495, y, 0.052, 3.728, 3.68, 0.138, dark)
    plate(2.495, y, 0.135, 3.441, 3.388, 0.102, bronze)
    for (const dir of [-1, 1]) {
      plate(2.495 + dir * 1.471, y, 0.207, 0.191, 2.974, 0.139, gold)
      plate(2.495, y + dir * 1.481, 0.211, 2.823, 0.204, 0.129, gold)
      plate(2.495 + dir * 1.067, y + dir * 0.57, 0.195, 0.146, 1.371, 0.169, gold)
      plate(2.495 + dir * 0.425, y + dir * 1.131, 0.199, 1.139, 0.191, 0.176, gold)
      plate(2.495 - dir * 0.069, y + dir * 0.898, 0.192, 0.123, 0.372, 0.163, gold)
    }
    g.sun((2.495 - 5) * side, y, 0.31, 0.739, 0, 12)
  }
  for (let i = 0; i < 13; ++i) {
    for (const x of [0.278, 4.799]) plate(x, 0.446 + i * 0.766, 0.256, 0.181, 0.195, 0.115, pale)
  }
  g.sun(-5 * side, 5, 0.352, 4.394, side, 32)
  return g.geometry()
}

export function frame() {
  const g = new Carving()
  for (const s of [-1, 1]) {
    g.block(s * 7, 4.9, -0.36, 4, 10.52, 1.3, stone, 0.13)
    g.block(s * 5.233, 4.9, 0.391, 0.408, 10.497, 0.521, gold)
    g.block(s * 5.565, 4.87, 0.539, 0.238, 10.39, 0.533, bronze)
  }
  g.block(0, 10.296, -0.18, 17.641, 0.49, 1.92, bronze)
  g.block(0, 10.125, 0.605, 11.245, 0.176, 0.436, gold)
  return g.geometry()
}

// A flared sandstone portico straddles the end of the gorge. All heights
// are relative to the track. The last six metres run under a real lintel,
// with a clear opening into the first full-height, eight-metre bay.
export function portico() {
  const g = new Carving()
  const slab = (x, y, z, w, h, d, m = stone, r = 0.066, ao = 1) => g.block(x, y, z, w, h, d, m, r, ao)
  slab(0, -20.4, 2.6, 57, 38.4, 13, stone, 0.1, 0.59)
  slab(0, -0.92, 4.5, 56, 1.38, 9, pavement)
  slab(0, -0.764, 11.75, 12.3, 1.068, 5.5, pavement)
  slab(0, -7.05, 10.8, 12, 12.1, 6.12, stone)
  for (const h of [-1.23, -2.84, -4.41, -6.06, -7.7, -9.45, -11.25]) {
    slab(0, h, 10.87, 12.04, 0.42, 6.22, bronze)
    slab(0, h + 0.204, 10.88, 12.17, 0.118, 6.34, gold)
  }
  for (const x of [-5.44, -2.724, 0, 2.724, 5.44]) slab(x, -17.4, 13.31, 0.831, 32, 1.627, bronze)
  slab(0, -0.715, 14.49, 12.4, 0.313, 0.154, gold)
  // The silhouette steps back in successive, gold-capped courses.
  for (let i = 0; i < 6; i++) {
    const w = 54 - i * 7.12,
      y = 6.8 + i * 1.97,
      z = 1.73 - i * 0.71
    slab(0, y, z, w, 2.1, 8.52, stone, 0.1, 0.82)
    slab(0, y + 0.71, z, w + 0.71, 0.51, 9.12, bronze)
    slab(0, y + 0.931, z, w + 0.88, 0.164, 9.34, gold, 0.028)
    for (let x = -Math.floor(w / 5); x <= Math.floor(w / 5); x++) {
      slab(x * 2.42, y - 0.195, z + 4.278, 0.281, 1.31, 0.19, gold, 0)
    }
  }
  for (const s of [-1, 1]) {
    for (let x = 3; x <= 22; x += 4.6) slab(x * s, -18, 8.97, 1.23, 35, 1.79, bronze, 0.057, 0.52)
    // Side courts under their projecting cornices.
    slab(s * 15.55, 2.72, 2.31, 23.65, 6.083, 4.62)
    slab(s * 4.26, 2.79, 3.12, 1.161, 6.08, 6.32, bronze)
    for (const z of [0.35, 3, 5.8]) {
      slab(s * 3.72, 2.519, z, 0.486, 5.72, 0.57, bronze)
      slab(s * 3.468, 2.496, z, 0.097, 5.64, 0.373, gold)
      slab(s * 1.862, 5.451, z, 3.724, 0.481, 0.57, bronze)
      slab(s * 1.862, 5.204, z, 3.724, 0.113, 0.373, gold)
    }
    for (const x of [5.11, 13.66, 18.1, 22.74]) pillar(g, s * x, 6.2, x < 15)
    for (const y of [1.125, 4.814, 7.26, 9.837]) {
      slab(14.57 * s, y, 4.886, 19.23, 0.52, 0.6, bronze)
      slab(14.57 * s, y + 0.211, 5.221, 19.26, 0.107, 0.11, gold)
    }
    for (let x = 7; x < 23; x += 2.57) slab(s * x, 3.67, 5.29, 0.61, 7.8, 0.47, gold)
    // Tapered obelisks crown both pylons, with solid, faceted gold tips.
    const profile = (w, y) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, z]) => [s * 16 + x * w, y, 4.05 + z * w])
    g.strip(profile(1.741, 8), profile(1.06, 16.36), bronze)
    g.strip(profile(1.065, 16.36), profile(0.001, 19.61), gold)
    for (const h of [10.93, 11.447, 15.79, 16.34]) {
      const w = 5.046 - 0.153 * h
      slab(s * 16, h, 4.05, w, 0.25, w, gold)
    }
    // Two large lions stand clear of the track on their own stone dais.
    for (let i = 0; i < 3; i++)
      slab(
        9.19 * s,
        0.1 + i * 0.54,
        6.52,
        6.56 - i * 0.28,
        0.55,
        5.33 - i * 0.29,
        i === 1 ? gold : stone,
        0.076,
      )
    for (const z of [8.61, 12.5]) {
      const x = s * (z > 10 ? 4.89 : 3.32)
      slab(x, 0.031, z, 1.527, 0.55, 1.527, stone)
      slab(x, 0.309, z, 1.584, 0.16, 1.584, gold)
      // Seat the foot of the turned bowl on the raised plinth.
      const from = g.position.length
      brazier(g, x, z, true)
      for (let i = from + 1; i < g.position.length; i += 3) g.position[i] += 0.621
      // Inlaid thresholds extend the flanking trim out to the gorge.
      slab(s * 2.026, -0.221, z, 0.196, 0.042, 3.949, gold, 0)
    }
    slab(s * 2.026, -0.221, 3.28, 0.196, 0.042, 6.65, gold, 0)
    for (let n = 0; n < 4; n++) {
      const x = 3.794 + n * 0.296,
        z = 6.184 + n * 0.14
      slab(s * x, 2.593, z, 0.27, 5.869, 0.314, n % 2 ? bronze : gold)
    }
  }
  slab(0, 10.97, 5.69, 8.9, 10.6, 2.014, bronze, 0.123)
  slab(0, 10.968, 6.769, 8.11, 9.659, 0.263, dark, 0.068)
  for (const x of [-4.256, 4.256]) slab(x, 11.2, 6.823, 0.228, 10.26, 0.34, gold)
  for (const [y, w, h] of [
    [5.81, 8.53, 0.29],
    [6.22, 8.82, 0.35],
    [15.496, 9.53, 0.35],
    [16.096, 10, 0.713],
    [16.63, 10.27, 0.274],
  ]) {
    slab(0, y, 6.38, w, h, 1.41, gold)
  }
  g.sun(0, 10.84, 6.977, 4.193, 0, 32)
  return g.geometry()
}

export function terminus() {
  const g = new Carving()
  g.face(
    [
      [-8.1, -0.32, 0],
      [8.1, -0.32, 0],
      [8.1, 11.02, 0],
      [-8.1, 11.02, 0],
    ],
    dark,
  )
  return g.geometry()
}

// The nave narrows to the width of a carriage before the fork. All passages
// are lofted on the exact rail integration table. The inner banks begin where
// the two clearances stop overlapping, leaving a solid wedge between routes.
export function crossing({ entry, start, run, end, turn, pose, triple = false }) {
  const g = new Carving()
  const width = 2.67,
    ceiling = 4.46
  const sconces = [],
    eaves = []
  function frame(t, straight = false) {
    const { x, z, yaw } = pose(straight ? 0 : t)
    const c = cos(yaw),
      s = sin(yaw)
    const a = x,
      b = start - t + z
    const w = width + (3.56 - width) * Math.max(0, t / (start - entry)) ** 2
    // Measure clearance normal to each adjacent track. The straight
    // needs one more clearance between a curved wall and the midline.
    const left = straight ? -w : Math.max(-w, -a / (c + Number(triple)))
    return {
      x: a,
      z: b,
      c,
      s,
      w,
      left,
      t,
      at: (side, lateral, y, along = 0) => [
        side * (a + c * lateral - s * along),
        y,
        b + s * lateral + c * along,
      ],
    }
  }
  const first = start - entry,
    last = turn + run - end
  // Locate the first common point of the two inner edges. A rib or
  // endcap here must be shared, otherwise brass mouldings intersect.
  let lo = 0,
    hi = turn
  for (let i = 0; i < (triple ? 25 : 18); i++) {
    const t = (lo + hi) / 2
    const f = frame(t)
    if (f.left === -f.w) hi = t
    else lo = t
  }
  const nose = frame(hi)
  const dividerZ = nose.z - nose.s * width
  const rows = [first, 0, hi, last]
  for (let t = first + 0.58; t < last - 0.1; t += 0.58) rows.push(t)
  const path = rows.sort((a, b) => a - b).map((t) => frame(t))
  const front = path[0].w
  const arms = {}
  function relief(f, side, wall) {
    const p = (z, y, d) => f.at(side, wall * (width - d), 2.703 + y, z)
    // Paired stepped wings in low relief between the crossbeams.
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const line = [
          [0.13, 0.34],
          [0.46, 0.34],
          [0.46, 0.55],
          [0.76, 0.55],
          [0.76, 0.76],
          [1.127, 0.76],
        ]
        for (let i = 0; i < line.length - 1; i++) {
          const j = i + 1
          const step = i % 2 ? 0.117 : 0
          const at = (i, d, h) => p(a * (line[i][0] + step * h), b * (line[i][1] + (step ? 0 : 0.117) * h), d)
          g.face([at(i, 0.106, 0), at(j, 0.106, 0), at(j, 0.106, 1), at(i, 0.106, 1)], gold)
          g.face([at(i, 0.106, 0), at(j, 0.106, 0), at(j, 0.027, 0), at(i, 0.027, 0)], bronze, 0.62)
        }
        g.face([p(0.343 * a, 0, 0.104), p(0, 0.315 * b, 0.104), p(0, 0, 0.159)], gold, b < 0 ? 0.62 : 1)
        g.face([p(0.46 * a, 0, 0.075), p(0.83 * a, 0.208 * b, 0.075), p(1.121 * a, 0, 0.061)], bronze)
      }
  }
  g.block(0, 7.73, entry - 0.53, 16.17, 6.55, 1.06, stone, 0.103, 0.83)
  g.block(0, 4.73, entry + 0.022, 8.93, 0.567, 0.74, bronze)
  g.block(0, 4.5, entry + 0.23, 8.68, 0.121, 0.41, gold)
  let straightStart = Infinity
  for (const arm of triple ? [-1, 1, 0] : [-1, 1]) {
    const section = g.index.length
    const straight = arm === 0
    if (straight) straightStart = g.position.length
    const side = arm || 1
    const startWall = straight ? start - dividerZ : hi
    const sample = (t) => frame(t, straight)
    const gallery = straight ? [sample(startWall), sample(last)] : path
    if (!straight) {
      g.block(side * (front + 8) * 0.5, 2, entry - 0.55, 8 - front, 5.5, 1.1, stone, 0.073)
      for (const x of [front + 0.12, front + 0.61, 7.24]) {
        g.block(side * x, 5, entry + 0.18, 0.37, 10.5, 0.45, bronze)
        g.block(side * x, 5, entry + 0.44, 0.19, 10.48, 0.084, gold)
      }
      for (const y of [5.38, 9.68]) g.block(side * 2.53, y, entry + 0.15, 5.06, 0.22, 0.34, gold)
    }
    for (let i = 1; i < gallery.length; i++) {
      const A = gallery[i - 1],
        B = gallery[i]
      const edge = (q, h, wall) => q.at(side, wall > 0 ? q.w : q.left, h)
      const deck = (h, m, ao) => {
        const row = [edge(A, h, -1), edge(B, h, -1), edge(B, h, 1), edge(A, h, 1)]
        if (!straight) return g.face(row, m, ao)
        // The lighting coordinate is a distance from the nearest rail
        // axis. Split the centre deck there to keep contact shadows.
        const p = A.at(side, 0, h),
          q = B.at(side, 0, h)
        g.face([row[0], row[1], q, p], m, ao)
        g.face([p, q, row[2], row[3]], m, ao)
      }
      deck(-0.23, pavement, 0.84)
      deck(ceiling, stone, 0.52)
      for (const wall of [-1, 1]) {
        if (wall < 0 && (triple ? A.t < startWall : B.left > -B.w)) continue
        const trim = (lo, hi, m, inset, ao) => {
          const pt = (q, y) => q.at(side, (wall > 0 ? q.w : q.left) - wall * inset, y)
          g.face([pt(A, lo), pt(B, lo), pt(B, hi), pt(A, hi)], m, ao)
        }
        trim(-0.26, ceiling + 0.012, stone, 0, 0.81)
        trim(-0.25, 0.354, bronze, 0.021, 0.67)
        trim(0.277, 0.351, gold, 0.04, 0.9)
        trim(3.86, 4.47, bronze, 0.021, 0.72)
        trim(3.91, 4.01, gold, 0.04, 0.93)
        trim(1.54, 1.61, gold, 0.024, 0.78)
      }
    }
    for (let k = -Math.floor(-first / 3.28); 1 + k * 3.28 < last - 0.8; k++) {
      const t = 1 + k * 3.28
      if (straight && t < startWall + 0.8) continue
      const f = sample(t)
      // A series of mitred ribs crosses each vault. The split and its
      // corbels use the same basis as the sleepers beneath them.
      const base = g.position.length
      const left = triple && t < hi ? -f.x / f.c : f.left
      const w = f.w - left
      eaves.push({ from: f.at(side, left, 4.18), to: f.at(side, f.w, 4.18) })
      for (const wall of [-1, 1]) {
        if (wall < 0 && t < startWall + 0.8) continue
        const x = wall * f.w
        corbel(g, x, wall, 0, 4.227, 1.05, k % 2 === 0)
        g.block(x, 2.19, 0, 0.469, 4.983, 0.489, bronze, 0.049)
        g.block(x - 0.226 * wall, 2.08, 0, 0.109, 4.46, 0.274, gold, 0.018)
        for (const y of [0.31, 3.77, 4.11]) g.block(x, y, 0, 0.682, 0.21, 0.64, gold)
        for (const y of [1.08, 2.06, 3.04]) {
          g.block(x - 0.239 * wall, y, 0, 0.136, 0.417, 0.41, bronze)
          g.block(x - 0.312 * wall, y, 0, 0.062, 0.234, 0.24, pale, 0.019)
        }
        if (k >= 0 && k % 2 === 0) {
          const centre = x - 0.564 * wall
          g.block(x - 0.38 * wall, 1.17, 0, 0.52, 0.115, 0.209, bronze, 0)
          g.lathe(
            centre,
            0,
            [
              [1.147, 0.078],
              [1.236, 0.141, gold],
              [1.414, 0.232, bronze],
              [1.483, 0.245, gold],
              [1.502, 0.183, pale],
              [1.49, 0.001, light],
            ],
            10,
          )
          sconces.push({
            origin: f.at(side, centre, 1.49),
            right: [side * f.c, f.s],
            toward: [-side * f.s, f.c],
          })
        }
      }
      g.block(left + w * 0.5, 4.334, 0, w, 0.324, 0.516, bronze)
      g.block(left + w * 0.5, 4.172, 0, w, 0.069, 0.19, gold, 0.016)
      if (t > startWall + 0.8 && !(k % 2)) {
        g.block(0, 4.049, 0, 0.68, 0.362, 0.61, bronze, 0.062)
        g.sun(0, 4.06, 0.309, 0.344, 0, 10)
      }
      for (let i = base; i < g.position.length; i += 3) {
        const p = f.at(side, g.position[i], g.position[i + 1], g.position[i + 2])
        g.position[i] = p[0]
        g.position[i + 1] = p[1]
        g.position[i + 2] = p[2]
      }
      if (t > 2.9) {
        const mid = sample(t - 1.64)
        if (!straight || mid.t > startWall + 1.3) relief(mid, side, 1)
        if (mid.t > startWall + 1.3) relief(mid, side, -1)
      }
    }
    arms[arm] = { start: section, count: g.index.length - section }
  }
  // Share the inner edges of the two bent decks through the fan.
  // Each divider meets a corner of the straight passage exactly.
  if (triple)
    for (let i = 1; i < path.length && path[i].t <= hi; i++) {
      const a = path[i - 1],
        b = path[i]
      if (b.t <= 0) continue
      for (const [h, m, ao] of [
        [-0.23, pavement, 0.84],
        [ceiling, stone, 0.52],
      ]) {
        for (const side of [-1, 1]) {
          const p = a.at(side, a.left, h),
            q = b.at(side, b.left, h)
          const points = [p, q, [0, h, q[2]]]
          if (a.t > 0) points.push([0, h, p[2]])
          g.face(points, m, ao)
        }
      }
    }
  for (const x of triple ? [-width, width] : [0]) {
    g.block(x, 2.095, dividerZ, 0.436, 4.778, 0.541, bronze, 0.087)
    g.block(x, 2.095, dividerZ + 0.264, 0.243, 4.758, 0.139, gold)
    for (const y of [0.18, 0.561, 3.71, 4.08]) g.block(x, y, dividerZ, 0.64, 0.209, 0.723, gold)
    g.sun(x, 2.16, dividerZ + 0.361, 0.583, 0, 12)
  }
  g.sun(0, 7.46, entry + 0.18, 1.983, 0, 24)
  // Carry rail-relative coordinates into the material so the contact shade
  // and pools of light follow the curve instead of projecting straight ahead.
  const uv = []
  // Adjacent vertices follow the gallery. Walk the ordered samples
  // from the last closest one instead of scanning three entire aisles.
  let at = 0
  for (let i = 0; i < g.position.length; i += 3) {
    const x = Math.abs(g.position[i]),
      z = g.position[i + 2]
    if (i >= straightStart) {
      uv.push(x, 12.12 + start - z)
      continue
    }
    const square = (f) => (x - f.x) ** 2 + (z - f.z) ** 2
    while (at && square(path[at - 1]) <= square(path[at])) at--
    while (at + 1 < path.length && square(path[at + 1]) < square(path[at])) at++
    const near = path[at]
    const dx = x - near.x,
      dz = z - near.z
    // The first pair of lamps sits at t = 1. Add two lamp periods so
    // even the approach retains a positive gallery marker in the shader.
    uv.push(dx * near.c + dz * near.s, 12.12 + near.t + dx * near.s - dz * near.c)
  }
  const geometry = g.geometry()
  geometry.userData.arms = arms
  geometry.userData.sconces = sconces
  geometry.userData.eaves = eaves
  geometry.userData.clear = hi + 3.9
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return geometry
}

// Each bend terminates under a counterweighted bronze screen. It only
// rises after the wheels are straight, identically on successful and failed
// approaches. The answer is revealed later at the full-height solar doors.
export function screen(moving) {
  const g = new Carving()
  if (moving) {
    // The track top is at zero, but the stone floor is at -0.23 m.
    // The closed screen must occlude the far hall below the sleepers too.
    g.block(0, 2.1, 0, 4.4, 4.77, 0.276, dark, 0.021)
    g.block(0, -0.108, 0.127, 4.38, 0.263, 0.163, bronze, 0.021)
    for (let i = 0; i < 7; i++) {
      const y = 0.329 + i * 0.651
      g.block(0, y, 0.14, 4.379, 0.611, 0.143, bronze)
      g.block(0, y + 0.261, 0.229, 4.399, 0.048, 0.057, gold, 0.008)
      for (const x of [-1.395, -0.67, 0.67, 1.395]) g.block(x, y, 0.236, 0.112, 0.131, 0.097, pale, 0.018)
    }
    for (const x of [-1.876, 1.876]) {
      g.block(x, 2.212, 0.242, 0.226, 4.398, 0.134, bronze)
      g.block(x, 2.212, 0.314, 0.084, 4.403, 0.035, gold, 0.009)
    }
    g.sun(0, 2.159, 0.241, 1.257, 0, 20)
  } else {
    g.block(0, 7.592, 0, 16.32, 6.686, 0.862, stone, 0.057)
    for (const side of [-1, 1]) {
      g.block(5.054 * side, 2.05, 0, 6.08, 4.768, 0.83, stone, 0.037)
      g.block(2.123 * side, 2.05, 0.487, 0.27, 4.752, 0.314, bronze)
      g.block(2.115 * side, 2.05, 0.663, 0.117, 4.738, 0.094, gold)
    }
    g.block(0, 4.22, 0.491, 4.568, 0.351, 0.47, bronze)
    g.block(0, 4.09, 0.656, 4.511, 0.091, 0.229, gold)
  }
  return g.geometry()
}

// In the outgoing track frame, +Z points back towards the entry. The
// bridge itself belongs to the rail renderer. Leave the entire span from
// z=34 to z=2 clear, even before an answer has been evaluated.
export function pit() {
  const g = new Carving()
  const slab = (x, y, z, w, h, d, m = stone, ao = 1) => g.block(x, y, z, w, h, d, m, 0.043, ao)
  // Six metres of paving separate the last throat from the precipice.
  slab(0, -0.786, 37, 17, 1.112, 6, pavement)
  slab(0, -0.786, 1, 24.8, 1.112, 2, pavement)
  // Dress the ends of the bridge with vertical retaining walls, avoiding
  // a floor under the central track or a support visible through the ties.
  for (const z of [1, 35]) {
    const face = z < 18 ? 1 : -1
    slab(0, -8.63, z, 28.8, 15.6, 1.92, stone, 0.63)
    for (const h of [-0.46, -1.62, -4.86, -8.09, -11.34, -14.62]) {
      slab(0, h, z + face * 0.86, 25.7, 0.33, 0.24, bronze)
      slab(0, h + 0.141, z + face * 0.935, 25.7, 0.083, 0.13, gold)
    }
    for (let k = -3; k <= 3; k++) {
      const x = k * 3.74
      slab(x, -8.69, z + face * 0.77, 0.94, 14.12, 0.46, stone)
      slab(x, -8.32, z + face * 0.952, 0.36, 13.57, 0.099, bronze)
    }
  }
  // The lintel and clerestory above the final solar doors.
  slab(0, 13.47, -0.25, 31, 6.78, 1.18, stone, 0.76)
  slab(0, 10.79, 0.293, 24.7, 0.55, 1.01, bronze)
  slab(0, 11.12, 0.42, 25.14, 0.171, 1.07, gold)
  slab(0, 16.04, 18, 31, 1.28, 36.82, stone, 0.38)
  for (let k = -10; k <= 10; k++) {
    slab(k * 1.19, 12.67, 0.385, 0.28, 2.8, 0.27, bronze)
    if (k % 2 === 0) slab(k * 1.19, 12.33, 0.493, 0.088, 2.07, 0.115, light)
  }
  g.sun(0, 13.106, 0.611, 1.853, 0, 24)
  for (const side of [-1, 1]) {
    slab(11.93 * side, 5.12, -0.35, 6.04, 11.67, 1.21, stone)
    slab(14.23 * side, 0.18, 18, 1.78, 33.1, 37.3, stone, 0.44)
    // The wall ledges are far to either side of the unsupported track.
    for (const h of [12.69, 9.32, 0, -6.03, -12.49]) {
      slab(side * 12.45, h, 18, 2.31, 0.64, 36.62, stone, 0.69)
      slab(side * 12.39, h + 0.335, 18, 2.71, 0.137, 36.72, gold)
      slab(side * 12.76, h - 0.469, 18, 2.28, 0.317, 36.61, bronze)
    }
    for (const z of [3.41, 11.89, 20.37, 28.85, 35.4]) {
      const x = side * 11.2
      // Stone ribs, pilasters and pinpricks of fire on the lower galleries
      // supply depth cues as the camera descends, independent of the track.
      slab(x, -8.83, z, 2.19, 17.76, 2.71, stone, 0.72)
      for (const h of [0, -3, -6, -9, -12, -15]) {
        slab(x, h - 0.241, z, 2.62, 0.368, 3.07, bronze)
        slab(x, h - 0.097, z, 2.78, 0.107, 3.17, gold)
        slab(x - side * 1.111, h - 1.627, z, 0.18, 1.58, 0.253, h % 2 ? gold : light)
      }
      pillar(g, x, z, false)
      slab(x, 12.86, z, 2.26, 5.66, 2.47, stone)
      slab(x, 14.459, z, 3.61, 0.415, 3.43, gold)
      slab(5.59 * side, 14.97, z, 11.18, 0.96, 1.41, bronze)
      slab(5.59 * side, 14.468, z, 11.18, 0.145, 0.669, gold)
      for (const k of [-1, 0, 1]) slab((6.91 + k * 0.58) * side, 15.33, z + 2.34, 0.257, 0.27, 2.63, light)
      if (z > 5 && z < 33) {
        slab(side * 9.695, -0.877, z, 3.17, 1.281, 2.93, stone)
        slab(side * 9.695, -0.489, z, 3.31, 0.147, 3.073, gold)
        brazier(g, side * 8.96, z, false)
      }
    }
    // The gate is flanked by two monumental guardians, hung over the
    // chasm on individual corbelled plinths.
    for (let i = 0; i < 5; i++) {
      const k = i * 0.25
      slab(
        side * 7.45,
        -3.02 + k * 3.48,
        1.04 + k * 0.99,
        4.05 + 1.48 * k,
        1,
        2.49 + 2.56 * k,
        i % 2 === 1 ? bronze : stone,
      )
      slab(side * 7.45, -2.59 + k * 3.48, 1.04 + k * 0.99, 4.23 + 1.48 * k, 0.097, 2.64 + 2.56 * k, gold)
    }
    slab(side * 7.45, 1.022, 2.03, 5.68, 0.21, 5.17, gold)
    slab(side * 7.45, 1.203, 2.03, 5.49, 0.185, 5.01, stone)
    // A pair of small braziers marks the safe landing, another the lip.
    brazier(g, side * 3.33, 1.13, true)
    brazier(g, side * 2.94, 35.29, true)
    pillar(g, side * 5.224, 36.494, true)
  }
  // Behind the buttresses the structure rests on a slanted sinkhole.
  // Scallop the near walls early, preserving the drop over the cell.
  const count = 52
  // Seat the first ring completely inside the rectangular foundation.
  // Its corners would otherwise leave daylight between the uneven facets.
  let last = Array.from({ length: count }, (_, j) => {
    const a = (2 * PI * j) / count
    const t = 1 / Math.max(Math.abs(cos(a)), Math.abs(sin(a)))
    return [13.8 * t * cos(a), -1.47, 18 + 16.53 * t * sin(a)]
  })
  for (let i = 0; i < 31; i++) {
    const depth = 3.8 + i * 1.96
    const throat = 1 - Math.min(0.99, Math.max(0, (depth - 25) / 36) ** 0.88)
    const shelf = Math.min(1, Math.max(0, (depth - 4) / 8))
    const row = Array.from({ length: count }, (_, j) => {
      const a = (2 * PI * j) / count
      const radius =
        throat *
        (1 + 0.127 * sin(5 * a + i * 0.37) + 0.124 * cos(13 * a - i * 0.26) + 0.055 * sin(j * 17 + i * 53))
      return [
        (16.14 - 7.59 * shelf) * radius * cos(a) + shelf * 1.02 * sin(i * 0.48),
        -depth + 0.67 * sin(j * 1.731 + i),
        18 + (21.86 - 4.2 * shelf) * radius * sin(a),
      ]
    })
    for (let j = 0; j < count; j++) {
      const k = (j + 1) % count
      const ao = 0.76 + 0.19 * sin(i * 11.029 + j * 98.936)
      g.face([last[j], row[j], row[k]], stone, ao)
      g.face([last[j], row[k], last[k]], stone, ao * 0.91)
    }
    last = row
  }
  g.face(last, dark)
  return g.geometry()
}

// The vault opens into banks of embossed coins. Different seeds for each
// knoll break up the silhouette, a few tilted discs catch the roof lights.
function hoard(g, x, y, z, r) {
  const layers = 6,
    segments = 19
  let last
  for (let j = 0; j <= layers; ++j) {
    const row = []
    for (let i = 0; i < segments; ++i) {
      const a = (2 * PI * i) / segments,
        t = j / layers
      const rad = r * (1.02 - t) * (0.982 + 0.108 * cos(a * 5 + j))
      row.push([x + rad * cos(a), y + r * (0.45 * t + sin(i * 3.63) * 0.058), z + rad * sin(a)])
    }
    if (j) g.strip(last, row, gold, 0.74)
    last = row
  }
  for (let j = 0; j < 147; ++j) {
    const a = j * 2.39996,
      t = sqrt((j + 0.5) / 147)
    const u = x + r * cos(a) * t,
      v = z + r * sin(a) * t,
      h = y + r * (0.46 * (1 - t) + 0.043)
    const ring = (level) =>
      Array.from({ length: 7 }, (_, k) => {
        const phi = (2 * PI * k) / 7
        return [u + cos(phi) * 0.142, level + 0.054 * cos(phi + a), v + sin(phi) * 0.142]
      })
    g.face(ring(h).reverse(), j % 5 ? gold : pale)
    if (j % 3 === 0) g.strip(ring(h - 0.041), ring(h), bronze)
    if (j % 11 === 0) {
      const height = 0.119 + 0.201 * cos(a) * cos(a)
      g.lathe(
        u,
        v,
        [
          [h - 0.367, 0.125],
          [h, 0.128, gold],
          [h + height, 0.123, gold],
          [h + height + 0.01, 0.132, pale],
          [h + height + 0.01, 0.011, gold],
        ],
        8,
      )
    }
  }
}

export function treasury(end) {
  const g = new Carving()
  for (const s of [-1, 1]) {
    if (!end) {
      hoard(g, s * 4.7, -0.249, 0, 2.9)
      continue
    }
    // Raised stepped altar at the destination.
    g.block(s * 4.75, 5.28, -6, 9.5, 11.82, 1.6, bronze)
    hoard(g, s * 4.47, -0.224, 0, 4.33)
    g.block(s * 2.34, 1.37, -1, 0.397, 2.464, 3.717, gold)
    for (const x of [1.137, 1.896]) g.block(s * x, 1.457, 0.661, 0.176, 1.713, 0.143, gold)
  }
  if (end) {
    for (let i = 0; i < 5; i++)
      g.block(0, i * 0.145 - 0.159, -1, 8 - i * 0.51, 0.169, 8 - i * 0.669, i === 4 ? gold : stone)
    g.block(0, 1.419, -1, 4.83, 1.88, 3.163, bronze, 0.099)
    for (const y of [0.562, 1.994, 2.31]) g.block(0, y, -1, 5, 0.262, 3.658, gold)
    g.sun(0, 1.502, 0.947, 0.869, 0, 16, jade)
    hoard(g, 0, 2.296, -1, 1.81)
    g.sun(0, 6.498, -4.474, 4.63, 0, 32)
  }
  return g.geometry()
}

export function jewel() {
  const g = new Carving()
  g.lathe(
    0,
    0,
    [
      [-0.936, 0.029],
      [-0.104, 0.621, jade],
      [0.064, 0.632, jade],
      [0.106, 0.662, gold],
      [0.141, 0.647, gold],
      [0.486, 0.336, jade],
      [0.515, 0.012, jade],
    ],
    8,
  )
  return g.geometry()
}

export function lid() {
  const g = new Carving()
  for (let i = 0; i < 15; i++) {
    const loop = (x, a, r) => [x, r * sin(a), 1.767 + r * cos(a)]
    const a = (PI * i) / 15,
      b = a + PI / 15
    for (const [x, w, r, m] of [
      [-2.471, 0.366, 1.793, gold],
      [-2.105, 1.907, 1.737, bronze],
      [-0.198, 0.396, 1.793, gold],
      [0.198, 1.907, 1.737, bronze],
      [2.105, 0.366, 1.793, gold],
    ]) {
      const qa = loop(x, a, r),
        qb = loop(x, b, r)
      g.face([qa, loop(x + w, a, r), loop(x + w, b, r), qb], m)
    }
    for (const s of [1, -1]) {
      const x = s * 2.472
      g.face([[x, 0, 1.767], loop(x, a, 1.793), loop(x, b, 1.793)], bronze)
    }
  }
  g.block(0, 0.046, 1.767, 4.94, 0.094, 3.536, bronze)
  for (const x of [-2.24, -1.96, 1.96, 2.24]) g.block(x, 0, 1.77, 0.143, 0.166, 3.527, gold)
  for (const x of [-2.48, 2.48]) g.block(x, 0.061, 1.766, 0.131, 0.197, 3.667, gold)
  g.block(0, 0.077, 3.524, 5, 0.207, 0.143, gold)
  return g.geometry()
}

// The generator exports two tightly packed static primitives. Read only that
// contract, leaving animation, materials and cameras out of the shipping code.
export async function guardian() {
  const res = await fetch(new URL('./temple-guardian.glb', import.meta.url))
  if (!res.ok) throw new Error('Guardian unavailable')
  const data = await res.arrayBuffer(),
    view = new DataView(data)
  const length = view.getUint32(12, true)
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, length)))
  function read(id, width, Type = Float32Array) {
    const a = doc.accessors[id],
      buffer = doc.bufferViews[a.bufferView]
    const offset = length + 28 + (buffer.byteOffset || 0) + (a.byteOffset || 0)
    return new T.BufferAttribute(new Type(data, offset, a.count * width), width)
  }
  return doc.meshes
    .map(({ primitives }) => {
      const [primitive] = primitives
      const attrib = primitive.attributes
      const g = new T.BufferGeometry()
      g.setAttribute('position', read(attrib.POSITION, 3))
      g.setAttribute('normal', read(attrib.NORMAL, 3))
      const finish = read(attrib.TEXCOORD_0, 2)
      for (let j = 0; j < finish.count; j++) finish.setX(j, Math.floor(finish.getX(j) * 8))
      g.setAttribute('finish', finish)
      g.setIndex(read(primitive.indices, 1, Uint16Array))
      return g
    })
    .sort((a, b) => b.index.count - a.index.count)
}
