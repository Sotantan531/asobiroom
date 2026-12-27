// Distinct jointed guardian rigs, assembled into one indexed surface per finish and joint.
import * as T from '../billiards/vendor/three.module.min.js'
const { sin, cos, PI } = Math,
  tau = PI * 2
const black = 0x060820,
  gold = 0xffaf31,
  bone = 0xffeabc,
  white = 0xfff9ce,
  iron = 0x395582
const signs = [-1, 1]

export function polished(material, strength = 0.36) {
  material.customProgramCacheKey = () => 'kt-alloy' + strength
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 env=reflect(-normalize(vViewPosition),normal);
      float softbox=pow(max(0.,dot(env,normalize(vec3(-.25,.83,.55)))),16.);
      float strip=smoothstep(.87,1.,cos(env.y*10.-.65+env.x*1.5));
      float fresnel=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
      outgoingLight+=${strength.toFixed(3)}*(vec3(.66,.88,1.)*(.86*fresnel+.19*strip)+vec3(1.,.86,.61)*softbox);
      #include <opaque_fragment>`,
    )
  }
  return material
}
export function joint(parent, x = 0, y = 0, z = 0) {
  const group = new T.Group()
  group.position.set(x, y, z)
  parent.add(group)
  return group
}
export function studio(root, metalness = 0.34, roughness = 0.32) {
  const steel = polished(
    new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: T.DoubleSide }),
    0.22,
  )
  const flux = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const parts = new Map()
  function surface(parent, glow) {
    if (!parts.has(parent)) parts.set(parent, [null, null])
    return (parts.get(parent)[+glow] ??= { pos: [], rgb: [], idx: [] })
  }
  // Cross sections use parallel transport to avoid twist at inflections and cusps.
  function sweep(parent, rows, c, glow = false, n = 9) {
    const { pos, rgb, idx } = surface(parent, glow)
    const pts = rows.map(([x, y, z]) => new T.Vector3(x, y, z))
    let ax = new T.Vector3(0, 0, 1)
    const tint = new T.Color(c)
    for (let i = 0; i < pts.length; i++) {
      const dir = pts[Math.min(i + 1, pts.length - 1)]
        .clone()
        .sub(pts[Math.max(0, i - 1)])
        .normalize()
      if (Math.abs(dir.dot(ax)) > 0.995) ax = new T.Vector3(0, 1, 0)
      const up = new T.Vector3().crossVectors(ax, dir).normalize()
      ax.crossVectors(dir, up).normalize()
      const offset = pos.length / 3,
        radius = rows[i][3],
        height = rows[i][4] ?? radius
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n
        const v = pts[i]
          .clone()
          .addScaledVector(ax, cos(a) * radius)
          .addScaledVector(up, sin(a) * height)
        pos.push(v.x, v.y, v.z)
        const shade = glow ? 1 : 0.65 + 0.31 * cos(a) + 0.22 * sin(a)
        rgb.push(tint.r * shade, tint.g * shade, tint.b * shade)
        const k = offset + j,
          l = offset + ((j + 1) % n)
        if (i) idx.push(k - n, l - n, k, l - n, l, k)
      }
    }
  }
  function detail(parent, geometry, c, glow = false) {
    const { pos, rgb, idx } = surface(parent, glow),
      tint = new T.Color(c)
    const base = pos.length / 3,
      verts = geometry.attributes.position
    for (let i = 0; i < verts.count; i++) {
      pos.push(verts.getX(i), verts.getY(i), verts.getZ(i))
      rgb.push(tint.r, tint.g, tint.b)
    }
    if (geometry.index) {
      for (const i of geometry.index.array) idx.push(base + i)
    } else for (let i = 0; i < verts.count; i++) idx.push(base + i)
  }
  function oval(p, x, y, z, a, b, d, c, angle = 0, glow = false) {
    detail(p, new T.SphereGeometry(1, 14, 9).scale(a, b, d).rotateZ(angle).translate(x, y, z), c, glow)
  }
  function ring(p, r, w, z, c, glow = false) {
    detail(p, new T.TorusGeometry(r, w, 6, 56).translate(0, 0, z), c, glow)
  }
  function finish(normalize = true) {
    parts.forEach((bins, p) =>
      bins.forEach((v, i) => {
        if (!v) return
        const g = new T.BufferGeometry()
        g.setAttribute('position', new T.Float32BufferAttribute(v.pos, 3))
        g.setAttribute('color', new T.Float32BufferAttribute(v.rgb, 3))
        g.setIndex(v.idx)
        g.computeVertexNormals()
        p.add(new T.Mesh(g, i ? flux : steel))
      }),
    )
    parts.clear()
    if (!normalize) return
    const box = new T.Box3().setFromObject(root, true)
    root.scale.setScalar(1 / (box.max.x - box.min.x))
  }
  return { sweep, oval, detail, ring, finish, flux }
}

function wyrm(root, sea) {
  const frame = joint(root),
    head = joint(frame, 0, 0.02, 0.08),
    spine = joint(frame),
    jaw = joint(head, 0, -0.14, 0.38)
  const { sweep, oval, finish } = studio(frame)
  const hide = sea ? 0x192945 : 0xeda62b,
    armor = sea ? 0x395582 : 0xffce58,
    edge = sea ? 0x6995c0 : 0xfffbd6
  const fin = sea ? 0xff4d0a : 0x00befe,
    heart = sea ? 0xffc02e : 0xaaffff
  const joints = []
  head.scale.setScalar(1.14)
  // Segmented collars and lateral dorsal plates along a coiling tail.
  const curve = new T.CatmullRomCurve3(
    [
      [0, 0, 0],
      [-1.4, 0.42, -0.97],
      [-2.56, -0.14, -1.43],
      [-2.64, -1.28, -1.37],
      [-1.47, -1.8, -1.31],
      [0.17, -1.54, -1.23],
      [1.94, -0.49, -1.12],
      [2.66, -0.72, -1.17],
      [2.95, -1.65, -1.28],
      [2.21, -2.38, -1.4],
      [1.41, -2.15, -1.4],
    ].map((p) => new T.Vector3(...p)),
  )
  const rows = []
  for (let i = 0; i <= 75; i++) {
    const u = i / 75,
      p = curve.getPointAt(u),
      r = 0.018 + 0.54 * (1 - u ** 2.7)
    rows.push([p.x, p.y, p.z, r])
    const d = curve.getTangentAt(u),
      dx = -d.y * r,
      dy = d.x * r
    if (i % 2 === 0) {
      sweep(
        spine,
        [
          [p.x, p.y, p.z, r * 0.45],
          [p.x - dx, p.y - dy, p.z, r * 0.28],
          [p.x - dx * 1.61 + d.x * r * 0.8, p.y - dy * 1.61 + d.y * r * 0.8, p.z - 0.15, 0.002],
        ],
        i % 4 ? armor : edge,
        false,
        6,
      )
      const band = []
      for (let j = -4; j <= 4; j++) {
        const a = (j * PI) / 8
        const bend = (j % 2 === 0 ? 0.06 : 0.14) * r
        band.push([
          p.x + dx * sin(a) * 1.035 + d.x * bend,
          p.y + dy * sin(a) * 1.035 + d.y * bend,
          p.z + r * cos(a) * 1.04,
          r * (i % 6 ? 0.032 : 0.071),
        ])
      }
      sweep(spine, band, i % 6 ? armor : fin, i % 6 === 0, 5)
      for (const k of [-1, 0, 1]) {
        const x = p.x + dx * 0.62 * k,
          y = p.y + dy * 0.62 * k,
          z = p.z + r * (k ? 0.69 : 0.93)
        sweep(
          spine,
          [
            [x - d.x * 0.12, y - d.y * 0.12, z, 0.014],
            [x, y, z, 0.105, 0.153],
            [x + d.x * 0.22, y + d.y * 0.22, z + 0.048, 0.005],
          ],
          (i + k) % 4 ? hide : armor,
          false,
          6,
        )
      }
    }
  }
  sweep(spine, rows, hide, false, 14)
  // Sculpted skull, snout and articulated lower jaw.
  oval(head, 0, 0.17, 0.14, 0.74, 0.63, 0.59, hide)
  oval(head, 0, -0.19, 0.58, 0.41, 0.44, 0.19, 0x55091a)
  oval(head, 0, -0.26, 0.77, 0.29, 0.36, 0.053, fin, 0, true)
  const breath = joint(head, 0, -0.27, 0.83)
  oval(breath, 0, 0, 0, 0.18, 0.24, 0.032, heart, 0, true)
  oval(breath, 0, -0.04, 0.03, 0.096, 0.18, 0.025, white, 0, true)
  oval(jaw, 0, -0.38, 0.42, 0.34, 0.12, 0.31, hide)
  sweep(
    jaw,
    [
      [0, -0.26, 0.35, 0.17],
      [0, -0.53, 0.51, 0.128],
      [0, -0.78, 0.36, 0.001],
    ],
    armor,
  )
  for (let j = -4; j <= 4; j++) {
    const x = j * 0.066
    sweep(
      head,
      [
        [x, -0.075, 0.945, 0.041],
        [x, -0.155, 0.953, 0.026],
        [x * 0.93, -0.198 - (Math.abs(j) === 3 ? 0.108 : 0), 0.97, 0.001],
      ],
      bone,
      false,
      7,
    )
    sweep(
      jaw,
      [
        [x, -0.34, 0.56, 0.043],
        [x * 0.95, -0.25, 0.56, 0.021],
        [x * 0.87, -0.22, 0.58, 0.001],
      ],
      bone,
      false,
      7,
    )
  }
  for (let j = 0; j < 5; j++) {
    const y = 0.26 + j * 0.132,
      z = 0.79 - j * 0.12
    sweep(
      head,
      [
        [0, y - 0.16, z, 0.017],
        [0, y, z, 0.072, 0.165],
        [0, y + 0.22, z - 0.11, 0.049, 0.085],
        [0, y + 0.33, z - 0.15, 0.002],
      ],
      j % 2 ? hide : armor,
      false,
      6,
    )
  }
  for (const s of signs) {
    const side = (p, path, c, glow, n) =>
      sweep(
        p,
        path.map(([x, ...rest]) => [x * s, ...rest]),
        c,
        glow,
        n,
      )
    side(
      jaw,
      [
        [0.11, -0.41, 0.42, 0.074],
        [0.31, -0.29, 0.39, 0.114],
        [0.45, -0.09, 0.21, 0.116],
        [0.63, 0.19, -0.08, 0.04],
      ],
      armor,
    )
    side(
      head,
      [
        [0.17, -0.1, 0.92, 0.028],
        [0.39, -0.03, 0.76, 0.117],
        [0.56, 0.12, 0.52, 0.15],
        [0.95, 0.25, 0.25, 0.018],
      ],
      armor,
    )
    // Distinct swept antlers, forked horns and a layered fan of cheek spines.
    side(
      head,
      [
        [0.34, 0.45, 0.12, 0.21],
        [0.57, 0.67, 0.19, 0.174],
        [0.94, 0.76, 0.18, 0.115],
        [1.18, 0.99, 0.09, 0.074],
        [1.28, 1.31, -0.18, 0.001],
      ],
      gold,
    )
    side(
      head,
      [
        [0.72, 0.68, 0.18, 0.114],
        [0.87, 0.95, 0.19, 0.064],
        [0.83, 1.25, 0.08, 0.002],
      ],
      bone,
    )
    side(
      head,
      [
        [0.87, 0.75, 0.18, 0.08],
        [1.25, 0.74, 0.14, 0.057],
        [1.49, 0.86, 0.02, 0.001],
      ],
      bone,
    )
    for (let i = 0; i < 6; i++) {
      const y = 0.47 - i * 0.145,
        dy = 0.65 - i * 0.17,
        x = 1.14 + (i % 3) * 0.145
      side(
        head,
        [
          [0.32, y, 0.16, 0.162],
          [0.67, y + 0.2 * dy, 0.21, 0.158, 0.21],
          [x * 0.72, y + 0.67 * dy, 0.24, 0.093, 0.117],
          [x, y + dy, -0.1, 0.002],
        ],
        i % 2 ? hide : armor,
      )
      side(
        head,
        [
          [0.56, y + 0.2 * dy, 0.378, 0.016],
          [x * 0.72, y + 0.67 * dy, 0.345, 0.02],
          [x, y + dy, -0.1, 0.002],
        ],
        i % 3 === 1 ? fin : edge,
        i % 3 === 1,
        5,
      )
    }
    oval(head, 0.31 * s, 0.236, 0.701, 0.255, 0.158, 0.093, black, s * 0.52)
    oval(head, 0.31 * s, 0.236, 0.785, 0.202, 0.083, 0.056, fin, s * 0.52, true)
    oval(head, 0.293 * s, 0.222, 0.831, 0.087, 0.064, 0.031, heart, s * 0.52, true)
    oval(head, 0.28 * s, 0.209, 0.861, 0.029, 0.053, 0.018, white, 0, true)
    side(
      head,
      [
        [0.038, 0.12, 0.91, 0.015],
        [0.219, 0.31, 0.835, 0.096],
        [0.5, 0.466, 0.697, 0.131],
        [0.69, 0.5, 0.52, 0.089],
        [0.95, 0.69, 0.23, 0.002],
      ],
      hide,
    )
    side(
      head,
      [
        [0.088, 0.19, 0.96, 0.012],
        [0.221, 0.34, 0.931, 0.029],
        [0.48, 0.526, 0.795, 0.035],
        [0.71, 0.57, 0.55, 0.011],
        [0.95, 0.69, 0.23, 0.002],
      ],
      edge,
    )
    oval(head, 0.107 * s, 0.03, 0.951, 0.211, 0.126, 0.154, hide, -s * 0.19)
    oval(head, 0.138 * s, 0.038, 1.083, 0.068, 0.043, 0.035, black, -s * 0.4)
    const whisker = joint(head, s * 0.194, 0.013, 0.942)
    side(
      whisker,
      [
        [0, 0, 0, 0.043],
        [0.27, -0.086, 0.07, 0.032],
        [0.64, 0.034, 0.04, 0.025],
        [0.96, 0.05, 0, 0.02],
        [1.35, -0.24, -0.2, 0.013],
        [1.71, -0.22, -0.48, 0.009],
        [1.86, 0.04, -0.63, 0.001],
      ],
      gold,
    )
    joints.push([whisker, s])
    if (!sea) {
      const wing = joint(frame, s * 0.44, 0, -0.47)
      joints.push([wing, s])
      for (let j = 0; j < 8; j++) {
        const length = 2.79 - j * 0.145,
          y = 1.26 - j * 0.25
        side(
          wing,
          [
            [0, 0.1, 0, 0.17],
            [0.94, 0.37 + y * 0.21, 0, 0.136, 0.238],
            [length * 0.76, y * 0.76, 0.04, 0.087, 0.148],
            [length, y, -0.32, 0.002],
          ],
          j % 2 ? armor : gold,
        )
        side(
          wing,
          [
            [0.94, 0.37 + y * 0.21, 0.138, 0.024],
            [length * 0.76, y * 0.76, 0.13, 0.013],
            [length, y, -0.32, 0.002],
          ],
          j % 2 ? heart : edge,
        )
      }
    }
  }
  finish()
  root.userData.update = (t, u, act, cast = 0) => {
    const charge = act === 'intro' ? 0.26 + 0.76 * cast : act === 'hit' ? 1 : u
    const recoil = act === 'win' ? 1 : 0
    head.rotation.set(
      0.048 * sin(t * 2.4) - 0.17 * charge - 0.21 * recoil,
      0.125 * sin(t * 1.74) + recoil * 0.34 * sin(t * 11),
      0.038 * sin(t * 2.9),
    )
    spine.rotation.z = 0.065 * sin(t * 2.8)
    spine.position.y = 0.072 * cos(t * 2.3)
    spine.rotation.y = 0.102 * sin(t * 1.5)
    jaw.rotation.x = 0.21 + 0.15 * sin(t * 3.6) + 0.32 * charge + 0.27 * recoil
    breath.scale.setScalar(0.68 + 0.19 * cos(t * 7) + 0.62 * charge)
    frame.position.y = 0.012 * cos(t * 2.6)
    for (const [o, s] of joints) o.rotation.z = s * (0.105 * cos(3.1 * t) + 0.08 * charge)
  }
  return root
}

// Clockwork winged sentinel and eclipse spirit; independently orbiting halos.
function sentinel(root, space) {
  const frame = joint(root),
    torso = joint(frame),
    halo = joint(frame, 0, 0, -0.53),
    dial = joint(torso, 0, space ? -0.423 : -0.365, 0.56)
  const { sweep, oval, detail, ring, finish } = studio(frame)
  const fire = space ? 0xff2ad5 : 0x00f5ff,
    cold = space ? 0x6c3af2 : 0x152952,
    trim = space ? 0x8c79fd : gold
  const arms = []
  for (const s of signs) {
    const shoulder = joint(torso, s * 0.78, 0.25, 0),
      hand = joint(shoulder, 0.51 * s, -0.59, 0.34)
    arms.push([shoulder, s, hand])
    if (space) {
      for (let j = 0; j < 4; j++) {
        const a = j * 0.12
        sweep(
          shoulder,
          [
            [0, 0, 0, 0.22],
            [s * 0.41, a - 0.05, -0.19, 0.17],
            [s * (0.92 - j * 0.11), a + 0.24, -0.32, 0.11],
            [s * (1.13 - j * 0.12), a + 0.71, -0.53, 0.07],
            [s * (1.01 - j * 0.19), a + 1, -0.73, 0.012],
          ],
          j % 2 ? black : cold,
        )
      }
    } else {
      for (let j = 0; j < 4; j++) {
        const y = -j * 0.188
        sweep(
          shoulder,
          [
            [-s * 0.15, y, 0, 0.31],
            [0.2 * s, y + 0.18, 0.11, 0.24],
            [0.6 * s, y + 0.23, 0.12, 0.123],
            [0.88 * s, y + 0.54, -0.11, 0.006],
          ],
          j % 2 ? iron : gold,
          false,
          6,
        )
      }
      oval(shoulder, 0, 0.1, 0.32, 0.23, 0.23, 0.11, gold)
      oval(shoulder, 0, 0.1, 0.43, 0.14, 0.14, 0.05, fire, 0, true)
    }
    sweep(
      shoulder,
      [
        [0, 0, 0, 0.222],
        [0.39 * s, -0.24, 0.04, 0.143],
        [0.44 * s, -0.45, 0.19, 0.195],
        [0.5 * s, -0.62, 0.29, 0.143],
      ],
      cold,
    )
    oval(hand, 0, 0, 0, 0.31, 0.29, 0.23, space ? black : iron)
    oval(hand, 0, 0, 0.22, 0.15, 0.15, 0.084, fire, 0, true)
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * s * 0.156
      sweep(
        hand,
        [
          [x, -0.05, 0, 0.102],
          [x * 1.34, -0.32, 0.06, 0.092],
          [x * 1.2, -0.53, 0.19, 0.055],
          [x * 0.8, -0.61, 0.4, 0.002],
        ],
        trim,
        false,
        6,
      )
    }
  }
  ring(halo, 1.32, 0.058, 0, trim)
  ring(halo, 1.47, 0.018, 0.01, fire, true)
  ring(halo, 1.59, 0.035, 0, trim)
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48
    if (space) {
      const r = 1.32 + 0.17 * sin(a * 4)
      sweep(
        halo,
        [
          [r * cos(a), r * sin(a), 0.02, 0.081],
          [(r + 0.12) * cos(a + 0.25), (r + 0.12) * sin(a + 0.25), 0.1, 0.05],
          [(r + 0.24) * cos(a + 0.37), (r + 0.24) * sin(a + 0.37), 0.18, 0.001],
        ],
        i % 4 ? cold : fire,
        i % 4 === 0,
        6,
      )
    } else {
      detail(halo, new T.BoxGeometry(0.099, i % 2 ? 0.21 : 0.38, 0.13).translate(0, 1.57, 0).rotateZ(a), gold)
    }
  }
  oval(torso, 0, 0.22, -0.18, 0.73, 0.8, 0.54, black)
  for (const s of signs) {
    for (let i = 0; i < 3; i++) {
      const y = 0.67 - i * 0.19
      sweep(
        torso,
        [
          [s * 0.19, y, 0.11, 0.165],
          [s * 0.42, y + 0.25, 0.2, 0.141],
          [s * (0.57 + i * 0.18), y + 0.4, 0.1, 0.101],
          [s * (0.52 + i * 0.26), y + 0.74, 0, 0.003],
        ],
        i % 2 ? trim : cold,
      )
    }
    sweep(
      torso,
      [
        [0, 0.03, 0.39, 0.043],
        [s * 0.42, 0.23, 0.39, 0.15],
        [s * 0.52, 0.5, 0.37, 0.089],
        [s * 0.68, 0.69, 0.12, 0.005],
      ],
      trim,
      false,
      6,
    )
    oval(torso, s * 0.213, 0.436, 0.404, 0.213, 0.11, 0.067, black, s * 0.52)
    oval(torso, s * 0.213, 0.453, 0.478, 0.185, 0.08, 0.064, fire, s * 0.52, true)
    oval(torso, s * 0.203, 0.454, 0.537, 0.026, 0.066, 0.014, white, 0, true)
    sweep(
      torso,
      [
        [0, 0.48, 0.49, 0.089],
        [s * 0.38, 0.68, 0.43, 0.1],
        [s * 0.64, 0.8, 0.16, 0.001],
      ],
      cold,
      false,
      6,
    )
  }
  sweep(
    torso,
    [
      [0, 0.38, 0.4, 0.074],
      [0, 0.68, 0.5, 0.16],
      [0, 0.91, 0.41, 0.088],
      [0, 1.43, 0.081, 0.001],
    ],
    trim,
    false,
    5,
  )
  oval(dial, 0, 0, -0.26, 0.67, 0.67, 0.23, space ? 0x010103 : cold)
  ring(dial, 0.68, 0.084, 0, trim)
  ring(dial, 0.599, 0.024, 0.03, fire, true)
  ring(dial, 0.707, 0.011, 0.082, space ? fire : bone, true)
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24
    if (space) {
      const r = 0.753 + (i % 2 ? 0.018 : 0.071) * (1 - Math.max(0, sin(a)))
      sweep(
        dial,
        [
          [0.66 * cos(a), 0.66 * sin(a), 0.051, 0.027],
          [r * cos(a + 0.072), r * sin(a + 0.072), 0.042, 0.005],
        ],
        trim,
        false,
        5,
      )
    } else {
      oval(
        dial,
        0.658 * cos(a),
        0.658 * sin(a),
        0.082,
        0.02,
        0.02,
        0.016,
        i % 2 ? black : fire,
        0,
        i % 2 === 0,
      )
    }
  }
  const hand = joint(dial)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    if (!space)
      detail(dial, new T.BoxGeometry(0.043, 0.115, 0.056).translate(0, 0.503, 0).rotateZ(a), bone, true)
    else {
      const path = []
      for (let j = 0; j < 9; j++) {
        const r = 0.32 + j * 0.026
        path.push([r * cos(a + j * 0.18), r * sin(a + j * 0.18), j * 0.015, 0.006 + j * 0.003])
      }
      sweep(hand, path, i % 2 ? trim : fire, true, 6)
    }
  }
  if (!space) {
    oval(hand, 0, 0, 0.065, 0.068, 0.068, 0.054, fire, 0, true)
    for (const x of [-0.34, 0.24])
      sweep(
        hand,
        [
          [0, 0, 0.06, 0.038],
          [x, 0.3, 0.07, 0.008],
        ],
        bone,
        true,
      )
  } else {
    ring(dial, 0.29, 0.024, 0.04, white, true)
    oval(dial, 0, 0, 0.042, 0.285, 0.285, 0.186, 0x000001)
  }
  finish()
  root.userData.update = (t, u, action, cast = 0) => {
    const attack = action === 'intro' ? 0.42 + 0.58 * cast : action === 'hit' ? 1 : u
    halo.rotation.z = t * (space ? 0.73 : -0.28)
    hand.rotation.z = space ? -t * 1.6 : -t * 0.62
    torso.rotation.y = 0.15 * sin(t * 1.92)
    torso.rotation.x = 0.07 * cos(t * 1.92)
    torso.position.y = 0.063 * sin(t * 2.3)
    frame.rotation.z = action === 'win' ? 0.22 * sin(t * 10) : 0.025 * sin(t * 3)
    for (const [arm, s, h] of arms) {
      arm.rotation.z = s * (0.25 * sin(t * 2.6) + 0.62 * attack)
      h.rotation.x = -0.32 + 0.24 * sin(t * 3)
    }
  }
  return root
}

export function guardian(course) {
  const root = new T.Group()
  return course === 0 || course === 3 ? wyrm(root, course === 3) : sentinel(root, course === 2)
}

// Rotor blades and nozzle rings are separate from the baked airframes.
export function trimFleet(body, course, jets) {
  const { detail, sweep, ring, oval, finish } = studio(body),
    rotors = []
  const sub = course === 3
  for (const [x, y, z, r] of jets)
    for (const s of x ? signs : [1]) {
      const socket = joint(body, x * s, y, z + 0.012)
      socket.scale.setScalar(r)
      ring(socket, 0.89, 0.055, 0, iron)
      ring(socket, 0.74, 0.03, 0.018, sub ? gold : 0x37dbff, true)
      for (let i = 0; i < 16; i++) {
        const a = (tau * i) / 16
        detail(
          socket,
          new T.BoxGeometry(0.071, 0.17, 0.047).translate(0, 0.845, 0.028).rotateZ(a),
          i % 2 ? black : iron,
        )
      }
      if (sub) {
        const rotor = joint(socket)
        rotors.push([rotor, s])
        for (let i = 0; i < 6; i++) {
          detail(
            rotor,
            new T.SphereGeometry(1, 8, 6)
              .scale(0.126, 0.34, 0.04)
              .rotateZ(-0.35)
              .translate(0, 0.39, 0.06)
              .rotateZ((i * PI) / 3),
            iron,
          )
        }
        oval(rotor, 0, 0, 0.17, 0.25, 0.25, 0.15, gold)
      } else {
        oval(socket, 0, 0, 0.028, 0.42, 0.42, 0.05, white, 0, true)
      }
    }
  for (const s of signs) {
    if (sub) {
      sweep(
        body,
        [
          [s * 0.27, 0.42, 0.44, 0.06],
          [s * 0.37, 0.54, 0.19, 0.041],
          [s * 0.39, 0.54, -0.42, 0.034],
          [s * 0.23, 0.45, -0.78, 0.031],
        ],
        gold,
      )
      oval(body, s * 0.68, 0.34, 0.07, 0.135, 0.13, 0.16, iron)
      oval(body, s * 0.68, 0.38, 0.19, 0.096, 0.096, 0.055, white, 0, true)
      for (let j = 0; j < 5; j++) oval(body, s * 0.54, 0.24 - j * 0.109, 0.793, 0.025, 0.025, 0.034, gold)
    } else if (course !== 2) {
      const edge = course === 1 ? 1.68 : 2.2
      sweep(
        body,
        [
          [s * 0.44, 0.112, -0.55, 0.044],
          [s * 0.64, 0.112, 0.17, 0.067],
          [s * 0.56, 0.38, 0.68, 0.042],
          [s * 0.67, 0.121, 0.86, 0.049],
        ],
        course === 1 ? gold : iron,
        false,
        5,
      )
      sweep(
        body,
        [
          [s * 0.89, 0.087, 0.76, 0.018],
          [s * edge, 0.087, 0.85, 0.011],
        ],
        black,
      )
      oval(body, s * edge, 0.078, 0.87, 0.058, 0.038, 0.076, s === 1 ? 0x00ffe3 : 0xff2916, 0, true)
      oval(body, s * 0.258, 0.31, -0.3, 0.029, 0.033, 0.23, iron)
    } else {
      for (let j = 0; j < 4; j++)
        detail(
          body,
          new T.BoxGeometry(0.073, 0.041, 0.19).translate(s * 0.136, 0.319, 0.05 + j * 0.254),
          j % 2 ? iron : black,
        )
      sweep(
        body,
        [
          [s * 0.56, 0.142, -0.49, 0.021],
          [s * 0.56, 0.244, -0.11, 0.021],
          [s * 0.56, 0.244, 1.21, 0.021],
        ],
        iron,
      )
    }
  }
  if (sub) {
    sweep(
      body,
      [
        [0, 0.38, 0.35, 0.041],
        [0, 0.81, 0.36, 0.022],
        [0, 1.07, 0.35, 0.017],
      ],
      iron,
    )
    oval(body, 0, 1.07, 0.35, 0.046, 0.046, 0.046, white, 0, true)
    ring(joint(body, 0, 0, 0.935), 0.18, 0.026, 0, gold)
  }
  finish(false)
  return (t) => {
    for (const [rotor, s] of rotors) rotor.rotation.z = s * t * 9
  }
}
