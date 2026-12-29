// In metres, facing -Z. The two wheelsets rotate independently of the
// suspended carriage. Each moving joint batches its own indexed surfaces.
import * as T from '../../billiards/vendor/three.module.min.js'

const { sin, cos, PI, min, max, abs } = Math
const pair = [-1, 1]
const ink = 0x132032,
  iron = 0x304058,
  edge = 0x667892,
  brass = 0xf7ab3f,
  glint = 0xffdf84,
  bronze = 0x985225
const teal = 0x008785,
  deep = 0x00485b,
  cream = 0xffead3,
  fur = 0xc94913,
  toe = 0x351b24
const brown = 0x65241b,
  leather = 0x813722,
  lining = 0x401e26,
  saffron = 0xfb8529
const silk = 0xec1737,
  wine = 0x960e2c

function joint(parent, name, x = 0, y = 0, z = 0) {
  const group = new T.Group()
  group.name = name
  group.position.set(x, y, z)
  parent.add(group)
  return group
}

function finish(metalness, roughness) {
  const mat = new T.MeshStandardMaterial({ metalness, roughness, vertexColors: true, side: T.DoubleSide })
  mat.customProgramCacheKey = () => 'rail-cart-' + metalness
  // Painted studio reflections in camera space for scenes with no environment.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 obs=normalize(vViewPosition);
      vec3 r=reflect(-obs,normal);
      float edge=pow(1.-clamp(dot(normal,obs),0.,1.),3.);
      float top=pow(max(0.,dot(r,normalize(vec3(-.34,.84,.46)))),10.);
      float line=smoothstep(.87,1.,cos(10.*r.y+1.7*r.x));
      float sky=.22+.78*smoothstep(-.25,.98,r.y);
      outgoingLight+=diffuseColor.rgb*.09+vec3(.53,.74,1.)*edge*${metalness > 0.1 ? '.23' : '.085'};
      outgoingLight+=${metalness > 0.1 ? '(.25+diffuseColor.rgb*.92)*(.52*top+.19*line*sky)' : 'diffuseColor.rgb*.095*top'};
      #include <opaque_fragment>`,
    )
  }
  return mat
}

function workshop() {
  const batches = new Map()
  const mats = [
    finish(0.035, 0.73),
    finish(0.49, 0.285),
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false }),
  ]
  const palette = new Map()
  function add(p, geo, tint, finish = 0, shade) {
    if (!batches.has(p)) batches.set(p, [])
    const out = (batches.get(p)[finish] ??= { pos: [], index: [], normal: [], color: [] })
    const first = out.pos.length / 3
    if (!geo.attributes.normal) geo.computeVertexNormals()
    const { position: v, normal: n } = geo.attributes
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        y = v.getY(i),
        z = v.getZ(i)
      const c = typeof tint === 'function' ? tint(i, x, y, z) : tint
      if (!palette.has(c)) palette.set(c, new T.Color(c))
      const col = palette.get(c)
      const ao = shade ? shade(i, x, y, z) : 1
      out.pos.push(x, y, z)
      out.normal.push(n.getX(i), n.getY(i), n.getZ(i))
      out.color.push(col.r * ao, col.g * ao, col.b * ao)
    }
    if (geo.index) for (const i of geo.index.array) out.index.push(i + first)
    else for (let i = 0; i < v.count; i++) out.index.push(first + i)
  }
  function bake() {
    for (const [parent, layers] of batches)
      layers.forEach(({ pos, index, color, normal }, m) => {
        const g = new T.BufferGeometry()
        g.setIndex(index)
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
        g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
        g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
        const obj = new T.Mesh(g, mats[m])
        obj.castShadow = m !== 2
        obj.receiveShadow = m !== 2
        parent.add(obj)
      })
    batches.clear()
  }
  function oval(p, c, x, y, z, w, h, d, m = 0, rz = 0, rx = 0, ry = 0, n = 12) {
    add(
      p,
      new T.SphereGeometry(1, n, Math.max(5, Math.floor(n * 0.62)))
        .scale(w, h, d)
        .rotateZ(rz)
        .rotateX(rx)
        .rotateY(ry)
        .translate(x, y, z),
      c,
      m,
      (_, xx, yy) => (m === 2 ? 1 : 0.93 + (0.14 * (yy - y)) / Math.max(h, w * 0.4)),
    )
  }
  function slab(p, c, x, y, z, w, h, d, m = 1, r = 0, rz = 0, rx = 0, ry = 0) {
    if (r === 0) {
      add(p, new T.BoxGeometry(w, h, d).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z), c, m)
      return
    }
    // Chamfered boards, strap irons and bumpers.
    const W = w / 2 - r,
      H = h / 2 - r
    const path = new T.Shape()
    path.moveTo(-W, -H)
    path.lineTo(W, -H)
    path.lineTo(W, H)
    path.lineTo(-W, H)
    path.closePath()
    const depth = d - 2 * r
    const g = new T.ExtrudeGeometry(path, { depth, bevelSize: r, bevelThickness: r, bevelSegments: 1 })
    add(
      p,
      g
        .translate(0, 0, -depth / 2)
        .rotateZ(rz)
        .rotateX(rx)
        .rotateY(ry)
        .translate(x, y, z),
      c,
      m,
    )
  }
  function disk(p, c, x, y, z, r, h, m = 1, rx = 0, rz = 0, n = 14) {
    add(p, new T.CylinderGeometry(r, r, h, n).rotateX(rx).rotateZ(rz).translate(x, y, z), c, m)
  }
  function hoop(p, c, x, y, z, r, t, m = 1, rx = 0, ry = 0, n = 16) {
    add(p, new T.TorusGeometry(r, t, 6, n).rotateX(rx).rotateY(ry).translate(x, y, z), c, m)
  }
  function line(p, c, points, r, m = 0, n = 6) {
    const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)))
    add(p, new T.TubeGeometry(path, n, r, 5, false), c, m)
  }
  // A swept profile with optional colour changes along its axis.
  function loft(p, c, rows, sides = 14, m = 0) {
    const verts = [],
      indices = []
    const points = rows.map(([x, y, z]) => new T.Vector3(x, y, z))
    const section = new T.Vector3(1, 0, 0)
    const up = new T.Vector3()
    for (let i = 0; i < points.length; i++) {
      const d = points[min(i + 1, rows.length - 1)]
        .clone()
        .sub(points[max(0, i - 1)])
        .normalize()
      if (abs(d.dot(section)) > 0.995) section.set(0, 0, 1)
      up.crossVectors(d, section).normalize()
      section.crossVectors(up, d).normalize()
      for (let j = 0; j < sides; j++) {
        const a = (j * 2 * PI) / sides
        const t = points[i]
          .clone()
          .addScaledVector(section, rows[i][3] * cos(a))
          .addScaledVector(up, (rows[i][4] ?? rows[i][3]) * sin(a))
        verts.push(t.x, t.y, t.z)
        const k = i * sides + j,
          l = i * sides + ((j + 1) % sides)
        if (i > 0) indices.push(k - sides, l - sides, k, l - sides, l, k)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    g.setIndex(indices)
    add(
      p,
      g,
      (i) => rows[Math.floor(i / sides)][5] ?? c,
      m,
      (i, x, y, z) => 0.92 + 0.1 * cos((i * 2 * PI) / sides),
    )
  }
  return { add, oval, slab, disk, hoop, line, loft, bake }
}

function wheelset(root, shop, z) {
  const { add, slab, disk, hoop } = shop
  const shaft = joint(root, 'axle', 0, 0.234, z)
  disk(shaft, ink, 0, 0, 0, 0.068, 1.62, 1, 0, PI / 2)
  for (const s of pair) {
    const x = s * 0.74
    // Tread and inboard flange are one continuous turned cross section.
    const profile = [
      [0.16, -0.084],
      [0.255, -0.084],
      [0.264, -0.069],
      [0.262, -0.054],
      [0.234, -0.044],
      [0.234, 0.064],
      [0.225, 0.077],
      [0.176, 0.077],
      [0.16, 0.061],
      [0.16, -0.084],
    ]
    const rim = new T.LatheGeometry(
      profile.map(([r, w]) => new T.Vector2(r, w)),
      24,
    )
    add(
      shaft,
      rim.rotateZ((-s * PI) / 2).translate(x, 0, 0),
      (i) => [iron, edge, edge, ink, ink, iron, edge, ink, iron, iron][i % profile.length],
      1,
    )
    for (let j = 0; j < 4; j++) slab(shaft, iron, x, 0, 0, 0.35, 0.044, 0.066, 1, 0, (j * PI) / 4, 0, PI / 2)
    disk(shaft, edge, x, 0, 0, 0.084, 0.169, 1, 0, PI / 2)
    hoop(shaft, brass, x + 0.076 * s, 0, 0, 0.185, 0.012, 1, 0, PI / 2)
    disk(shaft, bronze, x + 0.09 * s, 0, 0, 0.069, 0.04, 1, 0, PI / 2, 8)
    disk(shaft, glint, x + 0.112 * s, 0, 0, 0.046, 0.024, 1, 0, PI / 2, 6)
  }
  return shaft
}

function crest(p, shop) {
  const { add, slab, oval } = shop
  for (const [z, w, c] of [
    [1.113, 0.474, ink],
    [1.137, 0.447, brass],
    [1.16, 0.36, deep],
  ])
    slab(p, c, 0, 0.825, z, w, w, 0.046, 1, 0.014, PI / 4)
  const coords = [0, 0.825, 1.248],
    idx = []
  const cuts = 8
  for (let i = 0; i < cuts; i++) {
    const a = (i * PI) / 4,
      r = i % 2 ? 0.085 : 0.204
    coords.push(r * sin(a), 0.825 + r * cos(a), 1.193)
    idx.push(0, 1 + ((i + 1) % cuts), 1 + i)
  }
  const star = new T.BufferGeometry()
  star.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  star.setIndex(idx)
  add(p, star, (i) => (i === 0 ? 0xffffaa : glint), 1)
  oval(p, 0x7ffff8, 0, 0.825, 1.254, 0.041, 0.041, 0.025, 2)
}

function carriage(p, shop) {
  const { add, slab, disk, hoop, line, oval } = shop
  slab(p, ink, 0, 0.414, 0, 1.24, 0.14, 2.03, 1, 0.028)
  slab(p, iron, 0, 0.516, 0, 1.57, 0.105, 2.065, 1, 0.022)
  slab(p, lining, 0, 0.55, 0, 1.49, 0.087, 1.95, 0)
  // Feathered contact shadow on the inset floor of the cart.
  const shade = new T.CircleGeometry(1, 24)
    .rotateX(-PI / 2)
    .scale(0.71, 1, 0.77)
    .translate(0, 0.595, -0.113)
  add(p, shade, lining, 0, (i) => (i === 0 ? 0.037 : 1))
  for (const s of pair) {
    slab(p, iron, 0.54 * s, 0.28, 0, 0.09, 0.19, 1.75, 1, 0.022)
    for (const f of pair) {
      disk(p, ink, 0.54 * s, 0.234, 0.72 * f, 0.122, 0.16, 1, 0, PI / 2)
      for (let i = 0; i < 3; i++)
        slab(p, edge, 0.54 * s, 0.346 + i * 0.033, 0.72 * f, 0.15, 0.023, 0.43 - i * 0.064, 1)
    }
    for (const [y, w, d, h, c] of [
      [0.544, 1.565, 2.037, 0.125, ink],
      [1.114, 1.887, 2.267, 0.103, iron],
      [1.17, 1.927, 2.31, 0.062, brass],
      [1.201, 1.872, 2.27, 0.018, glint],
    ]) {
      slab(p, c, 0, y, s * (d / 2 - 0.064), w, h, 0.128, 1, h * 0.2)
      slab(p, c, s * (w / 2 - 0.064), y, 0, d - 0.23, h, 0.128, 1, h * 0.2, 0, 0, PI / 2)
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.661 + i * 0.17,
        x = 0.757 + i * 0.044,
        z = 0.988 + i * 0.033
      const board = [0xa94c21, 0xc06526, 0xde8039][i]
      slab(p, board, 0, y, s * z, 2 * x, 0.169, 0.105, 0, 0.012, 0, s * 0.19)
      slab(p, board, s * x, y, 0, 2 * z, 0.169, 0.105, 0, 0.012, 0, 0.249, (s * PI) / 2)
      for (let j = 0; j < 3; j++) {
        const y1 = y + (j - 1) * 0.04
        const ink = j === 0 ? 0xe6a34f : 0x9f491c
        const points = Array.from({ length: 6 }, (_, k) => {
          const dy = 0.007 * sin(k * 2.8 + i + j)
          return [(k - 2.5) * 0.29, y1 + dy, s * (z + 0.055 + (y1 + dy - y) * 0.19)]
        })
        line(p, ink, points, 0.0034, 0, 8)
        line(
          p,
          ink,
          points.map(([a, b]) => [s * (x + 0.056 + (b - y) * 0.255), b, a * 1.32]),
          0.0034,
          0,
          8,
        )
      }
    }
    // Tapered corner braces with folded brass caps and hammer-set rivets.
    for (const f of pair) {
      slab(p, iron, s * 0.756, 0.839, f * 1.042, 0.164, 0.578, 0.122, 1, 0.017, -s * 0.23, f * 0.191)
      slab(p, iron, s * 0.828, 0.839, f * 0.917, 0.144, 0.559, 0.109, 1, 0.013, f * 0.195, 0.25, (s * PI) / 2)
      for (const y of [0.628, 0.836, 1.04]) {
        disk(
          p,
          brass,
          s * (0.758 + 0.24 * (y - 0.839)),
          y,
          f * (1.109 + 0.19 * (y - 0.839)),
          0.031,
          0.029,
          1,
          PI / 2,
          0,
          6,
        )
        disk(
          p,
          brass,
          s * (0.883 + 0.245 * (y - 0.839)),
          y,
          f * (0.917 + 0.19 * (y - 0.839)),
          0.029,
          0.035,
          1,
          0,
          PI / 2,
          6,
        )
      }
      slab(p, bronze, 0.843 * s, 1.144, 1.051 * f, 0.254, 0.116, 0.216, 1, 0.019)
      slab(p, glint, 0.843 * s, 1.192, 1.051 * f, 0.248, 0.05, 0.207, 1, 0.012)
      disk(p, iron, 0.843 * s, 1.211, 1.051 * f, 0.044, 0.03, 1, 0, 0, 6)
    }
    slab(p, ink, s * 0.862, 0.841, 0, 0.21, 0.59, 0.09, 1, 0.013, 0, 0.25, (s * PI) / 2)
    slab(p, brass, s * 0.902, 0.841, 0, 0.137, 0.59, 0.042, 1, 0.01, 0, 0.25, (s * PI) / 2)
    // Two caged lanterns below the rear rim.
    const x = s * 0.537
    slab(p, ink, x, 0.811, 1.073, 0.157, 0.386, 0.108, 1, 0.01, 0, 0.19)
    for (const y of [0.675, 0.938]) {
      disk(p, ink, x, y, 1.162, 0.123, 0.054)
      disk(p, brass, x, y + 0.011, 1.162, 0.116, 0.038)
    }
    disk(p, 0xff8b19, x, 0.813, 1.162, 0.084, 0.247, 2)
    oval(p, 0xfff7ad, x, 0.813, 1.174, 0.081, 0.128, 0.087, 2)
    for (const f of pair) slab(p, bronze, x + f * 0.087, 0.81, 1.222, 0.018, 0.256, 0.024)
    disk(p, bronze, x, 0.989, 1.16, 0.065, 0.067)
    hoop(p, brass, x, 1.036, 1.16, 0.044, 0.012)
    slab(p, iron, 0, 0.46, s * 1.026, 1.068, 0.117, 0.179, 1, 0.026)
    for (const f of pair) oval(p, edge, f * 0.415, 0.456, s * 1.108, 0.052, 0.042, 0.024, 1)
  }
  crest(p, shop)
  // Polished side grips.
  for (const s of pair) {
    line(
      p,
      brass,
      [
        [s * 0.888, 1.18, -0.74],
        [s * 0.888, 1.301, -0.694],
        [s * 0.888, 1.319, -0.485],
        [s * 0.888, 1.319, 0.254],
        [s * 0.888, 1.301, 0.416],
        [s * 0.888, 1.18, 0.46],
      ],
      0.033,
      1,
      16,
    )
  }
}

function headShape(h, shop, eyes) {
  const { line, oval, disk, loft, hoop, slab } = shop
  // Broad cheekbones, tapered muzzle, ears with a rolled cream edge.
  loft(
    h,
    fur,
    [
      [0, -0.339, 0, 0.01, 0.01, brown],
      [0, -0.318, 0, 0.231, 0.186, brown],
      [0, -0.278, 0.012, 0.369, 0.271],
      [0, -0.214, 0.023, 0.463, 0.35],
      [0, -0.146, 0.021, 0.505, 0.388],
      [0, -0.042, 0.015, 0.514, 0.409],
      [0, 0.048, 0, 0.475, 0.418],
      [0, 0.177, -0.015, 0.434, 0.371],
      [0, 0.262, -0.025, 0.385, 0.322],
      [0, 0.337, -0.031, 0.281, 0.274],
      [0, 0.367, -0.037, 0.016, 0.013],
    ],
    32,
  )
  for (const s of pair) {
    // Ears have three nested sections, all with a small sideways cant.
    for (const [v, c, d] of [
      [1, cream, 0],
      [0.81, lining, 0.049],
      [0.57, 0xef8d67, 0.095],
    ]) {
      const outer = (y, offset, depth, r) => [
        s * (0.385 + v * offset),
        0.208 + (y - 0.208) * v,
        d - 0.018 + depth,
        r * v,
        d === 0 ? 0.006 + r * 0.57 : r * 0.43,
      ]
      loft(h, c, [
        outer(0.028, -0.045, 0, 0.06),
        outer(0.143, 0.013, 0.001, 0.164),
        outer(0.255, 0.041, -0.01, 0.15),
        outer(0.372, 0.074, -0.01, 0.111),
        outer(0.436, 0.078, -0.003, 0.078),
        outer(0.464, 0.083, 0, 0.034),
        outer(0.467, 0.083, 0, 0.002),
      ])
    }
    // Layer the red-panda's white sideburn and the dark russet tear mark.
    oval(h, cream, s * 0.331, -0.132, 0.274, 0.183, 0.122, 0.088, 0, s * 0.31, 0, s * 0.6, 20)
    for (let i = 0; i < 2; i++) {
      const y = -0.074 - 0.087 * i
      loft(
        h,
        i ? cream : 0xffedcc,
        [
          [s * 0.263, y - 0.044, 0.276, 0.084, 0.081],
          [s * 0.394, y, 0.279, 0.095, 0.074],
          [s * 0.474, y + 0.014, 0.212, 0.06, 0.05],
          [s * 0.557, y + 0.067, 0.145, 0.005, 0.003],
        ],
        10,
      )
    }
    oval(h, brown, s * 0.198, -0.092, 0.357, 0.116, 0.155, 0.09, 0, s * 0.29, 0, 0.38 * s, 18)
    oval(h, cream, s * 0.194, 0.081, 0.381, 0.084, 0.04, 0.036, 0, s * 0.125, 0, s * 0.46)
    oval(h, 0xf29273, s * 0.35, -0.147, 0.366, 0.049, 0.024, 0.012, 0, 0, 0, s * 0.53)
    const eye = joint(h, 'eye', s * 0.179, -0.037, 0.428)
    eye.rotation.y = s * 0.284
    eyes.push(eye)
    oval(eye, 0x280f19, 0, 0, 0, 0.073, 0.087, 0.037, 0, 0, 0, 0, 20)
    oval(eye, 0x824327, 0, -0.012, 0.023, 0.059, 0.066, 0.023, 0)
    oval(eye, 0x100e17, 0, 0.008, 0.033, 0.05, 0.063, 0.019, 0)
    oval(eye, 0xffffff, -0.019, 0.035, 0.049, 0.022, 0.023, 0.008, 2)
    oval(eye, 0xffdb92, 0.024, -0.025, 0.049, 0.009, 0.009, 0.004, 2)
  }
  oval(h, cream, 0, -0.171, 0.382, 0.193, 0.116, 0.11, 0, 0, 0, 0, 24)
  const smile = joint(h, 'smile')
  const gasp = joint(h, 'gasp', 0, -0.191, 0.489)
  oval(gasp, 0x321222, 0, 0, 0, 0.046, 0.052, 0.012)
  oval(gasp, 0xff7381, 0, -0.027, 0.007, 0.03, 0.017, 0.009)
  for (const s of pair) {
    line(
      smile,
      lining,
      [
        [0, -0.155, 0.494],
        [s * 0.034, -0.177, 0.49],
        [s * 0.061, -0.173, 0.487],
        [s * 0.084, -0.15, 0.481],
      ],
      0.007,
      0,
      8,
    )
  }
  line(
    smile,
    lining,
    [
      [0, -0.122, 0.491],
      [0, -0.155, 0.494],
    ],
    0.007,
  )
  loft(
    h,
    0x371725,
    [
      [0, -0.14, 0.498, 0.008, 0.006],
      [0, -0.125, 0.5, 0.039, 0.032],
      [0, -0.09, 0.498, 0.066, 0.039],
      [0, -0.074, 0.495, 0.051, 0.031],
      [0, -0.076, 0.49, 0.013, 0.01],
    ],
    16,
    1,
  )
  oval(h, 0xffdaa0, -0.018, -0.088, 0.538, 0.016, 0.006, 0.005, 2)
  // Eight-panel aviator cap with stitched seams and a padded leather brow.
  const profile = [
    [0.097, 0.485, 0.432],
    [0.169, 0.495, 0.447],
    [0.257, 0.439, 0.398],
    [0.318, 0.381, 0.354],
    [0.372, 0.313, 0.291],
    [0.414, 0.2, 0.184],
    [0.435, 0.084, 0.086],
    [0.44, 0.008, 0.006],
  ]
  loft(
    h,
    leather,
    profile.map(([y, r, d]) => [0, y, -0.014, r, d]),
    32,
  )
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4
    line(
      h,
      0xbb6431,
      profile.map(([y, r, d]) => [(r + 0.005) * sin(a), y, (d + 0.005) * cos(a) - 0.014]),
      0.009,
      0,
      9,
    )
  }
  disk(h, brass, 0, 0.44, -0.014, 0.041, 0.027)
  loft(
    h,
    lining,
    [
      [0, 0.109, -0.015, 0.466, 0.429],
      [0, 0.12, -0.015, 0.505, 0.463],
      [0, 0.14, -0.015, 0.504, 0.468],
      [0, 0.217, -0.015, 0.477, 0.446],
      [0, 0.227, -0.015, 0.457, 0.423],
    ],
    32,
  )
  for (const s of pair) {
    // Brass goggles mounted on individual curved leather seals.
    const mount = joint(h, 'glass', s * 0.177, 0.202, 0.399)
    mount.rotation.order = 'YXZ'
    mount.rotation.set(-0.36, s * 0.353, s * 0.049)
    disk(mount, lining, 0, 0, 0, 0.155, 0.079, 0, PI / 2, 0, 24)
    disk(mount, bronze, 0, 0, 0.048, 0.147, 0.067, 1, PI / 2, 0, 24)
    hoop(mount, glint, 0, 0, 0.084, 0.127, 0.021, 1, 0, 0, 26)
    oval(mount, deep, 0, 0, 0.085, 0.113, 0.111, 0.036, 1, 0, 0, 0, 20)
    line(
      mount,
      0x80f7ff,
      [
        [-0.072, 0.032, 0.112],
        [-0.052, 0.064, 0.112],
        [-0.025, 0.077, 0.112],
      ],
      0.011,
      2,
      5,
    )
    oval(mount, 0xfff5ce, 0.062, -0.037, 0.113, 0.012, 0.012, 0.009, 2)
    for (let i = 0; i < 7; i++) {
      const a = 0.43 * s + 0.15 * s * i
      line(
        h,
        saffron,
        [
          [0.475 * sin(a), 0.193, -0.015 - 0.454 * cos(a)],
          [0.476 * sin(a + 0.077 * s), 0.193, -0.015 - 0.454 * cos(a + 0.077 * s)],
        ],
        0.0045,
        0,
        2,
      )
    }
    disk(h, bronze, s * 0.497, 0.16, 0.025, 0.066, 0.026, 1, 0, PI / 2)
    disk(h, glint, s * 0.516, 0.16, 0.025, 0.038, 0.027, 1, 0, PI / 2, 8)
  }
  for (const s of pair) {
    slab(h, brass, s * 0.089, 0.177, -0.47, 0.023, 0.135, 0.028, 1, 0.006)
    slab(h, brass, 0, 0.177 + s * 0.064, -0.47, 0.186, 0.02, 0.024, 1, 0.006)
  }
  slab(h, glint, 0.03, 0.177, -0.488, 0.116, 0.017, 0.023, 1, 0.005)
  slab(h, bronze, 0, 0.202, 0.474, 0.082, 0.051, 0.061, 1, 0.014)
  return { smile, gasp }
}

function explorer(p, shop) {
  const { oval, loft, line, slab, disk } = shop
  const rider = joint(p, 'scout', 0, 0.82, -0.115)
  const h = joint(rider, 'head', 0, 0.912, 0),
    eyes = []
  const mouth = headShape(h, shop, eyes)
  loft(
    rider,
    teal,
    [
      [0, -0.26, 0, 0.05, 0.05],
      [0, -0.207, 0, 0.27, 0.217],
      [0, -0.099, 0, 0.32, 0.262],
      [0, 0.152, 0, 0.307, 0.234],
      [0, 0.432, 0, 0.287, 0.228],
      [0, 0.54, 0, 0.273, 0.216],
      [0, 0.636, 0, 0.144, 0.132],
    ],
    18,
  )
  for (const s of pair) {
    const strap = [
      [s * 0.198, 0.06, 0.181],
      [s * 0.193, 0.223, 0.189],
      [s * 0.184, 0.459, 0.186],
      [s * 0.181, 0.516, 0.113],
      [s * 0.169, 0.513, -0.116],
      [s * 0.184, 0.441, -0.18],
      [s * 0.195, 0.21, -0.184],
    ]
    line(rider, lining, strap, 0.041, 0, 12)
    slab(rider, brass, s * 0.18, 0.409, 0.193, 0.095, 0.071, 0.038, 1, 0.008, 0, 0, s * 0.32)
  }
  // Scarf collar with brass toggle.
  loft(
    rider,
    silk,
    [
      [0, 0.436, 0, 0.247, 0.243, wine],
      [0, 0.452, 0, 0.341, 0.26],
      [0, 0.511, 0, 0.368, 0.269],
      [0, 0.559, 0, 0.361, 0.272],
      [0, 0.587, 0, 0.341, 0.257, wine],
      [0, 0.601, 0, 0.355, 0.262],
      [0, 0.631, 0, 0.33, 0.248],
    ],
    20,
  )
  disk(rider, brass, 0, 0.487, 0.265, 0.06, 0.038, 1, PI / 2)
  for (let i = 0; i < 3; i++) disk(rider, glint, 0, 0.347 - i * 0.118, 0.231, 0.021, 0.016, 1, PI / 2, 0, 8)
  // Rolled map and waxed canvas knapsack.
  slab(rider, lining, 0, 0.235, -0.226, 0.43, 0.427, 0.198, 0, 0.047)
  slab(rider, leather, 0, 0.314, -0.296, 0.458, 0.21, 0.103, 0, 0.032)
  slab(rider, bronze, 0, 0.19, -0.349, 0.078, 0.177, 0.024, 0, 0.009)
  slab(rider, glint, 0, 0.23, -0.367, 0.094, 0.064, 0.02, 1, 0.009)
  disk(rider, cream, 0, 0.41, -0.32, 0.074, 0.596, 0, 0, PI / 2)
  for (const s of pair) disk(rider, lining, s * 0.147, 0.41, -0.32, 0.081, 0.044, 0, 0, PI / 2)
  const arms = []
  for (const s of pair) {
    const shoulder = joint(rider, 'shoulder', s * 0.228, 0.427, 0)
    const elbow = joint(shoulder, 'elbow', s * 0.253, -0.032, 0.093)
    arms.push({
      s,
      shoulder,
      elbow,
      wrist: new T.Vector3(s * 0.251, 0.047, 0.277).normalize(),
      swivel: new T.Quaternion(),
    })
    loft(
      shoulder,
      deep,
      [
        [0, 0, 0, 0.106],
        [s * 0.071, -0.011, 0.037, 0.121],
        [s * 0.19, -0.028, 0.078, 0.102],
        [s * 0.211, -0.029, 0.081, 0.103, 0.111, brass],
        [s * 0.253, -0.032, 0.093, 0.081, 0.081, toe],
      ],
      12,
    )
    loft(
      elbow,
      toe,
      [
        [0, 0, 0, 0.08],
        [s * 0.095, 0.028, 0.108, 0.079],
        [s * 0.197, 0.05, 0.212, 0.081],
        [s * 0.262, 0.052, 0.266, 0.078],
      ],
      12,
    )
    oval(elbow, toe, s * 0.251, 0.047, 0.277, 0.099, 0.086, 0.098)
    for (let i = -1; i <= 1; i++)
      oval(elbow, 0x4e2927, s * (0.233 + i * 0.051), 0.059, 0.333, 0.036, 0.055, 0.054)
    oval(elbow, brown, s * 0.195, 0.099, 0.285, 0.047, 0.041, 0.061)
  }
  // Ringed plume wraps over the rim and out to port, leaving the badge clear.
  const tail = joint(p, 'tail', -0.2, 0.843, 0.085)
  const knots = [
    [-0.05, 0, 0, 0.068],
    [-0.13, 0.18, 0.204, 0.107],
    [-0.232, 0.431, 0.534, 0.137],
    [-0.381, 0.553, 0.726, 0.156],
    [-0.622, 0.619, 0.931, 0.181],
    [-0.875, 0.709, 1.043, 0.17],
    [-1.026, 0.866, 1.141, 0.136],
    [-1.076, 1.084, 1.152, 0.085],
    [-1.038, 1.213, 1.081, 0.005],
  ]
  const radii = new T.CatmullRomCurve3(knots.map(([, y, , r], i) => new T.Vector3(i, r, 0)))
  const path = new T.CatmullRomCurve3(knots.map(([x, y, z]) => new T.Vector3(x, y, z)))
  loft(
    tail,
    fur,
    Array.from({ length: 48 }, (_, i) => {
      const f = i / 47,
        point = path.getPoint(f)
      const r = radii.getPoint(f).y
      return [point.x, point.y, point.z, r, r, i > 42 ? cream : i % 10 < 5 ? 0xf7872d : 0x9d3018]
    }),
    16,
  )
  tail.scale.set(0.847, 1, 0.953)
  const knot = joint(p, 'bow', 0.237, 1.341, 0.083)
  oval(knot, silk, 0, 0, 0, 0.14, 0.098, 0.126)
  // Streamers are linked to the neck but follow the slipstream, independent of gaze.
  const pennants = pair.map((s) => {
    const chain = []
    let parent = p
    for (let i = 0; i < 4; i++) {
      const part = joint(parent, 'ribbon', i ? 0 : 0.24, i ? 0 : 1.345, i ? 0.279 : 0.084)
      const w = s > 0 ? 0.115 : 0.081
      const length = i === 3 ? 0.237 : 0.307
      slab(part, i % 2 ? silk : 0xe41631, 0, 0, length * 0.5, w * 2, 0.037, length, 0, 0.009)
      if (i === 3) slab(part, glint, 0, 0.019, 0.175, w * 1.96, 0.007, 0.035, 0)
      parent = part
      chain.push(part)
    }
    return chain
  })
  return { rider, h, eyes, arms, tail, pennants, knot, mouth }
}

export function createCart() {
  const root = new T.Group(),
    shop = workshop()
  root.name = 'Scout cart'
  const shafts = pair.map((s) => wheelset(root, shop, 0.72 * s))
  const bed = joint(root, 'suspension')
  carriage(bed, shop)
  const { rider, h, eyes, arms, tail, pennants, knot, mouth } = explorer(bed, shop)
  shop.bake()
  const target = new T.Vector3(),
    local = new T.Quaternion()
  let prev = null,
    turn = 0,
    leaning = 0,
    lift = 0
  function update(t, speed = 0, lean = 0, mood = 'ride', distance=null) {
    const dt = prev == null || prev > t ? 1 : min(0.35, t - prev)
    prev = t
    const rush = min(1, abs(speed) / 19)
    const cheer = mood === 'cheer',
      fall = mood === 'fall',
      idle = mood === 'idle'
    const raise = fall || cheer
    const bounce = sin(t * 8.7),
      wave = sin(t * 3.9),
      sway = sin(t * 1.78)
    leaning += (lean - leaning) * (1 - Math.exp(-dt * 13))
    turn += ((mood === 'ride' ? 1 : 0) - turn) * (1 - Math.exp(-dt * 9))
    lift += ((raise ? 1 : 0) - lift) * (1 - Math.exp(-dt * 9))
    if(distance!==null) {
      leaning=lean
      turn=mood==='ride'?1:0
      lift=raise?1:0
    }
    for (const wheel of shafts)
      wheel.rotation.x = (distance===null ? wheel.rotation.x-speed*dt/.234 : -distance/.234) % (2*PI)
    bed.rotation.z = 0.007 * wave - 0.026 * leaning
    bed.position.y = 0.005 * rush * sin(t * 34) + 0.003 * cos(t * 14)
    rider.rotation.y = PI * turn - 0.057 * sway + 0.19 * leaning
    rider.rotation.z = -(1 - 2 * turn) * leaning * 0.183
    rider.position.x = leaning * 0.125
    rider.position.y =
      0.82 +
      0.01 * wave +
      lift * (cheer ? 0.129 : 0.085) * (0.68 + 0.32 * bounce) +
      0.012 * rush * sin(t * 13)
    h.rotation.y = idle ? 0.39 * sin(1.79 * t) : -0.36 * leaning + 0.078 * wave
    h.rotation.x = (idle ? -0.205 : -0.081) + 0.033 * wave + (fall ? -0.22 : 0.03 * bounce)
    h.rotation.z = 0.068 * sway + 0.044 * bounce * lift
    mouth.smile.visible = !fall
    mouth.gasp.visible = fall
    mouth.gasp.scale.y = 1 + 0.21 * bounce
    const blink = 1 - 0.96 * max(0, 1 - abs(((t + 0.77) % 3.65) - 1.83) / 0.073)
    for (const eye of eyes) eye.scale.y = blink * (fall ? 1.13 : 1)
    // Place wrists on the grab rail in rider coordinates. Release when
    // turning around or waving, easing towards the animated pose in mid-turn.
    const waveArms = max(lift, sin(turn * PI))
    local.copy(rider.quaternion).invert()
    for (const { s, shoulder, elbow, wrist, swivel } of arms) {
      shoulder.rotation.z = s * waveArms * (0.85 + 0.19 * sin(12 * t + s))
      target.set((turn > 0.5 ? -s : s) * 0.888, 1.333, turn > 0.5 ? -0.48 : 0.232)
      target.sub(rider.position).applyQuaternion(local).sub(shoulder.position)
      shoulder.scale.x = 1 + (target.length() / 0.623 - 1) * (1 - waveArms)
      target.x /= shoulder.scale.x
      target.sub(elbow.position)
      elbow.scale.setScalar(1 + (target.length() / 0.377 - 1) * (1 - waveArms))
      swivel.setFromUnitVectors(wrist, target.normalize())
      elbow.rotation.set(0, s * 0.26, s * 0.079)
      elbow.quaternion.slerp(swivel, 1 - waveArms)
    }
    tail.position.x = rider.position.x - 0.2
    tail.position.y = rider.position.y + 0.023
    tail.rotation.x = 0.042 * sin(t * 4.82)
    tail.rotation.y = 0.077 * wave + 0.057 * leaning
    tail.rotation.z = 0.083 * sway + 0.053 * bounce * rush
    knot.position.set(0.171 + leaning * 0.186, rider.position.y + 0.52, 0.097)
    for (let j = 0; j < pennants.length; j++) {
      const ribbon = pennants[j]
      ribbon[0].position.copy(knot.position)
      for (let i = 0; i < ribbon.length; i++) {
        const node = ribbon[i]
        node.rotation.y = (i === 0 ? 0.62 + j * 0.44 : -0.121) + 0.103 * sin(t * 8.6 - i * 0.9 + j)
        node.rotation.x =
          (i === 0 ? -0.125 : 0.112) + (0.102 + rush * 0.069) * sin(t * 11.7 - i * 1.15 + j * 1.71)
        node.rotation.z = 0.21 * sin(t * 6 - i * 1.45)
      }
    }
  }
  return { root, update }
}
