import { Group, Vector3 } from '../billiards/vendor/three.module.min.js'
import { Batch, seed } from './surface.js'
import { boulder, loft } from './landmarks.js'
import { riverProfile } from './course.js'
import { riverRail, smooth } from './ride.mjs'
import { seal } from './seal.js'

const { sin, cos, PI, abs } = Math
const at = (x, y, distance) => new Vector3(x, y, -distance)
const sides = [-1, 1]
const apron = (s) => 2.88 * smooth(-s / 4)
const bank = (s, side) => 3.65 + apron(s) + 0.41 * sin(s * 0.32 + side) + 0.22 * cos(s * 0.78 - side)
const back = -riverRail.radius - 5.6
// The river bed and columns stay level while the rail curves past them.
// Daylight filters through the upper surface, far above the sunken arch.
function trench(b, end, rand) {
  const count = Math.ceil((end - back) / 0.88)
  let floor, top
  const walls = { '-1': null, 1: null }
  for (let j = 0; j <= count; j++) {
    const s = back + ((end - back) * j) / count
    const bed = [],
      water = []
    const add = (row, prev, p, u, v, mat, ao) => {
      const i = row.length
      row.push(b.vertex(p, u, v, mat, ao, 0))
      if (i && prev) b.quad(prev[i - 1], prev[i], row[i], row[i - 1])
    }
    for (let i = -11; i <= 11; i++) {
      const x = i * 0.76
      const y =
        -1.24 +
        0.079 * sin(s * 2.6 + x) +
        0.04 * cos(s * 0.66 - x * 2) +
        abs(x) ** 2 * (0.031 + rand() * 0.02)
      const shade = 0.46 + 0.27 * Math.min(1, abs(x)) + rand() * 0.13
      add(bed, floor, at(x, y, s), x * 0.31, s * 0.27, 8, shade)
      add(water, top, at(x, 28.2 + 0.16 * cos(s + x), s), x * 0.17, s * 0.18, 12, 1)
    }
    floor = bed
    top = water
    for (const side of sides) {
      const row = []
      for (let i = 0; i <= 36; i++) {
        const ledge = 0.23 * cos(i * 2.53 + s * 0.4) + 0.13 * sin(i * 0.21 + s * 1.34) + 0.21 * (rand() - 0.5)
        const x = side * (bank(s, side) + ledge - 0.39 * cos(i * 0.61) + 0.76 * smooth(i / 18))
        const y = i * 0.87 - 1.65 + 0.27 * rand()
        add(
          row,
          walls[side],
          at(x, y, s),
          s * 0.253,
          i * 0.21,
          7,
          0.71 + ledge * 0.23 + Math.min(i, 10) * 0.059,
        )
      }
      walls[side] = row
    }
  }
}

// The columns sink into the gravel. Broken shafts tilt away from the track,
// leaving their shattered ends and the copper collars in different states.
function column(b, x, s, h, whole, rand) {
  const radius = whole ? 0.55 : 0.51 + rand() * 0.18
  const lean = whole ? 0 : Math.sign(x) * 0.52
  const profile = [
    [-1.38, 1.51, 0, 0, 0.49],
    [-0.53, 1.51],
    [-0.43, 1.27],
    [-0.31, 1.24],
    [-0.24, 1],
    [h - 0.35, 0.89, lean * 0.73],
    [h - 0.24, 1.09, lean * 0.87],
    [h - 0.12, 1.14, lean],
    [h, 1.19, lean],
    [h, 0.004, lean],
  ]
  for (const v of profile) v[1] *= radius
  loft(b, at(x, 0, s), profile, 10, 8, rand, whole ? 0.041 : 0.105, 0.83, 0)
  for (const [y, dx, r] of [
    [-0.37, 0, 1.35],
    [h - 0.218, lean * 0.905, 1.17],
  ]) {
    loft(
      b,
      at(x + dx, 0, s),
      [
        [y - 0.057, r * radius],
        [y + 0.047, r * radius],
        [y + 0.082, (r - 0.16) * radius],
      ],
      10,
      3,
      rand,
      0.008,
      1.29,
      0.21,
    )
  }
}

// A true stone arch. Each voussoir has front, back, intrados and extrados;
// the centre wedge projects forward and reaches down into the opening.
function arch(b, s, rand) {
  for (const side of sides) {
    const x = side * 2.743
    column(b, x, s, 1.91, true, rand)
    b.beam(at(x - 0.76, 1.934, s), at(x + 0.76, 1.934, s), 1.39, 0.236, 8, 0.86, 0)
  }
  for (let i = -5; i <= 5; i++) {
    const key = i === 0
    const point = (k, outer, back) => {
      const a = ((i + k) * PI) / 11
      const amount = key && !outer ? -0.17 : 0
      return at(
        (outer ? 3.45 : 2.056) * sin(a),
        (outer ? 2.23 : 1.442 + amount) * cos(a) + 1.985,
        s + (back ? 0.49 : key ? -0.813 : -0.606),
      )
    }
    const loop = (k) => [point(k, 0, 0), point(k, 1, 0), point(k, 1, 1), point(k, 0, 1)]
    const l = loop(-0.5),
      r = loop(0.5)
    const lit = key ? 1.25 : 0.76 + rand() * 0.27
    for (let j = 0; j < 4; j++) {
      const next = (j + 1) % 4
      b.face(l[j], r[j], r[next], l[next], 8, j === 3 ? 0.44 : lit, 0, 0.28, 0.49)
    }
    if (key) {
      b.face(...l, 8, 0.65, 0)
      b.face(...r, 8, 0.65, 0)
    }
    // Recessed concentric trim and alternating carved, raised bosses.
    for (const t of [0.139, 0.881]) {
      const p = (u) => point(u, 0, 0).lerp(point(u, 1, 0), t)
      const left = p(-0.5),
        right = p(0.5)
      b.beam(left, right, 0.069, 0.082, 3, 1.21, 0.09, new Vector3(0, 0, 1))
    }
    if (i % 2 === 0) {
      const face = point(0, 0, 0).lerp(point(0, 1, 0), 0.5)
      const tip = face.clone().add(new Vector3(0, 0, key ? 0.23 : 0.13))
      const rosette = (a) => face.clone().add(new Vector3(0.236 * sin(a), 0.25 * cos(a), 0.003))
      for (let j = 0; j < 4; j++)
        b.face(rosette((j * PI) / 2), tip, rosette(((j + 1) * PI) / 2), face, 3, 1.93, 0.239)
    }
  }
}

// Long ribbon leaves use the shared foliage material's vertex motion.
function kelp(b, root, rand) {
  for (let j = 0; j < 7; j++) {
    const h = 0.54 + rand() * 1.77,
      radius = 0.052 + rand() * 0.097,
      hue = rand() * 0.55
    const phase = rand() * PI * 2,
      angle = j * 2.4,
      lean = 0.26 + rand() * 0.57
    let left, right
    for (let k = 0; k <= 7; k++) {
      const u = k / 7
      const shift = sin(u * 5.7 + phase) * u * 0.243
      const p = root
        .clone()
        .add(new Vector3(cos(angle) * lean * u + shift, h * u, sin(angle) * lean * u - shift))
      const w = radius * (0.02 + sin(u * PI) ** 0.69)
      const edge = (dir) =>
        b.vertex(
          p.clone().add(new Vector3(dir * w, 0, dir * w * cos(phase + u * 5))),
          (dir + 1) / 2,
          u,
          4,
          0.43 + 0.68 * u,
          hue,
        )
      const a = edge(-1),
        c = edge(1)
      if (k) b.quad(left, right, c, a)
      left = a
      right = c
    }
  }
}

// Sweep the I-section through exactly the same tangent frames as the
// running rails. Share rings along the curve, split only the hard edges
// of the flanges. No internal end caps or open joints at the elbow.
function girder(b, dir) {
  const { start, arcStart, arcEnd } = riverRail
  const from = start - 1.35,
    to = arcEnd + 1.6
  const count = Math.ceil((arcEnd - arcStart) / 0.34)
  const distances = [from]
  for (let i = 0; i <= count; i++) distances.push(arcStart + ((arcEnd - arcStart) * i) / count)
  distances.push(to)
  const section = (d) => {
    const { y, z, s, c } = riverProfile(d)
    return (x, h) => new Vector3(dir * x, y + c * h, z - s * h)
  }
  for (const [top, bottom, half, m, lit, web] of [
    [-0.108, -0.172, 0.12, 2, 1.28],
    [-0.172, -0.707, 0.068, 3, 0.71, true],
    [-0.707, -0.753, 0.11, 3, 0.85],
  ]) {
    let prev
    for (const d of distances) {
      const at = section(d)
      const corners = [
        at(1.25 - half, top),
        at(1.25 + half, top),
        at(1.25 + half, bottom),
        at(1.25 - half, bottom),
      ]
      if (d === from || d === to) b.face(...corners, m, lit * 0.76, 0)
      const row = []
      for (let j = 0; j < 4; j++) {
        // The top and bottom of the web are internal to the flanges.
        if (web && !(j % 2)) continue
        const a = b.vertex(corners[j], d - from, 0, m, lit, 0)
        const c = b.vertex(corners[(j + 1) % 4], d - from, 0.6, m, lit, 0)
        const i = row.length
        row.push(a, c)
        if (prev) b.quad(prev[i], a, c, prev[i + 1])
      }
      prev = row
    }
  }
  for (let d = from; d < to; d += 2.04) {
    const point = section(d)
    const { s, c } = riverProfile(d)
    const normal = new Vector3(0, c, -s)
    b.beam(point(1.06, -0.04), point(1.49, -0.04), 0.18, 0.18, 3, 1.09, 0, normal)
    b.beam(point(1.12, 0.057), point(1.42, 0.057), 0.135, 0.054, 11, 1, 0, normal)
  }
}

export function submerged(material) {
  const group = new Group()
  group.name = '水中の四分円'
  let b = new Batch()
  const rand = seed(63196)
  const end = riverRail.wall - riverRail.arcEnd + 1.6
  trench(b, end, rand)
  arch(b, 1.5, rand)
  // The fracture sits inside the cliff, with an irregular stone lintel
  // above it. The water and the later temple hall overlap behind that rim.
  for (let i = -3; i <= 3; i++) {
    const s = end - 1.55 + 0.38 * sin(i * 1.27)
    const x = i * 1.49
    const y = 5.38 + 0.48 * cos(i * 1.9)
    loft(
      b,
      at(x, y, s),
      [
        [-1.1, 0.24],
        [0, 1.28],
        [4, 1.84],
        [12, 1.76],
        [24, 2.5],
      ],
      10,
      7,
      rand,
      0.18,
      1.2,
      0,
    )
    boulder(b, at(x, y - 0.08, s - 1.1), 1.18, 1.96, 7, rand, 0)
    kelp(b, at(x, y + 0.1, s - 1.73), rand)
  }
  for (const side of sides) {
    // Uneven tops and trailing weeds give the descending rider a scale cue.
    for (let s = back + 1; s < -1; s += 3.3 + rand() * 1.1) {
      const h = 1.81 + rand() * 3.4 + 18 * smooth((-s - 4) / 16)
      column(b, side * (2.61 + apron(s - 1) + rand() * 0.4), s, h, false, rand)
    }
    for (let s = back; s < end; s += 1.65 + rand() * 1.06) {
      const size = 0.47 + rand() * 0.68
      const x = side * (2.04 + size * 1.05 + rand() * 0.33)
      boulder(b, at(x, -0.48, s), size, 0.91 + rand() * 2.87, 7, rand, 0)
      const pebble = 0.18 + rand() * 0.42
      boulder(b, at(side * (1.73 + pebble * 0.87), -0.94, s + 0.34), pebble, pebble * 1.21, 8, rand, 0)
      kelp(b, at(side * (1.989 + rand() * 0.33), -0.96, s - 0.52), rand)
      for (let y = 1; y < 26; y += 2.6 + rand() * 2.7) {
        const x = side * (3.5 + apron(s) + rand() * 0.55)
        const size = 0.54 + rand() * 0.64
        boulder(b, at(x, y, s), size, 1.5 + rand() * 1.76, 7, rand, 0)
        if (rand() < 0.64) kelp(b, at(x - side * 0.48, y + 0.57, s), rand)
      }
    }
  }
  const river = b.build(material)
  b = new Batch()
  for (const dir of sides) girder(b, dir)
  // Anchor the hanging track on transverse girders. Every tie, including
  // those in the upright section, uses the same local normal as the rails.
  for (let d = riverRail.start; d < riverRail.arcEnd; d += 4.63) {
    const { y, z, s, c } = riverProfile(d)
    const normal = new Vector3(0, c, -s)
    const p = (x, h) => new Vector3(x, y + c * h, z - s * h)
    b.beam(p(-7.4, -0.44), p(7.4, -0.44), 0.38, 0.32, 1, 0.62, 0, normal)
    for (const dir of sides) {
      b.beam(p(dir * 1.4, -0.54), p(dir * (3.9 + apron(-z)), -1.9), 0.175, 0.24, 3, 0.83, 0, normal)
      b.beam(p(dir * 1.19, -0.44), p(dir * 1.33, -0.44), 0.42, 0.39, 3, 1, 0, normal)
    }
  }
  const gate = seal(material)
  group.add(river, gate, b.build(material))
  group.update = (frame) => {
    river.visible = !frame.ice
    if (frame.ice) gate.visible = false
    else gate.update(frame)
  }
  return group
}
