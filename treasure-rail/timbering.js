// Swept sections for the old pit props, guy ropes and gnarled roots. Keep
// the cross section parallel between joints even on the near-vertical dive.
import { Vector3 } from '../billiards/vendor/three.module.min.js'
import { seed } from './surface.js'
const { sin, cos, PI } = Math
const vertical = new Vector3(0, 1, 0)

export function stem(batch, path, radii, sides, finish, light, heat, scale = 1) {
  let tangent, right, prev
  let length = 0
  for (let i = 0; i < path.length; i++) {
    const a = path[i]
    if (i) length += path[i - 1].distanceTo(a)
    const f = path[Math.min(path.length - 1, i + 1)]
      .clone()
      .sub(path[Math.max(0, i - 1)])
      .normalize()
    if (!i) {
      const axis = Math.abs(f.y) > 0.92 ? new Vector3(0, 0, 1) : vertical
      right = f.clone().cross(axis).normalize()
    } else right.applyAxisAngle(tangent.clone().cross(f).normalize(), f.angleTo(tangent))
    tangent = f
    const up = right.clone().cross(f)
    const radius = Array.isArray(radii) ? radii[i] : radii
    const start = batch.positions.length / 3
    for (let j = 0; j <= sides; j++) {
      const angle = (j / sides) * 2 * PI
      const p = a
        .clone()
        .addScaledVector(right, cos(angle) * radius)
        .addScaledVector(up, sin(angle) * radius)
      const facing = 0.86 + 0.14 * sin(angle + 0.9)
      batch.vertex(p, length * scale, j / sides, finish, light * facing, heat)
      if (i && j) batch.quad(prev + j - 1, prev + j, start + j, start + j - 1)
    }
    prev = start
  }
}

// A hewn octagonal beam with broad, flat faces and four narrow chamfers.
// The end grain, nicks on each corner and taper are visible on the caps.
function prop(batch, a, b, width, normal, light, rand) {
  const along = b.clone().sub(a)
  const side = along.clone().cross(normal).normalize()
  const front = side.clone().cross(along).normalize()
  const cross = [
    [-1, -0.73],
    [-0.76, -1],
    [0.71, -1],
    [1, -0.72],
    [1, 0.76],
    [0.78, 1],
    [-0.74, 1],
    [-1, 0.78],
  ]
  const end = (p, half) =>
    cross.map(([x, y]) =>
      p
        .clone()
        .addScaledVector(side, half * (x + 0.08 * rand()))
        .addScaledVector(front, half * (y + 0.07 * rand())),
    )
  const A = end(a, width * 0.52),
    B = end(b, width * 0.46)
  const len = along.length()
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    batch.face(
      A[i],
      B[i],
      B[j],
      A[j],
      1,
      light * (i % 2 ? 0.97 : 1.16),
      0.23,
      len * 0.44,
      i % 2 ? 0.85 : 0.12,
    )
  }
  for (const row of [A, B]) {
    batch.face(row[0], row[1], row[2], row[3], 1, light * 0.56, 0.12)
    batch.face(row[0], row[3], row[4], row[7], 1, light * 0.64, 0.12)
    batch.face(row[4], row[5], row[6], row[7], 1, light * 0.56, 0.12)
  }
}

// Iron socket and a bundle of three flame tongues. The last channel on a
// flame is its height above the wick, so wind never detaches it from the cup.
export function torch(batch, at, x, y, z = -0.35, size = 1) {
  const dir = Math.sign(x)
  const p = (h, offset = 0, dz = 0) =>
    at(x + size * (offset - dir * (h + 0.53) * 0.38), y + h * size, z + size * (dz - 0.29 * h))
  stem(
    batch,
    [p(-0.49, 0, 0.1), p(-0.23), p(0.23)],
    [0.045, 0.059, 0.071].map((r) => r * size),
    7,
    1,
    1.12,
    0.44,
  )
  batch.beam(p(-0.21), at(x, y - 0.25, z + 0.32), 0.075, 0.11, 3, 1.53, 0.4)
  const ring = [
    [-0.28, 0.075],
    [-0.21, 0.078],
    [-0.19, 0.057],
    [0.07, 0.069],
    [0.13, 0.138],
    [0.18, 0.145],
    [0.22, 0.107],
  ]
  stem(
    batch,
    ring.map(([h]) => p(h)),
    ring.map(([, r]) => r * size),
    9,
    3,
    1.24,
    0.84,
  )
  const wick = p(0.19)
  for (const k of [-1, 0, 1]) {
    const dx = k * 0.1
    const h = (k ? 0.33 + k * 0.072 : 0.58) * size
    let last
    for (const [rise, radius, lean] of [
      [0, 0.42, 0],
      [0.18, 0.9, 0.06],
      [0.41, 1, 0.27],
      [0.68, 0.52, -0.14],
      [1, 0.012, 0.5],
    ]) {
      const start = batch.positions.length / 3
      const r = size * (k ? 0.063 : 0.12) * radius
      for (let j = 0; j < 6; j++) {
        const a = (j * PI) / 3
        const v = wick
          .clone()
          .add(
            new Vector3(
              dx * size * (0.68 + rise) + lean * 0.088 + r * sin(a),
              rise * h,
              r * cos(a) - 0.047 * rise,
            ),
          )
        batch.vertex(v, j / 6, rise, 11, k ? 0.68 : 1, -1 - rise)
        if (last) batch.quad(last + j, last + ((j + 1) % 6), start + ((j + 1) % 6), start + j)
      }
      last = start
    }
  }
}

// A brace slopes outwards to the floor, with timber pegs, two iron straps,
// rope lashings and short rock anchors. One family of frames is used in
// the shaft, along the shore, at the shared opening and in both side bores.
export function pitFrame(batch, at, key, span, top, floor, lamps, brace = true) {
  const rand = seed(Math.floor(4417 * key) + 937)
  const plane = at(0, 0, 1)
    .sub(at(0, 0, 0))
    .normalize()
  const slope = (rand() - 0.5) * 0.19
  const beam = (a, b, w, brightness = 1) => prop(batch, a, b, w, plane, brightness, rand)
  const brow = (x) => at(x, top + (slope * x) / span)
  beam(brow(-span - 0.38), brow(span + 0.42), 0.28 + rand() * 0.09, 0.91)
  for (const k of [-1, 1]) {
    const h = top + slope * k
    const w = span - 0.21 - 0.19 * rand()
    const foot = span + 0.24 + 0.22 * rand()
    const x = (y) => k * (w + (foot - w) * Math.min(1.35, (h - y) / h))
    const p = (y, offset = 0, depth = 0) => at(x(y) + k * offset, y, depth)
    const width = 0.234 + rand() * 0.061
    const light = 0.85 + 0.24 * rand()
    beam(p(-1), p(h - 0.04), width, light)
    beam(p(floor), p(-0.98), width * 1.06, light * 0.67)
    const shoulder = h - 1.11 - 0.22 * rand()
    if (brace) beam(p(shoulder), brow(k * (w - 0.93 - 0.27 * rand())), 0.192, light * 0.84)
    for (const y of [0.56, shoulder, h - 0.34]) {
      const band = width + 0.062
      batch.beam(p(y - 0.062), p(y + 0.061), band, band, 3, 1.24, 0.36, plane)
      batch.beam(p(y, 0, -0.14), p(y, 0, -0.211), 0.06, 0.06, 2, 0.7, 0.43)
    }
    // Two turns of rope with a diagonal tuck around the timber.
    for (let i = 0; i < 2; i++) {
      const y = 0.69 + i * 0.067
      batch.beam(p(y), p(y + 0.061), width + 0.045, width + 0.042, 1, 1.34, 0.24, plane)
    }
    batch.beam(p(0.69, -0.109, -0.157), p(0.81, 0.083, -0.157), 0.047, 0.047, 1, 1.28, 0.19)
    if (k === lamps || lamps === 2) torch(batch, at, x(1.57), 1.57)
    // A battered end tapping into the rock completes the silhouette
    // without bringing the running space inboard, even at a turnout.
    for (const y of [1.2 + 0.35 * rand(), 2.64 + 0.18 * rand()]) {
      beam(p(y, -0.2, 0.14), p(y + 0.37 * rand(), 2.06, 0.31), 0.147, 0.79)
    }
  }
}

// A scalloped collar cut into the strata. The central opening is swept
// in the same pitched local frame as the rails even at the foot of the shaft.
export function ledge(batch, at, key, w, h, depth, warm = 0.4) {
  const rand = seed(Math.round(key * 7031) + 923)
  const n = 26
  const twist = (rand() - 0.5) * 0.55
  const profile = [
    [-1, 1.46, 0.8],
    [-0.79, 1.16, 0.92],
    [-0.47, 1.027, 1.18],
    [-0.12, 1, 1.02],
    [0.45, 1.043, 0.76],
    [1, 1.47, 0.44],
  ]
  const rock = Array.from({ length: n + 1 }, (_, i) => {
    const a = PI * (i / n - 0.5) * 1.35
    const f = 1 + 0.046 * cos(4 * a + key) + 0.07 * sin(7 * a + 1.2 * key) + 0.046 * rand()
    return {
      x: sin(Math.max(-1.57, Math.min(1.57, a))) * w * f,
      y: cos(a) * h * f,
      z: 0.25 * sin(3 * a) + twist * sin(a),
      light: 0.84 + 0.22 * rand(),
    }
  })
  let last
  for (const [z, factor, shade] of profile) {
    const row = []
    for (const { x, y, z: offset, light } of rock) {
      const radius = factor + (rand() - 0.5) * 0.065
      // Bury both feet in the wall, including where the river is far below.
      const foot = Math.max(0, -y / h)
      const p = at(
        x * (radius + foot * foot * 3.6),
        1.15 + y * radius * (y < 0 ? 4.9 : 1),
        depth * (z + offset),
      )
      const i = row.length
      row.push(batch.vertex(p, i * 0.099, z * 0.54 + offset * 0.28, 0, shade * light, warm))
      if (last && i) batch.quad(last[i - 1], last[i], row[i], row[i - 1])
    }
    last = row
  }
}
