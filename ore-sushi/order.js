import { dishes, riceTypes, plateTypes, handling, speed, clamp, mod } from './rules.js'
import { labels, prizes, nameOf, available, allowed, prizeFor, baseParts } from './prizes.js'

const groups = [dishes, riceTypes, plateTypes]
const attributes = ['速さ', '横移動', '切り返し', 'ジャンプ', '復帰力']
const $ = (id) => document.getElementById(id)
const paces = dishes.map((_, fish) => speed(1, fish))
const slowest = Math.min(...paces)
const spread = Math.max(...paces) - slowest
function ratings(look) {
  const [fish, rice, plate] = baseParts(look)
  const h = handling(fish, rice, plate)
  // Scale between the lightest and heaviest combinations in each class.
  return [
    (paces[fish] - slowest) / spread,
    (h.lateral - 0.76) / 0.8,
    ((h.response * 0.21) / dishes[fish][5] - 9) / 29,
    (h.launch ** 2 / (2 * h.gravity) - 0.13) / 0.195,
    (0.57 - h.slowdown) / 0.47,
  ].map((value) => Math.round(10 + 88 * clamp(value)))
}

export function artwork(el, prize) {
  el.style.backgroundPosition = (prize.tile * 100) / 6 + '% 0%'
}

export function customization(view, settings, { select, save, cancel, shelf }) {
  const tabs = [...$('parts').querySelectorAll('button')]
  const wheel = $('turntable')
  const preview = view.preview
  let draft = [],
    saved = [],
    active = 0,
    featured = null,
    drag = null
  const choices = dishes.map((_, i) => {
    const button = document.createElement('button')
    const label = document.createElement('span')
    const art = document.createElement('i')
    art.setAttribute('aria-hidden', 'true')
    button.append(art, label)
    button.onclick = () => {
      draft[active] = i
      update()
    }
    $('names').append(button)
    return { button, label, art }
  })
  const specials = prizes.map((prize) => {
    const button = document.createElement('button')
    const art = document.createElement('i')
    const label = document.createElement('span')
    const requirement = document.createElement('small')
    const lock = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const mark = document.createElementNS(lock.namespaceURI, 'use')
    mark.setAttribute('href', '#padlock')
    lock.append(mark)
    lock.setAttribute('aria-hidden', 'true')
    artwork(art, prize)
    art.setAttribute('aria-hidden', 'true')
    label.textContent = prize.short || prize.name
    button.append(art, label, requirement, lock)
    button.onclick = () => showcase(prize)
    $('cases').append(button)
    return { button, requirement, prize }
  })
  function showcase(prize) {
    featured = prize
    active = 3
    if (prize.lap <= shelf.best) draft[prize.group] = prize.id
    preview.part = prize.group
    preview.elevation = 0
    update()
  }
  const meters = attributes.map((name) => {
    const field = document.createElement('div')
    const track = document.createElement('div')
    const fill = document.createElement('i')
    const change = document.createElement('span')
    change.setAttribute('aria-hidden', 'true')
    track.setAttribute('role', 'meter')
    track.setAttribute('aria-label', name)
    track.setAttribute('aria-valuemin', '0')
    track.setAttribute('aria-valuemax', '100')
    track.append(fill)
    field.append(name, change, track)
    $('ratings').append(field)
    return { track, fill, change }
  })
  function update() {
    const look = draft.slice()
    const locked = featured && featured.lap > shelf.best
    if (locked) look[featured.group] = featured.id
    select(...look)
    const gallery = active === 3
    const part = featured?.group ?? (gallery ? 0 : active)
    const current = look[part]
    const group = groups[part]
    const label = gallery ? '限定品' : labels[active]
    const recipe = look.map(nameOf).join(' × ')
    $('recipe').textContent = recipe
    $('recipe').classList.toggle('compact', recipe.length > 19)
    wheel.setAttribute('aria-label', recipe + '。ドラッグで回転')
    $('prev').setAttribute('aria-label', '前の' + label)
    $('next').setAttribute('aria-label', '次の' + label)
    $('names').hidden = gallery
    $('cases').hidden = !gallery
    $('collection').setAttribute('aria-pressed', gallery)
    $('collection').querySelector('small').textContent =
      prizes.filter((p) => p.lap <= shelf.best).length + ' / ' + prizes.length
    $('high-water').querySelector('strong').textContent = shelf.best
    const value = prizeFor(part, current)
    $('flavor').textContent =
      gallery && !featured
        ? '気になる限定品をタップして見てみよう'
        : value
          ? (locked ? value.lap + '周で獲得' : '限定' + labels[part]) +
            '　' +
            group[value.base][0] +
            'と同じ性能'
          : group[current][1]
    $('decide').disabled = $('race').disabled = !!locked
    $('race').textContent = locked ? 'プレビュー中' : 'プレイ'
    $('standard').textContent = locked ? '元の一皿へ' : '初期に戻す'
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-pressed', i === active)
      const prize = prizeFor(i, draft[i])
      tab.querySelector('small').textContent = prize?.short || nameOf(draft[i], i)
      tab.classList.toggle('special', !!prize)
    })
    if (gallery) {
      specials.forEach(({ button, requirement, prize }) => {
        const held = draft[prize.group] === prize.id
        const unlocked = prize.lap <= shelf.best
        const text = unlocked ? (held ? '使用中' : '獲得済') : prize.lap + '周'
        requirement.textContent = text
        button.dataset.lock = String(!unlocked)
        button.classList.toggle('equipped', held)
        button.setAttribute('aria-pressed', featured === prize)
        button.setAttribute('aria-label', prize.name + '、' + text + (unlocked ? '' : 'で獲得、プレビュー'))
      })
    } else {
      $('names').setAttribute('aria-label', label)
      choices.forEach(({ button, label, art }, i) => {
        button.setAttribute('aria-pressed', i === current)
        label.textContent = group[i][0]
        art.style.backgroundPosition = i * 20 + '% ' + active * 50 + '%'
      })
    }
    const values = ratings(look)
    meters.forEach(({ track, fill, change }, i) => {
      const diff = values[i] - saved[i]
      change.textContent = diff > 0 ? '▲' : diff < 0 ? '▼' : ''
      change.className = diff > 0 ? 'gain' : diff < 0 ? 'loss' : ''
      track.setAttribute('aria-valuenow', values[i])
      track.setAttribute(
        'aria-valuetext',
        values[i] + (diff ? '、保存中より' + Math.abs(diff) + (diff > 0 ? '増' : '減') : '、保存中と同じ'),
      )
      track.style.setProperty('--before', saved[i] + '%')
      track.style.setProperty('--after', values[i] + '%')
      fill.style.width = values[i] + '%'
    })
  }
  function shift(direction) {
    if (active === 3) {
      const index = featured ? prizes.indexOf(featured) : direction > 0 ? -1 : 0
      return showcase(prizes[mod(index + direction, prizes.length)])
    }
    const list = available(shelf.best, active)
    draft[active] = list[mod(list.indexOf(draft[active]) + direction, list.length)]
    update()
  }
  function tab(i) {
    active = mod(i, groups.length + 1)
    // Opening the gallery never equips a prize or resets a custom build.
    featured = active === 3 ? prizes.find((p) => draft[p.group] === p.id) : null
    preview.part = featured?.group ?? (active === 3 ? 0 : active)
    preview.elevation = 0
    update()
  }
  tabs.forEach((button, i) => (button.onclick = () => tab(i)))
  $('collection').onclick = () => tab(3)
  $('prev').onclick = () => shift(-1)
  $('next').onclick = () => shift(1)
  $('cancel-order').onclick = cancel
  $('standard').onclick = () => {
    if (featured && featured.lap > shelf.best) return tab(3)
    draft = [0, 0, 0]
    preview.angle = preview.elevation = 0
    tab(featured?.group ?? (active === 3 ? 0 : active))
  }
  $('shuffle').onclick = () => {
    // Only randomize the dish. This never consumes the game route draw.
    const before = draft
    const options = groups.map((_, i) => available(shelf.best, i))
    draft = options.map((list) => list[Math.floor(Math.random() * list.length)])
    if (draft.every((part, i) => part === before[i])) draft[0] = mod(draft[0] + 1, groups[0].length)
    tab(featured?.group ?? active)
  }
  function commit(start) {
    if ((!featured || featured.lap <= shelf.best) && allowed(shelf.best, draft)) save(...draft, start)
  }
  $('decide').onclick = () => commit(false)
  $('race').onclick = () => commit(true)
  function size() {
    if ($('selection').hidden) return
    // The shared toolbar moves the entire drawing surface below the safe area.
    const { x, y, width, height } = wheel.getBoundingClientRect()
    const stage = $('stage').getBoundingClientRect()
    preview.rect = { x: x - stage.x, y: y - stage.y, width, height }
  }
  new ResizeObserver(size).observe(wheel)
  window.addEventListener('resize', size)
  wheel.onpointerdown = (e) => {
    if (!e.isPrimary) return
    wheel.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, start: preview.angle, tilt: preview.elevation }
  }
  wheel.onpointermove = (e) => {
    if (!e.isPrimary || !drag) return
    preview.angle = drag.start + (e.clientX - drag.x) * 0.021
    preview.elevation = clamp(drag.tilt + (e.clientY - drag.y) * 0.006, -0.35, 0.65)
  }
  wheel.onlostpointercapture = () => {
    drag = null
  }
  window.addEventListener('keydown', (e) => {
    if ($('selection').hidden || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') shift(-1)
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') shift(1)
    else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') tab(active + (e.code === 'ArrowUp' ? -1 : 1))
    else return
    e.preventDefault()
  })
  return (prize) => {
    shelf.refresh()
    draft = [settings.fish, settings.rice, settings.plate]
    saved = ratings(draft)
    preview.tilt = 0.48
    preview.angle = preview.lift = 0
    if (prize) showcase(prize)
    else tab(0)
    size()
  }
}
