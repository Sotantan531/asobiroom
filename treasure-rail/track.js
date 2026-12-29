import { Vector3, Quaternion } from '../billiards/vendor/three.module.min.js'
import { station, pit, end, forest, shrine, mine } from './course.js'
import { tuning, legs, smooth } from './ride.mjs'
import { Batch, seed } from './surface.js'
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
const ends = legs.map((l) => l.takeoff + 3)
const broken = legs[2].takeoff + 98
function rails(a, b, mat, high) {
  const batch = new Batch(),
    rand = seed(Math.floor(a * 411)),
    warm = +(a < forest)
  const n = Math.ceil((b - a) / 0.88)
  const width = tuning.gauge * 0.5
  for (let j = 0; j <= n; j++) {
    const d = a + ((b - a) * j) / n,
      s = station(d)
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
    const s = station(i * tuning.tie),
      y = -0.225 - rand() * 0.014
    const { at } = s
    const half = 1.14 + rand() * 0.065
    batch.beam(at(-half, y), at(half, y), 0.218 + rand() * 0.038, 0.116, 1, 0.68 + rand() * 0.46, warm, s.u)
    for (const x of [-width, width]) {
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
    if (i % 7 === 0 && a < shrine) {
      batch.beam(at(-1.35, -0.46), at(1.35, -0.46), 0.29, 0.33, 1, 0.52, warm, s.u)
      for (const side of [-1, 1]) {
        batch.beam(at(side * 0.96, -0.48), at(side * 1.3, -36), 0.25, 0.29, 1, 0.55, warm)
        batch.beam(at(side * 1.16, -0.5), at(-side * 1.08, -4.5), 0.14, 0.22, 3, 0.77, warm)
      }
    }
  }
  return batch.build(mat)
}
export function trackKit(material) {
  const stops = [...ends, pit + 2, pit + 20, pit + 41, broken, broken + 9, end].sort((a, b) => a - b)
  const segments = []
  for (let a = -6; a < end; ) {
    const b = Math.min(
      a + 17,
      stops.find((x) => x > a),
    )
    segments.push({ a, b })
    a = b
  }
  const groupPivot = station(pit + 20)
  const q = new Quaternion(),
    offset = new Vector3()
  return function update(group, frame) {
    const { phase, d, age, pattern, stage } = frame
    const fake = phase === 'FAKE_OUT',
      wrong = phase === 'WRONG'
    for (const part of segments) {
      const { a, b } = part
      let active = b > d - 6 && a < d + 99 && a !== broken
      if (wrong && a >= ends[stage]) active = false
      if ((fake || wrong || d > pit - 30) && a >= pit + 2 && a < pit + 20) active = false
      if (
        stage === 3 &&
        d > pit - 25 &&
        a >= pit + 20 &&
        (phase === 'SUSPENSE' ||
          phase === 'ANSWER_LOCKED' ||
          (fake && (age < 0.98 || !frame.rescue)) ||
          wrong)
      )
        active = false
      if (!active) {
        if (part.mesh) {
          part.mesh.visible = false
          if (Math.abs(a - d) > 165 && a > 50) {
            group.remove(part.mesh)
            part.mesh.geometry.dispose()
            part.mesh = null
          }
        }
        continue
      }
      const near = a < d + 19
      if (!part.mesh || (near && !part.high)) {
        if (part.mesh) {
          group.remove(part.mesh)
          part.mesh.geometry.dispose()
        }
        part.mesh = rails(a, b, material, near)
        part.high = near
        group.add(part.mesh)
      }
      const mesh = part.mesh
      mesh.visible = true
      mesh.position.setScalar(0)
      mesh.quaternion.identity()
      if (fake && a >= pit + 20 && a < pit + 41) {
        const k = 1 - smooth((age - 0.98) / 0.92)
        q.setFromAxisAngle(groupPivot.u, pattern === 1 ? 1.65 * k : 0)
        mesh.quaternion.copy(q)
        mesh.position.copy(groupPivot.origin).sub(offset.copy(groupPivot.origin).applyQuaternion(q))
        mesh.position.y -= k * (pattern === 2 ? 5 : 1.9)
      }
      if (a > mine && b < forest && frame.speed > 22 && b < d) mesh.position.y -= 0.32 * (d - b) ** 2
    }
  }
}
