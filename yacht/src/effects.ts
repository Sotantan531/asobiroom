import type { Studio } from './studio.ts'
import { el, clock, prefs, button } from './common.ts'
import { roles } from './sheet.ts'
import * as sound from './audio.ts'
export const sleep = (ms: number) => new Promise<void>((r) => clock.setTimeout(r, ms))
function groups(dice: number[], i: number) {
  const count = dice.map((d) => dice.filter((n) => d === n).length)
  let ids = [0, 1, 2, 3, 4],
    pair: number[] = []
  if (i < 6) ids = ids.filter((j) => dice[j] === i + 1)
  if (i === 7) ids = ids.filter((j) => count[j] >= 4)
  if (i === 8) {
    pair = ids.filter((j) => count[j] === 2)
    ids = ids.filter((j) => count[j] !== 2)
  }
  if (i === 9 || i === 10) {
    const start = [1, 2, 3].find((a) => [0, 1, 2, 3].every((n) => dice.includes(n + a))) ?? 1
    ids = ids.slice(0, i === 10 ? 5 : 4).map((n) => dice.indexOf(n + start))
  }
  return { ids, pair }
}
export function focus(s: Studio, dice: number[], i: number) {
  const { ids, pair } = groups(dice, i)
  s.highlight(ids, 0xffbb36, pair)
}
export class Effects {
  private stop?: () => void
  clear() {
    this.stop?.()
  }
  play(
    studio: Studio,
    dice: number[],
    i: number,
    pts: number,
    bonus: boolean,
    speed: number,
    preview = false,
  ) {
    this.clear()
    const yacht = preview && i === 11,
      special = i >= 7 && !!pts
    const duration = prefs.reduced ? 240 : yacht ? 2460 : bonus ? 1240 : special ? 890 : 410
    if (speed > 4) return Promise.resolve()
    const started = clock.performance.now(),
      { ids, pair } = groups(dice, i)
    const canvas = el<HTMLCanvasElement>('spark'),
      c = canvas.getContext('2d')!
    const award = el('award')
    award.className = yacht ? 'hero' : ''
    award.innerHTML = yacht
      ? 'YACHT!<small>ヨット　50点を選べます</small>'
      : bonus
        ? 'BONUS +35'
        : (special ? roles[i] + ' ' : '') + '+' + pts
    const skip = button('skip')
    skip.hidden = duration < 800
    const colors = ['#ffe393', '#c59542', '#fff8cd', '#f7bc44']
    const bits = Array.from({ length: yacht ? 95 : 33 }, (_, j) => ({
      x: Math.random() - 0.5,
      y: Math.random(),
      spin: Math.random() * 18 + 3,
      color: colors[j % 4],
    }))
    let played = false,
      raf = 0
    return new Promise<void>((resolve) => {
      const finish = (this.stop = () => {
        this.stop = undefined
        clock.cancelAnimationFrame(raf)
        skip.hidden = true
        award.innerHTML = ''
        c.resetTransform()
        c.clearRect(0, 0, canvas.width, canvas.height)
        studio.focus(0)
        studio.highlight([])
        resolve()
      })
      skip.onclick = finish
      const frame = () => {
        const t = ((clock.performance.now() - started) * speed) / duration
        if (t >= 1) return finish()
        if (!played && (!yacht || t > 0.53 || prefs.reduced)) {
          played = true
          if (yacht || bonus || i !== 11) sound.success(pts ? (bonus ? 10 : i) : 0)
          else sound.settle()
        }
        const fade = Math.min(1, (1 - t) * 5)
        const pop = yacht && !prefs.reduced ? Math.max(0, (t - 0.37) * 10) : 1
        award.style.opacity = String(Math.min(fade, pop))
        award.style.transform =
          'scale(' + (pop < 1 ? 0.75 + 0.3 * pop : 1 + Math.sin(Math.max(0, 2 - pop) * Math.PI) * 0.05) + ')'
        const sequence = yacht || i === 9 || i === 10
        if (pts)
          studio.highlight(
            ids.slice(0, sequence ? Math.max(0, Math.ceil((t - (yacht ? 0.07 : 0)) * 12)) : 5),
            0xffbf49,
            t > 0.18 ? pair : [],
          )
        if (!prefs.reduced && (yacht || i === 10)) studio.focus(Math.min(1, t * 4, fade) * (yacht ? 1 : 0.32))
        if ((bonus || special) && !prefs.reduced) {
          const w = canvas.clientWidth,
            h = canvas.clientHeight
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w
            canvas.height = h
          }
          c.resetTransform()
          c.clearRect(0, 0, w, h)
          c.shadowBlur = 0
          const p = studio.points()
          c.globalAlpha = fade
          if ((i === 9 || i === 10) && pts) {
            c.beginPath()
            c.lineWidth = 2
            c.shadowBlur = 7
            c.shadowColor = c.strokeStyle = '#ffe281'
            for (let n = 0; n < Math.min(ids.length, t * 12); n++) {
              const q = p[ids[n]]
              if (q) c.lineTo(q.x, q.y)
            }
            c.stroke()
          }
          const u = yacht ? (t - 0.28) / 0.72 : t
          if (u > 0) {
            c.translate(w / 2, h / 2)
            if (yacht) {
              const r = Math.max(1, u * w * 0.88),
                g = c.createRadialGradient(0, 0, 0, 0, 0, r)
              g.addColorStop(0, '#ffe47c77')
              g.addColorStop(1, '#ffb11e00')
              c.fillStyle = g
              c.fillRect(-w / 2, -h / 2, w, h)
              c.strokeStyle = '#ffe290aa'
              c.lineWidth = 2
              c.beginPath()
              c.arc(0, 0, r * 0.77, 0, 2 * Math.PI)
              c.stroke()
            }
            for (const b of bits) {
              c.save()
              c.fillStyle = b.color
              c.translate(w * b.x * u * 1.55, h * (u * u - u * (0.54 + 1.13 * b.y)))
              c.rotate(b.spin * u)
              c.fillRect(0, 0, (yacht ? 6 : 3) * Math.cos(b.spin * u), yacht ? 10 : 4)
              c.restore()
            }
          }
        }
        raf = clock.requestAnimationFrame(frame)
      }
      frame()
    })
  }
}
