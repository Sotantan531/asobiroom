import { forest, junctionAt, forkPose, station, dividerTip } from './course.js'
import { Batch, seed } from './surface.js'
import { Vector3 } from '../billiards/vendor/three.module.min.js'

const { sin, cos, PI } = Math
const both = [-1, 1]

// The same bedrock finish as the far shore. In the glacier the third
// channel carries snow cover instead of reflected heat. Split the ridge
// normals into clean fracture faces and keep the snow lip as a separate rim.
function berg(batch, at, rand, x, y, z, radius, height, length, floe = false) {
  const n = floe ? 7 : 9
  const spin = rand() * 2 * PI
  const lean = radius * (rand() - 0.5) * (floe ? 0.1 : 0.54)
  const tilt = floe ? 0.04 : 0.13
  const ribs = Array.from({ length: n }, (_, i) => {
    const a = spin + ((i + 0.24 * rand()) * 2 * PI) / n
    return {
      dx: sin(a) * (0.77 + rand() * 0.23),
      dz: cos(a) * (0.79 + rand() * 0.21),
      h: 1 - tilt * (1 + cos(a + spin) * 0.74 + rand() * 0.46),
      light: 0.82 + 0.23 * rand(),
    }
  })
  const ring = (ratio, rise, rough, snow = 0) =>
    ribs.map(({ dx, dz, h }) => {
      const size = ratio * (1 - rough * rand())
      return at(x + dx * radius * size + lean * rise, y + h * height * rise + snow, z + dz * length * size)
    })
  const crown = floe ? 0.91 : 0.35 + rand() * 0.41
  const lip = Math.min(height * 0.11, floe ? 0.09 : 0.18)
  const levels = [
    ring(1, 0, 0.06),
    ...(floe ? [] : [ring(1, 0.55, 0.14), ring(crown + 0.15, 0.85, 0.1)]),
    ring(crown, 1, 0.06),
    ring(crown * 1.035, 1, 0.04, lip),
    ring(crown * 0.83, 1, 0.04, 1.46 * lip),
  ]
  const top = at(x + lean, y + height * (1 - tilt * 0.48) + lip, z)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const light = ribs[i].light
    for (let k = 1; k < levels.length; k++) {
      const a = levels[k - 1],
        b = levels[k]
      const rim = k >= levels.length - 2
      batch.face(a[i], b[i], b[j], a[j], 7, light * (k === 1 ? 0.88 : 1), rim ? -1 : 0)
    }
    const edge = levels.at(-1)
    const first = batch.vertex(edge[i], 0, 0, 7, light, -1)
    batch.vertex(top, 0.5, 1, 7, 1, -1)
    batch.vertex(edge[j], 1, 0, 7, light, -1)
    batch.index.push(first, first + 1, first + 2)
  }
}

// Tapered flutes with a shoulder where meltwater freezes against the arch.
function icicle(batch, at, x, y, z, width, drop, rand) {
  const tilt = rand() * 0.12 - 0.06
  const tip = batch.vertex(at(x + tilt, y - drop, z), 0.5, 0, 7, 1.24, 0)
  let row
  for (const [q, w] of [
    [0.45, 0.48],
    [0.12, 0.73],
    [-0.08, 1.24],
  ]) {
    const ring = []
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3
      const r = width * w * (0.89 + 0.2 * rand())
      ring.push(
        batch.vertex(
          at(x + tilt * q + r * sin(a), y - drop * q, z + r * cos(a)),
          i / 6,
          q,
          7,
          1.09 - q * 0.1,
          0,
        ),
      )
    }
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6
      if (row) batch.quad(row[i], ring[i], ring[j], row[j])
      else batch.index.push(tip, ring[i], ring[j])
    }
    row = ring
  }
}

function arch(batch, at, rand) {
  const high = 4.3 + rand() * 1.24
  const drift = rand() * 0.51 - 0.25
  let prev
  for (let i = -10; i <= 10; i++) {
    const x = i * 0.56
    const y = high - Math.min(2.72, x * x * 0.105) + rand() * 0.39
    const front = x * drift - 0.55 - rand() * 0.72
    const row = [
      at(x, y, front + 1.82),
      at(x, y, front),
      at(x, y + 0.56, front - 0.24),
      at(x, high + 1.21 + rand() * 0.73, front + 0.12),
      at(x, high + 2.04, front + 2.2),
    ]
    if (prev) {
      for (let k = 0; k < 4; k++)
        batch.face(prev[k], row[k], row[k + 1], prev[k + 1], 7, 0.64 + 0.11 * k, k === 3 ? -1 : 0)
      batch.face(row[0], prev[0], prev[4], row[4], 7, 0.71, 0)
      for (let j = 0; j < 3; j++) {
        const dx = x - rand() * 0.53
        const span = Math.abs(dx) > 2.12 ? 2.5 : Math.min(1.54, y - 3.13)
        const drop = 0.22 + rand() ** 2 * span
        icicle(batch, at, dx, y + 0.18, front + 0.32 + j * 0.21, 0.061 + 0.076 * drop, drop, rand)
      }
    }
    prev = row
  }
}

// The blue wall fractures into flat planes, but wind-blown snow rolls
// over the lip of each shelf. Sweep an irregular ogee profile along the
// bank, then attach every icicle to the underside of its actual cornice.
function cornice(batch, at, k, rand, top, run, depth) {
  const bands = [
    [0.94, -2.16, 0.63, 0],
    [0.31, -0.72, 0.7, 0],
    [0.13, -0.33, 0.74, 0],
    [0.055, -0.19, 1, -0.16],
    [-0.03, -0.066, 1, -0.72],
    [0, 0.071, 1.06, -1],
    [0.132, 0.195, 1.08, -1],
    [0.52, 0.253, 0.92, -0.96],
    [1, 0.187, 0.82, -0.68],
  ]
  const warp = rand() * 2 * PI
  const lean = (rand() - 0.5) * 0.73
  let prev
  for (let j = 0; j <= 12; j++) {
    const u = j / 6 - 1
    const width = Math.pow(Math.max(0.0001, 1 - u * u), 0.54)
    const x = depth + (1 - width) * 1.47 + 0.16 * sin(j * 1.21 + warp)
    const y = top + u * lean + width * (0.16 * sin(warp + j * 0.82) + 0.073 * rand())
    const z = u * run
    const row = bands.map(([dx, dy, light, snow]) => {
      const p = at(k * (x + dx * (6.3 - x) * width), y + dy * width, z)
      return batch.vertex(p, z * 0.34, dy, 7, light, snow)
    })
    if (prev) {
      for (let i = 1; i < row.length; i++) batch.quad(prev[i - 1], prev[i], row[i], row[i - 1])
    }
    prev = row
    if (j < 3 || j > 9 || rand() < 0.24) continue
    const drop = 0.24 + 0.91 * rand() ** 1.6
    icicle(batch, at, k * (x + 0.152), y - 0.035, z, 0.042 + 0.096 * drop, drop, rand)
    if (j % 2) icicle(batch, at, k * (x + 0.14), y - 0.024, z + 0.19, 0.052, 0.46 * drop, rand)
  }
}

// Work in the frame of each individual track. Keep the inner banks clear
// until there is enough space for two ridges in the middle of the switch.
export function glacier(batch, s) {
  const entry = s === Math.ceil(forest)
  if (!entry && s % 3) return
  const fork = junctionAt(s)
  const offset = fork && s - fork.fork
  if (fork && offset >= 15 && offset < 18) {
    // A snow-capped buttress gives the leading edge of the split depth
    // when seen head-on through the whiteout. All three feet meet the ice.
    const rand = seed(Math.floor(fork.fork * 43))
    const { at } = station(fork.fork)
    if (fork.triple) {
      const { width, z } = dividerTip(true)
      for (const k of both) {
        berg(batch, at, rand, k * (width + 0.54), -1.68, z + 2.61, 1.13, 10.44, 2.79)
        berg(batch, at, rand, k * (width + 0.18), -1.74, z + 0.98, 0.69, 5.69, 1.58)
        berg(batch, at, rand, k * width, -1.54, z - 0.17, 0.45, 2.33, 0.96)
      }
    } else {
      berg(batch, at, rand, 0, -1.68, 19.53, 1.49, 10.44, 2.85)
      berg(batch, at, rand, -0.16, -1.74, 17.79, 0.72, 5.69, 1.56)
      berg(batch, at, rand, 0.18, -1.54, 16.96, 0.48, 2.33, 0.93)
    }
    if (Math.floor(fork.fork) % 21 >= 7) arch(batch, station(fork.fork + 2.4, fork.triple ? 0 : 1).at, rand)
  }
  const shared = fork && forkPose(offset).x < (fork.triple ? 8.5 : 5.7)
  const branches = shared ? both : [fork?.selected]
  for (const branch of branches) {
    const bank = branch ?? 1
    const rand = seed(Math.floor(s * 7717) + bank * 9287)
    const track = station(s, branch)
    const { at } = track
    const outside = shared && branch * fork.rightBranch
    for (const side of shared ? [outside] : both) {
      // A tall, split face behind a shelf and small broken slabs on the water.
      const r = 1.63 + rand() * 0.95
      const x = side * (2.31 + r + rand() * 0.64)
      const h = 5.32 + rand() * 7.8 + 1.62 * sin(s * 0.17)
      berg(batch, at, rand, x, -2, 0, r, h, 2.52 + rand())
      if (rand() > 0.3)
        berg(batch, at, rand, side * (3.46 + rand() * 0.29), -1.93, -1.13, 1.21, 2.04 + rand() * 3.37, 1.61)
      // Use a private seed so the details never move the arch, the
      // opposite wall or any of the existing floes between attempts.
      const wind = seed(8131 * s + 43 * side + 3 * bank)
      if (wind() < 0.7)
        cornice(batch, at, side, wind, 1.63 + 2.54 * wind(), 1.36 + wind(), 1.96 + 0.38 * wind())
      if (wind() < 0.82)
        cornice(batch, at, side, wind, -0.84 + 0.79 * wind(), 1.96 + wind(), 1.78 + 0.49 * wind())
      const floe = 0.24 + rand() * 0.44
      berg(
        batch,
        at,
        rand,
        side * (1.66 + floe),
        -1.56,
        rand() * 2.6 - 1.3,
        floe,
        0.34 + rand() * 0.19,
        floe * 1.22,
        true,
      )
    }
    if (entry || (!shared && s % 21 === 0 && s > forest + 8)) arch(batch, at, rand)
  }
}

export function iceCliff(batch, s, cutBank) {
  if (s % 3) return
  const { at } = station(s)
  const rand = seed(s * 4651)
  for (const k of both) {
    const { bend, width, z } = cutBank(s, k, true)
    berg(
      batch,
      at,
      rand,
      k * Math.max(8.45, bend * k + width + 2.54 + rand()),
      -35,
      0,
      4.4 + rand(),
      42 + rand() * 10,
      4.6,
    )
    const shelf = 0.5 + 0.5 * sin(0.241 * z + 1.87 * k)
    berg(
      batch,
      at,
      rand,
      k * Math.max(7.48, bend * k + width + 1.67),
      -36,
      1.7,
      3.56 + rand(),
      12 + rand() * 7 + shelf * 12,
      4.17,
    )
    berg(
      batch,
      at,
      rand,
      k * Math.max(5.25, bend * k + width - 2.9 + rand() * 2.21),
      -34,
      0,
      1.55 + rand() + 0.86 * shelf,
      1.9 + rand() * 2 + shelf * 4.72,
      2.86,
    )
  }
}

// Built once per splash site, locally aligned to the branch at touchdown.
export function iceShore(stage, material) {
  const batch = new Batch()
  const rand = seed(3261 + stage)
  const at = (x, y, z) => new Vector3(x, y, -z)
  if (stage === 4) {
    // The bridge stands 25 m above a second, solid shelf. Keep all of
    // the formations clear of the track while the decision is pending.
    batch.face(at(-15, 0, -26), at(15, 0, -26), at(15, 0, 15), at(-15, 0, 15), 6, 1, 1, 30 * 0.14, 41 * 0.122)
    for (const side of both) {
      for (let i = 0; i < 16; i++) {
        const z = -21 + i * 2.03
        const x = side * (7.3 + 0.85 * sin(z * 0.53 + side) + 0.49 * cos(z * 0.8))
        berg(batch, at, rand, x, -1, z, 3.5, 26 + rand() * 3.5, 3.6)
        berg(batch, at, rand, x * 0.87, -1, z, 2.52, 4 + rand() * 14, 2.84)
        const shelf = 10 + rand() * 5
        berg(batch, at, rand, x * 0.92, shelf, z, 2.93, 0.59, 2.56, true)
        for (let j = 0; j < 6; j++)
          icicle(
            batch,
            at,
            x * 0.92 - side * (2.11 + rand() * 0.57),
            shelf + 0.26,
            z + rand() * 2.04 - 1,
            0.13 + rand() * 0.27,
            0.72 + rand() * 3.24,
            rand,
          )
      }
    }
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 3.31
    const curve = 2.14 * sin(i * 0.85 + stage) - Math.min(7, 0.035 * x * x)
    if (stage !== 4) berg(batch, at, rand, x, -3, 17 + rand() * 2 + curve, 4.5, 44 + rand() * 11, 4.3)
    else berg(batch, at, rand, x, -3, 13 + curve, 4.5, 26.6 + rand(), 4.3)
    berg(batch, at, rand, x, -1, 10 + rand() * 2 + curve, 3.6, 6 + rand() * 12, 3.57)
    berg(batch, at, rand, x, -1, 8 + rand() + curve, 2, 1.76 + rand() * 3, 1.82)
    // The overhanging shelf above the pool carries a fringe of melt ice.
    const shelf = 2.52 + rand() * 0.62
    berg(batch, at, rand, x, shelf, 8.9 + curve, 3.1, 0.68, 2.39, true)
    for (let j = 0; j < 7; j++)
      icicle(
        batch,
        at,
        x + rand() * 2.3 - 1.15,
        shelf + 0.11,
        7.43 + rand() * 0.31 + curve,
        0.11 + rand() * 0.12,
        0.55 + rand() * 1.27,
        rand,
      )
  }
  for (const side of both) {
    for (let i = 0; i < 15; i++) {
      const size = 0.21 + rand() * 0.75
      berg(
        batch,
        at,
        rand,
        side * (2 + size + rand() * 4.5),
        -0.33,
        rand() * 7,
        size,
        0.36 + rand() * 0.24,
        size * 1.4,
        true,
      )
    }
  }
  return batch.build(material)
}
