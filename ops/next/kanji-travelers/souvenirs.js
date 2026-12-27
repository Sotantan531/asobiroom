// A small articulated keepsake for each of the 16 distinct destinations.
// The same geometry appears off the wing and on the turntable in the atlas.
import * as T from './vendor/three.module.min.js'
import { joint, studio } from './guardians.js'

const { PI, sin, cos } = Math
const tau = 2 * PI,
  sides = [-1, 1]
const ink = 0x10243d,
  ivory = 0xfff3d1,
  blue = 0x0855b7,
  red = 0xc72339,
  jade = 0x14978b
const brass = 0xc08239,
  gold = 0xffba3d,
  sun = 0xffffaf,
  white = 0xffffff
const cyan = 0x46dcff,
  coral = 0xff6978,
  purple = 0x8840be,
  violet = 0xcf9afa

import { ports } from './voyages.js'
export function souvenir(stage) {
  if (!Number.isInteger(stage) || !ports[stage]) throw RangeError('Unknown destination')
  const root = new T.Group(),
    frame = joint(root),
    wheel = joint(frame)
  root.name = ports[stage][1]
  const kit = studio(frame, 0.33, 0.29)
  const geom = (g, c, p = frame, glow = false) => kit.detail(p, g, c, glow)
  const ball = (c, x, y, z, w, h = w, d = w, p = frame, glow = false, r = 0) =>
    kit.oval(p, x, y, z, w, h, d, c, r, glow)
  const box = (c, x, y, z, w, h, d, p = frame, r = 0, glow = false) =>
    geom(new T.BoxGeometry(w, h, d).rotateZ(r).translate(x, y, z), c, p, glow)
  const ring = (c, x, y, z, size, r = 0.032, p = frame, rx = 0, glow = false) =>
    geom(new T.TorusGeometry(size, r, 6, 36).rotateX(rx).translate(x, y, z), c, p, glow)
  const gem = (c, x, y, z, w, h, d, p = frame, glow = false, r = 0) =>
    geom(new T.OctahedronGeometry(1).scale(w, h, d).rotateZ(r).translate(x, y, z), c, p, glow)
  const cord = (c, rows, r = 0.03, p = frame, glow = false) =>
    kit.sweep(
      p,
      rows.map(([x, y, z]) => [x, y, z, r]),
      c,
      glow,
      7,
    )
  const cone = (c, y, t, b, h, p = frame) =>
    geom(new T.CylinderGeometry(t, b, h, 20).translate(0, y, 0), c, p)
  const radial = (n, fn) => {
    for (let i = 0; i < n; i++) fn(cos((i * tau) / n), sin((i * tau) / n), (i * tau) / n, i)
  }
  let animate = (t) => {
    wheel.rotation.z = t * 0.74
  }
  switch (stage) {
    case 0:
      gem(ivory, 0, 0, 0, 0.18, 0.19, 0.52)
      cord(
        ivory,
        [
          [0, 0, 0.25],
          [-0.13, 0.42, 0.37],
          [-0.2, 0.57, 0.36],
          [-0.38, 0.42, 0.38],
        ],
        0.055,
      )
      gem(red, -0.197, 0.57, 0.364, 0.102, 0.061, 0.069)
      gem(coral, 0, 0.22, -0.48, 0.09, 0.39, 0.121)
      for (const s of sides) {
        gem(ivory, s * 0.42, 0.12, 0, 0.63, 0.117, 0.291, wheel, false, s * 0.33)
        gem(coral, s * 0.62, 0.17, 0.145, 0.329, 0.063, 0.105, wheel, false, s * 0.41)
      }
      animate = (t) => {
        wheel.rotation.x = 0.31 * sin(t * 2.2)
      }
      break
    case 1:
      ball(jade, 0, -0.082, 0, 0.302, 0.435, 0.196)
      ball(ink, 0, 0.25, 0, 0.246, 0.17, 0.145)
      box(gold, 0, -0.17, 0.192, 0.042, 0.63, 0.032)
      ring(gold, 0, 0.58, 0, 0.232)
      for (const s of sides) {
        for (let j = 0; j < 3; j++)
          gem(
            j === 1 ? blue : gold,
            s * (0.471 - 0.038 * j),
            0.131 - j * 0.211,
            -0.015,
            0.473 - j * 0.051,
            0.146,
            0.093,
            frame,
            false,
            s * (0.27 - j * 0.185),
          )
        cord(
          brass,
          [
            [0, 0.3, 0],
            [s * 0.25, 0.53, 0],
            [s * 0.15, 0.67, 0],
          ],
          0.034,
        )
      }
      wheel.position.y = 0.58
      gem(sun, 0, 0, 0, 0.18, 0.18, 0.18, wheel, true)
      animate = (t) => {
        wheel.rotation.y = t
      }
      break
    case 2:
      ball(brass, 0, -0.11, 0, 0.4, 0.513, 0.305)
      ball(blue, 0, -0.194, 0.19, 0.332, 0.323, 0.196)
      ball(gold, 0, 0.172, 0, 0.532, 0.389, 0.27)
      for (const s of sides) {
        gem(brass, s * 0.331, 0.467, -0.087, 0.156, 0.281, 0.16, frame, false, -s * 0.34)
        ball(ink, s * 0.221, 0.183, 0.228, 0.207)
        ball(sun, s * 0.221, 0.181, 0.401, 0.129, 0.123, 0.075, frame, true)
        ball(ink, s * 0.203, 0.194, 0.469, 0.061)
        gem(red, s * 0.436, -0.193, -0.09, 0.286, 0.126, 0.14, wheel, false, -s * 0.69)
      }
      gem(gold, 0, -0.031, 0.436, 0.105, 0.167, 0.092)
      animate = (t) => {
        wheel.rotation.y = 0.32 * cos(t * 2.4)
      }
      break
    case 3:
    case 7:
      ring(gold, 0, 0, 0, 0.623, 0.095)
      ball(ink, 0, 0, 0, 0.58, 0.58, 0.087)
      ring(cyan, 0, 0, 0.071, 0.471, 0.015, frame, 0, true)
      radial(stage === 3 ? 8 : 12, (x, y, a, i) =>
        box(i % 3 === 0 ? sun : ivory, 0.52 * x, 0.52 * y, 0.091, 0.092, 0.035, 0.026, frame, a),
      )
      if (stage === 3) {
        for (const s of sides) gem(s > 0 ? red : ivory, 0, s * 0.232, 0.139, 0.114, 0.301, 0.046, wheel)
        animate = (t) => {
          wheel.rotation.z = -0.63 + 0.58 * sin(1.7 * t)
        }
      } else {
        ring(gold, 0, 0.776, 0, 0.121)
        box(brass, 0, 0.68, 0, 0.177, 0.154, 0.168)
        box(ivory, 0.141, 0.076, 0.128, 0.327, 0.06, 0.031, frame, 0.49)
        box(sun, 0, 0.168, 0.173, 0.052, 0.438, 0.027, wheel, 0, true)
      }
      ball(gold, 0, 0, 0.167, 0.087)
      break
    case 4:
      ball(jade, 0, 0.151, 0, 0.39, 0.46, 0.361, wheel)
      ball(jade, 0, 0.41, 0.209, 0.422, 0.292, 0.339, wheel)
      for (const s of sides) {
        ball(ink, 0.218 * s, 0.452, 0.462, 0.083, 0.087, 0.044, wheel)
        ball(white, 0.2 * s, 0.473, 0.504, 0.027, 0.023, 0.013, wheel, true)
      }
      ball(ivory, 0, -0.251, 0, 0.55, 0.442, 0.522)
      radial(11, (x, y, a, i) =>
        gem(i % 3 === 0 ? gold : ivory, x * 0.432, -0.022, y * 0.414, 0.149, 0.243, 0.16),
      )
      animate = (t) => {
        wheel.rotation.z = 0.18 * sin(t * 1.47)
        wheel.position.y = 0.047 + 0.072 * cos(t * 1.53)
      }
      break
    case 5:
      cone(red, 0, 0.552, 0.552, 0.564)
      cone(ivory, 0.282, 0.542, 0.544, 0.059)
      for (const y of [-0.28, 0.28]) ring(brass, 0, y, 0, 0.569, 0.043, frame, PI / 2)
      radial(14, (x, y, a, i) => ball(gold, 0.553 * x, i % 2 ? 0.149 : -0.149, 0.553 * y, 0.053))
      for (const s of sides) {
        box(ivory, s * 0.286, 0.521, 0, 0.068, 0.65, 0.07, wheel, -s * 0.72)
        ball(gold, s * 0.116, 0.341, 0, 0.089, 0.072, 0.084, wheel)
      }
      animate = (t) => {
        wheel.position.y = 0.083 * Math.abs(sin(t * 3.74))
      }
      break
    case 6:
      box(ink, 0, 0, 0, 0.712, 0.391, 0.401)
      box(cyan, 0, 0.06, 0.203, 0.47, 0.091, 0.019, frame, 0, true)
      for (const s of sides) {
        box(brass, 0.435 * s, 0, 0, 0.41, 0.074, 0.093)
        ring(gold, s * 0.66, 0.061, 0, 0.21, 0.049, frame, PI / 2)
      }
      box(ivory, 0, -0.297, 0, 0.443, 0.214, 0.284)
      box(red, 0, -0.294, 0, 0.083, 0.221, 0.29)
      ring(cyan, 0, 0.128, 0, 0.117, 0.021, wheel, PI / 2, true)
      box(coral, 0, 0.278, 0, 0.041, 0.176, 0.046, wheel)
      ball(coral, 0, 0.396, 0, 0.078, 0.078, 0.078, wheel, true)
      animate = (t) => {
        wheel.rotation.z = 0.34 * sin(t * 2.53)
      }
      break
    case 8:
      cone(ivory, 0, 0.262, 0.26, 0.862)
      cone(red, 0.612, 0.013, 0.263, 0.385)
      cone(brass, -0.417, 0.221, 0.207, 0.147)
      ball(blue, 0, 0.147, 0.233, 0.128, 0.128, 0.074)
      ring(gold, 0, 0.147, 0.265, 0.132, 0.024)
      for (const s of sides) gem(red, s * 0.307, -0.339, 0, 0.148, 0.316, 0.102, frame, false, s * 0.31)
      gem(cyan, 0, -0.643, 0, 0.124, 0.294, 0.124, wheel, true)
      animate = (t) => {
        wheel.position.y = -0.049 * sin(t * 7.17)
      }
      break
    case 9:
      gem(brass, 0, 0, 0, 0.222, 0.338, 0.172)
      ring(sun, 0, 0, 0, 0.154, 0.021, frame, 0, true)
      radial(4, (x, y, a) => {
        gem(gold, x * 0.499, y * 0.499, -0.149, 0.44, 0.249, 0.068, wheel, false, a)
        gem(blue, x * 0.456, y * 0.456, -0.103, 0.296, 0.174, 0.038, wheel, false, a)
      })
      break
    case 10:
      ball(0xbbceeb, 0, 0, 0, 0.45)
      for (const [x, y, z, w] of [
        [-0.2, 0.1, 0.392, 0.12],
        [0.14, 0.218, 0.358, 0.087],
        [0.131, -0.245, 0.34, 0.101],
      ])
        ball(0x6685ad, x, y, z, w, w * 0.85, w * 0.226)
      ring(cyan, 0, 0, 0, 0.72, 0.017, wheel, 1.21, true)
      ball(gold, 0.72, 0, 0, 0.078, 0.078, 0.078, wheel)
      break
    case 11:
      ball(0x04061c, 0, 0, 0, 0.443)
      ring(gold, 0, 0, 0, 0.453, 0.036, frame, 0, true)
      ring(coral, 0, 0, 0, 0.765, 0.029, wheel, 1.301, true)
      ring(sun, 0, 0, 0, 0.641, 0.022, wheel, 1.301, true)
      ball(white, 0.765, 0, 0, 0.033, 0.033, 0.033, wheel, true)
      animate = (t) => {
        wheel.rotation.z = 0.38 + 0.14 * sin(t)
      }
      break
    case 12:
      cord(
        gold,
        [
          [0, -0.261, 0],
          [-0.164, -0.466, 0],
          [0.041, -0.627, 0],
          [0.226, -0.49, 0],
          [0.07, -0.402, 0],
        ],
        0.061,
      )
      ball(coral, -0.021, -0.014, 0, 0.231, 0.357, 0.194)
      ball(gold, -0.01, 0.379, 0, 0.301, 0.242, 0.183)
      box(gold, 0.277, 0.308, 0, 0.384, 0.114, 0.15, frame, -0.18)
      for (const s of sides) ball(ink, 0.084, 0.419, s * 0.151, 0.054)
      for (let i = 0; i < 4; i++)
        gem(coral, -0.25 + i * 0.066, 0.376 + 0.086 * i, 0, 0.112, 0.207, 0.087, frame, false, 0.67)
      gem(cyan, -0.262, 0, 0, 0.261, 0.138, 0.044, wheel, true, -0.33)
      animate = (t) => {
        wheel.rotation.y = 0.31 * sin(t * 4.8)
      }
      break
    case 13:
      ring(cyan, 0, -0.061, 0, 0.612, 0.026, frame, 0, true)
      ring(jade, 0, -0.061, 0, 0.617, 0.02, frame, PI / 2)
      box(brass, 0, 0.622, 0, 0.231, 0.201, 0.213)
      box(gold, 0, 0.54, 0, 0.355, 0.081, 0.267)
      box(brass, 0, -0.262, 0, 0.715, 0.128, 0.236, wheel)
      box(ink, 0, 0, 0, 0.035, 0.704, 0.035, wheel)
      gem(ivory, 0.107, 0.074, 0, 0.188, 0.254, 0.11, wheel)
      gem(red, -0.139, 0.026, 0, 0.103, 0.221, 0.078, wheel)
      animate = (t) => {
        wheel.rotation.z = 0.231 * sin(t * 1.57)
      }
      break
    case 14:
      ball(purple, 0, 0.248, 0, 0.569, 0.398, 0.565)
      ring(cyan, 0, 0.116, 0, 0.557, 0.036, frame, PI / 2, true)
      radial(8, (x, y, a, i) =>
        cord(
          i % 2 ? cyan : violet,
          [
            [x * 0.408, 0, y * 0.408],
            [x * 0.349, -0.267, y * 0.35],
            [x * 0.247 - 0.085, -0.497, y * 0.222],
            [x * 0.247 + 0.046, -0.716 + 0.113 * (i % 3), y * 0.247],
          ],
          0.023,
          wheel,
          true,
        ),
      )
      animate = (t) => {
        wheel.rotation.z = 0.14 * sin(t * 1.5)
        wheel.scale.y = 1 + 0.131 * sin(t * 2.4)
      }
      break
    case 15:
      ball(jade, 0, -0.202, 0, 0.656, 0.196, 0.55)
      for (let i = -4; i <= 4; i++) {
        const a = 0.247 * i
        ball(coral, 0.373 * sin(a), 0.371 * cos(a) - 0.045, -0.291, 0.113, 0.419, 0.132, frame, false, -a)
      }
      ball(0x131a54, 0, 0.085, 0.133, 0.282, 0.282, 0.282, wheel)
      ball(cyan, -0.107, 0.212, 0.371, 0.072, 0.047, 0.025, wheel, true)
      animate = (t) => {
        wheel.position.y = 0.047 + 0.054 * sin(2 * t)
      }
      break
  }
  kit.finish(false)
  const bounds = new T.Box3().setFromObject(frame, true)
  const size = bounds.getSize(new T.Vector3()),
    center = bounds.getCenter(new T.Vector3())
  const scale = 1 / Math.max(size.x, size.y, size.z)
  frame.position.copy(center).multiplyScalar(-scale)
  frame.scale.setScalar(scale)
  root.userData.update = (time, calm = false) => {
    const t = calm ? 0 : time
    animate(t)
    kit.flux.color.setScalar(calm ? 1 : 0.925 + 0.075 * cos(t * 1.75))
  }
  return root
}
