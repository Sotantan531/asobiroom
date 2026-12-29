import { station, end, forest, shrine, mine, routeFrame, routeKey } from './course.js'
import { tuning, legs } from './ride.mjs'
import { Batch, seed } from './surface.js'
import { loft } from './landmarks.js'
// Width and elevation of the head, web and flanges in metres. Duplicate
// edge vertices so the abrasion and rust stop at the chamfers.
const profile = [
  [-0.093, -0.155],
  [-0.093, -0.13],
  [-0.026, -0.106],
  [-0.024, -0.063],
  [-0.057, -0.052],
  [-0.059, -0.014],
  [-0.043, 0],
  [0.043, 0],
  [0.059, -0.014],
  [0.057, -0.052],
  [0.024, -0.063],
  [0.026, -0.106],
  [0.093, -0.13],
  [0.093, -0.155],
]
const ends = legs.map((l, i) => l.takeoff + [5, 5, 5, 4, 2][i])
const broken = legs[2].takeoff + 98
function rails(a, b, mat, high, branch = 1, warm = +(a < forest), supports = a < shrine) {
  const batch = new Batch(),
    rand = seed(Math.floor(a * 411))
  const n = Math.ceil((b - a) / 0.88)
  const width = tuning.gauge * 0.5
  for (let j = 0; j <= n; j++) {
    const d = a + ((b - a) * j) / n,
      s = station(d, branch)
    for (const x of [-width, width]) {
      const stride = 4 * profile.length
      profile.forEach(([w, h], i) => {
        const [w2, h2] = profile[(i + 1) % profile.length]
        const m = i >= 5 && i <= 7 ? 2 : 3,
          light = i === 6 ? 1.14 : m === 2 ? 0.86 : i === 4 || i === 9 ? 0.49 : 0.97
        const z = j === n ? -0.009 : 0
        const k = batch.vertex(s.at(x + w, h, z), d * 0.44, 0, m, light, warm)
        batch.vertex(s.at(x + w2, h2, z), d * 0.44, 0.18, m, light, warm)
        if (j) batch.quad(k - stride, k + 1 - stride, k + 1, k)
      })
    }
  }
  for (let i = Math.ceil(a / tuning.tie); i * tuning.tie < b; i++) {
    const s = station(i * tuning.tie, branch),
      y = -0.225 - rand() * 0.014
    const { at } = s
    const half = 1.14 + rand() * 0.065
    batch.beam(at(-half, y), at(half, y), 0.218 + rand() * 0.038, 0.116, 1, 0.68 + rand() * 0.46, warm, s.u)
    for (const x of [-width, width]) {
      batch.beam(at(x - 0.156, -0.158), at(x + 0.156, -0.158), 0.204, 0.024, 3, 0.86, warm, s.u)
      if (high && branch === 1)
        for (const k of [-0.117, 0.117]) {
          const loop = []
          for (let h = 0; h < 6; h++) {
            const w = (h * Math.PI) / 3
            loop.push(
              batch.vertex(
                at(x + k + 0.026 * Math.sin(w), -0.105, 0.026 * Math.cos(w)),
                0.2 * h,
                1,
                2,
                0.78,
                warm,
              ),
            )
            batch.vertex(at(x + k + 0.029 * Math.sin(w), -0.147, 0.029 * Math.cos(w)), 0.2 * h, 0, 3, 1, warm)
            if (h) batch.quad(loop[h] - 2, loop[h] - 1, loop[h] + 1, loop[h])
          }
          batch.quad(loop[5], loop[5] + 1, loop[0] + 1, loop[0])
          batch.quad(loop[0], loop[1], loop[2], loop[3])
          batch.quad(loop[0], loop[3], loop[4], loop[5])
        }
      if (i % 9 === 0)
        batch.beam(at(x + 0.026, -0.088, -0.32), at(x + 0.026, -0.088, 0.32), 0.052, 0.066, 3, 1.3, warm, s.u)
    }
    if (i % 7 === 0 && supports) {
      batch.beam(at(-1.35, -0.46), at(1.35, -0.46), 0.29, 0.33, 1, 0.52, warm, s.u)
      for (const side of [-1, 1]) {
        batch.beam(at(side * 0.96, -0.48), at(side * 1.3, -36), 0.25, 0.29, 1, 0.55, warm)
        batch.beam(at(side * 1.16, -0.5), at(-side * 1.08, -4.5), 0.14, 0.22, 3, 0.77, warm)
      }
    }
  }
  return batch.build(mat)
}
// Recycle the same eight straight rail sections. There is no fork mesh,
// branch choice, or disconnected rail within this loop.
function straightLoop(material) {
  const pool = new Map()
  const len = 21 * tuning.tie
  return (group, frame, active) => {
    const { d, stage } = frame
    const id = !active ? -1 : stage < 2 ? 0 : stage < 4 ? 1 : 2
    for (const [k, meshes] of pool) for (const m of meshes) m.visible = k === id
    if (!active) return
    if (!pool.has(id)) {
      const near = rails(0, len, material, true, 1, +(id === 0), id !== 2)
      const far = rails(0, len, material, false, 1, +(id === 0), id !== 2)
      const chunks = Array.from({ length: 8 }, (_, i) => (i < 3 ? near.clone() : far.clone()))
      group.add(...chunks)
      pool.set(id, chunks)
    }
    const first = Math.floor((d - 2) / len) * len
    const base = station(d)
    for (const [i, mesh] of pool.get(id).entries()) {
      mesh.position.copy(base.at(0, 0, first + i * len - d))
    }
  }
}

// A fractured shelf below the last sleepers. In the fourth stage both
// outcomes share this mesh, its distance, and the first sight of open air.
function precipice(material, stage) {
  const batch = new Batch(),
    rand = seed(850 + stage),
    depth = [5, 15, 37, 39][stage]
  for (let x = -4; x <= 4; x++) {
    const z = 1.33 + rand() * 0.6
    const v = station(0).at(x * 1.23, -0.42 - rand() * 0.24, -z)
    loft(
      batch,
      v,
      [
        [-depth, 1.84],
        [-depth * 0.6, 1.22],
        [-2, 1.51],
        [-0.6, 1.13],
        [-0.12, 1.31],
        [0, 1.09],
        [0.03, 0.01],
      ],
      9,
      stage < 2 ? 0 : 7,
      rand,
      0.16,
      0.88,
    )
  }
  if (stage === 3) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const pos = station(0).at(side * (2.7 + j * 0.76), -0.57, -1 - j * 2.4)
        loft(
          batch,
          pos,
          [
            [-31, 2.31],
            [-1, 1.2],
            [0.42, 1.1],
            [0.5, 0.75],
            [1.32, 0.75],
            [1.4, 0.82],
            [1.56, 0.86],
            [1.57, 0.01],
          ],
          8,
          8,
          rand,
          0.05,
        )
      }
      for (let k = 0; k < 7; k++) {
        const pos = station(0).at(side * (8 + rand() * 5), -7, 8 + k * 3)
        loft(
          batch,
          pos,
          [
            [-30, 3.7],
            [-5, 4.4],
            [0, 3.2],
            [3, 2.6],
            [4 + rand() * 4, 0.02],
          ],
          10,
          7,
          rand,
          0.18,
        )
      }
    }
  }
  return batch.build(material)
}

export function trackKit(material) {
  const loop = straightLoop(material)
  const parts = new Map(),
    shelves = []
  // Each switch is materialised only after lock. A short second path must
  // remain in sight as the player banks away from it.
  return function update(group, frame) {
    const { phase, d, stage, age, routes = [] } = frame
    routeFrame(routes)
    const straight = ['HOME', 'INTRO', 'RUNNING', 'QUESTION_INTRO', 'ANSWERING'].includes(phase)
    loop(group, frame, straight)
    const leg = legs[stage]
    const cut =
      phase === 'WRONG' ||
      frame.cliff ||
      (stage === 3 && phase === 'SUSPENSE' && age > 2.72) ||
      (phase === 'FAKE_OUT' && (!frame.rescue || age < tuning.bridge))
    for (const o of shelves) if (o) o.visible = false
    if (
      stage < 4 &&
      (cut ||
        (stage === 3 &&
          (phase === 'FAKE_OUT' || phase === 'CORRECT' || (phase === 'SUSPENSE' && age > 2.72))))
    ) {
      if (!shelves[stage]) {
        shelves[stage] = precipice(material, stage)
        group.add(shelves[stage])
      }
      const shelf = shelves[stage]
      shelf.visible = true
      shelf.position.copy(station(ends[stage]).origin)
    }
    const stop = cut ? ends[stage] : Math.min(end, d + 100)
    const active = new Set()
    function show(a, b, branch = 1) {
      const high = branch === 1 && a < d + 20
      const key = [a, b, branch, routeKey(b)].join('/')
      active.add(key)
      let mesh = parts.get(key)
      if (!mesh || (high && !mesh.userData.high)) {
        if (mesh) {
          group.remove(mesh)
          mesh.geometry.dispose()
        }
        mesh = rails(a, b, material, high, branch)
        mesh.userData.high = high
        parts.set(key, mesh)
        group.add(mesh)
      }
      mesh.visible = true
      mesh.position.y = a > mine && b < forest && frame.speed > 24 && b < d ? -0.32 * (d - b) ** 2 : 0
    }
    if (!straight) {
      const stops = [leg.fork, leg.straight, ends[stage], broken, broken + 9, end]
        .filter((x) => x > leg.lock - 16)
        .sort((a, b) => a - b)
      for (let a = leg.lock - 16; a < stop; ) {
        const b = Math.min(a + 16, stops.find((x) => x > a) ?? end)
        if (b > d - 6 && a !== broken) show(a, b)
        if (b <= a) break
        a = b
      }
      if (routes[stage] && d < leg.straight + 3) {
        show(leg.fork, leg.straight, -1)
        show(leg.straight, leg.straight + (stage === 4 ? 23 : 14), -1)
      }
    }
    for (const [key, mesh] of parts)
      if (!active.has(key)) {
        mesh.visible = false
        if (straight || Math.abs(Number(key.split('/')[0]) - d) > 96) {
          group.remove(mesh)
          mesh.geometry.dispose()
          parts.delete(key)
        }
      }
  }
}
