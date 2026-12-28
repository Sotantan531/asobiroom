import * as T from 'three'

// Build a second index buffer over the Blender mesh for moving pieces
// smaller than 92 pixels. Keep its continuous rounded silhouette, original
// positions, custom normals, texture coordinates and recessed enamel. In
// art/ivory.py each patch is a square of side 4.8 mm. Retain every second
// sample around a well, including every paint boundary.
export function movingDie(source: T.BufferGeometry) {
  const p = source.getAttribute('position'),
    index = source.getIndex()!.array
  const groups = new Map<string, { vertex: number; error: number }>()
  const refs: { vertex: number; error: number }[] = []
  const cell = (n: number) => Math.floor((n + 7.201) / 1.6)
  const error = (n: number) => Math.abs(n + 7.2 - cell(n) * 1.6)
  for (let i = 0; i < p.count; i++) {
    const a = [p.getX(i) * 1000, p.getY(i) * 1000, p.getZ(i) * 1000]
    const axis = a.reduce((k, n, j) => (Math.abs(n) > Math.abs(a[k]) ? j : k), 0)
    const depth = 10 - Math.abs(a[axis])
    const u = a[(axis + 1) % 3],
      v = a[(axis + 2) % 3]
    const x = Math.round(u / 4.8),
      y = Math.round(v / 4.8)
    const dx = u - 4.8 * x,
      dy = v - 4.8 * y
    const length = Math.max(Math.abs(dx), Math.abs(dy))
    let key: string, distance: number
    if (Math.max(Math.abs(u), Math.abs(v)) < 7.199 && length < 2.399) {
      if (length < 0.001 || depth > 0.56) {
        key = [axis, Math.sign(a[axis]), x, y, 'core'].join(',')
        distance = length
      } else {
        const ax = (dx * 2.4) / length,
          ay = (dy * 2.4) / length
        const ring = depth < 0.03 ? 0 : depth < 0.1 ? 1 : depth < 0.35 ? 2 : 3
        key = [axis, Math.sign(a[axis]), x, y, ring, cell(ax), cell(ay)].join(',')
        distance = error(ax) + error(ay) + Math.abs(depth - [0, 0.084, 0.122, 0.472][ring])
      }
    } else {
      // The outer bevel is unchanged. Drop only collinear strip vertices.
      distance = 0
      key =
        'edge' +
        a
          .map((n) => {
            if (Math.abs(n) > 7.201) return Math.round(n * 1000)
            distance += error(n)
            return cell(n)
          })
          .join(',')
    }
    let group = groups.get(key)
    if (!group) {
      group = { vertex: i, error: distance }
      groups.set(key, group)
    }
    if (distance < group.error) {
      group.error = distance
      group.vertex = i
    }
    refs.push(group)
  }
  const triangles = []
  for (let i = 0; i < index.length; i += 3) {
    const a = refs[index[i]].vertex,
      b = refs[index[i + 1]].vertex,
      c = refs[index[i + 2]].vertex
    if (a !== b && b !== c && a !== c) triangles.push(a, b, c)
  }
  const mesh = new T.BufferGeometry()
  for (const [name, attribute] of Object.entries(source.attributes)) mesh.setAttribute(name, attribute)
  mesh.setIndex(triangles)
  return mesh
}

// A pip is recessed entirely inside the plane of its face. From the
// opposite side it is hidden even if a point on its inner wall faces us.
// Group the visible patches for each local camera octant. Vertices on a
// bevel are included from both adjacent directions. GPU attributes stay
// shared, including the normals and every triangle that can be seen.
export function dieViews(source: T.BufferGeometry) {
  const p = source.getAttribute('position')
  const visible = new Uint8Array(p.count)
  const sides = [0xaa, 0xcc, 0xf0]
  for (let i = 0; i < p.count; i++) {
    visible[i] = 255
    for (let j = 0; j < 3; j++) {
      const u = p.getComponent(i, j)
      if (
        Math.abs(u) > 0.00937 &&
        Math.abs(p.getComponent(i, (j + 1) % 3)) <= 0.007201 &&
        Math.abs(p.getComponent(i, (j + 2) % 3)) <= 0.007201
      )
        visible[i] = u > 0 ? sides[j] : ~sides[j]
    }
  }
  const indices = source.getIndex()!.array
  const views = Array.from({ length: 8 }, () => [] as number[])
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    const mask = visible[a] | visible[b] | visible[c]
    for (let j = 0; j < 8; j++) if (mask & (1 << j)) views[j].push(a, b, c)
  }
  source.computeBoundingSphere()
  return views.map((triangles) => {
    const mesh = new T.BufferGeometry()
    for (const [name, attribute] of Object.entries(source.attributes)) mesh.setAttribute(name, attribute)
    mesh.setIndex(triangles)
    mesh.boundingSphere = source.boundingSphere
    return mesh
  })
}

// All five contact patches and their five projected shadows share one
// texture. Pack the transformed corners and opacities into one draw call.
export class CastBatch extends T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> {
  private corner = new T.Vector3()
  constructor(map: T.Texture) {
    const g = new T.BufferGeometry()
    const indices: number[] = []
    const uv: number[] = []
    for (let n = 0; n < 40; n += 4) {
      indices.push(n, n + 2, n + 1, n + 2, n + 3, n + 1)
      uv.push(0, 1, 1, 1, 0, 0, 1, 0)
    }
    g.setIndex(indices)
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(120), 3).setUsage(T.DynamicDrawUsage))
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(160), 4).setUsage(T.DynamicDrawUsage))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    super(
      g,
      new T.MeshBasicMaterial({
        map,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    this.visible = false
    this.frustumCulled = false
  }

  pack(patches: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[]) {
    const position = this.geometry.getAttribute('position')
    const color = this.geometry.getAttribute('color')
    let n = 0
    for (const shade of patches) {
      if (!shade.visible) continue
      shade.updateMatrix()
      const corners = shade.geometry.getAttribute('position')
      for (let j = 0; j < 4; j++) {
        const p = this.corner.fromBufferAttribute(corners, j).applyMatrix4(shade.matrix)
        position.setXYZ(n, p.x, p.y, p.z)
        color.setXYZW(n++, 0, 0, 0, shade.material.opacity)
      }
      shade.visible = false
    }
    position.needsUpdate = color.needsUpdate = true
    this.geometry.setDrawRange(0, (n / 4) * 6)
    this.visible = n > 0
  }
}
