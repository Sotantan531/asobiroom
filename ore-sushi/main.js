import { Run, LENGTH, STEP, dishes, guestName, epithet, clamp, nextSeed, isPet } from './rules.js'
import { customization, artwork } from './order.js'
import { shareText } from './share.js'
import { baseParts, collection, recipeName, prizes, nextPrize, restoreOrder } from './prizes.js'
import { makeScene } from './scene.js'
import { sound } from './audio.js'
import { Highlights, bonusCue, signals, crowdCue, roundCue, soundCue, captureLine } from './highlights.js'
import { bosses, festivals } from './course.js'
import { read, write, begin, finish, board, profile, enabled, sharedRecords } from './records.js'

const room = window.AsobiRoom
const clock = room?.clock || window
const $ = (s) => document.querySelector(s),
  all = (s) => document.querySelectorAll(s)
const number = (n) => n.toLocaleString('ja-JP')
const key = 'ore-sushi-v1',
  prefs = key + '-prefs',
  bestKey = key + '-best'
const settings = {
  music: 0.55,
  fx: 0.82,
  quality: 'auto',
  mute: false,
  measure: false,
  publish: true,
  fish: 0,
  rice: 0,
  plate: 0,
  ...read(prefs, {}),
}
const shelf = collection(read, write)
restoreOrder(shelf.best, settings)
function newOrder(emit, seed = 0) {
  const costume = [settings.fish, settings.rice, settings.plate]
  const [base, rice, plate] = baseParts(costume)
  const game = new Run(base, emit, seed, false, rice, plate)
  game.costume = costume
  return game
}
if (!['auto', 'high', 'medium', 'low'].includes(settings.quality)) settings.quality = 'auto'
for (const k of ['music', 'fx']) settings[k] = Number.isFinite(settings[k]) ? clamp(settings[k]) : 0.55
const stored = read(bestKey, [])
const best = dishes.map((_, i) => (Number.isSafeInteger(stored[i]) && stored[i] > 0 ? stored[i] : 0))
const favKey = 'asobiroom.catalog.favorites.v1'
const canvas = $('#stage'),
  audio = sound(settings),
  view = makeScene(canvas, settings)
const keys = new Set(),
  touches = new Map()
let state = 'title',
  run = newOrder(),
  session = null,
  history = [],
  prev = 0,
  jump = false
let time = 0,
  last = 0,
  elapsed = 0,
  end = 0,
  record = false,
  initial = 0,
  fish = run.fish
const highlights = new Highlights()
let previousSeed = read(key + '-last-route', 0)
let introduce = true
let snapshot = null,
  rankRequest = 0
let measuredTime = 0,
  measuredFrames = 0,
  pressed = 0,
  newest = 0
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
function favorite() {
  const isFavorite = read(favKey, []).includes('ore-sushi')
  $('#favorite').setAttribute('aria-pressed', isFavorite)
  $('#favorite').textContent = isFavorite ? '♥' : '♡'
}
favorite()
$('#favorite').onclick = () => {
  const fav = new Set(read(favKey, []))
  if (fav.has('ore-sushi')) fav.delete('ore-sushi')
  else fav.add('ore-sushi')
  write(favKey, [...fav])
  favorite()
}
function clear() {
  keys.clear()
  touches.clear()
  jump = false
  pressed = newest = 0
  all('.down').forEach((el) => el.classList.remove('down'))
}
function focusGame() {
  // The shared controls trap keyboard events while a menu has focus.
  // Return focus as soon as the race is playable, even between frames.
  if (state === 'game' && !clock.paused && !$('dialog[open]')) canvas.focus({ preventScroll: true })
}
function show(mode) {
  clear()
  state = mode
  measuredTime = measuredFrames = 0
  $('#meter').hidden = true
  for (const s of all('section')) s.hidden = s.id !== mode
  if (mode === 'game') focusGame()
  last = clock.performance.now()
  elapsed = 0
}
let playing = false
function endPlay() {
  if (!playing) return
  playing = false
  window.asobiPlayer?.record('ore-sushi', run.caught && run.bosses ? 'clear' : 'end')
}
function home() {
  endPlay()
  for (const el of all('dialog[open]')) el.close()
  run = newOrder()
  fish = run.fish
  end = 0
  view.select(...run.costume)
  canvas.setAttribute('aria-label', '回転寿司のレーン')
  show('title')
  audio.quietCrowd()
}
for (const [i, [name]] of dishes.entries()) $('#board').add(new Option(name, i))
// Use a separate stationary dish for the picker so leaving it does not
// destroy a result (or its pending rank, poster and replay).
const displayRun = new Run()
function cancelOrder() {
  if (!run.caught) return home()
  fish = run.fish
  view.select(...(run.costume || [run.fish, run.rice, run.plate]))
  show('result')
  view.draw(run, time, 0.6, false, end)
  $('#total').textContent = number(run.score) + ' 点'
  $('#result').showModal()
}
const edit = customization(view, settings, {
  shelf,
  select(index, rice, plate) {
    fish = index
    view.select(fish, rice, plate)
  },
  save(index, rice, plate, start) {
    Object.assign(settings, { fish: index, rice, plate })
    write(prefs, settings)
    if (start) play()
    else home()
  },
  cancel: cancelOrder,
})
let earned = []
function openOrder(prize) {
  if (state === 'result') $('#result').close()
  show('selection')
  edit(prize)
}
$('#choose').onclick = $('#remix').onclick = () => openOrder()
function rewardLink() {
  const item = earned.at(-1) || nextPrize(shelf.best) || prizes.at(-1)
  const button = $('#reward')
  const fresh = !!earned.length
  button.classList.toggle('earned', fresh)
  artwork(button.querySelector('i'), item)
  button.querySelector('small').textContent = fresh
    ? '限定品を' + (earned.length > 1 ? earned.length + 'つ' : '') + '獲得！'
    : shelf.best >= item.lap
      ? '全7品を獲得！'
      : '最高' + shelf.best + '周　次は' + item.lap + '周で獲得'
  button.querySelector('strong').textContent = item.name
  button.onclick = () => openOrder(item)
}
function pop(text, selector = '#message') {
  const el = $(selector)
  for (const a of el.getAnimations()) a.cancel()
  el.textContent = text
  el.animate(
    [
      { opacity: 0, translate: '0 8px' },
      { opacity: 1, translate: '0 0', offset: 0.12 },
      { opacity: 1, offset: 0.7 },
      { opacity: 0, translate: '0 -14px' },
    ],
    { duration: 1050, fill: 'forwards' },
  )
}
// The live HUD has a persistent combo counter. The exported movie
// instead includes that number in the caption.
const bonus = bonusCue(false)
function onEvent(name, value) {
  if (name === 'warning' && value.pair && value.side === -1) return
  audio.play(soundCue(name, value), name === 'lap' ? value : run.combo)
  if (name === 'lap') {
    const item = shelf.complete(value)
    if (item) {
      earned.push(item)
      audio.play('unlock')
    }
    if (value === 1) pop('1周突破！ +500　手と赤い波に注目！', '#lesson')
    else {
      $('#bonus').classList.remove('perfect')
      pop(value + ' 周突破！ +500', '#bonus')
    }
  }
  if (name === 'bump') pop('皿に接触！ 減速')
  if (['close', 'avoid', 'pair', 'perfect'].includes(name)) {
    $('#bonus').classList.toggle('perfect', name === 'perfect')
    pop(bonus(run, name, value), '#bonus')
  }
}
function updateText(selector, value) {
  const el = $(selector)
  if (el.textContent !== String(value)) el.textContent = value
}
const headline = $('#headline')
const jewels = [...all('#attempts i')]
const celebration = $('#festive')
for (let i = 0; i < 20; i++) {
  const leaf = document.createElement('i')
  const side = i % 2 === 0 ? 1 : -1
  leaf.style.setProperty('--x', side * (22 + ((i * 13) % 25)) + 'vw')
  leaf.style.setProperty('--y', ((i * 17) % 23) - 4 + 'vh')
  leaf.style.setProperty('--spin', side * (80 + ((i * 123) % 420)) + 'deg')
  leaf.style.setProperty('--delay', (i % 4) * 35 + 'ms')
  celebration.append(leaf)
}
let previousCue = ''
function announce() {
  const cue = roundCue(run, earned.at(-1))
  const id = cue ? [run.laps, cue.kind, cue.slug, cue.text].join('/') : ''
  if (id !== previousCue) {
    previousCue = id
    headline.hidden = !cue
    const party = cue?.kind === 'triumph' || cue?.kind === 'prize'
    celebration.hidden = reduced || !party
    $('#game').classList.toggle('pursuit', cue?.kind === 'boss' || cue?.kind === 'triumph')
    if (cue) {
      headline.dataset.kind = cue.kind
      headline.dataset.slug = cue.slug || ''
      updateText('#headline b', cue.lead)
      updateText('#headline strong', cue.text)
      if (cue.prize) artwork($('#headline>i'), cue.prize)
      $('#attempts').hidden = !cue.beats
      if (!reduced)
        headline.animate(
          [
            { opacity: 0, scale: 0.86 },
            { opacity: 1, scale: 1.04, offset: 0.57 },
            { opacity: 1, scale: 1 },
          ],
          { duration: 220 },
        )
    }
  }
  if (cue?.beats) {
    for (const [i, jewel] of jewels.entries()) {
      jewel.hidden = i >= cue.beats
      jewel.classList.toggle('cleared', i < cue.cleared)
    }
    const label = cue.text + '　残り' + (cue.beats - cue.cleared) + '回'
    if (headline.getAttribute('aria-label') !== label) headline.setAttribute('aria-label', label)
  } else if (headline.hasAttribute('aria-label')) headline.removeAttribute('aria-label')
}
function hud() {
  const progress = run.distance / LENGTH - run.laps
  $('#game').classList.toggle('economical', view.economical())
  $('#game').classList.toggle('unguided', run.laps > 0)
  updateText('#score strong', number(run.score))
  updateText('#best b', number(Math.max(initial, run.score)))
  updateText('#lap b', run.laps + 1)
  announce()
  updateText('#gauge b', Math.ceil((1 - progress) * LENGTH))
  $('#gauge i').style.transform = 'scaleX(' + progress + ')'
  $('#gauge div').style.setProperty('--progress', progress * 100 + '%')
  $('#chain').hidden = run.combo < 2
  if (run.combo >= 2) updateText('#chain', run.combo + ' コンボ')
  $('#top').classList.toggle('large', Math.max(initial, run.score) > 99999)
  const { current: e, banner, following, red, closing, glint } = signals(run)
  const danger = red ? '。' + red + 'に赤い波' + (closing ? '、接近して二重' : '') : ''
  const label = '回転寿司のレーン' + danger + (glint ? '。奥の' + glint + 'に予兆' : '')
  if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label)
  const voice = crowdCue(run, e),
    reaction = $('#reaction')
  reaction.hidden = !voice
  if (voice) {
    updateText('#reaction', voice.text)
    reaction.classList.toggle('from-right', voice.side > 0)
    reaction.classList.toggle('surprise', !!voice.strong)
    reaction.style.opacity = voice.alpha
  }
  const flash = $('#flash')
  flash.hidden = !run.focus || reduced
  if (!flash.hidden) flash.style.opacity = Math.min(1, run.focus / 0.14)
  const alert = $('#alert')
  alert.hidden = !banner
  $('#hand-next').hidden = !following
  updateText('#hand-now', banner)
  updateText('#hand-next b', following)
  $('#game').classList.toggle('leap', !!banner && e.pair && closing)
  $('#left').classList.toggle('escape', !!banner && red === '右')
  $('#right').classList.toggle('escape', !!banner && red === '左')
  alert.classList.toggle('alien', !!banner && e.move === 'alien')
  alert.classList.toggle('urgent', !!banner && closing)
  alert.classList.toggle('prepare', !!banner && e.pair && !closing)
  if (banner) alert.style.setProperty('--until', clamp(run.eta(e) / e.warning))
  if (run.score > initial && !record) {
    record = true
    if (initial > 0) {
      pop('自己ベスト更新！')
      audio.play('best')
      $('#score').animate(
        [{ filter: 'brightness(1)' }, { filter: 'brightness(2.1)' }, { filter: 'brightness(1)' }],
        620,
      )
    }
  }
}
function play() {
  audio.quietCrowd()
  for (const el of all('dialog[open]')) el.close()
  show('game')
  previousSeed = nextSeed(previousSeed)
  write(key + '-last-route', previousSeed)
  run = newOrder(onEvent, previousSeed)
  fish = run.fish
  earned = []
  view.select(...run.costume)
  end = prev = 0
  history = []
  snapshot = null
  initial = Math.max(...best)
  record = false
  session = begin(fish, run.seed, run.rice, run.plate)
  for (const el of all('#message,#bonus,#lesson')) {
    el.textContent = ''
    for (const a of el.getAnimations()) a.cancel()
  }
  hud()
  audio.start()
  // Returning players may have learned to jump every hand on an older build.
  if (introduce) pop('片側は横へ、両側は跳べ！')
  introduce = false
  playing = true
  if (window.asobiActivity) window.asobiActivity.play('ore-sushi')
  else window.asobiPlayer?.record('ore-sushi', 'start')
}
function pause() {
  if (state !== 'game' || clock.paused) return
  clear()
  state = 'paused'
  const { number: n, boss, event, title } = run.round
  const goal = nextPrize(shelf.best)
  $('#situation').textContent = n + '周目　' + (boss ? bosses[boss] : festivals[event] || title)
  $('#goal').textContent = goal ? goal.lap + '周で「' + goal.name + '」獲得' : '限定品を全て獲得しました！'
  $('#paused').showModal()
  audio.suspend()
}
function resume() {
  if (state !== 'paused') return
  $('#paused').close()
  show('game')
  audio.start()
}
$('#start').onclick = $('#retry').onclick = play
$('#pause').onclick = pause
$('#resume').onclick = resume
$('#paused').oncancel = (e) => {
  e.preventDefault()
  resume()
}
$('#result').oncancel = (e) => {
  e.preventDefault()
  home()
}
all('[data-home]').forEach((b) => (b.onclick = home))
all('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()))
all('[data-open]').forEach(
  (b) =>
    (b.onclick = () => {
      const id = b.dataset.open
      $('#' + id).showModal()
      if (id === 'guide') $('#guide').scrollTop = 0
      if (id === 'ranking') {
        const unlocked = read(key + '-titles', [])
        $('#titles').textContent = unlocked.length ? unlocked.join('　／　') : 'まだ称号がありません'
        loadRanks()
      }
      if (id === 'settings') {
        $('#publish').checked = enabled()
        const shared = sharedRecords()
        $('#publish').disabled = !shared
        $('#participant').textContent = shared
          ? '表示名　' + profile().name
          : '共通プロフィールの記録公開はオフです'
      }
    }),
)
document.addEventListener('click', (e) => {
  if (e.target.closest('button') && state !== 'paused') {
    audio.start()
    audio.play('tap')
  }
})
for (const k of ['quality', 'music', 'fx', 'mute', 'publish', 'measure']) {
  const el = $('#' + k),
    field = el.type === 'checkbox' ? 'checked' : 'value'
  el[field] = settings[k]
  el.oninput = () => {
    settings[k] = el.type === 'range' ? Number(el.value) : el[field]
    write(prefs, settings)
    audio.apply()
    if (k === 'quality') view.resize()
  }
}
async function loadRanks() {
  const req = ++rankRequest,
    ol = $('#ranking ol'),
    index = Number($('#board').value)
  $('#pb').textContent = '自己ベスト　' + number(index === -1 ? Math.max(...best) : best[index]) + ' 点'
  ol.textContent = '集計中…'
  try {
    const { rows } = await board($('#period').value, index)
    if (req !== rankRequest) return
    ol.textContent = rows.length ? '' : 'まだ記録がありません'
    let rank = 1
    rows.forEach(({ score, name, fish }, i) => {
      if (i && score !== rows[i - 1].score) rank = i + 1
      const li = document.createElement('li')
      for (const [tag, value] of [
        ['b', rank],
        ['span', name],
        ['small', dishes[fish][0]],
        ['b', number(score)],
      ]) {
        const child = document.createElement(tag)
        child.textContent = value
        li.append(child)
      }
      ol.append(li)
    })
  } catch {
    if (req === rankRequest) ol.textContent = '通信できません。端末の記録は保持されています。'
  }
}
$('#period').onchange = $('#board').onchange = loadRanks

function caught() {
  const finished = run
  best[fish] = Math.max(best[fish], run.score)
  write(bestKey, best)
  endPlay()
  const titles = new Set(read(key + '-titles', []))
  titles.add(epithet(run))
  write(key + '-titles', [...titles])
  $('#dish').textContent = recipeName(run)
  rewardLink()
  $('#epithet').textContent = epithet(run)
  $('#last').textContent =
    '最後は' +
    guestName(run.caught) +
    (run.caught.move === 'cat' || run.caught.boss === 'tiger'
      ? 'の肉球に捕まりました。'
      : run.caught.move === 'dog'
        ? 'の「お手」に捕まりました。'
        : run.caught.person === 9 || run.caught.boss === 'chief'
          ? 'の研究サンプルに。'
          : 'においしくいただかれました。')
  let tip = ''
  if (run.caught.pair)
    tip = run.laps ? '両側の波が二重になったらジャンプ！' : '両側の手は「今だ！」でジャンプ！'
  else if (run.y > 0)
    tip = '片側の手は空中まで届くよ。' + (run.caught.side > 0 ? '左' : '右') + 'に逃げよう！'
  else if (run.caught.missed) tip = '2回目の手が引くまで反対側を長押し！'
  else if (run.laps) tip = '赤い波が出た側と反対へ逃げよう！'
  $('#tip').textContent = tip
  $('#tip').hidden = !tip
  const stats = $('#stats')
  stats.replaceChildren()
  for (const [field, value] of [
    [record ? '自己ベスト更新！' : '自己ベスト', number(Math.max(...best)) + ' 点'],
    ['全国順位', '集計中…'],
    ['享年', run.laps + ' 周'],
    ['走行距離', run.distance.toFixed(1) + ' m'],
    ['回避した手', run.avoids + ' 回'],
    ['最大コンボ', run.maxCombo],
    ...(run.bosses ? [['ボス突破', run.bosses + ' 回']] : []),
    ...(run.perfects ? [['超ギリギリ', run.perfects + ' 回']] : []),
  ]) {
    const dt = document.createElement('dt'),
      dd = document.createElement('dd')
    dt.textContent = field
    dd.textContent = value
    stats.append(dt, dd)
  }
  finish(session, run, history).then((rank) => {
    if (run !== finished) return
    $('#stats dd:nth-child(4)').textContent = rank
    if ($('#ranking').open && rank.endsWith('位')) loadRanks()
  })
  show('cinema')
  $('#cinema b').textContent = captureLine(run.caught, 0)
}
function results() {
  if (state !== 'cinema') return
  if (isPet(run.caught)) audio.quietCrowd()
  show('result')
  $('#result').showModal()
  audio.play('end')
  const finished = run,
    now = clock.performance.now()
  function count(t) {
    if (run !== finished || state !== 'result') return
    const k = reduced ? 1 : clamp((t - now) / 440)
    $('#total').textContent = number(Math.round(run.score * (1 - (1 - k) ** 3))) + ' 点'
    if (k < 1) clock.requestAnimationFrame(count)
  }
  clock.requestAnimationFrame(count)
}
$('#skip').onclick = results
$('#share').onclick = () => {
  const text = shareText(run, $('#last').textContent)
  window.open(
    'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) +
      '&url=' + encodeURIComponent('https://asobiroom.net/ore-sushi/'),
    '_blank',
    'noopener,noreferrer',
  )
}
$('#save').onclick = () => {
  if (!snapshot) return
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1350
  const g = c.getContext('2d')
  const cameo = isPet(run.caught) || run.caught.person === 9 || run.caught.boss
  g.fillStyle = '#28110c'
  g.fillRect(0, 0, 1080, 1350)
  function photograph(image) {
    const scale = Math.max(1080 / image.width, 1030 / image.height)
    g.drawImage(
      image,
      (1080 - scale * image.width) / 2,
      Math.min(0, cameo ? 548 - scale * image.height * 0.5 : 621 - scale * image.height * 0.69),
      scale * image.width,
      scale * image.height,
    )
  }
  // A landscape capture or fast sideways dodge may place the plate at
  // the edge. Reframe the actual contact pose only on the player's request.
  // Keep the capture from live play available if the context was lost.
  const gl = canvas.getContext('webgl2')
  if (!gl || gl.isContextLost()) photograph(snapshot)
  else {
    try {
      view.exportFrame('poster')
      const photoAt = run.caught.boss ? 1.48 : run.caught.person === 9 ? 2.7 : cameo ? 1.78 : 0
      view.draw(run, run.ticks * STEP, 0.75, false, photoAt)
      photograph(gl.isContextLost() ? snapshot : canvas)
    } catch {
      photograph(snapshot)
    } finally {
      view.exportFrame()
      if (!gl.isContextLost()) view.draw(run, time, 0.75, false, end)
    }
  }
  const fade = g.createLinearGradient(0, cameo ? 801 : 741, 0, 916)
  fade.addColorStop(0, '#28110c00')
  fade.addColorStop(1, '#28110c')
  g.fillStyle = fade
  g.fillRect(0, 741, 1080, 609)
  g.textAlign = 'center'
  if (cameo) {
    const top = g.createLinearGradient(0, 0, 0, 204)
    top.addColorStop(0, '#271207df')
    top.addColorStop(1, '#27120700')
    g.fillStyle = top
    g.fillRect(0, 0, 1080, 204)
    g.drawImage($('h1 img'), 33, 6, 522, 166)
    g.beginPath()
    g.roundRect(597, 42, 438, 93, 45)
    g.fillStyle = '#9c2410'
    g.fill()
    g.strokeStyle = '#ffd68d'
    g.lineWidth = 3
    g.stroke()
    g.fillStyle = '#fff4db'
    g.font = '900 40px sans-serif'
    const line = captureLine(run.caught, 0)
    const caption = run.caught.boss
      ? guestName(run.caught)
      : run.caught.person === 9
        ? '宇宙人「' + line + '」'
        : guestName(run.caught) + 'の' + line
    g.fillText(caption, 816, 103, 400)
  } else g.drawImage($('h1 img'), 65, 24, 950, 302)
  g.shadowColor = '#180500'
  g.shadowBlur = 12
  for (const [text, y, size, color] of [
    [epithet(run), 944, 68, '#ffda93'],
    [number(run.score) + ' 点', 1080, 120, '#fff2d7'],
    [recipeName(run), 1157, 45, '#ffe2ad'],
    [
      run.laps + '周　回避 ' + run.avoids + '回' + (run.bosses ? '　ボス突破 ' + run.bosses + '回' : ''),
      1226,
      46,
      '#fff2d7',
    ],
    ['asobiroom   /   #俺は回転寿司', 1300, 38, '#ff9065'],
  ]) {
    g.font = '900 ' + size + 'px sans-serif'
    g.fillStyle = color
    g.fillText(text, 540, y, 1000)
  }
  const a = document.createElement('a')
  a.download = 'ore-sushi-' + run.score + '.png'
  a.href = c.toDataURL()
  a.click()
}

const canCapture =
  (!!window.VideoEncoder && !!window.VideoFrame) ||
  (typeof window.MediaRecorder?.isTypeSupported === 'function' && !!canvas.captureStream)
$('#clip').hidden = !canCapture
$('#clip').onclick = async () => {
  const current = run
  $('#clip').disabled = true
  try {
    const { createClip } = await import('./movie.js')
    if (state !== 'result' || current !== run || $('#ranking').open) return
    await createClip({
      last: current,
      prize: earned.at(-1),
      highlights,
      audio,
      view,
      canvas,
      logo: $('h1 img'),
      restore: () => view.draw(run, time, 0.1, false, end),
    })
  } catch {
    if (current === run) $('#clip').textContent = '再試行'
  } finally {
    $('#clip').disabled = false
  }
}

const map = { ArrowLeft: 1, KeyA: 1, ArrowRight: 2, KeyD: 2, Space: 4 }
addEventListener('keydown', (e) => {
  if (clock.paused || e.repeat || ($('dialog[open]') && state !== 'paused')) return
  if (e.code === 'Escape' && !$('#settings').open) {
    e.preventDefault()
    if (state === 'paused') resume()
    else if (state === 'selection') cancelOrder()
    else if (state === 'cinema') results()
    else pause()
  }
  if (state === 'game' && map[e.code]) {
    e.preventDefault()
    keys.add(e.code)
    if (e.code === 'Space') jump = true
    else newest = pressed = map[e.code]
    showInputs()
  }
})
addEventListener('keyup', (e) => {
  if (keys.delete(e.code)) showInputs()
})
const buttons = [...all('#controls button')]
function showInputs() {
  let bits = 0
  for (const direction of touches.values()) bits |= direction
  for (const code of keys) bits |= map[code]
  if ((bits & 3) === 3) bits = (bits & 4) | newest
  buttons.forEach((b, i) => b.classList.toggle('down', !!(bits & (1 << i))))
}
for (const [i, b] of buttons.entries()) {
  b.onpointerdown = (e) => {
    if (clock.paused || state !== 'game') return
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, 1 << i)
    if (i === 2) jump = true
    else newest = pressed = 1 << i
    showInputs()
  }
  // A thumb can stay on the glass for a rapid left–right switch. The
  // jump finger retains its own capture and never steers the plate.
  b.onpointermove = (e) => {
    if (i === 2 || !touches.has(e.pointerId)) return
    // Keep the captured thumb active through the gap, even when its arc
    // strays above the rounded buttons. A small dead band at the centre
    // prevents a trembling thumb from toggling twice.
    const left = buttons[0].getBoundingClientRect()
    const right = buttons[1].getBoundingClientRect()
    const dx = e.clientX - (left.left + left.right + right.left + right.right) / 4
    if (Math.abs(dx) < 2) return
    const direction = dx < 0 ? 1 : 2
    if (direction === touches.get(e.pointerId)) return
    touches.set(e.pointerId, direction)
    newest = pressed = direction
    showInputs()
  }
  b.onlostpointercapture =
    b.onpointerup =
    b.onpointercancel =
      (e) => {
        if (touches.delete(e.pointerId)) showInputs()
      }
  b.oncontextmenu = (e) => e.preventDefault()
}
room?.connect({ active: () => state === 'game' || state === 'cinema' })
document.addEventListener('asobi:menuopen', clear)
document.addEventListener('asobi:menuclose', () => queueMicrotask(focusGame))
document.addEventListener('asobi:resume', () => {
  clear()
  last = clock.performance.now()
  favorite()
})
addEventListener('pagehide', (e) => {
  if (!e.persisted) endPlay()
})
addEventListener('blur', () => {
  clear()
  pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause()
    audio.suspend()
  } else {
    last = clock.performance.now()
    if (!clock.paused && state !== 'paused' && navigator.userActivation?.hasBeenActive) audio.start()
  }
})
function tick() {
  // Even a short tap that starts and finishes between two rendered frames
  // registers on the next physical step.
  let input = pressed
  pressed = 0
  for (const key of keys) input |= map[key]
  for (const bit of touches.values()) input |= bit
  // Resolve overlapping thumbs or keys immediately, including the frame
  // before the old press is released. Releasing both still stops steering.
  if ((input & 3) === 3) input = newest
  input = (input & 3) | (jump ? 4 : 0)
  jump = false
  if (session && input !== prev && history.length <= 65000) history.push(run.ticks * 8 + input)
  prev = input & 3
  if (canCapture) highlights.add(run, input)
  run.step(input)
}
function frame(now) {
  clock.requestAnimationFrame(frame)
  if (document.hidden) return
  const dt = Math.max(0, (now - last) / 1000)
  last = now
  if (state === 'paused' || state === 'result') return
  if ($('dialog[open]')) return
  time += Math.min(dt, 0.1)
  if (state === 'game') {
    // Some devices finish shader preparation after play starts. Use the
    // actual opening cue, which shifts with the dish and route, as the
    // boundary. Once shown, it stays protected even between later attacks.
    if (dt > 0.65 && (run.laps || run.events.find((e) => !e.plate)?.warned)) {
      pause()
      return
    }
    if (settings.measure && dt > 0) {
      measuredFrames++
      measuredTime += dt
      if (measuredTime >= 1) {
        updateText('#meter', (measuredFrames / measuredTime).toFixed(1) + ' fps')
        $('#meter').hidden = false
        measuredTime = measuredFrames = 0
      }
    }
    // A stalled frame must not swallow the jump cue or a quick switch.
    elapsed += Math.min(dt, run.ticks < 15 ? 0.25 : 0.1)
    while (elapsed >= STEP && !run.caught) {
      tick()
      elapsed -= STEP
    }
    hud()
    view.adapt(dt)
    if (run.caught) caught()
  } else if (state === 'cinema') {
    const before = end
    end += dt
    if (before < 1.22 && end >= 1.22) audio.play('table')
    if (before <= 2.92 && end > 2.92) $('#cinema b').textContent = captureLine(run.caught, end)
    if (end > 3.87) {
      results()
      return
    }
  }
  if (state === 'title' || state === 'selection') view.adapt(dt)
  if (state === 'selection') view.draw(displayRun, time, dt, true, 0, true)
  else view.draw(run, time, dt, state === 'title', end)
  if (state === 'cinema' && !snapshot) {
    snapshot = document.createElement('canvas')
    snapshot.width = canvas.width
    snapshot.height = canvas.height
    snapshot.getContext('2d').drawImage(canvas, 0, 0)
  }
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  pause()
})
canvas.addEventListener('webglcontextrestored', () => view.resize())
export function ready() {
  home()
  // Prime the facial morphs, fur, skinned paws and warning wave in one
  // shot, without requesting a ticket or consuming an actual route draw.
  const preview = new Run(fish, undefined, 29)
  const cat = preview.events.find((e) => !e.plate)
  while (preview.eta(cat) > 0.64) preview.step(0)
  view.draw(preview, 0, 0)
  view.draw(run, 0, 0, true)
  clock.requestAnimationFrame(frame)
}
