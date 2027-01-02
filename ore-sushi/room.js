import * as T from '../billiards/vendor/three.module.min.js'
import { Section, oak, plain, packLightmap, prepareCells } from './room-geometry.js'
import { createAudience } from './audience.js'

// Source artwork in ops/ore-sushi/print-room.py. Rectangles use pixel coordinates,
// inset from their neighbours so the smaller mip levels don't pick up dark borders.
const plaster = [1030, 6, 1274, 250]
const steel = [1032, 1032, 1528, 1272],
  fabric = [1032, 1288, 1272, 1528]
const windowArt = [1032, 264, 1528, 504],
  tiles = [1281, 1281, 1535, 1535]
const noren = [5, 517, 507, 699],
  sign = [1029, 517, 1531, 699],
  screen = [1029, 709, 1531, 1019]
const cup = [516, 1029, 1020, 1211],
  paper = [518, 1222, 762, 1530]
const soy = [5, 708, 507, 860],
  tea = [5, 868, 507, 1021]
const menu = (n) => [518 + (n % 4) * 128, 518 + (n >> 2) * 256, 634 + (n % 4) * 128, 762 + (n >> 2) * 256]
const poster = (n) => [6 + n * 256, 1030, 250 + n * 256, 1530]
const white = 0xffffff,
  maple = 0xf3dccb,
  cedar = 0xcdac98,
  walnut = 0x855945,
  dark = 0x402d24
const pi = Math.PI

// Ceramic and lacquer profiles. Y starts at the worktop.
function yunomi(b, x, z, angle) {
  b.frame(x, 0, z, angle, () => {
    b.turn(
      0,
      0,
      0,
      [
        [0.025, 0, 0.35],
        [0.025, 0.005, 0.62],
        [0.034, 0.01, 0.82],
        [0.037, 0.016],
        [0.038, 0.062],
        [0.037, 0.077],
        [0.039, 0.083],
      ],
      white,
      cup,
      16,
    )
    b.turn(
      0,
      0,
      0,
      [
        [0.039, 0.083],
        [0.038, 0.085],
        [0.035, 0.084],
        [0.034, 0.073, 0.47],
        [0.033, 0.064, 0.3],
      ],
      0xffefd5,
      plain,
      16,
    )
    b.turn(
      0,
      0,
      0,
      [
        [0.034, 0.071],
        [0, 0.07, 0.72],
      ],
      0x859347,
      plain,
      16,
    )
  })
}

function cruet(b, x, z) {
  b.turn(
    x,
    0,
    z,
    [
      [0.026, 0, 0.38],
      [0.031, 0.005, 0.8],
      [0.032, 0.016],
      [0.031, 0.067],
      [0.024, 0.08],
      [0.022, 0.089],
    ],
    0x451709,
  )
  b.turn(
    x,
    0,
    z,
    [
      [0.032, 0.016],
      [0.032, 0.065],
    ],
    white,
    soy,
  )
  b.turn(
    x,
    0,
    z,
    [
      [0.021, 0.084, 0.32],
      [0.024, 0.089],
      [0.024, 0.102],
      [0.02, 0.105],
      [0, 0.105],
    ],
    0xae1f12,
  )
  b.frame(x + 0.023, 0.098, z, 0, () => b.box(0, 0, 0, 0.023, 0.008, 0.012, 0xa31d0e), 0, 0.28)
}

function orderTablet(b, lit) {
  b.box(0, 0.008, 0, 0.12, 0.016, 0.061, 0x2c2522)
  b.box(0, 0.041, -0.012, 0.042, 0.068, 0.014, 0x544c46)
  b.frame(0, 0.086, 0, 0, () => b.box(0, 0, 0, 0.183, 0.124, 0.014, 0x1b1513), -0.32)
  lit.frame(0, 0.086, 0, 0, () => lit.panel(0, 0, 0.0073, 0.165, 0.103, screen, white, 1.25, 1.25), -0.32)
}

function caddy(b) {
  b.box(0, 0.005, 0, 0.101, 0.01, 0.183, 0x571b0c)
  b.box(0, 0.011, 0, 0.096, 0.005, 0.177, 0x2c1812)
  b.frame(0, 0.013, 0.041, 0, () => cruet(b, 0, 0))
  b.turn(
    0,
    0.013,
    -0.041,
    [
      [0.031, 0, 0.5],
      [0.032, 0.069],
    ],
    white,
    tea,
  )
  b.turn(
    0,
    0.013,
    -0.041,
    [
      [0.033, 0.068],
      [0.033, 0.077],
      [0.028, 0.079],
      [0, 0.079],
    ],
    0x251811,
  )
}

const tableKinds = [0, 1, 3, 0, 2, 1, 4, 0, 5, 2, 3, 1, 0, 4, 1]
function tabletop(b, lit, shadows, p, side, index) {
  const kind = tableKinds[index % tableKinds.length]
  const yaw = p.yaw + side * (kind === 2 ? 1.08 : index % 2 ? 1.52 : 1.24)
  const pose = (s, fn) => s.frame(p.x, -0.03, p.z, yaw, fn)
  const size = [
    [0.088, 0.096],
    [0.112, 0.105],
    [0.127, 0.084],
    [0.093, 0.138],
    [0.083, 0.09],
    [0.103, 0.09],
  ][kind]
  pose(shadows, () => {
    const [a, c] = size
    shadows.quad(
      [-a, 0.0008, c],
      [a, 0.0008, c],
      [a, 0.0008, -c],
      [-a, 0.0008, -c],
      0x180a04,
      [0, 0, 1536, 1536],
    )
  })
  pose(b, () => {
    if (kind === 0) yunomi(b, 0, 0, side)
    if (kind === 1) {
      cruet(b, -0.034, -0.021)
      yunomi(b, 0.039, 0.026, side)
    }
    if (kind === 2) pose(lit, () => orderTablet(b, lit))
    if (kind === 3) caddy(b)
    if (kind === 4) {
      b.box(0, 0.008, 0, 0.078, 0.016, 0.056, 0x522e17)
      b.frame(
        0,
        0.089,
        0,
        0,
        () => {
          b.box(0, 0, 0, 0.079, 0.155, 0.005, walnut, oak)
          b.panel(0, 0, 0.0029, 0.074, 0.149, poster(index % 2))
          b.frame(0, 0, 0, pi, () => b.panel(0, 0, 0.0029, 0.074, 0.149, menu(index % 8)))
        },
        -0.09,
      )
    }
    if (kind === 5) {
      b.turn(
        0,
        0,
        0,
        [
          [0.033, 0, 0.45],
          [0.039, 0.055],
          [0.039, 0.074, 0.8],
          [0.033, 0.074],
          [0.031, 0.056, 0.22],
          [0, 0.056, 0.12],
        ],
        walnut,
        oak,
      )
      for (let i = 0; i < 9; i++) {
        b.frame(
          0.016 * Math.sin(i * 5),
          0.06,
          0.017 * Math.cos(i * 5),
          i * 5,
          () => {
            b.box(0, 0.061, 0, 0.004, 0.122, 0.004, maple, oak)
          },
          0.04 + (i % 4) * 0.033,
        )
      }
    }
  })
}

// A pair of stitched booth benches or individual rotating counter stools.
function seat(b, chair, side, i, arc) {
  const booth = !arc && (i < 7 ? side < 0 : side > 0)
  const tone = i < 15 ? 0x803e27 : 0x304251
  b.frame(chair.x, -0.32, chair.z, chair.yaw - (side * pi) / 2, () => {
    if (booth) {
      b.box(0, -0.19, 0, 0.821, 0.3, 0.394, walnut, oak)
      b.box(0, -0.044, 0, 0.813, 0.082, 0.385, tone, fabric)
      b.box(0, 0.19, -0.209, 0.82, 0.66, 0.061, cedar, oak)
      b.box(0, 0.233, -0.163, 0.81, 0.406, 0.038, tone, fabric)
      b.box(0, 0.424, -0.144, 0.802, 0.004, 0.005, 0xae765a, fabric)
      for (const dx of [-0.26, 0, 0.26]) b.box(dx, 0.26, -0.144, 0.005, 0.322, 0.003, 0x59291f, fabric)
      b.box(0, 0.525, -0.205, 0.82, 0.027, 0.081, maple, oak)
      b.box(0, 0.49, -0.173, 0.82, 0.006, 0.004, walnut, oak)
      if (i % 2 === 0) {
        b.box(0.394, 0.17, -0.023, 0.031, 0.6, 0.418, cedar, oak)
        b.box(0.394, 0.475, -0.023, 0.038, 0.022, 0.424, maple, oak)
      }
    } else {
      b.turn(
        0,
        0,
        0,
        [
          [0.139, -0.392],
          [0.133, -0.376],
          [0.044, -0.363],
          [0.034, -0.07],
        ],
        0x655e57,
        steel,
        8,
      )
      b.turn(
        0,
        0,
        0,
        [
          [0.15, -0.07, 0.55],
          [0.171, -0.053],
          [0.172, -0.009],
          [0.16, 0.002],
          [0, 0.002],
        ],
        tone,
        fabric,
      )
      b.box(0, 0.14, -0.189, 0.286, 0.364, 0.032, walnut, oak)
      b.box(0, 0.23, -0.161, 0.283, 0.168, 0.036, tone, fabric)
      b.box(0, 0.301, -0.143, 0.245, 0.004, 0.005, 0xb88968, fabric)
    }
  })
}

function lantern(b, lit, p, y, red) {
  const { x, z } = p,
    coat = red ? 0xff4e24 : 0xffe7c2
  const iron = 0x563423
  b.box(x, (1.49 + y + 0.32) / 2, z, 0.008, 1.49 - y - 0.32, 0.008, iron)
  b.turn(
    x,
    y,
    z,
    [
      [0.091, -0.009],
      [0.111, -0.005],
      [0.117, 0.007],
      [0.116, 0.028],
    ],
    iron,
  )
  b.turn(
    x,
    y,
    z,
    [
      [0.117, 0.29],
      [0.119, 0.308],
      [0.106, 0.317],
      [0.073, 0.318],
      [0.061, 0.331],
      [0, 0.331],
    ],
    iron,
  )
  lit.turn(
    x,
    y,
    z,
    [
      [0, 0.002, 3.7],
      [0.104, 0.002, 2.4],
      [0.114, 0.024, 1.6],
      [0.121, 0.063, 3],
      [0.121, 0.253, 3.5],
      [0.114, 0.293, 2],
      [0.102, 0.31, 1.8],
    ],
    coat,
    paper,
  )
  for (let i = 0; i < 6; i++) {
    const t = (i * pi) / 3
    b.box(x + 0.121 * Math.sin(t), y + 0.159, z + 0.121 * Math.cos(t), 0.006, 0.266, 0.006, iron)
  }
}

function downlight(b, lit, p, h) {
  const { x, z } = p
  b.turn(
    x,
    h,
    z,
    [
      [0.04, -0.015, 0.5],
      [0.058, -0.017],
      [0.067, -0.013],
      [0.068, 0.001],
    ],
    0xc09b69,
    plain,
    10,
  )
  lit.turn(
    x,
    h,
    z,
    [
      [0, -0.015, 9],
      [0.047, -0.016, 4],
    ],
    0xffdaab,
    plain,
    10,
  )
}

function furnishings(b, lit, shadows, track, span, seatData) {
  const { d, side, index } = seatData
  const i = index % 30,
    k = (index + Math.floor(index / 30) * 7) % 30
  const start = d - span / 2
  const tint = 0.92 + 0.105 * Math.cos(d * 3.1) + 0.06 * Math.sin(d * 2.19 + side)
  const arc = (i >= 7 && i < 15) || i >= 22
  const ledge = [
    [0.255, -0.03, 0.32, 0],
    [0.269, -0.03, 0.74, 0.052],
    [0.352, -0.03, 1.08, 0.283],
    [0.559, -0.03, 1, 0.853],
    [0.584, -0.03, 1, 0.93],
    [0.59, -0.035, 1, 0.95],
    [0.59, -0.061, 0.83, 0.994],
  ]
  b.density = 132
  b.band(track, start, span, side, ledge, maple, oak, tint)
  b.density = 18
  b.band(
    track,
    start,
    span,
    side,
    [
      [0.59, -0.061, 0.74, 0],
      [0.59, -0.067, 0.6, 0.13],
      [0.575, -0.071, 0.46, 0.19],
      [0.315, -0.071, 0.33, 0.75],
      [0.303, -0.712, 0.34, 0.99],
    ],
    walnut,
    oak,
  )
  b.cut()
  seat(b, track(d, side * 0.724), side, i, arc)
  b.cut()
  b.density = 92
  const offset = [0.439, 0.414, 0.352, 0.375, 0.342, 0.333][tableKinds[k % tableKinds.length]]
  tabletop(b, lit, shadows, track(start, side * offset), side, k)
  b.cut()
  b.density = 31
  // Dropped ceiling with a recessed light slot and brass edge.
  b.band(
    track,
    start,
    span,
    side,
    [
      [0.806, 1.495, 0.61, 0.99],
      [0.806, 1.328, 0.83, 0.78],
      [0.794, 1.312, 1, 0.73],
      [0.726, 1.312, 0.97, 0.67],
      [0, 1.312, 0.76, 0],
    ],
    cedar,
    oak,
    tint,
  )
  b.band(
    track,
    start,
    span,
    side,
    [
      [0.728, 1.305, 0.86, 0.8],
      [0.713, 1.305, 1, 0],
    ],
    0xd69458,
    steel,
  )
  lit.band(
    track,
    start,
    span,
    side,
    [
      [0.809, 1.376, 2, 1],
      [0.809, 1.333, 2.2, 0],
    ],
    0xffbe7e,
    plain,
  )
  b.cut()
  if (i % 2 === (side < 0 ? 0 : 1)) downlight(b, lit, track(d, side * 0.402), 1.312)
  if (i % 6 === 3 && side < 0) {
    const p = track(d)
    b.frame(p.x, 1.308, p.z, p.yaw, () => {
      b.box(0, 0, 0, 0.244, 0.011, 0.319, 0xb3a59c, steel)
      for (let n = 0; n < 5; n++) b.box(0, -0.006, -0.084 + 0.042 * n, 0.169, 0.004, 0.021, 0x655749)
    })
  }
  if (i % 3 === 0 && (side < 0 || i % 2 === 0)) {
    const p = track(d + (side < 0 ? 0.11 : 0.56), side * 0.934)
    lantern(b, lit, p, 0.645 + 0.052 * Math.sin(i), i === 12 || i === 21)
  }
}

function posterFrame(b, x, y, z, width, height, tex) {
  b.box(x, y, z, width + 0.032, height + 0.032, 0.025, walnut, oak)
  b.panel(x, y, z + 0.013, width, height, tex, white, 0.81, 1.1)
}

function menuRail(b, x, y, z, n, offset, pitch = 0.19) {
  b.box(x, y + 0.176, z - 0.012, n * pitch, 0.045, 0.021, walnut, oak)
  b.box(x, y - 0.188, z - 0.012, n * pitch, 0.031, 0.021, maple, oak)
  for (let i = 0; i < n; i++) {
    const dx = x + (i - (n - 1) * 0.5) * pitch
    b.frame(
      dx,
      y,
      z + 0.015,
      0,
      () => {
        b.box(0, 0, 0, 0.162, 0.358, 0.023, cedar, oak)
        b.panel(0, 0, 0.012, 0.152, 0.341, menu((offset + i) % 8))
      },
      0.07,
      0.018 * Math.cos(i),
    )
  }
}

// Narrow split cloth sections, with the logo printed across the folds.
function curtain(b, x, y, z, width, height) {
  b.box(x, y + height / 2, z - 0.037, width + 0.08, 0.024, 0.024, dark)
  const n = 6
  for (let i = 0; i < n; i++) {
    const u = i / n,
      v = (i + 1) / n,
      a = x + (u - 0.5) * width,
      c = x + (v - 0.5) * width - 0.006
    const y0 = y - height / 2 + 0.014 * Math.cos(i),
      y1 = y + height / 2
    const l = noren[0] + u * (noren[2] - noren[0]),
      r = noren[0] + v * (noren[2] - noren[0])
    b.quad(
      [a, y0, z],
      [c, y0, z - 0.032],
      [c, y1, z - 0.022],
      [a, y1, z],
      white,
      [l, noren[1], r, noren[3]],
      0.9,
      0.87,
    )
  }
}

function shelves(b, lit, x, y, z, width, row) {
  b.box(x, y - 0.024, z, width, 0.046, 0.19, cedar, oak)
  b.box(x, y - 0.047, z + 0.089, width, 0.01, 0.018, walnut, oak)
  lit.panel(x, y - 0.036, z + 0.096, width, 0.011, plain, 0xffc985, 2.5, 2.5)
  for (let i = 0; i < Math.floor(width / 0.142); i++) {
    const dx = x - width / 2 + 0.077 + i * 0.142
    if (row < 2 && i % 4 === 1) {
      for (let j = 0; j < 3; j++) {
        const coat = j === 2 ? 0x2e4664 : 0xfff8e7
        b.turn(
          dx,
          y + j * 0.023,
          z,
          [
            [0.031, 0, 0.42],
            [0.055, 0.027],
            [0.058, 0.046],
            [0, 0.046, 0.63],
          ],
          coat,
          plain,
          8,
        )
      }
    } else {
      const h = 0.11 + 0.035 * Math.sin(i * 4 + row) + 0.026 * row
      const tint = [0x995732, 0x2f3421, 0x38341a, 0x1c312d][(i + row) % 4]
      b.turn(
        dx,
        y,
        z,
        [
          [0.044, 0, 0.62],
          [0.045, h],
          [0.018, h + 0.032],
          [0.014, h + 0.093],
          [0, h + 0.093],
        ],
        tint,
        plain,
        7,
      )
      b.turn(
        dx,
        y,
        z,
        [
          [0.046, 0.014],
          [0.046, h - 0.016],
        ],
        white,
        i % 2 ? tea : soy,
        7,
      )
    }
  }
}

function prepStation(b, lit, x, i) {
  // A recessed service hatch, stacked chawan, warmer and enamelled prep trays.
  if (i === 1) {
    b.box(x, 0.073, 0.051, 0.46, 0.019, 0.223, maple, oak)
    b.box(x + 0.387, 0.109, 0.051, 0.194, 0.083, 0.126, 0x75664f, steel)
    b.box(x + 0.387, 0.152, 0.051, 0.182, 0.006, 0.119, 0x393733)
    return
  }
  if (i === 2 || i === 5) {
    b.box(x, 0.197, -0.123, 1.19, 0.277, 0.376, 0xbcbabd, steel)
    b.box(x, 0.228, 0.072, 1.121, 0.185, 0.026, 0x423c38, steel)
    for (let j = -1; j <= 1; j++) {
      const x0 = x + 0.371 * j
      b.box(x0, 0.205, 0.086, 0.349, 0.116, 0.006, 0x484640)
      b.box(x0, 0.229, 0.095, 0.273, 0.014, 0.011, 0x8d8278, steel)
      b.box(x0, 0.282, 0.096, 0.33, 0.012, 0.012, maple, oak)
      lit.panel(x0 + 0.13, 0.225, 0.092, 0.019, 0.009, plain, 0xff4f17, 2, 2)
      for (let n = 0; n < 5; n++) {
        const tint = n % 2 ? 0xe6e2cc : j ? 0x394669 : 0xb3512b
        b.turn(
          x0,
          0.349 + n * 0.031,
          -0.106,
          [
            [0.068, 0, 0.76],
            [0.104, 0.018],
            [0.105, 0.026],
            [0, 0.027],
          ],
          tint,
          plain,
          9,
        )
      }
    }
    b.box(x, 0.337, -0.102, 1.225, 0.021, 0.455, 0xf5eeea, steel)
    return
  }
  if (i === 0 || i === 3) {
    b.box(x + 0.071, 0.094, -0.105, 1.012, 0.067, 0.254, 0x998f87, steel)
    for (let j = -2; j <= 2; j++) {
      b.box(x + 0.071 + j * 0.195, 0.131, -0.081, 0.171, 0.015, 0.171, 0x2b2928, steel)
      b.box(
        x + 0.071 + j * 0.195,
        0.141,
        -0.081,
        0.154,
        0.009,
        0.158,
        [0x7b8465, 0xfa764b, 0xffeaac, 0xd39975, 0x693b22][j + 2],
      )
    }
    for (const t of [-1, 1]) b.box(x + 0.071 + 0.499 * t, 0.208, 0.026, 0.015, 0.236, 0.015, 0xb3abaa, steel)
    b.box(x + 0.071, 0.325, -0.071, 1.037, 0.024, 0.274, 0xe2d1c4, steel)
    lit.panel(x + 0.071, 0.309, 0.019, 1.012, 0.012, plain, 0xffdfaa, 3, 3)
  } else {
    b.turn(
      x,
      0.065,
      -0.06,
      [
        [0.134, 0, 0.64],
        [0.158, 0.027],
        [0.164, 0.203],
        [0.17, 0.212],
        [0.17, 0.236],
        [0.133, 0.268],
        [0, 0.272],
      ],
      0xe5dfd4,
      steel,
    )
    b.box(x, 0.344, -0.075, 0.13, 0.016, 0.031, 0x31221b)
    b.box(x, 0.176, 0.106, 0.161, 0.094, 0.012, 0x4e4b44)
    lit.panel(x, 0.18, 0.113, 0.084, 0.045, plain, 0x9cd8c3, 1, 1)
  }
}

function kitchen(b, lit) {
  b.box(0, 0.18, -0.54, 8.5, 3.05, 0.06, 0x9f785f, plaster)
  for (let i = 0; i < 8; i++) b.panel(-3.5 + i, 0.32, -0.508, 1, 1.36, tiles, 0xd5cabf, 0.54, 0.96)
  b.box(0, -0.332, 0, 8.48, 0.638, 0.446, 0x91715b, steel)
  b.box(0, 0.024, 0, 8.48, 0.076, 0.469, 0xd8d2ce, steel)
  b.box(0, 0.092, 0.206, 8.48, 0.072, 0.059, cedar, oak)
  b.box(0, 0.108, 0.23, 8.48, 0.009, 0.023, 0xe3b177)
  b.box(0, 0.88, -0.094, 8.48, 0.42, 0.14, walnut, oak)
  b.box(0, 1.279, -0.13, 8.48, 0.39, 0.077, 0xc19d7c, plaster)
  b.box(0, 1.04, 0.01, 8.48, 0.139, 0.153, cedar, oak)
  b.box(0, 0.956, 0.084, 8.48, 0.054, 0.026, walnut, oak)
  lit.panel(0, 0.931, 0.078, 8.43, 0.028, plain, 0xffcb89, 2.5, 2.5)
  for (let i = 0; i <= 6; i++) {
    const x = -4.2 + i * 1.4
    b.box(x, 0.292, 0.06, 0.083, 2.02, 0.13, cedar, oak)
    b.cut()
    if (i === 6) break
    b.box(x + 0.7, 0.71, -0.296, 1.31, 0.13, 0.36, white, steel)
    lit.panel(x + 0.7, 0.661, -0.109, 1.19, 0.023, plain, 0xffecce, 2.3, 2.3)
    if (i % 2 && i !== 1) shelves(b, lit, x + 0.7, 0.274, -0.385, 1.19, i % 3)
    const bowls = i === 1 || i === 2 || i === 5 ? 1 : 3
    for (let j = 0; j < bowls; j++) {
      const at = x + 0.18 + 0.19 * j
      b.turn(
        at,
        0.063,
        0.09,
        [
          [0.046, 0, 0.74],
          [0.083, 0.05],
          [0.08, 0.072],
          [0, 0.072, 0.37],
        ],
        j % 2 ? 0x373244 : 0xffffee,
        plain,
        9,
      )
    }
    prepStation(b, lit, x + 0.7, i)
    if (i === 1 || i === 4) {
      curtain(b, x + 0.7, i === 1 ? 0.85 : 0.733, 0.149, 1.207, i === 1 ? 0.295 : 0.428)
      posterFrame(b, x + 0.7, 1.242, 0.081, 0.91, 0.224, sign)
    } else {
      menuRail(b, x + 0.7, 0.758, 0.051, 6, i)
    }
  }
}

function windows(b, lit, width, side) {
  const step = width / 5
  b.box(0, 0.196, -0.12, width, 2.46, 0.094, 0xcaa87e, plaster)
  b.box(0, -0.314, 0.009, width, 0.86, 0.075, cedar, oak)
  b.box(0, 0.118, 0.033, width, 0.064, 0.099, maple, oak)
  b.box(0, 1.083, 0.019, width, 0.162, 0.152, walnut, oak)
  b.box(0, 1.177, 0.018, width, 0.034, 0.159, cedar, oak)
  lit.panel(0, 1.021, 0.096, width, 0.02, plain, 0xffc384, 2.5, 2.5)
  for (let i = 0; i <= 5; i++) {
    const x = -width / 2 + i * step
    b.box(x, 0.287, 0.06, 0.109, 2.206, 0.166, cedar, oak)
    b.cut()
    if (i === 5) break
    const mid = x + step / 2
    if (i === side || i === side + 3) {
      posterFrame(b, mid - 0.244, 0.566, 0.033, 0.339, 0.679, poster(0))
      posterFrame(b, mid + 0.244, 0.566, 0.033, 0.339, 0.679, poster(1))
    } else if (i === 4 - side) {
      menuRail(b, mid, 0.59, 0.052, 8, side, 0.181)
    } else {
      lit.panel(mid, 0.574, 0, step - 0.02, 0.868, windowArt, white, 0.73, 1.54)
      for (let j = 1; j < 8; j++)
        b.box(x + (j * step) / 8, 0.576, 0.016, j === 4 ? 0.041 : 0.014, 0.862, 0.026, cedar, oak)
      for (let j = 1; j < 4; j++) b.box(mid, 0.137 + 0.216 * j, 0.035, step - 0.01, 0.013, 0.026, cedar, oak)
    }
  }
}

function island(b, lit, side) {
  b.box(0, -0.316, -0.205, 5.49, 0.851, 0.348, walnut, oak)
  b.box(0, 0.099, -0.158, 5.51, 0.06, 0.422, maple, oak)
  b.box(0, 0.69, -0.354, 5.47, 1.072, 0.097, 0xbca28e, plaster)
  b.box(0, 1.16, -0.224, 5.55, 0.257, 0.455, cedar, oak)
  b.box(0, 1.032, -0.036, 5.51, 0.032, 0.125, walnut, oak)
  lit.panel(0, 1.009, 0.01, 5.49, 0.024, plain, 0xffcc97, 2.41, 2.65)
  for (const x of [-2.68, -0.9, 0.9, 2.68]) b.box(x, 0.646, -0.119, 0.082, 1.117, 0.322, cedar, oak)
  for (let i = 0; i < 3; i++) {
    b.cut()
    const x = (i - 1) * 1.78
    if (i === 1) {
      curtain(b, 0, 0.711, 0.047, 1.645, 0.589)
      b.box(0, 0.152, -0.137, 1.639, 0.042, 0.304, 0x47382e, steel)
      continue
    }
    if (i === side) {
      menuRail(b, x, 0.716, -0.22, 8, 3)
      shelves(b, lit, x, 0.166, -0.138, 1.53, 2)
    } else {
      shelves(b, lit, x, 0.166, -0.138, 1.53, 0)
      shelves(b, lit, x, 0.483, -0.138, 1.53, 1)
      posterFrame(b, x, 0.856, -0.212, 1.01, 0.21, sign)
    }
  }
}

function ceiling(b, lit) {
  for (let i = 0; i < 14; i++) {
    const z = 3.59 - i * 1.009
    b.box(2, 1.502, z, 8.554, 0.033, 1.009, cedar, oak, 0.77 + 0.114 * Math.cos(i))
    b.box(2, 1.474, z - 0.483, 8.518, 0.032, 0.045, walnut, oak)
    b.box(2, -0.754, z, 8.55, 0.049, 1.009, walnut, oak, 0.39)
    if (i % 2) {
      for (const x of [-1.42, 1.95, 5.42]) downlight(b, lit, { x, z }, 1.487)
    }
  }
}

function shadowTexture() {
  const data = new Uint8Array(64 * 64 * 4)
  for (let y = 0, j = 0; y < 64; y++)
    for (let x = 0; x < 64; x++, j += 4) {
      const r2 = ((x - 31.5) ** 2 + (y - 31.5) ** 2) / 1024
      data[j] = data[j + 1] = data[j + 2] = 255
      data[j + 3] = Math.round(203 * Math.max(0, Math.exp(-4.3 * r2) - 0.015))
    }
  const texture = new T.DataTexture(data, 64, 64, T.RGBAFormat)
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export function createRoom(track, length, seats, loader = new T.TextureLoader()) {
  const root = new T.Group()
  root.name = '遊びの間'
  const surfaces = []
  function fallback(key) {
    for (const surface of surfaces) {
      if (!surface[key]) continue
      surface[key] = null
      if (key === 'lightMap') surface.color.setScalar(1)
      surface.needsUpdate = true
    }
  }
  const map = loader.load(new URL('./dining.webp', import.meta.url).href, undefined, undefined, () =>
    fallback('map'),
  )
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const indirect = loader.load(new URL('./indirect.webp', import.meta.url).href, undefined, undefined, () =>
    fallback('lightMap'),
  )
  indirect.colorSpace = T.SRGBColorSpace
  indirect.channel = 1
  indirect.minFilter = T.LinearFilter
  indirect.generateMipmaps = false
  // Static walls use path-traced diffuse. Near lacquer and glazed stoneware
  // also pick up moving highlights from the shared reflections and key light.
  const wood = new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    lightMap: indirect,
    lightMapIntensity: 6.5,
  })
  const lacquer = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    color: new T.Color().setScalar(0.18),
    roughness: 0.34,
    metalness: 0.028,
    envMapIntensity: 0.55,
    lightMap: indirect,
    lightMapIntensity: 30,
  })
  const light = new T.MeshBasicMaterial({ map, vertexColors: true })
  surfaces.push(wood, lacquer, light)
  const shade = new T.MeshBasicMaterial({
    map: shadowTexture(),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  })
  const span = (2 * length) / seats.length
  const charts = [],
    cull = []
  const view = new T.Matrix4(),
    frustum = new T.Frustum()
  const make = (fn, x = 0, z = 0, yaw = 0, density = 21) => {
    const group = new T.Group()
    const b = new Section(charts, density),
      lit = new Section(),
      shadows = new Section()
    fn(b, lit, shadows)
    group.add(b.mesh(shadows.index.length ? lacquer : wood))
    group.children[0].receiveShadow = shadows.index.length !== 0
    if (lit.index.length) group.add(lit.mesh(light))
    if (shadows.index.length) group.add(shadows.mesh(shade))
    group.position.set(x, 0, z)
    group.rotation.y = yaw
    root.add(group)
    group.updateMatrix()
    cull.push(prepareCells(b, group.children[0], group.matrix))
    if (lit.index.length) cull.push(prepareCells(lit, group.children[1], group.matrix))
    return group
  }
  make(kitchen, 2, -9.5, 0, 37)
  make((b, l) => windows(b, l, 8.52, 1), 2, 3.96, pi)
  make((b, l) => windows(b, l, 14, 0), -2.24, -3, pi / 2)
  make((b, l) => windows(b, l, 14, 2), 6.24, -3, -pi / 2)
  make((b, l) => island(b, l, 0), 1.339, -3, -pi / 2, 41)
  make((b, l) => island(b, l, 2), 2.661, -3, pi / 2, 41)
  make(ceiling, 0, 0, 0, 12)
  const sections = []
  for (let i = 0; i < seats.length / 2; i += 3) {
    const group = make((b, l, s) => {
      for (const chair of seats) {
        const n = chair.index % (seats.length / 2)
        if (n >= i && n < i + 3) {
          furnishings(b, l, s, track, span, chair)
          b.cut()
          l.cut()
        }
      }
    })
    sections.push({ centre: (i + 1.5) * span, shadow: group.children[2] })
  }
  packLightmap(charts)
  const audience = createAudience(root, track, length, seats)
  return {
    root,
    spectate: audience.spectate,
    update(distance, time, camera, run, low, reduced, boss, priming) {
      if (camera) {
        camera.updateWorldMatrix(true, false)
        frustum.setFromProjectionMatrix(
          view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        )
      }
      for (const update of cull) update(camera && frustum)
      audience.update(run, time, camera && frustum, low, reduced, boss, priming)
      for (const { centre, shadow } of sections) {
        const d = Math.abs(centre - (distance % length))
        shadow.visible = Math.min(d, length - d) < 4.4
      }
      return camera && frustum
    },
  }
}
