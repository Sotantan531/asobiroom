// Transparent overlay for peripheral motion streaks, fracture flash and smoke.
export function overlay(stage) {
  const layer = document.createElement('canvas')
  layer.className = 'effects'
  stage.insertBefore(layer, stage.querySelector('#edges'))
  const ctx = layer.getContext('2d')
  const fragments = Array.from({ length: 88 }, (_, i) => [Math.random(), i * 2.39996, Math.random()])
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  glow.addColorStop(0, '#fff')
  glow.addColorStop(0.2, '#ffffb7dd')
  glow.addColorStop(0.45, '#ff8b1a99')
  glow.addColorStop(1, '#fe341100')
  function flare(x, y, r) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(r, r)
    ctx.fillStyle = glow
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  return function draw(t, phase, a, boss, target, miss, course) {
    const w = stage.clientWidth,
      h = stage.clientHeight
    if (layer.width !== w || layer.height !== h) {
      layer.width = w
      layer.height = h
    }
    ctx.clearRect(0, 0, w, h)
    const win = phase === 'win',
      hit = phase === 'hit',
      warp = win && (!boss || a > 2.6),
      f = boss && win && a > 2.6 ? a - 2.6 : a
    ctx.save()
    ctx.translate(w * 0.5, h * 0.5)
    ctx.globalCompositeOperation = 'lighter'
    for (const [s, angle, k] of fragments) {
      const r = (s + t * (warp ? 2 : 0.7)) % 1
      const x = Math.cos(angle) * w * 0.5,
        y = Math.sin(angle) * h * 0.5
      const inner = 0.72 + r * 0.45
      ctx.lineWidth = k * 1.65 + 0.15
      ctx.globalAlpha = (warp ? 0.65 : 0.35) * r
      ctx.strokeStyle = course === 1 && warp ? '#ffe988' : '#90eaff'
      ctx.beginPath()
      ctx.moveTo(x * inner, y * inner)
      ctx.lineTo(x * (inner + r * 0.26), y * (inner + r * 0.26))
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    if (boss && win && a > 0.25 && a < 2.6) flare(0, h * 0.29, Math.min(0.33, (a - 0.25) * 0.38) * h)
    ctx.translate(0, h * (hit ? 0.31 : boss && a > 2.6 && win ? -0.18 : target - 0.5))
    if (win && a < 0.15) {
      ctx.strokeStyle = '#fffedb'
      ctx.lineWidth = 2
      for (let j = 0; j < 14; j++) {
        ctx.rotate(2.4)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        for (let k = 1; k < 7; k++) ctx.lineTo(h * a * k * 0.27, Math.sin(j + k * 2) * h * 0.02)
        ctx.stroke()
      }
    }
    if (hit || win || miss < 0.3) {
      const m = hit || win ? f : miss
      if (m < 0.55) flare(0, 0, (hit || win ? 0.52 : 0.21) * h * Math.sin((m / 0.55) * Math.PI))
      if (m < 1.2)
        for (const [s, angle, k] of fragments) {
          const x = Math.cos(angle) * s * w * m * 0.9,
            y = Math.sin(angle) * s * h * m * 0.65
          ctx.globalAlpha = 1 - m / 1.2
          if (k > 0.74 && m > 0.18 && (hit || (boss && win))) {
            ctx.globalCompositeOperation = 'source-over'
            ctx.fillStyle = 'rgba(42,32,57,.37)'
            ctx.beginPath()
            ctx.arc(x, y - h * m * 0.1, h * 0.15 * m * k, 0, 7)
            ctx.fill()
            ctx.globalCompositeOperation = 'lighter'
          } else flare(x, y, (4 + k * 18) * (1 - m * 0.74))
        }
    }
    ctx.restore()
  }
}
