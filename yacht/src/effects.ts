import type { Studio } from './studio.ts'
import { el, clock, prefs, button } from './common.ts'
import { roles } from './sheet.ts'
import { effectTime } from './playback.ts'
import * as sound from './audio.ts'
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
  // The game loop calls this immediately before painting the 3D scene.
  // Spark paths, highlights and Web Audio accents share the same beat.
  advance?: () => void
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
    count?: (progress: number) => void,
    final = false,
  ) {
    this.clear()
    const yacht = preview && i === 11,
      special = i >= 7 && i < 11 && !!pts
    const short = prefs.reduced
    const duration = effectTime(i, pts, bonus, yacht, short)
    if (speed > 4) return Promise.resolve()
    let started = clock.performance.now()
    const particles = !short && (yacht || special || bonus)
    const sequence = !short && (yacht || i === 9 || i === 10)
    const { ids, pair } = groups(dice, i)
    const canvas = el<HTMLCanvasElement>('spark'),
      c = canvas.getContext('2d')
    const award = el('award')
    award.className = yacht ? 'hero' : special || bonus ? 'role' : 'number'
    award.innerHTML = yacht
      ? 'YACHT!<small>ヨット　50点を選べます</small>'
      : !pts
        ? ''
        : bonus
          ? 'BONUS +35'
          : (special ? roles[i] + ' ' : '') + '+' + pts
    const skip = button('skip')
    skip.hidden = short || duration / speed < 780
    const colors = ['#ffe393', '#c59542', '#fff8cd', '#f7bc44']
    const bits = Array.from({ length: particles ? (yacht ? 80 : 22) : 0 }, (_, j) => ({
      x: Math.random() - 0.5,
      y: Math.random(),
      spin: Math.random() * 18 + 3,
      color: colors[j % 4],
    }))
    let revealed = false,
      played = false,
      sounded = 0
    return new Promise<void>((resolve) => {
      const finish = (skipAudio = false) => {
        this.stop = undefined
        if (skipAudio) sound.endAward()
        skip.onclick = null
        this.advance = undefined
        skip.hidden = true
        award.innerHTML = ''
        if (particles && c) {
          c.resetTransform()
          c.clearRect(0, 0, canvas.width, canvas.height)
        }
        studio.focus(0)
        studio.highlight([])
        resolve()
      }
      this.stop = skip.onclick = () => finish(true)
      const frame = () => {
        const now = clock.performance.now()
        let t = ((now - started) * speed) / duration
        // When shader warmup stalls for a whole beat, preserve the reveal
        // instead of jumping straight to the tail or replaying lost cues.
        if (yacht && !short && !revealed && t >= 0.35) {
          revealed = true
          if (t > 0.62) {
            t = 0.48
            started = now - (duration * t) / speed
          }
        }
        count?.(Math.min(1, t))
        if (t >= 1) return finish()
        // Cue the fanfare on the same beat as the lettering. A confirmation
        // after the Yacht preview gets only the short score sound.
        if (!played && (!yacht || t >= 0.28 || short)) {
          played = true
          if (pts && (speed <= 2 || yacht) && !(final && speed > 1)) {
            sound.success(yacht ? 11 : i === 11 ? 0 : i, (duration * (1 - t)) / (1000 * speed))
          } else if (!pts && speed === 1) sound.click()
        }
        const fade = Math.min(1, (1 - t) * 4.25)
        const pop = yacht && !short ? Math.max(0, (t - 0.26) * 9) : 1
        award.style.opacity = String(Math.min(fade, pop))
        const scale = yacht
          ? pop < 1
            ? 0.8 + 0.24 * pop
            : 1 + 0.04 * Math.max(0, 2 - pop)
          : 1 + 0.05 * Math.max(0, 1 - 4 * t)
        award.style.transform = short
          ? 'none'
          : 'translateY(' + -t * (special || yacht ? 6 : 17) + 'px) scale(' + scale + ')'
        const lit = sequence
          ? Math.max(0, Math.min(ids.length, Math.ceil((t - (yacht ? 0.025 : 0)) * (yacht ? 18 : 8))))
          : 5
        if (pts && speed === 1 && !short && (sequence || i === 8 || bonus || i === 7)) {
          const beat = sequence ? lit : bonus ? Math.min(4, 1 + Math.floor(t * 6)) : t > 0.21 ? 2 : 1
          if (beat > sounded && beat > 1 && (!yacht || !played)) sound.accent(beat - 1)
          sounded = beat
        }
        if (pts) studio.highlight(ids.slice(0, lit), 0xffbf49, t > 0.21 || short ? pair : [])
        if (!short && (yacht || (pts && i === 10)))
          studio.focus(Math.min(1, t * 4, fade) * (yacht ? 1 : 0.32))
        if (particles && c) {
          const w = canvas.clientWidth,
            h = canvas.clientHeight
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w
            canvas.height = h
          }
          c.resetTransform()
          c.clearRect(0, 0, w, h)
          c.shadowBlur = 0

          c.globalAlpha = fade
          if ((i === 9 || i === 10) && pts) {
            const p = studio.points()
            c.beginPath()
            c.lineWidth = 2
            c.shadowBlur = 7
            c.shadowColor = c.strokeStyle = '#ffe281'
            for (let n = 0; n < lit; n++) {
              const q = p[ids[n]]
              if (q) c.lineTo(q.x, q.y)
            }
            c.stroke()
          }
          const u = yacht ? (t - 0.24) / 0.76 : t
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
      }
      this.advance = frame
      frame()
      studio.invalidate?.()
    })
  }
}
