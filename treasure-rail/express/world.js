import * as T from '../../billiards/vendor/three.module.min.js'
import { atmosphere } from './atmosphere.js'

const { PI, sin, cos, min, floor } = Math
const tau = PI * 2
const mix = (a, b, u) => a + (b - a) * u

// All the islands, columns, leaves and cascades live in the same coordinates as
// the rails. Bucket static faces by surface and depth for cheap frustum culling.
function terrain(root, sky, soft) {
  const batches = new Map(),
    paints = new Map()
  function paint(hex) {
    if (!paints.has(hex)) paints.set(hex, new T.Color(hex))
    return paints.get(hex)
  }
  function batch(kind, z) {
    const bin = kind + floor((12 - z) / (soft ? 19 : 42))
    if (!batches.has(bin)) batches.set(bin, { pos: [], tint: [], st: [], idx: [], kind })
    return batches.get(bin)
  }
  function vert(b, p, c, value = 1, u = 0, v = 0) {
    const i = b.pos.length / 3
    const paintColor = paint(c)
    b.pos.push(p[0], p[1], p[2])
    b.tint.push(paintColor.r * value, paintColor.g * value, paintColor.b * value)
    if (b.kind === 'LEAVES' || b.kind === 'FALL') b.st.push(u, v)
    return i
  }
  // Profile points are [height, width scale, bounce, optional x and z offsets].
  // The shader uses surface derivatives. That lets adjacent facets share
  // vertices without losing their sharp edges or needing a normals buffer.
  function loft(kind, x, y, z, profile, outline, c, turn = 0) {
    const b = batch(kind, z),
      n = outline.length
    const co = cos(turn),
      si = sin(turn)
    const start = b.pos.length / 3
    for (let j = 0; j < profile.length; j++) {
      const [h, r, gain, dx = 0, dz = 0] = profile[j]
      const row = start + j * n
      for (let i = 0; i < n; i++) {
        const u = outline[i][0],
          v = outline[i][1]
        const a = vert(b, [x + dx + (u * co - v * si) * r, y + h, z + dz + (v * co + u * si) * r], c, gain)
        const k = row + ((i + 1) % n)
        if (j) b.idx.push(a - n, a, k, a - n, k, k - n)
        if (i > 0 && i < n - 1) {
          if (j === 0 && y + h > -12) b.idx.push(row, a, k)
          if (j === profile.length - 1) b.idx.push(row, k, a)
        }
      }
    }
  }
  function finish() {
    const materials = new Map()
    for (const b of batches.values()) {
      const g = new T.BufferGeometry()
      g.setIndex(b.idx)
      g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(b.tint, 3))
      if (b.st.length) g.setAttribute('uv', new T.Float32BufferAttribute(b.st, 2))
      g.computeBoundingBox()
      if (!materials.has(b.kind)) materials.set(b.kind, sky.material(b.kind))
      const mesh = new T.Mesh(g, materials.get(b.kind))
      mesh.name = b.kind
      mesh.userData.horizon = b.kind === 'LEAVES' ? (soft ? 41 : 82) : (soft ? 87 : 135)
      root.add(mesh)
    }
    batches.clear()
    paints.clear()
  }
  return { batch, vert, loft, finish }
}

export function createWorld(scene, zone, soft=false) {
  let seed = 73014 + zone * 337
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  const range = (a, b) => mix(a, b, random())
  const pick = (a) => a[floor(random() * a.length)]
  const canyon = zone === 0,
    temple = zone === 1,
    cavern = zone === 2,
    lava = zone === 3,
    skyland = zone === 4
  const group = new T.Group()
  group.name = 'Treasure Rail landscape'
  scene.add(group)
  const sky = atmosphere(scene, group, zone, random, soft)
  const { batch, vert, loft, finish } = terrain(group, sky, soft)
  const green = skyland
    ? [0x17bb79, 0x1ed69c, 0xb9ef59, 0x21a56a]
    : temple
      ? [0x11655c, 0x236640, 0x73962b, 0x499137]
      : [0x178b44, 0x46ca42, 0x86df2e, 0x168d64]
  const stone = [
    [0xb45a39, 0xd87041, 0x993f29, 0xa54d39, 0xca5931],
    [0x9c4534, 0xb65538, 0xeb9152, 0xb86b47],
    [0x182564, 0x143867, 0x192554, 0x335581],
    [0x352137, 0x4e2931, 0x351d2b, 0x602833],
    [0x5d6391, 0x7e7eb0, 0x706999, 0x8276a6],
  ][zone]
  const glows = []
  function ellipse(w, d, n = 8, rough = 0) {
    const shape = []
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n,
        r = rough ? range(1 - rough, 1 + rough) : 1
      shape.push([w * r * cos(a), d * r * sin(a)])
    }
    return shape
  }
  function brick(x, y, z, w, h, d, c, turn = 0, kind = 'STONE') {
    const a = w * 0.5,
      l = d * 0.5,
      b = min(0.22, a * 0.29, l * 0.29),
      bevel = min(h * 0.19, b * 0.62)
    loft(
      kind,
      x,
      y,
      z,
      [
        [0, 0.96, 0.47],
        [bevel, 1, 0.83],
        [h - bevel, 1, 1.05],
        [h, 0.94, 1.15],
      ],
      [
        [-a + b, -l],
        [a - b, -l],
        [a, -l + b],
        [a, l - b],
        [a - b, l],
        [-a + b, l],
        [-a, l - b],
        [-a, -l + b],
      ],
      c,
      turn,
    )
  }
  function mound(x, y, z, w, h, c, kind = 'STONE', squash = 1) {
    loft(
      kind,
      x,
      y,
      z,
      [
        [-h * 0.62, 0.5, 0.34],
        [-h * 0.16, 1, 0.69],
        [h * 0.41, 0.83, 1],
        [h * 0.65, 0.39, 1.1],
      ],
      ellipse(w, w * squash, 7, 0.15),
      c,
      range(0, 2),
    )
  }
  function blade(x, y, z, angle, length, width, rise, sag, c, slices = 4, feather = false) {
    const b = batch('LEAVES', z),
      co = cos(angle),
      si = sin(angle)
    let last
    for (let i = 0; i <= slices; i++) {
      const f = i / slices,
        span = width * (0.021 + sin(PI * f ** 0.86) ** 0.75) * (feather && i % 2 ? 0.65 : 1)
      const h = rise * f - sag * f * f
      const a = x + co * length * f,
        v = z + si * length * f
      const l = vert(b, [a + si * span, y + h - span * 0.29, v - co * span], c, 0.3 + 0.78 * f, f, -1)
      vert(b, [a, y + h, v], c, 0.39 + 0.96 * f, f, 0)
      vert(b, [a - si * span, y + h - span * 0.34, v + co * span], c, 0.43 + 0.9 * f, f, 1)
      if (i > 0)
        b.idx.push(last, last + 1, l, l, last + 1, l + 1, last + 1, last + 2, l + 1, l + 1, last + 2, l + 2)
      last = l
    }
  }
  function bromeliad(x, y, z, size, hue) {
    const c = pick(green)
    for (let i = 0; i < 6; i++) {
      const r = size * range(0.55, 1.17)
      blade(x, y, z, i * 2.399, r, r * 0.28, r * 1.6, r * range(0.9, 1.81), hue || c, 2)
    }
    if (!hue && random() < 0.27) {
      const color = pick([0xff2d31, 0xffbe22, 0xff6656])
      for (let i = 0; i < 6; i++)
        blade(
          x,
          y + size * 0.22,
          z,
          (tau * i) / 6,
          size * 0.43,
          size * 0.14,
          size * 0.7,
          size * 0.31,
          color,
          2,
        )
    }
  }
  function palm(x, y, z, h, side) {
    const bend = h * range(0.035, 0.18) * side
    const pts = []
    for (let j = 0; j <= 12; j++) {
      const f = j / 12
      pts.push([
        h * f,
        1 - f * 0.4 + (j % 2) * 0.15,
        j % 2 ? 0.95 : 0.58,
        bend * f * (1.8 - 0.8 * f),
        sin(f * 4) * 0.12,
      ])
    }
    loft('STONE', x, y, z, pts, ellipse(h * 0.043, h * 0.043, 6), 0x784231)
    const spin = range(0, tau)
    for (let i = 0; i < 10; i++) {
      const inward = Math.max(0.001, side * cos(spin + i * 2.399))
      const spread = Math.max(1, Math.abs(x + bend) - (z < -50 ? 11.16 : 3.58))
      const span = min(h * range(0.48, 0.84), spread / inward)
      blade(
        x + bend,
        y + h,
        z - 0.09,
        spin + i * 2.399,
        span,
        h * 0.122,
        span * (i < 6 ? 1.48 : 0.95),
        span * range(1.01, 1.54),
        pick(green),
        7,
        true,
      )
    }
    mound(x + bend, y + h - 0.14, z, h * 0.071, h * 0.13, 0x72331f)
  }
  function tendrils(x, y, z, side, length, n = 2) {
    for (let j = 0; j < n; j++) {
      const fall = length * range(0.5, 1),
        start = z + j * 0.39
      const pts = []
      for (let i = 0; i <= 8; i++) {
        const dx = side * 0.27 * sin(i * 0.5),
          dz = 0.12 * sin(j + i * 1.4),
          cy = (-i * fall) / 8
        pts.unshift([cy, 1 - i * 0.09, 0.91, dx, dz])
        if (i > 0 && i < 8)
          blade(
            x + dx,
            y + cy,
            start + dz,
            ((i + j) % 2 ? 1 : -1) * 1.48 + range(-0.48, 0.48),
            range(0.18, 0.48),
            0.15,
            -0.19,
            0.21,
            pick(green),
            2,
          )
      }
      loft('STONE', x, y, start, pts, ellipse(0.056, 0.056, 4), 0x277044)
    }
  }
  // Crystal prisms are six independent facets, tapering from a dark rooted
  // base to a second faceted cap, with a bright inner reflection.
  function crystal(x, y, z, h, dx, dz, color) {
    const shape = ellipse(h * range(0.109, 0.19), h * 0.157, 6)
    loft(
      'GEMS',
      x,
      y,
      z,
      [
        [0, 1, 0.12],
        [h * 0.25, 0.96, 0.41, dx * 0.25, dz * 0.25],
        [h * 0.78, 0.9, 1.03, dx * 0.78, dz * 0.78],
        [h, 0.012, 1.88, dx, dz],
      ],
      shape,
      color,
      random(),
    )
    if (h > 1.65) glows.push([x + dx, y + h, z + dz, h * 0.44, color])
  }
  function cluster(x, y, z, h) {
    const hue = pick([0x20ddff, 0x098aff, 0x7251ff, 0x16f5e9])
    for (let i = 0; i < 6; i++) {
      const angle = 2.4 * i,
        k = i === 0 ? 1 : range(0.26, 0.76)
      crystal(
        x + h * 0.13 * cos(angle),
        y,
        z + h * 0.13 * sin(angle),
        h * k,
        h * (1 - k) * 0.64 * cos(angle),
        h * (1 - k) * 0.65 * sin(angle),
        i % 2 ? hue : pick([0x27a6ff, 0xbf51ff, 0x54edff]),
      )
    }
  }
  // Water accelerates down the rounded lip, separating into bands near the
  // plunge pool. The fall is a swept mesh with an animated flow field.
  function cascade(x, y, z, side, w, island = false) {
    const b = batch('FALL', z)
    const span = y + 11.94
    for (let j = 0; j < 4; j++) {
      const a = (j / 4 - 0.5) * w,
        width = w * range(0.21, 0.32),
        offset = range(-0.23, 0.23)
      let last
      for (let i = 0; i <= 12; i++) {
        const f = i / 12,
          drop = f * f * span
        const push = 0.03 + f * min(2.9, span * 0.18) + offset
        const u = x - side * push
        const v = z + 0.3 * push
        const cx = (k) => [u + side * k * 0.39, y - drop, v + k]
        const k = vert(b, cx(a - width * f * 0.12), 0xffffff, 1, j * 0.25, f)
        vert(b, cx(a + width + width * f * 0.12), 0xffffff, 1, (j + 1) * 0.25, f)
        if (i) b.idx.push(last, last + 1, k + 1, k + 1, k, last)
        last = k
      }
    }
    if (!island) {
      for (let i = 0; i < 11; i++) {
        const k = range(-w * 0.72, w * 0.72)
        const px = x - side * min(2.9, span * 0.18) + k * side * 0.39
        mound(
          px,
          -11.45,
          z + k + 0.94,
          range(0.65, 1.69),
          range(0.75, 2.8),
          lava ? 0xfc5808 : 0xcbfaff,
          'CLOUD',
        )
        glows.push([px, -10.97, z + k + 0.94, 3.8, lava ? 0xff4709 : 0xa0faff])
      }
    }
    glows.push([x, y, z, w * 0.73, lava ? 0xff440a : 0xc3feff])
  }
  function shelf(x, y, z, r, h, count = 1) {
    const shape = ellipse(r, r * 1.04, 9, 0.14)
    const c = pick(stone)
    const turn = random() * tau
    for (let j = 0; j < count; j++) {
      const size = range(0.91, 1.05),
        gap = y - h + (j * h) / count
      const hh = (h / count) * 1.016
      loft(
        'STONE',
        x,
        gap,
        z,
        [
          [0, 0.82 * size, 0.28],
          [hh * 0.16, size, 0.51],
          [hh * 0.85, size * 0.98, 1.02],
          [hh, 0.93 * size, 1.17],
        ],
        shape,
        j === 0 ? c : pick(stone),
        turn,
      )
    }
    if (!lava && !cavern) {
      loft(
        'STONE',
        x,
        y - 0.58,
        z,
        [
          [0, 0.81, 0.37],
          [0.24, 0.95, 0.72],
          [0.64, 0.9, 1.05],
          [0.8, 0.81, 1.27],
        ],
        shape,
        pick(green),
        turn,
      )
    }
  }
  // Each route has a near silhouette, a mid-distance band and a distant ridge.
  // The natural banks open ahead of the switch so both routes remain visible.
  const corridor = (d) => (d < 43 ? 4 : d < 56 ? 4 + (d - 43) * 0.6 : 11.8)
  for (const side of [-1, 1]) {
    if (!skyland)
      for (let d = -9; d < 163; d += range(7, 12)) {
        const w = range(8, 15),
          y = range(9, 27) + sin(d * 0.073) * 9
        const x = side * (corridor(d) + w + range(10, 16))
        shelf(x, y, -d, w, y + 15, canyon ? 4 : 3)
        if (canyon || temple)
          for (let j = 0; j < 3; j++)
            mound(x + range(-6, 6), y, -d + range(-5, 5), range(2, 5), range(1, 4), pick(green))
      }
    for (let d = -7; d < 154; d += range(5, 8)) {
      const w = range(3.1, 5.8),
        z = -d
      const x = side * (corridor(d + 6) + w * 1.13 + range(0.8, 3.5))
      const y = range(-3.8, 6.6) + sin(d * 0.195 + side) * 3.2
      if (!skyland) {
        shelf(x, y, z, w, y + 14, lava ? 1 : floor(range(2, 5)))
        if (canyon || temple) {
          for (let i = 0; i < 5; i++) {
            const p = x - side * w * range(0.1, 0.75),
              v = z + range(-w * 0.57, w * 0.57)
            if (i < 3) mound(p, y + 0.3, v, range(0.6, 1.6), range(0.82, 2.17), pick(green))
            else bromeliad(p, y + 0.2, v, range(0.54, 1.41))
          }
          if (random() < 0.78) palm(x - side * w * 0.52, y, z, range(3, 6.6), -side)
          if (random() < 0.86) tendrils(x - side * w * 0.94, y, z - side * w * 0.23, side, range(2.7, 6))
        }
        if (cavern) cluster(x - side * w * 0.42, y - 0.46, z, range(2, 9.9))
      }
      if (!skyland && random() < 0.83) {
        const w2 = range(1.3, 2.75),
          px = side * (corridor(d + 3) + w2 + 1.75),
          py = range(-8.6, -1.9)
        shelf(px, py, z, w2, py + 13, lava ? 1 : 2)
        if (cavern) cluster(px + side * 0.36, py - 0.19, z, range(3, 7))
        if (canyon || temple) {
          bromeliad(px, py + 0.1, z, range(1, 2.5))
          if (random() < 0.45) palm(px, py, z, range(3, 5), -side)
        }
      }
    }
  }
  function river(side, d, h, w) {
    const rim = corridor(d + 4) + w * 0.24 + 2.14
    const x = side * rim,
      z = -d
    shelf(x + side * w * 0.94, h - 0.24, z, w * 1.15, h + 14, lava ? 1 : 3)
    cascade(x, h, z, side, w)
    if (!lava) {
      palm(x + side * w * 0.83, h, z - 0.55 * w, 4.9, -side)
      bromeliad(x + side * w * 0.49, h, z + w * 0.55, 1.4)
    }
  }
  // Chunky arches with staggered keystones and trailing vegetation.
  function arch(z, rise, radius) {
    for (const side of [-1, 1]) {
      const x = radius * side
      shelf(x, rise, z, 2.4, rise + 13, 4)
      for (let i = 0; i < 6; i++) {
        const f = i / 6
        const u = x * (1 - f),
          y = rise + 4 * f - 1.2 * f * f
        const size = radius / 8 + 1.42
        mound(u, y, z, size, 3.6, pick(stone), 'STONE', 1.15)
        mound(u, y + 1.42, z + 0.28, size, 1.43, pick(green))
        if (i < 4) tendrils(u, y + 0.9, z + 1.83, side, range(2.75, 4.65), 2)
        if (i % 2 === 1) bromeliad(u, y + 1.3, z, 0.97)
      }
    }
    mound(0, rise + 3.01, z, 2, 3.7, 0xb96639)
    mound(0, rise + 4.92, z, 2.4, 2.5, 0x57af39)
  }
  if (canyon) {
    for (const [s, d, h, w] of [
      [-1, 13, 9, 3],
      [1, 23, 12, 4.4],
      [-1, 37, 12, 5],
      [1, 48, 10, 4.5],
      [-1, 66, 8, 5],
      [1, 78, 14, 8],
      [-1, 94, 11, 7],
      [1, 117, 21, 11],
      [-1, 135, 17, 14],
    ])
      river(s, d, h, w)
    arch(-31, 7.1, 7.4)
    arch(-103, 11.4, 14.3)
    // Foreground branches frame the entry shot rather than crossing the rails.
    for (const [side, d, y, h] of [
      [-1, 5, -0.92, 4.74],
      [1, 4.8, -1.39, 4.23],
      [-1, 19, 0.52, 3.58],
      [1, 11, -2.24, 4.71],
    ]) {
      const x = side * 6.21
      shelf(x, y, -d, 1.94, y + 13, 3)
      palm(x, y, -d, h, -side)
      for (let i = 0; i < 4; i++)
        bromeliad(x - side * (0.41 + i * 0.27), y + 0.16, -d + 1.25 - i * 0.74, 0.86 + i * 0.18)
      tendrils(x - side * 1.8, y, -d, side, 3.2)
    }
    // Lush stepped headwaters behind the finish line. These waterfalls face
    // the camera, in contrast to the longitudinal falls along the cliff walls.
    for (let j = -3; j <= 3; j++) {
      const x = j * 9.3,
        z = -159 + cos(j * 1.79) * 5,
        h = 13 + sin(j * 3.2 + 1.12) * 6
      shelf(x, h, z, 8, h + 14, 5)
      palm(x - 3.1, h, z + 2.67, 6, 1)
      palm(x + 1.2, h, z + 2.1, 4, -1)
      for (let i = 0; i < 5; i++)
        mound(x + range(-5, 5), h + 0.5, z + range(-3.5, 3.5), range(2.1, 4.4), range(1, 3), pick(green))
      if (j % 2 === 0) {
        const b = batch('FALL', z)
        for (let i = 0; i <= 15; i++) {
          const f = i / 15,
            xx = x + cos(f * 4) * 0.4,
            yy = h - 0.54 - (h + 11.5) * f * f,
            zz = z + 6 + 5.1 * f ** 0.47
          const k = vert(b, [xx - 3.5, yy, zz], 0xffffff, 1, 0, f)
          vert(b, [xx + 2.4, yy, zz + 0.15], 0xffffff, 1, 1, f)
          if (i) b.idx.push(k - 2, k - 1, k + 1, k + 1, k, k - 2)
        }
        for (let i = -3; i <= 3; i++) mound(x + i, -11.23, z + 11.9, 2, range(2, 4), 0xb5fbff, 'CLOUD')
      }
    }
  }
  // Gilded rings and sun discs, recessed gem settings and carved diamond friezes.
  function sunWheel(x, y, z, r, turn = 0) {
    const shape = batch('GOLD', z)
    const co = cos(turn),
      si = sin(turn)
    function bladePoint(a, rho, depth) {
      return [
        x + r * (cos(a) * rho * co - si * depth),
        y + r * sin(a) * rho,
        z + r * (cos(a) * rho * si + co * depth),
      ]
    }
    for (let j = 0; j < 32; j++) {
      const a = (tau * j) / 32,
        b = a + tau / 32
      for (const [u, v, t] of [
        [1, 0.945, 0.04],
        [0.907, 0.885, 0.03],
        [0.61, 0.555, 0.032],
      ]) {
        const i = vert(shape, bladePoint(a, u, 0), 0xff9e19, 1)
        vert(shape, bladePoint(a, v, t), 0xffda60, 1)
        vert(shape, bladePoint(b, v, t), 0xffcc30, 1)
        vert(shape, bladePoint(b, u, 0), 0xffab19, 1)
        shape.idx.push(i, i + 1, i + 2, i + 2, i + 3, i)
      }
      const l = vert(shape, bladePoint(a, 0.39, 0.015), 0xff971f, 1)
      vert(shape, bladePoint(b, 0.39, 0.015), 0xffac1c, 1)
      vert(shape, bladePoint((a + b) * 0.5, j % 4 === 0 ? 1.2 : j % 2 ? 0.57 : 0.85, 0.08), 0xffef66, 1.45)
      shape.idx.push(l, l + 1, l + 2)
    }
    const glow = batch('GLOW', z)
    for (let j = 0; j < 16; j++) {
      const a = (tau * j) / 16
      const i = vert(glow, bladePoint(a, 0.394, 0), 0xffbb21)
      vert(glow, bladePoint(a + tau / 16, 0.394, 0), 0xffef56)
      vert(glow, [x, y, z + 0.06], 0xfff9af)
      glow.idx.push(i, i + 1, i + 2)
    }
    glows.push([x, y, z + 0.23, r * 2.55, 0xffaf22])
  }
  function tower(x, y, z, w, h, overgrown, turn = 0) {
    const ochre = skyland ? 0xffebb4 : 0xd59051,
      dark = skyland ? 0xc08451 : 0x633123
    const col = skyland ? 0xfcf1cf : 0xcb7d46
    const co = cos(turn),
      si = sin(turn)
    function block(u, v, offset, width, height, d, c, kind) {
      brick(
        x + w * (u * co - offset * si),
        y + v,
        z + w * (offset * co + u * si),
        width * w,
        height,
        d * w,
        c,
        turn,
        kind,
      )
    }
    block(0, 0, 0, 1.2, 0.16 * h, 1.2, dark)
    const n = Math.max(2, Math.round((0.7 * h) / w))
    for (let i = 0; i < n; i++)
      block(0, 0.158 * h + (i * 0.68 * h) / n, 0, 1, (0.678 * h) / n, 1, i % 3 ? col : ochre)
    for (const offset of [0.138, 0.789, 0.89, 0.96]) block(0, offset * h, 0, 1.16, h * 0.04, 1.16, dark)
    block(0, 0.83 * h, 0, 1.28, h * 0.118, 1.28, ochre)
    for (const offset of [0.178, 0.783, 0.86, 0.941])
      block(0, offset * h, 0, 1.3, h * 0.015, 1.3, 0xffbd29, 'GOLD')
    for (const side of [-1, 1]) {
      block(side * 0.39, 0.19 * h, 0.52, 0.055, 0.59 * h, 0.05, dark)
      block(side * 0.33, 0.24 * h, 0.52, 0.048, 0.48 * h, 0.05, 0xffc237, 'GOLD')
    }
    // Turquoise and brass inlay under the etched sun disc.
    const inset = batch('GOLD', z)
    for (let j = 0; j < 3; j++) {
      const c = j === 1 ? 0x188f98 : 0xffca39,
        s = j === 0 ? 0.117 : j === 1 ? 0.095 : 0.041
      const h0 = y + 0.322 * h
      const point = (u, v) => [
        x + (u * co - (0.508 + 0.008 * j) * si) * w,
        h0 + v * w,
        z + (u * si + (0.508 + 0.008 * j) * co) * w,
      ]
      const k = vert(inset, point(-s, 0), c, 0.79)
      vert(inset, point(0, s * 1.84), c, 1.21)
      vert(inset, point(s, 0), c, 0.88)
      vert(inset, point(0, -s * 1.84), c, 0.59)
      inset.idx.push(k, k + 1, k + 2, k + 2, k + 3, k)
    }
    sunWheel(x - si * w * 0.54, y + 0.61 * h, z + co * w * 0.54, w * 0.26, turn)
    if (overgrown) {
      for (let i = 0; i < 3; i++)
        mound(x + range(-0.4, 0.4) * w, y + h, z + range(-0.4, 0.4) * w, w * 0.41, w * 0.46, pick(green))
      tendrils(x - si * w * 0.67, y + h, z + co * w * 0.67, x > 0 ? 1 : -1, h * 0.42)
    }
  }
  function shrine(x, y, z, w) {
    const dark = skyland ? 0xcf9959 : 0x8b3f28,
      c = skyland ? 0xffebcc : 0xf3ad59
    for (let i = 0; i < 7; i++) {
      brick(x, y + i * w * 0.08, z, w * (1 - i * 0.096), w * 0.081, w * (1 - i * 0.096), i % 2 ? dark : c)
      brick(
        x,
        y + i * w * 0.08 + w * 0.059,
        z,
        w * (1.01 - i * 0.096),
        w * 0.022,
        w * (1.01 - i * 0.096),
        0xffbd31,
        0,
        'GOLD',
      )
    }
    for (let j = 0; j < 16; j++) {
      const f = j / 16
      brick(x, y + 0.55 * w * f, z + 0.49 * w - 0.3 * w * f, w * 0.15, 0.035 * w, w * 0.045, 0xffd076)
    }
    for (const side of [-1, 1]) tower(x + side * w * 0.147, y + 0.56 * w, z, w * 0.081, w * 0.23, false)
    brick(x, y + 0.79 * w, z, w * 0.45, w * 0.061, w * 0.34, c)
    brick(x, y + 0.85 * w, z, w * 0.37, w * 0.041, w * 0.32, 0xffbb25, 0, 'GOLD')
    sunWheel(x, y + w * 1.14, z, w * 0.2)
  }
  if (temple) {
    for (const s of [-1, 1]) {
      for (let d = 10; d < 116; d += 11) {
        const x = s * (corridor(d + 2) + 2.46)
        const h = range(8.9, 15)
        brick(x, -14, -d, 3.86, 9.1, 3.86, 0x874332, s * 0.65)
        tower(x, -5, -d, 2.94, h, true, s * 0.65)
        if (d % 2 === 1) palm(x + s * 0.46, h - 5, -d, 4.1, -s)
      }
      for (const d of [23, 62, 94]) {
        const r = corridor(d + 1) + 2.41
        brick(s * r, -14, -d, 4.14, 10.1, 4.14, 0x713128)
        tower(s * r, -4, -d, 3.35, 12, true)
        brick(s * 0.505 * r, 8, -d, r * 1.14, 1.15, 2.44, 0xc17033)
        brick(s * 0.51 * r, 8.5, -d, r * 1.16, 0.14, 2.63, 0xfbd354, 0, 'GOLD')
        for (let i = 0; i < 3; i++) tendrils(s * (r - i * 0.69 - 0.35), 8.91, -d + 1.37, s, 4)
      }
    }
    for (const d of [23, 62, 94]) sunWheel(0, 8.52, -d + 1.46, 1.81)
    shrine(0, -9, -137, 38)
  }
  if (cavern || lava) {
    for (const side of [-1, 1])
      for (let d = -6; d < 139; d += range(2.7, 5.2)) {
        const x = side * (corridor(d + 3) + range(2.07, 3.2)),
          z = -d
        if (cavern) {
          if (random() > 0.38) cluster(x + side * 1.49, -6, z, range(3, 11))
          const w = range(0.92, 2.83)
          loft(
            'STONE',
            x,
            6,
            z,
            [
              [range(-3, 1), 0.04, 0.39],
              [5, 1, 0.63],
              [14, 1.57, 0.24],
            ],
            ellipse(w, w * 0.81, 6, 0.11),
            pick(stone),
          )
          for (let j = 0; j < 3; j++)
            crystal(
              x + range(-0.84, 0.84),
              10,
              z + range(-1, 1),
              -range(2, 7),
              -side * 1.4,
              range(-1, 1),
              0x276bed,
            )
        } else {
          const hh = range(5, 16),
            r = range(0.6, 2.2)
          const cross = ellipse(r, r, 6, 0.07)
          loft(
            'STONE',
            x,
            -13,
            z,
            [
              [0, 1, 0.52],
              [hh * 0.82, 1, 0.95],
              [hh, 0.91, 1.2],
            ],
            cross,
            pick(stone),
          )
          for (let j = 0; j < 2; j++) {
            const seam = range(0.27, 0.82) * hh
            loft(
              'GLOW',
              x,
              -13 + seam,
              z,
              [
                [0, 1.01, 1],
                [0.045 + r * 0.032, 1.01, 1],
              ],
              cross,
              0xff5c0e,
            )
          }
          if (random() > 0.54) glows.push([x + side * r, -6, z, 4.6, 0xff3501])
        }
      }
    if (cavern) {
      for (let d = -10; d < 151; d += 6) {
        mound(0, 18, -d, 27, 11, 0x172258, 'STONE', 0.32)
        for (let j = 0; j < 5; j++) {
          const x = range(-15, 15),
            z = -d + range(-2, 2)
          const r = range(0.56, 2.34)
          loft(
            'STONE',
            x,
            10,
            z,
            [
              [-range(0.84, 4.8), 0.06, 0.77],
              [4, 1, 0.78],
              [9, 1.5, 0.34],
            ],
            ellipse(r, r, 6, 0.14),
            0x223469,
          )
          if (random() < 0.65) crystal(x, 13, z, -range(2, 7), 0.49, 0, 0x4eb6ff)
        }
      }
      cluster(0, -9, -123, 21)
    } else {
      for (const [s, d] of [
        [1, 13],
        [-1, 25],
        [1, 34],
        [-1, 48],
        [1, 65],
        [-1, 82],
        [1, 103],
        [-1, 116],
      ])
        river(s, d, range(7, 21), range(2.2, 4.2))
      for (const side of [-1, 0, 1]) {
        const x = side * 29,
          z = -132 + side * 4,
          h = side ? 29 : 34
        loft(
          'STONE',
          x,
          -13,
          z,
          [
            [0, 1, 0.61],
            [h * 0.61, 0.45, 0.85],
            [h, 0.19, 1],
          ],
          ellipse(26, 17, 14, 0.13),
          0x5b2632,
        )
        mound(x, h - 13, z, 6, 1.8, 0xff6701, 'GLOW')
        glows.push([x, h - 12.2, z + 2, 21, 0xff5603])
        for (let j = 0; j < 6; j++) {
          mound(
            x + sin(j * 1.4) * 2.1,
            h - 10 + j * 2.33,
            z + cos(j * 1.5) * 2.1,
            2.6 + j * 1.2,
            5.5 + j * 0.8,
            0x612535,
            'CLOUD',
          )
        }
        // A negative speed denotes a ballistic cinder rather than drifting dust.
        for (let j = 0; j < 56; j++)
          glows.push([x, h - 12.2, z + 4.5, range(1.7, 4.9), 0xff711a, -range(0.22, 0.7)])
      }
    }
  }
  if (skyland) {
    for (const side of [-1, 1]) {
      for (let d = 4; d < 143; d += range(10, 16)) {
        const w = range(2.65, 6.1)
        const x = side * (corridor(d + 6) + w * 1.14 + range(1.45, 4.4))
        const y = range(-4.9, 6.68)
        const z = -d
        const shape = ellipse(w, w, 10, 0.12)
        loft(
          'STONE',
          x,
          y,
          z,
          [
            [-w * 1.76, 0.09, 0.2],
            [-w * 0.84, 0.55, 0.61],
            [-w * 0.31, 0.96, 0.94],
            [0, 1, 1.1],
          ],
          shape,
          pick(stone),
        )
        loft(
          'STONE',
          x,
          y,
          z,
          [
            [-0.7, 0.97, 0.38],
            [0, 1.03, 0.92],
            [0.39, 0.89, 1.2],
          ],
          shape,
          pick(green),
        )
        if (random() > 0.42) tower(x, y + 0.34, z, w * 0.55, w * 1.6, true, 0.43 * side)
        else palm(x, y + 0.26, z, w * 1.35, -side)
        for (let k = 0; k < 6; k++)
          bromeliad(x + w * 0.73 * cos(k), y + 0.33, z + w * 0.73 * sin(k), range(0.7, 1.32))
        if (random() > 0.4) cascade(x - side * w * 0.97, y + 0.072, z, side, w * 0.57, true)
        for (let i = 0; i < 5; i++) {
          const radius = range(0.31, 1.29)
          mound(
            x + range(-1.5, 1.5) * w,
            y - w * range(1.1, 1.9),
            z + range(-5, 5),
            radius,
            radius * 1.6,
            pick(stone),
          )
        }
      }
      for (let d = -10; d < 160; d += 8) {
        for (let j = 0; j < 5; j++) {
          const w = range(3, 9),
            x = side * range(4, 31),
            y = range(-13, -9)
          mound(x, y, -d + range(-4, 4), w, w, 0xb6e4ff, 'CLOUD')
        }
        if (random() > 0.5) sunWheel(side * range(22, 39), range(0, 18), -d, range(4, 9), side * 0.45)
      }
    }
    shelf(0, -5.6, -127, 20, 8, 3)
    shrine(0, -5.4, -127, 28)
  }
  finish()
  // Dust follows the moving air column, while larger halos stay attached to
  // their light sources. Both share one batch and a soft-edged sprite program.
  const points = [],
    params = [],
    tints = []
  function point(x, y, z, r, c, velocity) {
    points.push(x, y, z)
    params.push(r, velocity, random())
    const color = new T.Color(c)
    tints.push(color.r, color.g, color.b)
  }
  for (const [x, y, z, r, c, velocity = 0] of glows) point(x, y, z, r, c, velocity)
  const dustColors = [0xffee80, 0xffc542, 0x50eaff, 0xff8b24, 0xffeea5]
  for (let i = 0; i < 640; i++)
    point(
      range(-19, 19),
      range(-11, 14),
      -range(-6, 142),
      range(0.076, 0.245),
      dustColors[zone],
      range(0.26, 0.85) * (lava ? 4 : 1),
    )
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('params', new T.Float32BufferAttribute(params, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  const motes = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, density: { value: scene.fog.density }, resolution:{value:1} },
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      blending: T.AdditiveBlending,
      vertexShader: `
   attribute vec3 params;
   varying vec4 tint;
   varying float gleam;
   uniform float clock, density, resolution;
   void main(){
    vec3 v=position;
    gleam=step(.01,params.y);
    float cycle=clock*params.y+params.z*13.;
    if(gleam>.5){
      v.y=mod(v.y+11.+cycle,25.)-11.;
      v.x+=.65*sin(cycle*1.74);
      v.z+=.77*cos(cycle*1.21);
    }
    if(params.y<0.){
      float f=fract(-cycle);
      float r=f*(18.+params.z*9.);
      v.xz+=r*vec2(cos(params.z*47.),sin(params.z*47.));
      v.y+=f*(54.+23.*params.z)-f*f*89.;
      gleam=1.;
    }
    vec4 mv=modelViewMatrix*vec4(v,1.);
    float d=length(mv.xyz);
    float alpha=exp(-density*density*d*d)*smoothstep(1.55,6.2,d);
    if(params.y<0.)alpha=exp(-density*density*d*d*.36);
    float shimmer=.75+.25*sin(clock*2.8+params.z*5.5);
    tint=vec4(color,alpha*shimmer*mix(.4,1.15,gleam));
    gl_PointSize=clamp(resolution*params.x*(gleam>.5?720.:990.)/max(d,1.),1.,215.);
    gl_Position=projectionMatrix*mv;
   }`,
      fragmentShader: `
    varying vec4 tint;
    varying float gleam;
    void main(){
      vec2 uv=gl_PointCoord*2.-1.;
      float d=dot(uv,uv);
      float a=exp(-5.7*d);
      gl_FragColor=vec4(tint.rgb+vec3(.4*gleam*exp(-14.*d)),a*tint.a);
      #include <colorspace_fragment>
    }`,
    }),
  )
  group.add(motes)
  return {
    update(t, distance = 0, x=0, night=false, ratio=1) {
      for (const item of group.children) {
        if (!item.userData.horizon) continue
        const box = item.geometry.boundingBox
        item.visible = box.min.z < 12 - distance && box.max.z > -item.userData.horizon - distance
      }
      sky.update(t,night)
      motes.material.uniforms.resolution.value=Math.min(1,ratio)
      motes.material.uniforms.clock.value = t
    },
    dispose() {
      sky.dispose()
      group.removeFromParent()
      const materials = new Set()
      group.traverse((o) => {
        o.geometry?.dispose()
        if (o.material) materials.add(o.material)
      })
      for (const m of materials) m.dispose()
      group.clear()
    },
  }
}
