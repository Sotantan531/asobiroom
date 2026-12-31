import type { Studio } from './studio.ts'
import { button, el, clock } from './common.ts'
import { leather, impact } from './audio.ts'

// A hold reaches maximum strength after ~1.14 s. Bound the preview even on
// devices that swallow both release events (e.g. a native long-press callout).
const autoThrow = 2000

export function controls(
  studio: Studio,
  canRoll: () => boolean,
  firstRoll: () => boolean,
  roll: (strength: number) => void,
  hold: (i: number) => void,
) {
  const btn = button('roll')
  const hint = el('hint')
  let pointer: number | undefined,
    touch: number | undefined,
    source: Element | null = null,
    ox = 0,
    oy = 0,
    x = 0,
    y = 0,
    start = 0,
    distance = 0,
    timer = 0,
    limit = 0,
    releaseFrame = 0,
    shake = false,
    label = '',
    tip = ''
  const strength = () => Math.min(1, 0.37 + (clock.performance.now() - start) / 1800 + distance / 1050)
  function finish(release: boolean) {
    if (pointer === undefined) return
    // Clear ownership before disabling the button. Some browsers dispatch
    // lostpointercapture synchronously and touchend follows pointerup.
    pointer = touch = undefined
    source = null
    clock.clearInterval(timer)
    clock.clearTimeout(limit)
    clock.cancelAnimationFrame(releaseFrame)
    const submit = release && canRoll() && !document.hidden
    const power = shake ? strength() : 0.5
    if (shake) {
      shake = false
      btn.classList.remove('charge')
      if (btn.textContent === '離すと投球') btn.textContent = label
      if (hint.textContent === '約2秒で自動投球') hint.textContent = tip
      if (submit) studio.releaseCup()
      else studio.shake(null)
    }
    if (submit) roll(power)
  }
  const cancel = () => finish(false)
  function begin(e: PointerEvent) {
    if (pointer !== undefined || !e.isPrimary || e.button !== 0 || clock.paused) return
    if (e.currentTarget !== btn) {
      const die = studio.pick(e.clientX, e.clientY)
      if (die !== -1 && !firstRoll()) return hold(die)
      if (die === -1 && !studio.cupHit(e.clientX, e.clientY)) return
    }
    if (!canRoll()) return
    pointer = e.pointerId
    const target = e.currentTarget as Element
    source = e.pointerType === 'touch' ? target : null
    ox = x = e.clientX
    oy = y = e.clientY
    start = clock.performance.now()
    distance = 0
    try {
      target.setPointerCapture(pointer)
    } catch {
      // Window capture-phase listeners below also handle a release off-target.
    }
    limit = clock.setTimeout(() => {
      if (!source) return finish(true)
      // A busy renderer can deliver an already queued touchcancel after
      // the timer. Give input one paint cycle before committing a missing
      // release. Bound the wait even if the display stops producing frames.
      limit = clock.setTimeout(() => finish(true), 350)
      releaseFrame = clock.requestAnimationFrame(() => {
        clock.clearTimeout(limit)
        limit = clock.setTimeout(() => finish(true), 0)
      })
    }, autoThrow)
    timer = clock.setInterval(() => {
      if (!canRoll()) return cancel()
      if (clock.performance.now() - start > 150 || distance > 9) {
        if (!shake) {
          shake = true
          label = btn.textContent ?? ''
          tip = hint.textContent ?? ''
          btn.classList.add('charge')
          btn.textContent = '離すと投球'
          hint.textContent = '約2秒で自動投球'
          leather()
        }
        studio.shake(strength(), x - ox, y - oy)
        impact({ kind: 'cup', speed: 0.65 + Math.random(), x: 0, time: 0 })
      }
    }, 78)
  }
  for (const node of [btn, el('board')]) {
    node.onpointerdown = begin
    node.oncontextmenu = (e) => e.preventDefault()
    // Pointer IDs and Touch identifiers are different namespaces. Only
    // the finger that started this gesture may complete or cancel it.
    node.addEventListener(
      'touchstart',
      (e) => {
        if (source === node && touch === undefined && e.touches.length === 1)
          touch = e.changedTouches[0]?.identifier
      },
      { passive: true },
    )
  }
  addEventListener(
    'pointermove',
    (e) => {
      if (pointer !== e.pointerId) return
      distance += Math.min(90, Math.hypot(e.clientX - x, e.clientY - y))
      x = e.clientX
      y = e.clientY
    },
    true,
  )
  addEventListener(
    'pointerup',
    (e) => {
      if (pointer === e.pointerId) finish(true)
    },
    true,
  )
  addEventListener(
    'pointercancel',
    (e) => {
      if (pointer === e.pointerId) cancel()
    },
    true,
  )
  addEventListener(
    'lostpointercapture',
    (e) => {
      if (pointer === e.pointerId && e.pointerType !== 'touch') cancel()
    },
    true,
  )
  for (const type of ['touchend', 'touchcancel'] as const) {
    addEventListener(
      type,
      (e) => {
        if (pointer === undefined || touch === undefined) return
        if (Array.from(e.changedTouches).some((t) => t.identifier === touch)) finish(type === 'touchend')
      },
      { passive: true, capture: true },
    )
  }
  btn.onclick = (e) => {
    if (e.detail === 0 && pointer === undefined && canRoll()) roll(0.5)
  }
  for (const evt of ['asobi:menuopen', 'asobi:pause', 'visibilitychange'])
    document.addEventListener(evt, cancel)
  addEventListener('blur', cancel)
  addEventListener('pagehide', cancel)
  addEventListener('keydown', (e) => {
    if (
      pointer !== undefined ||
      e.repeat ||
      clock.paused ||
      el('dialog').hasAttribute('open') ||
      e.target instanceof HTMLInputElement
    )
      return
    if (/^[1-5]$/.test(e.key)) hold(+e.key - 1)
    if (e.key === ' ' && !(e.target instanceof HTMLButtonElement) && canRoll()) {
      e.preventDefault()
      roll(0.5)
    }
  })
  return cancel
}
