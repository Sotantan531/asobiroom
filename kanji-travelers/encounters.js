// Every ordinary encounter is a short performance: approach, anticipation,
// a single cast and exit. Batch by finish and joint, not by individual trim.
import * as T from '../billiards/vendor/three.module.min.js'
import { studio, joint, guardian } from './guardians.js'
const cast = [
  ['daruma', 'oni', 'tengu', 'mummy', 'scarab', 'sphinx', 'idol', 'knight', 'gargoyle'],
  ['ptera', 'tri', 'rex', 'ninja', 'shogun', 'puppet', 'drone', 'bot', 'cannon'],
  ['beetle', 'stone', 'beast', 'bird', 'zeppelin', 'sky', 'meteor', 'ufo', 'cruiser'],
  ['puffer', 'crab', 'shark', 'eel', 'octopus', 'wreck', 'angler', 'squid', 'abyss'],
]
const { sin, cos, PI } = Math,
  tau = 2 * PI,
  signs = [-1, 1]
const ink = 0x100d20,
  night = 0x182241,
  iron = 0x506589,
  silver = 0xb5d7ed,
  gold = 0xffae23,
  lemon = 0xffea80,
  ivory = 0xfff1cb,
  scarlet = 0xd31626,
  claret = 0x74163a,
  rust = 0xba4820,
  tan = 0xd9aa63,
  ice = 0x1ae4ff,
  plasma = 0xff4a13,
  white = 0xffffff

// A convex section becomes a folded plate. The central ridge picks up
// the moving launch light even when the silhouette faces the camera.
function forge(body, kind) {
  const metal = /knight|shogun|puppet|drone|bot|cannon|zeppelin|ufo|cruiser/.test(kind)
  const { sweep, oval, detail, finish, flux } = studio(body, metal ? 0.48 : 0.09, metal ? 0.29 : 0.52)
  // Ornament LOD is selected at construction. Reuse the unit geometry
  // for small details instead of repeatedly tessellating every sucker.
  const bead = new T.SphereGeometry(1, 8, 5)
  function o(p, x, y, z, a, b, d, c, angle = 0, glow = false) {
    if (Math.max(a, b, d) > 0.151) return oval(p, x, y, z, a, b, d, c, angle, glow)
    detail(p, bead.clone().scale(a, b, d).rotateZ(angle).translate(x, y, z), c, glow)
  }
  const pose = []
  const is = (...names) => names.includes(kind)
  const tube = (p, c, rows, lit = false, n = 8) => sweep(p, rows, c, lit, n)
  const side = (p, s, c, rows, lit = false, n) =>
    tube(
      p,
      c,
      rows.map(([x, ...r]) => [x * s, ...r]),
      lit,
      n,
    )
  const hinge = (p, x, y, z, move) => {
    const h = joint(p, x, y, z)
    pose.push((t, a) => move(h, t, a))
    return h
  }
  function geometry(p, c, v, i, glow = false) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    g.setIndex(i)
    detail(p, g, c, glow)
  }
  function plate(p, s, c, rows, ridge = 0.05, lit = false) {
    const n = rows.length,
      idx = [],
      center = [0, 0, ridge]
    const v = rows.flatMap(([x, y, z], i) => {
      center[0] += (s * x) / n
      center[1] += y / n
      center[2] += z / n
      idx.push(i, (i + 1) % n, n)
      return [s * x, y, z]
    })
    geometry(p, c, [...v, ...center], idx, lit)
  }
  // Stacked elliptical profiles, optional offset gives swept noses, gills
  // and flared hems. Horizontal bands share normals at the seam.
  function form(p, c, profile, n = 24) {
    const vertices = [],
      indices = []
    profile.forEach(([y, w, d, z = 0], k) => {
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n,
          i = k * n + j,
          l = k * n + ((j + 1) % n)
        vertices.push(w * sin(a), y, d * cos(a) + z)
        if (k) indices.push(i - n, l - n, i, l - n, l, i)
      }
    })
    geometry(p, c, vertices, indices)
  }
  function rim(p, x, y, z, r, w, c, glow = false, tilt = 0) {
    detail(p, new T.TorusGeometry(r, w, 5, 28).rotateX(tilt).translate(x, y, z), c, glow)
  }
  function lens(p, x, y, z, r, c) {
    o(p, x, y, z, r * 1.13, r * 1.13, r * 0.37, ink)
    rim(p, x, y, z + 0.25 * r, r, 0.13 * r, gold)
    o(p, x, y, z + 0.23 * r, r * 0.81, r * 0.81, r * 0.37, c, 0, true)
    o(p, x - r * 0.16, y + r * 0.17, z + r * 0.56, r * 0.33, r * 0.33, r * 0.09, white, 0, true)
  }
  function eye(p, s, x, y, z, r, c, tilt = 0.32, slit = 0.23) {
    const a = s * tilt
    o(p, s * x, y, z, r * 1.25, r * 0.82, r * 0.54, ink, a)
    o(p, s * x, y, z + r * 0.24, r, r * 0.62, r * 0.43, c, a, true)
    o(p, s * x, y, z + r * 0.62, r * slit, r * 0.5, r * 0.13, ink, a * 0.35)
    o(p, s * x - r * 0.18, y + r * 0.26, z + r * 0.75, r * 0.135, r * 0.135, r * 0.05, white, 0, true)
  }
  function teeth(p, y, z, w, h, n, dir) {
    for (let i = 0; i < n; i++) {
      const f = (i / (n - 1)) * 2 - 1,
        x = f * w,
        d = z - f * f * 0.15,
        l = h * (i % 2 ? 0.65 : 1)
      tube(
        p,
        ivory,
        [
          [x, y, d, (w / n) * 1.02],
          [x * 0.97, y + l * dir, d + 0.025, 0.004],
        ],
        false,
        6,
      )
    }
  }
  function wing(p, s, c, trim, feathers, x = 0.5) {
    const h = hinge(p, s * x, 0.16, -0.36, (h, t, a) => {
      h.rotation.z = s * (0.22 * sin(t * 5.1) + 0.33 * a)
      h.rotation.y = s * (-0.18 + 0.16 * cos(t * 5.1))
    })
    side(h, s, c, [
      [0, 0, 0, 0.17],
      [0.64, 0.56, 0, 0.195],
      [1.08, 0.61, 0, 0.15],
      [1.9, 0.73, -0.3, 0.018],
    ])
    if (feathers) {
      for (let i = 0; i < 9; i++) {
        const j = i / 8,
          y = 1.32 - j * 2.36,
          w = 2.16 - 0.7 * j
        side(h, s, i % 2 ? c : trim, [
          [0.04, 0, 0, 0.14],
          [0.69, 0.3 + y * 0.28, 0, 0.13, 0.28],
          [w * 0.72, y * 0.67, -0.03, 0.13, 0.21],
          [w, y, -0.36, 0.006],
        ])
        side(h, s, i % 2 ? gold : ivory, [
          [0.65, 0.3 + y * 0.28, 0.14, 0.027],
          [w * 0.72, y * 0.67, 0.1, 0.023],
          [w, y, -0.36, 0.002],
        ])
      }
    } else {
      // Tensioned bat membrane with a scalloped trailing edge.
      for (let j = 0; j < 4; j++) {
        const x = 2.2 - 0.43 * j,
          y = 1.03 - 1.15 * sin((j / 4 + 0.03) * PI * 0.58) - 0.35 * j
        const v = 1.03 - 1.15 * sin(((j + 1) / 4 + 0.03) * PI * 0.58) - 0.35 * (j + 1)
        plate(
          h,
          s,
          j % 2 ? c : trim,
          [
            [0.7, 0.56, 0.02],
            [x, y, -0.24],
            [x - 0.21, (y + v) * 0.5 + 0.17, -0.36],
            [x - 0.43, v, -0.2],
            [0.28, -0.18, 0.02],
          ],
          0.19,
        )
        side(h, s, c, [
          [0.64, 0.56, 0.12, 0.116],
          [x * 0.8, y * 0.75, 0.04, 0.073],
          [x, y, -0.24, 0.01],
        ])
      }
      side(h, s, ivory, [
        [0.6, 0.49, 0.06, 0.132],
        [0.71, 0.91, 0.1, 0.092],
        [0.86, 1.09, 0.07, 0.003],
      ])
    }
  }
  return { tube, side, plate, form, hinge, lens, eye, teeth, rim, o, wing, detail, is, pose, finish, flux }
}

// Lacquered folk masks, hand-painted brows and crest work.
function folklore(p, { is, form, hinge, side, o, eye, rim, teeth, wing }) {
  const daruma = is('daruma'),
    oni = is('oni'),
    skin = oni ? 0x2075b5 : scarlet
  if (daruma) {
    form(p, scarlet, [
      [-1.24, 0.01, 0.01],
      [-1.22, 0.81, 0.77],
      [-1.05, 1, 1],
      [-0.58, 1.18, 1.09],
      [0.1, 1.2, 1.11],
      [0.84, 1.01, 0.93],
      [1.18, 0.66, 0.6],
      [1.29, 0.28, 0.24],
      [1.32, 0.01, 0.01],
    ])
    o(p, 0, 0.27, 0.704, 1.064, 0.871, 0.524, gold)
    o(p, 0, 0.27, 0.731, 1.027, 0.84, 0.525, ivory)
    for (const s of signs) {
      const x = s * 0.404
      o(p, x, 0.352, 1.205, 0.278, 0.305, 0.08, ink)
      o(p, x, 0.358, 1.238, 0.246, 0.27, 0.07, white)
      o(p, x, 0.36, 1.29, 0.156, 0.19, 0.05, ink)
      o(p, x - 0.05, 0.43, 1.34, 0.05, 0.05, 0.02, white, 0, true)
      side(p, s, ink, [
        [0.036, 0.57, 1.2, 0.015],
        [0.21, 0.73, 1.18, 0.091],
        [0.53, 0.83, 1.058, 0.107],
        [0.89, 0.73, 0.974, 0.02],
      ])
      for (let k = 0; k < 3; k++) {
        side(p, s, ink, [
          [0.06, 0.02, 1.25, 0.032],
          [0.28, 0.013 - k * 0.061, 1.229, 0.051],
          [0.55, -0.059 - k * 0.06, 1.139, 0.046],
          [0.896, 0.134 - 0.084 * k, 1.009, 0.003],
        ])
        side(p, s, gold, [
          [0.42 + 0.16 * k, -1.1, 0.862 - 0.13 * k, 0.014],
          [0.56 + 0.16 * k, -0.84, 0.88 - 0.143 * k, 0.066],
          [0.674 + 0.17 * k, -0.44, 0.91 - 0.193 * k, 0.003],
        ])
        side(p, s, ink, [
          [0.07 + 0.064 * k, -0.28, 1.157, 0.055],
          [0.07 + 0.085 * k, -0.434, 1.131, 0.044],
          [0.02 + 0.108 * k, -0.594, 1.054, 0.001],
        ])
      }
    }
    o(p, 0, 0.086, 1.264, 0.142, 0.097, 0.08, scarlet)
    o(p, 0, -0.191, 1.21, 0.258, 0.06, 0.034, scarlet)
    rim(p, 0, -0.867, 0.997, 0.23, 0.043, gold)
    o(p, 0, -0.867, 1, 0.132, 0.132, 0.06, gold)
    return
  }
  form(p, skin, [
    [-1.04, 0.014, 0.03],
    [-0.87, 0.48, 0.55],
    [-0.21, 0.98, 0.8],
    [0.26, 1.03, 0.847],
    [0.74, 0.85, 0.71],
    [0.96, 0.31, 0.37],
    [1, 0.011, 0.02],
  ])
  if (!oni) {
    for (let k = 0; k < 3; k++)
      form(
        p,
        k === 1 ? gold : ink,
        [
          [0.79 + 0.12 * k, 0.6 - 0.07 * k, 0.6],
          [0.94 + 0.12 * k, 0.53 - 0.07 * k, 0.48],
        ],
        8,
      )
    side(
      p,
      1,
      scarlet,
      [
        [0, 0.17, 0.67, 0.21],
        [0.14, 0.08, 1.27, 0.21],
        [0.45, 0.2, 1.83, 0.146],
        [0.52, 0.25, 1.92, 0.06],
      ],
      false,
      14,
    )
  }
  const jaw = hinge(p, 0, -0.32, 0.51, (h, t, a) => (h.rotation.x = 0.1 + 0.16 * sin(t * 5) + 0.31 * a))
  o(jaw, 0, -0.29, 0.16, 0.58, 0.31, 0.32, skin)
  o(p, 0, -0.389, 0.718, 0.62, 0.27, 0.174, ink)
  teeth(p, -0.226, 0.916, 0.443, 0.132, 7, -1)
  teeth(jaw, -0.17, 0.4, 0.429, 0.119, 7, 1)
  for (const s of signs) {
    if (!oni) wing(p, s, night, iron, true, 0.72)
    eye(p, s, 0.453, 0.23, 0.79, 0.256, lemon)
    side(p, s, ink, [
      [0.042, 0.24, 0.918, 0.012],
      [0.4, 0.502, 0.791, 0.117],
      [0.85, 0.64, 0.48, 0.161],
      [1.26, 0.85, 0.047, 0.005],
    ])
    side(p, s, skin, [
      [0.61, -0.069, 0.64, 0.12],
      [0.9, 0.03, 0.268, 0.253],
      [1.32, 0.344, 0.07, 0.032],
    ])
    side(jaw, s, ivory, [
      [0.461, -0.298, 0.32, 0.125],
      [0.56, -0.022, 0.5, 0.081],
      [0.63, 0.204, 0.509, 0.003],
    ])
    rim(p, s * 0.92, -0.277, 0.351, 0.137, 0.034, gold)
    if (oni) {
      side(p, s, ivory, [
        [0.628, 0.589, 0.095, 0.257],
        [0.86, 0.981, 0.1, 0.185],
        [1.05, 1.34, -0.08, 0.088],
        [1.01, 1.67, -0.21, 0.002],
      ])
      o(p, s * 0.114, -0.042, 0.91, 0.17, 0.116, 0.15, skin)
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 0.35 - 0.4
      side(p, s, i % 2 ? ink : night, [
        [0.65 * cos(a), 0.66 * sin(a), -0.129, 0.26],
        [1.021 * cos(a), 1.052 * sin(a), -0.136, 0.236],
        [1.28 * cos(a) + 0.322, 1.42 * sin(a), -0.31, 0.004],
      ])
    }
  }
}

// Articulated arms carry their own blades, shields or cloth.
function warriors(p, { is, form, hinge, side, o, eye, rim, lens, tube, plate, detail }) {
  const ninja = is('ninja'),
    shogun = is('shogun'),
    knight = is('knight'),
    pharaoh = is('sphinx'),
    mummy = is('mummy'),
    idol = is('idol'),
    bot = is('bot'),
    wood = is('puppet'),
    stone = is('stone')
  const armor = shogun
    ? 0x9d1625
    : knight
      ? silver
      : pharaoh
        ? gold
        : mummy
          ? ivory
          : wood
            ? 0x954324
            : stone
              ? 0x804936
              : idol
                ? 0x808597
                : bot
                  ? 0x2053bc
                  : 0x302579
  const accent =
    shogun || pharaoh || wood || knight
      ? gold
      : mummy
        ? tan
        : bot
          ? white
          : idol
            ? silver
            : stone
              ? rust
              : scarlet
  const fire = pharaoh || bot || idol ? ice : plasma
  const head = hinge(p, 0, 0.49, 0, (h, t, a) => {
    h.rotation.y = 0.143 * sin(t * 2.31)
    h.rotation.x = 0.134 * sin(t * 4) + a * 0.21
  })
  const angular = bot || wood || idol || stone
  const cloth = mummy || ninja
  form(
    head,
    armor,
    [
      [-0.764, 0.014, 0.015],
      [-0.662, 0.51, 0.592],
      [-0.163, 0.746, 0.736],
      [0.351, 0.791, 0.707],
      [0.629, 0.613, 0.485],
      [0.738, 0.275, 0.26],
      [0.752, 0.015, 0.015],
    ],
    angular ? 8 : 22,
  )
  form(
    p,
    cloth ? armor : night,
    [
      [-1.41, 0.01, 0.01],
      [-1.22, 0.531, 0.446],
      [-0.511, 0.741, 0.5],
      [-0.116, 0.86, 0.437],
      [0.089, 0.356, 0.386],
    ],
    angular ? 8 : 18,
  )
  for (let i = 0; i < 3; i++) {
    const y = -1.272 + i * 0.239,
      b = 0.763 + 0.045 * i
    form(
      p,
      cloth ? (i % 2 ? armor : accent) : armor,
      [
        [y, b, 0.519],
        [y + 0.108, b - 0.02, 0.551],
        [y + 0.241, b - 0.112, 0.49],
      ],
      12,
    )
    form(
      p,
      cloth ? armor : accent,
      [
        [y - 0.025, b, 0.536],
        [y + 0.033, b, 0.549],
      ],
      12,
    )
  }
  if (mummy) {
    for (let i = -3; i <= 3; i++) {
      const r = 0.781 - 0.029 * i * i
      detail(
        head,
        new T.TorusGeometry(r, 0.112, 6, 24)
          .rotateX(1.51 + (i % 2) * 0.24)
          .rotateZ(0.21 * cos(i * 2))
          .translate(0, 0.198 * i, 0),
        i % 2 ? ivory : tan,
      )
    }
  } else if (pharaoh || idol) {
    for (let j = 0; j < 4; j++) {
      const y = -0.73 + j * 0.154
      o(p, 0, y, 0.421, 0.67 + j * 0.051, 0.246, 0.176, j % 2 ? accent : 0x1951a5)
    }
    o(head, 0, -0.213, 0.73, 0.13, 0.258, 0.213, armor)
    o(head, 0, -0.441, 0.73, 0.288, 0.05, 0.091, claret)
    for (let i = 0; i < 4; i++)
      o(head, 0, -0.596 - i * 0.108, 0.719, 0.147, 0.091, 0.124, i % 2 ? gold : iron)
    form(head, accent, [
      [0.213, 0.85, 0.749],
      [0.36, 0.815, 0.741],
      [0.423, 0.784, 0.735],
    ])
    lens(head, 0, 0.4, 0.752, 0.137, fire)
  } else if (cloth) {
    o(head, 0, -0.23, 0.43, 0.698, 0.428, 0.413, night)
    form(head, ink, [
      [0.217, 0.819, 0.773],
      [0.533, 0.727, 0.731],
    ])
    o(head, 0, 0.361, 0.717, 0.387, 0.164, 0.082, silver)
    o(head, 0, 0.361, 0.79, 0.1, 0.105, 0.031, ink)
    for (let j = 0; j < 2; j++) {
      const h = hinge(p, -0.466, -0.19, -0.14, (h, t) => (h.rotation.z = 0.147 * sin(t * 5 + j)))
      tube(h, scarlet, [
        [0, 0, 0, 0.134],
        [-0.53, 0.078, 0, 0.137],
        [-1.29, 0.418 - 0.19 * j, -0.241, 0.112],
        [-1.86, 0.356 - 0.39 * j, -0.206, 0.052],
        [-2.134, 0.58 - 0.47 * j, -0.433, 0.005],
      ])
    }
    rim(p, 0, -0.137, 0.113, 0.734, 0.135, scarlet, false, 1.46)
  } else if (shogun || knight) {
    form(head, ink, [
      [0.186, 1.015, 0.88],
      [0.27, 0.921, 0.86],
      [0.532, 0.753, 0.737],
    ])
    form(head, armor, [
      [0.26, 1.014, 0.874],
      [0.334, 0.918, 0.866],
      [0.76, 0.69, 0.614],
      [0.853, 0.23, 0.24],
      [0.86, 0.012, 0.02],
    ])
    form(head, gold, [
      [0.231, 1.027, 0.903],
      [0.3, 1.012, 0.912],
    ])
    lens(head, 0, 0.432, 0.852, 0.131, scarlet)
    if (knight)
      for (let j = -1; j <= 1; j++) {
        tube(head, scarlet, [
          [0, 0.72, 0, 0.154],
          [0.04, 1.228, 0.014, 0.179],
          [0.471, 1.431 + j * 0.111, 0.01, 0.183],
          [1.05, 1.263 + j * 0.178, -0.233, 0.001],
        ])
      }
  } else {
    lens(p, 0, -0.573, 0.59, 0.274, fire)
    if (wood)
      for (let i = 0; i < 4; i++)
        o(head, 0, 0.359 + 0.156 * i, 0, 0.699 - i * 0.139, 0.123, 0.652 - i * 0.125, i % 2 ? gold : ink)
    if (bot)
      plate(head, 1, silver, [
        [-0.21, 0.63, 0.45],
        [0, 0.84, 0.29],
        [0.21, 0.63, 0.45],
        [0.086, 0.132, 0.76],
        [-0.086, 0.132, 0.76],
      ])
    if (stone)
      for (let i = -2; i <= 2; i++)
        detail(
          head,
          new T.DodecahedronGeometry(0.247).translate(i * 0.286, 0.641 - 0.057 * i * i, 0.161),
          i % 2 ? rust : 0x4b3238,
        )
  }
  if (stone) {
    // Basalt mask split by a single fissure and a burning eye.
    for (let i = -2; i <= 2; i++) {
      detail(
        head,
        new T.IcosahedronGeometry(0.32)
          .scale(0.76, 1, 0.691)
          .translate(i * 0.241, -0.29 + 0.041 * i * i, 0.56),
        i % 2 ? 0x704536 : 0x533741,
      )
    }
    lens(head, 0, 0.121, 0.797, 0.324, plasma)
    tube(
      head,
      plasma,
      [
        [0, -0.193, 0.763, 0.041],
        [0.108, -0.252, 0.826, 0.026],
        [-0.076, -0.432, 0.811, 0.029],
        [0, -0.617, 0.696, 0.009],
      ],
      true,
    )
  } else if (!pharaoh && !idol) {
    o(head, 0, 0.015, mummy ? 0.85 : 0.661, 0.735, 0.168, 0.122, ink)
    if (!cloth && !wood)
      for (let j = -2; j <= 2; j++)
        o(head, j * 0.11, -0.382, 0.675 - 0.01 * j * j, 0.043, 0.161, 0.066, j % 2 ? ink : accent)
  }
  for (const s of signs) {
    if (!stone) eye(head, s, 0.334, 0.042, mummy ? 0.947 : 0.759, 0.184, fire, 0.238)
    if (bot) {
      side(head, s, white, [
        [0.578, -0.191, 0.095, 0.164],
        [0.802, 0.216, 0.074, 0.139],
        [1.114, 0.874, -0.174, 0.009],
      ])
      side(head, s, armor, [
        [0.51, -0.47, 0.274, 0.121],
        [0.73, -0.239, 0.446, 0.171],
        [0.774, 0.245, 0.269, 0.118],
      ])
    }
    if (wood) {
      detail(head, new T.BoxGeometry(0.169, 0.378, 0.179).translate(0.764 * s, 0.077, 0), gold)
      o(head, 0.373 * s, -0.344, 0.631, 0.119, 0.128, 0.054, scarlet)
      side(head, s, ink, [
        [0, -0.32, 0.727, 0.024],
        [0.139, -0.372, 0.702, 0.032],
        [0.187, -0.324, 0.704, 0.015],
      ])
      const key = hinge(p, s * 1.043, 0.472, -0.214, (h, t) => (h.rotation.z = s * (1.23 * t)))
      rim(key, 0, 0.296, 0, 0.19, 0.053, gold)
      rim(key, 0, -0.294, 0, 0.19, 0.053, gold)
      tube(key, gold, [
        [0, -0.246, 0, 0.078],
        [0, 0.234, 0, 0.079],
      ])
      side(p, s, iron, [
        [0.381, 0.215, -0.322, 0.102],
        [1.045, 0.473, -0.232, 0.066],
      ])
    }
    if (idol) {
      side(head, s, armor, [
        [0.264, 0.479, 0.223, 0.294],
        [0.771, 0.711, 0.047, 0.244],
        [0.979, 1.271, -0.307, 0.006],
      ])
      o(head, s * 0.683, -0.064, 0.241, 0.194, 0.156, 0.176, armor)
      rim(head, s * 0.785, -0.271, 0.381, 0.181, 0.045, gold)
    }
    if (mummy) {
      const drape = hinge(
        p,
        s * 0.519,
        0.136,
        -0.213,
        (h, t) => (h.rotation.z = s * (0.114 * sin(5.3 * t + s))),
      )
      side(drape, s, tan, [
        [0, 0, 0, 0.056, 0.181],
        [0.662, 0.308, -0.043, 0.057, 0.119],
        [1.127, 0.082, -0.074, 0.036, 0.081],
        [1.39, 0.352, -0.13, 0.023, 0.039],
      ])
    }
    if (pharaoh) {
      side(head, s, accent, [
        [0.196, 0.52, 0, 0.292],
        [0.84, 0.609, 0, 0.408],
        [1.033, -0.15, 0, 0.319],
        [1.2, -0.946, 0.013, 0.101],
      ])
      for (let j = 0; j < 7; j++)
        side(head, s, pharaoh ? 0x123f86 : iron, [
          [0.689 + 0.047 * j, 0.705 - j * 0.202, 0.224, 0.051],
          [1.223, 0.61 - j * 0.199, 0.202, 0.047],
        ])
    }
    if (shogun)
      side(head, s, gold, [
        [0.062, 0.443, 0.89, 0.071],
        [0.429, 0.626, 0.82, 0.163],
        [0.856, 0.879, 0.648, 0.094],
        [1.237, 1.339, 0.281, 0.004],
      ])
    if (shogun || knight)
      for (let i = 0; i < 3; i++) {
        const y = 0.173 - 0.237 * i
        side(head, s, armor, [
          [0.569, y, 0, 0.205],
          [0.845, y - 0.061, 0.11, 0.209],
          [1.12, y - 0.124, 0.13, 0.041],
        ])
      }
    const arm = hinge(p, s * 0.692, -0.274, -0.037, (h, t, a) => {
      h.rotation.z = s * (0.146 * sin(t * 3.87 + s * 0.54) + 0.54 * a)
      h.rotation.x = -0.142 * sin(t * 3.5 + s) - 0.2 * a
    })
    if (stone) {
      detail(arm, new T.IcosahedronGeometry(0.504).translate(s * 0.314, 0.107, 0.058), armor)
      for (let k = 0; k < 3; k++)
        detail(
          arm,
          new T.DodecahedronGeometry(0.202).translate(s * (0.122 + k * 0.176), 0.236 - 0.171 * k, 0.323),
          k % 2 ? 0x412636 : rust,
        )
    } else if (wood || bot) {
      detail(arm, new T.DodecahedronGeometry(0.428).translate(s * 0.31, 0.01, 0.095), armor)
      lens(arm, s * 0.335, 0.035, 0.441, 0.154, fire)
    } else {
      o(arm, s * 0.227, -0.077, 0.074, 0.382, 0.326, 0.334, armor)
      if (!cloth)
        for (let k = 0; k < 3; k++)
          o(arm, s * (0.272 + 0.05 * k), -0.145 * k, 0.185, 0.434, 0.129, 0.23, k === 1 ? accent : armor)
    }
    side(arm, s, armor, [
      [0.076, -0.1, 0, 0.267],
      [0.457, -0.368, 0.037, 0.256],
      [0.42, -0.752, 0.578, 0.211],
    ])
    const fist = hinge(
      arm,
      s * 0.411,
      -0.692,
      0.53,
      (h, t, a) => (h.rotation.x = -0.197 * cos(t * 4.51) - 0.34 * a),
    )
    o(fist, 0, -0.036, 0.1, 0.294, 0.311, 0.266, stone ? rust : cloth ? armor : ink)
    for (let i = 0; i < 4; i++) o(fist, s * (i - 1.5) * 0.107, -0.082, 0.303, 0.079, 0.15, 0.099, armor)
    if ((knight || shogun || ninja) && s === 1) {
      tube(fist, ink, [
        [0, -0.383, 0.215, 0.084],
        [0.088, 0.305, 0.204, 0.084],
      ])
      tube(fist, gold, [
        [-0.249, 0.339, 0.182, 0.031],
        [0.081, 0.278, 0.227, 0.084],
        [0.454, 0.211, 0.204, 0.041],
      ])
      tube(fist, silver, [
        [0.093, 0.297, 0.201, 0.091, 0.164],
        [0.227, 0.936, 0.226, 0.072, 0.145],
        [0.467, 1.59, 0.219, 0.036, 0.094],
        [0.643, 1.971, 0.221, 0.003],
      ])
      tube(
        fist,
        white,
        [
          [0.184, 0.349, 0.259, 0.028],
          [0.293, 0.932, 0.284, 0.027],
          [0.643, 1.971, 0.221, 0.002],
        ],
        true,
      )
    } else if (knight) {
      plate(
        fist,
        1,
        iron,
        [
          [-0.52, 0.473, 0.43],
          [0, 0.637, 0.471],
          [0.52, 0.473, 0.43],
          [0.431, -0.275, 0.463],
          [0, -0.686, 0.529],
          [-0.431, -0.275, 0.463],
        ],
        0.264,
      )
      for (let i = 0; i < 2; i++)
        tube(
          fist,
          gold,
          i === 0
            ? [
                [0, 0.544, 0.51, 0.073],
                [0, 0.084, 0.734, 0.072],
                [0, -0.632, 0.56, 0.02],
              ]
            : [
                [-0.483, 0.114, 0.449, 0.061],
                [0, 0.084, 0.734, 0.074],
                [0.483, 0.114, 0.449, 0.061],
              ],
        )
    }
  }
}

// Wing membranes, segmented flight feathers, cheek frills and a hinged beak.
function fliers(p, { is, hinge, side, tube, wing, o, eye }) {
  const bird = is('bird'),
    hide = bird ? 0xf06817 : 0xc34020
  const h = hinge(p, 0, 0.09, 0.34, (h, t, a) => (h.rotation.x = 0.123 * sin(t * 6.2) - 0.144 * a))
  o(p, 0, -0.17, -0.076, 0.489, 0.513, 0.751, hide)
  o(p, 0, -0.246, 0.33, 0.358, 0.421, 0.413, ivory)
  o(h, 0, 0.134, 0.167, 0.48, 0.479, 0.462, bird ? ivory : hide)
  const lower = hinge(
    h,
    0,
    0.035,
    0.458,
    (h, t, a) => (h.rotation.x = 0.09 + 0.18 * sin(t * 6.24) + 0.287 * a),
  )
  tube(
    h,
    gold,
    [
      [0, 0.056, 0.424, 0.243],
      [0, -0.028, 0.931, 0.14],
      [0, -0.226, bird ? 1.134 : 1.634, 0.012],
    ],
    false,
    14,
  )
  tube(lower, rust, [
    [0, -0.116, 0.069, 0.163],
    [0, -0.173, 0.483, 0.105],
    [0, -0.245, bird ? 0.61 : 1.13, 0.004],
  ])
  if (!bird)
    tube(h, hide, [
      [0, 0.26, -0.107, 0.221],
      [0, 0.636, -0.416, 0.186],
      [0, 1.178, -1.261, 0.008],
    ])
  for (const s of signs) {
    wing(p, s, bird ? gold : hide, bird ? hide : 0x802637, bird, 0.317)
    eye(h, s, 0.263, 0.214, 0.506, 0.166, bird ? ice : lemon)
    for (let k = 0; k < (bird ? 4 : 2); k++)
      side(h, s, k % 2 ? hide : gold, [
        [0.164, 0.37, 0.04, 0.15],
        [0.414, 0.518 - 0.132 * k, -0.084, 0.111],
        [0.772, 0.779 - 0.273 * k, -0.257, 0.006],
      ])
    for (let k = 0; k < 3; k++)
      side(p, s, bird ? gold : hide, [
        [0.077, -0.087, -0.173, 0.117],
        [0.187 + 0.087 * k, -0.523, -0.596, 0.115],
        [0.13 + 0.337 * k, -1.242 + 0.184 * k, -1.171, 0.005],
      ])
    const claw = hinge(p, s * 0.269, -0.405, -0.212, (h, t) => (h.rotation.x = 0.22 * sin(t * 5.1)))
    side(claw, s, hide, [
      [0, 0.027, -0.023, 0.131],
      [0.07, -0.336, 0.02, 0.103],
      [0.133, -0.39, 0.26, 0.076],
    ])
    for (let j = -1; j <= 1; j++)
      side(claw, s, gold, [
        [0.119, -0.358, 0.143, 0.071],
        [0.122 + 0.093 * j, -0.409, 0.329, 0.049],
        [0.133 + 0.134 * j, -0.526, 0.41, 0.006],
      ])
  }
}

// Hind legs swing in opposition. Lower teeth and mandible follow the same
// hinge. The three-horned dinosaur carries a radial shield, not a mane.
function predators(p, { is, hinge, side, tube, o, eye, teeth, wing }) {
  const tri = is('tri'),
    rex = is('rex'),
    gargoyle = is('gargoyle'),
    beast = is('beast')
  const hide = tri ? 0x53844d : rex ? 0x408368 : gargoyle ? iron : 0xaf2630,
    accent = tri ? 0xd9ba4e : rex ? 0x173846 : gargoyle ? silver : gold
  const head = hinge(p, 0, 0.137, 0.296, (h, t, a) => {
    h.rotation.y = 0.18 * sin(t * 3.9)
    h.rotation.x = 0.127 * cos(t * 5.1) - 0.158 * a
  })
  const jaw = hinge(
    head,
    0,
    -0.102,
    0.527,
    (h, t, a) => (h.rotation.x = 0.115 + 0.137 * sin(t * 5.68) + a * 0.298),
  )
  o(p, 0, -0.274, -0.386, 0.833, 0.817, 1.154, hide)
  o(p, 0, -0.443, 0.097, 0.634, 0.644, 0.563, accent)
  o(head, 0, 0.25, 0.158, 0.774, 0.682, 0.749, hide)
  o(head, 0, -0.225, 0.774, 0.567, 0.385, 0.134, claret)
  o(head, 0, -0.137, 0.903, 0.516, 0.317, 0.12, ink)
  o(jaw, 0, -0.423, 0.41, 0.507, 0.167, 0.418, hide)
  o(jaw, 0, -0.347, 0.599, 0.332, 0.081, 0.213, scarlet)
  o(head, 0, 0.175, 0.839, 0.599, 0.298, 0.556, hide)
  teeth(head, -0.013, 1.239, 0.43, 0.183, 9, -1)
  teeth(jaw, -0.386, 0.746, 0.43, 0.169, 9, 1)
  if (gargoyle || beast)
    for (let k = -2; k <= 2; k++) {
      tube(head, k % 2 ? accent : hide, [
        [0.185 * k, 0.605, 0.09, 0.19],
        [0.239 * k, 0.962, 0.112, 0.132],
        [0.28 * k, 1.414 - 0.096 * Math.abs(k), -0.103, 0.003],
      ])
    }
  if (tri) {
    o(head, 0, 0.56, -0.25, 1.239, 0.974, 0.346, 0x2b503f)
    for (let i = -6; i <= 6; i++) {
      const a = i * 0.236
      tube(head, i % 2 ? accent : hide, [
        [0, 0.228, -0.176, 0.189],
        [1.09 * sin(a), 0.349 + cos(a), -0.186, 0.198],
        [1.451 * sin(a), 0.403 + 1.361 * cos(a), -0.216, 0.012],
      ])
    }
    tube(head, ivory, [
      [0, 0.256, 1.164, 0.153],
      [0, 0.493, 1.297, 0.124],
      [0, 0.769, 1.571, 0.001],
    ])
  }
  const tail = hinge(p, 0, -0.311, -1.089, (h, t) => (h.rotation.y = 0.318 * sin(t * 4.1)))
  tube(tail, hide, [
    [0, 0, 0, 0.348],
    [0.723, 0.127, -0.649, 0.261],
    [1.371, 0.272, -0.86, 0.195],
    [1.686, 0.722, -0.683, 0.103],
    [1.654, 1.159, -0.402, 0.009],
  ])
  for (const s of signs) {
    if (gargoyle) wing(p, s, night, iron, false, 0.557)
    eye(head, s, 0.518, 0.393, 0.721, 0.192, lemon)
    o(head, s * 0.223, 0.253, 1.337, 0.079, 0.065, 0.056, ink)
    if (!tri)
      for (let j = 0; j < 5; j++) {
        side(head, s, j % 2 ? hide : accent, [
          [0.462, 0.507 - j * 0.124, 0.021, 0.196],
          [0.792, 0.76 - j * 0.227, 0.032, 0.159],
          [1.177, 1.08 - j * 0.375, -0.233, 0.005],
        ])
      }
    side(head, s, accent, [
      [0.209, 0.391, 0.849, 0.046],
      [0.477, 0.562, 0.686, 0.133],
      [0.862, 0.739, 0.402, 0.017],
    ])
    if (!rex)
      side(head, s, ivory, [
        [0.49, 0.559, 0.456, 0.186],
        [0.73, 0.794, 0.877, 0.149],
        [0.96, 1.168, 1.137, 0.072],
        [1.024, 1.435, 1.254, 0.003],
      ])
    const thigh = hinge(p, s * 0.587, -0.664, -0.617, (h, t) => (h.rotation.x = s * 0.342 * sin(6.221 * t)))
    side(thigh, s, hide, [
      [0, 0.24, 0, 0.281],
      [0.204, -0.228, 0.253, 0.285],
      [0.256, -0.443, 0.189, 0.19],
      [0.217, -0.736, 0.003, 0.153],
      [0.24, -0.817, 0.257, 0.176],
    ])
    const fore = hinge(
      p,
      s * 0.633,
      -0.315,
      -0.062,
      (h, t, a) => (h.rotation.z = s * (0.241 * cos(4.73 * t) + a * 0.285)),
    )
    side(fore, s, hide, [
      [0, 0, 0, 0.232],
      [0.384, -0.169, -0.148, 0.201],
      [0.472, -0.357, 0.29, 0.137],
      [0.337, -0.463, 0.568, 0.186],
    ])
    if (rex) fore.scale.setScalar(0.758)
    for (let j = -1; j <= 1; j++)
      for (const [a, x, y, z] of [
        [fore, 0.358, -0.444, 0.591],
        [thigh, 0.237, -0.796, 0.297],
      ]) {
        side(a, s, ivory, [
          [x + j * 0.121, y, z, 0.073],
          [x + j * 0.136, y - 0.078, z + 0.169, 0.052],
          [x + j * 0.156, y - 0.191, z + 0.189, 0.004],
        ])
      }
    if (!tri)
      for (let k = 0; k < 4; k++)
        o(
          head,
          s * (0.374 + 0.047 * k),
          0.65 - 0.151 * k,
          0.679 - 0.043 * k,
          0.045,
          0.036,
          0.061,
          k % 2 ? accent : hide,
        )
  }
}

// Dive animals. Bodies are lofted along z using a dorsal and ventral
// colour split. Fin chords and jaw lines taper to the snout.
function fish(p, { is, hinge, side, tube, o, eye, teeth, lens }) {
  const shark = is('shark'),
    angler = is('angler'),
    eel = is('eel'),
    puffer = is('puffer')
  const skin = shark ? 0x1e64a8 : angler ? 0x372971 : eel ? 0x157977 : gold,
    light = angler ? ice : eel ? 0x50e7a6 : ivory
  if (puffer) {
    const body = hinge(p, 0, 0, 0, (h, t, a) => h.scale.setScalar(0.962 + 0.035 * sin(t * 5.3) + 0.14 * a))
    o(body, 0, 0, 0, 0.95, 0.88, 0.991, gold)
    o(body, 0, -0.286, 0.077, 0.883, 0.633, 0.934, ivory)
    for (let i = 0; i < 27; i++) {
      const a = (tau * i) / 27,
        x = sin(a),
        y = cos(a)
      tube(body, i % 2 ? tan : ivory, [
        [x * 0.737, y * 0.691, 0, 0.146],
        [x * 0.99, y * 0.96, 0.121, 0.097],
        [x * 1.168, y * 1.189, 0.16, 0.004],
      ])
    }
    for (const s of signs) {
      eye(body, s, 0.389, 0.127, 0.855, 0.213, white, 0.073, 0.481)
      for (let j = 0; j < 6; j++) {
        const a = 1.16 * j,
          x = 0.564 + 0.136 * sin(a)
        o(
          body,
          s * x,
          0.367 + 0.191 * cos(a),
          0.626 - 0.107 * cos(a) - 0.106 * sin(a),
          0.067,
          0.054,
          0.052,
          night,
        )
      }
      side(body, s, gold, [
        [0.78, -0.102, 0.069, 0.112],
        [1.157, -0.156, 0.121, 0.184],
        [1.43, 0.012, 0.044, 0.012],
      ])
    }
    o(body, 0, -0.171, 0.996, 0.303, 0.213, 0.137, rust)
    o(body, 0, -0.171, 1.109, 0.164, 0.079, 0.048, ink)
    return
  }
  const size = eel ? 0.779 : 1
  o(p, 0, 0.026, -0.193, 0.846 * size, 0.787 * size, 1.285, skin)
  o(p, 0, -0.27, 0.215, 0.739 * size, 0.556 * size, 0.783, light)
  o(p, 0, -0.175, 1, 0.642 * size, 0.417, 0.106, claret)
  o(p, 0, -0.186, 1.056, 0.57 * size, 0.362, 0.072, ink)
  const jaw = hinge(
    p,
    0,
    -0.178,
    0.642,
    (h, t, a) => (h.rotation.x = 0.13 + 0.113 * sin(t * 4.27) + a * 0.28),
  )
  o(jaw, 0, -0.402, 0.28, 0.533 * size, 0.111, 0.288, shark ? ivory : skin)
  o(p, 0, 0.163, 0.826, 0.659 * size, 0.254, 0.467, skin)
  teeth(p, 0.058, 1.196, 0.514 * size, angler ? 0.311 : 0.177, 13, -1)
  teeth(jaw, -0.37, 0.517, 0.418 * size, angler ? 0.325 : 0.152, 11, 1)
  if (angler) {
    const lure = hinge(p, 0, 0.656, -0.17, (h, t) => (h.rotation.z = 0.326 * sin(t * 3.3)))
    tube(lure, light, [
      [0, 0, 0, 0.065],
      [0, 0.387, 0.124, 0.059],
      [0, 0.634, 0.562, 0.054],
      [0, 0.571, 1.006, 0.046],
      [0, 0.226, 1.159, 0.039],
    ])
    lens(lure, 0, 0.196, 1.157, 0.149, ice)
  } else if (shark)
    tube(p, skin, [
      [0, 0.62, -0.434, 0.412, 0.082],
      [0, 0.948, -0.633, 0.217, 0.066],
      [0, 1.439, -0.919, 0.008],
    ])
  const tail = hinge(p, 0, 0, -1.137, (h, t) => (h.rotation.y = 0.389 * sin(t * 4.432)))
  if (eel) {
    const row = []
    for (let i = 0; i <= 26; i++) {
      const f = i / 26,
        a = f * 1.82 * PI,
        x = 1.314 * sin(a),
        y = 0.842 * cos(a) - 0.612,
        d = -0.792 * f
      row.push([x, y, d, 0.018 + 0.378 * (1 - f)])
      if (i > 1 && i % 2 === 0) o(tail, x, y, d + 0.37 * (1 - f), 0.052, 0.062, 0.036, light, 0, true)
    }
    tube(tail, skin, row)
  } else {
    tube(tail, skin, [
      [0, 0, 0, 0.587],
      [0.344, 0.028, -0.469, 0.421],
      [0.911, 0.25, -0.796, 0.206],
      [1.172, 0.259, -0.873, 0.085],
    ])
    for (const s of signs)
      tube(tail, skin, [
        [1.069, 0.264, -0.809, 0.153],
        [1.34, 0.241 + s * 0.434, -0.896, 0.168],
        [1.652, 0.291 + s * 0.823, -0.98, 0.004],
      ])
  }
  for (const s of signs) {
    eye(p, s, 0.539 * size, 0.304, 0.752, angler ? 0.235 : 0.162, angler ? ice : lemon)
    if (!angler) o(p, s * 0.303, 0.164, 1.224, 0.061, 0.034, 0.045, ink)
    const fin = hinge(
      p,
      s * 0.559 * size,
      -0.112,
      -0.102,
      (h, t) => (h.rotation.z = s * 0.124 * sin(t * 4.1)),
    )
    side(fin, s, skin, [
      [0, 0, 0, 0.371, 0.206],
      [0.523, -0.099, -0.227, 0.255, 0.158],
      [1.157, -0.287, -0.426, 0.116, 0.093],
      [1.384, -0.398, -0.58, 0.005],
    ])
    for (let j = 0; j < 3; j++) {
      const x = 0.649 + 0.049 * j
      side(
        p,
        s,
        angler ? ice : night,
        [
          [x * size, 0.113, 0.588 - 0.12 * j, 0.013],
          [(x + 0.067) * size, -0.056, 0.526 - 0.118 * j, 0.043],
          [x * size, -0.21, 0.494 - 0.11 * j, 0.005],
        ],
        angler,
      )
    }
  }
}

// Arms ripple outward with a phase offset. Rows of suckers are baked
// into the same surface as the arm and articulate about its own root.
function mollusc(p, { is, form, hinge, side, o, eye, rim }) {
  const squid = is('squid'),
    sea = is('abyss'),
    skin = squid ? 0xba387b : sea ? 0x2c2453 : 0xce3043,
    spot = sea ? ice : squid ? 0xff9fc6 : 0xffb153
  const cap = squid ? 2.197 : 1.295
  form(p, skin, [
    [-0.657, 0.223, 0.22],
    [-0.416, 0.792, 0.764],
    [0.148, 0.898, 0.859],
    [0.819, 0.783, 0.769],
    [cap * 0.931, 0.427, 0.421],
    [cap, 0.014, 0.01],
  ])
  for (const s of signs) {
    eye(p, s, 0.366, 0.064, 0.831, 0.23, sea ? ice : lemon, 0.291)
    for (let j = 0; j < 4; j++)
      o(
        p,
        s * (0.541 - 0.097 * j),
        0.374 + j * 0.127,
        0.603 + j * 0.044,
        0.084 - j * 0.009,
        0.065,
        0.075,
        spot,
        0,
        sea,
      )
    if (squid)
      side(p, s, spot, [
        [0.377, 0.899, 0, 0.123],
        [0.813, 1.172, 0.021, 0.298],
        [0.811, 1.457, 0.019, 0.194],
        [0.138, 2.027, 0.042, 0.032],
      ])
    if (sea)
      for (let i = 0; i < 5; i++)
        side(p, s, i % 2 ? spot : skin, [
          [0.436, 0.438 - i * 0.144, 0.14, 0.183],
          [0.926, 0.839 - i * 0.206, 0.025, 0.227],
          [1.459, 1.48 - i * 0.306, -0.363, 0.007],
        ])
    for (let j = 0; j < (squid ? 5 : 4); j++) {
      const h = hinge(p, s * (0.165 + 0.08 * j), -0.33, -0.08 * j, (h, t, a) => {
        h.rotation.z = s * (0.204 * sin(t * 3.9 + j * 0.8 + s * 0.16) + a * 0.192)
        h.rotation.x = 0.087 * sin(t * 2.9 + j)
      })
      const w = 0.298 + j * 0.395,
        y = -1.276 + 0.341 * j
      const path = []
      for (let k = 0; k <= 14; k++) {
        const f = k / 14,
          b = PI * f
        const x = w * f + 0.329 * sin(b) - 0.209 * sin(b * 2),
          v = y * f - 0.38 * sin(b * 0.97) + 0.25 * sin(b * 2.23),
          z = 0.115 + 0.497 * f + 0.038 * j,
          r = 0.013 + 0.203 * (1 - f)
        const bend = sea ? sin(f * PI * 1.77 + j * 0.53) * 0.426 * f : 0
        const X = x + bend,
          V = v + (squid ? -0.561 + 0.152 * j : sea ? -0.487 + 0.322 * j : 0) * f
        path.push([X, V, z, r])
        if (k % 2 === 0 && k > 0) o(h, s * X, V, z + r * 0.957, r * 0.509, r * 0.565, r * 0.301, spot, 0, sea)
      }
      side(h, s, skin, path)
    }
  }
  if (sea) {
    o(p, 0, 0.684, 0.741, 0.239, 0.267, 0.113, ink)
    o(p, 0, 0.684, 0.794, 0.178, 0.214, 0.167, ice, 0, true)
    o(p, 0, 0.684, 0.937, 0.041, 0.183, 0.039, ink)
    for (const s of signs)
      side(p, s, ivory, [
        [0.487, -0.136, 0.647, 0.142],
        [0.389, -0.346, 0.833, 0.087],
        [0.214, -0.599, 0.991, 0.01],
      ])
  }
  rim(p, 0, -0.33, 0.814, 0.172, 0.071, spot)
  o(p, 0, -0.332, 0.821, 0.122, 0.12, 0.066, ink)
}

// Segment the exoskeleton and hold the upper claw on a separate pivot.
// Two antagonistic sets of legs cycle on the same side of the body.
function arthropod(p, { is, hinge, side, o, eye, lens, tube }) {
  const crab = is('crab'),
    beetle = is('beetle')
  const hide = crab ? 0xe9380a : beetle ? 0x487912 : 0x018893
  const trim = crab ? 0xff8d29 : beetle ? 0x9fcf27 : gold
  o(p, 0, 0.01, 0, 0.968, crab ? 0.528 : 0.722, 0.689, hide)
  o(p, 0, -0.083, 0.431, 0.682, 0.467, 0.389, night)
  for (let k = 0; k < 4; k++) {
    const y = -0.233 - 0.154 * k
    o(p, 0, y, crab ? 0.549 : 0.395, 0.582 - k * 0.093, 0.183, 0.208, k % 2 ? trim : hide)
  }
  if (!crab) {
    tube(p, trim, [
      [0, 0.327, 0.318, 0.179],
      [0, 0.832, 0.513, 0.122],
      [0, 1.172, 0.596, 0.09],
      [0, 1.294, 0.686, 0.012],
    ])
    if (!beetle) lens(p, 0, 1.17, 0.621, 0.257, plasma)
  }
  for (const s of signs) {
    if (crab) {
      side(p, s, hide, [
        [0.341, 0.213, 0.526, 0.113],
        [0.426, 0.549, 0.663, 0.081],
      ])
      eye(p, s, 0.428, 0.537, 0.693, 0.196, lemon, 0.24, 0.37)
      for (let i = 0; i < 4; i++) {
        side(p, s, trim, [
          [0.658, 0.254 - 0.119 * i, 0.096, 0.168],
          [1.13, 0.563 - 0.201 * i, 0.127, 0.001],
        ])
      }
      const elbow = hinge(
        p,
        s * 0.841,
        -0.113,
        0.137,
        (h, t, a) => (h.rotation.z = s * (0.217 * sin(t * 4.671 + s * 0.45) + 0.38 * a)),
      )
      side(elbow, s, hide, [
        [0, 0, 0, 0.209],
        [0.445, -0.339, 0.126, 0.149],
        [0.789, -0.25, 0.137, 0.196],
        [0.878, 0.287, 0.193, 0.183],
      ])
      const claw = hinge(
        elbow,
        s * 0.878,
        0.259,
        0.198,
        (h, t, a) => (h.rotation.z = -s * (0.41 + 0.202 * sin(t * 3.43) + 0.223 * a)),
      )
      o(claw, 0, 0.15, 0, 0.455, 0.463, 0.343, hide)
      side(claw, s, hide, [
        [0.202, 0.134, 0.012, 0.196],
        [0.258, 0.544, 0.013, 0.187],
        [0.19, 0.867, 0.006, 0.099],
        [0.068, 1.147, -0.002, 0.005],
      ])
      const grip = hinge(
        claw,
        -s * 0.143,
        0.357,
        0.008,
        (h, t, a) => (h.rotation.z = s * (0.259 + 0.252 * sin(t * 8.1 + s) - 0.291 * a)),
      )
      side(grip, s, trim, [
        [0, 0, 0, 0.168],
        [-0.123, 0.313, 0.052, 0.149],
        [0.037, 0.619, 0.011, 0.064],
        [0.161, 0.789, 0, 0.003],
      ])
      for (let j = 0; j < 3; j++)
        side(claw, s, ivory, [
          [0.169, 0.538 + 0.106 * j, 0.045, 0.056],
          [0.033, 0.547 + 0.117 * j, 0.063, 0.003],
        ])
    } else {
      eye(p, s, 0.34, 0.139, 0.799, 0.183, ice)
      const h = hinge(p, s * 0.552, 0.274, -0.256, (h, t, a) => {
        h.rotation.z = s * (0.164 * sin(t * 15.333) + 0.456 * a)
        h.rotation.x = 0.286 * cos(t * 15.333)
      })
      for (let i = 0; i < (beetle ? 2 : 8); i++) {
        const x = 1.71 - 0.115 * i,
          y = (beetle ? 0.654 : 1.134) - i * (beetle ? 0.617 : 0.253)
        side(h, s, i % 2 ? trim : hide, [
          [0, 0.034, 0.004, 0.106, 0.21],
          [x * 0.361, 0.326, 0, 0.147, beetle ? 0.39 : 0.247],
          [x * 0.798, y * 0.753, -0.081, 0.075, 0.168],
          [x, y, -0.226, 0.006],
        ])
        side(h, s, beetle ? ink : gold, [
          [0, 0.046, 0.12, 0.044],
          [x * 0.361, 0.333, 0.139, 0.052],
          [x * 0.798, y * 0.753, 0.002, 0.022],
          [x, y, -0.211, 0.003],
        ])
      }
      side(p, s, trim, [
        [0.096, 0.541, 0.417, 0.128],
        [0.36, 0.994, 0.485, 0.095],
        [0.278, 1.421, 0.697, 0.005],
      ])
      side(p, s, hide, [
        [0.344, -0.019, 0.669, 0.146],
        [0.386, -0.326, 0.903, 0.127],
        [0.173, -0.534, 1.02, 0.104],
        [0.096, -0.303, 1.091, 0.002],
      ])
      o(p, s * 0.616, 0.33, 0.22, 0.479, 0.531, 0.372, hide, -s * 0.315)
    }
    for (let i = 0; i < (crab ? 4 : 3); i++) {
      const hip = hinge(p, s * (0.453 + i * 0.102), -0.28 + i * 0.066, -0.068 * i, (h, t) => {
        h.rotation.z = s * (0.094 * sin(t * 6.8 + i * PI + s))
        h.rotation.x = 0.322 * cos(t * 6.8 + i * PI + s)
      })
      const x = 0.477 + 0.257 * i,
        y = -0.512 + 0.076 * i
      side(hip, s, hide, [
        [0, 0, 0, 0.136],
        [x * 0.636, y * 0.916, 0.083, 0.102],
        [x, y, 0.057, 0.088],
      ])
      o(hip, s * x, y, 0.049, 0.113, 0.113, 0.112, trim)
      side(hip, s, hide, [
        [x, y, 0.096, 0.083],
        [x + 0.156, y - 0.258, 0.124, 0.078],
        [x + 0.128, y - 0.553, 0.239, 0.036],
        [x - 0.011, y - 0.608, 0.338, 0.002],
      ])
    }
  }
}

// A stepped cast-iron hull, cannon rims and turret pivots use the same
// local coordinates. Rotor blades are confined to their own spinning hub.
function machinery(p, { is, eye, form, side, plate, hinge, lens, rim, tube, o, detail }) {
  const cannon = is('cannon'),
    cruiser = is('cruiser'),
    drone = is('drone'),
    ufo = is('ufo')
  const shell = cannon ? 0xce361a : drone ? 0xd8f2ff : cruiser ? iron : 0x6352cd
  const energy = cannon ? plasma : drone ? ice : 0xff37ca
  if (ufo) {
    o(p, 0, 0.287, -0.068, 0.934, 0.669, 0.916, night)
    o(p, 0, 0.367, -0.067, 0.891, 0.636, 0.868, shell)
    form(p, iron, [
      [-0.512, 0.481, 0.481],
      [-0.426, 0.898, 0.898],
      [-0.241, 1.489, 1.489],
      [-0.092, 1.824, 1.824],
      [0.147, 1.656, 1.656],
      [0.342, 0.773, 0.773],
    ])
    o(p, 0, -0.391, 0, 0.747, 0.273, 0.746, ink)
    o(p, 0, -0.507, 0, 0.56, 0.217, 0.568, energy, 0, true)
    const spinner = hinge(p, 0, 0, 0, (h, t, a) => {
      h.rotation.y = t * 1.64
      h.rotation.x = 0.109 * sin(t * 3.25) + 0.089 * a
    })
    rim(spinner, 0, 0, 0, 1.768, 0.086, night, false, PI / 2)
    rim(spinner, 0, -0.184, 0, 1.672, 0.035, energy, true, PI / 2)
    for (let k = 0; k < 23; k++) {
      const a = (k * tau) / 23
      o(spinner, 1.807 * sin(a), 0.015, 1.807 * cos(a), 0.125, 0.092, 0.128, k % 3 ? energy : ivory, 0, true)
    }
    for (const s of signs) eye(p, s, 0.303, 0.596, 0.732, 0.227, ice)
    return
  }
  form(
    p,
    shell,
    [
      [-0.557, 0.08, 0.092],
      [-0.461, 0.666, 0.638],
      [-0.104, 0.983, 0.924],
      [0.418, 0.831, 0.706],
      [0.669, 0.513, 0.447],
      [0.681, 0.012, 0.019],
    ],
    8,
  )
  plate(
    p,
    1,
    night,
    [
      [-0.674, 0.304, 0.706],
      [0.674, 0.304, 0.706],
      [0.576, -0.196, 0.897],
      [0, -0.362, 1],
      [-0.576, -0.196, 0.897],
    ],
    0.181,
  )
  lens(p, 0, 0.012, 1.039, 0.286, energy)
  for (let k = 0; k < 5; k++) o(p, (k - 2) * 0.146, -0.393, 0.743, 0.037, 0.091, 0.061, energy, 0, true)
  if (cruiser) {
    for (let k = 0; k < 3; k++) {
      const y = 0.61 + k * 0.151
      form(
        p,
        k % 2 ? iron : silver,
        [
          [y, 0.641 - k * 0.109, 0.414],
          [y + 0.154, 0.602 - k * 0.107, 0.339],
        ],
        8,
      )
      for (let i = -2; i <= 2; i++)
        detail(p, new T.BoxGeometry(0.093, 0.057, 0.084).translate(i * 0.119, y + 0.081, 0.347), ice, true)
    }
    tube(p, iron, [
      [0, 0.67, 0, 0.092],
      [0, 1.494, 0, 0.053],
    ])
    o(p, 0, 1.498, 0, 0.071, 0.071, 0.087, plasma, 0, true)
  }
  for (const s of signs) {
    const hub = hinge(
      p,
      s * 0.791,
      0.017,
      -0.137,
      (h, t, a) => (h.rotation.z = s * (0.093 * sin(t * 4.27) + a * 0.19)),
    )
    side(hub, s, night, [
      [-0.128, -0.136, 0.034, 0.26],
      [0.421, 0.078, 0.135, 0.328],
      [0.834, 0.096, 0.251, 0.226],
    ])
    if (drone) {
      const blades = hinge(hub, s * 0.708, 0.518, 0.11, (h, t) => (h.rotation.y = t * s * 29))
      side(hub, s, iron, [
        [0.709, 0.133, 0.131, 0.117],
        [0.709, 0.52, 0.131, 0.086],
      ])
      rim(hub, s * 0.704, 0.497, 0.124, 0.801, 0.048, shell, false, PI / 2)
      for (const d of signs)
        side(blades, d, night, [
          [0, 0, 0, 0.126],
          [0.529, 0.007, 0.094, 0.134, 0.027],
          [0.743, 0.009, 0.09, 0.028],
        ])
      o(blades, 0, 0.034, 0, 0.157, 0.091, 0.148, energy, 0, true)
      lens(hub, s * 0.568, 0.064, 0.424, 0.221, ice)
    } else {
      const gun = hinge(
        hub,
        s * 0.504,
        -0.066,
        0.273,
        (h, t, a) => (h.rotation.z = s * (t * 2.333 + 2.119 * a)),
      )
      o(gun, 0, 0, 0, 0.617, 0.609, 0.557, shell)
      o(gun, 0, 0, 0.5, 0.512, 0.512, 0.219, ink)
      rim(gun, 0, 0, 0.642, 0.467, 0.071, gold)
      for (let i = 0; i < (cannon ? 6 : 3); i++) {
        const a = (i * tau) / (cannon ? 6 : 3)
        const x = 0.287 * sin(a),
          y = 0.287 * cos(a)
        tube(
          gun,
          night,
          [
            [x, y, 0.58, 0.132],
            [x, y, 0.876, 0.121],
            [x, y, 0.947, 0.149],
          ],
          false,
          12,
        )
        rim(gun, x, y, 0.953, 0.119, 0.033, silver)
        o(gun, x, y, 0.924, 0.09, 0.09, 0.028, energy, 0, true)
      }
      lens(gun, 0, 0, 0.889, 0.121, energy)
      if (cruiser) {
        plate(
          hub,
          s,
          silver,
          [
            [0.562, 0.064, 0.083],
            [1.967, 0.571, -0.422],
            [1.543, -0.084, 0.027],
            [1.324, -0.311, 0.248],
            [0.526, -0.392, 0.062],
          ],
          0.33,
        )
        side(hub, s, night, [
          [0.554, 0.132, -0.172, 0.268],
          [0.925, 0.831, -0.279, 0.224],
          [1.063, 1.218, -0.415, 0.004],
        ])
      }
    }
  }
}

function galleon(p, { is, form, o, hinge, side, tube, lens, plate }) {
  const air = is('zeppelin'),
    hull = air ? 0x8f2724 : 0x633847
  form(
    p,
    hull,
    [
      [-0.844, 0.157, 0.132],
      [-0.659, 1.073, 0.379],
      [-0.246, 1.552, 0.596],
      [0.028, 1.824, 0.726],
      [0.176, 1.692, 0.637],
    ],
    16,
  )
  form(
    p,
    gold,
    [
      [-0.097, 1.742, 0.73],
      [0.019, 1.836, 0.743],
      [0.061, 1.828, 0.737],
    ],
    16,
  )
  form(
    p,
    night,
    [
      [0.159, 1.724, 0.654],
      [0.177, 0.016, 0.013],
    ],
    16,
  )
  lens(p, 0, -0.327, 0.562, 0.239, air ? plasma : ice)
  if (air) {
    const sail = hinge(p, 0, 1.083, -0.21, (h, t, a) => (h.rotation.z = 0.064 * sin(4.34 * t) + 0.113 * a))
    o(sail, 0, 0, 0, 1.834, 0.779, 0.827, 0xb93422)
    for (let k = -3; k <= 3; k++) {
      const f = k * 0.26,
        b = 0.816 * Math.sqrt(1 - f * f)
      const arch = []
      for (let j = 0; j <= 13; j++) {
        const a = (j * PI) / 13
        arch.push([f * 1.842, b * cos(a), b * sin(a) + 0.014, 0.048])
      }
      tube(sail, k % 2 ? gold : night, arch)
    }
    plate(sail, 1, ivory, [
      [-0.351, 0.025, 0.827],
      [0, 0.36, 0.801],
      [0.351, 0.025, 0.838],
      [0, -0.318, 0.798],
    ])
    lens(sail, 0, 0, 0.896, 0.123, plasma)
  } else {
    for (let j = -1; j <= 1; j++) {
      const x = j * 0.998
      const mast = hinge(p, x, 0.146, 0, (h, t) => (h.rotation.z = -0.139 * j + 0.024 * sin(4.38 * t + j)))
      if (j) mast.scale.setScalar(0.729)
      tube(mast, tan, [
        [0, 0, 0, 0.075],
        [0, 2.173, -0.159, 0.032],
      ])
      for (const k of [0, 1]) {
        const y = 0.297 + 0.726 * k,
          w = 0.595 - 0.06 * k
        tube(mast, tan, [
          [-w - 0.083, y + 0.638, 0.013, 0.043],
          [w + 0.083, y + 0.638, 0.013, 0.044],
        ])
        for (let i = 0; i < 7; i++) {
          const a = -w + (2 * w * i) / 7,
            b = a + (2 * w) / 7,
            z = 0.392 - 0.518 * a * a,
            v = 0.392 - 0.518 * b * b
          plate(
            mast,
            1,
            k ? 0xacc2ca : 0x71818f,
            [
              [a, y + 0.627, 0.055],
              [b, y + 0.627, 0.055],
              [b, y + 0.253, v],
              [b, y + (i % 2) * 0.122, 0.082],
              [a, y + 0.048, 0.089],
              [a, y + 0.253, z],
            ],
            0.189,
          )
        }
      }
      plate(mast, 1, j ? ink : scarlet, [
        [0, 2.181, -0.021],
        [0.557, 2.089, 0.022],
        [0.418, 1.968, 0.078],
        [0.601, 1.881, 0.057],
        [0, 1.914, 0.002],
      ])
      if (!j) {
        o(mast, 0, 0.733, 0.506, 0.158, 0.139, 0.043, ivory)
        for (const s of signs) {
          tube(mast, ivory, [
            [s * 0.219, 0.43, 0.551, 0.029],
            [-s * 0.216, 0.578, 0.551, 0.029],
          ])
          o(mast, s * 0.066, 0.738, 0.549, 0.044, 0.056, 0.019, ink)
        }
      }
    }
  }
  for (const s of signs) {
    for (let i = 0; i < 3; i++)
      lens(p, s * (0.488 + 0.304 * i), -0.247, 0.554 - i * 0.085, 0.099, air ? lemon : ice)
    if (air) {
      const hub = hinge(p, s * 1.606, 0.027, 0.381, (h, t) => (h.rotation.z = s * t * 19))
      for (const k of signs)
        side(hub, k, iron, [
          [0, 0, 0.187, 0.111],
          [0.352, 0.114, 0.193, 0.1],
          [0.491, 0.083, 0.192, 0.031],
        ])
      lens(hub, 0, 0, 0.235, 0.095, ice)
      side(p, s, night, [
        [0.753, -0.087, -0.122, 0.067],
        [1.109, 0.742, -0.067, 0.052],
      ])
    } else {
      side(p, s, tan, [
        [1.161, 0.081, 0, 0.083],
        [1.714, 0.357, 0.019, 0.066],
        [1.964, 0.902, -0.01, 0.032],
      ])
      o(p, s * 1.942, 0.878, 0.114, 0.083, 0.149, 0.063, ice, 0, true)
    }
  }
}
function celestial(p, { is, hinge, tube, side, lens, eye, teeth, wing, o, detail }) {
  if (is('meteor')) {
    const core = hinge(p, 0, 0, 0, (h, t) => (h.rotation.z = t * 0.42))
    detail(core, new T.IcosahedronGeometry(0.841, 1), 0xbd2013)
    const g = new T.IcosahedronGeometry(0.931, 1)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i += 3) {
      const v = [0, 1, 2].map((j) => new T.Vector3().fromBufferAttribute(pos, i + j))
      const c = v[0].clone().add(v[1]).add(v[2]).multiplyScalar(0.3333)
      const r = 0.917 + 0.132 * cos(i * 7.29)
      for (let j = 0; j < 3; j++) {
        v[j].lerp(c, 0.118).multiplyScalar(r)
        pos.setXYZ(i + j, ...v[j].toArray())
      }
    }
    detail(core, g, 0x43243d)
    for (let k = 0; k < 14; k++) {
      const a = (k * tau) / 14,
        x = sin(a),
        y = cos(a),
        r = 1.316 + 0.119 * sin(k * 5.138)
      tube(
        core,
        k % 2 ? iron : 0x62263b,
        [
          [x * 0.671, y * 0.671, -0.057, 0.237],
          [x * 0.923, y * 0.923, 0.037, 0.196],
          [x * r, y * r, -0.129, 0.008],
        ],
        false,
        5,
      )
      tube(
        core,
        plasma,
        [
          [x * 0.753, y * 0.753, 0.401, 0.058],
          [x * 0.951, y * 0.951, 0.211, 0.041],
          [x * r, y * r, -0.127, 0.001],
        ],
        true,
      )
    }
    lens(p, 0, 0, 0.936, 0.417, plasma)
    return
  }
  const blue = 0x1270c0
  const rows = []
  for (let i = 0; i <= 34; i++) {
    const f = i / 34
    const x = 1.883 * sin(tau * f),
      y = -1.147 * f + 0.379 * sin(tau * f * 2),
      z = -0.39 - f * 0.87,
      r = 0.536 * (1 - f) + 0.01
    rows.push([x, y, z, r])
    if (i % 2 === 0)
      tube(p, gold, [
        [x, y, z, 0.73 * r],
        [x + 0.232, y + 1.381 * r, z, r * 0.25],
        [x + 0.284, y + 1.796 * r, z - 0.089, 0.002],
      ])
  }
  tube(p, blue, rows)
  o(p, 0, 0.122, 0.351, 0.73, 0.612, 0.659, blue)
  o(p, 0, -0.294, 0.928, 0.474, 0.443, 0.187, night)
  o(p, 0, 0.013, 0.919, 0.459, 0.172, 0.431, ice)
  teeth(p, -0.089, 1.226, 0.395, 0.127, 9, -1)
  teeth(p, -0.569, 1.156, 0.383, 0.136, 9, 1)
  for (const s of signs) {
    wing(p, s, blue, ivory, true, 0.453)
    eye(p, s, 0.375, 0.263, 0.921, 0.218, lemon)
    side(p, s, gold, [
      [0.474, 0.508, 0.539, 0.181],
      [0.864, 0.961, 0.121, 0.124],
      [1.006, 1.407, -0.132, 0.004],
    ])
    side(p, s, gold, [
      [0.214, 0.047, 1.129, 0.077],
      [0.776, -0.153, 1.08, 0.049],
      [1.278, 0.216, 0.857, 0.029],
      [1.586, 0.073, 0.814, 0.002],
    ])
  }
}

export function enemy(course, index) {
  if (index === 9) return guardian(course)
  const kind = cast[course][index]
  const root = new T.Group()
  root.name = kind
  const pitch = joint(root),
    center = joint(pitch),
    p = joint(center)
  const kit = forge(p, kind)
  const { is, pose, finish, flux } = kit
  if (is('daruma', 'oni', 'tengu')) folklore(p, kit)
  else if (is('knight', 'shogun', 'idol', 'bot', 'puppet', 'stone', 'sphinx', 'ninja', 'mummy'))
    warriors(p, kit)
  else if (is('bird', 'ptera')) fliers(p, kit)
  else if (is('rex', 'tri', 'beast', 'gargoyle')) predators(p, kit)
  else if (is('puffer', 'eel', 'shark', 'angler')) fish(p, kit)
  else if (is('squid', 'octopus', 'abyss')) mollusc(p, kit)
  else if (is('crab', 'beetle', 'scarab')) arthropod(p, kit)
  else if (is('sky', 'meteor')) celestial(p, kit)
  else if (is('zeppelin', 'wreck')) galleon(p, kit)
  else machinery(p, kit)
  finish(false)
  const box = new T.Box3().setFromObject(center, true)
  const size = box.getSize(new T.Vector3())
  const middle = box.getCenter(new T.Vector3())
  p.position.set(-middle.x, -middle.y, -middle.z)
  // Reserve clearance for the timer on landscape layouts. The long
  // snouts project forward of their bounding-box midpoint on the cast.
  const reach = is('beast', 'tri', 'rex') ? 0.93 : 0.74
  const crestFit = is('beast') ? 0.77 : is('tri') ? 0.91 : 1
  center.scale.setScalar(crestFit / Math.max(size.x, size.y * 1.08, size.z * reach))
  const sideOn = is('shark', 'eel', 'rex', 'ptera', 'angler')
  root.userData.update = (t, u, phase, cast = 0) => {
    pitch.rotation.set(
      0.074 * sin(t * 3.41) - 0.168 * cast,
      (sideOn ? 0.39 : 0.142) * sin(t * 2.41) * (1 - cast),
      0.043 * sin(t * 3.17),
    )
    pitch.position.y = -0.031 + 0.014 * cos(t * 3.18) + 0.009 * cast
    pitch.scale.setScalar(0.996 + 0.011 * sin(t * 3.13) - 0.031 * cast)
    flux.color.setScalar(0.859 + 0.11 * sin(t * 7.29) + cast * 0.59)
    for (const update of pose) update(t, cast)
  }
  return root
}
