// The five visitors ride one lacquered festival boat. Measurements match
// the seated guests' millimetre pattern pieces. All insignia on the boat
// and the costumes are geometry, so they remain legible in the victory pan.
import * as T from '../billiards/vendor/three.module.min.js'
import { Surface } from './guest-skin.js'

const { sin, cos, PI } = Math
const gold = 0xffc460,
  ivory = 0xffefd5,
  ink = 0x211523,
  red = 0xcf2419
const silk = {
  sumo: [5, 0x263769, 0xf2ae4e, 'chef', 1.34],
  fighter: [2, 0xc92925, 0xffcd62, 'tee', 1.05],
  chief: [8, 0x441b66, 0x9efce1, 'space', 0.95],
  manager: [6, 0xf6ecd6, 0x273149, 'chef', 1.03],
}
export function livery(kind) {
  const [style, cloth, trim, cut, fullness] = silk[kind]
  return { style, cloth, trim, cut, fullness }
}
const materials = new Map()
function finish(m, metal = false) {
  // Single material per finish, shared by all five headpieces and pennants.
  if (!materials.has(metal))
    materials.set(
      metal,
      new T.MeshStandardMaterial({
        vertexColors: true,
        metalness: metal ? 0.54 : 0.014,
        roughness: metal ? 0.34 : 0.6,
        envMapIntensity: metal ? 1.16 : 0.7,
      }),
    )
  return new T.Mesh(m.geometry(), materials.get(metal))
}

function lathe(m, rows, dye, n = 42, warp) {
  const start = m.p.length / 3
  m.grid(rows.length, n, true, (i, a) => {
    const [y, w, d, z = 0, shade = 1] = rows[i]
    const p = [w * sin(a), y, d * cos(a) + z]
    if (warp && w > 3) warp(p, a, i)
    m.vertex(...p, dye, shade)
  })
  const last = start + n * (rows.length - 1)
  for (let j = 1; j < n - 1; j++) {
    if (rows[0][1] <= 3) m.indices.push(start, start + j + 1, start + j)
    if (rows[rows.length - 1][1] <= 3) m.indices.push(last, last + j, last + j + 1)
  }
}
// Profiles are closed with a return lip or with inset fans. A shallow
// superellipse allows a broad area for the plate and a fine curved prow.
function disc(m, x, y, z, rx, ry, rz, dye, n = 16) {
  const rows = 9,
    first = m.p.length / 3
  m.grid(rows, n, true, (i, a) => {
    const b = 3.09 * (i / (rows - 1) - 0.5)
    m.vertex(x + rx * cos(b) * sin(a), y + ry * sin(b), z + rz * cos(b) * cos(a), dye, 0.85 + 0.21 * sin(b))
  })
  for (let i = 1; i < n - 1; i++) {
    const top = first + n * (rows - 1)
    m.indices.push(first, first + i + 1, first + i, top, top + i, top + i + 1)
  }
}

// Woven cherry blossom crest on the prow, medal and chef's hat.
function crest(m, x, y, z, r, color) {
  for (let j = 0; j < 5; j++) {
    const a = (PI * 2 * j) / 5
    m.grid(9, 10, true, (i, b) => {
      const t = (i + 0.03) / 8.06,
        k = sin(t * PI) ** 0.59
      const radial = r * (0.11 + 0.91 * t),
        width = r * 0.322 * k * sin(b)
      m.vertex(
        x + radial * sin(a) + width * cos(a),
        y + radial * cos(a) - width * sin(a),
        z + r * 0.1 * cos(b) * k,
        color,
        0.91 + cos(b) * 0.14,
      )
    })
  }
  disc(m, x, y, z + 1.1, r * 0.193, r * 0.193, r * 0.13, ivory)
}

export function barge() {
  const m = new Surface(),
    trim = new Surface()
  const sweep = (p, a) => {
    const c = cos(a)
    p[0] *= 1 - 0.18 * c + 0.24 * c * c
    p[2] += 84 * Math.max(c, 0) ** 2
    p[1] += 16 * Math.pow(Math.max(c, 0), 6) + 12 * Math.pow(Math.max(-c, 0), 6)
  }
  lathe(
    m,
    [
      [1, 2, 3],
      [2, 126, 228, 56, 0.55],
      [8, 150, 241, 61, 0.42],
      [15, 161, 262, 66, 0.74],
      [29, 181, 284, 67, 0.62],
      [56, 198, 304, 70, 0.85],
      [73, 210, 316, 68, 1.12],
      [82, 212, 317, 68, 1],
      [87, 206, 312, 68, 0.7],
      [89, 183, 284, 67, 0.56],
      [89, 2, 3],
    ],
    0x681725,
    64,
    sweep,
  )
  lathe(
    m,
    [
      [72, 204, 309, 68],
      [79, 214, 323, 68],
      [87, 215, 322, 68],
      [92, 205, 314, 68],
      [89, 198, 307, 68],
    ],
    ink,
    64,
    sweep,
  )
  for (const y of [43, 70, 88]) {
    const x = y === 43 ? 196 : y === 70 ? 213 : 215
    lathe(
      trim,
      [
        [y - 2, x - 3, x + 105, 69, 0.64],
        [y, x, x + 108, 69],
        [y + 4, x, x + 108, 69],
        [y + 6, x - 4, x + 104, 69],
      ],
      gold,
      64,
      sweep,
    )
  }
  // A round raised serving pedestal forward of the passenger.
  lathe(
    m,
    [
      [76, 104, 104, 345],
      [93, 103, 102, 345],
      [96, 97, 97, 345],
      [106, 98, 98, 345],
      [113, 110, 110, 345],
      [121, 112, 112, 345],
      [125, 109, 109, 345],
      [125, 1, 1, 345],
    ],
    0x2d1824,
  )
  lathe(
    trim,
    [
      [115, 109, 109, 345],
      [117, 113, 113, 345],
      [121, 113, 113, 345],
      [122, 109, 109, 345],
    ],
    gold,
  )
  // Indigo zabuton, with a fine gold seam, under the passenger.
  lathe(
    m,
    [
      [79, 169, 197, 2],
      [90, 181, 201, 2],
      [103, 174, 195, 2],
      [114, 162, 187, 2],
      [120, 1, 1, 2],
    ],
    0x222142,
  )
  lathe(
    trim,
    [
      [95, 177, 198, 2],
      [97, 179, 201, 2],
      [99, 176, 196, 2],
    ],
    gold,
  )
  disc(trim, 0, 61, 477, 40, 38, 8, gold, 22)
  disc(m, 0, 61, 481, 34, 32, 8, 0x20315c, 22)
  crest(trim, 0, 61, 491, 28, gold)
  for (const side of [-1, 1]) {
    const stripe = []
    for (let i = 0; i <= 16; i++) {
      const a = (0.19 + (1.85 * i) / 16) * side,
        c = cos(a)
      stripe.push([
        207 * sin(a) * (1 - 0.18 * c + 0.24 * c * c),
        58 + 8 * sin(6 * a * side),
        70 + 313 * c + 84 * Math.max(c, 0) ** 2,
        2.4,
      ])
    }
    trim.tube(stripe, 6, ivory, [0, 1, 0])
    for (let i = 0; i < 3; i++) {
      const t = (0.31 + i * 0.135) * side,
        c = cos(t)
      disc(
        trim,
        196 * sin(t) * (1 - 0.18 * c + 0.24 * c * c),
        51 + 7 * cos(i),
        70 + 305 * c + 84 * c * c,
        5,
        5,
        5,
        gold,
        9,
      )
    }
  }
  const o = finish(m)
  o.add(finish(trim, true))
  o.name = '宝船'
  return o
}

// The contented tiger squints in two arcs. Hiding the reflective irises
// as the eyelids close keeps tiny flecks of the pupil out of the smile.
export function squint() {
  const m = new Surface()
  for (const side of [-1, 1]) {
    const arc = []
    for (let i = 0; i <= 12; i++) {
      const u = i / 6 - 1
      arc.push([side * (34 + 14 * u), 6 + 6 * (1 - u * u), 83 - 5 * u - 1.5 * u * u, 2.15 - 1.6 * u * u])
    }
    m.tube(arc, 8, ink, [0, 1, 0])
  }
  return finish(m)
}

function hairKnot(m, trim) {
  // A flared fan of combed locks bound into a high oicho topknot.
  lathe(
    m,
    [
      [98, 51, 47, -43],
      [116, 48, 46, -39],
      [139, 31, 33, -31],
      [157, 23, 26, -24],
      [165, 18, 19, -18],
    ],
    0x241c29,
  )
  for (let i = -5; i <= 5; i++) {
    m.tube(
      [
        [i * 2, 150, -32, 6, 10, 0.54],
        [i * 2.9, 170, -21, 9, 12],
        [i * 5.6, 184, -2, 11, 16],
        [i * 9.8, 181, 31, 14, 16],
        [i * 13.2, 170, 62 - 1.1 * i * i, 11, 15],
        [i * 13.4, 163, 66 - 1.1 * i * i, 4, 7],
        [i * 13, 158, 61 - 1.1 * i * i, 1],
      ],
      10,
      i % 2 ? 0x27202e : 0x302538,
    )
  }
  lathe(
    trim,
    [
      [139, 28, 31, -31],
      [144, 31, 32, -31],
      [151, 29, 29, -26],
      [154, 24, 24, -24],
    ],
    gold,
  )
  for (const s of [-1, 1]) {
    m.tube(
      [
        [s * 104, -19, 5, 5, 10],
        [s * 113, 12, 7, 14, 15],
        [s * 105, 52, 18, 17, 16],
        [s * 87, 85, 18, 16, 18],
        [s * 45, 116, -16, 14, 11],
        [s * 29, 136, -31, 5, 6],
      ],
      10,
      0x251e29,
    )
    // Broad sloping eyebrows under the swept hairline.
    m.tube(
      [
        [s * 16, 18, 108, 2, 3],
        [s * 25, 20, 107, 6, 4],
        [s * 43, 28, 102, 8, 4],
        [s * 61, 32, 93, 5, 3],
        [s * 70, 30, 84, 1, 1],
      ],
      9,
      ink,
      [0, 1, 0],
    )
  }
}
function band(m, trim) {
  const wrap = (p, a) => {
    p[1] += 3 * sin(2 * a + 0.34)
  }
  lathe(
    m,
    [
      [39, 108, 124, -8],
      [42, 120, 147, -8],
      [57, 119, 145, -8],
      [71, 112, 136, -8],
      [76, 107, 125, -8],
      [75, 95, 112, -7],
    ],
    red,
    48,
    wrap,
  )
  lathe(
    trim,
    [
      [44, 119, 147, -8],
      [46, 121, 148, -8],
      [50, 121, 148, -8],
      [51, 119, 147, -8],
    ],
    gold,
    48,
    wrap,
  )
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      m.tube(
        [
          [s * (29 + j * 13), 55, 137 - 4 * j, 1.6],
          [s * (33 + j * 13), 61, 134 - 4 * j, 2.5],
          [s * (38 + j * 13), 68, 131 - 5 * j, 1.7],
        ],
        6,
        ivory,
      )
    }
  }
  disc(trim, 0, 57, 141, 20, 20, 5, gold)
  disc(m, 0, 57, 145, 16, 16, 4, ivory)
  disc(m, 0, 57, 149, 11, 11, 3, red)
  // Knotted fabric streaming out of the headband, offset from the eyes.
  for (let j = 0; j < 2; j++) {
    m.tube(
      [
        [-92, 56, -61, 14, 10],
        [-132, 55, -83, 16, 5],
        [-154, 74 - 27 * j, -92, 19, 5],
        [-197, 64 - 49 * j, -109, 15, 4],
        [-212, 82 - 77 * j, -120, 7, 3],
      ],
      9,
      red,
      [0, 1, 0],
    )
  }
}
function crown(m, trim) {
  const spikes = (p, a, i) => {
    p[1] += (i < 3 || i > 7 ? 0 : i === 3 || i === 7 ? 8 : 50) * (0.5 + 0.5 * cos(7 * a)) ** 1.8
  }
  lathe(
    trim,
    [
      [93, 62, 59],
      [95, 68, 65],
      [103, 69, 67],
      [109, 70, 68],
      [118, 79, 74],
      [121, 78, 78],
      [120, 71, 73],
      [108, 61, 60],
      [95, 58, 57],
    ],
    gold,
    84,
    spikes,
  )
  for (let j = 0; j < 7; j++) {
    const a = (2 * PI * j) / 7,
      x = sin(a),
      z = cos(a)
    disc(trim, 76 * x, 168, 76 * z, 6, 6, 6, ivory, 10)
    disc(m, 69 * x, 117, 70 * z, 12, 13, 11, j % 2 ? 0x9336d5 : 0x007e87, 10)
    disc(m, 71 * x - 2, 121, 78 * z, 3, 4, 3, ivory, 8)
  }
}
function toque(m, trim) {
  lathe(
    m,
    [
      [47, 100, 133, -9],
      [56, 115, 140, -9],
      [81, 115, 136, -9],
      [104, 119, 135, -7],
      [126, 120, 132, -6],
      [139, 116, 130, -5],
      [143, 113, 121, -5],
      [147, 1, 1, -4],
    ],
    ivory,
    58,
    (p, a, i) => {
      p[0] += 2.6 * sin(21 * a) * sin(a)
      p[2] += 2.6 * sin(21 * a) * cos(a)
      p[1] += i < 6 ? 2 * sin(4 * a) : 0
    },
  )
  lathe(
    trim,
    [
      [66, 112, 137, -8],
      [69, 122, 145, -8],
      [75, 122, 145, -8],
      [77, 113, 137, -8],
    ],
    gold,
  )
  disc(m, 0, 100, 129, 27, 27, 4, red)
  crest(trim, 0, 100, 135, 21, ivory)
  for (const s of [-1, 1]) {
    m.tube(
      [
        [s * 2, -46, 96, 2],
        [s * 12, -46, 99, 7],
        [s * 29, -50, 96, 8],
        [s * 41, -49, 91, 5],
        [s * 50, -44, 86, 2],
      ],
      9,
      ink,
      [0, 1, 0],
    )
  }
}

export function regalia(kind) {
  const m = new Surface(),
    trim = new Surface()
  ;({ sumo: hairKnot, fighter: band, chief: crown, manager: toque })[kind](m, trim)
  const o = finish(m)
  o.add(finish(trim, true))
  return o
}

export function decoration(kind) {
  const m = new Surface(),
    gilt = new Surface()
  const champion = kind === 'fighter',
    thick = kind === 'sumo'
  if (champion || thick) {
    const depth = thick ? 181 : 121
    for (const s of [-1, 1]) {
      m.tube(
        [
          [s * 43, 298, 58, 14, 4],
          [s * 76, 281, thick ? 129 : 101, 17, 5],
          [s * 65, 243, depth - 4, 16, 4],
          [s * 37, 206, depth + 12, 16, 4],
          [s * 12, 185, depth + 18, 11, 4],
        ],
        9,
        champion ? 0x202b53 : ivory,
      )
      gilt.tube(
        [
          [s * 62, 272, thick ? 139 : 102, 3],
          [s * 74, 244, depth, 3],
          [s * 45, 207, depth + 11, 3],
          [s * 16, 185, depth + 22, 2],
        ],
        7,
        gold,
      )
    }
    disc(gilt, 0, 164, depth + 23, 42, 42, 9, gold, 30)
    disc(m, 0, 164, depth + 30, 35, 35, 7, champion ? 0x184462 : 0x243766, 30)
    crest(gilt, 0, 164, depth + 38, 27, gold)
  } else {
    const chief = kind === 'chief'
    for (const s of [-1, 1]) {
      gilt.tube(
        [
          [s * 75, 282, 94, 5, 4],
          [s * 66, 262, 110, 6, 4],
          [s * 55, 217, 131, 5, 4],
          [s * 22, 152, 146, 4, 4],
          [0, 118, 144, 3, 3],
        ],
        9,
        gold,
      )
    }
    disc(m, 0, 165, 150, chief ? 30 : 26, 32, 5, chief ? 0x59ffe4 : red)
    crest(gilt, 0, 165, 156, 22, chief ? 0x464add : ivory)
  }
  const o = finish(m)
  o.position.y = 0.078
  o.add(finish(gilt, true))
  return o
}
