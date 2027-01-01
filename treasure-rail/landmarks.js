import { Vector3 } from '../billiards/vendor/three.module.min.js'
import { station, forest, forkPose } from './course.js'
import { seed } from './surface.js'
import { tuning, smooth, mix } from './ride.mjs'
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
// Hanging vines run across the track between tree crowns. Use a separate
// random stream so that adding leaves never shifts the banks at a junction.
export function canopy(batch, s, rand, branch) {
  const { at } = station(s, branch)
  const skew = 0.9 * rand() - 0.45
  for (let strand = 0; strand < 2; strand++) {
    const low = 3.98 + 0.65 * rand() + strand * 0.6
    const tilt = 0.26 * (rand() - 0.5)
    const width = strand ? 0.046 : 0.085
    let prev
    // A vine above a switch can project against open sky. Hang its ends
    // from branches emerging from the same rock bank, on either route.
    const shoots = []
    for (let i = -10; i <= 10; i++) {
      const x = 0.54 * i,
        y = low + 0.098 * x * x + tilt * x,
        z = x * skew + strand * (1.1 - x * 0.34) + 0.13 * sin(x * 2)
      const p = at(x, y, z)
      if (branch && Math.abs(i) === 10) shoots.push([Math.sign(i), p])
      if (prev) batch.beam(prev, p, width, width, 1, 1.24, 0)
      prev = p
      if (Math.abs(i) > 8 || rand() < (strand ? 0.64 : 0.26)) continue
      // Cupped, heart-shaped leaves with a raised central rib. The shortest
      // strand still clears the eye and the rails by more than a metre.
      const sign = i % 2 === 0 ? 1 : -1
      const len = 0.45 + 0.42 * rand(),
        lean = sign * (0.28 + 0.47 * rand()),
        tone = -0.08 - rand() * 0.88
      let last
      for (let j = 0; j <= 6; j++) {
        const t = j / 6
        const w = 0.36 * len * (0.01 + sin(PI * t ** 0.67) ** 0.75)
        const row = []
        for (let k = -1; k <= 1; k++) {
          const h = len * t - Math.abs(k) * w * 0.94 * (1 - t)
          const leaf = at(
            x + lean * h + k * w,
            y - h + lean * k * w,
            z - len * t * t * 0.47 + Math.abs(k) * w * 0.39,
          )
          row.push(batch.vertex(leaf, (k + 1) / 2, t, 4, 0.8 + 0.56 * t, tone))
        }
        if (last) for (let k = 0; k < 2; k++) batch.quad(last[k], last[k + 1], row[k + 1], row[k])
        last = row
      }
    }
    for (const [side, p] of shoots) {
      const crown = at(side * 3.94, 5.27, 0.34)
      if (!strand) {
        // Both vines wrap the same trunk. The root reaches the riverbed
        // even where the far bank has peeled away from the fork.
        const bend = at(side * 4.31, 2.8, 0.68)
        batch.beam(at(side * 4.65, -1.8, 0.49), bend, 0.45, 0.48, 1, 0.63, 0)
        batch.beam(bend, crown, 0.33, 0.39, 1, 0.77, 0)
      }
      batch.beam(crown, p, 0.19, 0.22, 1, 0.83, 0)
      for (let j = 0; j < 5; j++)
        blade(batch, p, j * 1.26 + 0.9 * rand(), 3 + rand() * 2.7, -1 + rand(), 0.82, rand(), rand)
    }
  }
}
// The roots stay on the approach bank, even when the trail beyond it
// breaks away. The branches lean out over the last few sleepers.
export function overhang(batch, s, rand) {
  const { at, f } = station(s)
  const yaw = Math.atan2(f.x, f.z)
  for (const side of [-1, 1]) {
    let joint = at(4.6 * side, -1.8)
    for (let i = 0; i < 3; i++) {
      const x = side * (4.35 - i * 1.61)
      const crown = at(x, 5.4 - 0.71 * i + rand() * 0.24, 0.45 + i * 3.24 + side * 0.63)
      const w = 0.54 - i * 0.204
      batch.beam(joint, crown, w, w, 1, 0.71, 0)
      joint = crown
      for (let j = 0; j < 10; j++) {
        const a = yaw + (tau * (j + rand() * 0.38)) / 10
        blade(
          batch,
          crown,
          a,
          2.35 + rand() * 1.39,
          -0.52 + rand() * 1.14,
          0.58 + 0.4 * rand(),
          rand(),
          rand,
          j % 4 === 0,
        )
      }
    }
  }
}
// A palm's last leaflet can extend past the centre rib. Measure the finished
// frond, then scale it about its stem only if it reaches the running space.
// The plant's roots and the random stream for the next shrubs stay fixed.
function limitFrond(batch, start, root, axis, room) {
  const p = batch.positions
  let reach = room
  for (let i = start; i < p.length; i += 3) {
    const inward = (root.x - p[i]) * axis.x + (root.y - p[i + 1]) * axis.y + (root.z - p[i + 2]) * axis.z
    reach = Math.max(reach, inward)
  }
  if (reach <= room) return
  const scale = room / reach
  for (let i = start; i < p.length; i += 3) {
    p[i] = root.x + (p[i] - root.x) * scale
    p[i + 1] = root.y + (p[i + 1] - root.y) * scale
    p[i + 2] = root.z + (p[i + 2] - root.z) * scale
  }
}
export function garden(batch, s, rand, setback = 0) {
  const { at, r, u, origin } = station(s)
  for (const k of [-1, 1]) {
    const x = k * (2.74 + setback + rand() * 1.34),
      y = -0.6 + rand() * 1.8
    const root = at(x, y)
    const outward = r.clone().multiplyScalar(k)
    const room = Math.abs(x) - (tuning.gauge / 2 + 0.3)
    boulder(batch, at(x, -1.16), 0.94 + rand(), y + 1.25, 7, rand)
    for (let i = 0; i < 11; i++) {
      const a = (tau * i) / 11 + rand() * 0.38
      const start = batch.positions.length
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
      limitFrond(batch, start, root, outward, room)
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
    const trunk = at(k * (4.28 + rand() * 2), -2),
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
    const high = at(k * (2.87 + rand() * 1.55), 4.34 + rand() * 1.58)
    batch.beam(trunk.clone().add(new Vector3(0, h * 0.86, 0)), high, 0.44, 0.44, 1, 0.55, 0)
    for (let j = 0; j < 11; j++) {
      const first = batch.positions.length
      blade(
        batch,
        high,
        (j * tau) / 11,
        2.25 + rand() * 2.65,
        rand() * 3.2 - 1.3,
        0.76 + rand() * 0.56,
        rand(),
        rand,
        j % 3 === 0,
      )
      limitFrond(batch, first, high, u, high.y - origin.y - 2.5)
    }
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

  for (const k of [-1, 1]) {
    const w = 2.36 + rand() * 0.16
    batch.beam(at(k * w, -3.1), at(k * (w - 0.22), 3.57), 0.31, 0.34, 1, 0.78)
    batch.beam(at(k * w, 2.25), at(k * 1.2, 3.57), 0.24, 0.28, 1, 0.82)
    if (k === (s % 24 ? -1 : 1)) lamp(batch, at, k * (w - 0.11), 1.72)
    for (const h of [0.5, 0.84, 2.5])
      batch.beam(at(k * (w - 0.11), h), at(k * (w - 0.11), h + 0.12), 0.44, 0.42, 3)
  }
  batch.beam(at(-2.7, 3.48), at(2.7, 3.6), 0.38, 0.37, 1, 0.89)
}
// Both faces of the spur share a jagged leading edge on the incoming
// centre plane. Sweep them back along the two inner banks. No isolated
// obstacle in the switch, and no view through the gap between two tubes.
function divide(batch, leg, fork, jungle, ice) {
  const layers = [-13, -3.7, -1.46, -0.62, 0.08, 0.61, 1.38, 2.05, 2.73, 3.22, 4.31, 5.68, 7.35, 10]
  const start = 16.7
  const lip = forkPose(start)
  const z = start - lip.z + lip.x * Math.tan(lip.yaw)
  for (const branch of [-1, 1]) {
    const side = Math.sign(station(leg.straight, branch).f.dot(fork.r))
    let prev
    for (let i = 0; i <= 24; i++) {
      const { at } = station(leg.fork + start + i * 0.8, branch)
      const row = []
      const grow = smooth(i / 4)
      for (let j = 0; j < layers.length; j++) {
        const y = layers[j]
        const cut = sin(j * 1.88 + i * 0.79) * 0.19 + sin(j * 4.82 + i * 1.63) * 0.125
        const width = mix(lip.x / cos(lip.yaw), (jungle ? 2.72 : 2.45) + cut, grow)
        const crown = jungle ? 0 : 1.74 * smooth((y - 2.19) / 2.06)
        const p = i
          ? at(-side * (width - crown), y + grow * cut * 0.61, cut * 0.64)
          : fork.at(0, y, z + 0.2 * sin(j * 1.62) - crown)
        row.push(
          batch.vertex(p, i * 0.189, y * 0.26, jungle ? 7 : 0, 1.04 + cut, Math.max(0.18, 1.52 - y * 0.27)),
        )
        if (prev && j) batch.quad(prev[j - 1], prev[j], row[j], row[j - 1])
      }
      prev = row
    }
  }
  if (ice) return
  if (!jungle) {
    // The central upright belongs to the nose, behind the crossing.
    const at = (x, y, d = 0) => fork.at(x, y, z - 0.32 + d)
    batch.beam(at(0, -11.2), at(0, 3.62), 0.34, 0.36, 1, 1.19)
    for (const h of [0.36, 0.52, 2.13, 3.09]) batch.beam(at(0, h), at(0, h + 0.1), 0.42, 0.41, 3)
    for (const k of [-1, 1]) batch.beam(at(0, 2.57), at(k * 1.16, 3.58), 0.23, 0.26, 1)
    lamp(batch, at, 0, 1.61)
    return
  }
  const rand = seed(6391 + Math.floor(leg.fork))
  // Moss and roots wrap around the rock, leaving the sleeper ends clear.
  const root = fork.at(0, 3.78, z - 0.55)
  boulder(batch, fork.at(0, 1.04, z + 0.88), 0.88, 4.61, 7, rand)
  boulder(batch, fork.at(0, -0.62, z + 0.2), 0.74, 1.31, 7, rand)
  for (const k of [-1, 1]) {
    let from = root
    for (let i = 1; i <= 10; i++) {
      const p = fork.at(k * (0.13 + 0.12 * sin(i * 0.74)), 3.78 - 0.56 * i, z - 0.43 - 0.27 * cos(i * 1.23))
      batch.beam(from, p, 0.23, 0.28, 1, 0.89, 0)
      if (i >= 4) blade(batch, p, i * 1.7, 0.51, -0.19, 0.19, 0.83, rand)
      from = p
    }
  }
  for (let j = 0; j < 16; j++)
    blade(batch, root, j * 0.69, 1.8 + rand() * 1.56, rand() - 0.71, 0.5, rand(), rand, j % 4 === 1)
  for (let j = 0; j < 12; j++)
    blade(
      batch,
      fork.at(0, 0.16, z - 0.31),
      j * 0.52,
      0.56 + rand() * 0.27,
      0.65 * rand(),
      0.18,
      rand(),
      rand,
    )
}

// A single framed gallery up to the crossing. After the central
// upright each branch has its own ribs and light on the outside wall.
function header(batch, fork, n) {
  const { x, z, yaw } = forkPose(n)
  const w = x + 2.32 * cos(yaw)
  const at = (a, y, d = 0) => fork.at(a, y, n - z - 2.32 * sin(yaw) + d)
  for (const k of [-1, 1]) {
    batch.beam(at(k * w, -11.2), at(k * (w - 0.11), 3.48), 0.29, 0.31, 1, 1.21)
    batch.beam(at(k * w, 2.1), at(k * (w - 1.22), 3.48), 0.26, 0.3, 1)
    for (const y of [0.47, 0.67, 2.27, 3.08])
      batch.beam(at(k * (w - 0.1), y), at(k * (w - 0.1), y + 0.12), 0.41, 0.4, 3, 1.2)
    if (n !== 3) lamp(batch, at, k * (w - 0.14), 1.71)
  }
  batch.beam(at(-w - 0.32, 3.49), at(w + 0.32, 3.49), 0.35, 0.34, 1, 1.24)
}
export function bores(batch, leg, rand, ice = false) {
  const jungle = leg.fork > forest
  const fork = station(leg.fork)
  divide(batch, leg, fork, jungle, ice)
  if (ice) return
  if (!jungle) for (const n of [-6, 3, 11]) header(batch, fork, n)
  const mouth = 20
  for (const branch of [-1, 1]) {
    const side = Math.sign(station(leg.straight, branch).f.dot(fork.r))
    if (jungle) {
      // Keep the leafy ceiling over both arcs. The first shared vine
      // spans the fork before either bank has diverged.
      if (branch === 1) canopy(batch, leg.fork + 5, rand, branch)
      const bank = station(leg.fork + 3.6, branch)
      boulder(batch, bank.at(side * 4.45, 0.83), 1.51, 4.18, 7, seed(3862 + side))
      for (let n = 6; n <= tuning.turn + 10; n += 3) {
        const { at } = station(leg.fork + n, branch)
        if (n >= 30 && n % 12 === 6) canopy(batch, leg.fork + n, rand, branch)
        for (const k of [side, -side]) {
          // Keep the inside open until each bank fits on its own side of
          // the fork. A frond on the opposite path can otherwise cross ours.
          if (k === -side && forkPose(n).x < 5.6) continue
          const x = k * (3.85 + rand() * 0.58)
          const h = 4.6 + rand() * 5
          boulder(batch, at(x * 1.22, -1.6), 1.75, h, 7, rand)
          const root = at(x, n % 2 ? -0.16 : 3.85)
          for (let j = 0; j < 10; j++)
            blade(
              batch,
              root,
              (j * tau) / 10,
              1.1 + rand() * 1.25,
              j * 0.29 - 0.86,
              0.26 + rand() * 0.37,
              rand(),
              rand,
              j === 4,
            )
          const high = at(x, 4.85 + rand() * 0.8)
          batch.beam(at(x * 1.22, 1.6), high, 0.27, 0.29, 1, 0.63, 0)
          // At the mouth the two banks spread apart. Let their crowns
          // reach over the open water, keeping the rail level clear.
          if (n >= 12 && n <= 30 && n % 6 === 0) {
            const tip = at(k * 0.83, 3.68 + rand() * 0.82, 1.1)
            batch.beam(high, tip, 0.2, 0.23, 1, 0.86, 0)
            for (let j = 0; j < 9; j++)
              blade(batch, tip, j * 0.7, 2.4 + rand() * 1.65, rand() - 0.45, 0.69, rand(), rand, j % 4 === 0)
          }
          for (let j = 0; j < 6; j++)
            blade(batch, high, j * 1.045, 2.1 + rand() * 3.25, rand() - 1.4, 0.77, rand(), rand)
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
        const f = 1 + 0.22 * Math.max(0, i - length + 3)
        const radius = (2.55 + 0.19 * sin(i * 0.49 + j) + rand() * 0.23) * f
        const x = radius * Math.sin(Math.max(-PI * 0.5, Math.min(PI * 0.5, a)))
        const y = 1.38 + radius * cos(a) * (Math.abs(a) > PI * 0.5 ? 4.2 : 1)
        // Bake light into each ring in track space. The brighter wall
        // alternates with the actual lantern posts every ten metres.
        const dz = i + (x < 0 ? 0 : 10) - 0.68
        const falloff = (dz - 20 * Math.round(dz / 20)) ** 2 + (y - 1.76) ** 2
        const light = 0.76 + 0.11 * sin(i * 0.45 + j * 0.16) + 1.35 / (1 + falloff * 0.28)
        row.push(batch.vertex(at(x, y), j * 0.241, i * 0.222, 0, light, Math.max(0.14, 1.97 - 0.39 * y)))
        if (prev && j) batch.quad(prev[j - 1], prev[j], row[j], row[j - 1])
      }
      prev = row
      if (i % 10 === 1) {
        for (const side of [-1, 1]) {
          const x = side * 2.26
          batch.beam(at(x, -11.2), at(x, 3.24), 0.33, 0.4, 1, 1.36)
          batch.beam(at(x, 2.36), at(x * 0.57, 3.64), 0.23, 0.33, 1, 1.18)
          for (const h of [0.54, 0.78, 2.12, 3.04]) batch.beam(at(x, h), at(x, h + 0.13), 0.43, 0.49, 3, 1.26)
          if (side === (i % 20 === 1 ? -1 : 1)) lamp(batch, at, x, 1.76)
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
export function passage(batch, s, rand) {
  const { at } = station(s)
  const r = 2.78,
    y = 1.63,
    type = 0,
    heat = 0.04,
    n = 13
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
    const radius = r - (key ? 0.28 : 0) - rand() * 0.36
    const front = -0.67 - rand() * 0.23
    wedge(a + 0.003, b - 0.003, radius, r + 1.6 + rand() * 0.67, front, 1.18, 1.02 + rand() * 0.4, type)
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
  for (const k of [-1, 1])
    for (let i = 0; i < 4; i++)
      boulder(batch, at(k * (4.2 + rand()), -1.45 + 1.18 * i, 0.6), 1.9, 3.56, 0, rand, heat)
}
