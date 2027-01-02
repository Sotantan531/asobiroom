// Accessories for the gallery. All dimensions use the same millimetres and
// +Z forward convention as guest-skin.js. Colours are in the character art,
// so a prop needs no extra texture or network request.
import * as T from '../billiards/vendor/three.module.min.js'
import { Surface, bodyModel } from './guest-skin.js'
import { faceModel } from './guest-faces.js'

const { sin, cos, PI } = Math

// The audience uses the same tailoring and fingers as the reaching guests.
// Combine hair, skin and clothes in one draw and attach a selected expression
// from the real face rig. Hands and head keep their individual joints.
export const hipHeight = 215,
  leg = 388,
  sole = 74
function trousers() {
  // The lower half is visible between stools on the boss straight.
  // Blend the sewn panels over the knees while keeping the shoes level.
  const m = new Surface(true)
  for (const side of [-1, 1]) {
    const i = side < 0 ? 39 : 42,
      x = side * 78
    const fabric = [
      // height, radius, depth, light, joint, weight on the next joint
      [-992, 51, 54, 0.53, i + 1, 0],
      [-978, 54, 58, 0.72, i + 1, 0],
      [-897, 50, 51, 0.74, i + 1, 0],
      [-741, 60, 62, 0.76, i + 1, 0],
      [-641, 58, 61, 0.66, i, 0.98],
      [-603, 62, 66, 0.8, i, 0.46],
      [-561, 61, 69, 0.85, i, 0.08],
      [-391, 72, 81, 0.82, i, 0],
      [-272, 77, 90, 0.74, 0, 0.9],
      [-229, 77, 88, 0.55, 0, 0.31],
      [-201, 63, 76, 0.49, 0, 0],
    ]
    m.grid(fabric.length, 8, true, (row, t) => {
      const [y, r, h, light, bone, weight] = fabric[row]
      m.vertex(
        x + r * sin(t),
        y,
        h * cos(t),
        0x29324a,
        light,
        0.002,
        0.997,
        bone,
        bone === i ? i + 1 : i,
        weight,
      )
    })
    const shoe = [
      [-74, 49, 92, 37, 0.44],
      [-68, 55, 98, 37, 0.62],
      [-58, 54, 98, 37, 0.71],
      [-35, 54, 96, 34, 0.83],
      [-21, 49, 75, 21, 0.92],
      [14, 44, 50, 2, 0.47],
    ]
    m.grid(shoe.length, 9, true, (row, t) => {
      const [dy, r, h, offset, light] = shoe[row]
      m.vertex(
        x + r * sin(t),
        dy - hipHeight - leg * 2,
        offset + h * cos(t),
        row <= 1 ? 0x938274 : 0x2b1f1a,
        light,
        0.002,
        0.997,
        i + 2,
      )
    })
  }
  return m.geometry()
}
// Shoulder seams, fingers and eyes need different detail. Group neighbouring
// vertices within a joint, keeping the eyes and smile intact. The distant
// mesh only needs a new index, with all six attribute buffers shared.
function distanceModel(model) {
  const g = new T.BufferGeometry()
  for (const [name, attr] of Object.entries(model.attributes)) g.setAttribute(name, attr)
  const { position: p, skinIndex: joint, color } = model.attributes
  const cells = new Map()
  const remap = new Uint16Array(p.count)
  for (let i = 0; i < p.count; i++) {
    const id = joint.getX(i)
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    if (id === 38 && (y > 0.042 || (z > 0.073 && y > -0.09))) {
      remap[i] = i
      continue
    }
    // Avoid pulling scalp colours through the hair and collar edges.
    const tone = color.getX(i) + color.getY(i) + color.getZ(i)
    const material = tone < 0.19 ? 0 : tone < 0.51 ? 1 : tone < 1.35 ? 2 : 3
    const hand = (id >= 4 && id < 20) || (id >= 22 && id < 38)
    const pitch = id === 38 ? 0.026 : id > 38 ? 0.054 : hand ? 0.017 : 0.032
    const key =
      (((id * 4 + material) * 128 + Math.round(x / pitch)) * 128 + Math.round(y / pitch)) * 128 +
      Math.round(z / pitch)
    if (!cells.has(key)) cells.set(key, i)
    remap[i] = cells.get(key)
  }
  const full = model.index.array
  const coarse = []
  for (let i = 0; i < full.length; i += 3) {
    const a = remap[full[i]],
      b = remap[full[i + 1]],
      c = remap[full[i + 2]]
    if (a !== b && b !== c && a !== c) coarse.push(a, b, c)
  }
  g.setIndex(coarse)
  return g
}
const styles = [],
  distant = []
let pants
export function spectatorModel(style, far = false) {
  if (far) return (distant[style] ??= distanceModel(spectatorModel(style)))
  if (styles[style]) return styles[style]
  pants ??= trousers()
  const shirt = bodyModel(style, false, true)
  const face = faceModel(style, false, true)
  const [jaw, , smile] = face.morphAttributes.position
  const joining = shirt.attributes.position.count + pants.attributes.position.count
  const g = new T.BufferGeometry()
  const count = joining + face.attributes.position.count
  for (const [key, src] of Object.entries(shirt.attributes)) {
    const a = new src.array.constructor(src.itemSize * count)
    a.set(src.array)
    a.set(pants.attributes[key].array, src.array.length)
    if (key === 'skinIndex' || key === 'skinWeight') {
      for (let i = joining; i < count; i++) a[i * 4] = key === 'skinIndex' ? 38 : 1
    } else {
      const start = joining * src.itemSize
      a.set(face.attributes[key].array, start)
      if (key === 'position') {
        const open = [0.7, 0.53, 0.86, 0.48, 0.27, 0.72, 0.8, 0.5][style]
        for (let i = start; i < a.length; i++) {
          a[i] += open * jaw.array[i - start] + (style === 6 ? 0 : 0.76) * smile.array[i - start]
        }
      }
    }
    g.setAttribute(key, new T.BufferAttribute(a, src.itemSize))
  }
  const indices = new Uint16Array(shirt.index.count + pants.index.count + face.index.count)
  indices.set(shirt.index.array)
  indices.set(
    pants.index.array.map((i) => i + shirt.attributes.position.count),
    shirt.index.count,
  )
  indices.set(
    face.index.array.map((i) => i + joining),
    shirt.index.count + pants.index.count,
  )
  g.setIndex(new T.BufferAttribute(indices, 1))
  styles[style] = g
  return g
}

// Extruded rounded rectangle with a rolled lip on both faces.
function casework(m, x, y, z, width, height, radius, profile, colour) {
  const n = 4
  m.grid(profile.length, 4 * n, true, (i, a, u, j) => {
    const [inset, depth, light] = profile[i]
    const corner = Math.floor(j / n)
    const t = ((corner + (j % n) / (n - 1)) * PI) / 2
    const sx = corner === 0 || corner === 3 ? 1 : -1,
      sy = corner < 2 ? 1 : -1
    m.vertex(
      x + (sx * (width / 2 - radius) + (radius - inset) * cos(t)),
      y + (sy * (height / 2 - radius) + (radius - inset) * sin(t)),
      z + depth,
      colour,
      light,
    )
  })
  const start = m.p.length / 3 - profile.length * n * 4
  for (let j = 1; j < n * 4 - 1; j++) {
    const end = start + n * 4 * (profile.length - 1)
    m.indices.push(start, start + j + 1, start + j, end, end + j, end + j + 1)
  }
}

function disk(m, x, y, z, r, colour, light = 1, n = 14) {
  const first = m.p.length / 3
  m.vertex(x, y, z, colour, light)
  for (let j = 0; j < n; j++) {
    const a = (2 * PI * j) / n
    m.vertex(x + r * cos(a), y + r * sin(a), z, colour, light)
    m.indices.push(first, first + 1 + j, first + 1 + ((j + 1) % n))
  }
}

function phone(m) {
  // Cool blue glass, a raised island with twin coated lenses, and a paper
  // shrimp sticker. The LED stays small enough to never resemble a cue.
  casework(
    m,
    0,
    0,
    0,
    180,
    87,
    13,
    [
      [3, -6, 0.9],
      [0.3, -4, 1.2],
      [0, 3, 0.54],
      [2, 6, 0.99],
      [5, 6.4, 1.33],
    ],
    0x9ed7db,
  )
  casework(
    m,
    0,
    0,
    -6,
    175,
    82,
    11,
    [
      [2, -1, 1.7],
      [0, 1, 0.86],
    ],
    0x1a2733,
  )
  casework(
    m,
    0,
    0,
    -7,
    164,
    74,
    7,
    [
      [1, -1, 2.4],
      [0, 0.2, 1.7],
    ],
    0x73e9fd,
  )
  casework(
    m,
    -14,
    12,
    7,
    63,
    43,
    10,
    [
      [0, -1, 0.62],
      [1, 3, 0.94],
      [3, 4.3, 1],
    ],
    0x293c48,
  )
  for (const x of [-31, -7]) {
    disk(m, x, 15, 11.8, 11, 0x93abb4)
    disk(m, x, 15, 12.2, 9, 0x0f1823)
    disk(m, x, 15, 12.6, 5.8, 0x304761)
    disk(m, x - 2, 18, 12.9, 2.2, 0xbdedff, 2.6, 7)
  }
  disk(m, 9, 23, 12, 4.8, 0xe8fcff, 6)
  disk(m, 9, 7, 12, 3.3, 0x101826, 1, 8)
  disk(m, 41, -13, 7, 21, 0x276269)
  disk(m, 41, -13, 7.3, 19, 0xffedd1)
  for (let i = 0; i < 3; i++)
    m.tube(
      [
        [28 + i * 7, -18, 8, 3.2],
        [36 + i * 7, -7, 8, 4.2],
        [39 + i * 7, -5, 8, 2],
      ],
      5,
      0xff6621,
    )
}

function ears(m) {
  // Asymmetric, curved ears on a band, including the warm inner lining.
  const hoop = []
  for (let k = 0; k <= 16; k++) {
    const a = ((k - 8) * PI) / 16
    hoop.push([121 * sin(a), -12 + 163 * cos(a), 8, 7])
  }
  m.tube(hoop, 6, 0x7a402d, [0, 0, 1])
  for (const s of [-1, 1]) {
    const rows = [
      [74, 44, 32, 0],
      [107, 48, 34, 3],
      [156, 36, 27, 18],
      [192, 20, 15, 26],
      [215, 5, 4, 29],
      [217, 1, 1, 29],
    ]
    m.grid(rows.length, 12, true, (i, t) => {
      const [y, r, h, d] = rows[i]
      m.vertex(
        s * (76 + d) + r * sin(t),
        y + s * 3,
        12 + h * cos(t),
        cos(t) > 0.4 && i >= 2 ? 0xffbaae : 0xd56828,
        i === 0 ? 0.65 : 1.3,
      )
    })
    m.tube(
      [
        [s * 91, 117, 44, 16],
        [s * 99, 153, 40, 16],
        [s * 104, 185, 30, 8],
        [s * 106, 197, 25, 1],
      ],
      6,
      0xffc8b6,
      [1, 0, 0],
    )
  }
}

function antenna(m) {
  const band = []
  for (let j = 0; j <= 14; j++) {
    const a = ((j - 7) * PI) / 14
    band.push([121 * sin(a), 159 * cos(a), -4, 7.5, 9])
  }
  m.tube(band, 6, 0x745bb5, [0, 0, 1])
  for (const s of [-1, 1]) {
    m.tube(
      [
        [s * 49, 122, 7, 6],
        [s * 57, 163, 9, 6],
        [s * 79, 190, 18, 6],
        [s * 88, 213, 20, 6],
      ],
      6,
      0x61e3bf,
    )
    m.tube(
      [
        [s * 88, 196, 20, 4],
        [s * 88, 207, 20, 19],
        [s * 88, 220, 20, 21],
        [s * 88, 231, 20, 14],
        [s * 88, 234, 20, 2],
      ],
      10,
      0x67fadf,
    )
    disk(m, s * 88, 215, 42, 8, 0xe3fff8, 2.5, 9)
  }
}

function party(m) {
  // Navy hachimaki and the two tails of a cotton knot.
  m.grid(4, 23, true, (i, t) => {
    const y = 27 + 11 * i + 5 * sin(t * 3)
    m.vertex(124 * sin(t), y, 143 * cos(t) - 8, i === 1 || i === 2 ? 0x174f7c : 0xfffcdf)
  })
  disk(m, 0, 42, 139, 20, 0xfffbdf, 1.4)
  disk(m, 0, 42, 140, 13, 0xc32e33)
  for (const sign of [-1, 1])
    m.tube(
      [
        [111, 49, -22, 17, 13],
        [135, 65, -43, 14, 10],
        [173, 60 + sign * 23, -52, 17, 5],
        [189, 61 + sign * 31, -74, 16, 4],
      ],
      6,
      0x32699a,
      [0, 1, 0],
    )
}

function sale(m) {
  // Bamboo uchiwa with an ochre rim and a big hand-drawn 50%.
  m.tube(
    [
      [0, -125, 0, 6],
      [0, 0, 0, 6],
      [0, 39, 0, 7],
    ],
    7,
    0x7a4d2d,
  )
  const y = 115
  disk(m, 0, y, 2, 98, 0x6e3229, 1, 30)
  disk(m, 0, y, 3, 93, 0xf3b836, 1.2, 30)
  for (let i = 0; i < 13; i++) {
    const t = (i / 12 - 0.5) * PI * 1.32
    m.tube(
      [
        [0, 20, 5, 1.8],
        [87 * sin(t), y + 87 * cos(t), 5, 1.8],
      ],
      4,
      0xffefad,
      [0, 0, 1],
    )
  }
  disk(m, 0, y, 7, 76, 0xffefbd, 1.14, 30)
  function ink(p) {
    m.tube(
      p.map(([x0, y0]) => [x0, y + y0, 9, 5.4]),
      6,
      0x812014,
      [0, 0, 1],
    )
  }
  ink([
    [-24, 29],
    [-51, 29],
    [-55, 3],
    [-38, 5],
    [-26, -3],
    [-26, -21],
    [-38, -29],
    [-55, -26],
  ])
  ink([
    [-9, 19],
    [-9, 27],
    [2, 31],
    [13, 24],
    [13, -19],
    [5, -29],
    [-6, -27],
    [-10, -17],
    [-9, 19],
  ])
  ink([
    [26, -28],
    [53, 23],
  ])
  for (const s of [-1, 1]) {
    disk(m, 41 + s * 11, y - s * 20, 9, 9, 0x812014, 1, 10)
    disk(m, 41 + s * 11, y - s * 20, 10, 3, 0xffe584, 1, 7)
  }
}

const designs = { phone, cats: ears, invasion: antenna, sale, party }
export function souvenir(kind) {
  const m = new Surface()
  if (!Object.hasOwn(designs, kind)) return null
  designs[kind](m)
  return m.geometry()
}

// A small soft reflection on the lamp. Colour falls off to black for
// additive blending. Depth testing lets hands and props occlude it.
export function cameraLight() {
  const m = new Surface()
  m.vertex(0, 0, 0, 0xeaffff, 1.8)
  for (let j = 0; j < 16; j++) {
    const angle = (j * PI) / 8
    const radius = j % 4 === 0 ? 26 : j % 2 === 0 ? 11 : 8
    m.vertex(radius * cos(angle), radius * sin(angle), 0, 0x000000)
    m.indices.push(0, 1 + j, 1 + ((j + 1) % 16))
  }
  return m.geometry()
}
