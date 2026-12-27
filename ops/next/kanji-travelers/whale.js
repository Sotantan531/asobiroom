// The last keeper of the star crossing. One indexed surface per finish and
// moving joint, using the same material pipeline as the four original bosses.
import * as T from './vendor/three.module.min.js'
import { joint, studio } from './guardians.js'

const { sin, cos, PI } = Math,
  tau = 2 * PI
const ink = 0x080c29,
  blue = 0x1757ae,
  deep = 0x21286b
const shell = 0xffedc9,
  pearl = 0xf8faff,
  bronze = 0x884923
const gold = 0xffae2b,
  sun = 0xffea7c,
  sky = 0x72e9ff,
  teal = 0x058baf

// Loft an open skin through horizontal cross sections taken from nose to
// tail. The bottom and back share the same edge coordinates at both cheeks.
function bodySkin(rows, start, sweep, n) {
  const g = new T.BufferGeometry(),
    pos = [],
    ix = []
  for (let r = 0; r < rows.length; r++) {
    const [z, y, width, height] = rows[r]
    for (let i = 0; i <= n; i++) {
      const a = start + (sweep * i) / n,
        x = cos(a) * width
      pos.push(x, y + height * sin(a), z)
      if (r && i) {
        const b = r * (n + 1) + i,
          a = b - n - 1
        ix.push(a - 1, b - 1, b, a - 1, b, a)
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(ix)
  return g
}
function blade(rows) {
  const pos = [],
    idx = [],
    g = new T.BufferGeometry()
  for (let n = 0; n < rows.length; n++) {
    const [x, y, z, width, height] = rows[n]
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10
      pos.push(x, y + sin(a) * height, z + cos(a) * width)
      if (!n) continue
      const a1 = n * 10 + i,
        b1 = n * 10 + ((i + 1) % 10)
      idx.push(a1 - 10, b1 - 10, a1, a1, b1 - 10, b1)
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  return g
}
export function whale() {
  const root = new T.Group(),
    rig = joint(root),
    trunk = joint(rig)
  root.name = '星読みの大鯨'
  const { detail, oval, sweep, ring, finish, flux } = studio(rig, 0.21, 0.29)
  const hull = [
    [1.255, 0, 0.01, 0.01],
    [1.231, 0, 0.54, 0.28],
    [1.12, 0, 0.898, 0.49],
    [0.93, 0, 1.064, 0.64],
    [0.6, 0.015, 1.15, 0.76],
    [0.28, 0.019, 1.194, 0.818],
    [-0.12, 0.021, 1.162, 0.844],
    [-0.54, 0.04, 1.023, 0.787],
    [-1.1, 0.11, 0.831, 0.665],
    [-1.53, 0.2, 0.571, 0.494],
    [-1.95, 0.312, 0.363, 0.316],
    [-2.21, 0.405, 0.246, 0.24],
  ]
  detail(trunk, bodySkin(hull, 0, PI, 30), blue)
  detail(trunk, bodySkin(hull, PI, PI, 30), deep)
  oval(trunk, 0, -0.333, 0.336, 1.017, 0.493, 1.018, shell)
  // Pleats under the jaw. Raise the centre of the mouth at both ends.
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.183
    const points = []
    for (let j = 0; j <= 9; j++) {
      const f = 0.48 + j * 0.103
      const s = Math.sqrt(1 - (x / 1.017) ** 2)
      points.push([x, -0.333 - 0.496 * s * cos(f), 0.336 + 1.021 * s * sin(f), 0.012])
    }
    sweep(trunk, points, 0xca996e, false, 5)
  }
  const arc = []
  for (let i = -17; i <= 17; i++) {
    const t = i / 17
    arc.push([
      t * 0.91,
      -0.294 + 0.121 * t * t,
      0.336 + 1.031 * Math.sqrt(1 - ((t * 0.91) / 1.017) ** 2),
      0.026,
    ])
  }
  sweep(trunk, arc, ink)
  // Gold visor over a cobalt snout.
  sweep(
    trunk,
    [
      [-0.9, 0.328, 0.854, 0.029],
      [-0.54, 0.41, 1.089, 0.036],
      [0, 0.304, 1.234, 0.031],
      [0.54, 0.41, 1.089, 0.036],
      [0.9, 0.328, 0.854, 0.029],
    ],
    gold,
  )
  const core = joint(trunk, 0, 0.053, 1.26)
  ring(core, 0.174, 0.034, 0, gold)
  oval(core, 0, 0, 0, 0.16, 0.16, 0.062, teal)
  detail(core, new T.OctahedronGeometry(0.173).scale(0.5, 0.99, 0.3).translate(0, 0, 0.061), sky, true)

  const fins = [],
    eyes = [],
    trails = []
  for (const s of [-1, 1]) {
    // An eyelid rotates separately so the brow is still visible when closed.
    oval(trunk, s * 0.773, 0.115, 1.003, 0.247, 0.214, 0.121, deep, s * 0.18)
    const eye = joint(trunk, s * 0.752, 0.115, 1.067)
    oval(eye, 0, 0, 0, 0.174, 0.16, 0.098, gold)
    oval(eye, -s * 0.017, 0, 0.053, 0.143, 0.14, 0.079, ink)
    oval(eye, -s * 0.048, 0.04, 0.122, 0.037, 0.046, 0.012, pearl, 0, true)
    oval(eye, s * 0.032, -0.049, 0.119, 0.02, 0.024, 0.01, sky, 0, true)
    eyes.push(eye)
    for (let i = 0; i < 5; i++) {
      const a = i * 0.162
      oval(
        trunk,
        s * (1.045 + 0.073 * sin(i * 0.77)),
        0.264 + 0.056 * cos(i),
        0.5 - a,
        0.045,
        0.039,
        0.038,
        sky,
        0,
        true,
      )
    }
    const fin = joint(trunk, s * 0.943, -0.232, 0.072)
    const fan = [
      [0, 0, 0, 0.368, 0.153],
      [s * 0.357, 0.06, -0.022, 0.441, 0.141],
      [s * 0.649, 0.21, -0.126, 0.357, 0.105],
      [s * 1.068, 0.3, -0.136, 0.237, 0.071],
      [s * 1.379, 0.441, -0.201, 0.116, 0.049],
      [s * 1.59, 0.68, -0.254, 0.005, 0.005],
    ]
    detail(fin, blade(fan), blue)
    sweep(
      fin,
      fan.map(([x, y, z, w], i) => [x, y, z + w, 0.047 - i * 0.006]),
      gold,
    )
    sweep(
      fin,
      fan.map(([x, y, z, w, h]) => [x, y + h, z + 0.35 * w, 0.014]),
      sky,
      true,
      6,
    )
    for (let k = 0; k < 3; k++) {
      const [x, y, z, w, h] = fan[k + 1]
      detail(
        fin,
        new T.OctahedronGeometry(0.087 - k * 0.011).scale(1.15, 0.5, 1.92).translate(x, y + h, z - 0.15 * w),
        shell,
      )
    }
    fins.push([fin, s])
    const whisker = joint(trunk, s * 0.87, -0.164, 0.73)
    sweep(
      whisker,
      [
        [0, 0, 0, 0.044],
        [s * 0.29, -0.053, 0.25, 0.032],
        [s * 0.616, 0.084, 0.319, 0.026],
        [s * 0.895, 0.106, 0.279, 0.017],
        [s * 1.09, -0.014, 0.247, 0.006],
      ],
      sky,
      true,
      6,
    )
    trails.push([whisker, s])
  }

  const tail = joint(trunk, 0, 0.29, -2.03),
    fluke = joint(tail, 0, 1.023, -0.882)
  tail.scale.y = 0.785
  sweep(
    tail,
    [
      [0, 0, 0, 0.282],
      [0, 0.19, -0.31, 0.228],
      [0, 0.45, -0.56, 0.168],
      [0, 0.752, -0.703, 0.135],
      [0, 1.023, -0.87, 0.112],
    ],
    blue,
    false,
    14,
  )
  for (const s of [-1, 1]) {
    const pieces = [
      [0, 0, 0, 0.15, 0.07],
      [s * 0.28, 0.079, 0, 0.282, 0.128],
      [s * 0.6, 0.097, -0.062, 0.21, 0.128],
      [s * 0.927, 0.202, -0.103, 0.087, 0.081],
      [s * 1.124, 0.32, -0.122, 0.006, 0.006],
    ]
    detail(fluke, blade(pieces), blue)
    sweep(
      fluke,
      pieces.map(([x, y, z, w]) => [x, y, z + w, 0.021]),
      sun,
      true,
    )
  }

  // The back carries a clockwork observatory, complete with a gimbal
  // and four independently coloured stars for the four legs of the trip.
  const arch = joint(trunk, 0, 0.836, -0.23)
  arch.scale.setScalar(0.78)
  for (let i = 0; i < 3; i++)
    detail(
      arch,
      new T.CylinderGeometry(0.415 - i * 0.072, 0.487 - i * 0.072, 0.103, 22).translate(
        0,
        -0.17 + i * 0.092,
        0,
      ),
      i === 1 ? bronze : gold,
    )
  const brass = joint(arch, 0, 0.327, 0),
    needle = joint(brass)
  ring(brass, 0.464, 0.029, 0, gold)
  ring(brass, 0.399, 0.011, 0, sky, true)
  oval(brass, 0, 0, 0, 0.201, 0.201, 0.201, teal)
  detail(needle, new T.OctahedronGeometry(0.372).scale(0.245, 1, 0.22).translate(0, 0, 0.215), sun, true)
  const accents = [0xff6550, 0xffde60, 0xa681ff, sky]
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    const x = cos(a) * 0.505,
      y = sin(a) * 0.505
    detail(
      brass,
      new T.OctahedronGeometry(i % 2 ? 0.042 : 0.077).translate(x, y, 0),
      i % 2 ? gold : accents[i / 2],
      i % 2 === 0,
    )
  }
  for (const s of [-1, 1]) {
    sweep(
      arch,
      [
        [s * 0.303, -0.177, 0, 0.044],
        [s * 0.612, -0.069, 0, 0.037],
        [s * 0.664, 0.138, 0, 0.03],
        [s * 0.615, 0.327, 0, 0.024],
        [s * 0.516, 0.327, 0, 0.019],
      ],
      gold,
    )
  }
  finish()
  // Keep the camera axis at the centre of the face, below the astrolabe.
  rig.position.y = -0.024
  root.userData.update = (time, urgency, phase, cast = 0, calm = false) => {
    const t = calm ? 0 : time,
      strain = phase === 'win' ? 0 : cast
    const rise = sin(t * 1.67)
    trunk.rotation.set(
      0.021 + rise * 0.07 - 0.092 * strain,
      0.224 * sin(t * 1.31) * (1 - strain),
      0.073 * cos(t * 1.24),
    )
    trunk.position.y = 0.104 * rise + 0.116 * strain
    for (const [fin, s] of fins) {
      fin.rotation.set(
        0.26 + 0.21 * cos(t * 2.45),
        -s * 0.117,
        s * (0.307 * sin(t * 2.45) - 0.142 + 0.212 * strain),
      )
    }
    for (const [w, s] of trails) w.rotation.z = s * (0.117 * cos(2.45 * t) + 0.284 * strain)
    for (const eye of eyes)
      eye.scale.y = calm ? 1 : Math.max(0.046, Math.min(1, Math.abs((t % 4.7) - 4.56) * 12))
    tail.rotation.x = 0.297 * sin(t * 2.45)
    tail.rotation.y = 0.297 * cos(t * 1.21)
    fluke.rotation.x = 0.157 + 0.332 * cos(t * 2.45)
    brass.rotation.y = 0.36 * sin(t * 1.14)
    needle.rotation.z = -t * 0.68
    flux.color.setScalar(calm ? 1 : 0.879 + 0.08 * sin(t * 2.45) + strain * 0.443 + urgency * 0.185)
  }
  return root
}
