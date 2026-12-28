import * as T from 'three'
import { lamp } from './light.ts'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SPEC } from './dimensions.ts'

type Profile = [number, number][]
const tau = Math.PI * 2
const mm = 0.001
export const RACK = Object.freeze({ width: 0.152, depth: 0.034, pitch: 0.026, first: -0.046, center: 0.104 })
export const SLOT = (index: number) => RACK.first + index * RACK.pitch

export async function materials() {
  const loader = new T.TextureLoader()
  function map(name: string) {
    return loader.loadAsync('./models/' + name + '.webp').then((t) => {
      t.wrapS = t.wrapT = T.RepeatWrapping
      if (name !== 'patina') t.colorSpace = T.SRGBColorSpace
      t.anisotropy = 4
      return t
    })
  }
  const [glb, walnut, wool, leather, patina] = await Promise.all([
    new GLTFLoader().loadAsync('./models/ivory.glb'),
    map('walnut'),
    map('baize'),
    map('calfskin'),
    map('patina'),
  ])
  const die = glb.scene.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  die.material.dispose()
  const ivory = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.31,
    roughnessMap: patina,
    bumpMap: patina,
    bumpScale: 0.000005,
  })
  const dark = new T.MeshStandardMaterial({ color: 0x331209, roughness: 0.54 })
  const gold = new T.MeshStandardMaterial({ color: 0xffcb71, roughness: 0.29, metalness: 0.83 })
  const wood = new T.MeshStandardMaterial({
    map: walnut,
    color: 0xe8dccc,
    roughness: 0.4,
    bumpMap: walnut,
    bumpScale: 0.00009,
  })
  const hide = new T.MeshStandardMaterial({
    map: leather,
    roughness: 0.45,
    bumpMap: leather,
    bumpScale: 0.00038,
  })
  const binding = new T.MeshStandardMaterial({
    color: 0x4b2318,
    roughness: 0.31,
    bumpMap: leather,
    bumpScale: 0.00013,
  })
  const baize = new T.MeshStandardMaterial({
    map: wool,
    color: 0xded9dc,
    roughness: 0.94,
    bumpMap: wool,
    bumpScale: 0.00008,
  })
  const lining = new T.MeshStandardMaterial({ map: wool, color: 0xb96655, roughness: 1 })
  return { die: die.geometry, ivory, dark, gold, wood, hide, binding, baize, lining }
}
type Finishes = Awaited<ReturnType<typeof materials>>

function put<G extends T.BufferGeometry, M extends T.Material>(
  group: T.Object3D,
  geometry: G,
  material: M,
  cast = false,
  receive = true,
) {
  const part = new T.Mesh(geometry, material)
  part.castShadow = cast
  part.receiveShadow = receive
  group.add(part)
  return part
}

function plane(parent: T.Object3D, w: number, d: number, y: number, mat: T.Material, z = 0) {
  const g = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
  const mesh = put(parent, g, mat)
  mesh.position.set(0, y, z)
  return mesh
}

type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void
function decal(w: number, h: number, paint: Paint) {
  const sheet = document.createElement('canvas')
  sheet.width = w
  sheet.height = h
  paint(sheet.getContext('2d')!, w, h)
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function shadeMap(round = false) {
  return decal(128, 128, (g, w, h) => {
    // Analytic rounded-rectangle penumbra also works on mobile browsers
    // that lack CanvasRenderingContext2D.filter.
    const image = g.createImageData(w, h)
    image.data.fill(255)
    const r = round ? 44 : 14
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = Math.max(0, Math.abs(x - w / 2 + 0.5) + r - 44)
        const dy = Math.max(0, Math.abs(y - h / 2 + 0.5) + r - 44)
        const d = Math.hypot(dx, dy) - r
        const t = T.MathUtils.clamp(0.5 - d / 40, 0, 1)
        image.data[4 * (y * w + x) + 3] = 255 * t * t * (3 - 2 * t)
      }
    g.putImageData(image, 0, 0)
  })
}

export function shade(texture: T.Texture, opacity = 0.53) {
  return new T.MeshBasicMaterial({
    map: texture,
    color: 0x000000,
    opacity,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
}

// A brass-inlaid moulding, swept in overlapping mitred quarters. Dimensions in
// mm at the joinery bench, converted to the simulation's metres at the mesh.
function moulding(w: number, d: number, r: number, profile: Profile) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  const slices = 14
  let start = 0,
    v = 0
  for (let j = 0; j < profile.length; j++) {
    const [inset, y] = profile[j]
    if (j) v += Math.hypot(inset - profile[j - 1][0], y - profile[j - 1][1])
    let u = 0
    const base = pos.length / 3
    for (let side = 0; side <= 4; side++) {
      const x0 = (side % 4 === 0 || side % 4 === 3 ? 1 : -1) * (w / 2 - r)
      const z0 = (side % 4 < 2 ? 1 : -1) * (d / 2 - r)
      for (let i = 0; i <= (side === 4 ? 0 : slices); i++) {
        const angle = ((side + i / slices) * Math.PI) / 2
        const x = x0 + Math.cos(angle) * (r + inset)
        const z = z0 + Math.sin(angle) * (r + inset)
        const a = pos.length / 3
        if (a > base) u += Math.hypot(x - pos[pos.length - 3] / mm, z - pos[pos.length - 1] / mm)
        pos.push(x * mm, y * mm, z * mm)
        uv.push(u / 240, v / 100)
        if (j > 0 && a > base) {
          const b = start + a - base
          idx.push(b - 1, b, a, b - 1, a, a - 1)
        }
      }
    }
    start = base
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setIndex(idx)
  geom.computeVertexNormals()
  return geom
}

function crest(g: CanvasRenderingContext2D, N: number) {
  g.save()
  g.scale(N / 512, N / 512)
  g.fillStyle = g.strokeStyle = '#f6db9d'
  // Negative space between a spinnaker, the mainsail and curved hull.
  for (const path of [
    'M248 113L248 297Q196 278 136 297Q212 213 248 113Z',
    'M267 145Q369 217 377 300Q320 283 267 303Q308 242 267 145Z',
    'M122 316Q247 335 393 308L350 346Q247 370 152 344Z',
    'M267 107L267 135L324 120Z',
  ])
    g.fill(new Path2D(path))
  g.lineWidth = 3
  for (const r of [212, 221]) {
    g.beginPath()
    g.arc(256, 256, r, 0, tau)
    g.stroke()
  }
  for (let j = 0; j < 48; j++) {
    g.save()
    g.translate(256, 256)
    g.rotate((j * tau) / 48)
    g.fillRect(-1.5, -201, 3, j % 6 ? 6 : 18)
    g.restore()
  }
  g.beginPath()
  g.moveTo(200, 377)
  g.quadraticCurveTo(256, 387, 312, 377)
  g.stroke()
  g.restore()
}

// A printed cloth layer holds stationary occlusion at the base of the
// sloping cushion and fine decorative rules. Fibre response is a separate map.
function cloth(w: number, d: number, depth: number, rail = false) {
  return decal(Math.round(w * 8), Math.round(d * 8), (g, W, H) => {
    g.scale(8, 8)
    for (const [extent, direction] of [
      [w, false],
      [d, true],
    ] as const) {
      const wash = g.createLinearGradient(0, 0, direction ? 0 : w, direction ? d : 0)
      for (const [off, strength] of [
        [0, 0.78],
        [0.8, 0.37],
        [2.4, 0.22],
        [6, 0.095],
        [depth, 0],
      ]) {
        for (const t of [off / extent, 1 - off / extent])
          wash.addColorStop(t, 'rgba(2,10,7,' + strength + ')')
      }
      g.fillStyle = wash
      g.fillRect(0, 0, w, d)
    }
    g.strokeStyle = 'rgba(250,217,141,.35)'
    g.lineWidth = 0.22
    g.beginPath()
    const inset = rail ? 2.5 : 5.5
    g.roundRect(inset, inset, w - 2 * inset, d - 2 * inset, rail ? 4 : 9)
    g.stroke()
    if (rail) {
      for (let i = 0; i < 5; i++) {
        const x = w / 2 + SLOT(i) / mm
        g.beginPath()
        g.roundRect(x - 11.9, d / 2 - 11.9, 23.8, 23.8, 4.6)
        g.fillStyle = 'rgba(3,11,8,.23)'
        g.fill()
        g.strokeStyle = '#e1bb72'
        g.lineWidth = 0.42
        g.stroke()
      }
      g.save()
      g.translate(w / 2 - 67, d / 2)
      g.rotate(-Math.PI / 2)
      g.font = 'bold 5.8px serif'
      g.letterSpacing = '.3px'
      g.textBaseline = 'middle'
      g.textAlign = 'center'
      g.fillStyle = '#f9d99c'
      g.fillText('KEEP', 0, 0)
      g.restore()
    } else {
      g.globalAlpha = 0.16
      g.translate(w / 2 - 21, d / 2 - 21)
      crest(g, 42)
    }
  })
}

function matPrint(map: T.Texture) {
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
}

export function table(scene: T.Object3D, m: Finishes, shadow: T.Texture) {
  const base = scene
  const { width: w, depth: d, radius, rail: h, flare } = SPEC
  const r = radius / mm,
    H = h / mm,
    F = flare / mm
  const tabletop = m.wood.clone()
  tabletop.color.setHex(0xc4aea1)
  tabletop.map = m.wood.map!.clone()
  tabletop.map.repeat.set(2, 3)
  tabletop.bumpMap = tabletop.map
  tabletop.roughness = 0.45
  put(base, new RoundedBoxGeometry(1, 0.03, 0.75, 3, 0.008).translate(0, -0.024, 0), tabletop)
  plane(base, w + 0.088, d + 0.088, -0.00896, shade(shadow, 0.76))
  const rail = (p: Profile) => moulding(w / mm, d / mm, r, p)
  const lip = put(
    base,
    rail([
      [0, -8.9],
      [0, 0],
      [F, H - 1.4],
      [F + 0.16, H - 0.76],
      [F + 0.58, H - 0.23],
      [F + 1.25, H],
      [8.7, H],
      [9.55, H - 0.15],
      [10.3, H - 0.63],
      [10.83, H - 1.48],
      [11, H - 2.4],
      [11, H - 5],
      [10.4, H - 5.7],
      [10.4, -6.8],
      [10, -8],
      [9.2, -8.9],
    ]),
    m.wood,
    true,
  )
  put(
    base,
    rail([
      [5.2, H + 0.01],
      [5.32, H + 0.09],
      [5.88, H + 0.09],
      [6, H + 0.01],
    ]),
    m.gold,
  )
  put(
    base,
    rail([
      [7, H + 0.01],
      [7.08, H + 0.055],
      [7.3, H + 0.055],
      [7.38, H + 0.01],
    ]),
    m.gold,
  )
  put(
    base,
    rail([
      [0.12, 1.1],
      [0.42, 1.65],
      [0.42, 2],
      [0.22, 2.36],
    ]),
    m.dark,
  )
  // Thin mitre seams across the grain at each corner.
  const joins: T.BufferGeometry[] = []
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const bar = new T.PlaneGeometry(0.01, 0.00018).rotateX(-Math.PI / 2)
      bar.rotateY((-x * z * Math.PI) / 4)
      joins.push(bar.translate(x * (w / 2 - radius + 0.0128), h + 0.00003, z * (d / 2 - radius + 0.0128)))
    }
  put(base, mergeGeometries(joins), m.dark)
  joins.forEach((g) => g.dispose())
  const felt = m.baize.clone()
  felt.map = m.baize.map!.clone()
  felt.map.repeat.set(w * 10.8, d * 10.8)
  felt.bumpMap = felt.map
  plane(base, w + 0.001, d + 0.001, 0, felt)
  plane(base, w, d, 0.00004, matPrint(cloth(w / mm, d / mm, 16)))
  const rack = new T.Group()
  scene.add(rack)
  plane(rack, 0.229, 0.061, -0.00896, shade(shadow, 0.77))
  const keepRail = (p: Profile) => moulding(RACK.width / mm, RACK.depth / mm, 7, p)
  put(
    rack,
    keepRail([
      [0, -8.96],
      [0, 5],
      [0.1, 5.6],
      [0.5, 5.92],
      [1, 6],
      [3.5, 6],
      [4, 5.9],
      [4.75, 5.25],
      [5, 4.5],
      [5, -7],
      [4, -8.96],
    ]),
    m.wood,
    true,
  )
  put(
    rack,
    keepRail([
      [1.5, 6.04],
      [1.62, 6.11],
      [2.3, 6.11],
      [2.4, 6.04],
    ]),
    m.gold,
  )
  const keeper = m.baize.clone()
  keeper.color.setHex(0xdce3df)
  keeper.map = m.baize.map!.clone()
  keeper.map.repeat.set(RACK.width * 10.8, 0.37)
  keeper.bumpMap = keeper.map
  for (const mat of [keeper, felt, m.wood, tabletop]) mat.onBeforeCompile = lamp
  plane(rack, RACK.width + 0.001, RACK.depth + 0.001, 0.004, keeper)
  plane(rack, RACK.width, RACK.depth, 0.00404, matPrint(cloth(RACK.width / mm, RACK.depth / mm, 10, true)))
  return { rack, rail: lip.geometry }
}

// Turned profiles use Y up and are dimensioned from the foot of the cup.
// Four separate finishes allow the rim and burnished leather to catch light.
export function cup(scene: T.Object3D, m: Finishes) {
  const vessel = new T.Group()
  const turned = (profile: Profile, material: T.Material, repeat = 1) => {
    const g = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r * mm, y * mm)),
      72,
    )
    const uv = g.getAttribute('uv')
    const pos = g.getAttribute('position')
    for (let i = 0; i < uv.count; i++) {
      const [r, y] = profile[i % profile.length]
      if (y < 0.01 || y === 5) uv.setXY(i, pos.getX(i) * 12 + 0.5, pos.getZ(i) * 12 + 0.5)
      else uv.setXY(i, uv.getX(i) * (repeat > 1 ? 3 : 1), y / 75)
    }
    return put(vessel, g, material, true)
  }
  turned(
    [
      [0.04, 0],
      [39, 0],
      [39.85, 0.7],
      [40, 2],
      [41.95, 73],
      [41.7, 74],
    ],
    m.hide,
    3.4,
  )
  turned(
    [
      [39, 74.7],
      [38.88, 72],
      [37.15, 7],
      [36.7, 5.8],
      [36, 5],
      [0.04, 5],
    ],
    m.lining,
    3.4,
  )
  turned(
    [
      [39.1, 0.2],
      [39.1, 0],
      [40.1, 0],
      [40.55, 0.72],
      [40.65, 2],
      [40.8, 7.8],
      [40.67, 8.25],
      [40, 8.45],
    ],
    m.binding,
    3.4,
  )
  turned(
    [
      [41.5, 66],
      [42.16, 66.4],
      [42.24, 67.16],
      [42.4, 73],
      [42.2, 74],
      [41.72, 74.75],
      [40.8, 75],
      [39.9, 75],
      [39.2, 74.75],
      [38.6, 74],
      [38.5, 72],
      [38.6, 69.1],
      [39.15, 68.6],
    ],
    m.binding,
    3.4,
  )
  turned(
    [
      [40.1, 9.3],
      [40.45, 9.6],
      [40.46, 10.2],
      [40.1, 10.5],
    ],
    m.gold,
  )
  turned(
    [
      [41.49, 64.18],
      [41.94, 64.42],
      [41.94, 64.96],
      [41.49, 65.2],
    ],
    m.gold,
  )

  const stitches = new T.CylinderGeometry(0.00027, 0.00023, 0.00238, 5)
  const thread = new T.MeshStandardMaterial({ color: 0xe3ab69, roughness: 0.9 })
  const needle = new T.Object3D()
  const seam = new T.InstancedMesh(stitches, thread, 2 * 76 + 17)
  let n = 0
  for (const [r, y] of [
    [40.8, 5.7],
    [42.32, 69.2],
  ]) {
    for (let j = 0; j < 76; j++) {
      const angle = (tau * j) / 76
      needle.rotation.set(0.08, angle, Math.PI / 2 + 0.06, 'YXZ')
      needle.position.set(Math.sin(angle) * r * mm, y * mm, Math.cos(angle) * r * mm)
      needle.updateMatrix()
      seam.setMatrixAt(n++, needle.matrix)
    }
  }
  for (let i = 0; i < 17; i++) {
    const a = 1.22,
      r = (40.4 + i * 0.083) * mm
    needle.rotation.set(-0.08, a, 0.27, 'YXZ')
    needle.position.set(r * Math.sin(a), 0.0125 + i * 0.0031, r * Math.cos(a))
    needle.updateMatrix()
    seam.setMatrixAt(n++, needle.matrix)
  }
  vessel.add(seam)
  const foil = new T.MeshStandardMaterial({
    map: decal(256, 256, (g, w) => crest(g, w)),
    alphaTest: 0.26,
    transparent: true,
    roughness: 0.34,
    metalness: 0.76,
    depthWrite: false,
  })
  put(vessel, new T.CylinderGeometry(0.04165, 0.0407, 0.034, 32, 1, true, -0.414, 0.828), foil).position.y =
    0.037
  // The inverted cup exposes the burnished sole, its sealed seam and mark.
  turned(
    [
      [34.2, 0.03],
      [34.35, -0.15],
      [34.85, -0.15],
      [35.05, 0.03],
    ],
    m.gold,
  )
  const stamp = put(vessel, new T.PlaneGeometry(0.044, 0.044).rotateX(Math.PI / 2), foil)
  stamp.position.y = -0.00013
  scene.add(vessel)
  return vessel
}
