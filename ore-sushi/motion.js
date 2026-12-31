import * as T from '../billiards/vendor/three.module.min.js'
import { mod, clamp } from './rules.js'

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
