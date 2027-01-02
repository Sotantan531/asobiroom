/**
 * Nigiri and gunkan. All sections below are authored in millimetres. Surface
 * writes metres into BufferGeometry, so one unit in the simulation is 1 m.
 * The colour/normal atlases are baked by ops/ore-sushi/make-food-textures.py.
 */
import * as T from '../billiards/vendor/three.module.min.js'
import { paintGlaze, prizeFinish, relief } from './ceramics.js'
import { specialCut, garnish, specialRice } from './delicacies.js'

const TAU = Math.PI * 2
const { sin, cos, abs, exp } = Math
const signedPow = (x, n) => Math.sign(x) * abs(x) ** n
const clamp = (x) => Math.min(1, Math.max(x, 0))
const table = {
  salmon: [0, 0, 256, 512],
  tuna: [256, 0, 256, 512],
  toro: [512, 0, 256, 512],
  shrimp: [768, 0, 256, 512],
  glaze: [0, 512, 512, 512],
  egg: [512, 512, 256, 512],
  roll: [768, 512, 256, 128],
  nori: [768, 640, 256, 256],
  rice: [768, 896, 256, 128],
}

const loader = new T.TextureLoader()
const color = loader.load(new URL('./food-color.webp', import.meta.url).href)
const normal = loader.load(new URL('./food-normal.webp', import.meta.url).href)
color.colorSpace = T.SRGBColorSpace
color.anisotropy = normal.anisotropy = 4
const material = (roughness, strength, options = {}) =>
  new T.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    ...(strength ? { map: color, normalMap: normal, normalScale: new T.Vector2(strength, strength) } : {}),
    ...options,
  })
const crockery = material(0.132, 1.41, { color: 0xbca99d, envMapIntensity: 1.96 })
const grainMaterial = material(0.172, 0, { envMapIntensity: 1.65, emissive: 0x675548 })
const shari = material(0.48, 0.78)
const fish = material(0.138, 0.58, { envMapIntensity: 1.52, color: 0xe8fdff })
const omelette = material(0.42, 0.76)
const seaweed = material(0.37, 0.8)
const roe = material(0.115, 0, { transparent: true, opacity: 0.7, envMapIntensity: 1.8 })
const yolk = material(0.4, 0)

// All finishes share the normal atlas. Relief on the prize dishes stays
// outside the flat area where the contact shadow darkens the glaze.
const finishes = [crockery]
function glaze(index) {
  if (!finishes[index]) {
    const map = new T.CanvasTexture(paintGlaze(index))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    map.repeat.set(2, 2)
    const gloss = [0, 0.19, 0.15, 0.18, 0.21, 0.14][index]
    finishes[index] = material(gloss ?? 0.16, 0.91, { map, envMapIntensity: 1.3, ...prizeFinish(index) })
  }
  return finishes[index]
}
// Core, reflected light and flecks for each type of seasoned rice. Colour
// the individual kernels, keeping a few white grains in every mixture.
const seasonings = [
  null,
  [0xd58e54, 0x501e08, 0xc2632f, 0xf6b574],
  [0x7f4267, 0x24091d, 0x3a163b, 0x98537d],
  [0xbdd36c, 0x253108, 0x306110, 0xe0f5a0],
  [0xffdf77, 0x583e06, 0xf2a10a, 0xffea97],
  [0xef8c9d, 0x50132b, 0xae1948, 0xffabbd],
]
const blends = []
function blend(type, source) {
  if (!blends[type]) {
    const colors = source.instanceColor.clone()
    let body = shari,
      kernels = grainMaterial
    if (type >= 6) {
      body = shari.clone()
      kernels = grainMaterial.clone()
      specialRice(type, body, kernels, colors, source.instanceMatrix, randomSequence(950 + type))
    } else if (type) {
      const [base, light, flecks, tint] = seasonings[type]
      body = shari.clone()
      body.color.set(base)
      kernels = grainMaterial.clone()
      kernels.emissive.set(light)
      const rng = randomSequence(231 + type),
        color = new T.Color(),
        tone = new T.Color()
      for (let i = 0; i < colors.count; i++) {
        const f = rng()
        color.fromBufferAttribute(colors, i)
        if (f > 0.1) color.multiply(tone.set(f < 0.39 ? flecks : tint))
        colors.setXYZ(i, color.r, color.g, color.b)
      }
    }
    blends[type] = { body, kernels, colors }
  }
  return blends[type]
}

function randomSequence(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// A strip joins two adjacent loops. Share normal directions across UV seams
// but leave end caps separate, especially the knife cuts in the rolled egg.
class Surface {
  p = []
  uv = []
  c = []
  indices = []
  seams = []
  vertex([x, y, z, u, v, shade = 1, tint], [x0, y0, w, h]) {
    this.p.push(x / 1000, y / 1000, z / 1000)
    this.uv.push((x0 + 6.5 + clamp(u) * (w - 13)) / 1024, 1 - (y0 + 6.5 + clamp(v) * (h - 13)) / 1024)
    if (tint) this.c.push(tint[0] * shade, tint[1] * shade, tint[2] * shade)
    else this.c.push(shade, shade, shade)
    return this.p.length / 3 - 1
  }
  grid(cols, rows, tile, point, flip = false) {
    const offset = this.p.length / 3
    for (let j = 0; j <= rows; j++) {
      const start = this.p.length / 3
      for (let i = 0; i <= cols; i++) {
        const k = this.vertex(point(i / cols, j / rows, i, j), tile)
        if (i && j) {
          const a = k - cols - 2
          if (flip) this.indices.push(a, a + 1, k, a, k, k - 1)
          else this.indices.push(a, k - 1, k, a, k, a + 1)
        }
      }
      this.seams.push([start, start + cols])
    }
    return [offset, offset + rows * (cols + 1)]
  }
  cap(first, cols, center, tile, flip) {
    const tip = this.vertex(center, tile)
    for (let i = first; i < first + cols; i++) {
      if (flip) this.indices.push(tip, i + 1, i)
      else this.indices.push(tip, i, i + 1)
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    const n = g.getAttribute('normal')
    const a = new T.Vector3(),
      b = new T.Vector3()
    for (const [i, j] of this.seams) {
      a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, j)).normalize()
      n.setXYZ(i, a.x, a.y, a.z)
      n.setXYZ(j, a.x, a.y, a.z)
    }
    return g
  }
  mesh(mat) {
    return new T.Mesh(this.geometry(), mat)
  }
}

// Cubic interpolation of a list of measured cross sections.
function section(points, t, closed = false) {
  const n = points.length
  const x = clamp(t) * (closed ? n : n - 1)
  const i = Math.floor(x),
    f = x - i
  const pick = (k) => points[closed ? (k + n) % n : Math.max(0, Math.min(n - 1, k))]
  const a = pick(i - 1),
    b = pick(i),
    c = pick(i + 1),
    d = pick(i + 2)
  return b.map(
    (v, k) =>
      v +
      0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + f * (3 * (v - c[k]) + d[k] - a[k]))),
  )
}

const distance = (x, z, w, h) => (abs(x / w) ** 2.6 + abs(z / h) ** 2.6) ** (1 / 2.6)
const trim = [
  [1, 1, 1],
  [1, 0.26, 0.22],
  [0.19, 0.44, 0.71],
  [1, 0.46, 0.24],
  [0.63, 0.5, 0.36],
  [0.35, 0.23, 0.26],
]
const wheels = new Map()
function saucer(kind, low, pattern = 0) {
  // Each full-size profile has three shadow footprints. The small plates
  // use one trim colour per obstacle; the six standard glazes share a form.
  const footprint = kind === 2 || kind === 4 ? kind : 0
  const key = low ? 'small:' + kind : (pattern < 6 ? 0 : pattern) + ':' + footprint
  if (wheels.has(key)) return wheels.get(key)
  // A shallow turned dish, with a recessed underside, foot and rounded lip.
  const profile = low
    ? [
        [14, 8, 1],
        [29, 8, 1],
        [46, 8.1, 1],
        [57, 8.9, 1],
        [73, 13, 1],
        [79, 15.6, 1],
        [82, 16.8, 1],
        [85, 16, 1],
        [84, 13, 0.87],
        [71, 8, 0.75],
        [49, 3, 0.5],
        [45, 0, 0.3],
      ]
    : [
        [10, 8, 1],
        [17, 8, 1],
        [20, 8, 1],
        [24, 8, 1],
        [28, 8, 1],
        [33, 8, 1],
        [38, 8, 1],
        [42, 8, 1],
        [46, 8.08, 1],
        [48, 8.3, 1],
        [49, 8.33, 1],
        [50, 8.24, 1],
        [54, 8.4, 1],
        [59, 8.96, 1],
        [66, 10.6, 1],
        [72, 12.6, 1],
        [76, 14.3, 1],
        [77, 14.7, 1],
        [79, 15.6, 1],
        [80, 16.1, 1],
        [81, 16.5, 1],
        [82, 16.82, 1],
        [83.1, 17, 1],
        [84.3, 16.8, 1],
        [84.9, 16.2, 1],
        [85, 15.5, 1],
        [84.7, 14.2, 0.97],
        [83.9, 13.25, 0.89],
        [79, 11, 0.8],
        [67, 6.9, 0.7],
        [53, 4.1, 0.54],
        [49, 3.8, 0.48],
        [48, 3.25, 0.46],
        [47.5, 0.68, 0.4],
        [46.7, 0, 0.36],
        [43.9, 0, 0.35],
        [43.5, 0.54, 0.34],
        [43.1, 3, 0.34],
        [42, 3.48, 0.32],
      ]
  const cols = low ? 36 : 96
  const roll = kind === 4
  const clear = []
  const g = new Surface()
  const [a, b] = g.grid(cols, profile.length - 1, table.glaze, (u, v, i, j) => {
    const [r, y, ao] = profile[j]
    const x = r * sin(u * TAU),
      z = r * cos(u * TAU)
    // Contact occlusion at the base plus a broader cast shadow underneath
    // the topping. The clean plate colour is restored as the food is lifted.
    let contact = 1
    if (r < 76 && y >= 8) {
      const d = distance(x, z, roll ? 27 : 22, roll ? 40 : 44)
      const s = distance(x - 4.1, z - 4.2, 30, roll ? 42 : kind === 2 ? 52 : 61)
      contact =
        (1 - 0.85 * exp(-4.3 * Math.max(0, d - 0.99))) * (1 - 0.77 * exp(-4.5 * Math.max(0, s - 0.82)))
    }
    const paint = low && r >= 79 && r <= 82 ? trim[kind] : [1, 1, 1]
    const groove = r === 49 || r === 80 ? 0.65 : 1
    const k = ao * groove
    const t = u * TAU + Math.max(0, 14 - y) * 0.013 * (r > 72 ? 1 : 0)
    if (!low) clear.push(k * paint[0], k * paint[1], k * paint[2])
    const ridge = pattern >= 6 && ao === 1 ? relief(pattern, r, u) : 0
    return [x, y + ridge, z, 0.5 + (r * sin(t)) / 170, 0.5 + (r * cos(t)) / 170, k * contact, paint]
  })
  g.cap(a, cols, [0, 8, 0, 0.5, 0.5, 0.034], table.glaze, false)
  g.cap(b, cols, [0, low ? 3 : 3.48, 0, 0.5, 0.5, 0.33], table.glaze, true)
  const geometry = g.geometry()
  if (!low) {
    clear.push(1, 1, 1, 0.33, 0.33, 0.33)
    geometry.morphAttributes.position = [geometry.getAttribute('position')]
    geometry.morphAttributes.color = [new T.Float32BufferAttribute(clear, 3)]
  }
  wheels.set(key, geometry)
  return geometry
}

const riceProfile = [
  [13.2, 31, 0.34, 0.29],
  [17, 35, 1.5, 0.48],
  [18, 37, 5, 0.75],
  [18.7, 38.6, 12, 0.89],
  [18.1, 38, 19, 0.77],
  [16.7, 34.5, 24, 0.56],
  [14.3, 30, 26.9, 0.4],
  [10, 23, 28, 0.39],
]
const riceXY = (r, s, t) => [r * signedPow(sin(t), 0.71), s * signedPow(cos(t), 0.71)]

function riceBody(low) {
  const g = new Surface()
  const cols = low ? 18 : 48
  const [a, b] = g.grid(
    cols,
    riceProfile.length - 1,
    table.rice,
    (u, v, i, j) => {
      const [r, s, y, shade] = riceProfile[j]
      const [x, z] = riceXY(r + (low ? 2 : 0), s + (low ? 1.5 : 0), u * TAU)
      return [x, y, z, u, 1 - v, shade]
    },
    true,
  )
  g.cap(a, cols, [0, 0.2, 0, 0.5, 1, 0.26], table.rice, true)
  g.cap(b, cols, [0, 28.4, 0, 0.5, 0, 0.39], table.rice, false)
  return g.mesh(shari)
}

function kernel(compact = false) {
  const g = new Surface()
  const cols = compact ? 5 : 8
  const rows = compact ? 2 : 3
  const [a, b] = g.grid(cols, rows, table.rice, (u, v) => {
    const f = ((1 + v * rows) * Math.PI) / (rows + 2)
    const r = sin(f) ** 0.76 * (1 + 0.06 * sin(u * TAU * 2 + f))
    return [
      sin(u * TAU) * r + 0.16 * cos(2 * f),
      cos(f),
      cos(u * TAU) * r,
      u,
      v,
      0.66 + 0.21 * sin(f) + 0.13 * cos(u * TAU) * sin(f),
    ]
  })
  g.cap(a, cols, [0.16, 1, 0, 0.5, 0, 0.71], table.rice, false)
  g.cap(b, cols, [0.16, -1, 0, 0.5, 1, 0.7], table.rice, true)
  const geo = g.geometry()
  // Smooth the normals analytically around the bent axis. A grain occupies
  // only a few pixels in play, so it can keep its compact triangle count.
  const { position, normal } = geo.attributes
  const v = new T.Vector3()
  for (let j = 0; j < position.count; j++) {
    v.fromBufferAttribute(position, j).multiplyScalar(1000)
    v.x -= 0.16 * (2 * v.y * v.y - 1)
    v.y *= 0.92
    v.normalize()
    normal.setXYZ(j, v.x, v.y, v.z)
  }
  return geo
}

function riceGrains() {
  const rand = randomSequence(572)
  const rings = [
    [17, 35, 2.6, 0.47],
    [18.4, 37.7, 5.9, 0.64],
    [18.8, 38.2, 9.8, 0.77],
    [18.9, 38.5, 13.6, 0.75],
    [18.6, 38, 17.4, 0.69],
    [17.9, 36.8, 21.2, 0.54],
    [16.6, 33.5, 24.8, 0.39],
  ]
  const count = 49,
    rows = rings.length
  // The extra kernels on the crown only draw in the separated preview.
  const mesh = new T.InstancedMesh(kernel(), grainMaterial, count * rows + 7 * 11)
  const xform = new T.Object3D(),
    tint = new T.Color()
  for (let row = 0; row < rows; row++) {
    const [r, s, y, shade] = rings[row]
    // Sample arc length, not angle, around a rounded oblong.
    const arc = [0]
    let [px, pz] = riceXY(r, s, 0)
    for (let i = 1; i <= 192; i++) {
      const [x, z] = riceXY(r, s, (TAU * i) / 192)
      arc.push(arc[i - 1] + Math.hypot(x - px, z - pz))
      px = x
      pz = z
    }
    let j = 1
    for (let i = 0; i < count; i++) {
      const d = (arc[192] * (i + 0.12 + 0.35 * (row % 2) + rand() * 0.43)) / count
      while (d > arc[j]) j++
      const t = ((j - 1 + (d - arc[j - 1]) / (arc[j] - arc[j - 1])) * TAU) / 192
      const [x, z] = riceXY(r, s, t)
      const [x0, z0] = riceXY(r, s, t - 0.001),
        [x1, z1] = riceXY(r, s, t + 0.001)
      const angle = Math.atan2(z0 - z1, x1 - x0)
      const lift = rand() * 1.27 - 0.37
      const tilt = row === 0 ? 1.57 + (rand() - 0.5) * 0.59 : (rand() - 0.5) * Math.PI
      xform.position.set(
        (x + lift * sin(angle)) / 1000,
        (row === 0 ? 2.76 : y + rand() * 2.4 - 1.2) / 1000,
        (z + lift * cos(angle)) / 1000,
      )
      xform.rotation.set((rand() - 0.5) * 0.6, angle, tilt, 'YZX')
      xform.scale.set(1.93 + rand() * 0.38, 3.16 + rand() * 0.98, 1.85 + rand() * 0.55)
      xform.updateMatrix()
      const id = row * count + i
      mesh.setMatrixAt(id, xform.matrix)
      const k = (0.14 + shade * 0.52) * (0.86 + rand() * 0.14)
      mesh.setColorAt(id, tint.setRGB(k, k * (0.84 + 0.075 * rand()), k * (0.69 + 0.12 * rand())))
    }
  }
  let top = count * rows
  for (let i = -3; i <= 3; i++)
    for (let j = -5; j <= 5; j++) {
      const x = 4.65 * i + rand() * 1.7 - 0.85,
        z = 5.35 * j + (i % 2) * 1.61 + rand() * 1.5 - 0.75
      const edge = distance(x, z, 16.4, 31.25)
      if (edge > 1) continue
      xform.position.set(x / 1000, (28.18 - 1.45 * edge * edge + rand() * 1.07) / 1000, z / 1000)
      xform.rotation.set(1.57 + (rand() - 0.5) * 0.64, (rand() - 0.5) * 1.19, rand() * 0.42 - 0.21, 'YXZ')
      xform.scale.set(2.24 + rand() * 0.35, 3.35 + rand() * 0.85, 1.78 + rand() * 0.55)
      xform.updateMatrix()
      mesh.setMatrixAt(top, xform.matrix)
      const k = 0.46 + rand() * 0.22
      mesh.setColorAt(top++, tint.setRGB(k, k * 0.9, k * 0.77))
    }
  mesh.userData.crown = top
  mesh.count = count * rows
  return mesh
}

// Rings around a bent spine. The tangent supplies a moving local normal so the
// last cuts actually drape over the rice instead of ending in a vertical wall.
// Each row is [longitudinal z, centre height, offset x, width/2, thickness/2,
// upper surface drop at the sides, roll].
const fillet = [
  [-51, 11, -1, 10, 1.9, 1.4, -0.4],
  [-49, 15, -0.4, 18.3, 3.6, 2, -1],
  [-44, 23, 0.7, 23.3, 5, 3.8, -1.5],
  [-35, 30, 1.1, 25, 5.9, 5.8, -1.3],
  [-19, 35.4, 0.5, 25.4, 7.8, 8.6, -0.9],
  [-2, 37, 0, 25.8, 8.1, 9.4, 0.2],
  [15, 35.8, -0.4, 25.2, 7.6, 8.4, 0.6],
  [29, 31, -0.7, 23.9, 6.4, 5.8, 1.05],
  [40, 24.2, -0.4, 22.3, 5.8, 4.5, 1.1],
  [47, 15, 0.1, 18.7, 4.4, 3.2, 0.7],
  [51.5, 8.7, 1, 12.2, 3.2, 2.5, 0.49],
  [54.4, 5.3, 2.2, 6.3, 1.56, 1.3, 0.36],
]
// Lean tuna is cut shorter and flatter. The fatty belly cut has a high,
// soft shoulder and a broader taper.
const akami = [
  [-47, 17, 0.3, 16.5, 3.5, 1, 0.5],
  [-43, 24, -0.5, 22, 4.8, 3, 0.7],
  [-33, 30, -1, 24, 5.3, 5.4, 0.9],
  [-17, 34.4, -0.3, 25.1, 6.4, 6.4, 0.46],
  [0, 35.5, 0, 25.3, 6.7, 7.3, 0.2],
  [18, 34.8, 0.35, 24.6, 6.7, 7.4, -0.4],
  [33, 29, 0.6, 24, 5.7, 5.7, -1.3],
  [43, 21, 0.2, 22.6, 4.8, 3.7, -0.9],
  [48, 14, -1.4, 18.5, 2.4, 1.7, -0.56],
]
const otoro = [
  [-52, 12, -1, 13, 2.8, 1.7, -0.5],
  [-48, 19, -1, 21, 4.8, 3.5, -1.5],
  [-40, 27, 0, 24.8, 6.8, 5.2, -1.3],
  [-26, 35, 0.6, 26.3, 8.6, 7, -1],
  [-8, 38, 1.1, 26.8, 9.5, 9, 0.2],
  [10, 37.6, 0, 26.5, 9.4, 9, 0.9],
  [26, 33, 0.1, 25.7, 7.9, 7.8, 1.2],
  [39, 25, -0.7, 24.7, 6.7, 6.8, 1.4],
  [48, 15, -1.5, 20.4, 5.5, 4.8, 0.8],
  [52, 9, -2.1, 15.3, 3.4, 3.7, 0.4],
]
const ebi = [
  [-44, 29, 0, 7, 3, 0, 0],
  [-38, 32, 0.7, 12.5, 5, 1.5, 0],
  [-29, 34, 0.5, 16.8, 6.2, 4, 0.1],
  [-14, 35, -0.1, 20, 6.5, 5.9, 0.8],
  [0, 35, 0, 23.4, 6.1, 7, 0.9],
  [16, 33, 0.7, 25.8, 5.6, 6.9, 0.6],
  [30, 30, 0.2, 26, 5, 6.1, -0.2],
  [42, 23, 0, 22, 3.8, 3.6, -0.7],
  [47, 17, -1, 19, 1.6, 2, -0.6],
]

function topping(kind, low, special = 0) {
  const prawn = kind === 3
  const profile = [fillet, akami, null, ebi, null, otoro][kind]
  const tile = [table.salmon, table.tuna, null, table.shrimp, null, table.toro][kind]
  const g = new Surface()
  const cols = low ? 12 : 36,
    rows = low ? 14 : 56
  // Evaluate the spine once per section, not once per vertex.
  const rings = Array.from({ length: rows + 1 }, (_, j) => {
    const t = j / rows
    const [z0, y0] = section(profile, t - 0.0001),
      [z1, y1] = section(profile, t + 0.0001)
    const theta = Math.atan2(y1 - y0, z1 - z0)
    return [...section(profile, t), sin(theta), cos(theta)]
  })
  const edges = Array.from({ length: cols + 1 }, (_, i) => {
    const angle = (i / cols - 0.5) * TAU
    return [signedPow(sin(angle), 0.81), signedPow(cos(angle), 0.57)]
  })
  const [a, b] = g.grid(cols, rows, tile, (u, t, i, j) => {
    const [z, y, dx, r, h, sag, roll, sy, sz] = rings[j]
    const [x, top] = edges[i]
    const pulse = 0.21 * sin(31 * t + 4 * x) + 0.11 * sin(72 * t - 9 * x) + 0.13 * sin(17 * t - x * 8)
    const ridge = sin(TAU * (6.2 * t - 0.42 * x * x - 0.13)) * clamp(t / 0.11) * clamp((1 - t) / 0.07)
    const shape = prawn
      ? 0.89 * ridge - 2.34 * exp(-((x / 0.13) ** 2)) + 1.6 * exp(-(((abs(x) - 0.34) / 0.18) ** 2))
      : pulse
    const crown = special === 7 ? 2.6 * clamp(top) * sin(Math.PI * t) : 0
    const depth = h * top - sag * x * x + roll * x + shape * clamp(top + 0.3) + crown
    const width = r + pulse + (prawn ? 0.84 * ridge : 0)
    const cut = (prawn ? -3 : 2.7) * x * sin(3.5 * t + 0.67)
    const ao = (0.64 + 0.36 * clamp(top + 0.41)) * (0.86 + 0.14 * clamp(y / 22))
    return [
      dx + x * width,
      y + depth * sz + cut * sy,
      z - depth * sy + cut * sz,
      0.5 + x * (0.448 - 0.023 * top),
      t,
      ao,
      special ? [1, clamp(top + 0.08), 1] : null,
    ]
  })
  for (const end of [false, true]) {
    const [z, y, x] = profile[end ? profile.length - 1 : 0]
    g.cap(end ? b : a, cols, [x, y - 1, z, 0.5, end ? 1 : 0, 0.79], tile, end)
  }
  return g.mesh(special ? specialCut(special, fish) : fish)
}

function tail(low) {
  const g = new Surface()
  const cols = low ? 6 : 12
  for (let wing = -1; wing <= 1; wing++) {
    const sample = (u, t, center = false) => {
      const x = center ? 0 : sin((u - 0.5) * TAU),
        y = center ? 0 : cos((u - 0.5) * TAU)
      const width = (wing ? 5.9 : 4.53) * (0.53 + 0.51 * sin(3 * t) - 0.34 * t ** 4)
      const lift = wing ? 6.1 : 11,
        length = wing ? 20 : 24
      const depth = (2.15 - 1.44 * t) * y + 0.73 * sin(Math.PI * t) * cos(9 * x) * t
      const X = wing * (3.9 + 12 * t) + x * width
      const Y = 28.2 + 3.4 * t + lift * t * t + depth
      const Z = -40.5 - length * t + (wing * 12 * x * width + depth * (3.4 + 2 * lift * t)) / length
      return [X, Y, Z, 0.93 - 0.057 * x, 0.15 + 0.18 * t, 0.94, [0.86, 0.26, 0.14]]
    }
    const [a, b] = g.grid(cols, low ? 4 : 14, table.shrimp, (u, t) => sample(u, t), true)
    g.cap(a, cols, sample(0, 0, true), table.shrimp, true)
    g.cap(b, cols, sample(0, 1, true), table.shrimp, false)
  }
  return g.mesh(fish)
}

function egg(low) {
  const g = new Surface()
  const cols = low ? 12 : 40
  const rows = [
    [-45, 0.84],
    [-44.6, 0.89],
    [-43.4, 0.96],
    [-41, 1],
    [-30, 1],
    [-12, 1],
    [0, 0.99],
    [12, 1],
    [28, 1],
    [41, 1],
    [43.4, 0.97],
    [44.6, 0.91],
    [45, 0.84],
  ]
  const point = (u, j, face) => {
    const [z, scale] = rows[j]
    const a = (u - 0.5) * TAU
    const x = signedPow(sin(a), 0.36),
      y = signedPow(cos(a), 0.34)
    const puff = 0.23 * sin(5 * a + z * 0.4) + 0.17 * cos(7 * a - z * 0.37)
    return [
      x * (22.8 * scale + puff) + 0.27 * sin(z / 15),
      36 + y * (11.1 * scale + puff) - 1.2 * (z / 45) ** 2 + 0.39 * x * sin(0.06 * z),
      z + 0.32 * x + 0.23 * y,
      0.5 + x * (face ? 0.48 : 0.395 - 0.09 * y),
      face ? 0.5 - y * 0.48 : 0.5 + z / 90,
      0.7 + 0.3 * clamp(y + 0.55),
    ]
  }
  g.grid(cols, rows.length - 1, table.egg, (u, v, i, j) => point(u, j, false))
  for (const end of [false, true]) {
    const start = g.p.length / 3
    for (let i = 0; i <= cols; i++) g.vertex(point(i / cols, end ? rows.length - 1 : 0, true), table.roll)
    g.cap(start, cols, [0, 35, end ? 45 : -45, 0.5, 0.5], table.roll, end)
  }
  return g.mesh(omelette)
}

function band(low) {
  const profile = [
    [0, 48],
    [15, 47.9],
    [20.2, 47.1],
    [22.5, 45.5],
    [23.3, 42],
    [23.5, 36],
    [23.4, 30.1],
    [22.8, 25.6],
    [22.8, 18],
    [22.75, 9.1],
    [22, 5],
    [21.2, 2],
    [20, 0.61],
    [18.1, 0.21],
    [14, 0.12],
    [0, 0.07],
  ]
  profile.push(
    ...profile
      .slice(1, -1)
      .reverse()
      .map(([x, y]) => [-x, y]),
  )
  const g = new Surface()
  // Distribute the nori texture by arc length across the wide flat top.
  const cols = low ? 30 : 90,
    rows = low ? 3 : 13
  const contour = Array.from({ length: cols + 1 }, (_, i) => section(profile, (i / cols + 0.5) % 1, true))
  const arc = [0]
  for (let i = 1; i <= cols; i++) {
    const [x, y] = contour[i]
    arc.push(arc[i - 1] + Math.hypot(x - contour[i - 1][0], y - contour[i - 1][1]))
  }
  g.grid(cols, rows + 2, table.nori, (u, t, i, j) => {
    const [x, y] = contour[i]
    const v = clamp((j - 1) / rows)
    const edge = j === 0 || j === rows + 2 ? 0.985 : 1
    const wrinkle = 0.14 * sin(37 * TAU * u + 8 * v) + 0.18 * cos(25 * TAU * u - 14 * v)
    return [
      (x + sin(u * TAU) * wrinkle) * edge,
      Math.max(0.02, 24 + (y + cos(u * TAU) * wrinkle - 24) * edge),
      (v - 0.5) * 19.3 + 0.036 * x + 0.29 * sin(32 * TAU * u),
      arc[i] / arc[cols],
      0.39 + 0.22 * v,
    ]
  })
  return g.mesh(seaweed)
}

function gunkan(low) {
  const profile = [
    [0.4, 0.9],
    [2, 0.95],
    [8, 0.99],
    [20, 1],
    [35, 1],
    [38.6, 1],
    [39, 0.99],
    [38.6, 0.977],
    [29, 0.97],
  ]
  const cols = low ? 34 : 108
  const g = new Surface()
  const [a, b] = g.grid(
    cols,
    profile.length - 1,
    table.nori,
    (u, v, i, j) => {
      const [y, scale] = profile[j]
      const a = TAU * (u - 0.5)
      const fold =
        0.51 * cos(12 * a + 0.06 * y) + 0.39 * cos(27 * a - 0.07 * y) + 0.35 * sin(39 * a + 0.02 * y)
      const [x, z] = riceXY(24 * scale + fold, 36 * scale + fold, a)
      const tip = (y / 39) ** 3
      return [
        x,
        y + tip * (0.8 * sin(5 * a) + 0.57 * sin(24 * a) + 0.28 * sin(41 * a)),
        z,
        u,
        0.77 - (0.52 * y) / 39,
        0.68 + 0.32 * clamp(y / 8),
      ]
    },
    true,
  )
  g.cap(a, cols, [0, 0.4, 0, 0.5, 1, 0.2], table.nori, true)
  g.cap(b, cols, [0, 29, 0, 0.5, 0, 0.36], table.nori, false)
  return g.mesh(seaweed)
}

function ikura(sushi, low) {
  const rand = randomSequence(1233)
  const beads = []
  // Hex packing with a slight jitter and displaced upper layers. Inner yolks
  // are opaque, the orange membrane is a separate thin translucent shell.
  for (let layer = 0; layer < (low ? 2 : 3); layer++) {
    for (let j = -4; j <= 4; j++) {
      for (let i = -3; i <= 3; i++) {
        const r = low ? 7.25 + rand() * 0.68 : 4.45 + rand() * 0.79
        const step = low ? 6.1 : 4.36
        const x = (2 * i + (j & 1) + (layer === 1 ? 1 : 0)) * step + rand() * 1.42 - 0.71
        const z = (1.719 * j + layer * 0.59) * step + rand() * 1.42 - 0.71
        const d = (abs(x) / 19.4) ** 2.75 + (abs(z) / 31.2) ** 2.75
        if (d > (layer === 2 ? 0.3 : layer === 1 ? 0.82 : 1)) continue
        const edge = ((abs(x) / (22.65 - r)) ** 2.7 + (abs(z) / (34.5 - r)) ** 2.7) ** (1 / 2.7)
        const fit = layer === 0 ? Math.max(1, edge) : 1
        beads.push([x / fit, (low ? 37 : 37.85) + layer * 1.465 * r + rand() * 2.21 - d, z / fit, r])
      }
    }
  }
  const g = new Surface()
  const cols = low ? 5 : 11
  const rows = low ? 2 : 6
  const [a, b] = g.grid(cols, rows, table.rice, (u, v) => {
    const theta = (Math.PI * (1 + v * rows)) / (rows + 2)
    const r = sin(theta)
    const shade = 0.61 + 0.37 * cos(theta)
    return [sin(TAU * u) * r, cos(theta), cos(TAU * u) * r, u, v, shade]
  })
  g.cap(a, cols, [0, 1, 0, 0.5, 0, 1], table.rice, false)
  g.cap(b, cols, [0, -1, 0, 0.5, 1, 0.49], table.rice, true)
  const geo = g.geometry()
  const xform = new T.Object3D(),
    tint = new T.Color()
  for (const inner of low ? [false] : [true, false]) {
    const mesh = new T.InstancedMesh(geo, inner ? yolk : low ? grainMaterial : roe, beads.length)
    beads.forEach(([x, y, z, r], i) => {
      xform.position.set(x / 1000, (y + (inner ? -0.29 : 0)) / 1000, z / 1000)
      const radius = inner ? r * 0.874 : r
      xform.scale.set(radius, radius * 0.94, radius)
      xform.updateMatrix()
      mesh.setMatrixAt(i, xform.matrix)
      mesh.setColorAt(i, tint.setRGB(inner ? 0.61 : 0.81, (inner ? 0.017 : 0.084) + 0.075 * rand(), 0.003))
    })
    sushi.add(mesh)
  }
}

const plates = new Map()
let grains, smallKernel
const bases = []
function model(index, low) {
  const kind = index === 6 ? 0 : index === 7 ? 5 : index
  const root = new T.Group(),
    sushi = new T.Group()
  const plate = new T.Mesh(saucer(kind, low), crockery)
  root.name = 'dish'
  plate.name = 'plate'
  sushi.name = 'sushi'
  sushi.position.y = 0.008
  sushi.scale.setScalar(1.14)
  root.add(plate, sushi)
  root.rotation.y = kind === 4 ? 0.33 : 0.54
  if (kind !== 4) {
    bases[+low] ??= riceBody(low)
    const body = bases[+low].clone()
    body.name = 'rice'
    sushi.add(body)
    if (!low) {
      grains ??= riceGrains()
      const grainsCopy = grains.clone()
      grainsCopy.name = 'kernels'
      sushi.add(grainsCopy)
    }
    if (kind === 2) sushi.add(egg(low), band(low))
    else {
      const slice = topping(kind, low, index >= 6 ? index : 0)
      sushi.add(slice)
      if (index >= 6 && !low) sushi.add(garnish(index, slice, randomSequence(817 + index)))
    }
    if (kind === 3) sushi.add(tail(low))
  } else {
    sushi.add(gunkan(low))
    ikura(sushi, low)
  }
  return root
}

/** Returns independent transforms with shared geometry and material resources.
 * index: salmon, tuna, egg, prawn, salmon roe, fatty tuna, aburi, prize toro. */
export function createDish(index, low = false) {
  const id = index * 2 + Number(low)
  if (!plates.has(id)) plates.set(id, model(index, low))
  const root = plates.get(id).clone(true)
  const [plate, sushi] = root.children
  if (!low)
    plate.onBeforeRender = () => {
      plate.morphTargetInfluences[0] = sushi.visible ? clamp((sushi.position.y - 0.008) / 0.038) : 1
    }
  if (low) return { root, sushi, plate }
  const toppings = sushi.children.slice(index === 4 ? 0 : 2)
  let [body, kernels] = sushi.children
  let showRice = false,
    lastLift
  const baseY = toppings.map((part) => part.position.y)
  function customize(rice, pattern) {
    if (index === 4 && !showRice) {
      // A gunkan hides most kernels inside the nori. Only expose a row
      // along its base in play, and bring the full rice out for inspection.
      bases[0] ??= riceBody(false)
      grains ??= riceGrains()
      body = bases[0].clone()
      kernels = grains.clone()
      for (const part of [body, kernels]) {
        part.scale.set(1.11, 1, 0.85)
        part.receiveShadow = sushi.children[0].receiveShadow
        part.castShadow = !part.isInstancedMesh && sushi.children[0].castShadow
      }
      body.name = 'rice'
      kernels.name = 'kernels'
      sushi.add(body, kernels)
      showRice = true
      lastLift = undefined
      separate(0)
    }
    const mix = blend(rice, grains)
    kernels.instanceColor = mix.colors
    kernels.material = mix.kernels
    body.material = mix.body
    plate.material = glaze(pattern)
    plate.geometry = saucer(index, false, pattern)
  }
  function separate(amount) {
    if (lastLift === amount || (index === 4 && !showRice)) return
    lastLift = amount
    kernels.count = amount > 0.002 ? grains.userData.crown : showRice ? 49 : grains.count
    if (showRice) amount += 0.004
    for (let i = 0; i < toppings.length; i++) toppings[i].position.y = baseY[i] + amount
    if (index === 2) {
      // Keep the ribbon wrapped around the omelette as it lifts off.
      const tuck = 0.46 * clamp(amount / 0.017)
      toppings[1].scale.y = 1 - tuck
      toppings[1].position.y += 0.048 * tuck
    }
  }
  // On smaller drawing buffers each grain is only a few pixels wide.
  // Keep the exact instance transforms, count, colour and smooth normals.
  function compactRice(compact) {
    if (index === 4 && !showRice) return
    kernels.geometry = compact ? (smallKernel ??= kernel(true)) : grains.geometry
  }
  return { root, sushi, plate, customize, separate, compactRice }
}
