import { Carving } from './temple-geometry.js'

// Local origin is the sill, 25 metres below the bridge. The entry wall
// faces +Z, the direction from which the rider falls into the cell.
const stone = 8,
  iron = 9,
  brass = 10,
  recess = 11,
  coals = 12,
  daylight = 13,
  floor = 14
const sides = [-1, 1]
const { sin, cos, PI } = Math

// A radial arch, with a deeper keystone and visible dressed edges. Keep
// the barrel open behind the voussoirs to see the lit corridor beyond.
function arch(g, z, radius, spring, depth, count) {
  const step = PI / count
  for (let j = 0; j < count; j++) {
    const key = j * 2 + 1 === count
    const end = z + (key ? 0.117 : 0.035)
    const row = (offset, edge) => {
      const a = j * step + 0.005 + edge * 0.5,
        b = (j + 1) * step - 0.005 - edge * 0.5
      const point = (r, t) => [r * cos(t), spring + r * sin(t), offset]
      const inside = radius + edge - (key ? 0.074 : 0)
      const outside = radius + 0.33 - edge + (key ? 0.042 : 0)
      return [point(inside, a), point(outside, a), point(outside, b), point(inside, b)]
    }
    g.strip(row(z - depth, 0), row(end - 0.025, 0), stone, 0.7)
    const face = row(end, 0.025)
    g.strip(row(end - 0.025, 0), face, stone, 1.45)
    g.face(face, stone, key ? 1.32 : 1)
    // Fill above the arch, leaving no daylight between the stones.
    const a = j * step,
      b = a + step
    const fill = (t, high) => [
      radius * cos(t),
      high ? spring + radius + 0.46 : spring + radius * sin(t),
      z - 0.21,
    ]
    g.face([fill(b, false), fill(a, false), fill(a, true), fill(b, true)], stone, 0.59)
  }
}

export function cell() {
  const g = new Carving()
  // Recessed drains to either side of a raised flagstone landing.
  g.block(0, -0.32, 3.6, 3.66, 0.64, 9.8, floor, 0.033)
  g.block(0, -0.37, -3.93, 9.9, 0.738, 5.28, floor, 0.021)
  g.block(0, -0.93, 4.75, 12, 0.36, 13, recess, 0)
  g.block(0, 1.74, -4.64, 4.35, 3.67, 0.46, daylight, 0)
  for (let k = -5; k <= 5; k++) g.block(k * 0.345, 1.89, -4.24, 0.117, 3.92, 0.151, iron, 0.015)
  for (let n = 0; n < 6; n++) g.block(0, n * 0.18 + 0.08, -1.46 - n * 0.46, 3.04, 0.18, 0.46, stone, 0.019)
  for (const side of sides) {
    const x = side * 1.68
    for (const z of [-0.8, -3.46]) g.block(x, 1.02, z, 0.42, 2.1, 0.63, stone, 0.045)
    g.block(2.27 * side, 1.88, -2.28, 0.6, 3.9, 4.93, stone, 0.06)
    g.block(3.67 * side, -0.38, 3.76, 2.59, 0.75, 10.14, floor, 0.02)
    for (let n = 0; n < 27; n++) g.block(side * 2.103, -0.043, n * 0.292, 0.638, 0.071, 0.059, iron, 0.007)
    for (let n = 0; n < 11; n++) {
      const y = n * 0.459 + 0.218
      g.block(side * 1.63, y, -0.12, 0.407, 0.452, 0.64, stone, 0.027, n % 3 === 0 ? 1.21 : 0.88)
      g.block(side * 2.18, y, 0.035, 0.705, 0.453, 0.737, stone, 0.025)
      g.block(side * 4.043, y, -0.24, 3.014, 0.451, 0.74, stone, 0.024, 0.77)
      g.block(side * 4.184, y, 3.602, 0.54, 0.448, 7.27, stone, 0.021, 0.58)
    }
    for (const y of [0.196, 1.41, 3.85]) g.block(side * 1.98, y, 0.055, 1.219, 0.136, 0.862, stone, 0.021)
    // Small fire bowls and projecting iron brackets on the jambs.
    g.block(1.412 * side, 0.798, 0.217, 0.137, 1.629, 0.164, iron, 0.018)
    for (const y of [0.18, 0.81, 1.45]) g.block(1.412 * side, y, 0.301, 0.183, 0.121, 0.067, brass, 0.011)
    g.block(2.02 * side, 1.279, 0.566, 0.118, 0.098, 0.49, iron, 0.011)
    g.lathe(
      2.02 * side,
      0.781,
      [
        [1.039, 0.061],
        [1.31, 0.09, iron],
        [1.35, 0.143, brass],
        [1.48, 0.222, iron],
        [1.525, 0.238, brass],
        [1.57, 0.233, iron],
        [1.572, 0.01, coals],
      ],
      12,
    )
    // Stone shoulders wrap around the shaft above the cell.
    g.block(side * 7.3, 2.26, 3.9, 6.22, 4.78, 8.68, stone, 0.07, 0.46)
    g.block(side * 7.465, 4.39, 3.724, 7.03, 0.52, 8.81, stone, 0.07, 0.39)
    for (let n = 0; n < 3; n++) {
      const z = 1.5 + n * 2.5
      g.block(side * 4.311, 5.83, z, 0.72, 6.48, 0.73, stone, 0.063, 0.42)
      g.block(side * 4.278, 4.37, z, 0.912, 0.66, 1.03, stone, 0.071, 0.61)
      g.block(side * 4.354, 7.02, z, 0.856, 0.37, 0.91, iron, 0.048, 0.64)
    }
    g.block(side * 3.29, 3.61, 1.15, 0.237, 0.196, 2.2, iron, 0.026)
  }
  arch(g, 0.271, 1.45, 1.444, 0.705, 15)
  arch(g, -0.52, 1.48, 1.95, 0.74, 11)
  for (let n = 7; n < 11; n++) g.block(0, n * 0.459 + 0.218, -0.315, 2.884, 0.451, 0.54, stone, 0.035, 0.76)
  // The sliding bars pass behind the iron lintel, into the masonry.
  g.block(0, 2.68, 0.024, 2.43, 0.177, 0.163, iron, 0.021)
  for (let i = -2; i <= 2; i++) g.block(i * 0.302, 2.68, 0.111, 0.077, 0.098, 0.048, brass, 0.012)
  g.block(0, 3.71, -2.41, 4.69, 0.171, 4.36, stone, 0.013)
  g.block(0, 3.61, 1.644, 6.878, 0.17, 0.21, iron, 0.029)
  g.block(0, 4.524, -3.61, 8.49, 0.74, 7.94, stone, 0.08, 0.71)
  return g.geometry()
}

export function portcullis() {
  const g = new Carving()
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.302
    g.lathe(
      x,
      0,
      [
        [0, 0.005],
        [0.197, 0.092, iron],
        [0.254, 0.052, iron],
        [0.334, 0.052, brass],
        [3.51, 0.052, iron],
      ],
      8,
    )
    for (const y of [0.318, 1.317, 2.306]) {
      g.block(x, y, 0.081, 0.128, 0.158, 0.084, iron, 0.019)
      g.block(x, y, 0.128, 0.067, 0.066, 0.038, brass, 0.012)
    }
  }
  for (const y of [0.318, 1.317, 2.306]) g.block(0, y, 0.059, 3.5, 0.115, 0.055, iron, 0.014)
  // A heavy keeper with layered metal edging and a warded keyhole.
  g.block(0, 1.283, 0.149, 0.529, 0.54, 0.088, iron, 0.041)
  g.block(0, 1.283, 0.204, 0.439, 0.449, 0.044, brass, 0.024)
  g.block(0, 1.286, 0.232, 0.35, 0.364, 0.028, brass, 0.011, 0.77)
  g.face(
    [
      [-0.056, 1.188, 0.25],
      [0.056, 1.188, 0.25],
      [0.022, 1.312, 0.25],
      [-0.022, 1.312, 0.25],
    ],
    recess,
  )
  g.face(
    Array.from({ length: 12 }, (_, i) => [
      0.061 * cos((i * PI) / 6),
      1.341 + 0.061 * sin((i * PI) / 6),
      0.25,
    ]),
    recess,
  )
  return g.geometry()
}

// Alternating steel links with a six-sided cross-section. The open cuffs
// hang from actual rings and pivot about the iron bearer at the lintel.
export function manacle(links) {
  const g = new Carving()
  function loop(y, w, h, t, angle, edges, m) {
    const row = (i) => {
      const a = (i * 2 * PI) / edges
      return Array.from({ length: 6 }, (_, j) => {
        const b = (j * PI) / 3
        const x = (w + t * cos(b)) * cos(a),
          z = t * sin(b)
        return [
          x * cos(angle) - z * sin(angle),
          y + (h + t * cos(b)) * sin(a),
          z * cos(angle) + x * sin(angle),
        ]
      })
    }
    for (let i = 0; i < edges; i++) g.strip(row(i), row(i + 1), m)
  }
  for (let i = 0; i < links; i++)
    loop(-0.135 - 0.162 * i, 0.061, 0.103, 0.022, i % 2 ? 1.13 : -0.44, 10, iron)
  const y = -0.134 - 0.162 * links
  g.block(0, y, 0.002, 0.128, 0.143, 0.142, brass, 0.022)
  loop(y - 0.24, 0.206, 0.212, 0.042, 0.22, 20, iron)
  g.block(0.203, y - 0.229, 0.002, 0.115, 0.123, 0.14, brass, 0.018)
  g.block(-0.203, y - 0.229, 0.034, 0.082, 0.101, 0.117, iron, 0.012)
  return g.geometry()
}
