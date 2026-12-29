import { Vector3, Quaternion, Matrix4 } from '../billiards/vendor/three.module.min.js'
import { tuning, legs, gate, clamp, mix, smooth } from './ride.mjs'
const { sin, cos, PI } = Math
export const pit = legs[3].verdict,
  mine = legs[1].opening - 54,
  forest = legs[2].opening - 38,
  ruins = legs[3].opening - 62
export const shrine = gate - 125,
  end = gate + 108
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
  bend(0, 48, 0.31, -0.13)
  bend(86, 49, -0.38, 0.11)
  bend(a + 6, 105, 1.16, -0.45)
  bend(mine, 96, 0.38, 0.19)
  bend(b + 6, 85, -0.92, -0.81)
  bend(b + 88, 67, 0.72, 0.57)
  bend(forest + 16, 42, 0.28, 0.06)
  bend(c + 10, 90, 1.26, -0.33)
  bend(c + 103, 54, -0.54, 0.37)
  bend(ruins + 47, 86, 0.31, -0.07)
  bend(d + 12, 100, -0.88, 0.48)
  return new Vector3(sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch))
}
const initial = new Vector3(0, 0, 30)
for (let s = -30; s <= end + 32; s += step) {
  rows.push(initial.clone())
  initial.addScaledVector(tangent(s + step * 0.5), step)
}
export function center(s) {
  const idx = clamp((s + 30) / step, rows.length - 2)
  const n = Math.floor(idx),
    p = rows[n].clone().lerp(rows[n + 1], idx - n)
  if (s >= pit + 20) p.y -= 9.8
  return p
}
const up = new Vector3(0, 1, 0)
export function station(s) {
  const f = tangent(s),
    r = f.clone().cross(up).normalize(),
    u = r.clone().cross(f),
    origin = center(s)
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
function fRescue(frame) {
  return frame.rescue !== false
}
export function lens(cam) {
  let last = -1,
    lean = 0,
    roll = 0,
    fov = 58
  return (frame, immediate) => {
    const { phase, age, time, d, speed, reduced, comfort, stage, side, pattern } = frame
    const dt = clamp(time - last, 0.3),
      snap = immediate || last < 0 || time < last || phase === 'HOME'
    last = time
    const factor = comfort ? 0.22 : 1
    const damp = (a, b, k) => mix(a, b, snap ? 1 : 1 - Math.exp(-dt * k))
    const look = station(d + Math.min(speed * 0.26, 7)),
      track = station(d)
    const playing = phase === 'ANSWERING',
      wrong = phase === 'WRONG',
      fake = phase === 'FAKE_OUT',
      air = fake || wrong
    const pre = phase === 'SUSPENSE' ? smooth(age / 0.7) : 0
    const boost = clamp((speed - 17) / 14),
      dive = clamp(-look.f.y * 1.7)
    const bend = track.r.dot(look.f)
    frame.curve = clamp(Math.abs(bend) * 4)
    lean = damp(lean, side * (playing || phase === 'ANSWER_LOCKED' ? 1 : 0), 10)
    const landing = stage === 3 && phase === 'CORRECT' ? Math.exp(-age * 6) * Math.sin(age * 24) : 0
    const idle = phase === 'HOME' && !reduced ? 1 : 0
    const dropTime = wrong ? Math.max(0, age - (stage === 3 ? 0 : 0.25)) : 0
    const fall = wrong
      ? stage === 3
        ? 0.65 + 0.35 * smooth(dropTime * 1.18)
        : smooth(dropTime * 1.18)
      : fake
        ? smooth(age * 1.37) * (fRescue(frame) ? 1 - smooth((age - 1.2) / 0.8) : 1)
        : 0
    const fallY = wrong
      ? Math.min([4.0, 12, 2.32, 20.7, 12.5][stage], dropTime ** 2 * [5.5, 8.5, 4.8, 12.5, 7.3][stage])
      : fake
        ? 9.8 * (pattern === 2 ? smooth(age / 2) : clamp((age - 0.14) / 1.85) ** 2)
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
    cam.position.copy(track.at(lean * 0.105 + idle * 0.053 * sin(time * 0.42), camY))
    cam.position.y -= fallY
    const aim = look.f.clone().lerp(track.f, 0.33)
    cam.lookAt(aim.add(cam.position))
    cam.rotateX(
      (stage === 4
        ? 0.093 + 0.11 * smooth((d - gate + 21) / 11) * (1 - smooth((d - gate + 8) / 10))
        : 0.042) +
        0.019 * idle * sin(time * 0.41) -
        fall * (comfort ? 0.48 : wrong ? 1.22 : 0.78) +
        landing * 0.04 * factor,
    )
    roll = damp(
      roll,
      (-0.48 * bend + lean * 0.025 + (wrong ? 0.23 : fake && pattern === 1 ? -0.15 : 0) * fall) * factor,
      8,
    )
    cam.rotateZ(roll + jolts * 0.13)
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
