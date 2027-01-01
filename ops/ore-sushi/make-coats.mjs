// Original cylindrical coat atlas. Units in the face space are millimetres.
// node ops/ore-sushi/make-coats.mjs (requires ffmpeg with libwebp)
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const W = 896,
  H = 800,
  band = 336,
  rgb = Buffer.alloc(W * H * 3)
const { sin, cos, abs, exp, PI, min, max, floor } = Math
const clamp = (x) => min(1, max(0, x))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const gauss = (x, y = 0) => exp(-x * x - y * y)
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp(t))
let state = 7240813
const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
const grain = Float32Array.from({ length: 256 * 256 }, () => rand() - 0.5)
function noise(x, y) {
  const i = floor(x),
    j = floor(y),
    a = smooth(x - i),
    b = smooth(y - j)
  const p = (dx, dy) => grain[((i + dx) & 255) + (((j + dy) & 255) << 8)]
  return (p(0, 0) * (1 - a) + p(1, 0) * a) * (1 - b) + (p(0, 1) * (1 - a) + p(1, 1) * a) * b
}
function head(cat, a, y) {
  const x = abs(95 * sin(a)),
    front = smooth((cos(a) + 0.2) / 0.47)
  const white = [255, 246, 225],
    light = [255, 214, 161],
    dark = cat ? [158, 63, 19] : [124, 52, 23]
  let col = cat ? [239, 154, 66] : [214, 117, 49]
  col = mix(col, dark, smooth((y - 19) / 70) * 0.26 + max(0, -cos(a)) * 0.1)
  if (cat) {
    const crown = abs(a) * 94
    // A broken tabby M above the eyes, tapering from the crown.
    const stripe = (centre, i, w) => gauss((crown - centre) / w) * smooth((y - i) / 16)
    const c = sin(0.145 * y + 0.002 * y * y) * 2
    const spots =
      stripe(10 + c + 4 * cos((y - 22) * 0.105), 15, 5) +
      stripe(25 + 0.34 * y + 1.6 * sin(0.16 * y), 21, 5) +
      stripe(60 + 0.23 * y - 3 * sin(0.18 * y), 17, 6) +
      stripe(87 + 6 * sin(0.105 * y), 5, 5) +
      stripe(119 + 4 * cos(0.1 * y), -21, 7)
    col = mix(col, dark, spots * 0.87)
    const sweep = abs(a) * 89
    const band = (h, w, c) => gauss((y - h) / w, (sweep - c) / 40) * smooth((sweep - 47) / 23)
    col = mix(
      col,
      dark,
      0.93 *
        (band(-1 + 0.32 * (sweep - 72), 4, 89) +
          band(-15 + 0.13 * (sweep - 85), 4.7, 104) +
          band(-34 - 0.08 * (sweep - 100), 6, 124)),
    )
  } else {
    // Urajiro mask and two warm cream brows.
    col = mix(col, light, front * gauss((x - 40) / 25, (y - 31 - 0.18 * (x - 40)) / 11))
    col = mix(col, white, front * 0.98 * gauss((x - 35) / 15, (y - 30 - 0.24 * (x - 35)) / 7.5))
    col = mix(col, dark, front * 0.3 * gauss((x - 40) / 32, (y - 15) / 10))
  }
  const eyes = cat ? 36 : 40,
    dx = x - eyes,
    dy = y - 7 - 0.15 * dx
  col = mix(col, light, front * gauss(dx / 24, (dy - (cat ? 14 : -11)) / 7) * 0.89)
  col = mix(col, [55, 26, 14], front * 0.97 * gauss(dx / (cat ? 17 : 16), dy / (cat ? 13 : 10)))
  col = mix(col, [92, 47, 30], front * 0.94 * gauss((dx - 16) / 10, (dy - 4) / 2.4))
  col = mix(col, light, front * 0.63 * gauss(x / 17, (y - 1) / 18))
  const b =
    front *
    (cat ? 8 - abs(x) * 0.96 + smooth((x - 48) / 40) * 38 : -2 - abs(x) * 0.68 + smooth((x - 38) / 52) * 38)
  const mask = smooth((b - y + 6) / 12) * smooth((cos(a) + 0.25) / 0.76)
  col = mix(col, white, mask)
  if (cat) col = mix(col, [255, 221, 202], 0.35 * gauss((x - 44) / 17, (y + 25) / 9) * front)
  const shadows = front * (0.17 * gauss(x / 32, (y + 38) / 13) + 0.17 * gauss(x / 22, (y + 16) / 7))
  return col.map((v) => v * (1 - shadows))
}
for (let j = 0; j < H; j++) {
  for (let i = 0; i < W; i++) {
    const a = 2 * PI * (i / W - 0.5),
      y = 92 - (j % band) * 0.5
    // Bend the grain out around the eyes and over the cheeks.
    const x = sin(a) * 95
    const turn = sin(a * 1.5) * 0.28 + sin(a * 3) * 0.24
    const along = j + 14 * cos(a * 2) + 12 * gauss((abs(x) - 36) / 24, y / 18)
    const cross = i + turn * y + 8 * gauss((abs(x) - 35) / 25, (y - 9) / 13) + noise(i / 23, j / 33) * 3
    const fibre = noise(cross, along * 0.16) + 0.46 * noise(cross * 0.51, along * 0.089)
    const fleck = noise(i * 0.89, j * 0.71)
    const col = j < band * 2 ? head(j >= band, a + 0.024 * fibre, y + 3 * fibre + fleck) : [246, 246, 246]
    const gain = 1 + fibre * 0.21 + fleck * 0.09 + noise(i / 29, j / 16) * 0.087
    for (let k = 0; k < 3; k++) rgb[(j * W + i) * 3 + k] = min(255, Math.round(col[k] * gain))
  }
}
const temp = mkdtempSync(tmpdir() + '/ore-coats-'),
  file = temp + '/pelt.raw'
writeFileSync(file, rgb)
try {
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-s',
    W + 'x' + H,
    '-i',
    file,
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-q:v',
    '82',
    '-compression_level',
    '6',
    fileURLToPath(new URL('../../ore-sushi/coats.webp', import.meta.url)),
  ])
} finally {
  unlinkSync(file)
  rmdirSync(temp)
}
