import * as T from '../billiards/vendor/three.module.min.js'
import { mod, clamp, smooth, R } from './rules.js'

// World-space reach target in the current guest's local seating frame.
// Keep the student's two grasps on a continuous arc when contact switches
// from the first pinch to the second one.
const timing = [0.81, 0.66, 0.55, 0.86, 0.88, 0.78, 0.74]
export function approach(run, e, sec, target) {
  const { person, side } = e
  const look = smooth((e.warning + 0.25 - sec) / 0.48)
  let reach = smooth(1 - sec / (e.warning * timing[person]))
  if (person === 1 || person === 2 || (person === 3 && run.laps >= 5)) {
    const prep = smooth((e.warning - sec) * 4) * smooth((sec - 0.36) * 5)
    reach = Math.max(reach, prep * (person === 2 ? 0.51 : 0.73))
  }
  const aim = Math.max(e.threshold, side * run.x)
  let z = 0.108 * smooth(sec / 0.245)
  let grip = smooth((0.105 - sec) / 0.105)
  let lift = 0.055 * smooth(sec / 0.42)
  if (e.retry) {
    const t = smooth((run.distance - e.d + 0.098) / 0.196)
    z = 0.098 - 0.196 * t
    if (e.missed) {
      const open = 4 * t * (1 - t)
      reach = 1 - 0.065 * open
      grip = 1 - 0.8 * open
      lift = 0.016 * open
    }
  }
  const rising = run.y * (1 - smooth((run.y - 0.048) / 0.03)) * (e.missed ? 1 : smooth((0.19 - sec) / 0.16))
  // Find the leading edge, then close on the lip. Opposing hands leave
  // a gap down the centre. Never move the sim's capture threshold.
  const arc = e.retry ? 0 : smooth((0.44 - sec) / 0.23) * (e.pair ? 0.32 : 1)
  const sweep = arc * smooth((sec - 0.059) / 0.089)
  target.set(aim + R - 0.059 * sweep, 0.017 + lift + rising, z - 0.05 * arc * smooth((sec - 0.016) / 0.083))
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
