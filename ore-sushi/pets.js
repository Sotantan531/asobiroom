// The same measured surface builder as the diners. Dimensions in mm.
// Neutral faces look along +Z. The seat frame is mirrored as a unit.
import * as T from '../billiards/vendor/three.module.min.js'
import { Surface } from './guest-skin.js'
import { rimInSeat, plateHeight } from './motion.js'
import { R, clamp, smooth, track } from './rules.js'

const { PI, sin, cos, abs, max, min, sqrt, exp } = Math
const mix = T.MathUtils.lerp
const cream = 0xfff5df,
  lip = 0x3a1613
const bell = (x, y = 0) => exp(-x * x - y * y)
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const axes = [-1, 1]

function coat(m, x, y, z, color, light = 1, bone = 0, other = 0, blend = 0) {
  m.vertex(
    x,
    y,
    z,
    color,
    light,
    0.5 + x * 0.0037 + z * 0.00172,
    0.078 + (y - 65) * 0.00024 - z * 0.000125,
    bone,
    other,
    blend,
  )
}
function part(parent, m, material) {
  const mesh = new T.Mesh(m.geometry(), material)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
// Revolve a measured outline with separate radii. The tiny end rings are
// embedded in the underlying surface or closed with a fan.
function oval(m, x, y, z, w, h, d, color, columns = 12, rows = 9, warp) {
  const start = m.p.length / 3
  m.grid(rows, columns, true, (i, a) => {
    const t = (i / (rows - 1) - 0.5) * 3.04
    const p = [w * sin(a) * cos(t), h * sin(t), d * cos(a) * cos(t)]
    if (warp) warp(p)
    coat(m, x + p[0], y + p[1], z + p[2], color, 0.91 + 0.09 * sin(t))
  })
  close(m, start, columns, true)
  close(m, start + columns * (rows - 1), columns, false)
}
function close(m, start, n, bottom) {
  for (let j = 1; j < n - 1; j++)
    m.indices.push(start, start + j + (bottom ? 1 : 0), start + j + (bottom ? 0 : 1))
}

// Short guard hairs at the cheek and jaw break the outline. Their
// colour and direction follow the underlying patches of the coat.
function ruff(m, cat) {
  for (const s of axes)
    for (let i = 0; i < 185; i++) {
      const j = i + 14
      const a = 0.68 + 0.99 * ((j * 0.7548777) % 1)
      const y = -37 + 31 * ((j * 0.6180339) % 1)
      const len = 3.5 + 2.4 * sin(j * 13) + smooth((-y - 5) / 20) * 2.75
      const w = 0.98 + cos(j * 28) * 0.38
      const x = (96 + y * 0.028) * sin(a) * s
      const z = (82 + 0.236 * y) * cos(a)
      const u = 0.5 + (s * a) / (2 * PI),
        v = 1 - ((cat ? 336 : 0) + 2 * (92 - y)) / 800
      const start = m.p.length / 3
      for (const sign of [-1, 1])
        m.vertex(x - 2.75 * sin(a) * s, y - w * sign, z - 2 * cos(a), 0xffffff, 0.93, u, v)
      m.vertex(x + s * len * sin(a), y - len * 0.61, z - len * 0.32, 0xffffff, 1.14, u, v)
      m.indices.push(start + (s < 0 ? 1 : 0), start + (s < 0 ? 0 : 1), start + 2)
    }
}

function skull(cat) {
  // Height, cheek, face and occiput radii. The stop below the brow leads
  // into a longer, wedge-shaped muzzle on the shiba.
  const rings = [
    [-67, 13, 48, -26],
    [-64, 33, 55, 12],
    [-57, 61, 62, 42],
    [-48, 79, 67, 59],
    [-39, 91, 72, 69],
    [-31, 95, 76, 77],
    [-22, 96, 77, 81],
    [-14, 97, 79, 84],
    [-6, 96, 81, 87],
    [2, 94, 82, 88],
    [8, 91, 82, 88],
    [15, 89, 82, 88],
    [22, 87, 82, 86],
    [29, 85, 81, 84],
    [36, 83, 79, 81],
    [44, 79, 74, 76],
    [51, 74, 69, 72],
    [59, 66, 61, 65],
    [67, 54, 50, 54],
    [73, 40, 37, 42],
    [78, 24, 22, 26],
    [80, 8, 7, 9],
  ]
  const m = new Surface(),
    n = 77
  m.grid(rings.length, n, false, (i, a, u) => {
    const [y, w, f, b] = rings[i]
    const z0 = -cos(a),
      x = -w * sin(a)
    const front = max(0, z0)
    const muzzle = bell(x / (cat ? 29 : 38), (y + 21) / (cat ? 18 : 26))
    const socket = bell((abs(x) - (cat ? 34 : 38)) / 16, (y - 7) / 12)
    const brow = bell((abs(x) - 38) / 22, (y - 25) / 10)
    const z = z0 * (z0 > 0 ? f : b) + front * (muzzle * (cat ? 13 : 45) - socket * 4 + brow * 4.2)
    const yy = y + smooth((-y - 24) / 43) * 14 * (1 - front)
    m.vertex(
      x,
      yy,
      z,
      0xffffff,
      0.99 - 0.17 * smooth((-y - 34) / 32),
      u,
      1 - ((cat ? 336 : 0) + 2 * (92 - y)) / 800,
    )
  })
  close(m, 0, n - 1, true)
  close(m, (rings.length - 1) * n, n - 1, false)
  ruff(m, cat)
  return m
}

function pinna(cat, s) {
  const m = new Surface(),
    orange = cat ? 0xf69a40 : 0xd7752d
  const rows = [
    [-13, 28, 19, -6],
    [-1, 36, 24, -4],
    [12, 36, 24, -3],
    [23, 32, 22, 1],
    [35, 27, 20, 5],
    [47, 21, 17, 8],
    [59, 15, 13, 9],
    [67, 10, 9, 10],
    [72, 6, 5, 10],
    [74, 2, 2, 10],
  ]
  m.grid(rows.length, 32, true, (i, a) => {
    const [y, w, d, k] = rows[i],
      u = sin(a),
      v = cos(a)
    const rim = smooth((v - 0.38) / 0.44) * smooth((y - 1) / 14) * smooth((71 - y) / 16)
    const inner = (x) =>
      x > 0.72 ? (cat ? 0xf09688 : 0xcf7960) : x > 0.36 ? 0xf6b493 : x > 0.065 ? cream : orange
    const x = u * w + s * (k + (cat ? 0.15 : 0.04) * y)
    const z = d * (v - rim * 1.22) - y * (cat ? 0.1 : 0.018) - s * u * 6
    coat(m, x, y * (cat ? 1.04 : 0.92), z, inner(rim), 1 - 0.21 * rim - 0.25 * smooth((y - 51) / 23))
  })
  close(m, 32 * (rows.length - 1), 32, false)
  // Lines of pale guard hairs along the inner rim.
  for (let i = 0; i < 16; i++) {
    const y = 16 + 2 * i,
      sign = i % 2 ? 1 : -1
    const x = sign * (23 - i * 0.75) + s * (y * 0.14 + (cat ? 0.14 : 0.03) * y)
    const z = 13 - sign * s * 4 - y * (cat ? 0.13 : 0.08)
    m.tube(
      [
        [x, y, z, 0.78],
        [x - 4 * sign, y + 3, z + 1, 0.66],
        [x - (7 + (i % 4)) * sign, y + 9, z - 2, 0.1],
      ],
      4,
      0xffe6b4,
    )
  }
  for (let i = rows.length * 32; i < m.p.length / 3; i++) m.uv[i * 2 + 1] = 0.081
  return m
}

// Each eyelid surrounds a domed, tilted eye. The iris, pupil and reflections
// move with the lid. Both eyes share one batch and one blinking pivot.
function eyes(cat) {
  const m = new Surface()
  for (const s of axes) {
    const cx = s * (cat ? 34 : 38)
    const cz = cat ? 78 : 79
    const rows = [
      [1.21, -5, 0xc16f34],
      [1.12, -1, 0x401c11],
      [1.04, 1, 0x180b09],
      [0.97, 1.6, 0x0d0809],
      [0.89, 2, cat ? 0xbf832f : 0x452314],
      [0.74, 3, cat ? 0xffcc7e : 0x683218],
      [0.66, 3.6, cat ? 0x442616 : 0x301612],
      [0.62, 4, 0x100707],
      [0.3, 4.9, 0x070505],
      [0.03, 5.2, 0x070505],
    ]
    const n = 36,
      first = m.p.length / 3
    m.grid(
      rows.length,
      n,
      true,
      (i, a) => {
        const [r, h, dye] = rows[i]
        const pupil = cat ? smooth((0.88 - r) / 0.26) : 0
        const x = (cat ? 16 : 14.7) * sin(a) * r * (1 - 0.096 * pupil)
        const y = (cat ? 14.6 : 12.7) * cos(a) * r + 0.83 * sin(a) * s * r
        m.vertex(cx + x, y, cz + h - s * x * 0.39, dye, 1 - 0.32 * cos(a))
      },
      true,
    )
    close(m, first + (rows.length - 1) * n, n, true)
    oval(m, cx - 4.5, 4.8, cz + 4.65 + 1.75 * s, 2.5, 2.65, 1.3, 0xfffefa, 9, 6)
    oval(m, cx + 3.8, -3, cz + 5.1 - s * 1.49, 1.08, 1.09, 0.78, 0xffebbd, 8, 5)
  }
  return m
}

function snout(cat, skull) {
  const m = new Surface()
  const z = cat ? 93 : 124
  const pink = 0xe77569,
    charcoal = 0x211615
  for (const s of axes) {
    // Two whisker beds run into the tapered stop.
    oval(
      skull,
      s * (cat ? 15 : 17),
      -24,
      z - (cat ? 20 : 22),
      cat ? 26 : 28,
      cat ? 16.4 : 18,
      cat ? 24 : 26,
      cream,
      20,
      13,
      (p) => {
        p[1] += p[0] * s * 0.1
        p[2] -= p[0] * s * (cat ? 0.18 : 0.35)
      },
    )
    for (let row = 0; row < 3; row++) {
      const a = 18 + row * 2,
        u = -22 - row * 4
      if (cat) {
        for (let t = 0; t < 2; t++)
          oval(m, s * (a + 4 * t), u, z + 3 - (a + 4 * t - 18) * 0.43, 0.86, 0.73, 0.66, 0x9b6745, 6, 5)
      }
      // Curved, tapered whiskers with their roots just under the fur.
      if (cat)
        m.tube(
          [
            [s * a, u, z - 3, 0.64],
            [s * 39, u + 3, z + 3, 0.57],
            [s * 67, u + 7 - row * 4, z + 6, 0.51],
            [s * (cat ? 99 : 79), u + 7 - row * 7, z + 3, 0.37],
            [s * 117, u + 3 - row * 11, z - 4, 0.15],
          ],
          5,
          cat ? 0xffe4b7 : 0x8a6551,
          [0, 1, 0],
        )
    }
    m.tube(
      [
        [0, -31, z + 4, 1.04],
        [s * 4, -35, z + 2, 1.28],
        [s * 10, -37, z - 2, 1.46],
        [s * 16, -37, z - 5, 1.25],
        [s * 22, -35, z - 7, 1.2],
        [s * 28, -31, z - 10, 0.61],
      ],
      7,
      lip,
      [0, 1, 0],
    )
  }
  const width = cat ? 9 : 15
  oval(
    m,
    0,
    cat ? -18 : -15,
    z + 2,
    width,
    cat ? 6 : 10,
    cat ? 6 : 10,
    cat ? pink : charcoal,
    24,
    14,
    (p) => {
      p[0] *= 1 + 0.042 * p[1]
      p[1] += 0.14 * abs(p[0])
      p[2] *= 1 - 0.0011 * p[0] * p[0]
    },
  )
  for (const s of axes) {
    oval(
      m,
      s * width * 0.62,
      cat ? -17 : -14,
      z + (cat ? 6 : 9.6),
      width * 0.26,
      width * 0.19,
      2,
      cat ? 0x9d463b : 0x080504,
      12,
      6,
      (p) => (p[1] += p[0] * s * 0.42),
    )
  }
  m.tube(
    [
      [0, -19, z + (cat ? 6 : 11), 1.2],
      [0, -24, z + 5, 1.1],
      [0, -33, z + 4, 1.35],
    ],
    6,
    lip,
  )
  return m
}
function chin(cat) {
  const m = new Surface()
  const z = cat ? 93 : 124
  oval(m, 0, -42, z - (cat ? 25 : 36), cat ? 34 : 37, 17, cat ? 23 : 34, cream, 24, 14)
  oval(
    m,
    0,
    -37,
    z - 22,
    cat ? 17 : 24,
    cat ? 3 : 5,
    22,
    0x491c16,
    20,
    10,
    (p) => (p[1] += 0.012 * p[0] * p[0]),
  )
  return m
}
function tongue(cat) {
  const m = new Surface()
  oval(m, 0, 0, 0, cat ? 8 : 12, cat ? 9 : 13, cat ? 5 : 8, 0xfa7b79, 20, 11, (p) => {
    p[2] -= p[1] * 0.24 + bell(p[0] / 2) * 1.31
    p[0] *= 1 + 0.016 * p[1]
  })
  return m
}
function chest(parent, cat, material) {
  const m = new Surface(true)
  const rings = [
    [-24, 51, 73, -47],
    [-16, 73, 101, -44],
    [3, 89, 116, -31],
    [32, 97, 123, -20],
    [53, 96, 117, -8],
    [69, 93, 108, 8],
    [87, 87, 96, 28],
    [103, 82, 88, 41],
    [112, 79, 82, 48],
    [122, 76, 78, 55],
    [130, 74, 76, 62],
    [140, 72, 71, 69],
    [152, 67, 68, 73],
    [169, 57, 60, 79],
    [187, 34, 41, 82],
  ]
  const fur = cat ? 0xf29f41 : 0xda7631
  function vertex(x, y, z, color, shade) {
    coat(m, x, y, z, color, shade, 0, 1, smooth((y - 14) / 118))
  }
  m.grid(rings.length, 36, true, (i, a) => {
    const [y, w, d, k] = rings[i]
    const bib = cos(a) > 0.23 + 0.14 * sin(y * 0.063)
    const stripe = cat && cos(a) < -0.38 && i % 3 === 1
    vertex(w * sin(a), y, d * cos(a) + k, bib ? cream : stripe ? 0xc15c17 : fur, 0.76 + 0.24 * smooth(y / 84))
  })
  close(m, 0, 36, true)
  close(m, (rings.length - 1) * 36, 36, false)
  m.grid(6, 36, true, (i, a) => {
    const edge = [-1, 2, 3, 3, 2, -1][i]
    const y = 104 + i * 4
    vertex(
      (82 - i + edge) * sin(a),
      y,
      (88 - 2 * i + edge) * cos(a) + 41 + 3 * i,
      cat ? 0xcf2814 : 0x113658,
      i === 1 || i === 4 ? 1.46 : 1,
    )
  })
  const base = new T.Bone(),
    neck = new T.Bone()
  const body = new T.SkinnedMesh(m.geometry(), material)
  body.add(base, neck)
  body.bind(new T.Skeleton([base, neck]))
  body.frustumCulled = false
  body.castShadow = body.receiveShadow = true
  parent.add(body)
  return { body, neck }
}
// A short striped hook and a shiba's full sickle tail. Both have a
// continuous section and roll from the rump as the weight shifts.
function tail(cat) {
  const m = new Surface()
  const knots = cat
    ? [
        [0, 4, 0, 21],
        [8, 17, 20, 20],
        [16, 33, 38, 17],
        [23, 56, 54, 16],
        [30, 80, 65, 15],
        [36, 106, 69, 14],
        [41, 132, 70, 13],
        [43, 150, 67, 13],
        [46, 168, 59, 14],
        [46, 176, 48, 14],
        [45, 179, 36, 13],
        [44, 177, 27, 12],
        [44, 173, 20, 9],
        [43, 170, 17, 4],
      ]
    : [
        [0, 5, 0, 25],
        [12, 25, 23, 31],
        [23, 46, 45, 35],
        [25, 75, 66, 37],
        [22, 106, 71, 38],
        [17, 132, 62, 38],
        [10, 151, 40, 36],
        [3, 156, 13, 34],
        [0, 145, -12, 29],
        [0, 128, -25, 24],
        [2, 111, -26, 19],
        [3, 97, -15, 14],
        [3, 92, -3, 8],
        [3, 94, 4, 4],
      ]
  const curve = new T.CatmullRomCurve3(
    knots.map((row) => vec(...row)),
    false,
    'catmullrom',
    0.5,
  )
  const path = curve.getPoints((knots.length - 1) * 3).map((p, j) => {
    const i = Math.floor(j / 3)
    return [...p.toArray(), mix(knots[i][3], knots[min(i + 1, knots.length - 1)][3], j / 3 - i)]
  })
  const axis = vec(),
    edge = vec(),
    along = vec(),
    p = vec(),
    n = 24
  m.grid(
    path.length,
    n,
    true,
    (i, a) => {
      const [x, y, z, r] = path[i]
      axis
        .fromArray(path[min(path.length - 1, i + 1)])
        .sub(p.fromArray(path[max(i - 1, 0)]))
        .normalize()
      edge.crossVectors(axis, p.set(1, 0, 0)).normalize()
      along.crossVectors(edge, axis)
      p.set(x, y, z)
        .addScaledVector(along, r * sin(a))
        .addScaledVector(edge, r * cos(a))
      const dye = cat
        ? i >= 30
          ? cream
          : i % 9 < 3
            ? 0xb55915
            : 0xee9a3d
        : i >= 29 || cos(a) < -0.35
          ? cream
          : 0xe58538
      coat(m, p.x, p.y, p.z, dye, 0.8 + 0.2 * smooth((i + 1) / 6))
    },
    true,
  )
  close(m, 0, n, false)
  close(m, n * (path.length - 1), n, true)
  return m
}

function tag(cat) {
  const m = new Surface()
  m.tube(
    [
      [0, 0, 0, 3],
      [0, -7, 1, 2],
      [0, -11, 3, 2],
    ],
    7,
    0xc78628,
  )
  oval(m, 0, -18, 4, cat ? 11 : 13, cat ? 11 : 13, cat ? 11 : 4, 0xffc749, 16, 9)
  if (cat) {
    oval(m, 0, -20, 14, 2.3, 2.4, 1.2, 0x451706)
    m.tube(
      [
        [0, -20, 14, 1],
        [0, -25, 13, 0.9],
        [0, -28, 10, 0.9],
      ],
      6,
      0x451706,
    )
  } else {
    oval(m, 0, -20, 8, 5, 4, 0.75, 0x422306)
    for (let i = 0; i < 4; i++)
      oval(m, (i - 1.5) * 4.2, i === 0 || i === 3 ? -15 : -12, 7.5, 1.4, 1.6, 1, 0x422306, 7, 6)
  }
  return m
}

// Local origin is the centre toe pad at the point of contact. The toes
// face +Z, with the pads towards -Y. They fold over the rim as a unit.
function paw(cat) {
  const m = new Surface(),
    pad = cat ? 0xf89391 : 0x5a3730
  oval(m, 0, 24, -30, 34, 23, 37, cream, 21, 11, (p) => {
    p[0] *= 1 + 0.006 * p[2]
    p[1] -= 0.13 * p[2]
  })
  for (let j = 0; j < 4; j++) {
    const side = j - 1.5,
      x = side * 16.6,
      z = abs(side) < 1 ? -3 : -11
    oval(m, x, 15, z - 4, 11.6, 14.5, 17, cream, 13, 9, (p) => {
      p[0] += p[2] * side * 0.11
      p[1] -= 0.15 * p[2]
    })
    oval(m, x, 2.7, z, 7.5, 2.9, 9.2, pad, 13, 7)
    if (!cat)
      m.tube(
        [
          [x, 11, z + 9, 2.35],
          [x, 10, z + 13, 1.83],
          [x, 8, z + 15, 0.49],
        ],
        6,
        0x644338,
      )
  }
  oval(m, 0, 3.5, -31, 18, 4.1, 14, pad, 17, 9, (p) => {
    p[2] += 4 * cos(p[0] * 0.24)
    p[1] -= 0.08 * p[2]
  })
  return m
}

function leg(parent, material, cat, sole) {
  const m = new Surface(true),
    n = 20
  // Interpolate from shoulder through elbow to carpus. The middle bone
  // carries the bisector of the two segments to keep the joint rounded.
  const outline = [
    [0, 24, 25],
    [0.09, 32, 32],
    [0.22, 38, 38],
    [0.4, 39, 39],
    [0.62, 36, 37],
    [0.79, 33, 33],
    [0.92, 33, 32],
    [1, 35, 35],
    [1.13, 33, 34],
    [1.35, 31, 32],
    [1.52, 28, 30],
    [1.66, 25, 28],
    [1.81, 24, 26],
    [1.92, 24, 26],
    [2, 23, 23],
  ]
  m.grid(outline.length, n, true, (i, a) => {
    const [t, w, d] = outline[i]
    const main = t < 1 ? 0 : 1
    const stripe = cat && (i === 3 || i === 7)
    const color = t > 1.58 + 0.07 * sin(a) ? cream : stripe ? 0xbf641e : cat ? 0xf6a13b : 0xd67930
    coat(m, w * sin(a), t * 145, d * cos(a), color, 0.89 - 0.12 * cos(a), main, main + 1, t - main)
  })
  close(m, 0, n, true)
  close(m, (outline.length - 1) * n, n, false)
  const mesh = new T.SkinnedMesh(m.geometry(), material)
  mesh.name = 'leg'
  const bones = [new T.Bone(), new T.Bone(), new T.Bone()]
  for (const [i, b] of bones.entries()) {
    b.position.y = 0.145 * i
    mesh.add(b)
  }
  mesh.bind(new T.Skeleton(bones))
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh, sole)
  const wrist = vec(),
    bend = vec(),
    side = vec(),
    u = vec(),
    v = vec(),
    k = vec()
  const basis = new T.Matrix4()
  function joint(j, point, axis) {
    const b = bones[j]
    b.position.copy(point)
    b.quaternion.setFromRotationMatrix(basis.makeBasis(side, axis, k.crossVectors(side, axis)))
  }
  return (shoulder, out, forward = false) => {
    const [upper, elbow] = bones
    wrist.set(0, 0.028, -0.047).applyQuaternion(sole.quaternion).add(sole.position)
    const d = u.subVectors(wrist, shoulder).length()
    u.normalize()
    // Fold the elbow outwards and towards the table. The underside of
    // the elbow clears the counter even when the paw comes to rest.
    if (forward) bend.set(out * 0.81, -0.69, -0.54)
    else bend.set(0.76, -0.97, out * 0.67)
    bend.addScaledVector(u, -bend.dot(u)).normalize()
    const arc = min(0.068, sqrt(max(0, 0.139 ** 2 - (d * 0.5) ** 2)), 0.31 * d + 0.006)
    elbow.position.lerpVectors(shoulder, wrist, 0.48).addScaledVector(bend, arc)
    elbow.position.y = max(
      elbow.position.y,
      forward ? 0.143 : 0.084 - 0.035 * smooth((wrist.x - 0.33) / 0.107),
    )
    upper.position.copy(shoulder)
    u.subVectors(elbow.position, shoulder).normalize()
    v.subVectors(wrist, elbow.position).normalize()
    side.crossVectors(u, v)
    if (side.lengthSq() < 0.00001) side.crossVectors(u, bend)
    side.normalize()
    joint(0, shoulder, u)
    joint(1, elbow.position, u.add(v).normalize())
    joint(2, wrist, v)
  }
}

// All approach times come from the same tick as the HUD. A dog's second
// tap travels along the belt, never across the escape route.
export function pawPose(run, e, time, carry, end, y, out) {
  const sec = run.eta(e)
  const caught = run.caught === e,
    cat = e.move === 'cat'
  const retreat = caught ? 0 : smooth((max(0, -sec) + end) / 0.48)
  const notice = smooth((e.warning + 0.22 - sec) / 0.5) * (1 - retreat)
  const wind = e.missed ? 1 : smooth((e.warning - sec) / 0.59)
  const strike = e.missed ? 1 : smooth(1 - sec / (cat ? 0.41 : 0.6))
  const travel = e.missed ? smooth((run.distance - e.d - e.offset + 0.098) / 0.196) : 0
  const lift = 4 * travel * (1 - travel)
  // Both taps follow the rim at every height, just like a single diner.
  const rising = plateHeight(run)
  const d = e.retry ? e.d + e.offset + 0.196 * travel - 0.098 : e.contact
  if (caught) rimInSeat(out, e, mix(run.distance, e.d, carry), mix(e.side * run.x, 0.4, carry) + R, y + 0.017)
  else rimInSeat(out, e, d, max(e.threshold, e.side * run.x) + R, 0.017 + rising + lift * 0.052)
  const raised = wind * (1 - strike),
    extension = wind * (1 - retreat)
  const s = sin(PI * strike)
  out.x = mix(mix(0.381, cat ? 0.169 : 0.155, wind), out.x, strike) + lift * 0.016 - s * (cat ? 0.056 : 0.024)
  out.y = mix(-0.028 + wind * (cat ? 0.169 : 0.146) + 0.032 * sin(PI * wind), out.y, strike) + s * 0.047
  out.z = mix(0.039 + 0.035 * wind + 0.026 * sin(time * 8) * raised, out.z, strike)
  out.x = mix(out.x, 0.381, retreat)
  out.y = mix(out.y, -0.028, retreat) + 0.101 * sin(PI * retreat) * wind
  out.z = mix(out.z, 0.039, retreat)
  const show = (raised + 0.24 * s) * (1 - retreat)
  return { notice, extension, show, lift, retreat }
}

export function createPets(loader = new T.TextureLoader()) {
  const atlas = loader.load(new URL('./coats.webp', import.meta.url).href)
  atlas.colorSpace = T.SRGBColorSpace
  const fur = new T.MeshStandardMaterial({
    map: atlas,
    bumpMap: atlas,
    bumpScale: 0.00074,
    roughness: 0.91,
    vertexColors: true,
  })
  const gloss = (roughness) => new T.MeshStandardMaterial({ vertexColors: true, roughness })
  const wet = gloss(0.16),
    nose = gloss(0.52),
    brass = gloss(0.33)
  brass.metalness = 0.59

  function animal(cat) {
    const root = new T.Group(),
      head = new T.Group()
    root.add(head)
    const { body, neck } = chest(root, cat, fur)
    const brush = part(root, tail(cat), fur)
    brush.name = 'tail'
    const medal = part(neck, tag(cat), brass)
    medal.position.set(0, 0.116, 0.136)
    const skin = skull(cat)
    const detail = part(head, snout(cat, skin), nose)
    part(head, skin, fur)
    const lids = part(head, eyes(cat), wet)
    lids.position.y = 0.007
    const jaw = part(head, chin(cat), fur)
    const tongueTip = part(head, tongue(cat), nose)
    const ears = axes.map((s) => {
      const ear = part(head, pinna(cat, s), fur)
      ear.position.set(s * 0.054, 0.042, -0.001)
      return ear
    })
    const mouth = new T.Object3D()
    mouth.position.set(0, -0.02, 0.067)
    head.add(mouth)
    const paw1 = part(root, paw(cat), fur)
    const paw2 = paw1.clone()
    const lead = leg(root, fur, cat, paw1)
    const brace = leg(root, fur, cat, paw2)
    const shoulder = vec()
    head.scale.setScalar(cat ? 0.963 : 1.035)
    function pose(run, e, time, carry, end, y, far) {
      const caught = run.caught === e
      if (!caught) carry = 0
      const t = caught ? end : 0
      const info = pawPose(run, e, time, caught ? carry : 0, end, y, paw1.position)
      const { notice, extension, show, lift, retreat } = info
      const delight = smooth((t - 1.1) / 0.75),
        hug = smooth((t - 0.88) / 0.67)
      const lean = (extension * 0.74 + notice * 0.26) * (1 - carry)
      const breathe = sin(time * (cat ? 3.7 : 5.5))
      const bob = sin(time * 9)
      const wag = cat ? 0 : sin(time * 15)
      const z = -(e.offset || 0) * 0.38 * lean
      body.position.set(0.474 - 0.03 * lean + 0.108 * carry, -0.004, -0.089 + z - 0.033 * carry)
      brush.position.set(body.position.x + 0.063, 0.019, body.position.z + 0.012)
      brush.rotation.set(
        (cat ? 0.2 : 0.32) + wag * 0.24 + 0.09 * breathe,
        0.4 * lean,
        -0.12 + 0.22 * bob,
        'YXZ',
      )
      neck.position.z = 0.091 * lean
      body.rotation.set(0.03, -1.3 + 0.22 * carry, 0.009 * breathe, 'YXZ')
      medal.rotation.z = lean * 0.28 * bob + wag * 0.18
      head.position.set(
        0.359 - 0.146 * lean + 0.105 * carry,
        0.186 + breathe * 0.004 + 0.032 * lean - 0.017 * lift + 0.016 * delight + 0.008 * wag * delight,
        -0.064 + z + 0.049 * lean - 0.016 * carry,
      )
      const look = (e.missed ? 1 : smooth((0.73 - run.eta(e)) / 0.8)) * notice
      head.rotation.set(
        0.055 + 0.12 * notice + 0.11 * look - 0.204 * delight + 0.018 * wag,
        -0.48 - 0.41 * look - 0.066 * show + 0.24 * delight + 0.065 * breathe,
        (cat ? 0.108 : -0.072) * notice +
          0.065 * bob +
          0.142 * delight * sin(5 * time) +
          0.16 * sin(PI * retreat),
        'YXZ',
      )
      const cry = sin(PI * clamp((e.warning - run.eta(e) - 0.06) / 0.61))
      const happy = sin(PI * clamp((t - 1.43) / 0.74))
      const open = Math.max(cry, happy)
      jaw.position.y = -(cat ? 0.002 : 0.004) * open
      tongueTip.visible = !cat || open > 0.09
      tongueTip.scale.y = cat ? open : 0.65 + 0.45 * open
      tongueTip.position.set(0, -0.036 - (cat ? 0.006 : 0.009) * tongueTip.scale.y, cat ? 0.092 : 0.125)
      const blink = max((1 - notice) * bell((((time + 0.3) % 3.4) - 1.28) / 0.062), bell((t - 2.6) / 0.27))
      lids.scale.y = 1 - 0.93 * blink
      for (let i = 0; i < 2; i++) {
        const ear = ears[i],
          s = axes[i]
        ear.rotation.z = s * (-0.08 + 0.13 * notice - 0.17 * delight + 0.082 * sin(time * 8 + s * 0.75))
        ear.rotation.x = -0.15 + 0.21 * notice + 0.11 * wag
      }
      const turn = smooth((t - 0.72) / 0.62)
      // Flex the carpus to clear the steel guard. Put the pads inboard
      // of the outer lip when the plate rides against the rail.
      const lowered = extension * (1 - clamp(show)) * (1 - hug)
      const rim = R + mix(max(e.threshold, run.x * e.side), 0.4, carry)
      const flex = lowered * smooth((rim - 0.117) / 0.079) * (1 - smooth((rim - 0.245) / 0.063))
      const angle = lowered * e.side * sin(track(mix(run.distance, e.d, carry)).yaw - track(e.d).yaw)
      paw1.rotation.set(
        0.67 * flex - 1.61 * show - 0.32 * lift,
        -PI * 0.5 + angle + 1.31 * show + 0.97 * turn,
        0.11 * show,
        'YXZ',
      )
      paw1.position.x -= 0.004 * lowered - 0.001 * flex
      paw1.position.y += 0.00165 * flex
      paw1.position.z += 0.041 * turn
      paw1.position.x -= 0.015 * turn
      paw2.position.set(
        0.353 + 0.043 * hug,
        -0.0288 + 0.016 * hug + 0.031 * sin(PI * hug),
        -0.162 + 0.084 * hug + z * 0.32,
      )
      paw2.rotation.set(-0.22 * sin(PI * hug), -1.2 + 1.18 * hug, 0.03, 'YXZ')
      const sx = body.position.x - 0.065 - 0.078 * lean
      lead(shoulder.set(sx, 0.099 + 0.028 * lean, body.position.z + 0.068), 1)
      brace(shoulder.set(sx, 0.113, body.position.z - 0.041), -1)
      detail.visible = medal.visible = !far
    }
    paw1.name = 'reach'
    paw2.name = 'rest'
    return {
      root,
      pose,
      mouth,
      paw: paw1,
      other: paw2,
      body,
      // Share materials and the same fur atlas. Keep each animal's rig
      // independent so two simultaneous taps never move the same bones.
      another: () => animal(cat),
      stance: { head, ears, brush, neck, medal, lids, jaw, tongueTip, lead, brace },
    }
  }
  return { cat: animal(true), dog: animal(false) }
}
