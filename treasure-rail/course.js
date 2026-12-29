import { Vector3, Quaternion, Matrix4 } from '../billiards/vendor/three.module.min.js'
import { tuning, legs, gate, clamp, mix, smooth } from './ride.mjs'
const { sin, cos, PI } = Math
export const pit = legs[3].verdict,
  mine = legs[1].opening - 54,
  forest = legs[2].opening - 38,
  ruins = legs[3].opening - 62
export const shrine = gate - 258,
  end = gate + 108
export const riverContact = tuning.riverContact
const step = 0.25,
  rows = []
const [a, b, c, d] = legs.map((x) => x.takeoff)
// Integrate the unit tangent at uniform arc lengths. The table is shared by
// sleepers, rock faces, the camera, bridge breaks and the particle emitters.
function tangent(s) {
  let yaw = 0,
    pitch = 0
  function bend(start, length, angle, rise) {
    const k = clamp((s - start) / length)
    yaw += angle * Math.sin(2 * PI * k) * Math.sin(PI * k)
    pitch += rise * Math.sin(PI * k) ** 2
  }
  bend(a + 6, 105, 1.16, -0.45)
  bend(b + 6, 85, -0.92, -0.81)
  bend(b + 88, 60, 0.72, 0.57)
  bend(c + 10, 90, 1.26, -0.33)
  bend(c + 103, 42, -0.54, 0.37)
  bend(d + 12, 92, -0.88, 0.48)
  return new Vector3(sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch))
}
const initial = new Vector3(0, 0, 30)
for (let s = -30; s <= end + 32; s += step) {
  rows.push(initial.clone())
  initial.addScaledVector(tangent(s + step * 0.5), step)
}
// Integrate one neutral, unit-speed lateral sweep. Nothing is attached to
// the live straight until Journey commits a side. Exits run parallel again.
const arcStep = 0.125
const sweep = (t) => 0.74 * Math.sin(PI * clamp(t / tuning.turn)) ** 2
const offsets = [{ x: 0, z: 0 }]
for (let t = 0; t < tuning.turn; t += arcStep) {
  const angle = sweep(t + arcStep / 2),
    prev = offsets.at(-1)
  offsets.push({ x: prev.x + sin(angle) * arcStep, z: prev.z + (1 - cos(angle)) * arcStep })
}
export const { x: forkX, z: forkShortening } = offsets.at(-1)
let turns = []
export function routeFrame(routes = []) {
  turns = routes
}
export function routeKey(s) {
  let key = 0
  for (let i = 0; i < legs.length && s > legs[i].fork; i++) key = key * 3 + (turns[i] || 0) + 1
  return key
}
export function junctionAt(s, margin = 0, trail = 0) {
  return legs.find((leg, i) => turns[i] && s >= leg.fork - margin && s <= leg.straight + trail)
}
function locate(s, side = 1, axis = false) {
  const idx = clamp((s + 30) / step, rows.length - 2)
  const n = Math.floor(idx),
    p = rows[n].clone().lerp(rows[n + 1], idx - n)
  let yaw = 0
  for (let i = 0; i < legs.length; i++) {
    const { fork, straight } = legs[i]
    if (s <= fork) break
    if (!turns[i]) continue
    const u = clamp((s - fork) / arcStep, offsets.length - 1)
    const a = Math.floor(u),
      one = offsets[a],
      two = offsets[a + 1] || one
    const across = axis ? smooth((s - straight) / 17) : s < straight + 50 ? side : 1
    p.x += turns[i] * mix(one.x, two.x, u - a) * across
    p.z += mix(one.z, two.z, u - a)
    if (s < straight) yaw = turns[i] * sweep(s - fork)
  }
  return { p, yaw: axis ? 0 : side * yaw }
}
export function center(s) {
  return locate(s).p
}
const up = new Vector3(0, 1, 0)
export function station(s, side = 1, axis = false) {
  const { p: origin, yaw } = locate(s, side, axis)
  const f = yaw ? new Vector3(sin(yaw), 0, -cos(yaw)) : tangent(s),
    r = f.clone().cross(up).normalize(),
    u = r.clone().cross(f)
  const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(r, u, f.clone().negate()))
  return {
    origin,
    q,
    r,
    f,
    u,
    at: (x = 0, y = 0, z = 0) =>
      origin.clone().addScaledVector(r, x).addScaledVector(u, y).addScaledVector(f, z),
  }
}
export function lens(cam) {
  let last = -1,
    fov = 58
  return (frame, immediate) => {
    const { phase, age, time, d, speed, reduced, comfort, stage, side } = frame
    const dt = clamp(time - last, 0.3),
      snap = immediate || last < 0 || time < last || phase === 'HOME'
    last = time
    const factor = comfort ? 0.22 : 1
    const damp = (a, b, k) => mix(a, b, snap ? 1 : 1 - Math.exp(-dt * k))
    const leg = legs[stage]
    const wrong = phase === 'WRONG'
    const onTurn = phase === 'SUSPENSE' && d > leg.fork && d < leg.straight
    const lead =
      phase === 'SUSPENSE' ? (onTurn ? Math.min(5, (d - leg.fork) * 0.75) : 0) : Math.min(speed * 0.26, 7)
    const look = station(wrong ? leg.takeoff : d + lead),
      track = station(wrong ? leg.takeoff : d)
    if (wrong) track.origin.addScaledVector(track.f, d - leg.takeoff)
    const playing = phase === 'ANSWERING',
      fake = phase === 'FAKE_OUT',
      air = wrong
    const pre = phase === 'SUSPENSE' ? smooth(age / 0.7) : 0
    const boost = clamp((speed - 19) / 15),
      dive = clamp(-look.f.y * 1.7)
    const bend = track.r.dot(look.f)
    frame.curve = clamp(Math.abs(bend) * 4)
    // The bank is a compact envelope in arc length, not a selection effect.
    // No damping tail, residual wheel roll or automatic bank during a fall.
    const bank = onTurn ? -side * 0.178 * sin((PI * (d - leg.fork)) / tuning.turn) ** 2 * factor : 0
    const landing = stage === 3 && phase === 'CORRECT' ? 0.34 * Math.exp(-age * 6) * Math.sin(age * 24) : 0
    const idle = phase === 'HOME' && !reduced ? 1 : 0
    const dropTime = wrong ? Math.max(0, age - 0.25) : 0
    const river = wrong && (stage === 2 || stage === 3)
    const fall = wrong
      ? 0.16 + 0.84 * smooth(dropTime * 1.27)
      : fake
        ? 0.32 * smooth(age * 1.8) * (1 - (frame.rescue ? smooth((age - 0.74) / 0.76) : 0))
        : frame.cliff
          ? 0.22 * smooth((age - 3.03) / 0.37)
          : 0
    // The two river cliffs share a 33 m drop. Reach the first spray just
    // above the moving surface, without ever clipping through its underside.
    const fallY = river
      ? (33 + tuning.eye - 0.48) * clamp(dropTime / (riverContact - 0.25)) ** 2
      : wrong
        ? Math.min([4, 12, 0, 0, 12.5][stage], dropTime ** 2 * [5.5, 8.5, 0, 0, 7.3][stage])
        : 0
    const shake = reduced || comfort ? 0 : Math.min(1, speed / 12) * tuning.bounce
    const jolts =
      shake *
      (sin((d * 2 * PI) / tuning.tie) +
        0.38 * cos(time * 61) +
        2.3 * landing +
        Number(air) * 1.45 * sin(time * 81))
    const hop = clamp((d - c - 96) / 15)
    const lift = 1.05 * Math.sin(PI * hop) + idle * 0.035 * sin(time * 0.8)
    const camY = tuning.eye + jolts + lift - (reduced ? 0 : 0.25 * landing)
    cam.position.copy(track.at(-bank * 0.78 + idle * 0.053 * sin(time * 0.42), camY))
    cam.position.y -= fallY
    const aim = look.f.clone().lerp(track.f, 0.33)
    cam.lookAt(aim.add(cam.position))
    cam.rotateX(
      (stage === 4
        ? 0.062 + 0.11 * smooth((d - gate + 21) / 11) * (1 - smooth((d - gate + 8) / 10))
        : 0.042) +
        0.019 * idle * sin(time * 0.41) -
        fall * (comfort ? 0.48 : river ? 1.43 : wrong ? 1.22 : 0.78) +
        landing * 0.04 * factor,
    )
    if (bank) cam.rotateZ(bank)
    frame.bank = bank
    const target =
      (playing || phase === 'QUESTION_INTRO' ? tuning.fov : tuning.cruise) -
      pre * 6 +
      factor * (boost * (tuning.rush - tuning.cruise + (tuning.dive - tuning.rush) * dive) + fall * 11)
    fov = damp(fov, target, 6.7)
    cam.fov = fov + clamp(1 - cam.aspect) * 19
    cam.updateProjectionMatrix()
    frame.boost = boost
  }
}
