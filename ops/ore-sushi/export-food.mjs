// node ops/ore-sushi/export-food.mjs <output.glb>
// Exports the same detailed meshes the game draws. Only the offline exporter
// needs ImageMagick. Standard glTF 2.0, metres, +Y up, self-contained PNGs.
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as T from '../../billiards/vendor/three.module.min.js'
import { dishes } from '../../ore-sushi/rules.js'
const previous = T.TextureLoader.prototype.load
T.TextureLoader.prototype.load = (url) => Object.assign(new T.Texture(), { name: url })
const { createDish } = await import('../../ore-sushi/food.js').finally(
  () => (T.TextureLoader.prototype.load = previous),
)
const doc = {
  asset: { version: '2.0', generator: 'Asobiroom / 俺は回転寿司。' },
  scene: 0,
  scenes: [{ name: '俺は回転寿司。', nodes: [] }],
  nodes: [],
  materials: [],
  meshes: [],
  images: [],
  textures: [],
  buffers: [{ byteLength: 0 }],
  bufferViews: [],
  accessors: [],
}
const bin = [],
  matIds = new Map(),
  textures = new Map(),
  models = new Map()
function bytes(raw, target) {
  const data = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
  const pad = (4 - (data.byteLength % 4)) % 4
  const byteOffset = doc.buffers[0].byteLength
  bin.push(data, Buffer.alloc(pad))
  doc.buffers[0].byteLength += data.byteLength + pad
  return doc.bufferViews.push({ buffer: 0, byteOffset, byteLength: data.byteLength, target }) - 1
}
function texture(map) {
  const url = map.name
  if (!textures.has(url)) {
    // Keep the original UVs and tangent convention, flipping PNG scanlines
    // to account for glTF's upper-left image origin.
    const raw = execFileSync('convert', [fileURLToPath(new URL(url)), '-flip', '-strip', 'PNG24:-'], {
      maxBuffer: 5000000,
    })
    const source = doc.images.push({ bufferView: bytes(raw), mimeType: 'image/png' }) - 1
    textures.set(url, doc.textures.push({ source }) - 1)
  }
  return { index: textures.get(url) }
}
function appearance(mat) {
  if (!matIds.has(mat)) {
    const pbrMetallicRoughness = {
      baseColorFactor: [...mat.color.toArray(), mat.opacity],
      roughnessFactor: mat.roughness,
      metallicFactor: mat.metalness,
    }
    const m = { pbrMetallicRoughness }
    if (mat.emissive?.getHex()) m.emissiveFactor = mat.emissive.toArray()
    if (mat.map) pbrMetallicRoughness.baseColorTexture = texture(mat.map)
    if (mat.normalMap) m.normalTexture = { ...texture(mat.normalMap), scale: mat.normalScale.x }
    if (mat.transparent) m.alphaMode = 'BLEND'
    matIds.set(mat, doc.materials.push(m) - 1)
  }
  return matIds.get(mat)
}
function attribute(array, type, extent) {
  const indices = type === 'SCALAR'
  const itemSize = indices ? 1 : type === 'VEC2' ? 2 : 3
  const data = indices ? new Uint32Array(array) : new Float32Array(array)
  const accessor = {
    type,
    componentType: indices ? 5125 : 5126,
    count: data.length / itemSize,
    bufferView: bytes(data, indices ? 34963 : 34962),
  }
  if (extent) {
    accessor.min = extent.min.toArray()
    accessor.max = extent.max.toArray()
  }
  return doc.accessors.push(accessor) - 1
}
// Expand instancing once in the library mesh so tools without an instancing
// extension retain the independent rice colours and translucent salmon roe.
function makeMesh(obj) {
  const geo = obj.geometry,
    mat = obj.material,
    key = geo.uuid + ':' + mat.uuid
  if (models.has(key)) return models.get(key)
  const mat4 = new T.Matrix4(),
    norm = new T.Matrix3(),
    v = new T.Vector3(),
    tint = new T.Color()
  const pos = [],
    normal = [],
    uv = [],
    color = [],
    index = [],
    box = new T.Box3()
  const { position, normal: n, uv: tex, color: c } = geo.attributes
  for (let i = 0; i < (obj.isInstancedMesh ? obj.count : 1); i++) {
    if (obj.isInstancedMesh) {
      obj.getMatrixAt(i, mat4)
      if (obj.instanceColor) obj.getColorAt(i, tint)
    }
    norm.getNormalMatrix(mat4)
    const offset = pos.length / 3
    for (let j = 0; j < position.count; j++) {
      v.fromBufferAttribute(position, j).applyMatrix4(mat4)
      box.expandByPoint(v)
      pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(n, j).applyNormalMatrix(norm)
      normal.push(v.x, v.y, v.z)
      if (mat.map) uv.push(tex.getX(j), tex.getY(j))
      color.push(
        Math.min(c.getX(j) * tint.r, 1),
        Math.min(c.getY(j) * tint.g, 1),
        Math.min(c.getZ(j) * tint.b, 1),
      )
    }
    for (const j of geo.index.array) index.push(offset + j)
  }
  const attrs = {
    POSITION: attribute(pos, 'VEC3', box),
    NORMAL: attribute(normal, 'VEC3'),
    COLOR_0: attribute(color, 'VEC3'),
  }
  if (uv.length) attrs.TEXCOORD_0 = attribute(uv, 'VEC2')
  const primitive = { attributes: attrs, indices: attribute(index, 'SCALAR'), material: appearance(mat) }
  const id = doc.meshes.push({ primitives: [primitive] }) - 1
  models.set(key, id)
  return id
}
function node(obj, name) {
  const item = {
    name,
    translation: obj.position.toArray(),
    rotation: obj.quaternion.toArray(),
    scale: obj.scale.toArray(),
  }
  if (obj.isMesh) item.mesh = makeMesh(obj)
  if (obj.children.length)
    item.children = obj.children.map((o, i) => node(o, o.name || (o.isInstancedMesh ? '粒' : 'ネタ') + (i + 1)))
  return doc.nodes.push(item) - 1
}
dishes.forEach(([name], i) => {
  const { root } = createDish(i)
  root.position.set(((i % 3) - 1) * 0.215, 0, (Math.floor(i / 3) - 0.5) * 0.2)
  doc.scenes[0].nodes.push(node(root, name))
})
function header(...data) {
  const out = Buffer.alloc(data.length * 4)
  data.forEach((v, i) => out.writeUInt32LE(v, i * 4))
  return out
}
const json = Buffer.from(JSON.stringify(doc)),
  spaces = Buffer.alloc((4 - (json.length % 4)) % 4, 32)
const j = json.length + spaces.length,
  b = doc.buffers[0].byteLength
const glb = Buffer.concat([
  header(0x46546c67, 2, 28 + j + b, j, 0x4e4f534a),
  json,
  spaces,
  header(b, 0x004e4942),
  ...bin,
])
writeFileSync(process.argv[2], glb)
console.log({
  dishes: doc.scenes[0].nodes.length,
  meshes: doc.meshes.length,
  materials: doc.materials.length,
  bytes: glb.length,
})
