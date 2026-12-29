import { Vector3, Quaternion, Matrix4 } from '../billiards/vendor/three.module.min.js'
import { tuning, legs, gate, crest, valley, clamp, mix, smooth } from './ride.mjs'
const { sin, cos, PI } = Math
export const pit = legs[3].verdict,
  mine = legs[1].opening - 54,
  forest = legs[2].opening - 38,
  ruins = legs[3].opening - 62
export const shrine = legs[4].opening - 0.8,
  end = gate + 16.5
export const riverContact = tuning.riverContact
// A turnout is a single turn, with eased curvature at the two joins. The
// outgoing straight keeps its new bearing, including all downstream scenery.
const arcStep = 0.125
export const forkAngle = (68 * PI) / 180
function heading(u) {
  const ramp = 0.15
  // Antiderivative of smoothstep, for a continuous yaw rate at both ends.
  const edge = (x) => ramp * (x / ramp) ** 3 * (1 - x / ramp / 2)
  const progress = u < ramp ? edge(u) : u > 1 - ramp ? 1 - ramp - edge(1 - u) : u - ramp / 2
  return (forkAngle * progress) / (1 - ramp)
}
const offsets = [{ x: 0, z: 0 }]
for (let t = 0; t < tuning.turn; t += arcStep) {
  const angle = heading((t + arcStep / 2) / tuning.turn),
    prev = offsets.at(-1)
  offsets.push({ x: prev.x + sin(angle) * arcStep, z: prev.z + (1 - cos(angle)) * arcStep })
}
export const { x: forkX, z: forkShortening } = offsets.at(-1)
export function forkPose(distance) {
  const u = clamp(distance / arcStep, offsets.length - 1)
  const i = Math.floor(u),
    a = offsets[i],
    b = offsets[i + 1] || a,
    tail = Math.max(0, distance - tuning.turn)
  return {
    x: mix(a.x, b.x, u - i) + tail * sin(forkAngle),
    z: mix(a.z, b.z, u - i) + tail * (1 - cos(forkAngle)),
    yaw: heading(clamp(distance / tuning.turn)),
  }
}
// Each join maps the old straight's local coordinates to the new heading.
// Construct only for committed sides. Unplayed sections are straight.
const up = new Vector3(0, 1, 0)
let turns = [],
  joins = []
export function routeFrame(routes = []) {
  if (turns.length === routes.length && turns.every((side, i) => side === routes[i])) return
  turns = Array.from(routes)
  joins = []
  let headingIn = 0
  for (let i = 0; i < legs.length; i++) {
    const dir = turns[i]
    if (!dir) continue
    const { fork, straight } = legs[i]
    const origin = locate(fork).p
    const exit = new Vector3(dir * forkX, 0, forkShortening - tuning.turn)
      .applyAxisAngle(up, -headingIn)
      .add(origin)
    const out = headingIn + dir * forkAngle
    joins.push({
      fork,
      straight,
      dir,
      headingIn,
      out,
      origin,
      exit,
      forward: new Vector3(sin(out), 0, -cos(out)),
    })
    headingIn = out
  }
}
export function routeKey(s) {
  let key = 0
  for (let i = 0; i < legs.length && s > legs[i].fork; i++) key = key * 3 + (turns[i] || 0) + 1
  return key
}
export function junctionAt(s, margin = 0, trail = 0) {
  return legs.find((leg, i) => turns[i] && s >= leg.fork - margin && s <= leg.straight + trail)
}
// Pitch is a function of distance along the rail. Round off the crest
// and use a longer radius at the faster bottom of the drop. Integrating
// the unit tangent preserves sleeper spacing and speed on the incline.
function descent(s) {
  return ((58 * PI) / 180) * smooth((s - crest) / 12) * smooth((valley - s) / 28)
}
const steps = Math.ceil((valley - crest) / 0.0625)
const interval = (valley - crest) / steps
const profile = [new Vector3(0, 0, -valley)]
for (let i = 0; i < steps; i++) {
  const pitch = descent(valley - (i + 0.5) * interval)
  profile.push(profile[i].clone().add(new Vector3(0, interval * sin(pitch), interval * cos(pitch))))
}
function incline(s) {
  if (s <= crest) return profile[steps].clone().add(new Vector3(0, 0, crest - s))
  const u = (valley - s) / interval,
    i = Math.floor(u)
  return profile[i].clone().lerp(profile[i + 1] || profile[i], u - i)
}
function locate(s, side = 1) {
  if (s < valley) return { p: incline(s), yaw: 0, pitch: descent(s) }
  for (let i = joins.length - 1; i >= 0; --i) {
    const j = joins[i]
    if (s < j.fork) continue
    if (s < j.straight || (side === -1 && s < j.straight + 50)) {
      const t = s - j.fork
      const { x, z, yaw } = forkPose(t)
      const p = new Vector3(j.dir * side * x, 0, z - t).applyAxisAngle(up, -j.headingIn).add(j.origin)
      return { p, yaw: j.headingIn + j.dir * side * yaw }
    }
    const p = j.exit.clone().addScaledVector(j.forward, s - j.straight)
    return { p, yaw: j.out }
  }
  return { p: new Vector3(0, 0, -s), yaw: 0 }
}
export function center(s) {
  return locate(s).p
}
export function station(s, side = 1) {
  const { p: origin, yaw, pitch = 0 } = locate(s, side)
  const f = new Vector3(sin(yaw) * cos(pitch), -sin(pitch), -cos(yaw) * cos(pitch)),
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
    const falling = (phase === 'WRONG' && stage !== 3) || phase === 'PLUNGE'
    const onTurn = phase === 'SUSPENSE' && side && d > leg.fork && d < leg.straight
    const turnDistance = d - leg.fork
    const lead =
      phase === 'SUSPENSE'
        ? onTurn
          ? Math.min(speed * 0.35 * smooth(turnDistance / (0.19 * tuning.turn)), leg.straight - d)
          : 0
        : Math.min(speed * 0.26, 7)
    // Anticipate the crest, then follow the rail tangent into the runout.
    const look = station(falling ? leg.takeoff : d + (d < valley ? Math.min(lead, 2.25) : lead)),
      track = station(falling ? leg.takeoff : d)
    if (falling) track.origin.addScaledVector(track.f, d - leg.takeoff)
    const overPit = stage === 4 && (phase === 'CROSSING' || phase === 'ARRIVAL' || phase === 'WRONG')
    const watch = overPit ? smooth((d - leg.verdict) / 14) * (1 - smooth((d - leg.takeoff) / 13.5)) : 0
    const boost = clamp((speed - 19) / 15)
    const bend = track.r.dot(look.f)
    frame.curve = clamp(Math.abs(bend) * 4)
    // The bank is a compact envelope in arc length, not a selection effect.
    // No damping tail, residual wheel roll or automatic bank during a fall.
    const lean =
      smooth(turnDistance / (0.19 * tuning.turn)) * smooth((leg.straight - d) / (0.21 * tuning.turn))
    const bank = onTurn ? -side * 0.192 * lean * factor : 0
    const idle = phase === 'HOME' && !reduced ? 1 : 0
    const dropTime = falling ? Math.max(0, age - 0.25) : 0
    const river = falling && (stage === 2 || stage === 3)
    const fall = falling ? 0.16 * smooth(age * 5) + 0.84 * smooth(dropTime * 1.27) : 0
    // The two river cliffs share a 33 m drop. Reach the first spray just
    // above the moving surface, without ever clipping through its underside.
    const fallY = river
      ? (33 + tuning.eye - 0.48) * clamp(dropTime / (riverContact - 0.25)) ** 2
      : falling
        ? Math.min([4, 12, 0, 0, 25][stage], dropTime ** 2 * [5.5, 8.5, 0, 0, 14.56][stage])
        : 0
    const shake = reduced || comfort ? 0 : Math.min(1, speed / 12) * tuning.bounce
    const jolts =
      shake *
      (sin((d * 2 * PI) / tuning.tie) + 0.38 * cos(time * 61) + Number(falling) * 1.45 * sin(time * 81))
    const camY = tuning.eye + jolts + idle * 0.035 * sin(time * 0.8)
    cam.position.copy(track.at(-bank * 0.78 + idle * 0.053 * sin(time * 0.42), camY))
    cam.position.y -= fallY
    const aim = look.f.clone().lerp(track.f, 0.33)
    cam.lookAt(aim.add(cam.position))
    const dip = phase === 'INTRO' ? smooth((d - crest + 5) / 7) * (1 - smooth((d - valley + 6) / 16)) : 0
    cam.rotateX(
      0.042 -
        0.134 * watch * factor -
        0.112 * dip +
        0.019 * idle * sin(time * 0.41) -
        fall * (comfort ? 0.48 : river ? 1.43 : 1.22),
    )
    if (bank) cam.rotateZ(bank)
    frame.bank = bank
    const target =
      tuning.cruise +
      factor * (boost * (tuning.rush - tuning.cruise) + (phase === 'WRONG' ? fall * 11 : 0) + dip * 6)
    fov = damp(fov, target, 6.7)
    cam.fov = fov + clamp(1 - cam.aspect) * 19
    cam.updateProjectionMatrix()
    frame.boost = boost
  }
}
