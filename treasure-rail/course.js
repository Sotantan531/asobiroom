import { Vector3, Quaternion, Matrix4 } from '../billiards/vendor/three.module.min.js'
import {
  tuning,
  direction,
  legs,
  gate,
  crest,
  valley,
  clamp,
  mix,
  smooth,
  riverRail,
  titleCue,
  chute,
  lakeCenter,
} from './ride.mjs'
import { landing, suspension } from './motion.js'
const { sin, cos, PI } = Math
export const pit = legs[3].verdict,
  mine = legs[1].opening - 54,
  forest = legs[2].opening - 38,
  ruins = legs[3].opening - 62
export const shrine = riverRail.threshold,
  end = gate + 16.5
export const riverContact = tuning.riverContact
// A turnout is a single turn, with eased curvature at the two joins. The
// outgoing straight keeps its new bearing, including all downstream scenery.
const arcStep = 0.125
export const forkAngle = (68 * PI) / 180
// Integral of a smoothstep in curvature, including the constant part
// after the ramp. Turn in firmly at the switch, then let the radius open
// out. The long exit still carries the cart at the same speed as the throat.
function ramp(u, from, to) {
  if (u <= from) return 0
  if (u >= to) return u - (from + to) / 2
  const t = (u - from) / (to - from)
  return (to - from) * t ** 3 * (1 - t / 2)
}
const sweep = (u) => ramp(u, 0, 0.09) - 0.37 * ramp(u, 0.22, 0.48) - 0.63 * ramp(u, 0.71, 1)
const yawScale = forkAngle / sweep(1)
function heading(u) {
  return yawScale * sweep(u)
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
// Where the inner bank of a bend meets the straight's bank. Both
// galleries start with the same clearance measured normal to the rails.
export function dividerTip(triple = false) {
  const start = triple ? 22.5 : 16.7
  const { x, z, yaw } = forkPose(start)
  const width = x / (cos(yaw) + Number(triple))
  return { start, width, z: start - z + width * sin(yaw) }
}
// Each join maps the old straight's local coordinates to the new heading.
// Construct only for committed sides. Unplayed sections are straight.
const up = new Vector3(0, 1, 0)
let turns = [],
  threeWay = false,
  joins = []
export function routeFrame(routes = [], triple = false) {
  if (triple === threeWay && turns.length === routes.length && turns.every((side, i) => side === routes[i]))
    return
  turns = Array.from(routes)
  threeWay = triple
  joins = []
  let headingIn = 0
  for (let i = 0; i < legs.length; i++) {
    if (!turns[i]) continue
    const dir = direction(turns[i])
    const { fork, straight } = legs[i]
    const origin = locate(fork).p
    const exit = new Vector3(dir * forkX, 0, (dir ? forkShortening : 0) - tuning.turn)
      .applyAxisAngle(up, -headingIn)
      .add(origin)
    const out = headingIn + dir * forkAngle
    joins.push({
      fork,
      straight,
      triple,
      // Branch 0 is the through line. Branch 1 is the chosen bend,
      // or the right bend if the rider goes straight. -1 is its mirror.
      selected: dir ? 1 : 0,
      rightBranch: dir || 1,
      dir,
      headingIn,
      out,
      origin,
      exit,
      incoming: new Vector3(sin(headingIn), 0, -cos(headingIn)),
      forward: new Vector3(sin(out), 0, -cos(out)),
    })
    headingIn = out
  }
}
export function routeKey(s) {
  // Distinguish a committed straight, a timeout and the same turns
  // played on a different number of tracks, even across a retry.
  let key = Number(threeWay)
  for (let i = 0; i < legs.length && s > legs[i].fork; i++) key = key * 4 + (turns[i] || 0) + 1
  return key
}
export function junctionAt(s, margin = 0, trail = 0) {
  return joins.find((leg) => s >= leg.fork - margin && s <= leg.straight + trail)
}
// Pitch is a function of distance along the rail. Round off the crest
// and use a longer radius at the faster bottom of the drop. Integrating
// the unit tangent preserves sleeper spacing and speed on the incline.
const pullout = 36
function descent(s) {
  // Roll out of sight over the crest, then tighten into the shaft. Use
  // nearly constant curvature at the foot, easing the load at both ends.
  const x = s - crest
  const roll = 0.8 * smooth(x / 17.2) + 0.2 * smooth((x - 11) / 25)
  const a = clamp((valley - s) / pullout)
  const bend = a < 0.2 ? 2.5 * a * a : a > 0.8 ? 0.8 - 2.5 * (1 - a) ** 2 : a - 0.1
  return ((chute.angle * PI) / 180) * roll * (bend / 0.8)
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
function locate(s, branch) {
  if (s < valley) return { p: incline(s), yaw: 0, pitch: descent(s) }
  for (let i = joins.length - 1; i >= 0; --i) {
    const j = joins[i]
    if (s < j.fork) continue
    if (s < j.straight || (branch !== undefined && branch !== j.selected && s < j.straight + 50)) {
      const t = s - j.fork
      const dir = branch === undefined ? j.dir : branch * j.rightBranch
      if (!dir) return { p: j.origin.clone().addScaledVector(j.incoming, t), yaw: j.headingIn }
      const { x, z, yaw } = forkPose(t)
      const p = new Vector3(dir * x, 0, z - t).applyAxisAngle(up, -j.headingIn).add(j.origin)
      return { p, yaw: j.headingIn + dir * yaw }
    }
    const p = j.exit.clone().addScaledVector(j.forward, s - j.straight)
    return { p, yaw: j.out }
  }
  return { p: new Vector3(0, 0, -s), yaw: 0 }
}
export function center(s) {
  return locate(s).p
}
export function station(s, branch) {
  const { p: origin, yaw, pitch = 0 } = locate(s, branch)
  const f = new Vector3(sin(yaw) * cos(pitch), -sin(pitch), -cos(yaw) * cos(pitch)),
    r = f.clone().cross(up).normalize(),
    u = r.clone().cross(f)
  return axes(origin, f, r, u)
}
function axes(origin, f, r, u) {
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

// Build the submerged passage in the level exit's coordinate system.
// Both the masonry and the two rail heads follow this same quarter circle.
// At the vertical entry the right axis must come from the branch bearing
// (the usual tangent cross world-up is zero there).
export function riverProfile(d) {
  const { radius, arcStart, arcEnd } = riverRail
  const angle = clamp((arcEnd - d) / radius, PI / 2)
  const c = cos(angle),
    s = sin(angle)
  return {
    c,
    s,
    angle,
    y: radius * (1 - c) + Math.max(0, arcStart - d),
    z: radius * s - Math.max(0, d - arcEnd),
  }
}
export function riverStation(d) {
  const { arcEnd } = riverRail
  if (d >= arcEnd) return station(d)
  const base = station(arcEnd)
  const { c, s, y, z } = riverProfile(d)
  const f = base.f.clone().multiplyScalar(c).addScaledVector(base.u, -s)
  const u = base.u.clone().multiplyScalar(c).addScaledVector(base.f, s)
  return axes(base.at(0, y, -z), f, base.r, u)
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
    const falling = phase === 'WRONG' || phase === 'PLUNGE'
    const rescue = phase === 'RESCUE'
    const onTurn = phase === 'SUSPENSE' && direction(side) && d > leg.fork && d < leg.straight
    const turnDistance = d - leg.fork
    const arc = clamp(turnDistance / tuning.turn)
    // Let the rails lead the eye into the bend. A long look-ahead here
    // centres the vanishing point and makes even a sharp bend look straight.
    const lead =
      phase === 'SUSPENSE'
        ? onTurn
          ? Math.min(speed * 0.16 * smooth(arc / 0.16), leg.straight - d)
          : 0
        : Math.min(speed * 0.26, 7)
    // The eye follows the front axle over the lip. Near the bottom let
    // the gaze trail the rising track, holding the river in sight.
    const intro = phase === 'INTRO'
    const diving = intro && !comfort && !reduced
    const exit = smooth((d - valley + pullout + 5) / 9)
    const ahead = intro ? mix(Math.min(lead, 1.8), diving ? -2.75 : 0, exit) : lead
    const track = rescue ? riverStation(d) : station(falling ? leg.takeoff : d)
    const look = rescue || falling ? track : station(d + ahead)
    if (falling) {
      const hit =
        stage === 3 && frame.ice ? age + (phase === 'WRONG' ? tuning.plunge : 0) - tuning.riverContact : -1
      const landing = hit < 0 ? d : lakeCenter - 0.035 * tuning.rolling * (1 - clamp(hit / 0.07)) ** 2
      track.origin.addScaledVector(track.f, landing - leg.takeoff)
    }
    const overPit = stage === 4 && (phase === 'CROSSING' || phase === 'ARRIVAL' || phase === 'WRONG')
    const watch = overPit ? smooth((d - leg.verdict) / 14) * (1 - smooth((d - leg.takeoff) / 13.5)) : 0
    const overdrive = intro ? smooth((speed - tuning.rolling) / 17) : 0
    const boost = 0.63 * clamp((speed - 11) / (tuning.rolling - 11)) + 0.37 * overdrive
    const bend = track.r.dot(look.f)
    frame.curve = clamp(Math.abs(bend) * 4)
    // The bank is a compact envelope in arc length, not a selection effect.
    // No damping tail, residual wheel roll or automatic bank during a fall.
    const lean = smooth(arc / 0.17) * (1 - 0.34 * smooth((arc - 0.23) / 0.31)) * smooth((1 - arc) / 0.28)
    const bank = onTurn ? -side * 0.197 * lean * (reduced ? 0.18 : factor) : 0
    const idle = phase === 'HOME' && !reduced ? 1 : 0
    const impact = falling ? landing(frame) : null
    // On the vertical railway the suspension normal points horizontally.
    // Ease the springs back in as the track turns up from the dive.
    const level = rescue ? smooth((d - riverRail.arcStart) / (riverRail.arcEnd - riverRail.arcStart)) : 1
    const wheels = impact?.wheels ?? level
    const dtHit = rescue && !reduced && !comfort ? Math.max(0, age - (frame.ice ? 0 : tuning.rockHit)) : 0
    const recoil = sin(dtHit * 42) * Math.exp(-8.2 * dtHit)
    const slam = smooth(dtHit / 0.09) * (1 - smooth((dtHit - 0.09) / 0.31))
    const vibration = suspension(frame, onTurn ? lean : 0)
    const load = diving ? smooth((d - valley + pullout) / 12) * smooth((valley - d + 2) / 14) : 0
    const release = diving ? Math.max(0, age - chute.bottom) : 0
    const rebound = 0.066 * sin(21 * release) * Math.exp(-7.4 * release)
    const camY =
      tuning.eye +
      vibration.heave * wheels +
      idle * 0.035 * sin(time * 0.8) -
      0.245 * recoil -
      0.155 * load +
      rebound
    // The body loads the outer springs before settling into the bank.
    const lateral = bank * mix(0.47, -0.48, smooth((arc - 0.08) / 0.31))
    cam.position.copy(track.at(lateral + vibration.sway + idle * 0.053 * sin(time * 0.42), camY))
    if (impact) cam.position.y += impact.spring - impact.drop
    frame.plummet = impact?.rush ?? 0
    if (rescue) {
      // Ride the same frame as the sleepers, even when looking straight down.
      // The branch bearing fixes the right axis through the entire pull-out.
      cam.quaternion.copy(track.q)
      // Absorb the impact in the view. The axle and the collision clock
      // keep advancing, so the breach never stalls the ride or the audio.
      cam.position.addScaledVector(track.f, (frame.ice ? -0.42 : -1.62) * slam)
      if (!frame.ice) cam.rotateX(-recoil * 0.14)
    } else {
      const aim = look.f.clone().lerp(track.f, 0.33)
      cam.lookAt(aim.add(cam.position))
    }
    const dip = intro ? smooth((d - crest + 1) / 17) * smooth((valley - d + 5) / 12) : 0
    // The track disappears over the brow before our gaze catches up.
    // Hold on the river through the shaft, then let the rails sweep up.
    const lip = diving ? smooth((d - crest + 1) / 14) * smooth((valley - d - 32) / 26) : 0
    cam.rotateX(
      tuning.ridePitch * level -
        0.134 * watch * factor * (1 - (impact?.recover ?? 0)) -
        0.167 * lip -
        0.075 * load +
        0.29 * rebound +
        0.019 * idle * sin(time * 0.41) +
        vibration.pitch * wheels +
        (impact?.pitch ?? 0),
    )
    if (bank) cam.rotateZ(bank)
    const titleHit = age - titleCue.hit
    if (idle && !comfort && !frame.waiting && titleHit >= 0 && titleHit < 0.38) {
      const impulse = Math.exp(-12 * titleHit)
      cam.rotateX(0.041 * sin(titleHit * 57) * impulse)
      cam.rotateZ(-0.021 * sin(titleHit * 43) * impulse)
    }
    if (dtHit) cam.rotateZ(0.071 * sin(dtHit * 33) * Math.exp(-7.2 * dtHit))
    frame.bank = bank
    // Leave room for the gold lettering without covering the rising jewel.
    const vault =
      phase === 'FINISH' ? 1 : phase === 'VAULT' ? smooth((age - tuning.lastRun + 1.03) / 1.03) : 0
    cam.rotateX(0.205 * vault)
    const target =
      tuning.cruise +
      7 * vault +
      factor * (boost * (tuning.rush - tuning.cruise) + (impact?.zoom ?? 0) + dip * 3 + overdrive * 6)
    // Follow the scripted lens through the launch, impact and catch.
    // A missed frame must not delay a pull-out or leave a zoom on Q4.
    fov = intro || falling || rescue ? target : damp(fov, target, 6.7)
    cam.fov = fov + clamp(1 - cam.aspect) * 19
    cam.updateProjectionMatrix()
    frame.boost = boost
  }
}
