// Original fictional albedo atlas, projected onto the front of the sculpt.
// Hair, ears, accessories, socket depths and the moving lips are geometry.
import * as T from '../billiards/vendor/three.module.min.js'
import { Surface, cast, smooth } from './guest-skin.js'

const { abs, cos, sin, PI, min, max } = Math
const bell = (t) => Math.exp(-t * t)
const faces = [
  // Centre x, eyes y, nose y, lip line y, chin y, eye spacing / 2 in pixels.
  // Head width, hairline in mm, hair colour.
  [226, 197, 280, 319, 405, 56, 1, 67, 0x251e1a],
  [668, 203, 289, 325, 405, 55, 0.96, 67, 0x38251c],
  [1112, 196, 280, 329, 413, 59, 1.04, 67, 0x2b2626],
  [1557, 204, 279, 314, 401, 55, 1.06, 62, 0x211815],
  [225, 626, 707, 750, 844, 56, 1.04, 75, 0x9e9a91],
  [667, 622, 696, 735, 845, 60, 1.14, 71, 0x211b1b],
  [1111, 641, 728, 773, 849, 57, 0.96, 68, 0x2d211d],
  [1558, 646, 732, 764, 844, 54, 0.96, 64, 0x2c211f],
]
// Eye-line is zero. Rows trace chin, lower lip, mouth, nose, eyes and vault.
// Each row is y, half-width, front depth, rear depth, underside rise.
const skull = [
  [-110, 13, 76, 49, 4],
  [-108, 26, 83, 31, 5],
  [-103, 36, 87, 11, 8],
  [-96, 47, 88, -15, 10],
  [-87, 55, 89, -32, 12],
  [-80, 60, 89, -41, 14],
  [-74, 63, 89, -47, 16],
  [-69, 64, 90, -51, 17],
  [-65, 65, 90, -55, 18],
  [-64.35, 65.1, 90, -55.4, 18],
  [-64, 65.2, 90, -55.8, 18],
  [-63.65, 65.3, 90, -56.2, 18],
  [-63, 65.5, 90, -57, 18],
  [-60, 66, 91, -60, 18],
  [-56, 66, 91, -64, 18],
  [-50, 68, 91, -71, 18],
  [-45, 70, 91, -77, 17],
  [-42, 71, 90, -80, 15],
  [-39, 72, 90, -83, 13],
  [-35, 73, 90, -86, 11],
  [-30, 74, 89, -90, 9],
  [-24, 75, 89, -94, 7],
  [-18, 76, 88, -97, 5],
  [-13, 76, 87, -100, 3],
  [-9, 76, 86, -102, 2],
  [-6, 76, 86, -103, 1],
  [-3, 76, 86, -104, 0],
  [0, 76, 86, -105, 0],
  [3, 76, 86, -106, 0],
  [6, 76, 87, -107, 0],
  [9, 76, 88, -108, 0],
  [13, 76, 89, -109, 0],
  [19, 77, 90, -110, 0],
  [26, 78, 91, -111, 0],
  [34, 79, 91, -112, 0],
  [47, 79, 89, -111, 0],
  [61, 77, 85, -107, 0],
  [76, 72, 77, -101, 0],
  [90, 61, 64, -88, 0],
  [103, 43, 47, -68, 0],
  [111, 25, 26, -48, 0],
  [116, 4, -4, -18, 0],
]
const reduced = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 27, 30, 32, 35, 37, 39, 41].map((i) => skull[i])
const lerp = T.MathUtils.lerp

function sculpt(m, style, detail, jaw, blink, grin, weights) {
  const skin = new T.Color(cast[style][2]),
    hair = new T.Color(faces[style][8])
  const [cx, eye, nose, lips, chin, sep, width] = faces[style]
  const profile = detail ? skull : reduced
  m.grid(profile.length, detail ? 62 : 24, true, (i, a) => {
    const [level, rx, front, rear, rise] = profile[i]
    const theta = a - 0.62 * sin(a),
      c = cos(theta),
      s = sin(theta)
    const bottom = level < -56 ? min(1, (-level - 56) / 36) : 0
    const x = rx * s * width * (1 + bottom * (style === 5 ? 0.14 : style === 3 ? 0.11 : 0)),
      u = abs(x)
    const f = smooth(0.06, 0.59, c),
      smile = style === 2 ? 0.8 : 3
    const corner = smile * min(1, (u / 28) ** 2) * bell((level + 64) / 13)
    const y = level + rise * (1 - c) * 0.51 + corner * f
    const brow = 4 * bell((u - 29) / 20) * bell((level - 16) / 8)
    const socket = bell((u - 31) / 15)
    const eyes = socket * (-5 * bell(level / 12) + 3 * bell(level / 5))
    const cheek = 6 * bell((u - 39) / 20) * bell((level + 24) / 19)
    const widthNose = style === 5 ? 14 : 11
    const ridge =
      bell(x / widthNose) * ((style === 3 ? 7 : 10.5) * bell((level + 19) / 28) + 10.5 * bell((level + 35) / 9))
    const alar = 8 * bell((u - 12) / 6) * bell((level + 37) / 6)
    const tip = 2.5 * bell(x / 6) * bell((level + 41) / 5)
    const mouth =
      bell(x / 22) *
      (3.5 * bell((level + 60) / 4) + 4 * bell((level + 69) / 4) - 1.2 * bell((level + 64) / 1.5))
    const z =
      lerp(rear, front, (1 + c) * 0.5) +
      s * s * max(c, 0) * 20 +
      f * (brow + eyes + cheek + ridge + alar + tip + mouth)
    const faceY =
      y < -64
        ? lerp(lips, chin, min(1, (-y - 64) / 49))
        : y < -41
          ? lerp(lips, nose, (y + 64) / 23)
          : y < 0
            ? lerp(nose, eye, (y + 41) / 41)
            : eye - 1.89 * y
    const faceX = Math.sign(s) * min(rx * width, c < 0 ? 66 * width : u <= 50 ? u : 50 + (u - 50) * 0.72)
    const uvY = Math.max(style < 4 ? 8 : 452, faceY)
    const cap = 42 + 0.56 * min(68, uvY - (style < 4 ? 8 : 452))
    const uvX = cx + (T.MathUtils.clamp(faceX, -cap, cap) * (sep / 31)) / width
    // Keep one closed row between the lips. It expands into the dark interior
    // as the jaw opens. The surrounding cheek and chin follow the mandible.
    const split = 1 - smooth(18, 28, u)
    const opening = split * f * smooth(-65, -64.3, level) * (1 - smooth(-63.7, -63, level))
    const shade = (1 - 0.94 * opening) * (0.82 + 0.18 * f) * (0.63 + 0.37 * smooth(-113, -99, y))
    const scalp = smooth(48, 73, y)
    const paint = smooth(0.25 - 0.14 * scalp, 0.68 - 0.2 * scalp, c) * smooth(-110, -99, y)
    m.vertex(x, y, z, 0xfff9ef, shade, uvX / 1774, 1 - uvY / 887)
    weights.push(paint, shade)
    const j = m.colors.length - 3
    m.colors[j] = lerp(skin.r, hair.r, scalp) * shade
    m.colors[j + 1] = lerp(skin.g, hair.g, scalp) * shade
    m.colors[j + 2] = lerp(skin.b, hair.b, scalp) * shade
    const mandible = lerp(smooth(-80, -46, level), smooth(-65, -63, level), split)
    const pull = f * (1 - smooth(12, 58, u)) * (1 - smooth(-68, -41, level))
    const delta = lerp(-14, 5, mandible) * pull
    jaw.push(0.000028 * x * pull, delta * 0.001, -0.01 * opening - 0.002 * pull)
    const eyelid = f * (1 - smooth(10, 18, abs(u - 31))) * (1 - smooth(6, 14, abs(level)))
    blink.push(0, -0.00094 * (level + 1) * eyelid, 0.001 * eyelid)
    // A closed-mouth smile lifts the corners, cheeks and inner brows. Move
    // the whole commissure, including the dark row between the two lips.
    const cornerLift = smooth(3, 30, u) * bell((u - 28) / 21) * bell((level + 63) / 21)
    const cheekLift = bell((u - 36) / 20) * bell((level + 27) / 21)
    const browLift = bell((u - 15) / 17) * bell((level - 18) / 13)
    const squint = (1 - smooth(8, 16, abs(level))) * (1 - smooth(8, 19, abs(u - 31)))
    const smileY =
      (style === 2 ? 7.7 : 4.3) * cornerLift +
      2.2 * cheekLift +
      (style === 2 ? 4.4 : 1.7) * browLift +
      1.1 * squint * bell((u - 31) / 9)
    grin.push(
      Math.sign(x) * (0.0019 * cornerLift + 0.0008 * cheekLift) * f,
      0.001 * smileY * f,
      (0.0018 * cheekLift - 0.0013 * cornerLift) * f,
    )
  })
  if (detail) {
    // The iris texture contracts into a sub-pixel line when blinking.
    // A curved lash follows the same socket vertices and comes forward
    // with the lid. It is tucked under the skin at rest.
    const eyeRow = skull.findIndex(([y]) => y === 0) * 62
    for (const side of [-1, 1]) {
      const socket = []
      for (let j = eyeRow; j < eyeRow + 62; j++) {
        const x = 1000 * side * m.p[j * 3]
        if (x > 11 && x < 51 && m.p[j * 3 + 2] > 0.057) socket.push(j)
      }
      socket.sort((a, b) => m.p[3 * a] - m.p[3 * b])
      m.grid(3, socket.length, false, (row, angle, u, j) => {
        const k = socket[j] * 3,
          w = (0.53 + (style === 1 || style === 7 ? 0.4 : 0.16)) * sin(PI * u) ** 0.56
        const lift = (row - 1) * w * 0.001
        m.vertex(
          1000 * m.p[k],
          1000 * m.p[k + 1] + 0.04 * (row - 1),
          1000 * m.p[k + 2] - 2,
          0x40231c,
          row === 1 ? 0.57 : 0.92,
        )
        jaw.push(0, 0, 0)
        blink.push(0, blink[k + 1] + lift, blink[k + 2] + 0.00278)
        grin.push(grin[k], grin[k + 1], grin[k + 2])
      })
    }
    // A recessed, gently arched row of upper teeth appears on a broad smile.
    m.grid(3, 15, false, (i, a, u) => {
      const x = (u - 0.5) * 37
      m.vertex(x, -66 + i * 1.2, 85.5 - 0.005 * x * x, 0xffedda, 0.71 + i * 0.07)
      jaw.push(0, (i * 1.6 + 2) * 0.001, 0.003)
      blink.push(0, 0, 0)
      grin.push(0, 0.0026 * (x / 18.5) ** 2, -0.002)
    })
  }
}

function ears(m, style, detail) {
  const skin = cast[style][2],
    w = faces[style][6]
  for (const side of [-1, 1]) {
    const rows = [
      [0.04, 1, 0.52],
      [0.44, 2, 0.57],
      [0.65, 5, 0.73],
      [0.82, 7, 0.89],
      [1, 3, 0.95],
      [0.95, -3, 0.76],
      [0.08, -8, 0.56],
    ]
    m.grid(
      rows.length,
      detail ? 16 : 8,
      true,
      (i, a) => {
        const [r, h, t] = rows[i],
          u = sin(a) * r,
          v = cos(a) * r
        m.vertex(
          side * (77 * w + u * 12 + h * 0.72 + v * 4),
          -18 + v * 31,
          1 - u * 15 + h * 0.7 - v * 4,
          skin,
          t,
        )
      },
      side < 0,
    )
    if (detail)
      m.tube(
        [
          [side * (75 * w + 4), -37, 1, 1],
          [side * (75 * w + 8), -23, -1, 2.8],
          [side * (75 * w + 12), -11, -6, 2.4],
          [side * (75 * w + 8), -3, -1, 1],
        ],
        6,
        skin,
        [0, 0, 1],
      )
  }
}

function haircut(m, style, detail) {
  const [, , , , , , width, line, dye] = faces[style]
  const thick = style === 0 || style === 3,
    long = style === 1 || style === 7 || style === 6
  const buzz = style === 5
  const rows = detail ? 18 : 7,
    columns = detail ? 72 : 25
  const comb = long ? -0.44 : style === 2 ? 0.38 : style === 3 ? -0.43 : 0.14
  function crown(a, v, lift = 0) {
    const c = cos(a),
      s = sin(a)
    // Crop in toward the nape and turn sharply up behind the ears.
    const part = bell((s - comb) / 0.16) * smooth(0.01, 0.5, c)
    const edge =
      -62 +
      72 * smooth(-0.55, -0.04, c) +
      (line + 2) * smooth(0.18, 0.89, c) -
      12 * bell((c - 0.24) / 0.14) +
      1.6 * sin(9 * a) +
      2 * cos(4 * a) +
      part * (thick ? 9 : 4)
    const phi = lerp(Math.asin((edge - 8) / 118), PI * 0.5 - 0.002, v)
    const h = 8 + (118 + Number(thick) * 7) * sin(phi)
    const wave = 21 * a - v * 4 + sin(4 * a + v * 6)
    const taper = 1 - smooth(-45, 4, h)
    const radius =
      1 +
      0.006 * sin(wave) +
      0.003 * sin(wave * 2.32) -
      0.012 * part +
      0.028 * Number(thick) +
      0.012 * Number(buzz) -
      0.09 * taper
    const top = cos(phi) * radius
    const sweep = comb * sin(PI * v * 0.79) * 0.35
    const x = (89 * width * top + lift) * sin(a + sweep)
    const y = h + lift * sin(phi) + 1.3 * sin(23 * a) * (1 - v) - 4 * part
    const z = -8 + (123 * top + lift) * cos(a + sweep) + 16 * taper
    return [x, y, z]
  }
  m.grid(rows, columns, false, (i, a, u) => {
    const v = i / (rows - 1),
      p = crown(a, v)
    const inward = (1 - smooth(0, 0.4, v)) * smooth(0.08, 0.59, cos(a))
    const inset = (1 - smooth(0, 0.11, v)) * 5 + inward * 12
    p[0] -= sin(a) * inset
    p[2] -= cos(a) * inset
    const shade = (0.83 + 0.22 * cos(32 * a + v * 11) + 0.09 * sin(45 * a - 3 * v)) * (i === 0 ? 0.63 : 1)
    m.vertex(...p, dye, shade, u * 3.5 + 0.01 * sin(v * 4), 3.2 + v)
  })
  if (!buzz) {
    // Tapered locks, swept with the part instead of radiating from the crown.
    const locks = detail ? (thick ? 45 : 35) : 0
    for (let j = 0; j < locks; j++) {
      const a = (2 * PI * j) / locks,
        side = sin(a) > 0 ? 1 : -1
      if (cos(a) > (style === 0 ? 0.89 : style === 3 ? 0.68 : 0.35)) continue
      const k = sin(73.154 * j + 3.2 * style),
        l = sin(45.278 * j + 0.7 * style)
      const path = []
      const w = detail ? 9 + 4 * k : 12
      const bang = smooth(0.45, 0.91, cos(a)),
        wave = style === 0 ? 1 : style === 3 ? 0.73 : 0.22
      const t0 = 0.76 + 0.14 * k,
        fall = 1 + 2 * l + bang * (thick ? 9 + 7 * k : -1)
      const curl = (v, i) => {
        const part = sin(a) > comb ? 1 : -1
        const angle =
          a +
          side * wave * 0.06 * sin(v * 7 + l) +
          0.017 * l +
          bang * (1 - v) * (0.28 * part * Number(long) + 0.12 * Number(!thick)) +
          (thick ? 0.21 : 0.12) * part * bang * sin(6 * v + 0.2 * k)
        const p = crown(
          angle,
          v,
          0.5 +
            wave * (3 + 3 * k) * sin(PI * v) -
            9 * (1 - smooth(0, 0.28, v)) * smooth(0.25, 0.72, cos(angle)),
        )
        const ends = 1 - smooth(0, 0.32, v)
        p[1] -= fall * ends
        if (long && bang > 0.2) p[0] += side * ends * 7
        p[0] += side * ends * (4 * k - (long ? 3 : 0)) + side * wave * 2 * sin(v * 13 + k)
        p[2] += ends * (cos(a) < 0 ? 3 : wave * (5 + 3 * l) - Number(!thick) * 4)
        const r = [0.12, 0.64, 0.97, 0.94, 0.88, 0.48, 0.24, 0.08][i]
        path.push([...p, r * w, r * (1.3 + 1.5 * wave), 0.81 + 0.18 * sin(j * 37.17 + i * 0.81)])
      }
      ;[t0, t0 * 0.75, t0 * 0.52, t0 * 0.29, t0 * 0.16, 0.055, 0.004, -0.024].forEach(curl)
      const hair = style === 2 && cos(a) < 0.4 && k > 0.1 ? 0x464340 : dye
      m.tube(path, detail ? 5 : 4, hair, [cos(a), 0, -sin(a)], 1, 4 + j * 0.058)
    }
    for (const side of [-1, 1]) {
      // Start inside the crown and taper around the temple and ear.
      m.tube(
        [
          [side * width * 60, 86, 13, 1, 2],
          [side * width * 70, 63, 23, 7, 12],
          [side * width * 75, 44, 19, 8.5, 14],
          [side * width * 78, 25, 19, 9, 15],
          [side * width * 76, 9, 17, 7, 11],
          [side * width * 74, -3, 19, 5, 7],
          [side * width * 73, -18, 22, 1, 3],
        ],
        7,
        dye,
        [1, 0, 0],
        1,
        2,
      )
      if (style === 0 || style === 7)
        for (let i = 0; i < (detail ? 6 : 2); i++) {
          const t = i * 0.14,
            p = side * width,
            wave = sin(i * 7.67 + style + side)
          m.tube(
            [
              [p * (19 + t * 18), 106, 58, 4, 3],
              [p * (39 + 15 * t), 86, 82, 7, 4],
              [p * (58 + t * 10), 58, 76, 6, 4],
              [p * (61 + t * 9), 29, 65 - t * 10, 4, 3],
              [p * (65 + 10 * t + wave * 4), (long ? -17 : 7) + 13 * wave, 58 - t * 12, 2.8, 1.5],
              [p * (57 + 14 * t + wave * 7), (long ? -42 : 3) + 13 * wave, 65 - t * 12, 0.62, 0.4],
            ],
            5,
            dye,
            [1, 0, 0],
            1,
            1.2 + t,
          )
        }
    }
  }
  if (long) {
    const bun = style === 7 ? -40 : 20
    m.tube(
      [
        [0, bun + 20, -82, 37, 29],
        [0, bun + 17, -115, 48, 46],
        [0, bun + 12, -141, 39, 40],
        [0, bun + 7, -158, 4, 6],
      ],
      detail ? 22 : 10,
      dye,
      [1, 0, 0],
      1,
      2,
    )
    if (style === 7) {
      for (let j = -2; j <= 2; j++)
        m.tube(
          [
            [j * 10, -21, -124, 14, 12],
            [j * 10, -66, -122, 18, 14],
            [j * 14, -104, -124, 16, 13],
            [j * 15, -153, -112, 12, 9],
            [j * 18, -172 + j * 4, -116, 1],
          ],
          6,
          dye,
          [1, 0, 0],
          1,
          1 + j * 0.15,
        )
    }
  }
  if (style === 6) {
    const band = [
      [28, 94, 116, 0.55],
      [31, 95, 117, 0.89],
      [65, 93, 106, 0.95],
      [67, 89, 102, 0.7],
    ]
    m.grid(band.length, detail ? 44 : 22, true, (i, a) => {
      const [h, w, r, shade] = band[i]
      m.vertex(sin(a) * w, h + 3 * sin(a * 3), -7 + cos(a) * r, 0x263953, shade)
    })
    for (const s of [-1, 1])
      m.tube(
        [
          [s * 5, 48, -111, 18, 12],
          [s * 16, 29, -139, 15, 8],
          [s * 25, -35, -142, 12, 4],
          [s * 47, -57, -130, 8, 3],
        ],
        6,
        0x263953,
      )
  }
  if (style === 4) {
    const metal = 0x584431
    for (const s of [-1, 1]) {
      const rim = []
      for (let j = 0; j <= 22; j++) {
        const a = (PI * 2 * j) / 22
        rim.push([s * (34 + 25 * sin(a)), 17 * cos(a) - 2, 96 - 9 * sin(a), 1.3])
      }
      m.tube(rim, detail ? 5 : 3, metal, [0, 0, 1])
      m.tube(
        [
          [s * 58, 0, 87, 1.7],
          [s * 68, 1, 84, 2],
          [s * 81, 3, 6, 1.7],
          [s * 82, -6, -9, 1.2],
        ],
        6,
        metal,
      )
    }
    m.tube(
      [
        [-10, 1, 105, 1.6],
        [0, 5, 110, 1.5],
        [10, 1, 105, 1.6],
      ],
      6,
      metal,
      [0, 1, 0],
    )
  }
}

const cache = new Map()
export function faceModel(style, detail) {
  const key = style * 2 + Number(detail)
  if (!cache.has(key)) {
    const m = new Surface(),
      jaw = [],
      blink = [],
      grin = [],
      weights = []
    sculpt(m, style, detail, jaw, blink, grin, weights)
    ears(m, style, detail)
    haircut(m, style, detail)
    const g = m.geometry()
    const normals = g.attributes.normal
    const v = new T.Vector3(),
      w = new T.Vector3()
    if (detail) {
      // Preserve a smooth cheek where the dense lip loops join the jaw.
      for (let j = 0; j < 62; j++) {
        for (let i = 7; i < 14; i++) {
          const k = 62 * i + j,
            blend = smooth(23, 36, abs(m.p[k * 3]) * 1000)
          if (!blend) continue
          v.fromBufferAttribute(normals, 62 * 6 + j)
          w.fromBufferAttribute(normals, 62 * 14 + j)
          v.lerp(w, (i - 6) / 8)
            .lerp(w.fromBufferAttribute(normals, k), 1 - blend)
            .normalize()
          normals.setXYZ(k, v.x, v.y, v.z)
        }
      }
    }
    // Project the original hairline onto the crest and the front sweep.
    // Behind the temples the strands are shaded with their own root UVs.
    const [cx, eye, , , , , width] = faces[style]
    const hairUV = new Float32Array(m.p.length)
    for (let k = 0; k < m.p.length; k += 3) {
      if (m.uv[(2 * k) / 3 + 1] < 1.5) continue
      const x = (1000 * m.p[k]) / width,
        y = 1000 * m.p[k + 1],
        z = 1000 * m.p[k + 2]
      const fringe = style === 3 ? 1.92 : 1.89
      const row = style < 4 ? 8 : 453,
        srcY = max(row, eye - fringe * y)
      const bound = 42 + 0.56 * min(68, srcY - row)
      hairUV[k] = (cx + 1.77 * T.MathUtils.clamp(x, -bound, bound)) / 1774
      hairUV[k + 1] = 1 - srcY / 887
      hairUV[k + 2] = smooth(9, 53, z) * smooth(27, 54, y) * (1 - smooth(78, 95, abs(x)))
    }
    g.setAttribute('hairUV', new T.BufferAttribute(hairUV, 3))
    const painted = new Float32Array((m.p.length * 2) / 3)
    painted.set(weights)
    g.setAttribute('painted', new T.BufferAttribute(painted, 2))
    if (detail) {
      g.morphTargetsRelative = true
      g.morphAttributes.position = [jaw, blink, grin].map((delta) => {
        const buf = new Float32Array(m.p.length)
        buf.set(delta)
        return new T.BufferAttribute(buf, 3)
      })
    }
    cache.set(key, g)
  }
  return cache.get(key)
}

let portrait
export function faceMaterial() {
  if (!portrait) {
    const map = new T.TextureLoader().load(new URL('./guests.webp', import.meta.url).href)
    map.colorSpace = T.SRGBColorSpace
    portrait = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.72, envMapIntensity: 0.72 })
    hairGrain(portrait)
  }
  return portrait
}

// One mipmapped strand tile follows each lock from root to tip. It stays
// in the same head draw as the face, beard stubble and spectacle frames.
function hairGrain(material) {
  const n = 256,
    pixels = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = (PI * 2 * y) / n
      const q = x + 2.7 * sin(3 * r + x * 0.074) + 0.8 * sin(r + x * 0.122)
      const light =
        165 + 37 * cos(2.73 * q) + 29 * cos(1.46 * q) + 23 * sin(0.74 * q + r) + 11 * sin(13 * r + q * 0.14)
      const i = 4 * (x + n * y)
      pixels[i] = pixels[i + 1] = pixels[i + 2] = Math.min(255, light)
      pixels[i + 3] = Math.max(0, Math.min(255, 122 + 74 * sin(2.49 * q + 1.3) + 51 * sin(3.47 * q)))
    }
  const fibre = new T.DataTexture(pixels, n, n)
  fibre.wrapS = fibre.wrapT = T.RepeatWrapping
  fibre.minFilter = T.LinearMipmapLinearFilter
  fibre.magFilter = T.LinearFilter
  fibre.generateMipmaps = fibre.needsUpdate = true
  material.onBeforeCompile = (shader) => {
    shader.uniforms.hairGrain = { value: fibre }
    shader.vertexShader =
      'attribute vec3 hairUV; varying vec3 strandUV; attribute vec2 painted; varying vec2 faceMix;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n faceMix=painted; strandUV=hairUV;',
      )
    shader.fragmentShader =
      'uniform sampler2D hairGrain; varying vec3 strandUV; varying vec2 faceMix;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', '').replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float isHair=step(1.5,vMapUv.y);
      vec3 skin=texture2D(map,vMapUv).rgb*vec3(1.,.95,.86)*faceMix.y;
      vec4 strand=texture2D(hairGrain,vMapUv);
      float taper=smoothstep(2.62,3.0,vMapUv.y)*(1.0-step(3.1,vMapUv.y));
      if(strand.a<taper*.82)discard;
      diffuseColor.rgb=mix(diffuseColor.rgb,skin,faceMix.x);
      diffuseColor.rgb*=mix(vec3(1.),strand.rgb,isHair);
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,strandUV.xy).rgb,strandUV.z);
    `,
      )
  }
}
