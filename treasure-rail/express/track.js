import * as T from '../../billiards/vendor/three.module.min.js'
import { sample, fork, smooth, clamp, gems } from './ride.mjs'
const C = [0x007ffd, 0xf13727]
const bright = [0x5effff, 0xffd35e]
const { PI, sin, cos } = Math
// A reusable bridge kit. Boxes, pegs, bolts and beams are submitted by material
// rather than by sleeper. Woodgrain follows each plank's own long axis.
function grain() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 64
  const c = canvas.getContext('2d')
  c.fillStyle = '#fbdcb4'
  c.fillRect(0, 0, 256, 64)
  let seed = 13
  const rand = () => (seed = (16807 * seed) % 2147483647) / 2147483647
  for (let i = 0; i < 215; i++) {
    const y = rand() * 64,
      x = rand() * 320 - 100
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(x + 18, y + 3 * rand(), x + 70, y - rand() * 4, x + 110, y)
    c.strokeStyle = i % 3 ? 'rgba(68,20,6,.26)' : 'rgba(255,250,200,.45)'
    c.lineWidth = 0.4 + rand()
    c.stroke()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
function gemShape() {
  const geo = new T.OctahedronGeometry(0.62, 0)
  const a = geo.attributes.position
  for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) * 1.34)
  geo.computeVertexNormals()
  return geo
}
export function createTrack(scene, zone, soft=false) {
  const root = new T.Group()
  scene.add(root)
  const texture = grain()
  const shapes = [
    new T.BoxGeometry(1, 1, 1),
    new T.CylinderGeometry(0.5, 0.5, 1, 8),
    new T.SphereGeometry(0.5, 8, 6),
    gemShape(),
  ]
  const finishes = [
    new T.MeshStandardMaterial({ map: texture, roughness: 0.8 }),
    new T.MeshStandardMaterial({ metalness: 0.37, roughness: 0.42 }),
    new T.MeshBasicMaterial(),
    new T.MeshStandardMaterial({ roughness: 0.82 }),
  ]
  const batches = new Map(),
    temp = new T.Object3D(),
    up = new T.Vector3(0, 1, 0)
  function add(group, type, material, pos, scale, color, q) {
    if (!batches.has(group)) batches.set(group, new Map())
    const table = batches.get(group),
      id = type * 10 + material
    if (!table.has(id)) table.set(id, [])
    temp.position.copy(pos)
    temp.scale.set(...scale)
    temp.quaternion.copy(q)
    temp.updateMatrix()
    table.get(id).push([temp.matrix.clone(), new T.Color(color)])
  }
  function beam(group, a, b, r, color, mat = 1, type = 0) {
    const delta = b.clone().sub(a),
      len = delta.length()
    add(
      group,
      type,
      mat,
      a.clone().lerp(b, 0.5),
      [r, len + 0.012, r],
      color,
      new T.Quaternion().setFromUnitVectors(up, delta.normalize()),
    )
  }
  function coord(d, side) {
    const p = sample(d, side, zone)
    const q = new T.Quaternion().setFromEuler(new T.Euler(p.pitch, p.yaw, 0, 'YXZ'))
    const at = (x = 0, y = 0, z = 0) =>
      new T.Vector3(x, y, z).applyQuaternion(q).add(new T.Vector3(p.x, p.y, -d))
    return { q, at }
  }
  const emit = (group, d, side) => {
    const { at, q } = coord(d, side)
    return (x, y, z, w, h, l, color, m = 1, g = 0) => add(group, g, m, at(x, y, z), [w, h, l], color, q)
  }
  const dropped = [],
    signals = []
  // Swept steel sections with alternating painted shoulders, polished heads
  // and shadowed webs. Stations use a flared frog to separate the branches.
  function rail(group, side, a, b, offset, w, lo, hi, colors) {
    const xyz = [],
      rgb = [],
      indices = []
    const corners = [
      [-1, hi],
      [1, hi],
      [1, lo],
      [-1, lo],
    ]
    const steps = Math.ceil((b - a) * 1.5)
    const palette = colors.map((c) => new T.Color(c))
    for (let i = 0; i <= steps; i++) {
      const { at } = coord(a + ((b - a) * i) / steps, side)
      for (let j = 0; j < 4; j++) {
        for (const [dx, h] of [corners[j], corners[(j + 1) % 4]]) {
          const p = at(offset + dx * w * 0.5, h)
          xyz.push(...p.toArray())
          rgb.push(...palette[j].toArray())
        }
        const v = i * 8 + j * 2
        if (i < steps) indices.push(v, v + 1, v + 8, v + 1, v + 9, v + 8)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    let chunks = railMeshes.get(group)
    if (!chunks) {
      chunks = []
      railMeshes.set(group, chunks)
    }
    chunks.push(g)
  }
  const railMeshes = new Map()
  function span(group, side, begin, end) {
    for (const s of [-1, 1]) {
      const steel = [0xd2e4f0, 0x506075, 0x1a1a2b, 0x57687f]
      rail(group, side, begin, end, s * 0.74, 0.15, -0.09, 0, steel)
      rail(group, side, begin, end, s * 0.74, 0.09, -0.22, -0.09, [0x573b32, 0x393242, 0x231928, 0x493e43])
      rail(group, side, begin, end, s * 0.74, 0.23, -0.27, -0.22, [0x976452, 0x3d2836, 0x352836, 0x553343])
      rail(group, side, begin, end, s * 0.9, 0.28, -0.82, -0.45, [0x985335, 0x5b2b23, 0x2e2027, 0x4f241d])
    }
    const n = Math.round((end - begin) / 0.64)
    for (let i = 0; i < n; i++) {
      const d = begin + ((end - begin) * (i + 0.5)) / n
      const { q, at } = coord(d, side)
      const plank = emit(group, d, side)
      plank(
        0,
        -0.38,
        0,
        2.54 + 0.12 * sin(i * 4),
        0.22,
        0.49,
        [0xd29566, 0xb97c53, 0xe8a86e, 0xc47b45, 0xa4623b][i % 5],
        0,
      )
      for (const s of [-1, 1]) {
        plank(0.74 * s, -0.273, 0, 0.49, 0.04, 0.25, 0x35272a)
        plank(0.931 * s, -0.218, 0, 0.082, 0.07, 0.082, 0xeeb66d, 1, 1)
        if (i % 7 === 1 && begin !== 73) {
          plank(1.13 * s, -0.53, 0, 0.18, 0.66, 0.19, 0x523230, 0)
          plank(1.13 * s, -0.155, 0, 0.19, 0.1, 0.2, 0xf3b454)
          plank(1.13 * s, -0.09, 0, 0.128, 0.05, 0.124, side ? bright[(side + 1) / 2] : 0xffde7e, 2)
        }
        if (i % 10 === 1 && d < 100) {
          plank(0.98 * s, -8, 0, 0.42, 15.7, 0.48, 0x683c32, 0)
          plank(0.98 * s, -1.02, 0, 0.5, 0.3, 0.55, 0x263641)
          beam(group, at(-s * 0.98, -1), at(s * 0.98, -4), 0.22, 0x854726, 0)
          beam(group, at(s * 0.96, -3.4), at(s * 0.96, -0.5, -2.4), 0.28, 0x74402a, 0)
        }
      }
    }
  }
  span(root, 0, -12, fork)
  const lamps = [],
    signs = [],
    gatePosts = new T.Group(),
    gates = new T.Group()
  root.add(gates, gatePosts)
  function marker(d, side, isGate) {
    const idx = (side + 1) / 2,
      pos = coord(d, isGate ? side : 0)
    const x = (isGate ? 1.78 : 1.55) * side
    const build = emit(isGate ? gatePosts : root, d, isGate ? side : 0)
    const h = isGate ? 3.68 : 1.18
    build(x, h / 2 - 0.5, 0, 0.25, h + 1, 0.25, 0x793d28, 0)
    build(x, -0.72, 0, 1, 0.23, 0.35, 0x76341d, 0)
    for (const y of [-0.38, h - 0.52, h - 0.1]) build(x, y, 0, 0.29, 0.13, 0.29, 0xdea455)
    if (isGate) {
      const post = emit(gatePosts, d, side),
        board = emit(gates, d, side)
      for (const sign of [-1, 1]) {
        post(sign * 1.74, 1.5, 0, 0.36, 4.35, 0.36, 0x773921, 0)
        for (const y of [0, 2.73, 3.45]) post(sign * 1.74, y, 0, 0.46, 0.21, 0.46, 0xefbc60)
        beam(gatePosts, pos.at(sign * 1.7, 2.44), pos.at(sign * 0.92, 3.46), 0.24, 0x6f3720, 0)
      }
      board(0, 3.75, 0, 4.7, 0.45, 0.49, 0xb16d35, 0)
      board(0, 3.52, 0.04, 4.7, 0.077, 0.55, 0xf3be64)
      for (const [w, h, z, color, m] of [
        [2.87, 1.58, 0.3, 0x331d15, 3],
        [2.75, 1.46, 0.38, 0xfac983, 1],
        [2.59, 1.31, 0.44, C[idx], 3],
      ]) {
        board(0, 3.9, z, w, h, 0.12, color, m)
      }
      for (const sign of [-1, 1]) {
        for (const j of [-1, 1]) board(sign * 1.165, 3.9 + j * 0.53, 0.52, 0.11, 0.11, 0.052, 0xffdd9a, 1, 2)
      }
      for (const j of [-0.48, 0.2])
        for (const sign of [-1, 1]) {
          beam(
            gates,
            pos.at(j * side - 0.18 * side, 3.9 + sign * 0.38, 0.54),
            pos.at((j + 0.25) * side, 3.9, 0.54),
            0.17,
            0xffffdb,
            2,
          )
        }
      signs.push({ position: pos.at(0, 3.9, 0.54), side })
    }
    build(x, h + 0.03, 0, 0.45, 0.1, 0.42, 0x503027)
    build(x, h + 0.28, 0, 0.33, 0.43, 0.33, bright[idx], 2, 1)
    build(x, h + 0.53, 0, 0.54, 0.15, 0.48, 0x56312b)
    build(x, h + 0.66, 0, 0.29, 0.18, 0.25, 0xffc764, 1, 1)
    lamps.push([pos.at(x, h + 0.3, 0.1), idx])
  }
  for (const s of [-1, 1]) {
    span(root, s, fork, 73)
    const bridge = new T.Group()
    root.add(bridge)
    dropped.push(bridge)
    span(bridge, s, 73, 102)
    marker(67, s, true)
    for (let d = 4; d < fork; d += 9) marker(d, s, false)
    // Light strips on the selected branch share the actual shape of the rails.
    const group = new T.Group()
    root.add(group)
    const ps = []
    for (let i = 0; i <= 45; i++) {
      const d = 52 + i * 0.45
      const { at } = coord(d, s)
      for (const k of [-1, 1]) ps.push(...at(0.71 * s + k * 0.12, 0.024).toArray())
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(ps, 3))
    const ix = []
    for (let i = 0; i < 90; i += 2) ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    geometry.setIndex(ix)
    const mat = new T.MeshBasicMaterial({
      color: bright[(s + 1) / 2],
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
    group.add(new T.Mesh(geometry, mat))
    signals.push(group)
  }
  // Procedural lantern bloom, no postprocessing pass.
  const tex = document.createElement('canvas')
  tex.width = tex.height = 64
  const ctx = tex.getContext('2d'),
    grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.2, '#ffffffa0')
  grad.addColorStop(0.55, '#ffffff32')
  grad.addColorStop(1, '#ffffff00')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const flare = new T.CanvasTexture(tex)
  const lights = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: flare,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    lamps.length,
  )
  root.add(lights)
  lamps.forEach(([p, idx], i) => {
    lights.setColorAt(i, new T.Color(bright[idx]))
    temp.position.copy(p)
    temp.position.z += 0.15
    temp.rotation.set(0, 0, 0)
    temp.scale.setScalar(1.78)
    temp.updateMatrix()
    lights.setMatrixAt(i, temp.matrix)
  })
  const railMat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0.3,
    roughness: 0.39,
  })
  for (const [group, list] of railMeshes) {
    const merged = new T.BufferGeometry()
    const idx = []
    let offset = 0
    for (const attr of ['position', 'color', 'normal']) {
      const data = []
      for (const g of list) data.push(...g.attributes[attr].array)
      merged.setAttribute(attr, new T.Float32BufferAttribute(data, 3))
    }
    for (const g of list) {
      for (const i of g.index.array) idx.push(i + offset)
      offset += g.attributes.position.count
      g.dispose()
    }
    merged.setIndex(idx)
    group.add(new T.Mesh(merged, railMat))
  }
  const fade=[]
  for (const [group, batch] of batches) {
    for (const [id, items] of batch) {
      const inst = new T.InstancedMesh(shapes[Math.floor(id / 10)], finishes[id % 10], items.length)
      if(soft && items.length>24) {
        items.sort((a,b)=>b[0].elements[14]-a[0].elements[14])
        const limit=id===11?24:69
        fade.push([inst,items.map(([m])=>-m.elements[14]),limit])
      }
      items.forEach(([m, c], i) => {
        inst.setMatrixAt(i, m)
        inst.setColorAt(i, c)
      })
      if(soft)inst.computeBoundingSphere()
      group.add(inst)
    }
  }
  const reward = new T.Group()
  root.add(reward)
  const stone = new T.Mesh(
    shapes[3],
    new T.MeshStandardMaterial({
      color: gems[zone],
      flatShading: true,
      metalness: 0.22,
      roughness: 0.18,
      emissive: gems[zone],
      emissiveIntensity: 0.42,
    }),
  )
  reward.add(stone)
  const aura = new T.Sprite(
    new T.SpriteMaterial({ map: flare, blending: T.AdditiveBlending, color: gems[zone], depthWrite: false }),
  )
  aura.scale.setScalar(4.8)
  reward.add(aura)
  for (const r of [1.02, 1.14]) {
    const ring = new T.Mesh(
      new T.TorusGeometry(r, 0.028, 6, 48),
      new T.MeshBasicMaterial({ color: 0xffdf78 }),
    )
    ring.rotation.x = r > 1.1 ? 0.45 : -0.46
    reward.add(ring)
  }
  // A separate moving lintel leaves room for the chase camera.
  const portal = new T.Group()
  root.add(portal)
  const amber = new T.MeshBasicMaterial({ color: 0xffd782 })
  const pale = new T.MeshBasicMaterial({ color: 0xfffacf })
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: flare,
      blending: T.AdditiveBlending,
      color: gems[(zone + 1) % 5],
      depthWrite: false,
    }),
  )
  glow.scale.setScalar(11)
  portal.add(glow)
  for (const [r, w, m] of [
    [2.35, 0.11, amber],
    [2.19, 0.04, pale],
    [2.66, 0.035, pale],
  ]) {
    const ring = new T.Mesh(new T.TorusGeometry(r, w, 6, 70), m)
    portal.add(ring)
  }
  const crystals = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshStandardMaterial({
      color: gems[(zone + 1) % 5],
      emissive: gems[(zone + 1) % 5],
      emissiveIntensity: 0.56,
    }),
    16,
  )
  portal.add(crystals)
  for (let i = 0; i < 16; i++) {
    const a = (PI * i) / 8
    temp.position.set(2.67 * cos(a), 2.67 * sin(a), 0)
    temp.rotation.set(0, 0, a)
    temp.scale.set(i % 4 ? 0.22 : 0.54, i % 4 ? 0.14 : 0.26, 0.15)
    temp.updateMatrix()
    crystals.setMatrixAt(i, temp.matrix)
  }
  return {
    signs,
    update(t, s, fail, breakTime, win, d) {
      for(const [mesh,depth,limit] of fade){
        let i=mesh.count
        while(i>0&&depth[i-1]>d+limit)i--
        while(i<depth.length&&depth[i]<=d+limit)i++
        mesh.count=i
      }
      gates.position.y = 4 * smooth((d - 63) / 6)
      gates.visible = d < 71
      gatePosts.visible = lights.visible = d < 71
      portal.visible = win && zone < 4
      if (portal.visible) {
        portal.position.set(7 * s, 1.26, -98)
        portal.rotation.z = t * 0.71
        portal.scale.setScalar(0.81 + 0.18 * smooth((d - 78) / 8))
        glow.material.opacity = 0.72 + 0.24 * sin(9 * t)
      }
      for (let i = 0; i < 2; i++) {
        const chosen = s === i * 2 - 1,
          k = fail && chosen ? breakTime : 0
        dropped[i].rotation.z = s * 0.73 * smooth(k / 0.85) * (chosen ? 1 : 0)
        dropped[i].position.y = -17 * k * k - 7 * s * sin(dropped[i].rotation.z)
        signals[i].visible = chosen
        signals[i].children[0].material.opacity = 0.68 + sin(t * 11) * 0.25
      }
      reward.visible = win && d < 81.6
      reward.position.set(7 * s, 1.67 + 0.23 * sin(t * 4), -81.7)
      reward.rotation.y = t * 2.7
    },
    dispose() {
      root.removeFromParent()
      const objects = new Set([...shapes, ...finishes, texture, flare])
      root.traverse((o) => {
        if (o.isInstancedMesh) o.dispose()
        if (o.geometry) objects.add(o.geometry)
        if (o.material) objects.add(o.material)
      })
      for (const o of objects) o.dispose()
    },
  }
}
