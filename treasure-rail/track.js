import {
  station,
  riverStation,
  end,
  forest,
  shrine,
  routeFrame,
  routeKey,
  junctionAt,
  forkPose,
} from './course.js'
import {
  tuning,
  legs,
  smooth,
  panelTime,
  gate,
  bridgeStart,
  cliffLip,
  lavaPits,
  riverRail,
  crest,
  valley,
} from './ride.mjs'
import { Batch, seed } from './surface.js'
import { bridgeKit, stringers } from './bridge.js'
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
const ends = legs.map((l, i) => l.verdict + cliffLip(i))
const bladeStart = 4.4
function rails(a, b, mat, high, branch = 1, warm = +(a < forest), supports = a < shrine, crossing = false) {
  const batch = new Batch(),
    rand = seed(Math.floor(a * 411))
  const bent = a < riverRail.arcEnd && b > riverRail.start - 5
  const section = bent ? riverStation : station
  const n = Math.ceil((b - a) / (a < 0 || bent ? 0.36 : 0.88))
  const width = tuning.gauge * 0.5
  const fork = junctionAt(b)
  const triple = fork?.triple
  const arm = fork && a >= fork.fork ? branch : undefined
  const entry = arm !== undefined && a < fork.fork + (triple ? 20 : 16) && station(fork.fork)
  const outside = entry && branch * fork.rightBranch
  const last = [null, null]
  for (let j = 0; j <= n; j++) {
    const d = a + ((b - a) * j) / n,
      s = section(d, arm)
    for (const x of [-width, width]) {
      const slot = x < 0 ? 0 : 1
      // On a three-way switch both curved pairs taper out of the
      // uninterrupted straight pair. Seat each crossing frog just
      // beneath the running surface so the steel never flickers.
      const inner = entry && x * outside < 0
      const blade = inner || (triple && outside)
      const t = blade ? d - fork.fork : 0
      if (blade && t < bladeStart) continue
      const tongue = blade ? 0.13 + 0.87 * smooth((t - bladeStart) / 2.85) : 1
      let top = inner && branch === -1 ? -0.006 * smooth((t - 9) / 2) * smooth((14 - t) / 2) : 0
      if (triple && inner) top -= 0.006 * smooth((t - 13) / 1.1) * smooth((17 - t) / 1.1)
      const first = batch.positions.length / 3
      profile.forEach(([w, h], i) => {
        const [w2, h2] = profile[(i + 1) % profile.length]
        const m = i >= 5 && i <= 7 ? 2 : 3,
          light = i === 6 ? 1.14 : m === 2 ? 0.86 : i === 4 || i === 9 ? 0.49 : 0.97
        const z = j === n ? -0.009 : 0
        const k = batch.vertex(s.at(x + w * tongue, h + top, z), d * 0.44, 0, m, light, warm)
        batch.vertex(s.at(x + w2 * tongue, h2 + top, z), d * 0.44, 0.18, m, light, warm)
        if (last[slot] !== null) {
          const edge = last[slot] + i * 2
          batch.quad(edge, edge + 1, k + 1, k)
        }
      })
      last[slot] = first
    }
  }
  for (let i = Math.ceil(a / tuning.tie); i * tuning.tie < b; i++) {
    const s = section(i * tuning.tie, arm),
      y = -0.225 - rand() * 0.014
    // One long sleeper under all paths. Place it midway between
    // corresponding stations, then project each rail seat onto it.
    const offset = entry && i * tuning.tie - fork.fork
    const split = entry && forkPose(offset)
    const shared = split && split.x < (triple ? 2.56 : 1.29)
    if (shared && branch !== (triple ? 0 : 1)) continue
    const shift = shared && triple ? split.z * 0.5 : 0
    const at = shared ? (x, h, z = 0) => entry.at(x, h, offset - split.z + shift + z) : s.at
    const spread = shared && split.x + shift * Math.tan(split.yaw)
    const outer = shared ? width / Math.cos(split.yaw) + spread : width
    const half = outer + 0.39 + rand() * 0.065
    batch.beam(at(-half, y), at(half, y), 0.218 + rand() * 0.038, 0.116, 1, 0.68 + rand() * 0.46, warm, s.u)
    const pad = shared ? Math.abs(spread - width / Math.cos(split.yaw)) : 0
    const seats = [-outer, outer]
    if (shared && triple && outer - width > 0.315) seats.push(-width, width)
    if (shared && (triple ? Math.abs(pad - width) > 0.315 : split.x > 0.17))
      seats.push(...(pad > 0.155 ? [-pad, pad] : [0]))
    for (const x of seats) {
      batch.beam(at(x - 0.156, -0.158), at(x + 0.156, -0.158), 0.204, 0.024, 3, 0.86, warm, s.u)
      if (high)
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
    if (i % 7 === 0 && supports && !bent) {
      const span = shared ? outer - width : 0
      batch.beam(at(-1.35 - span, -0.46), at(1.35 + span, -0.46), 0.29, 0.33, 1, 0.52, warm, s.u)
      for (const side of [-1, 1]) {
        batch.beam(
          at(side * (0.96 + span), -0.48),
          at(side * (1.3 + span), a < 0 ? -4 : -36),
          0.25,
          0.29,
          1,
          0.55,
          warm,
        )
        batch.beam(at(side * (1.16 + span), -0.5), at(-side * (1.08 + span), -4.5), 0.14, 0.22, 3, 0.77, warm)
      }
    }
  }
  if (crossing) stringers(batch, a, b)
  // Mark the whole structure for the same opaque lighting falloff.
  for (let i = 0; i < batch.finishes.length; i += 3) batch.finishes[i] += 16
  return batch.build(mat)
}
// Each segment covers two sleepers. Keep the parts just behind the wheels
// until they leave the frustum, and add the next pair at the leading edge.
// No turnout or track on the far side of the cliff exists at answer time.
const span = tuning.tie * 2
function straightLoop(material) {
  const pools = new Map()
  return (group, frame, active, reach) => {
    const { d, stage } = frame
    const id = !active ? -1 : stage < 2 ? 0 : stage < 4 ? 1 : 2
    for (const [k, pool] of pools) if (k !== id) for (const m of pool) m.visible = false
    if (!active) return
    if (!pools.has(id)) pools.set(id, [])
    const pool = pools.get(id)
    const skip = frame.skippedDistance || 0
    const offset = (skip - span * Math.round(skip / span)) * (1 - smooth(frame.age / panelTime(frame.side)))
    const first = Math.floor((d - offset - 2) / span)
    const last = Math.ceil((d - offset + reach) / span)
    const base = station(d)
    const count = last - first
    if (!pool.length) {
      const template = rails(0, span, material, true, 1, +(id === 0), id !== 2)
      pool.push(template)
      group.add(template)
    }
    while (pool.length < count) {
      const mesh = pool[0].clone()
      pool.push(mesh)
      group.add(mesh)
    }
    for (const mesh of pool) mesh.visible = false
    for (let n = first; n < last; n++) {
      const mesh = pool[((n % pool.length) + pool.length) % pool.length]
      mesh.visible = true
      mesh.position.copy(base.at(0, 0, n * span + offset - d))
      mesh.quaternion.copy(base.q)
    }
  }
}

// A fractured river bank below the last sleepers. In the fourth stage both
// outcomes share this mesh, its distance, and the first sight of open air.
function precipice(material, stage) {
  const batch = new Batch(),
    rand = seed(850 + stage),
    depth = stage === 2 ? 37 : 39
  for (let x = -4; x <= 4; x++) {
    const outcrop = Math.max(0, Math.abs(x) - 0.91)
    const z = 1.33 + rand() * 0.6 - outcrop * (0.52 + 0.5 * Math.sin(x * 1.63 + stage))
    const v = station(0).at(x * 1.23, -0.42 - rand() * 0.24 + outcrop * (rand() - 0.45) * 0.75, -z)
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
      7,
      rand,
      0.16,
      0.88,
    )
  }
  if (stage === 3) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        // Line the rim itself. Extending these columns up the approach
        // made the last pair pop into the lit foreground at the verdict.
        const pos = station(0).at(
          side * (2.91 + j * 1.03),
          -1.18 + rand() * 1.13,
          1.7 + side * 1.64 + rand() * 1.51 - j * 0.93,
        )
        loft(
          batch,
          pos,
          [
            [-31, 2.31],
            [-1, 1.2],
            [0.42, 1.1],
            [0.5, 0.75],
            [0.85 + rand() * 0.18, 0.92],
            [1.07 + rand() * 0.43, 0.64],
            [1.51 + rand() * 0.48, 0.47],
            [2.01 + rand() * 0.33, 0.02],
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

// The open water is lit from above. Stream the length of the entire
// bend while underwater, including the level runout beyond the arch.
export function sightline(frame) {
  return frame.phase === 'RESCUE' ? 28 : tuning.sight
}

export function trackKit(material) {
  const loop = straightLoop(material)
  const bridge = bridgeKit(material, rails)
  const parts = new Map(),
    shelves = []
  let brokenSpan
  return function update(group, frame) {
    const { phase, d, stage, routes = [] } = frame
    routeFrame(routes, frame.triple)
    const spanVisible = bridge(group, frame, stage === 4 ? routeKey(gate) : 0)
    const reach = sightline(frame)
    if (material.uniforms?.sight) material.uniforms.sight.value = reach
    const straight =
      d >= 0 && ['HOME', 'INTRO', 'RUNNING', 'QUESTION_INTRO', 'ANSWERING', 'ANSWER_LOCKED'].includes(phase)
    loop(group, frame, straight, reach)
    const leg = legs[stage]
    const plunge = stage === 3 && phase === 'PLUNGE'
    const gap = phase === 'WRONG' || plunge
    // In the second cavern the unsupported outer span gives at the
    // splice. Its upper end stays bolted to the rim as the rails fold.
    const buckling = stage === 1 && phase === 'WRONG' && frame.age < lavaPits[1].launch + 0.52
    if (brokenSpan) brokenSpan.visible = buckling
    if (buckling) {
      if (!brokenSpan) {
        brokenSpan = rails(0, 5.12, material, true, 1, 1, false)
        brokenSpan.name = 'snapped-rails'
        group.add(brokenSpan)
      }
      const hinge = station(ends[stage])
      const angle =
        frame.comfort || frame.reduced
          ? 0.92
          : 0.078 + 1.4 * smooth((frame.age - lavaPits[stage].approach) / 0.79)
      brokenSpan.position.copy(hinge.origin)
      brokenSpan.quaternion.copy(hinge.q)
      brokenSpan.rotateX(-angle)
    }
    for (const o of shelves) if (o) o.visible = false
    if ((stage === 2 && gap) || (plunge && d + reach + 2 > ends[stage])) {
      if (!shelves[stage]) {
        shelves[stage] = precipice(material, stage)
        shelves[stage].name = 'river-rim'
        group.add(shelves[stage])
      }
      const shelf = shelves[stage]
      shelf.visible = true
      const lip = station(ends[stage])
      shelf.position.copy(lip.origin)
      shelf.quaternion.copy(lip.q)
    }
    const limit = gap ? ends[stage] : end
    const active = new Set()
    const junction = junctionAt(leg.fork)
    const selected = junction?.selected ?? 1
    function show(a, b, branch = selected) {
      // Only the straight pair has steel or timbers before the blades.
      if (junction?.triple && branch && a >= junction.fork && b <= junction.fork + bladeStart) return
      const high = (branch === selected || branch === 0) && a < d + 20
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
    }
    if (!straight) {
      const start = d - 2
      // The headlamp still covers 19 m. Stream the unlit silhouette
      // through the bend before the river lights it from underneath.
      const backlit = d < valley ? Math.min(valley - d, 37 * smooth((d - crest - 8) / 30)) : 0
      const stop = Math.min(limit, d + reach + backlit)
      // Anchor the grid at the switch. No partial segment changes length
      // from frame to frame, even at the moving edge of the visible range.
      const anchor = d < 0 ? 0 : leg.fork
      const first = Math.floor((start - anchor) / span)
      const last = Math.ceil((stop - anchor) / span)
      for (let k = first; k < last; k++) {
        const boundary = anchor + k * span
        const a = frame.ice && phase === 'RESCUE' ? Math.max(boundary, riverRail.start + 1.83) : boundary
        const b = Math.min(limit, anchor + (k + 1) * span)
        if (b - a < 1e-6) continue
        if (spanVisible && b > bridgeStart && a < gate - 2) {
          if (a < bridgeStart - 1e-6) show(a, bridgeStart)
          if (b > gate - 2 + 1e-6) show(gate - 2, b)
          continue
        }
        show(a, b)
        // Keep the alternatives until the rock faces close behind
        // the wheels. An unanswered question never opens a switch.
        if (junction && k >= 0 && d < leg.fork + tuning.forkMouth) {
          show(a, b, -1)
          if (junction.triple) show(a, b, 1 - selected)
        }
      }
    }
    for (const [key, mesh] of parts)
      if (!active.has(key)) {
        group.remove(mesh)
        mesh.geometry.dispose()
        parts.delete(key)
      }
  }
}
