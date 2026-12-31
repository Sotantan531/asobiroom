import * as T from '../billiards/vendor/three.module.min.js'

export const oak = [8, 8, 1016, 504],
  plain = [1344, 64, 1472, 192]
const px = new T.Vector3(),
  rot = new T.Euler(),
  rgb = new T.Color()
const pi = Math.PI

// Lightmap UVs are generated alongside the meshes. Re-run bake-room.py when
// changing dimensions or geometry. A two-texel rim separates nearby charts.
const LIGHT_WIDTH = 2048,
  LIGHT_HEIGHT = 1280
export function packLightmap(charts) {
  let x = 0,
    y = 0,
    row = 0
  charts.sort((a, b) => b.h - a.h || b.w - a.w)
  for (const { owner, start, end, tex, w, h } of charts) {
    if (x + w > LIGHT_WIDTH) {
      y += row
      x = row = 0
    }
    row = Math.max(h, row)
    const { src, dst } = owner
    const du = (w - 5) / (tex[2] - tex[0]),
      dv = (h - 5) / (tex[3] - tex[1])
    for (let i = start; i < end; i += 2) {
      dst[i] = (x + 2.5 + (src[i] * 1536 - tex[0]) * du) / LIGHT_WIDTH
      dst[i + 1] = (y + 2.5 + ((1 - src[i + 1]) * 1536 - tex[1]) * dv) / LIGHT_HEIGHT
    }
    x += w
  }
  charts.length = 0
}

// Merge the woodwork and furniture by spatial section to reduce draw calls.
// Bent worktops and valances use the same rail as the player.
export class Section {
  constructor(charts, density) {
    this.charts = charts
    this.layout = {}
    this.density = density
    this.pos = []
    this.col = []
    this.uv = []
    this.index = []
    this.cuts = []
    this.matrix = new T.Matrix4()
  }

  cut() {
    this.cuts.push(this.index.length)
  }

  chart(base, tex, width, height) {
    // Quantise the physical size, allowing for trigonometry near half a pixel.
    const span = (n) => 5 + Math.max(1, Math.round(n * this.density + 0.00001))
    this.charts.push({
      owner: this.layout,
      start: base * 2,
      end: this.uv.length,
      tex,
      w: span(width),
      h: span(height),
    })
  }

  frame(x, y, z, yaw, fn, pitch = 0, roll = 0) {
    const old = this.matrix
    const m = new T.Matrix4().makeRotationFromEuler(rot.set(pitch, yaw, roll, 'YXZ'))
    this.matrix = m.setPosition(x, y, z).premultiply(old)
    fn()
    this.matrix = old
  }

  point(x, y, z, u, v, l = 1) {
    px.set(x, y, z).applyMatrix4(this.matrix)
    this.pos.push(px.x, px.y, px.z)
    this.col.push(rgb.r * l, rgb.g * l, rgb.b * l)
    this.uv.push(u / 1536, 1 - v / 1536)
  }

  quad(a, b, c, d, color, tex = plain, lo = 1, hi = 1, vertical = false) {
    const base = this.pos.length / 3
    const [u, v, r, t] = tex
    rgb.setHex(color)
    this.point(...a, u, vertical ? v : t, lo)
    this.point(...b, vertical ? u : r, t, lo)
    this.point(...c, r, vertical ? t : v, hi)
    this.point(...d, vertical ? r : u, v, hi)
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3)
    if (this.charts) {
      const dist = (p) => Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2])
      this.chart(base, tex, dist(vertical ? d : b), dist(vertical ? b : d))
    }
  }

  panel(x, y, z, width, height, tex, color = 0xffffff, lo = 1, hi = 1) {
    const a = x - width / 2,
      b = x + width / 2,
      c = y - height / 2,
      d = y + height / 2
    this.quad([a, c, z], [b, c, z], [b, d, z], [a, d, z], color, tex, lo, hi)
  }

  box(x, y, z, width, height, depth, color, tex = plain, shade = 1) {
    const a = x - width / 2,
      b = x + width / 2,
      c = y - height / 2,
      d = y + height / 2
    const e = z - depth / 2,
      f = z + depth / 2
    const left = [a, c, e],
      right = [b, c, e],
      front = [b, c, f],
      corner = [a, c, f]
    const tl = [a, d, e],
      tr = [b, d, e],
      tf = [b, d, f],
      tc = [a, d, f]
    const upright = height > Math.max(width, depth)
    const lo = shade * (upright ? 0.65 : 0.81)
    this.quad(corner, front, tf, tc, color, tex, lo, shade, upright)
    this.quad(right, left, tl, tr, color, tex, lo, shade, upright)
    this.quad(front, right, tr, tf, color, tex, lo, shade, upright)
    this.quad(left, corner, tc, tl, color, tex, lo, shade, upright)
    this.quad(tc, tf, tr, tl, color, tex, shade, shade, depth > width)
    this.quad(left, right, front, corner, color, tex, lo * 0.84, lo * 0.84)
  }

  // A radial profile with an optional closed centre for liquid, shade and lid surfaces.
  turn(x, y, z, profile, color, tex = plain, count = 12) {
    const base = this.pos.length / 3,
      n = profile.length
    rgb.setHex(color)
    for (let i = 0; i <= count; i++) {
      const t = i / count,
        angle = (t - 0.5) * 2 * pi,
        sx = Math.sin(angle),
        sz = Math.cos(angle)
      for (let j = 0; j < n; j++) {
        const [r, h, l = 1] = profile[j]
        this.point(
          x + r * sx,
          y + h,
          z + r * sz,
          tex[0] + t * (tex[2] - tex[0]),
          tex[3] + (j / (n - 1)) * (tex[1] - tex[3]),
          l,
        )
        if (!i || !j) continue
        const k = base + i * n + j
        if (profile[j - 1][0]) this.index.push(k - n - 1, k - 1, k)
        if (r) this.index.push(k - n - 1, k, k - n)
      }
    }
    if (this.charts) {
      let w = 0,
        h = 0
      for (let i = 0; i < n; i++) {
        w = Math.max(w, profile[i][0])
        if (i) h += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1])
      }
      this.chart(base, tex, 2 * pi * w, h)
    }
  }

  band(track, start, width, side, profile, color, tex = oak, light = 1) {
    const n = profile.length,
      base = this.pos.length / 3
    const count = Math.ceil(width / 0.145)
    rgb.setHex(color)
    for (let i = 0; i <= count; i++) {
      const f = i / count,
        p = track(start + f * width)
      const dx = side * Math.cos(p.yaw),
        dz = -side * Math.sin(p.yaw)
      for (let j = 0; j < n; j++) {
        const [r, h, shade, v] = profile[j]
        this.point(
          p.x + r * dx,
          h,
          p.z + r * dz,
          tex[0] + f * (tex[2] - tex[0]),
          tex[1] + v * (tex[3] - tex[1]),
          shade * light,
        )
        if (!i || !j) continue
        const k = base + i * n + j
        if (side === 1) this.index.push(k - n - 1, k - n, k, k - n - 1, k, k - 1)
        else this.index.push(k - n - 1, k, k - n, k - n - 1, k - 1, k)
      }
    }
    if (this.charts) {
      let h = 0
      for (let i = 1; i < n; i++)
        h += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1])
      this.chart(base, tex, width, h)
    }
  }

  mesh(material) {
    if (!this.index.length) return null
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.col, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    if (this.charts) {
      this.layout.src = geometry.attributes.uv.array
      this.layout.dst = new Float32Array(this.uv.length)
      geometry.setAttribute('uv1', new T.BufferAttribute(this.layout.dst, 2))
    }
    geometry.setIndex(this.index)
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    return new T.Mesh(geometry, material)
  }
}

// Keep one draw per material per section. Only when crossing a visibility
// boundary is the small element buffer repacked. Vertices never move.
export function prepareCells(section, mesh, frame) {
  const geometry = mesh.geometry
  const cells = []
  let start = 0
  for (const end of [...section.cuts, section.index.length]) {
    if (start === end) continue
    const box = new T.Box3()
    const index = geometry.index.array
    const pos = geometry.attributes.position
    for (let i = start; i < end; i++) box.expandByPoint(px.fromBufferAttribute(pos, index[i]))
    cells.push({ box: box.applyMatrix4(frame).expandByScalar(0.001), first: start, last: end, active: true })
    start = end
  }
  // The smaller bounds are tested in world space each frame.
  mesh.frustumCulled = false
  if (cells.length > 1) geometry.index.setUsage(T.DynamicDrawUsage)
  const source = cells.length > 1 ? geometry.index.array.slice() : null
  if (source) for (const c of cells) c.indices = source.subarray(c.first, c.last)
  return (frustum) => {
    let changed = false
    for (const c of cells) {
      const active = !frustum || frustum.intersectsBox(c.box)
      if (active !== c.active) {
        c.active = active
        changed = true
      }
    }
    if (!changed) return
    if (!source) {
      mesh.visible = cells[0].active
      return
    }
    let n = 0
    for (const c of cells) {
      if (!c.active) continue
      geometry.index.array.set(c.indices, n)
      n += c.indices.length
    }
    mesh.visible = n > 0
    if (n) {
      geometry.setDrawRange(0, n)
      geometry.index.needsUpdate = true
    }
  }
}
