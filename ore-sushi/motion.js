import * as T from '../billiards/vendor/three.module.min.js'
import { mod, clamp, smooth, LENGTH, R, HAND_HEIGHT, STEP, track } from './rules.js'

// A brief deflection off another dish is cosmetic. Track its exact height
// with the fingers, without giving a free jump past a two-sided attack.
export function plateHeight(run) {
  const impact = (run.ticks - run.impact) * STEP
  return impact >= 0 && impact < 0.34 ? Math.max(run.y, 0.094 * Math.sin((Math.PI * impact) / 0.34)) : run.y
}

// A plate grasped mid-jump travels straight to the table without a second
// full lift that could send it through the diner's face.
export function carriedHeight(height, carry, pet) {
  const arc = (pet ? 0.083 : 0.137) * (1 - 0.83 * smooth(height / 0.24))
  return T.MathUtils.lerp(height, -0.03, carry) + arc * Math.sin(Math.PI * carry)
}

// Transform the point on the plate's lip into the diner's mirrored frame.
// The seat and the plate face different tangents on a bend.
export function rimInSeat(target, e, d, lateral, y) {
  const seat = track(e.d)
  const rim = track(d, lateral * e.side)
  const x = rim.x - seat.x,
    z = rim.z - seat.z
  const c = Math.cos(seat.yaw),
    s = Math.sin(seat.yaw)
  return target.set(e.side * (x * c - z * s), y, x * s + z * c)
}

// World-space reach target in the current guest's local seating frame.
// Keep the student's two grasps on a continuous arc when contact switches
// from the first pinch to the second one.
const timing = [0.81, 0.66, 0.55, 0.86, 0.88, 0.78, 0.74]
export function approach(run, e, sec, target) {
  const { person, side } = e
  const offset = e.offset || 0
  const look = smooth((e.warning + 0.25 - sec) / 0.48)
  const span = person === 9 ? 0.8 : e.move === 'quick' ? 0.64 : timing[person]
  let reach = smooth(1 - sec / (e.warning * span))
  if (person === 1 || person === 2 || (person === 3 && run.laps >= 5)) {
    const prep = smooth((e.warning - sec) * 4) * smooth((sec - 0.36) * 5)
    reach = Math.max(reach, prep * (person === 2 ? 0.51 : 0.73))
  }
  const progress = smooth((run.distance - e.d - offset + 0.098) / 0.196)
  const limit = e.move === 'chase' ? e.threshold + (e.follow - e.threshold) * progress : e.threshold
  const aim = Math.max(limit, side * run.x)
  let z = 0.108 * smooth(sec / 0.245)
  let grip = smooth((0.105 - sec) / 0.105)
  let lift = 0.055 * smooth(sec / 0.42)
  // A visible false start, retreat, then one genuine pinch on the original
  // side. All phases are continuous, and only the last one can take a plate.
  if (e.move === 'feint') {
    const tease = smooth((e.warning - sec) / 0.34) * smooth((sec - 0.51) / 0.35)
    reach = Math.max(0.78 * tease, smooth(1 - sec / 0.57))
    lift += 0.035 * tease
    grip += 0.39 * tease
  }
  let decoy = 0
  if (e.move === 'steal') {
    // Watch the first guest and hover over the counter. Commit to the
    // opposite rim only after the plate has passed their fingers.
    const prepared = smooth((e.warning - sec) / 0.31)
    const dart = smooth(1 - (e.d + offset - run.distance) / (LENGTH / 30))
    reach = prepared * (0.32 + 0.68 * dart)
    lift += 0.033 * prepared * (1 - dart)
    z += 0.055 * prepared * (1 - dart)
  }
  if (e.move === 'choice') {
    decoy = smooth((sec - 0.31) / 0.51)
    const hover = smooth((e.warning - sec) / 0.49) * decoy
    reach = Math.max(reach, 0.89 * hover)
    lift += 0.055 * hover
    z += (-(e.alternative || 0.235) - z) * decoy
  }
  if (e.retry) {
    const t = progress
    z = 0.098 - 0.196 * t
    if (e.missed) {
      const open = 4 * t * (1 - t)
      reach = 1 - (e.move === 'chase' ? 0.014 : 0.065) * open
      grip = 1 - (e.move === 'chase' ? 0.76 : 0.8) * open
      lift = (e.move === 'chase' ? 0.008 : 0.016) * open
    }
  }
  const rising = e.pair
    ? run.y * (1 - smooth((run.y - HAND_HEIGHT) / 0.03)) * smooth((0.19 - sec) / 0.16)
    : plateHeight(run) * (e.missed ? 1 : smooth((0.56 - sec) / 0.4))
  // Find the leading edge, then close on the lip. Opposing hands leave
  // a gap down the centre. Never move the sim's capture threshold.
  const arc = e.retry ? 0 : smooth((0.44 - sec) / 0.23) * (e.pair ? 0.32 : 1)
  const sweep = arc * smooth((sec - 0.059) / 0.089)
  target.set(
    aim + R - 0.059 * sweep,
    0.017 + lift + rising,
    z - offset - 0.05 * arc * smooth((sec - 0.016) / 0.083),
  )
  if (decoy) target.x += (0.218 - target.x) * decoy
  // A second pinch moves 98 mm away from the seat in each direction
  // even when the random reach offset is exactly zero.
  if (offset || e.retry) rimInSeat(target, e, e.d - target.z, target.x, target.y)
  return { reach, grip, look }
}

// A few loose grains trail behind the plate on contact with the belt.
// The plate and topping remain a single rigid load.
export function trail(scene) {
  const root = new T.Group(),
    transform = new T.Object3D()
  const streaks = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      color: 0xfff2e0,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    14,
  )
  const grains = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 5),
    new T.MeshStandardMaterial({ color: 0xf5ead7, roughness: 0.37 }),
    5,
  )
  streaks.frustumCulled = grains.frustumCulled = false
  root.add(streaks, grains)
  scene.add(root)
  return (run, plate, active) => {
    root.visible = active
    if (!active) return
    root.position.copy(plate.position)
    root.position.y = 0.0011
    root.rotation.y = plate.rotation.y - (run.fish === 4 ? 0.33 : 0.54)
    const d = run.distance
    streaks.material.opacity = clamp(0.049 + 0.079 * (run.v - 0.8) + run.bounce * 0.8)
    for (let i = 0; i < streaks.count; i++) {
      const f = mod(i * 0.618 - d * (1.6 + (i % 3) * 0.15), 1)
      const x = (i % 2 === 0 ? -1 : 1) * (0.055 + 0.011 * i)
      transform.position.set(x, 0, 0.29 - 0.34 * f)
      transform.scale.set(0.0009 + 0.0006 * (i % 3), 0.13 + 0.07 * Math.sin(i), 1)
      transform.rotation.set(-Math.PI / 2, 0, 0)
      transform.updateMatrix()
      streaks.setMatrixAt(i, transform.matrix)
    }
    for (let i = 0; i < grains.count; i++) {
      const t = mod(d * 0.73 + i * 0.2, 1)
      const x = 0.04 * Math.sin(i * 3.91 + Math.floor(d * 0.73 + i * 0.2))
      transform.position.set(x, 0.0016 + 0.015 * Math.abs(Math.sin(8 * t)) * Math.exp(-8 * t), 0.05 + 0.7 * t)
      transform.rotation.set(t * 5, t * 3, i * 2.18)
      transform.scale.set(0.0017, 0.0038, 0.0018)
      transform.updateMatrix()
      grains.setMatrixAt(i, transform.matrix)
    }
    streaks.instanceMatrix.needsUpdate = grains.instanceMatrix.needsUpdate = true
  }
}
