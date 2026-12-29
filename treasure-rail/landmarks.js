import { Vector3 } from '../billiards/vendor/three.module.min.js'
import { station, forest, mine, ruins, shrine, pit } from './course.js'
import { Batch } from './surface.js'
import { legs, tuning } from './ride.mjs'
const { sin, cos, PI } = Math
const tau = 2 * PI
// Polygonal loft with profile changes, twisted axes and per-ring ambient occlusion.
export function loft(batch, base, profile, n, type, rand, amplitude = 0.07, brightness = 1, heat = 1) {
  let last
  for (const [h, r, x = 0, z = 0, ao = 1] of profile) {
    const row = []
    for (let i = 0; i <= n; i++) {
      const a = (tau * i) / n,
        rad = r * (1 + amplitude * (sin(a * 3 + h) + rand() - 0.5))
      const p = base.clone().add(new Vector3(x + rad * sin(a), h, z + rad * cos(a)))
      row.push(batch.vertex(p, (i * Math.max(2, r * 0.87)) / n, h * 0.27, type, ao * brightness, heat))
      if (i && last) batch.quad(last[i - 1], last[i], row[i], row[i - 1])
    }
    last = row
  }
}
export function boulder(batch, center, size, h, type, rand, heat = 1) {
  const x = size * (rand() - 0.5) * 0.7
  loft(
    batch,
    center,
    [
      [-h * 0.65, size * 0.3, 0, 0, 0.45],
      [-h * 0.24, size * 0.92, 0, 0, 0.71],
      [h * 0.31, size, x * 0.35],
      [h * 0.72, size * 0.71, x],
      ...(type === 7
        ? [
            [h * 0.87, size * 0.51, x * 1.18],
            [h * 0.909, size * 0.28, x * 0.8],
          ]
        : []),
      [h * (type === 7 ? 0.926 : 1), 0.008, x * 0.67],
    ],
    8,
    type,
    rand,
    0.23,
    0.73 + rand() * 0.41,
    heat,
  )
}
function column(batch, c, rand, h = 12) {
  const r = 1.25
  const rows = [
    [-37, 2.6],
    [0.15, 1.9],
    [0.17, 1.66],
    [0.46, 1.65],
    [0.5, r],
    [0.68, r],
    [0.73, 1.34],
    [0.98, 1.34],
    [1.01, r],
  ]
  for (let i = 2; i < h; i += 1.38) rows.push([i - 0.08, r], [i, 1.16], [i + 0.07, r])
  rows.push([h + 0.13, r], [h + 0.23, r * 1.29], [h + 0.48, r * 1.29], [h + 0.5, 0.01])
  loft(batch, c, rows, 10, 8, rand, 0.024)
}
export function wheel(batch, at, x, y, r, rand) {
  for (let i = 0; i < 24; i++) {
    const p = (k, l) => at(x, y + r * cos((k * tau) / 24) * l, r * sin((k * tau) / 24) * l)
    batch.beam(p(i, 1), p(i + 1, 1), 0.22, 0.29, 3, 1.3)
    batch.beam(p(i, 1.05), p(i, 1.17), 0.2, 0.15, 2, 0.72)
    if (i % 3 === 0) batch.beam(at(x, y), p(i, 1), 0.16, 0.14, 3, 1.65)
  }
  batch.beam(at(x - 0.36, y), at(x + 0.36, y), r * 0.23, r * 0.23, 2)
}
export function mineWorks(batch, s, rand) {
  const { at, u } = station(s),
    side = Math.floor(s / 15) % 2 ? 1 : -1
  for (const k of [-1, 1]) {
    const x = k * (4.7 + rand() * 2)
    for (let j = 0; j < 3; j++) {
      const z = j * 5
      batch.beam(at(x, -18, z), at(x + 0.4, 12, z), 0.35, 0.39, 3, 1.18)
      for (let y = -9; y < 12; y += 5) {
        batch.beam(at(x, y, z), at(x, y + 4.9, z + 5), 0.19, 0.19, 3, 1.05)
        batch.beam(at(x, y, z), at(x, y, z + 5), 0.23, 0.32, 1, 1.4)
      }
    }
    if (side === k) {
      wheel(batch, at, x - k * 1.1, 2.6, 1.72, rand)
      batch.beam(at(x, 5), at(0, 7), 0.53, 0.48, 1)
      for (let y = 6; y >= -0.7; y -= 0.35) {
        const link = (t) => at(k * 3.1 + 0.09 * sin(t), y + 0.23 * cos(t))
        for (let n = 0; n < 6; n++)
          batch.beam(link((n * PI) / 3), link(((n + 1) * PI) / 3), 0.043, 0.044, 2, 0.61)
      }
    } else {
      // Broken haulage siding and a flared, braced ore hopper.
      for (const a of [-0.63, 0.63]) batch.beam(at(x + a, 0.93, -6), at(x + a, 1.1, 5), 0.16, 0.14, 2, 0.66)
      for (let i = -5; i < 5; i++) batch.beam(at(x - 1, 0.77, i), at(x + 1, 0.77, i), 0.23, 0.18, 1)
      for (const sign of [-1, 1]) {
        batch.face(
          at(x + sign * 0.68, 1.37, -0.97),
          at(x + sign * 0.68, 1.37, 0.97),
          at(x + sign * 1, 2.5, 1.25),
          at(x + sign * 1, 2.5, -1.25),
          3,
          1.52,
        )
        batch.face(
          at(x - 0.68, 1.37, sign * 0.97),
          at(x + 0.68, 1.37, sign * 0.97),
          at(x + 1, 2.5, sign * 1.25),
          at(x - 1, 2.5, sign * 1.25),
          1,
        )
        batch.beam(at(x + sign, 2.5, -1.25), at(x + sign, 2.5, 1.25), 0.13, 0.13, 2)
      }
    }
  }
}
// A ribbed blade curves along its spine. Broad leaves have staggered
// splits, palm fronds are built up from narrow, separate leaflets.
export function blade(batch, p, a, len, rise, w, color, rand, palm = false) {
  const f = new Vector3(sin(a), 0, cos(a)),
    r = new Vector3(cos(a), 0, -sin(a))
  const at = (k, side = 0) =>
    p
      .clone()
      .addScaledVector(f, len * k)
      .addScaledVector(r, side)
      .add(new Vector3(0, rise * k + len * k * (1 - k) * 1.35 - Math.abs(side) * 0.48, 0))
  const n = palm ? 12 : 7
  let prev
  for (let j = 0; j <= n; j++) {
    const u = j / n,
      width = w * (0.034 + sin(u * PI) ** 0.64)
    const row = []
    for (const i of [-1, 0, 1]) {
      const y = u + (i === 0 ? 0 : 0.018 * rand())
      const k = width * (palm ? 0.12 : rand() < 0.18 ? 0.59 : 1)
      row.push(batch.vertex(at(y, i * k), 0.5 + i * 0.5, u, 4, 0.54 + 0.53 * u, color))
    }
    if (j) {
      for (let i = 1; i <= 2; i++) batch.quad(prev[i - 1], prev[i], row[i], row[i - 1])
      if (palm)
        for (const side of [-1, 1]) {
          const s = side * width * (1 + rand() * 0.32)
          batch.face(
            at(u - 0.066),
            at(u),
            at(u + 0.21, s),
            at(u + 0.14, s * 0.95),
            4,
            0.88 + rand() * 0.38,
            color,
          )
        }
    }
    prev = row
  }
}
export function garden(batch, s, rand) {
  const { at } = station(s)
  for (const k of [-1, 1]) {
    const x = k * (2.95 + rand() * 2.65),
      y = -0.6 + rand() * 1.8
    const root = at(x, y)
    boulder(batch, at(x, -1.16), 0.94 + rand(), y + 1.25, 7, rand)
    for (let i = 0; i < 11; i++) {
      const a = (tau * i) / 11 + rand() * 0.38
      blade(
        batch,
        root,
        a,
        0.8 + rand() * 1.22,
        i * 0.21 - 0.77,
        0.19 + rand() * 0.26,
        rand(),
        rand,
        i % 5 === 1,
      )
    }
    if (rand() < 0.42)
      for (let j = 0; j < 4; j++)
        blade(
          batch,
          root.clone().add(new Vector3(0, 1, 0)),
          j * 1.57,
          0.4,
          0.3 + rand() * 0.6,
          0.107,
          2,
          rand,
        )
    const trunk = at(k * (6 + rand() * 4), -2),
      h = 10 + rand() * 9
    loft(
      batch,
      trunk,
      [
        [-5, 2],
        [1, 1.64],
        [2, 0.94],
        [h * 0.5, 0.68, -k * 0.9],
        [h, 0.46, -k * 2],
      ],
      8,
      1,
      rand,
      0.14,
      0.67,
      0,
    )
    const high = at(k * (3.3 + rand() * 1.9), 4.4 + rand() * 2.6)
    batch.beam(trunk.clone().add(new Vector3(0, h * 0.86, 0)), high, 0.44, 0.44, 1, 0.55, 0)
    for (let j = 0; j < 11; j++)
      blade(
        batch,
        high,
        (j * tau) / 11,
        2.5 + rand() * 3.9,
        rand() * 4 - 2,
        0.76 + rand() * 0.56,
        rand(),
        rand,
        j % 3 === 0,
      )
    const start = at(k * (1.95 + rand() * 1.38), 6.6)
    let prev = start
    for (let i = 1; i < 11; i++) {
      const cur = start.clone().add(new Vector3(0.24 * sin(i * 0.65), -i * 0.52, 0.16 * cos(i * 0.7)))
      batch.beam(prev, cur, 0.045, 0.045, 4, 0.61, 0.28)
      if (i % 2 === 0) blade(batch, cur, i * 1.64, 0.34, -0.22, 0.12, 0.63, rand)
      prev = cur
    }
  }
}
export function landmark(batch, s, rand) {
  const { at } = station(s)
  if (s < mine || (s > legs[1].takeoff + 31 && s < forest)) {
    for (const k of [-1, 1]) {
      const w = 2.36 + rand() * 0.16
      batch.beam(at(k * w, -3.1), at(k * (w - 0.22), 3.57), 0.31, 0.34, 1, 0.78)
      batch.beam(at(k * w, 2.25), at(k * 1.2, 3.57), 0.24, 0.28, 1, 0.82)
      if (k === (s % 2 ? -1 : 1)) lamp(batch, at, k * (w - 0.11), 1.72)
      for (const h of [0.5, 0.84, 2.5])
        batch.beam(at(k * (w - 0.11), h), at(k * (w - 0.11), h + 0.12), 0.44, 0.42, 3)
    }
    batch.beam(at(-2.7, 3.48), at(2.7, 3.6), 0.38, 0.37, 1, 0.89)
  } else if (s < forest) mineWorks(batch, s, rand)
  else if (s > ruins - 15 && s < shrine - 24) {
    for (const k of [-1, 1]) {
      if (s > pit && s < pit + 63) continue
      const x = k * (4.5 + rand() * 3)
      column(batch, at(x, -3), rand, rand() < 0.35 ? 3 : 13)
      column(batch, at(k * 15, -13), rand, 19)
      batch.beam(at(x, -2.5), at(k * 16, -2.5), 3.4, 1.6, 8)
    }
    if (s % 45 === 0 && (s < pit + 12 || s > pit + 46)) {
      for (const side of [-1, 1]) column(batch, at(side * 8.5, -3), rand, 11)
      batch.beam(at(-9.4, 8.8), at(9.4, 8.8), 2.7, 1.18, 8)
    }
  }
}
// The two bores begin where the centre lines have enough clearance.
// Sweep the rock and mine frames along each rail so the occlusion is
// symmetric before the cart turns. No signs or indication of the answer.
export function bores(batch, leg, rand) {
  const jungle = leg.fork > forest && leg.fork < ruins
  const sky = leg.fork >= ruins
  const fork = station(leg.fork)
  // The divider stays on the incoming bearing. It should never swing into
  // the chosen track when that track begins carrying the world with it.
  // The long-radius switch needs room for both tracks until they have
  // separated far enough to accommodate the inner wall and its lights.
  const mouth = tuning.forkMouth
  const ridge = fork.at(0, -1.8, mouth + 6)
  if (sky) {
    column(batch, ridge, rand, 11)
  } else {
    boulder(batch, ridge, 3.3, 9, jungle ? 7 : 0, rand)
    boulder(batch, fork.at(0, -1.1, mouth + 12), 6, 11, jungle ? 7 : 0, rand)
  }
  for (const branch of [-1, 1]) {
    const side = Math.sign(station(leg.straight, branch).f.dot(fork.r))
    if (jungle || sky) {
      for (let n = 6; n <= tuning.turn + 10; n += 3) {
        const { at } = station(leg.fork + n, branch)
        for (const k of [side, -side]) {
          if (k === -side && n < mouth + 1) continue
          const x = k * (3.55 + rand() * 0.58)
          if (sky) {
            const pillar = at(x, -1.6)
            column(batch, pillar, rand, 6 + rand() * 6)
            if (n % 6 === 0) batch.beam(at(x, 6), at(x * 1.8, 6), 1.7, 1.8, 8)
            continue
          }
          const h = 4.6 + rand() * 5
          boulder(batch, at(x * 1.14, -1.6), 1.91, h, 7, rand)
          const root = at(x, n % 2 ? -0.16 : 3.85)
          for (let j = 0; j < 10; j++)
            blade(
              batch,
              root,
              (j * tau) / 10,
              1.1 + rand() * 1.8,
              j * 0.29 - 0.86,
              0.26 + rand() * 0.37,
              rand(),
              rand,
              j === 4,
            )
          const high = at(x, 5.4)
          for (let j = 0; j < 6; j++)
            blade(batch, high, j * 1.045, 2 + rand() * 2.8, rand() - 1.4, 0.64, rand(), rand)
        }
      }
      continue
    }
    let prev
    const length = tuning.turn + 11 - mouth
    for (let i = 0; i <= length; i++) {
      const dist = leg.fork + mouth + i
      const { at } = station(dist, branch)
      const row = []
      // Arch springline 1.4 m. The first ring forms a thick recessed mouth.
      for (let j = 0; j <= 20; j++) {
        const a = ((j - 10) * PI) / 14
        const f = i === 0 ? 1.35 : 1 + 0.24 * Math.max(0, i - length + 3)
        const radius = (2.81 + 0.23 * sin(i * 0.49 + j) + rand() * 0.29) * f
        const x = radius * Math.sin(Math.max(-PI * 0.5, Math.min(PI * 0.5, a)))
        const y = 1.38 + radius * cos(a) * (Math.abs(a) > PI * 0.5 ? 4.2 : 1)
        const light = i < 2 ? 1.38 : 0.66 + 0.12 * sin(i * 0.45 + j * 0.16)
        row.push(batch.vertex(at(x, y), j * 0.241, i * 0.222, 0, light, Math.max(0.14, 1.97 - 0.39 * y)))
        if (prev && j) batch.quad(prev[j - 1], prev[j], row[j], row[j - 1])
      }
      prev = row
      if (i % 10 === 1) {
        for (const side of [-1, 1]) {
          const x = side * 2.55
          batch.beam(at(x, -3.9), at(x, 3.24), 0.33, 0.4, 1, 1.36)
          batch.beam(at(x, 2.36), at(x * 0.57, 3.64), 0.23, 0.33, 1, 1.18)
          for (const h of [0.54, 0.78, 2.12, 3.04]) batch.beam(at(x, h), at(x, h + 0.13), 0.43, 0.49, 3, 1.26)
          lamp(batch, at, x, 1.76)
        }
        batch.beam(at(-1.61, 3.66), at(1.61, 3.66), 0.34, 0.35, 1, 1.18)
      }
    }
  }
}
function lamp(batch, at, x, y) {
  const p = (h, dx = 0) => at(x + dx, y + h, -0.32)
  batch.beam(p(-0.16), p(0.16), 0.17, 0.17, 11)
  for (const k of [-1, 1]) {
    batch.beam(p(k * 0.16), p(k * 0.23), 0.26, 0.26, 3, 1.6)
    batch.beam(p(-0.19, 0.093 * k), p(0.19, 0.093 * k), 0.035, 0.22, 3)
  }
}

// A rider sees the next space through the opening for several seconds.
// The voussoirs have depth, tapered sides, and an unbroken inner reveal.
export function passage(batch, s, setting, rand) {
  const { at } = station(s)
  const wild = setting === 'daylight'
  const ruin = setting === 'aqueduct'
  const r = ruin ? 3.34 : 2.78,
    y = ruin ? 2.65 : 1.63
  const type = ruin ? 8 : 0
  const heat = ruin || wild ? 0.04 : 0.94
  const n = ruin ? 17 : 13
  function wedge(a, b, inner, outer, front, back, light, m) {
    const point = (angle, radius, z) => at(Math.sin(angle) * radius, y + Math.cos(angle) * radius, z)
    const corners = (z) => [point(a, inner, z), point(b, inner, z), point(b, outer, z), point(a, outer, z)]
    const p = corners(front),
      q = corners(back)
    batch.face(...p, m, light, heat, 0.56, 0.69)
    batch.face(...q, m, light * 0.87, heat)
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4
      batch.face(p[k], q[k], q[j], p[j], m, light * (k === 0 ? 0.54 : 0.76), heat, 1.1, 0.58)
    }
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n - 0.5) * PI
    const b = a + PI / n
    const key = i === (n - 1) / 2
    const radius = r - (key ? 0.28 : 0) - (wild ? rand() * 0.36 : 0)
    const front = -0.67 - rand() * 0.23
    wedge(a + 0.003, b - 0.003, radius, r + 1.6 + rand() * 0.67, front, 1.18, 1.02 + rand() * 0.4, type)
    if (ruin) wedge(a + 0.005, b - 0.005, radius + 0.16, r + 0.33, front - 0.13, front, 1.6, 8)
    if (wild) {
      const x = Math.sin(a) * r,
        h = y + Math.cos(a) * r
      for (let j = 0; j < 8; j++)
        blade(batch, at(x, h + 0.25, 1.05), j * 0.785, 1 + rand() * 1.44, -rand() * 0.9, 0.43, rand(), rand)
      if (Math.abs(x) > 1.73 || i % 2) {
        const len = Math.min(h - 0.32, 0.41 + rand() * (Math.abs(x) < 1.73 ? 0.8 : 3.6))
        let last = at(x, h, 0.5)
        for (let j = 1; j <= 6; j++) {
          const tip = at(x + 0.15 * sin(j), h - (len * j) / 6, 0.57 + 0.11 * cos(j))
          batch.beam(last, tip, 0.035, 0.05, 4, 0.61, 0.24)
          if (j % 2) blade(batch, tip, j, 0.45, -0.22, 0.165, rand(), rand)
          last = tip
        }
      }
    }
  }
  for (const k of [-1, 1]) {
    if (ruin) {
      column(batch, at(k * (r + 1.12), -5, 0), rand, 6.45)
      for (let j = 0; j < 4; j++) column(batch, at(k * (5.55 + j * 2.45), -25, 0), rand, 33 - j * 0.65)
      batch.beam(at(k * 4, 6.8), at(k * 14, 6.8), 2.1, 1, 8, 1.44, 0)
    } else {
      for (let i = 0; i < 4; i++)
        boulder(batch, at(k * (4.2 + rand()), -1.45 + 1.18 * i, 0.6), 1.9, 3.56, 0, rand, heat)
      if (!wild) {
        const x = k * 2.5
        batch.beam(at(x, -4, -1.24), at(x, 3.11, -1.24), 0.39, 0.54, 1, 1.43)
        batch.beam(at(x, 2.4, -1.24), at(x * 0.55, 3.77, -1.24), 0.33, 0.52, 1, 1.54)
        lamp(batch, (a, b, c) => at(a, b, c - 1.3), x, 1.72)
      }
    }
  }
}
