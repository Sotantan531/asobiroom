// Two migrating landmarks for the missing sky and singularity slots.
// Wind, parallax, lighting and clipping use the original per-instance path.
import * as T from './vendor/three.module.min.js'
const gold = 0xf6ae2e,
  navy = 0x172449,
  white = 0xf7ead0,
  glow = -0xffeb6c,
  blue = 0x0b6dde
const tau = 2 * Math.PI

export function sunKite({ add, oval, shaft, block, strand, motion }) {
  motion(3)
  shaft(navy, 0, 0, 0, 0.19, 0.139, 1.06, 10)
  shaft(gold, 0, 0.72, 0, 0.059, 0.22, 0.41)
  shaft(white, 0, -0.73, 0, 0.184, 0.081, 0.41)
  oval(blue, 0, 0.33, 0.12, 0.188, 0.237, 0.192)
  for (const y of [-0.39, -0.21, 0.52, 0.77]) shaft(gold, 0, y, 0, 0.19, 0.2, 0.052)
  for (const s of [-1, 1]) {
    strand(
      navy,
      [
        [0, 0.51, 0],
        [0.38 * s, 0.9, 0],
        [1.25 * s, 1.15, -0.07],
        [1.52 * s, 0.81, -0.14],
      ],
      0.041,
    )
    strand(
      gold,
      [
        [0.11 * s, -0.3, 0],
        [0.47 * s, -0.64, -0.02],
        [1.01 * s, -0.56, -0.03],
      ],
      0.036,
    )
    strand(
      white,
      [
        [0.08 * s, -0.17, 0],
        [0.38 * s, -0.91, 0.08],
        [0.65 * s, -1.26, 0.17],
      ],
      0.011,
      5,
    )
    block(gold, 0.64 * s, -1.27, 0.17, 0.068, 0.14, 0.068, s * 0.4)
    oval(glow, 1.52 * s, 0.81, -0.14, 0.066, 0.082, 0.061)
    // Curved gold panels are stitched along each rib of the sail.
    const point = (u, v) => [
      s * (0.16 + u * 1.31 - v * u * 0.43),
      0.58 + 0.42 * Math.sin(2.43 * u) + 0.065 * u - v * (1.22 + 0.2 * u),
      -0.13 * u + 0.31 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI),
    ]
    for (let r = 0; r < 7; r++) {
      const positions = [],
        indices = []
      for (let i = 0; i <= 6; i++) {
        for (let j = 0; j < 2; j++) positions.push(...point((r + j) / 7, i / 6))
        if (i) {
          const k = 2 * i
          indices.push(k - 2, k - 1, k + 1, k - 2, k + 1, k)
        }
      }
      const panel = new T.BufferGeometry()
      panel.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      panel.setIndex(indices)
      panel.computeVertexNormals()
      add(panel, r === 2 ? blue : r === 3 ? white : r % 2 ? 0xf9981c : gold)
      if (r % 2 === 0)
        strand(
          navy,
          [0, 0.3, 0.7, 1].map((v) => point(r / 7, v)),
          0.012,
          6,
        )
    }
  }
}

export function orbitClock({ block, loop, oval, add, motion }) {
  loop(navy, 0, 0, 0, 1, 0.074)
  loop(gold, 0, 0, 0.061, 0.968, 0.027)
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    block(white, Math.cos(a), Math.sin(a), 0, 0.33, 0.14, 0.23, a)
    block(glow, Math.cos(a), Math.sin(a), 0.125, 0.23, 0.048, 0.031, a)
  }
  motion(1, () => 0.67)
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3
    const rail = new T.TorusGeometry(0.704, 0.039, 5, 20, 1.72).rotateZ(a).translate(0, 0, 0.03)
    add(rail, 0x46adfe)
    block(blue, 0.704 * Math.cos(a), 0.704 * Math.sin(a), 0, 0.19, 0.24, 0.18, a)
    block(-0x42edff, 0.704 * Math.cos(a), 0.704 * Math.sin(a), 0.097, 0.115, 0.12, 0.026, a)
  }
  motion(1, () => -1.44)
  for (let n = 0; n < 3; n++) {
    const a = (n * tau) / 3
    const orbital = new T.TorusGeometry(0.41, 0.016, 5, 28).rotateX(0.95).rotateZ(a)
    add(orbital, n === 2 ? glow : gold)
    oval(-0x5efaff, 0.41 * Math.cos(a), 0.41 * Math.sin(a), 0, 0.041, 0.041, 0.041)
  }
  add(new T.IcosahedronGeometry(0.146, 0), -0xff9424)
}
