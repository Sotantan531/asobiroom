// Camera-space lights are drawn separately from the physical 3D debris.
// Sprite profiles are rasterized once and reused for every burst.
const { PI, sin, cos } = Math
const clamp = (v) => Math.max(0, Math.min(1, v))
function sprite(middle, edge) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d'),
    grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'white')
  grad.addColorStop(0.11, middle)
  grad.addColorStop(0.32, edge + '95')
  grad.addColorStop(0.64, edge + '30')
  grad.addColorStop(1, edge + '00')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return c
}
export function overlay(stage) {
  const layer = document.createElement('canvas')
  layer.className = 'effects'
  stage.insertBefore(layer, stage.querySelector('#edges'))
  const g = layer.getContext('2d')
  const sparks = Array.from({ length: 96 }, (_, i) => [Math.random(), i * 2.39996, Math.random()])
  const gold = sprite('#fff8b8', '#ff8114'),
    blue = sprite('#befcff', '#059aff'),
    violet = sprite('#ffedff', '#953cff')
  function flare(image, x, y, r, aspect = 1) {
    g.drawImage(image, x - r, y - r * aspect, r * 2, r * 2 * aspect)
  }
  function ring(x, y, r, color, width = 1) {
    g.strokeStyle = color
    g.lineWidth = width
    g.beginPath()
    g.arc(x, y, r, 0, PI * 2)
    g.stroke()
  }
  function charge(image, h, y, f) {
    for (const [s, angle, k] of sparks) {
      const v = (s + f * 1.2) % 1,
        d = h * 0.48 * (1 - v) ** 2
      g.globalAlpha = clamp(2 * v)
      flare(image, d * cos(angle + f * 2), y + d * sin(angle + f * 2), 2 + k * 6)
    }
    g.globalAlpha = 1
    flare(image, 0, y, h * (0.095 + 0.18 * f))
    flare(image, 0, y, h * 0.48 * f, 0.05)
  }
  function finisher(image, a, h) {
    const start = h * 0.246,
      end = -h * 0.19
    if (a > 0.31 && a < 1.25) charge(image, h, start, (a - 0.31) / 0.94)
    if (a < 1.12 || a > 2.77) return
    const top = start + (end - start) * clamp((a - 1.12) * 9)
    const f = clamp((a - 1.12) * 6) * clamp((2.77 - a) * 5)
    g.globalAlpha = f
    const spread = h * (0.026 + 0.005 * cos(a * 43))
    const color = image === gold ? '#ff9404' : image === blue ? '#19deff' : '#a461ff'
    const beam = g.createLinearGradient(-spread * 4, 0, spread * 4, 0)
    for (const [p, c] of [
      [0, color + '00'],
      [0.34, color],
      [0.45, 'white'],
      [0.55, 'white'],
      [0.66, color],
      [1, color + '00'],
    ])
      beam.addColorStop(p, c)
    g.fillStyle = beam
    g.fillRect(-spread * 4, top, spread * 8, start - top)
    g.strokeStyle = '#ddffff'
    g.lineWidth = 1.8
    for (const sign of [-1, 1]) {
      g.beginPath()
      for (let j = 0; j <= 22; j++) {
        const x = sign * spread * (2 + 0.4 * sin(2.2 * j + a * 130) + sin(j * 0.54 - a * 15))
        g.lineTo(x, start + ((top - start) * j) / 22)
      }
      g.stroke()
    }
    flare(image, 0, start, h * 0.26)
    flare(image, 0, top, h * 0.4)
    flare(image, 0, top, h * 0.66, 0.11)
    for (let i = 0; i < 3; i++) {
      const wave = (i / 3 + 2 * a) % 1
      g.globalAlpha = f * (1 - wave)
      ring(0, top, wave * h * 0.36, color, 4)
    }
    g.globalAlpha = 1
  }
  function burst(h, age, damage, reflect) {
    const f = reflect ? age * 1.7 : age
    if (f < 0 || f > 1.4) return
    const size = h * (reflect ? 0.17 : damage ? 0.55 : 0.43)
    const flash = clamp(1 - f * 1.85)
    g.globalAlpha = flash
    flare(gold, 0, 0, size * (0.45 + sin(PI * flash)))
    flare(gold, 0, 0, size * 1.55, 0.085)
    if (f < 0.45) ring(0, 0, size * (0.12 + f * 2.7), '#fff7af', Math.max(1, 6 - 12 * f))
    for (const [s, angle, k] of sparks) {
      const v = clamp(f * (1.3 + s * 0.6))
      const d = size * (1 - (1 - v) ** 2) * (0.14 + k * 1.12)
      const x = d * cos(angle),
        y = d * sin(angle) + size * f * f * 0.44
      if (s > 0.71 && damage && f > 0.14) {
        g.globalCompositeOperation = 'source-over'
        g.globalAlpha = 0.46 * clamp((1.1 - f) * 2) * clamp((f - 0.14) * 3)
        g.fillStyle = '#281d32'
        g.beginPath()
        g.arc(x * 0.7, y * 0.5 - size * f * 0.3, size * (0.075 + k * f * 0.32), 0, 7)
        g.fill()
        g.globalCompositeOperation = 'lighter'
      }
      g.globalAlpha = 1 - v
      g.strokeStyle = k > 0.5 ? '#ff9c41' : '#fffceb'
      g.lineWidth = 0.5 + 1.5 * k
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + d * cos(angle) * 0.21, y + d * sin(angle) * 0.21)
      g.stroke()
      flare(gold, x, y, (3 + k * 16) * (1 - v * 0.6))
    }
    g.globalAlpha = 1
  }
  return function draw(t, phase, a, boss, target, miss, course, index) {
    const w = stage.clientWidth,
      h = stage.clientHeight
    if (layer.width !== w || layer.height !== h) {
      layer.width = w
      layer.height = h
    }
    g.clearRect(0, 0, w, h)
    const win = phase === 'win',
      hit = phase === 'hit',
      intro = phase === 'intro',
      warp = win && (!boss || a > 2.6)
    const source = [gold, blue, violet, blue][course]
    g.save()
    g.translate(w * 0.5, h * 0.5)
    g.globalCompositeOperation = 'lighter'
    for (const [s, angle, k] of sparks) {
      const r = (s + t * (warp ? 1.95 : 0.58)) % 1,
        x = cos(angle) * w * 0.5,
        y = sin(angle) * h * 0.5
      const v = (warp ? 0.34 : 0.76) + r * 0.53
      g.lineWidth = k * 1.65 + 0.15
      g.globalAlpha = (warp ? 0.68 : 0.38) * r
      g.strokeStyle = course === 1 && warp ? '#ffe988' : '#90eaff'
      g.beginPath()
      g.moveTo(x * v, y * v)
      g.lineTo(x * (v + r * 0.32), y * (v + r * 0.32))
      g.stroke()
    }
    g.globalAlpha = 1
    if (intro) {
      const chargeTime = a - (boss ? 2.78 : 0.88)
      if (chargeTime >= 0 && chargeTime < 0.75)
        charge(boss ? gold : source, h, h * (boss ? -0.166 : -0.05), chargeTime / 0.75)
      if (course === 1 && index % 3 === 0 && a < 1.24)
        for (let j = 0; j < 8; j++) {
          const p = (a + j * 0.125) % 1
          g.globalAlpha = (1 - a / 1.24) * p
          ring(0, 0, h * p * p, '#70f8ff', 4 * p)
          ring(0, 0, h * p * p * 0.95, '#fff7ac')
        }
    }
    if (win && boss) finisher(source, a, h)
    if (hit || win || miss < 0.45) {
      const final = win && boss && a >= 2.6
      g.translate(0, h * (hit ? 0.31 : final ? -0.185 : target - 0.5))
      const age = final ? a - 2.6 : hit ? a : win ? a - 0.12 : miss
      burst(h, age, hit || final, !win && !hit)
    }
    g.restore()
  }
}
