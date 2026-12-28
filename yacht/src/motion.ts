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
