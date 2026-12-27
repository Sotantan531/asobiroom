import * as T from '../billiards/vendor/three.module.min.js'
const { sin, cos, PI } = Math
const signs = [-1, 1],
  gold = 0xeab054,
  slate = 0x1d2239,
  sand = 0xd89c62,
  bronze = 0x9c4e22,
  amber = 0xffad37,
  ice = 0x48f3ff

// Merge a landmark's sections by vertex colour. Waving fabric, fins,
// clockwork, etc. use one control channel per vertex (mode and amplitude).
function model(builder) {
  const position = [],
    normal = [],
    color = [],
    flex = [],
    triangles = []
  let mode = 0,
    weight = () => 0
  function motion(m, f = () => 1) {
    mode = m
    weight = f
  }
  function add(geo, tint) {
    const p = geo.attributes.position,
      n = geo.attributes.normal,
      base = position.length / 3
    const c = new T.Color(Math.abs(tint))
    if (tint < 0) c.multiplyScalar(3.1)
    for (let i = 0; i < p.count; i++) {
      position.push(p.getX(i), p.getY(i), p.getZ(i))
      normal.push(n.getX(i), n.getY(i), n.getZ(i))
      color.push(c.r, c.g, c.b)
      flex.push(mode, weight(p.getX(i), p.getY(i), p.getZ(i)))
    }
    const index = geo.index
    for (let j = 0; j < (index?.count ?? p.count); j++) triangles.push(base + (index ? index.getX(j) : j))
    geo.dispose()
  }
  function block(t, x, y, z, w, h, d, a = 0, b = 0) {
    add(new T.BoxGeometry(w, h, d).rotateZ(a).rotateY(b).translate(x, y, z), t)
  }
  function oval(t, x, y, z, w, h, d) {
    add(new T.SphereGeometry(1, 10, 6).scale(w, h, d).translate(x, y, z), t)
  }
  function shaft(t, x, y, z, upper, lower, h, n = 10) {
    add(new T.CylinderGeometry(upper, lower, h, n).translate(x, y, z), t)
  }
  function loop(t, x, y, z, r, w) {
    add(new T.TorusGeometry(r, w, 5, 32).translate(x, y, z), t)
  }
  function strand(t, coords, width, n = 8) {
    const path = new T.CatmullRomCurve3(coords.map((v) => new T.Vector3(...v)))
    add(new T.TubeGeometry(path, n, width, 4, false), t)
  }
  builder({ add, block, oval, shaft, loop, strand, motion })
  const geo = new T.BufferGeometry()
  for (const [name, data] of Object.entries({ position, normal, color, flex }))
    geo.setAttribute(name, new T.Float32BufferAttribute(data, name === 'flex' ? 2 : 3))
  geo.setIndex(triangles)
  return geo
}

function lantern({ block, shaft, oval }) {
  shaft(slate, 0, 1, 0, 0.07, 0.09, 2)
  shaft(bronze, 0, 0.16, 0, 0.19, 0.26, 0.32, 6)
  block(slate, 0, 1.35, 0, 0.69, 0.09, 0.69)
  oval(-0xff6832, 0, 1.71, 0, 0.293, 0.39, 0.293)
  for (const h of [1.45, 1.98]) shaft(gold, 0, h, 0, 0.23, 0.23, 0.036)
  for (const x of signs) for (const z of signs) block(slate, x * 0.24, 1.7, z * 0.24, 0.036, 0.66, 0.036)
  shaft(slate, 0, 2.15, 0, 0.09, 0.63, 0.36, 4)
  oval(gold, 0, 2.39, 0, 0.09, 0.15, 0.09)
}
function sphinx({ block, shaft, oval }) {
  block(sand, 0, 0.16, 0, 2.2, 0.32, 3.82)
  block(bronze, 0, 0.36, 0, 2.06, 0.15, 3.66)
  oval(sand, 0, 0.83, -0.47, 0.87, 0.65, 1.27)
  for (const k of signs) {
    block(sand, k * 0.49, 0.6, 0.9, 0.47, 0.42, 1.56)
    oval(sand, k * 0.49, 0.59, 1.54, 0.29, 0.25, 0.32)
    oval(sand, k * 0.49, 1.4, 0.46, 0.28, 0.6, 0.36)
    block(0x173966, k * 0.51, 2, 0.4, 0.44, 1.13, 0.35, k * 0.33)
    for (let i = 0; i < 5; i++)
      block(gold, k * (0.64 - i * 0.06), 1.6 + i * 0.18, 0.585, 0.44, 0.07, 0.06, k * 0.06)
  }
  shaft(sand, 0, 1.48, 0.36, 0.54, 0.64, 1.12)
  shaft(0x155382, 0, 1.66, 0.44, 0.59, 0.68, 0.27)
  oval(sand, 0, 2.11, 0.71, 0.45, 0.52, 0.44)
  shaft(gold, 0, 2.61, 0.75, 0.46, 0.54, 0.29, 8)
  shaft(0x1c4395, 0, 2.46, 0.58, 0.68, 0.68, 0.12, 8)
  block(gold, 0, 2.44, 1.19, 0.13, 0.3, 0.12)
  block(bronze, 0, 1.8, 1.03, 0.162, 0.45, 0.136)
  for (const k of signs) block(slate, k * 0.18, 2.19, 1.113, 0.18, 0.067, 0.026, k * 0.12)
  block(gold, 0, 2.04, 1.144, 0.1, 0.155, 0.137)
}
function dial({ block, loop, oval, motion }) {
  oval(0x162346, 0, 0, 0, 1, 1, 0.08)
  loop(gold, 0, 0, 0.057, 0.98, 0.058)
  loop(-0xffc571, 0, 0, 0.075, 0.79, 0.015)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    block(-0xffda8c, 0.84 * sin(a), 0.84 * cos(a), 0.086, 0.04, 0.18, 0.031, -a)
  }
  motion(1, () => 0.68)
  block(-amber, 0, 0.306, 0.109, 0.05, 0.71, 0.04)
  motion(1, () => 0.056)
  block(-amber, 0.22, 0, 0.133, 0.5, 0.068, 0.04)
}
function gears({ block, loop, oval, motion }) {
  motion(1, () => -0.33)
  loop(gold, 0, 0, 0, 0.82, 0.103)
  loop(-ice, 0, 0, 0.04, 0.68, 0.018)
  for (let i = 0; i < 22; i++) {
    const a = (i * PI) / 11
    block(gold, 0.93 * sin(a), 0.93 * cos(a), 0, 0.127, 0.193, 0.16, -a)
  }
  for (let i = 0; i < 3; i++) block(gold, 0, 0, 0, 1.59, 0.108, 0.099, (i * PI) / 3)
  oval(bronze, 0, 0, 0.03, 0.2, 0.2, 0.14)
  oval(-ice, 0, 0, 0.17, 0.101, 0.101, 0.053)
}
function standard({ block, shaft, add, motion }) {
  shaft(slate, 0, 0, 0, 0.052, 0.073, 7.5)
  shaft(gold, 0, 3.88, 0, 0.01, 0.17, 0.45)
  block(gold, 0, 3.5, 0, 1.67, 0.07, 0.07)
  motion(2, (_, y) => 1 - y / 3.5)
  add(new T.PlaneGeometry(1.32, 3.33, 3, 10).translate(0, 1.72, 0.134), 0xcf1917)
  for (const k of signs) block(gold, k * 0.54, 1.7, 0.157, 0.052, 3.3, 0.05)
  for (let i = 0; i < 3; i++)
    add(
      new T.CircleGeometry(0.181, 10).translate(
        0.206 * sin((2 * PI * i) / 3),
        2.68 + 0.206 * cos((2 * PI * i) / 3),
        0.21,
      ),
      -gold,
    )
}
function viaduct({ block, strand }) {
  // Sweep an elevated pair of lanes along a shared, banking arc.
  const rail = []
  for (let i = -7; i <= 7; i++) {
    const x = i * 1.08,
      y = 4.36 + 0.025 * x * x,
      z = 1.55 * cos(0.31 * x)
    rail.push([x, y - 0.13, z + 0.88])
    block(0x181743, x, y, z, 1.36, 0.54, 1.82, 0.05 * x, 0.46 * sin(x * 0.31))
    if (i % 2 === 0) block(-0x635fff, x, y - 0.21, z, 0.27, 0.28, 1.91, 0.05 * x, 0.46 * sin(x * 0.31))
  }
  strand(-ice, rail, 0.052, 24)
  strand(
    -0xff359c,
    rail.map(([x, y, z]) => [x, y + 0.35, z]),
    0.051,
    24,
  )
  for (const k of signs) {
    block(0x252542, k * 5.01, 1.19, 0, 0.57, 7.6, 0.77)
    block(-ice, k * 4.68, 1.23, 0.36, 0.048, 7.49, 0.117)
    block(0x262955, k * 4.28, 3.96, 0, 0.39, 2.4, 0.75, k * 0.795)
  }
}

function gantry({ block, shaft }) {
  for (const a of signs) for (const b of signs) shaft(0xb13922, a, 1, b, 0.11, 0.186, 12, 6)
  for (let j = 0; j < 6; j++) {
    const col = j % 2 ? 0xc4d6ed : 0xf03520
    block(col, 0, j * 2 - 4.8, 0, 2.5, 0.19, 2.5)
    for (const a of signs) {
      block(col, 0, j * 2 - 3.8, a, 0.13, 2.82, 0.13, a * PI * 0.25)
      block(col, a, j * 2 - 3.8, 0, 0.13, 2.82, 0.13, a * PI * 0.25, PI * 0.5)
    }
  }
  block(0x9c2932, 0, 7.15, 0, 2.55, 0.33, 2.55)
  block(0xe3e8ec, 0, 7.71, 0, 1.76, 0.98, 1.75)
  block(0x172743, 0, 7.84, 0, 1.82, 0.29, 1.82)
  shaft(slate, 0, 9.6, 0, 0.036, 0.079, 3)
  shaft(-0xff2410, 0, 11.21, 0, 0.106, 0.106, 0.25)
  block(amber, -1.95, 6.4, 0, 4.3, 0.28, 0.6)
  block(amber, -2.17, 5.56, 0, 2.96, 0.155, 0.21, 0.58)
}
function satellite({ block, shaft, oval, motion }) {
  motion(1, () => 0.18)
  block(gold, 0, 0, 0, 1.34, 1.57, 1.6)
  for (const k of signs) {
    block(0xe6ddbe, k * 2, 0, 0, 3.54, 0.12, 0.12)
    block(slate, k * 2.77, 0, 0, 3.25, 1.74, 0.13)
    for (let i = 0; i < 6; i++)
      for (let j = -1; j < 2; j++) block(0x174dbd, k * (1.43 + i * 0.53), j * 0.53, 0.075, 0.48, 0.49, 0.082)
  }
  shaft(0xefe3d2, 0, 1.14, 0, 1, 0.22, 0.63)
  shaft(0x615873, 0, 1.61, 0, 0.049, 0.075, 0.78)
  oval(-ice, 0, 2, 0, 0.105, 0.105, 0.105)
  oval(slate, 0, 0, 0.788, 0.54, 0.54, 0.14)
  oval(-ice, 0, 0, 0.88, 0.33, 0.33, 0.145)
}
function glider({ block, oval, motion }) {
  motion(3, () => 1)
  oval(0xbdd1e9, 0, 0, 0, 0.65, 0.225, 1.26)
  oval(0x121542, 0, 0.15, -0.28, 0.46, 0.249, 0.69)
  for (const k of signs) {
    block(slate, k * 0.64, -0.03, 0, 0.35, 0.26, 1.5)
    block(-ice, k * 0.64, -0.03, 0.76, 0.266, 0.128, 0.08)
    block(-0x0088ff, k * 0.64, -0.03, 1.53, 0.061, 0.055, 1.58)
  }
}
function pterosaur({ add, oval, block, motion }) {
  motion(4)
  oval(0x562e17, 0, 0, 0, 0.121, 0.11, 0.45)
  oval(0x945524, 0, 0.14, 0.383, 0.092, 0.142, 0.182)
  const beak = new T.ConeGeometry(0.087, 0.52, 5).rotateX(PI / 2).translate(0, 0.086, 0.72)
  add(beak, 0xd58937)
  block(0x713219, 0, 0.247, 0.254, 0.091, 0.108, 0.392, 0.3)
  for (const k of signs) {
    const shape = new T.Shape()
    shape.moveTo(k * 0.04, 0)
    for (const [x, y] of [
      [0.73, 0.39],
      [1.76, 0.04],
      [0.62, 0.144],
      [0.12, -0.16],
    ])
      shape.lineTo(k * x, y)
    add(new T.ShapeGeometry(shape).rotateX(0.63), 0x8b3f11)
    block(0x3c2016, k * 0.383, 0.147, 0.118, 0.812, 0.049, 0.04, k * 0.4)
    block(0x3c2016, k * 1.22, 0.165, 0.13, 1.08, 0.044, 0.04, -k * 0.266)
  }
}
function kelp({ add, motion }) {
  motion(5)
  for (let j = 0; j < 8; j++) {
    const g = new T.PlaneGeometry(0.29, 1, 1, 8),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + 0.5,
        dx = p.getX(i)
      const x = dx * (0.12 + sin(y * PI)) + sin(8 * y + j) * 0.092 + y * y * 0.33
      p.setXYZ(i, x, y * (1.35 + 0.61 * cos(j * 4)), 0.08 * sin(6 * y - j))
    }
    g.computeVertexNormals()
    add(g.rotateY(j * 2.32), j % 2 ? 0x1fb758 : 0x8bd536)
  }
}
function medusa({ add, motion, strand, oval }) {
  motion(6)
  // Radially scalloped bell and eight undulating tentacles.
  const g = new T.SphereGeometry(1, 18, 7, 0, 2 * PI, 0, 1.8),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      f = 0.64 + 0.042 * cos(9 * Math.atan2(p.getX(i), p.getZ(i)))
    p.setXYZ(i, p.getX(i) * f, y * 0.61 + 0.034 * cos(9 * Math.atan2(p.getX(i), p.getZ(i))), p.getZ(i) * f)
  }
  g.computeVertexNormals()
  add(g, -0x5185f8)
  add(new T.TorusGeometry(0.63, 0.026, 4, 24).rotateX(PI / 2).translate(0, -0.11, 0), -ice)
  oval(-0x9ccfff, 0, -0.091, 0, 0.483, 0.181, 0.474)
  for (let j = 0; j < 8; j++) {
    const a = (PI * j) / 4,
      points = []
    for (let k = 0; k < 8; k++) {
      const r = 0.34 + 0.083 * sin(j + k * 1.25)
      points.push([r * cos(a), -0.14 - k * (0.17 + 0.042 * sin(j * 4)), r * sin(a)])
    }
    strand(j % 2 ? -ice : -0x896afd, points, 0.023, 7)
  }
}
function wreck({ block, strand, shaft, add }) {
  // A tilted wooden hull, fractured ribs and rigging.
  const pts = [
    new T.Vector2(-0.8, 0.1),
    new T.Vector2(-0.63, -0.63),
    new T.Vector2(0, -1),
    new T.Vector2(0.63, -0.63),
    new T.Vector2(0.8, 0.1),
  ]
  for (let j = -3; j <= 3; j++) {
    const w = 1 - 0.057 * j * j
    const frame = pts.map((p) => [p.x * w, p.y + 0.038 * j * j, j * 0.66])
    strand(0x784531, frame, 0.063)
    if (j % 3 !== 0) block(0x653524, 0, 0.038 * j * j, j * 0.66, w * 1.54, 0.11, 0.63)
    for (const k of signs)
      block(0x451921, k * 0.67 * w, 0.038 * j * j - 0.31, j * 0.66, 0.097, 0.73, 0.66, -k * 0.21)
    block(0x311921, 0, 0.038 * j * j - 0.76, j * 0.66, w * 0.971, 0.23, 0.7)
  }
  shaft(0x60392d, 0, 1.15, 0, 0.042, 0.079, 3)
  block(0x59302c, 0, 2.08, 0, 0.075, 0.075, 2.27)
  const sail = new T.PlaneGeometry(1.88, 1.35, 10, 6).rotateY(-PI / 2).translate(-0.066, 1.38, 0)
  const p = sail.attributes.position
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i),
      y = p.getY(i)
    p.setXYZ(
      i,
      p.getX(i) - 0.29 * (1 - z * z) * sin((y - 0.7) * 2.33),
      y + (y < 0.75 ? 0.27 * (0.5 + sin(z * 34)) : 0),
      z,
    )
  }
  sail.computeVertexNormals()
  add(sail, 0xc1b89b)
  for (const k of signs)
    strand(
      0x412822,
      [
        [0, 2.32, 0],
        [0, 0.81, k],
        [0, 0.51, k * 1.79],
      ],
      0.016,
      4,
    )
}
function bridge({ block, shaft, loop }) {
  for (const k of signs) {
    shaft(0x4d4365, 6.4 * k, -0.62, 0, 0.49, 0.87, 9.1, 8)
    for (const y of [-2.5, 1.7, 3.5]) shaft(gold, 6.4 * k, y, 0, 0.806, 0.829, 0.25, 8)
    block(0xd19a5c, k * 5.85, 3.63, 0, 2.55, 2.36, 1.08, k * 0.81)
    block(0x855427, k * 4.6, 4.68, 0, 2.2, 1.52, 1.43)
  }
  block(0xc17d3e, 0, 5.15, 0, 14.76, 1.39, 1.56)
  block(0x275077, 0, 5.09, 0.818, 14.76, 0.46, 0.062)
  for (const y of [4.72, 5.55]) block(gold, 0, y, 0.815, 15.04, 0.21, 0.17)
  for (let j = -6; j <= 6; j++) {
    block(-ice, j, 5.095, 0.864, 0.188, 0.188, 0.091, PI * 0.25)
    block(gold, j, 6.14, 0, 0.53, 0.79, 1.33)
  }
  loop(gold, 0, 5.042, 1, 1.13, 0.191)
  loop(-amber, 0, 5.042, 1.017, 0.843, 0.057)
}
function facade({ block }) {
  for (const k of signs) block(0x40263b, 0, 0, k * 0.48, 0.21, 1.68, 0.079)
  for (const y of [-0.78, -0.29, 0.21, 0.78]) block(0x392538, 0, y, 0, 0.2, 0.067, 1)
  block(0x392538, 0, 0.06, 0, 0.2, 1.49, 0.05)
  block(0x744043, 0, -0.86, 0, 0.6, 0.18, 1.61)
  for (const k of signs) block(0x352033, 0, 1 - k * 0.035, k * 0.3, 0.35, 0.16, 0.864, 0, 0)
}
function obelisk({ block, shaft }) {
  block(0x824024, 0, 0.26, 0, 1.61, 0.52, 1.61)
  block(gold, 0, 0.62, 0, 1.33, 0.18, 1.33)
  shaft(0xe3a570, 0, 2.94, 0, 0.406, 0.802, 4.56, 4)
  shaft(-gold, 0, 5.6, 0, 0.003, 0.402, 0.851, 4)
  for (const k of signs) {
    for (let j = 0; j < 6; j++) {
      const r = 0.48 - j * 0.034
      block(0x0e5071, k * r, 1.19 + j * 0.681, 0, 0.138, 0.178, 0.42, 0, PI * 0.25)
    }
  }
}
function torii({ block, shaft }) {
  for (const k of signs) {
    shaft(0xde3017, 4.96 * k, 0, 0, 0.32, 0.39, 10)
    shaft(slate, 4.96 * k, -3.6, 0, 0.423, 0.53, 1.86)
    for (const y of [-2.85, 3.26, 4.68]) shaft(gold, 4.96 * k, y, 0, 0.419, 0.42, 0.17)
    block(0xbd2016, k * 5.7, 5.35, 0, 3.66, 0.5, 0.67, 0.087 * k)
    block(slate, k * 5.7, 5.71, 0, 3.74, 0.25, 0.86, 0.087 * k)
  }
  block(0xc31e09, 0, 3.79, 0, 12.95, 0.37, 0.42)
  block(0xcb2710, 0, 4.973, 0, 13.58, 0.27, 0.59)
  block(0xbd2016, 0, 5.21, 0, 8, 0.49, 0.68)
  block(slate, 0, 5.58, 0, 8, 0.247, 0.864)
  block(gold, 0, 4.402, 0.402, 1.05, 1.45, 0.12)
  block(0x181137, 0, 4.402, 0.516, 0.873, 1.23, 0.118)
  block(-gold, 0, 4.404, 0.601, 0.397, 0.397, 0.1, PI / 4)
}
function vent({ shaft, oval }) {
  for (let j = 0; j < 6; j++) {
    const a = j * 2.395,
      h = 1.77 + 0.94 * sin(a * 2)
    const x = 0.73 * cos(a),
      z = 0.75 * sin(a)
    shaft(0x181128, x, h * 0.5, z, 0.21, 0.52, h, 7)
    oval(-0xff5706, x, h, z, 0.235, 0.073, 0.235)
    shaft(-0xff9f26, x, h + 0.28, z, 0.009, 0.126, 0.59, 6)
  }
}
function fan({ strand }) {
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.29,
      y = 1.28 - 0.14 * Math.abs(j),
      z = 0.19 * cos(j * 1.9)
    strand(
      0xff8027,
      [
        [0, 0, 0],
        [x * 0.45, 0.49, z * 0.54],
        [x, y, z],
      ],
      0.063,
      5,
    )
    for (const k of signs) {
      strand(
        0xffbc5e,
        [
          [x, y, z],
          [x + k * 0.129, y + 0.21, z + 0.063],
          [x + k * 0.18, y + 0.49 + 0.09 * sin(j), z + 0.09],
        ],
        0.029,
        4,
      )
    }
  }
}

export function landmarks(stage, geos, put) {
  // Instantiate only the selected area's silhouettes.
  const kinds = {
    0: { lantern, torii },
    1: { sphinx, obelisk, bridge },
    2: { lantern, facade, dial },
    3: { bridge, obelisk },
    4: { pterosaur },
    5: { lantern, standard },
    6: { glider, viaduct },
    7: { gears, dial },
    8: { gantry },
    10: { satellite },
    12: { kelp, fan },
    13: { wreck, kelp },
    14: { medusa },
    15: { vent },
  }[stage]
  if (!kinds) return
  for (const [id, builder] of Object.entries(kinds)) geos['land' + id] = model(builder)
  const place = (id, x, y, z, w = 1, ry = 0, rz = 0, rx = 0, tint = 0xffffff) =>
    put('land' + id, tint, x, y, z, w, w, w, rx, ry, rz)
  if (stage === 6) for (let i = 0; i < 2; i++) place('viaduct', 0, 0, -18 - i * 40)
  if (stage === 0) place('torii', 0, 0, -23)
  if (stage === 1) place('bridge', 0, 0, -46)
  if (stage === 3) for (let j = 0; j < 3; j++) place('bridge', 0, 0.61, -(9 + j * 27), 1.07)
  for (const sign of signs) {
    for (let i = 0; i < 10; i++) {
      const x = sign * (5.15 + 0.24 * sin(i)),
        z = -4 - i * 8
      switch (stage) {
        case 0:
          place('lantern', 5.08 * sign, -3, z + 2, 1.07)
          place('lantern', 5.08 * sign, -3, z - 2, 0.88)
          break
        case 1:
          if (i % 2) place('sphinx', x, -4.36, z + 2, 1.67, -sign * 1.07)
          else place('obelisk', sign * 5.64, -4.46, z + 2, 1.96, -sign * 0.785)
          break
        case 2:
          place('lantern', sign * 4.25, -4.42, z + 1, 1.34)
          break
        case 3:
          if (i % 2 === 1) place('obelisk', sign * 5.32, -3.78, z, 1.43, PI * 0.25)
          break
        case 4:
          if (i % 3 === 0)
            place('pterosaur', sign * 6.58, 4.16 + 1.78 * cos(i), z, 1.49, sign * 0.31, sign * 0.17)
          break
        case 5:
          place('standard', sign * 4.9, 0.17, z + 1, 1, -sign * 1.07)
          if (i % 2 === 1) place('lantern', sign * 5.17, -3, z - 1)
          break
        case 6:
          if (i % 3 === 1) place('glider', sign * 3.08, 0.86 + 0.8 * cos(2 * i), z, 0.88, 0, sign * 0.13)
          break
        case 7:
          if (i % 3 === 1) place('dial', sign * 9.16, 4.6 * cos(i), z + 2, 4.2, sign * 0.22)
          if (i % 2 === 0) place('gears', sign * 5.34, -2.1 + 3.45 * cos(i * 2), z - 1, 2.67, sign * 0.46)
          break
        case 8:
          if (i % 3 === 0) place('gantry', sign * 7.22, 0.6, z, 1, sign < 0 ? PI : 0)
          break
        case 10:
          if (i === 1) place('satellite', sign * 8.74, -sign * 4.89, z - 16, 1.12, -sign * 0.38, 0, -0.26)
          break
        case 12:
          place('kelp', sign * 3.6, -4.45, z + 2, 1.86 + 0.63 * sin(i))
          place('fan', sign * 4.19, -4.45, z - 1, 1.21 + 0.71 * sin(i * 1.34), sign * 0.76)
          break
        case 13:
          place('kelp', sign * 4.23, -4.42, z, 1.15 + 0.48 * sin(i), 0, 0, 0, 0x68afb6)
          if (i % 5 === (sign === 1 ? 1 : 3))
            place('wreck', sign * 6.92, -1.55, z - 3, 2.81, sign > 0 ? 0.13 : PI + 0.08, 0.36)
          break
        case 14:
          if (i % 3 !== 1)
            place(
              'medusa',
              sign * (4 + 0.68 * sin(i)),
              0.53 + 2.9 * cos(i + sign),
              z,
              1.37 + 0.52 * cos(i),
              0,
              0.147 * sign,
              0,
              i % 4 === 0 ? 0xff60ff : 0x36ffff,
            )
          break
        case 15:
          if (i % 2 === 0) place('vent', sign * 4.82, -4.5, z + 1, 1 + 0.39 * sin(i))
          break
      }
    }
  }
}

export function landmarkMaterial(uniforms, stage) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.customProgramCacheKey = () => 'landmarks' + stage
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      `
    attribute vec2 flex;
    uniform float seconds;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 origin=instanceMatrix[3].xyz;
      float mode=flex.x;
      if(mode==1.){
        float a=seconds*flex.y;
        transformed.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;
      }
      if(mode==2.)transformed.z+=.42*flex.y*sin(position.x*2.+seconds*3.4+position.y+origin.x);
      if(mode==3.){
        transformed.y+=sin(seconds*3.1+origin.y)*.29;
        transformed.z+=sin(seconds*1.14+origin.x)*2.1;
      }
      if(mode==4.){
        transformed.y+=.37*abs(position.x)*sin(seconds*5.1+position.x*.04+origin.x)+.4*cos(seconds*2.16+origin.x);
        transformed.x+=1.3*sin(seconds*1.26+origin.x);
      }
      if(mode==5.)transformed.x+=position.y*.21*sin(seconds*2.15+position.y*1.93+origin.x);
      if(mode==6.){
        transformed.y+=.4*sin(seconds*2.23+origin.x);
        transformed.xz*=.95+.1*cos(seconds*3.16+origin.x);
        transformed.x+=max(0.,-position.y)*.176*sin(seconds*4.+position.y*3.);
      }
    `,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float shade=.51+.49*smoothstep(-4.,1.,-vViewPosition.y);
      outgoingLight*=shade;
      outgoingLight+=max(vec3(0.),vColor.xyz-vec3(1.))*.43;
      #if ${stage}==14
        outgoingLight*=.51+.46*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
      #endif
      #include <opaque_fragment>
    `,
    )
  }
  return mat
}
