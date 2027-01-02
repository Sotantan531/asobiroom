// All tailoring measurements are millimetres, converted to metres in Surface.vertex.
// The right shoulder is at -X in the seated character's own (+Z facing) space.
import * as T from '../billiards/vendor/three.module.min.js'

const { sin, cos, PI, abs } = Math
export const smooth = (a, b, x) => T.MathUtils.smoothstep(x, a, b)
const palette = new Map()
export class Surface {
  p = []
  colors = []
  uv = []
  indices = []
  weights = []
  bones = []
  constructor(skin = false) {
    this.skin = skin
  }
  vertex(x, y, z, dye, light = 1, u = 0.002, v = 0.997, bone = 0, bone2 = 0, amount = 0) {
    let c = palette.get(dye)
    if (!c) palette.set(dye, (c = new T.Color(dye)))
    this.p.push(0.001 * x, 0.001 * y, 0.001 * z)
    this.colors.push(c.r * light, c.g * light, c.b * light)
    this.uv.push(u, v)
    if (this.skin) {
      this.bones.push(bone, bone2, 0, 0)
      this.weights.push(1 - amount, amount, 0, 0)
    }
  }
  // Closed grids share the join so that normals agree on both sides.
  grid(rows, n, closed, sample, flip = false) {
    const start = this.p.length / 3
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < n; j++) {
        const u = j / (closed ? n : n - 1)
        sample(i, u * 2 * PI, u, j)
        if (i && (closed || j < n - 1)) {
          const a = start + (i - 1) * n + j,
            b = start + (i - 1) * n + ((j + 1) % n)
          if (flip) this.indices.push(a, a + n, b, b, a + n, b + n)
          else this.indices.push(a, b, a + n, b, b + n, a + n)
        }
      }
    }
  }
  // Sweep a varying elliptical section, parallel-transporting its long axis.
  tube(path, n, dye, axis = [1, 0, 0], bone = 1, fibre = 0) {
    const x = new T.Vector3(...axis),
      y = new T.Vector3(),
      z = new T.Vector3(),
      p = new T.Vector3()
    this.grid(
      path.length,
      n,
      true,
      (i, a, u, j) => {
        if (j === 0) {
          z.fromArray(path[Math.min(i + 1, path.length - 1)])
            .sub(p.fromArray(path[Math.max(0, i - 1)]))
            .normalize()
          y.crossVectors(z, x).normalize()
          x.crossVectors(y, z)
        }
        const row = path[i]
        p.fromArray(row)
          .addScaledVector(x, sin(a) * row[3])
          .addScaledVector(y, cos(a) * (row[4] ?? row[3]))
        this.vertex(
          p.x,
          p.y,
          p.z,
          dye,
          row[5] ?? 1,
          fibre ? fibre + 0.042 * sin(a) : 0.002,
          fibre ? 2 + i / (path.length - 1) : 0.997,
          bone,
        )
      },
      true,
    )
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.indices)
    if (this.skin) {
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.bones, 4))
      g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.weights, 4))
    }
    g.computeVertexNormals()
    return g
  }
}

// Eight diners and a visitor share the skeletal reference so we can
// swap the level of detail without restarting or resampling an animation.
// Shirt / collar / skin / cut / fullness / seat scale.
export const cast = [
  [0x977962, 0xe2d5c6, 0xcd8868, 'roll', 1, 1.02],
  [0x516760, 0x69776c, 0xdca183, 'rib', 0.9, 0.97],
  [0x243046, 0xd4d8d7, 0xc08161, 'suit', 1.05, 1.03],
  [0x305870, 0xad906c, 0xe0a781, 'stripe', 0.96, 0.82],
  [0x493f3d, 0x766762, 0xc18a65, 'rib', 1, 0.96],
  [0x192636, 0x374053, 0xc68e70, 'tee', 1.25, 1.05],
  [0xe0dbd2, 0x1b3445, 0xd99973, 'chef', 0.95, 0.99],
  [0x963f35, 0xc37054, 0xd49175, 'rib', 0.89, 0.95],
  [0x443478, 0x97fbe6, 0x59e5bb, 'space', 0.95, 0.97],
]
export const visitorStyle = cast.length - 1
export const shoulderX = 169,
  shoulderY = 248,
  upper = 286,
  fore = 244,
  pivotY = -62
export const fingers = [
  // MCP position, proximal, middle and distal lengths, pad radius.
  [28, -1, 80, 37, 23, 18, 9.6],
  [8, 1, 83, 40, 25, 19, 9.7],
  [-12, 0, 79, 38, 23, 18, 9.3],
  [-31, -3, 72, 31, 18, 16, 8.3],
  [20, -7, 34, 41, 34, 30, 12.7], // thumb CMC, MCP, IP
]
// The thumb stands out from the palm even at rest. Bind it in opposition
// so normals across the web are evaluated on an unfolded surface.
export function thumbRest(side) {
  return new T.Quaternion().setFromEuler(new T.Euler(0.2, -side * 0.76, side * 0.68, 'YXZ'))
}
// make-skin.py packs a 32 px plain strip beside 320 px of woven cotton.
const plain = 16 / 352
const clothU = (u) => (32 + 320 * u) / 352
const wrist = upper + fore
const bell = (x) => Math.exp(-x * x)
// Stitch successive contours by index. The webs between fingers, saddle of
// the thumb and forearm share their edges, normals and skin weights.
function join(m, from, to, gap) {
  for (let j = 0; j < from.length; j++) {
    if (gap?.has(j)) continue
    const k = (j + 1) % from.length
    m.indices.push(from[j], to[j], from[k], from[k], to[j], to[k])
  }
}
// Use the lengths and flexion centres of the individual phalanges.
// A flat dorsal tip and soft finger pad define the silhouette. All skin
// samples the same plain texel, including the joints and nail bed.
function digit(m, side, joint, i, skin, detail, base, angle) {
  const [x, y, z, l, b, c, r] = fingers[i],
    d = l + b,
    end = d + c,
    thumb = i === 4,
    baseX = side * (shoulderX - x),
    baseY = shoulderY + y,
    baseZ = wrist + z,
    n = base.length
  let prev = base
  function ring(t, scale) {
    const j = t < l * 0.55 ? 0 : t < l + b * 0.53 ? 1 : 2
    const weight = smooth(-9, 10, t - [0, l, d][j])
    const flush = smooth(l * 0.55, end, t) * (skin === cast[visitorStyle][2] ? 0 : 0.12)
    const pad = thumb ? 1 - smooth(22, 36, t) : 0
    const fullness = 0.18 * bell((t - d - 0.48 * c) / (c * 0.46))
    const row = []
    const count = scale ? n : 1
    for (let k = 0; k < count; k++) {
      const a = angle + (2 * PI * k) / n
      const top = cos(a)
      const pulp = 1 + fullness * Math.max(-top, 0)
      const flat = top > 0 ? smooth(d, d + c * 0.36, t) * top ** 3 * 0.12 : 0
      row.push(m.p.length / 3)
      m.vertex(
        baseX + sin(a) * r * scale,
        baseY + r * scale * (top * pulp - flat) + 6 * pad,
        baseZ + t + 1.8 * pad,
        skin,
        0.78 + 0.08 * top * scale,
        plain,
        0.5,
        j ? joint + j - 1 : joint - 1 - i * 3,
        joint + j,
        weight,
      )
      m.colors[m.colors.length - 3] *= 1 + flush
      m.colors[m.colors.length - 2] *= 1 - 0.4 * flush
      m.colors[m.colors.length - 1] *= 1 - 0.28 * flush
    }
    if (scale) join(m, prev, row)
    else {
      for (let k = 0; k < n; k++) m.indices.push(row[0], prev[(k + 1) % n], prev[k])
    }
    prev = row
  }
  if (thumb) ring(23, 1.29)
  else ring(10, 1.04)
  if (detail) ring(0.72 * l, 1)
  ring(l, 1.04)
  if (detail) ring(l + 5, 0.97)
  if (!m.distant) ring(l + 0.51 * b, 0.91)
  ring(d, 0.9)
  if (detail) ring(d + 0.43 * c, 0.86)
  ring(d + 0.62 * c, 0.82)
  if (detail) ring(d + 0.76 * c, 0.75)
  ring(d + 0.88 * c, 0.63)
  if (!m.distant) ring(end - 1, 0.43)
  ring(end, 0)
}

function hand(m, side, palm, skin, detail, base) {
  // Wrist, heel of the palm, metacarpals and the four finger webs.
  const rows = [
    [-22, 26, 20],
    [-15, 27, 20],
    [-7, 28, 20],
    [1, 29, 20],
    [10, 32, 21],
    [21, 36, 22],
    [32, 39, 22],
    [42, 41, 20],
    [52, 42, 18],
    [60, 42, 16],
    [66, 42, 15],
    [71, 41, 14],
    [76, 40, 12],
    [81, 39, 10],
  ]
  const half = detail ? 6 : m.distant ? 2 : 3,
    n = 8 * half,
    left = side === 1
  const index = (j) => (n + j) % n
  const column = (d) => index((left ? 0 : 4 * half) - side * d)
  const from = detail ? -3 : m.distant ? -1 : -2,
    to = detail ? 8 : m.distant ? 3 : 4
  const gap = new Set()
  for (let j = from; j < to; j++) gap.add(column(j + (left ? 1 : 0)))
  const rings = []
  let prev = base
  for (let i = 0; i < rows.length; i++) {
    const [z, w, h] = rows[i],
      transition = smooth(40, 81, z)
    const ring = []
    for (let j = 0; j < n; j++) {
      // Only the border of this opening joins the thumb. Keep its column
      // numbers intact while omitting the interior vertices.
      if (i > 5 && i < 9 && gap.has(j) && gap.has(index(j - 1))) {
        ring.push(null)
        continue
      }
      const a = (j / n - 0.25) * 2 * PI,
        dx = sin(a),
        dy = cos(a)
      const b = Math.min(j, n - j),
        dorsal = j < 4 * half ? 1 : -1
      const ray = Math.min(3, Math.floor(b / half))
      const finger = left ? ray : 3 - ray
      const [cx, cy, cz, , , , r] = fingers[finger]
      const theta = (b / half - ray) * PI
      const x0 = w * Math.sign(dx) * abs(dx) ** 0.83 - side * 2 * bell((z - 29) / 16)
      const x1 = -side * cx - 10 * cos(theta)
      const x = T.MathUtils.lerp(x0, x1, transition)
      // Keep the volume at the base of the thumb and the arch across the
      // knuckles. Omit the individual tendons and creases.
      const muscle =
        dy < 0
          ? dy * (6 * bell((x + side * 22) / 13) + 4 * bell((x - side * 26) / 12)) * bell((z - 37) / 21)
          : 0
      const adductor = bell((x + side * 33) / 12) * bell((z - 54) / 20)
      const offset = dy * h + muscle - 3.4 * adductor
      const y1 = cy + dorsal * r * 1.13 * sin(theta)
      const web = b > 0 && b < 4 * half && b % half === 0
      if (i === rows.length - 1 && web && j > 4 * half) {
        ring.push(ring[b])
        continue
      }
      ring.push(m.p.length / 3)
      const z1 = cz + 1 - (web ? 3 : 0)
      const baseJoint = z > 60
      m.vertex(
        side * shoulderX + x,
        shoulderY + T.MathUtils.lerp(offset, y1, transition),
        wrist + z + (z1 - 81) * transition,
        skin,
        (0.8 + 0.07 * dy) * (1 - 0.19 * Number(web) * transition),
        plain,
        0.5,
        baseJoint ? palm : palm - 1,
        baseJoint ? palm + 1 + 3 * finger : palm,
        baseJoint ? 0.44 * smooth(60, 81, z) * sin(theta) : smooth(-28, 18, z),
      )
    }
    join(m, prev, ring, i > 5 && i <= 9 ? gap : null)
    prev = ring
    rings.push(ring)
  }
  for (let j = 0; j < 4; j++) {
    const ring = prev.slice(j * half, (j + 1) * half + 1)
    for (let k = 1; k < half; k++) ring.push(prev[n - (j + 1) * half + k])
    const finger = left ? j : 3 - j
    digit(m, side, palm + 1 + 3 * finger, finger, skin, detail, ring, -PI / 2)
  }
  // Walk the thumb opening with mirrored winding on the left hand.
  const saddle = []
  for (let j = from; j < to; j++) saddle.push(rings[5][column(j)])
  for (let i = 5; i < 9; i++) saddle.push(rings[i][column(to)])
  for (let j = to; j > from; j--) saddle.push(rings[9][column(j)])
  for (let i = 9; i > 5; i--) saddle.push(rings[i][column(from)])
  if (left) saddle.splice(1, saddle.length - 1, ...saddle.slice(1).reverse())
  const start = m.p.length
  digit(m, side, palm + 13, 4, skin, detail, saddle, -side * 0.2)
  const q = thumbRest(side),
    v = new T.Vector3()
  const [x, y, z] = fingers[4]
  const origin = new T.Vector3(side * (shoulderX - x), shoulderY + y, wrist + z).multiplyScalar(0.001)
  for (let j = start; j < m.p.length; j += 3) {
    v.fromArray(m.p, j).sub(origin).applyQuaternion(q).add(origin).toArray(m.p, j)
  }
  // Round the thumb web into the palm before posing.
  const seam = saddle.concat(saddle.map((_, j) => start / 3 + j))
  const edges = new Map(seam.map((j) => [j, []]))
  for (let k = m.indices.length - 3; k >= 0; k -= 3) {
    if (m.indices[k] < base[0]) break
    for (let j = 0; j < 3; j++) edges.get(m.indices[k + j])?.push(m.indices[k + ((j + 1) % 3)])
  }
  for (let pass = 0; pass < 4; pass++) {
    const positions = seam.map((j) => {
      const avg = new T.Vector3()
      const neighbors = edges.get(j)
      for (const k of neighbors) avg.add(v.fromArray(m.p, 3 * k))
      return avg.multiplyScalar(1 / neighbors.length).lerp(v.fromArray(m.p, 3 * j), 0.4)
    })
    positions.forEach((p, j) => p.toArray(m.p, 3 * seam[j]))
  }
}

function sleeve(m, side, joint, style, detail) {
  const [cloth, trim, skin, cut, girth] = m.uniform ?? cast[style]
  const short = cut === 'tee' || cut === 'stripe',
    suit = cut === 'suit'
  const rolled = cut === 'roll' || cut === 'chef'
  // Shoulder cap, deltoid, elbow folds, forearm taper, hem and turned-under edge.
  const rows = [
    [-54, 2, 0.72],
    [-47, 25, 0.82],
    [-34, 43, 0.91],
    [-18, 53, 0.96],
    [2, 57, 0.99],
    [31, 60, 0.93],
    [58, 63, 0.94],
    [87, 61, 0.89],
    [94, 63, 1],
    [108, 59, 0.92],
  ]
  if (short) rows.push([121, 61, 1], [129, 61, 0.93], [131, 54, 0.71], [130, 41, 0.46])
  else {
    rows.push(
      [148, 59, 0.95],
      [176, 57, 0.91],
      [202, 59, 0.97],
      [222, 54, 0.8],
      [236, 58, 0.93],
      [251, 59, 1],
      [262, 54, 0.81],
      [268, 58, 0.94],
      [282, 54, 0.87],
      [289, 56, 1],
      [300, 54, 0.92],
      [307, 55, 0.98],
      [315, 52, 0.86],
    )
    if (rolled)
      rows.push(
        [319, 51, 0.61],
        [321, 58, 0.8],
        [329, 60, 1],
        [348, 58, 0.95],
        [354, 52, 0.8],
        [356, 39, 0.52],
      )
    else if (suit)
      rows.push(
        [339, 53, 0.97],
        [373, 51, 0.95],
        [412, 48, 1],
        [458, 43, 0.96],
        [469, 44, 0.99],
        [471, 37, 0.75],
        [472, 37, 1],
        [491, 35, 0.98],
        [493, 25, 0.67],
      )
    else
      rows.push(
        [335, 53, 0.93],
        [368, 52, 0.89],
        [404, 48, 0.99],
        [429, 46, 1],
        [441, 49, 0.93],
        [452, 48, 0.9],
        [462, 40, 0.73],
        [465, 37, 0.96],
        [492, 33, 0.94],
        [494, 24, 0.64],
      )
  }
  const armGrid = (profile, exposed) => {
    const n = exposed ? (detail ? 48 : m.distant ? 16 : 24) : detail ? 22 : m.distant ? 7 : 11
    if (m.distant) {
      profile = profile.filter((row, i) => i === 0 || i % 3 === 1 || i >= profile.length - 2)
    }
    m.grid(
      profile.length,
      n,
      true,
      (i, a, u) => {
        if (exposed) a -= PI * 0.5
        const [z, r, h] = profile[i],
          dy = cos(a),
          dx = sin(a)
        const nearElbow = bell((z - upper) / 68)
        const fold = exposed
          ? 0
          : sin(a * 7 + z * 0.026) * 2 +
            sin(a * 3 - z * 0.014) * 3.2 +
            nearElbow * 4.1 * sin(5 * a + 0.16 * z)
        const size = r * (1 + (girth - 1) * 0.7) * (exposed ? 1.08 : 1) + fold
        const dye = exposed
          ? skin
          : (suit && z > 471) ||
              (rolled && z > 320) ||
              (short && z > 120) ||
              (cut === 'space' && (z > 450 || (z > 363 && z < 408)))
            ? trim
            : cloth
        const cap = z < 78
        m.vertex(
          side * shoulderX + dx * size,
          shoulderY + dy * size * (exposed ? 0.95 : 1.02),
          z + (exposed ? 0 : dy * nearElbow * 11),
          dye,
          (0.83 + 0.13 * dy) * h * (1 - 0.23 * bell((z - 7) / 80)),
          exposed ? plain : clothU(0.04 + 0.92 * u),
          exposed ? 0.5 : z / 129,
          cap ? 1 : joint,
          cap ? joint : joint + 1,
          cap ? 0.62 + 0.38 * smooth(-50, 78, z) : smooth(upper - 54, upper + 54, z),
        )
      },
      true,
    )
    return Array.from({ length: n }, (_, j) => m.p.length / 3 - n + j)
  }
  armGrid(rows, false)
  const bare = [
    [111, 43, 0.49],
    [136, 45, 0.68],
    [160, 45, 0.98],
    [194, 43, 0.97],
    [225, 39, 0.93],
    [252, 37, 0.86],
    [275, 38, 0.91],
    [287, 40, 0.92],
    [296, 39, 0.97],
    [313, 40, 0.98],
    [331, 41, 0.88],
    [349, 40, 0.63],
    [364, 39, 0.88],
    [385, 37, 1],
    [420, 33, 0.97],
    [452, 29, 0.97],
    [476, 26, 0.95],
    [491, 25, 0.98],
    [499, 24, 0.96],
  ]
  const cuff = armGrid(short ? bare : rolled ? bare.slice(10) : bare.slice(15), true)
  hand(m, side, joint + 2, skin, detail, cuff)
}

function clothes(m, style, detail) {
  const [cloth, trim, skin, cut, girth] = m.uniform ?? cast[style],
    n = detail ? 36 : m.distant ? 10 : 16
  const suit = cut === 'suit',
    chef = cut === 'chef',
    roll = cut === 'roll'
  const torso = [
    [-230, 159, 101, 0, 0.6],
    [-187, 153, 104, 0, 0.75],
    [-146, 146, 103, 0, 0.86],
    [-135, 148, 104, 0, 0.89],
    [-128, 148, 106, 1, 0.88],
    [-112, 148, 105, 4, 0.81],
    [-104, 153, 111, 5, 0.94],
    [-84, 150, 107, 9, 0.97],
    [-66, 145, 102, 8, 0.85],
    [-55, 147, 107, 8, 0.92],
    [-20, 147, 107, 8, 0.98],
    [28, 148, 105, 9, 0.97],
    [80, 158, 108, 8, 1],
    [126, 173, 116, 8, 1],
    [157, 182, 117, 7, 0.97],
    [185, 190, 112, 5, 0.93],
    [214, 199, 106, 4, 0.91],
    [243, 211, 95, 0, 0.94],
    [262, 209, 85, 0, 0.98],
    [277, 189, 79, 0, 0.92],
    [288, 152, 71, 0, 0.89],
    [294, 118, 63, 0, 0.84],
    [299, 74, 57, 0, 0.57],
    [295, 52, 48, 0, 0.47],
  ]
  const rib = !(suit || roll)
  if (rib)
    torso.splice(
      21,
      3,
      [294, 119, 69, 0, 0.88],
      [297, 93, 64, 1, 0.81],
      [297, 86, 64, 2, 0.77],
      [300, 86, 66, 3, 0.96],
      [304, 78, 63, 4, 1],
      [307, 70, 61, 5, 0.96],
      [307, 63, 58, 6, 0.87],
      [302, 55, 54, 5, 0.69],
      [297, 48, 50, 4, 0.48],
    )
  const panels = torso
    .map((_, i) => i)
    .filter((i) => !m.distant || i % 3 === 0 || i === torso.length - 1 || i === 23)
  m.grid(panels.length, n, true, (k, a, u) => {
    const i = panels[k]
    const [y, w, h, z, shade] = torso[i],
      cx = sin(a),
      cz = cos(a)
    const neckBand = rib ? smooth(271, 298, y) : 0
    const curve = neckBand * Math.max(0, cz) ** 4
    const fold =
      (1 - 0.81 * neckBand) *
      (3 * sin(9 * a + y * 0.022) + 3 * cos(6 * a - y * 0.014) + 1.7 * sin(22 * a - y * 0.02))
    const dye = (rib && i >= 23) || (cut === 'stripe' && [10, 11, 14, 15].includes(i)) ? trim : cloth
    const shadow =
      1 -
      0.38 * smooth(0.65, 0.91, abs(cx)) * smooth(50, 160, y) -
      0.19 * bell((y - 273) / 46) * Math.max(0, cz)
    const deltoid = 0.28 * smooth(115, 196, abs(cx * w)) * smooth(150, 254, y)
    const waist = (cut === 'space' ? 43 : 18) * bell((y + 12) / 68)
    m.vertex(
      cx * (w * (1 + (girth - 1) * 0.78) + fold),
      y + 3 * cos(5 * a + y * 0.003) - 24 * curve,
      z + cz * (h * girth + fold) + 17 * curve - waist * Math.max(cz, 0),
      dye,
      shade * shadow,
      clothU(0.02 + 0.96 * u),
      y / 158,
      deltoid ? 1 : 0,
      deltoid ? (cx < 0 ? 2 : 20) : 1,
      deltoid || smooth(-151, 52, y),
    )
  })
  const neck = [
    [226, 71, 64, 0, 0.51],
    [263, 63, 58, 0, 0.56],
    [283, 58, 54, 5, 0.62],
    [304, 52, 51, 9, 0.72],
    [334, 49, 49, 19, 0.79],
    [360, 50, 51, 19, 0.62],
    [397, 49, 49, 22, 0.52],
  ]
  const band =
    suit || roll
      ? [
          [285, 79, 85, 7, 0.68],
          [301, 68, 72, 8, 0.75],
          [321, 59, 59, 11, 0.97],
          [324, 57, 57, 11, 1],
          [324, 55, 54, 11, 0.93],
          [320, 50, 49, 12, 0.68],
        ]
      : [
          [283, 88, 83, 4, 0.48],
          [289, 89, 90, 4, 0.82],
          [294, 87, 84, 4, 0.96],
          [302, 75, 73, 4, 0.89],
          [303, 71, 70, 4, 0.92],
          [300, 65, 66, 4, 0.68],
          [295, 52, 52, 4, 0.46],
        ]
  for (const rows of rib ? [neck] : [neck, band])
    m.grid(rows.length, n, true, (i, a, u) => {
      const [y, w, h, z, shade] = rows[i]
      const bend = rows === band ? Math.max(0, cos(a)) ** 3 * (suit || roll ? 14 : chef ? 16 : 22) : 0
      const shadeBack = rows === neck ? 0.83 + 0.17 * cos(a) : 1
      m.vertex(
        sin(a) * w * girth,
        y - bend,
        cos(a) * h * girth + z,
        rows === neck ? skin : trim,
        shade * shadeBack,
        rows === neck ? plain : clothU(0.02 + 0.96 * u),
        y / 90,
        1,
      )
    })
  if (cut === 'space') {
    // The embroidered planet, its sloping orbit and little satellites
    // are stitched to the same chest bone and share the clothing draw.
    const planet = (x, y, z, r, dye) => {
      m.grid(7, detail ? 22 : 12, true, (i, a) => {
        const b = PI * (i / 6 - 0.5) * 0.997
        const dx = r * cos(b) * sin(a),
          dy = r * sin(b)
        m.vertex(
          x + dx,
          y + dy,
          z + 0.27 * dx - 0.18 * dy + 0.33 * r * cos(b) * cos(a),
          dye,
          1 + 0.2 * sin(b),
          0.002,
          0.997,
          1,
        )
      })
    }
    planet(-50, 184, 111, 29, 0xffab38)
    planet(-77, 222, 99, 5, 0xedf9ff)
    planet(-17, 153, 121, 6, 0x8de8fa)
    const orbit = []
    for (let i = 0; i <= 30; i++) {
      const t = (2 * PI * i) / 30,
        x = 45 * cos(t),
        y = 11 * sin(t) + 0.38 * x
      orbit.push([-50 + x, 184 + y, 111 + 0.27 * x - 0.18 * y + 14 * sin(t), 3.35])
    }
    m.tube(orbit, 6, 0xc2fff7)
  }
  if (chef || suit || roll) {
    const lapel = chef ? 0x24354a : suit ? 0x33445b : 0x775c48
    for (const s of [-1, 1]) {
      const rows = [
        [57, 304, 67, 9],
        [68, 286, 81, 19],
        [66, 269, 91, 23],
        [60, 266, 93, 14],
        [68, 259, 97, 25],
        [58, 217, 113, 23],
        [43, 188, 123, 18],
        [28, 148, 134, 14],
        [14, 96, 131, 12],
        [6, 63, 126, 6],
      ]
      m.grid(
        rows.length,
        m.distant ? 3 : 6,
        false,
        (k, a, u) => {
          const [x, y, z, w] = rows[k]
          m.vertex(
            s * (x + (u - 0.5) * w * 2),
            y,
            (z + 4 + 7 * sin(u * PI) - u * 9) * girth,
            lapel,
            0.77 + 0.23 * sin(u * PI),
            clothU(0.02 + 0.96 * u),
            y / 132,
            1,
          )
        },
        s > 0,
      )
      m.grid(
        rows.length,
        m.distant ? 2 : 4,
        false,
        (k, a, u) => {
          const [x, y, z] = rows[k]
          m.vertex(
            s * x * u,
            y,
            (z + 1 - u * 3) * girth,
            trim,
            0.78 + 0.17 * cos(4 * u),
            clothU(0.02 + 0.96 * u),
            y / 130,
            1,
          )
        },
        s > 0,
      )
      if ((suit || roll) && !m.distant) {
        // Folded point collar. Each strip meets the neckband at the back,
        // then folds over the lapel and covers the top corners of the knot.
        const points = [
          [7, 310, 77, 55, 318, 33],
          [6, 307, 81, 62, 304, 61],
          [11, 297, 93, 65, 296, 77],
          [17, 282, 105, 57, 278, 97],
          [29, 261, 116, 44, 263, 109],
          [39, 247, 119, 40, 247, 118],
        ]
        m.grid(
          points.length,
          7,
          false,
          (k, a, u) => {
            const [x0, y0, z0, x1, y1, z1] = points[k]
            m.vertex(
              s * (x0 + (x1 - x0) * u),
              y0 + (y1 - y0) * u,
              (z0 + (z1 - z0) * u + 3 * sin(PI * u)) * girth,
              trim,
              0.68 + 0.25 * sin(0.4 + PI * u * 0.89),
              clothU(0.02 + 0.9 * u),
              k * 0.05,
              1,
            )
          },
          s > 0,
        )
      }
    }
    if (suit) {
      m.tube(
        [
          [0, 307, 86, 8, 5],
          [0, 295, 92, 17, 11],
          [0, 287, 101, 17, 11],
          [0, 270, 112, 9, 9],
          [0, 266, 112, 9, 8],
          [0, 238, 121, 11, 6],
          [0, 163, 143, 15, 6],
          [0, 99, 142, 16, 4],
          [0, 84, 140, 1],
        ],
        9,
        0x792f2a,
      )
    }
    if (roll && !m.distant) {
      const placket = [
        [112, 137],
        [148, 138],
        [188, 127],
        [218, 118],
        [258, 104],
        [287, 91],
        [299, 84],
      ]
      m.grid(placket.length, 5, false, (i, a, u) => {
        const [y, z] = placket[i]
        m.vertex(
          19 * u - 9.5,
          y,
          z + sin(PI * u),
          trim,
          0.77 + 0.12 * sin(PI * u),
          clothU(0.1 + 0.18 * u),
          y / 115,
          1,
        )
      })
      for (const [y, z] of [
        [127, 138],
        [184, 128],
        [240, 111],
        [292, 90],
      ]) {
        m.tube(
          [
            [0, y, z, 4],
            [0, y, z + 1, 4.3],
            [0, y, z + 2, 3.8],
            [0, y, z + 3, 0.2],
          ],
          8,
          0x99795f,
        )
      }
    }
    if (chef)
      m.tube(
        [
          [28, 151, 132, 12, 5],
          [10, 104, 131, 12, 5],
          [-40, 6, 128, 10, 4],
          [-75, -81, 118, 10, 4],
        ],
        6,
        lapel,
        [1, 0, 0],
        0,
      )
  }
  if (m.uniform || m.distant) return
  for (const s of [-1, 1]) {
    // The seat and table conceal most of the lap, including the knee bend.
    m.tube(
      [
        [s * 81, -206, -85, 39],
        [s * 80, -210, -33, 86],
        [s * 78, -217, 88, 89],
        [s * 81, -229, 253, 75],
        [s * 81, -246, 324, 62],
        [s * 82, -311, 355, 55],
        [s * 82, -456, 349, 40],
      ],
      9,
      0x272a32,
      [1, 0, 0],
      0,
    )
  }
}

const wardrobe = new Map()
// The festival barge has a deep, upholstered cockpit. Gather the lower
// panels below the gunwale, keeping the same shoulder and hand skeleton.
export function riderModel(style, uniform, extraArms = false) {
  const m = new Surface(true)
  m.uniform = uniform
  if (!extraArms) {
    clothes(m, style, true)
    for (let i = 0; i < m.p.length; i += 3) {
      const tuck = smooth(0.012, 0.12, -m.p[i + 1])
      m.p[i] *= 1 - 0.29 * tuck
      m.p[i + 2] *= 1 - 0.12 * tuck
      m.p[i + 1] += 0.69 * Math.max(0, -m.p[i + 1] - 0.028)
    }
  }
  sleeve(m, -1, 2, style, true)
  sleeve(m, 1, 20, style, true)
  return m.geometry()
}

export function bodyModel(style, detail, distant = false, restingLeft = false) {
  const key = style * 4 + (distant ? 0 : !detail ? 1 : restingLeft ? 2 : 3)
  if (!wardrobe.has(key)) {
    const m = new Surface(true)
    m.distant = distant
    clothes(m, style, detail)
    sleeve(m, -1, 2, style, detail)
    sleeve(m, 1, 20, style, detail && !restingLeft)
    wardrobe.set(key, m.geometry())
  }
  return wardrobe.get(key)
}

let fabric
export function bodyMaterial() {
  if (fabric) return fabric
  // The smooth skin and woven fabric share an atlas and one draw call.
  const map = new T.TextureLoader().load(new URL('./fabric.webp', import.meta.url).href)
  map.flipY = false
  map.wrapT = T.RepeatWrapping
  fabric = new T.MeshStandardMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: 0.73,
    roughness: 0.72,
    envMapIntensity: 0.62,
  })
  return fabric
}
