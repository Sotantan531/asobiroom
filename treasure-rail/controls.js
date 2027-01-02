import { CENTER } from './choices.mjs'
const $ = (id) => document.getElementById(id)
export function bindControls(api) {
  const { start, ui, room, data, save, view, select, skip, pause, home, close, rank, retry } = api
  const dialog = $('overlay')
  let touch = null
  const controller = new AbortController(),
    signal = controller.signal
  const on = (el, name, fn) => el.addEventListener(name, fn, { signal })
  const prefs = { motion: 'reduced', comfort: 'comfort', blur: 'blur', vibration: 'vibration' }
  function sync() {
    if (room.clock.paused) touch = null
    const { muted } = room.levels
    $('muteSetting').checked = muted
    $('mute')
      .querySelector('use')
      .setAttribute('href', muted ? '#silent' : '#sound')
    $('mute').setAttribute('aria-label', muted ? '音を出す' : '消音')
    for (const k of ['music', 'effects']) $(k).value = room.levels[k]
    for (const [id, k] of Object.entries(prefs)) $(id).checked = data[k]
    $('quality').value = data.qualityMax ? '2.5' : data.quality || 0
    $('fullscreen').hidden = !document.fullscreenEnabled
    $('fullscreen').textContent = document.fullscreenElement ? '全画面を終了' : '全画面表示'
  }
  on(document, 'fullscreenchange', sync)
  $('fullscreen').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      $('fullscreen').hidden = true
    }
  }
  $('start').onclick = () => start()
  for (const el of document.querySelectorAll('[name="mode"]')) {
    el.onchange = () => {
      if (el.checked) api.setMode(el.value === 'three')
    }
  }
  $('wake').onclick = api.wake
  $('retry').onclick = retry
  $('skip').onclick = skip
  $('help').onclick = () => ui.open('guide')
  $('practice').onclick = $('review').onclick = () => ui.open('training')
  $('settingsBtn').onclick = () => {
    sync()
    ui.open('settings')
  }
  $('pause').onclick = pause
  $('mute').onclick = $('muteSetting').onchange = () => {
    room.setVolume('muted', !room.levels.muted)
    sync()
  }
  for (const k of ['music', 'effects'])
    $(k).oninput = (e) => {
      room.setVolume(k, +e.target.value)
      room.setVolume('muted', false)
      sync()
    }
  for (const [id, k] of Object.entries(prefs))
    $(id).onchange = (e) => {
      data[k] = e.target.checked
      save()
    }
  $('quality').onchange = (e) => {
    const value = +e.target.value
    data.qualityMax = value === 2.5
    data.quality = Math.min(2, value)
    view.quality(value)
    save()
  }
  for (const el of document.querySelectorAll('[data-stage]'))
    el.onclick = () => start(+el.dataset.stage, true, false, el.hasAttribute('data-ice'))
  for (const [key, fn] of Object.entries({ ranks: rank, home, close }))
    for (const el of document.querySelectorAll('[data-' + key + ']')) el.onclick = fn
  dialog.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  on(window, 'storage', sync)
  on(document, 'pointerdown', (e) => {
    if (!e.target.closest('#wake')) api.unlock()
  })
  function answer(side, event) {
    // A key or click can commit while a finger is still down. Do not let the
    // corresponding release submit another answer, even across questions.
    touch = null
    if (api.answering()) select(side, event)
  }
  on(window, 'keydown', (e) => {
    if (e.repeat || e.metaKey || e.altKey || e.ctrlKey || e.isComposing) return
    if (
      !$('wake').hidden &&
      !dialog.open &&
      (e.target === document.body || e.target === $('wake')) &&
      ['Enter', 'Space'].includes(e.code)
    ) {
      e.preventDefault()
      api.wake()
      return
    }
    api.unlock()
    if (dialog.open) return
    if (e.code === 'Escape') {
      e.preventDefault()
      pause()
      return
    }
    if (!api.answering()) return
    const middle = api.triple()
    const side = {
      ArrowRight: 1,
      KeyD: 1,
      ArrowLeft: -1,
      KeyA: -1,
      Digit1: -1,
      Digit2: middle ? CENTER : 1,
      Numpad1: -1,
      Numpad2: middle ? CENTER : 1,
      ...(middle && { ArrowUp: CENTER, KeyW: CENTER, Digit3: 1, Numpad3: 1 }),
    }[e.code]
    if (side) {
      e.preventDefault()
      answer(side, e)
    }
  })
  // Pointer-up owns direct touch/pen answers, including a drag across a button.
  // Suppress the subsequent compatibility click but preserve keyboard activation.
  on($('app'), 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !e.isPrimary || !api.answering() || e.target.closest('#pause,#skip'))
      return
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY }
    $('app').setPointerCapture(e.pointerId)
  })
  on($('app'), 'pointercancel', () => {
    touch = null
  })
  on($('app'), 'pointerup', (e) => {
    if (touch?.id !== e.pointerId) return
    const dx = e.clientX - touch.x,
      dy = e.clientY - touch.y
    touch = null
    if (Math.abs(dy) > 48 && Math.abs(dy) > Math.abs(dx)) {
      if (api.triple() && dy < 0) answer(CENTER, e)
      return
    }
    if (Math.abs(dx) > 32) return answer(dx > 0 ? 1 : -1, e)
    if (api.triple()) {
      // Use the actual centres: portrait, a wide phone and a safe-area
      // inset all give different margins around the outside cards.
      const middle = $('middle').getBoundingClientRect()
      const left = $('left').getBoundingClientRect()
      const right = $('right').getBoundingClientRect()
      const a = (left.right + middle.left) / 2,
        b = (middle.right + right.left) / 2
      answer(e.clientX < a ? -1 : e.clientX > b ? 1 : CENTER, e)
    } else answer(e.clientX > innerWidth / 2 ? 1 : -1, e)
  })
  for (const [el, side] of [
    [$('left'), -1],
    [$('middle'), CENTER],
    [$('right'), 1],
  ])
    el.onclick = (e) => {
      if (!e.detail || !e.pointerType || e.pointerType === 'mouse') answer(side, e)
    }
  // On the title, resume automatically on focus. In a run the pause menu
  // continues to own the resume gesture and the five-second clock.
  let heldTitle = false
  function away() {
    if (api.isHome()) {
      if (!room.clock.paused) heldTitle = room.pause()
    } else pause()
  }
  function back() {
    if (heldTitle && !document.hidden) {
      heldTitle = false
      room.resume()
    }
  }
  on(document, 'visibilitychange', () => (document.hidden ? away() : back()))
  on(window, 'blur', away)
  on(window, 'focus', back)
  on($('world'), 'webglcontextlost', (e) => {
    e.preventDefault()
    pause()
  })
  on($('world'), 'webglcontextrestored', api.redraw)
  on(window, 'resize', api.redraw)
  on(window, 'pagehide', (e) => {
    if (e.persisted) pause()
    else {
      controller.abort()
      api.dispose()
    }
  })
  sync()
  return { sync }
}
