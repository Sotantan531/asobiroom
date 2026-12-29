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
class Carving {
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

function pillar(g, x, z, near) {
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
}

// Each repeat is eight metres long. The four exposed tiles across the central
// trap are distinct rigid fragments, identified by their finish in the shader.
export function bay(near, trap = false) {
  const g = new Carving()
  for (const s of [-1, 1]) {
    g.block(8.25 * s, 5.28, 0, 0.66, 11.52, 8, stone, 0, 0.32)
    for (const h of [0.4, 4.45, 7.55, 9.94]) g.block(7.89 * s, h, 0, 0.33, 0.25, 8, bronze, 0)
    g.block(4.03 * s, 11.4, 0, 8.06, 1.2, 8, stone, 0, 0.57)
    g.block(4.14 * s, 10.33, 0, 8.28, 0.91, 1.04, bronze, 0.08)
    g.block(4.08 * s, 9.846, 0, 8.16, 0.105, 1.112, gold, 0)
    g.block(6.2 * s, 9.51, 0, 1.2, 1, 8, bronze, 0.075)
    for (const a of [-1, 0, 1]) g.block((3.9 + 0.42 * a) * s, 10.726, 2.7, 0.31, 0.323, 1.85, light, 0)
    pillar(g, 6 * s, 0, near)
    g.block(5.06 * s, 0.101, 2.58, 2.6, 0.719, 2.54, stone, 0.066, 0.8)
    g.block(5.06 * s, 0.46, 2.58, 2.67, 0.121, 2.6, gold)
    g.block(5.06 * s, 0.558, 2.58, 2.56, 0.105, 2.5, stone)
    g.block(5.21 * s, -0.589, 0, 5.58, 0.718, 8, pavement, 0)
    if (!trap) g.block(1.212 * s, -0.589, 0, 2.422, 0.718, 8, pavement, 0)
    brazier(g, 2.85 * s, 2.32, near)
  }
  if (trap) {
    for (let z = 0; z < 6; z++) {
      for (let i = 0; i < 4; i++) {
        g.block(
          (i - 1.5) * 1.21,
          -0.539,
          ((z - 2.5) * 8) / 6,
          1.209,
          0.618,
          8 / 6 - 0.001,
          8 + 4 * z + i,
          0.018,
        )
      }
    }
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

// The high nave widens before the points. The central sun seals a solid
// pier between two matching portals. Columns and lamps stay outside both
// swept track envelopes, even where a curve meets the straight nave.
export function crossing(offset, shortening) {
  const g = new Carving()
  const wall = 8 + offset
  const front = 24 + shortening
  const back = 72
  const z = (front + back) / 2
  const length = back - front
  const pier = offset - 7.9
  g.block(0, -0.589, z, 2 * wall, 0.718, length, pavement, 0)
  g.block(0, 11.4, z, 2 * wall, 1.2, length, stone, 0, 0.55)
  g.block(0, 5.26, front - 0.64, pier * 2, 11.3, 1.28, bronze, 0.072)
  g.block(0, 5.11, front + 0.013, pier * 1.94, 9.83, 0.19, dark)
  g.block(0, 5.11, front + 0.123, pier * 1.752, 9.46, 0.25, bronze)
  g.sun(0, 5.01, front + 0.234, min(4.12, pier * 0.867), 0, 32)
  for (const y of [0.29, 0.64, 9.41, 9.89]) {
    g.block(0, y, front + 0.28, pier * 1.96, 0.183, 0.19, gold)
  }
  for (const side of [-1, 1]) {
    g.block((pier - 0.22) * side, 5.1, front + 0.29, 0.36, 10.2, 0.36, gold)
    g.block((wall + 0.25) * side, 5.26, z, 0.62, 11.3, length, stone, 0, 0.49)
    g.block((8 + offset * 0.5) * side, 5.26, back + 0.6, offset + 0.13, 11.3, 1.2, bronze, 0.082)
    for (const x of [pier + 1.2, wall - 1.2]) {
      g.block(side * x, 5.1, front + 0.06, 1.199, 10.21, 0.407, bronze, 0.08)
      g.block(side * x, 5.1, front + 0.21, 0.374, 10.2, 0.324, gold)
    }
    for (let i = 0; i < 6; i++) {
      const at = front + ((i + 0.5) * length) / 6
      pillar(g, side * (wall - 1.95), at, i < 3)
      g.block(side * (wall * 0.5), 10.395, at, wall, 0.852, 1.38, bronze, 0.051)
      g.block(side * (wall * 0.5), 9.932, at, wall, 0.095, 1.4, gold, 0)
      for (const x of [4, 12, 16]) {
        g.block(side * x, 10.732, at + 2.31, 1.218, 0.281, 1.21, light, 0)
      }
    }
    // Paired altar lamps frame the relief at the apex of the fork.
    brazier(g, side * 2.85, front + 1.16, true)
    for (const x of [1, 2, 3])
      g.block(side * (pier - 0.34 - 0.43 * x), 5, front + 0.174, 0.124, 7.53 - x * 0.58, 0.169, gold)
  }
  return g.geometry()
}

// A narrow break at the foot of the doors opens into a widening fractured
// chasm. Each ring joins its neighbour edge-to-edge. The deep throat narrows
// into mist beyond the player's sight line, with no horizontal slab below.
export function pit() {
  const g = new Carving()
  g.block(0, -1.179, -1.38, 8.77, 2.341, 2.986, stone, 0.068, 0.52)
  g.block(0, -0.252, 0.067, 8.02, 0.246, 0.307, bronze, 0.037)
  g.block(0, -0.414, 0.107, 8.02, 0.077, 0.398, gold, 0.021)
  const profile = [
    [-0.83, 2.42, 6.46],
    [-1.21, 2.46, 6.69],
    [-1.48, 2.92, 7.14],
    [-2.91, 3.38, 7.91],
    [-3.53, 3.51, 8.91],
    [-4.66, 4.14, 9.12],
    [-6.53, 4.87, 9.3],
    [-7.11, 4.96, 9.47],
    [-9.02, 4.71, 9.31],
    [-10.34, 5.19, 10.67],
    [-12.08, 5.46, 11.12],
    [-14.29, 5.69, 10.41],
    [-15.42, 6.32, 11.54],
    [-19.31, 6.8, 11.87],
    [-23.71, 7.81, 12.44],
    [-27.34, 7.29, 13.54],
    [-31.16, 6.19, 11.31],
    [-47.26, 4.19, 5.33],
    [-56.11, 0.44, 0.77],
  ]
  const count = 56
  const ridge = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.46)
  let last
  for (let i = 0; i < profile.length; i++) {
    const [y, width, length] = profile[i]
    const row = Array.from({ length: count }, (_, j) => {
      const a = (j * 2 * PI) / count
      const r =
        i < 2
          ? 1
          : 1 +
            0.106 * sin(7 * a + i * 0.349) +
            0.092 * cos(19 * a - i * 0.142) +
            0.065 * sin(57.97 * j + 12.72 * i)
      const h = i < 2 ? 0 : 0.199 * sin(2 * a + i) + 0.098 * cos(j * 7.44 + i)
      return [width * r * ridge(cos(a)), y + h, 5.013 + length * r * ridge(sin(a))]
    })
    if (last) {
      for (let j = 0; j < count; j++) {
        const k = (j + 1) % count
        const ao = 0.76 + 0.194 * sin(i * 11.029 + j * 98.936)
        g.face([last[j], row[j], row[k]], stone, ao)
        g.face([last[j], row[k], last[k]], stone, ao * 0.94)
      }
    }
    last = row
  }
  g.face(last, dark)
  for (const side of [-1, 1]) {
    // The broken wall ends at the cliff edge. Battered piers carry the
    // remaining galleries and show how fast the viewer is descending.
    for (const z of [0.62, 5.41, 10.29]) {
      g.block(side * 3.29, -5.31, z, 1.32, 9.79, 1.617, stone, 0.117, 0.761)
      for (let i = 0; i < 4; i++) {
        const h = -1.65 - i * 2.684
        g.block(side * 3.29, h, z, 1.62, 0.361, 1.917, bronze, 0.049)
        g.block(side * 3.29, h + 0.213, z, 1.688, 0.091, 1.932, gold, 0.024)
      }
    }
    g.block(side * 2.84, -0.891, 5.02, 0.886, 0.597, 11.101, bronze, 0.066)
    g.block(side * 2.79, -1.197, 5.02, 0.964, 0.087, 11.192, gold, 0.016)
  }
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
    g.block(s * 4.75, 4.9, -6, 9.5, 11, 1.6, bronze)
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
