// Hand-shaped heads and expressions in the diner's local frame (mm).
// Forehead, eyes, mouth and hair are all geometry, including at a distance.
import * as T from '../billiards/vendor/three.module.min.js'
import { Surface, cast, visitorStyle, smooth } from './guest-skin.js'

const { abs, cos, sin, PI, sqrt, max, min } = Math
const tau = 2 * PI
const { lerp } = T.MathUtils
const bell = (t) => Math.exp(-t * t)
// Face width / 2, chin level, eye spacing / 2, eye radii, hair, brow, fringe style.
const models = [
  [101, -110, 40, 14, 19, 0x3b2424, 0x361f1b, 'wave'],
  [99, -108, 40, 15, 21, 0x5f3024, 0x552b1a, 'bun'],
  [101, -115, 41, 12, 16, 0x29232c, 0x312028, 'part'],
  [107, -108, 43, 17, 22, 0x492722, 0x532122, 'bowl'],
  [104, -111, 42, 11, 13, 0xaaa8ab, 0x625256, 'silver'],
  [114, -113, 42, 14, 16, 0x272031, 0x261c25, 'crop'],
  [98, -111, 40, 13, 18, 0x242339, 0x35222a, 'chef'],
  [100, -107, 39, 15, 20, 0x4f202b, 0x4b2430, 'bob'],
  [120, -105, 52, 29, 34, 0x33caae, 0x24797d, 'visitor'],
]

function form(style) {
  const [w, chin, spacing, rx, ry, hair, brow, cut] = models[style]
  const alien = style === visitorStyle
  const top = alien ? 131 : 127
  const front = alien ? 116 : 109
  const skin = cast[style][2]
  const height = top - chin
  function width(y) {
    const v = (y - chin) / height
    return (4 * v * (1 - v)) ** (alien ? 0.51 : 0.422)
  }
  function span(y) {
    const shape = alien ? 1 + (0.28 * (y - 10)) / 123 : 1 + 0.033 * bell((y + 42) / 28)
    return w * shape * width(y)
  }
  // The same surface parametrisation seats the cheeks, lashes and mouth.
  function depth(x, y, c = sqrt(max(0, 1 - (x / span(y)) ** 2))) {
    const curve = front * width(y) * (c + 0.206 * (1 - c * c) * max(0, c))
    const nose = alien ? 0 : 10 * bell((y + 35) / 9) * bell(x / 10)
    return -5 + curve + smooth(0.2, 0.82, c) * (nose + 2 * bell((abs(x) - 51) / 31) * bell((y + 37) / 25))
  }
  return { style, w, chin, spacing, rx, ry, hair, brow, cut, skin, alien, top, span, depth }
}

function head(m, f, close) {
  const rows = close ? 32 : 12
  m.grid(rows, close ? 46 : 18, true, (i, a) => {
    const t = i / (rows - 1)
    const y = lerp(f.chin + 0.012, f.top - 0.012, 0.5 - 0.5 * cos(PI * t))
    const theta = a - 0.31 * sin(a)
    const x = sin(theta) * f.span(y)
    const z = f.depth(x, y, cos(theta))
    const shade = f.alien
      ? 0.87 + 0.19 * smooth(-103, -46, y)
      : (1.49 - 0.33 * smooth(-69, 32, y)) * (1 - 0.12 * smooth(43, 72, y))
    const side = abs(x)
    const tint = bell((side - 61) / 29) * bell((y + 38) / 18) * smooth(0.2, 0.58, cos(theta))
    m.vertex(x, y, z, f.skin, shade)
    const k = m.colors.length
    if (!f.alien) {
      m.colors[k - 3] *= 1.09 + 0.23 * tint
      m.colors[k - 2] *= 1.18 - 0.28 * tint
      m.colors[k - 1] *= 1.15 - 0.04 * tint
    }
  })
}

// Elliptical sections are joined into a rounded volume, with a selectable
// lean for the ears, the chef's knot and the two luminous antenna bulbs.
function lozenge(m, x, y, z, rx, ry, rz, dye, n, tilt = 0) {
  const rows = Math.ceil(n * 0.52) + 1
  m.grid(rows, n, true, (i, a) => {
    const b = PI * ((i + 0.01) / (rows - 0.98) - 0.5)
    const u = rx * cos(b) * sin(a),
      v = ry * sin(b)
    m.vertex(
      x + u * cos(tilt) - v * sin(tilt),
      y + v * cos(tilt) + u * sin(tilt),
      z + rz * cos(b) * cos(a),
      dye,
      0.9 + 0.11 * sin(b),
    )
  })
}

function ears(m, f, close) {
  for (const s of [-1, 1]) {
    const x = f.w - 1
    lozenge(m, s * x, -23, -6, 21, 29, 22, f.skin, close ? 16 : 6, -s * 0.21)
    if (close) lozenge(m, s * (x + 7), -23, 6, 11, 17, 10, 0xc86b53, 12, -s * 0.21)
  }
}

// Draw convex patches directly against the face. Animate in face coordinates
// and resample depth so a closed eye hugs the cheek even in profile.
function expression(m, f, close) {
  const { alien, spacing, rx, ry, depth, style } = f
  const morphs = [[], [], []]
  const [jaw, blink, grin] = morphs
  function vertex(x, y, z, dye, light = 1) {
    m.vertex(x, y, z, dye, light)
    for (const data of morphs) data.push(0, 0, 0)
  }
  function move(buffer, x, y, z, x1, y1, z1) {
    const k = buffer.length
    buffer[k - 3] = 0.001 * (x1 - x)
    buffer[k - 2] = 0.001 * (y1 - y)
    buffer[k - 1] = 0.001 * (z1 - z)
  }
  for (const s of [-1, 1]) {
    const cx = s * spacing,
      cy = alien ? -6 : -8
    const curve = alien ? 0.27 : style === 1 || style === 7 ? 0.13 : style === 2 ? -0.18 : 0
    // The closed eye forms a single ink arc. Glints sink beneath the lid.
    function eye(x0, y0, r, dye, light, kind) {
      const x = cx + x0
      const y = cy + y0 + curve * x0 * s
      const z = depth(x, y) + r
      vertex(x, y, z, dye, light)
      const lidY = cy + 0.108 * y0 + (alien ? 9 : 6) * (1 - (x0 / rx) ** 2)
      move(blink, x, y, z, x, lidY, depth(x, lidY) + (kind ? -10 : 2.4))
    }
    const ink = alien ? 0x101c41 : 0x2c171b
    const rows = close ? 10 : 4
    const dome = (dx, dy) => (alien ? 10 : 6) * max(0, 1 - (dx / rx) ** 2 - (dy / ry) ** 2)
    m.grid(rows, close ? 12 : 5, false, (i, a, u) => {
      const height = (i / (rows - 1)) * 1.992 - 0.996
      const dx = rx * (2 * u - 1) * sqrt(1 - height * height)
      const dy = ry * height
      const edge = (dx / rx) ** 2 + height ** 2
      const hue = edge < 0.77 && height < -0.34 ? (alien ? 0x2263a0 : 0x6b3622) : ink
      eye(dx, dy, 2.1 + dome(dx, dy), hue, 0.93 + 0.12 * height, 0)
    })
    function glint(h, k, r, dye) {
      const n = close ? 6 : 3
      m.grid(n, n, false, (i, a, u) => {
        const v = 1.99 * (i / (n - 1) - 0.5)
        const dx = rx * (h + (2 * u - 1) * r * sqrt(1 - v * v))
        const dy = ry * k + v * r * rx
        eye(dx, dy, 3.5 + dome(dx, dy), dye, 1.85, 1)
      })
    }
    glint(-0.265, 0.4, alien ? 0.26 : 0.304, 0xfff9db)
    if (close) glint(0.368, -0.29, 0.114, alien ? 0x86fff0 : 0xffdb91)

    // Rounded brows with a different weight and angle for each guest.
    if (!alien) {
      const heavy = [0, 2, 4, 5, 6].includes(style)
      m.grid(4, close ? 14 : 4, false, (i, a, u) => {
        const t = (2 * u - 1) * s
        const x = cx + s * t * (heavy ? 20 : 17)
        const high = [28, 30, 22, 29, 34, 24, 25, 28][style]
        const y =
          high -
          6 * t * t +
          [4, -2, 6, 2, -3, 5, 4, -3][style] * t +
          (heavy ? 5.25 : 3.4) * (i / 1.5 - 1) * (0.23 + 0.77 * sin(PI * u) ** 0.32)
        const z = depth(x, y) + 2.9
        vertex(x, y, z, f.brow)
        const highY = y + 6.4 - 2 * t,
          happyY = y + 4 - 4 * t
        move(jaw, x, y, z, x, highY, depth(x, highY) + 3.1)
        move(grin, x, y, z, x, happyY, depth(x, happyY) + 3.1)
      })
    }
    if (close) {
      // Two short blushing dash marks / luminous cheek freckles.
      for (let j = 0; j < (alien ? 3 : 2); j++) {
        const a = alien ? 3.45 : 1.8,
          b = alien ? 3.6 : 5
        m.grid(5, 5, false, (i, angle, u) => {
          const t = (i / 4 - 0.5) * 1.988
          const x = s * ((alien ? 52 : 57) + j * 9) + (2 * u - 1) * a * sqrt(1 - t * t) + s * 1.9 * t
          const y = (alien ? -47 : -39) + j * 1.5 + b * t
          vertex(x, y, depth(x, y) + 1.6, alien ? 0xb2ffe0 : 0xbf5c54, alien ? 1.35 : 0.91)
        })
      }
    }
  }
  // A curved ink smile opens into a dark velvet oval with a warm tongue.
  // The smile morph moves its corners independently of the jaw.
  const half = [32, 28, 26, 31, 30, 34, 27, 30, 27][style]
  const middle = f.alien ? -64 : -65
  m.grid(7, close ? 24 : 7, false, (i, a, u) => {
    const t = 1.997 * (u - 0.5),
      v = i / 3 - 1
    const r = sqrt(1 - t * t)
    // Keep a solid line when closed. The tongue rows only fan out when
    // the jaw opens, so their tint doesn't break up a narrow smile.
    const lip = [-1, -0.94, -0.88, -0.82, -0.1, 0.45, 1][i]
    const x = t * half,
      y = middle + 6 * t * t + lip * (2 + 1.46 * r) * r ** 0.31
    const z = depth(x, y) + 2.5
    const dye = (i === 1 || i === 2) && abs(t) < 0.72 ? 0xf17273 : 0x49182a
    vertex(x, y, z, dye)
    const xx = x * (f.alien ? 0.91 : 1.03)
    const yy = middle + 2 * t * t - 2.5 * r + v * (3.1 + 15 * r) * r ** 0.39
    move(jaw, x, y, z, xx, yy, depth(xx, yy) + 2.6)
    const happyY = y + (6.5 * t * t - 0.5) * r ** 0.05
    move(grin, x, y, z, x * 1.11, happyY, depth(x * 1.11, happyY) + 2.5)
  })
  return morphs
}

// Hair sections follow the skull and roll under at the free edge. Swept
// front locks use a wide, rounded cross-section like moulded vinyl.
function hair(m, f, close) {
  const { style, cut, w, hair: dye } = f
  const cap = cut === 'chef',
    short = cut === 'crop',
    bob = cut === 'bob',
    long = bob || cut === 'bun'
  const wave = cut === 'wave',
    silver = cut === 'silver',
    bowl = cut === 'bowl'
  const lift = wave ? 14 : short ? 1 : bowl ? 11 : 6
  const comb = cut === 'part' || silver ? 0.41 : long ? -0.51 : -0.18
  const rows = close ? 18 : 8
  const offset = short ? 5 : bob ? 14 : 10
  function crown(a, t, puff) {
    const c = cos(a)
    const split = bell((sin(a) - comb) / 0.22) * smooth(0.45, 0.99, c)
    const line =
      -70 +
      88 * smooth(-0.58, 0.14, c) +
      (silver ? 53 : short ? 49 : bowl ? 26 : 39) * smooth(0.19, 0.59, c) +
      11 * split -
      37 * bell((c - 0.29) / 0.12) -
      (long ? 26 : 0) * bell((c - 0.5) / 0.168) +
      3 * sin(6 * a)
    const h = lerp(line, 134 + lift - 0.008, t)
    const v = (h + 110) / (244 + lift)
    const rad = (4 * v * (1 - v)) ** 0.437
    const broad = 1 + 0.009 * cos(16 * a + 4 * t) + 0.012 * cos(9 * a - 3 * t) - 0.018 * split
    const dx = sin(a + comb * 0.09 * sin(PI * t))
    const dz = cos(a + comb * 0.09 * sin(PI * t))
    const curl = (1 - smooth(0, 0.15, t)) * smooth(0.18, 0.45, c)
    const width = (w + offset + 4) * rad * broad + puff - 7 * curl
    return [width * dx, h, (123 + offset) * rad * dz - 8 + dz * puff - curl * 6]
  }
  m.grid(rows, close ? 52 : 22, true, (i, a) => {
    const t = i < 2 ? 0 : (i - 1) / (rows - 2)
    const p = crown(a, t, i === 0 ? -24 : i === 1 ? -4 : 0)
    if (i === 0) p[1] += 4
    m.vertex(...p, dye, (0.87 + 0.11 * cos(a * 14 + 5 * t) + 0.05 * cos(a * 7)) * (i <= 1 ? 0.73 : 1))
  })
  const fringe = (s, data, radius, depth, hue = dye) => {
    const samples = close ? data : data.filter((_, i) => i % 2 === 0 || i === data.length - 1)
    const path = samples.map(([x, y, z, r, h = 1]) => [(s * x * w) / 100, y, z, r * radius, r * depth, h])
    m.tube(path, close ? 10 : 5, hue, [1, 0, 0])
  }
  // Each tuft is tucked into its neighbours at the root, narrowing to
  // a lifted or flattened tip as it falls towards the brow.
  if (wave || bowl) {
    for (let j = -3; j <= 3; j++) {
      const base = j * (bowl ? 23 : 22)
      const waveY = wave ? 9 * sin(3.11 * j + 1.4) : 5 * cos(j * 3)
      const sweep = wave ? 18 : 6
      const z = base * base * 0.005
      fringe(
        1,
        [
          [base * 0.57 - 18, 106, 44 - z, 0.62, 0.72],
          [base * 0.78 - 11, 106, 72 - z, 1.02],
          [base - 3, 91, 88 - z, 1.2, 1.16],
          [base + sweep * 0.18, 66, 103 - z, 0.98, 1.09],
          [base + sweep * 0.48, 49 + waveY, 108 - z, 0.65],
          [base + sweep, 34 + waveY, 102 - z, 0.048, 0.64],
        ],
        bowl ? 17 : 20,
        bowl ? 11 : 15,
      )
    }
    if (wave)
      for (const s of [-1, 1])
        fringe(
          s,
          [
            [15, 100, 8, 0.89],
            [32, 130, 25, 0.96],
            [58, 144, 19, 0.52],
            [73, 150, 22, 0.05],
          ],
          18,
          13,
        )
  } else if (!short && !cap) {
    const dir = comb > 0 ? 1 : -1
    const high = silver ? 22 : 0
    for (const side of [-1, 1]) {
      const wide = side === -1
      for (let j = 0; j < (wide ? 3 : 2); j++) {
        const k = (j - 1) * 14
        const start = 42 * dir
        const end = dir * side
        fringe(
          1,
          [
            [start * 0.7 + k, 110, 30, 0.55, 0.86],
            [start * 0.8 + k, 105, 61, 0.99, 1.14],
            [(wide ? -8 : 59) * dir + k * 0.38, 88 + high * 0.3, wide ? 88 : 64, 1.09, 1.19],
            [(wide ? -42 : 77) * dir + k * 0.56, 65 + high * 0.64 + j * 4, wide ? 97 : 52, 1],
            [(wide ? -72 : 91) * dir + k * 0.4, 39 + high + j * 5, wide ? 83 : 39, 0.69, 0.85],
            [end * 89 + k * 0.45, (long ? 6 : 21) + high, wide ? 54 : 29, 0.32, 0.88],
            [end * 94 + k * 0.32, (long ? -14 : 7) + high, wide ? 52 : 24, 0.08, 0.68],
          ],
          wide ? 22 : 18,
          wide ? 14 : 12,
        )
      }
    }
  }
  for (const s of [-1, 1]) {
    if (!short)
      fringe(
        s,
        [
          [83, 78, 2, 0.87],
          [96, 50, 16, 1],
          [99, 12, 18, 0.86],
          [96, -16, 21, 0.32],
          [95, -23, 23, 0.01],
        ],
        11,
        18,
      )
    if (bob)
      for (let j = 0; j < 4; j++) {
        const a = 0.26 + j * 0.44,
          x = cos(a),
          z = -sin(a)
        fringe(
          s,
          [
            [81 * x, 63, 91 * z, 0.89],
            [99 * x, 19, 112 * z, 1],
            [105 * x, -49, 110 * z, 0.99],
            [102 * x, -94, 102 * z, 0.89],
            [89 * x, -127, 90 * z, 0.51],
            [76 * x, -135, 85 * z, 0.07],
          ],
          33,
          34,
        )
      }
  }
  if (cut === 'bun') {
    lozenge(m, 0, 82, -117, 62, 58, 56, dye, close ? 20 : 8)
    if (close) {
      lozenge(m, 0, 71, -92, 58, 41, 52, 0xb43133, 16)
      for (const s of [-1, 1]) lozenge(m, s * 49, 68, -85, 15, 13, 17, 0xffb65c, 12)
    }
  }
  if (cap) {
    const band = [
      [28, 1.01, 0.45],
      [31, 1.1, 0.98],
      [43, 1.1, 0.96],
      [65, 1, 1],
      [71, 0.95, 0.92],
      [72, 0.91, 0.54],
    ]
    m.grid(band.length, close ? 49 : 24, true, (i, a) => {
      const [y, r, h] = band[i]
      m.vertex(
        (w + 13) * r * sin(a),
        y + sin(a * 3) * 2,
        136 * r * cos(a) - 10,
        [1, 4].includes(i) ? 0xede6d9 : 0x203c64,
        h,
      )
    })
    for (const s of [-1, 1])
      m.tube(
        [
          [s * 9, 54, -128, 18, 11],
          [s * 19, 21, -148, 14, 10],
          [s * 36, -37, -138, 18, 5],
          [s * 61, -79, -117, 14, 4],
        ],
        8,
        0x273754,
      )
  }
  if (silver) {
    const frame = 0x443133
    for (const s of [-1, 1]) {
      const path = []
      const n = close ? 32 : 12
      for (let j = 0; j <= n; j++) {
        const a = (tau * j) / n
        const x = s * (f.spacing + 30 * sin(a)),
          y = -7 + 27 * cos(a)
        path.push([x, y, 116 - 12 * sin(a), 3.1])
      }
      m.tube(path, close ? 7 : 4, frame, [0, 0, 1])
      m.tube(
        [
          [72 * s, -6, 104, 3],
          [88 * s, 0, 86, 3],
          [108 * s, 3, 1, 2.6],
          [109 * s, -9, -9, 2.7],
        ],
        6,
        frame,
      )
    }
    m.tube(
      [
        [-13, 0, 128, 2.9],
        [0, 5, 130, 3],
        [13, 0, 128, 2.9],
      ],
      6,
      frame,
      [0, 1, 0],
    )
  }
}

// A paired radio antenna is part of the head draw. Its flexible tips sway
// with the lean, blink and the delighted closed-eye reaction.
function antenna(m, f, close, morphs) {
  const first = m.p.length
  for (const s of [-1, 1]) {
    m.tube(
      [
        [s * 56, 98, -5, 12],
        [s * 62, 114, -7, 9],
        [s * 71, 135, -4, 7],
        [s * 81, 150, 6, 6],
        [s * 87, 163, 24, 6.5],
        [s * 88, 170, 31, 7],
      ],
      close ? 12 : 7,
      0x38bda1,
    )
    lozenge(m, s * 88, 170, 31, 16, 17, 16, 0xffb747, close ? 16 : 9)
    lozenge(m, s * 85, 175, 41, 8, 8, 8, 0xfffbb0, close ? 10 : 6)
  }
  if (close)
    for (let i = first; i < m.p.length; i += 3) {
      const k = smooth(0.106, 0.169, m.p[i + 1])
      const side = Math.sign(m.p[i])
      morphs[0][i] = 0.014 * k * side
      morphs[0][i + 1] = -0.01 * k
      morphs[0][i + 2] = 0.011 * k
      morphs[2][i] = -0.016 * k * side
      morphs[2][i + 2] = -0.018 * k
    }
}

const cache = new Map()
export function faceModel(style, close, expressions = close) {
  const key = style * 4 + Number(close) * 2 + Number(expressions)
  if (cache.has(key)) return cache.get(key)
  const m = new Surface()
  const f = form(style)
  const morphs = expression(m, f, close)
  head(m, f, close)
  if (f.alien) antenna(m, f, close, morphs)
  else {
    ears(m, f, close)
    hair(m, f, close)
  }
  const g = m.geometry()
  if (expressions) {
    g.morphTargetsRelative = true
    g.morphAttributes.position = morphs.map((delta) => {
      const a = new Float32Array(m.p.length)
      delta.forEach((v, i) => (a[i] = v))
      return new T.BufferAttribute(a, 3)
    })
  }
  cache.set(key, g)
  return g
}

let portrait
export function faceMaterial() {
  return (portrait ??= new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    envMapIntensity: 0.62,
  }))
}
