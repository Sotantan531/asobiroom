import type { Studio } from './studio.ts'
import { button, el, clock } from './common.ts'
import { leather, impact } from './audio.ts'
export function controls(
  studio: Studio,
  canRoll: () => boolean,
  roll: (strength: number) => void,
  hold: (i: number) => void,
) {
  const btn = button('roll')
  let ox = 0,
    oy = 0,
    id = -1,
    x = 0,
    y = 0,
    start = 0,
    distance = 0,
    timer = 0,
    shake = false
  const strength = () => Math.min(1, 0.37 + (clock.performance.now() - start) / 1800 + distance / 1050)
  function cancel(released = false) {
    if (id < 0) return
    id = -1
    shake = false
    clock.clearInterval(timer)
    if (!released) studio.shake(null)
    btn.classList.remove('charge')
  }
  function begin(e: PointerEvent) {
    if (id !== -1 || !e.isPrimary || e.button !== 0 || clock.paused) return
    const onBoard = e.currentTarget !== btn
    if (onBoard) {
      const die = studio.pick(e.clientX, e.clientY)
      if (die !== -1) {
        hold(die)
        return
      }
      if (!studio.cupHit(e.clientX, e.clientY)) return
    }
    if (!canRoll()) return
    id = e.pointerId
    ox = x = e.clientX
    oy = y = e.clientY
    start = clock.performance.now()
    distance = 0
    ;(e.currentTarget as Element).setPointerCapture(id)
    timer = clock.setInterval(() => {
      if (!canRoll()) {
        cancel()
        return
      }
      if (clock.performance.now() - start > 150 || distance > 9) {
        if (!shake) {
          shake = true
          btn.classList.add('charge')
          leather()
        }
        studio.shake(strength(), x - ox, y - oy)
        impact({ kind: 'cup', speed: 0.65 + Math.random(), x: 0, time: 0 })
      }
    }, 78)
  }
  for (const node of [btn, el('board')]) {
    node.onpointerdown = begin
    node.onpointermove = (e) => {
      if (id !== e.pointerId) return
      distance += Math.min(90, Math.hypot(e.clientX - x, e.clientY - y))
      x = e.clientX
      y = e.clientY
    }
    node.onpointerup = (e) => {
      if (e.pointerId !== id) return
      const power = shake ? strength() : 0.5
      cancel(canRoll())
      if (canRoll()) roll(power)
    }
    node.onlostpointercapture = node.onpointercancel = (e) => {
      if (id === e.pointerId) cancel()
    }
    node.oncontextmenu = (e) => e.preventDefault()
  }
  btn.onclick = (e) => {
    if (e.detail === 0 && canRoll()) roll(0.5)
  }
  for (const evt of ['asobi:menuopen', 'visibilitychange']) document.addEventListener(evt, () => cancel())
  addEventListener('blur', () => cancel())
  addEventListener('keydown', (e) => {
    if (e.repeat || clock.paused || el('dialog').hasAttribute('open') || e.target instanceof HTMLInputElement)
      return
    if (/^[1-5]$/.test(e.key)) hold(+e.key - 1)
    if (e.key === ' ' && !(e.target instanceof HTMLButtonElement) && canRoll()) {
      e.preventDefault()
      roll(0.5)
    }
  })
}
