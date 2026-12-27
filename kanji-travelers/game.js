import { approach, entranceMs, travelMs, levelName, startsArea, clamp, smooth } from './flight.mjs'
import { createReading } from './reading.js'
import { overlay } from './effects.js'
import { Round, rows, mark, roman } from './rules.mjs'
import { bank, deck } from './questions.mjs'
import * as audio from './audio.js'
import { journey, showRecords, complete } from './records.js'
const $ = (s) => document.querySelector(s),
  ui = $('dialog'),
  output = $('output'),
  stage = $('#stage')
const effects = overlay(stage)
const names = ['WORLD TOUR', 'TIME WARP', 'SPACE ASCENT', 'DEEP DIVE']
const params = new URLSearchParams(location.search)
const testing = params.has('test') && ['127.0.0.1', 'localhost'].includes(location.hostname)
const reading = createReading($('#reading'), testing)
let demo = false,
  journeyLog,
  scoreTime = 0,
  lockedLeft,
  teamIndex = 0,
  sequence = '',
  prefix = '',
  finale = false,
  virtual = 0,
  offset = 0,
  paused,
  prior,
  scene,
  phase = 'menu',
  course,
  index,
  lives,
  crew,
  questions,
  round,
  since,
  input = '',
  pending = '',
  warning,
  lastMiss,
  target = 0.4,
  late,
  shots = [],
  version = 0
const now = () => paused ?? (testing ? virtual : performance.now() - offset)
function get(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
function save(key, data) {
  if (!testing)
    try {
      localStorage.setItem(key, JSON.stringify(data))
    } catch {}
}
const profile = window.asobiPlayer?.get?.() || get('asobiroom-player-v1', {})
const seen = get('kt.history', [])
const history = Array.isArray(seen) ? seen : []
const saved = get('kt.records', {})
const records = typeof saved === 'object' && !Array.isArray(saved) ? saved : {}
if (!Array.isArray(records.missed)) records.missed = []
function show(id) {
  ui.open = !!id
  $('main').inert = !!id
  for (const node of ui.children) node.hidden = node.id !== id
  ui.scrollTop = 0
}
function button(parent, text, action) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = action
  $(parent).append(b)
  return b
}
const localNames = []
function roster() {
  document.querySelectorAll('#names input').forEach((f, i) => (localNames[i] = f.value))
  const n = Number($('#mode').value)
  $('#names').replaceChildren()
  for (let i = 0; i < n && n > 1; i++) {
    const field = document.createElement('input')
    field.placeholder = 'プレイヤー' + (i + 1)
    field.maxLength = 10
    field.value = localNames[i] ?? (!i && !profile.loggedOut ? String(profile.name || '').slice(0, 10) : '')
    $('#names').append(field)
  }
}
for (let i = 2; i <= 5; i++) $('#mode').add(new Option('みんなで挑戦　' + i + '人', i))
$('#mode').onchange = roster
const players = () =>
  $('#mode').value === '1'
    ? [(!profile.loggedOut && profile.name) || '旅人']
    : [...document.querySelectorAll('#names input')].map((f) => f.value.trim() || f.placeholder)
function menu() {
  version++
  phase = 'menu'
  document.body.classList.remove('paused')
  demo = false
  scene?.release()
  clearShot()
  audio.music(null)
  audio.pause(false)
  paused = null
  $('#courses').replaceChildren()
  names.forEach((name, c) => {
    const b = button('#courses', '', () => start(c, players()))
    const code = document.createElement('i')
    code.textContent = '0' + (c + 1)
    const en = document.createElement('b')
    en.textContent = name
    b.append(code, en)
    b.style.setProperty('--art', 'url(./course' + c + '.webp)')
    const sub = document.createElement('span')
    sub.textContent =
      ['世界旅行', '時空旅行', '宇宙上昇', '深海探検'][c] + '編' + (records[c]?.clears ? ' ★' : '')
    b.append(sub)
  })
  show('menu')
}
$('#random').onclick = () => start(Math.floor(Math.random() * 4), players())
$('#journal').onclick = () => {
  showRecords(records, names, bank)
  show('book')
}
const gentle = $('#gentle')
gentle.checked = get('kt.gentle', matchMedia('(prefers-reduced-motion: reduce)').matches)
function applyMotion() {
  document.body.classList.toggle('gentle', gentle.checked)
  scene?.motion(gentle.checked)
}
gentle.onchange = () => {
  save('kt.gentle', gentle.checked)
  applyMotion()
}
applyMotion()
$('#settings').onclick = () => {
  $('#resume').hidden = true
  show('options')
}
for (const b of document.querySelectorAll('.back')) b.onclick = menu
;['BGM', '効果音', '音声'].forEach((name, i) => {
  const label = document.createElement('label'),
    f = document.createElement('input')
  label.textContent = name
  f.type = 'range'
  f.min = 0
  f.max = 100
  f.value = audio.volume(i) * 100
  f.oninput = () => audio.volume(i, f.value / 100)
  label.append(f)
  $('#options').insertBefore(label, $('#resume'))
})
$('#quality').value = get('kt.quality', 0)
$('#quality').onchange = (e) => {
  const n = +e.target.value
  save('kt.quality', n)
  scene?.quality(n)
}
async function start(c, people, ref = false) {
  const request = ++version
  demo = ref
  scoreTime = 0
  teamIndex = 0
  journeyLog = journey(people)
  $('#load').textContent = '出発準備中…'
  audio.unlock()
  audio.pause(false)
  audio.music(null)
  paused = null
  phase = 'loading'
  show('load')
  clearShot()
  try {
    scene ??= await (await import('./render.js')).view($('canvas'), testing)
    applyMotion()
    scene.quality(+$('#quality').value)
    await scene.load(c, ref ? [1, 1, 3, 4][c] : 1)
    if (request !== version) return
    course = c
    crew = people
    lives = crew.length === 1 ? 5 : crew.length
    questions = deck(history)
    index = 0
    if (ref) {
      index = [1, 2, 7, 9][c]
      lives = [5, 5, 3, 2][c]
      // Preview links share the full game logic and never save scores or history.
      const pin = (slot, word) => {
        const sample = bank[questions[slot].level - 1].find((q) => q.text === word)
        const other = questions.indexOf(sample)
        if (other >= 0) questions[other] = questions[slot]
        questions[slot] = sample
      }
      if (params.get('scene') === 'names') {
        pin(index, '織田信長')
        pin(index + 1, '琵琶湖')
      } else pin(index, ['桜', '火山', '隕石', '逆鱗'][c])
    }
    await begin(false, ref)
    if (ref && params.get('scene') !== 'kana') {
      since -= entranceMs(index === 9)
      tick()
      round.start -= params.get('scene') === 'names' ? 0 : [8000, 7000, 10000, 9000][c]
      round.acceptFrom = round.start
      round.end = round.start + 16000
      since = round.start
      input = questions[index].reading
      display(null, true)
      tick()
    }
    if (!testing)
      requestAnimationFrame(function loop() {
        if (request !== version || phase === 'result') return
        if (phase !== 'pause' && phase !== 'ready') tick()
        requestAnimationFrame(loop)
      })
  } catch (e) {
    console.error(e)
    phase = 'loading'
    show('load')
    $('#load').textContent = '読み込めませんでした。WebGL 2と接続を確認してください。'
    button('#load', '再読み込み', () => location.reload())
  }
}
async function begin(retry, skipTrip = false) {
  const level = questions[index].level
  if (!scene.ready(level)) {
    const current = version
    phase = 'loading'
    $('#load').textContent = '次のエリアへ移動中…'
    show('load')
    try {
      await scene.preload(level)
    } catch {
      if (current !== version) return
      $('#load').textContent = '次のエリアを読み込めませんでした。接続を確認してください。'
      button('#load', 'もう一度読み込む', () => begin(retry, skipTrip))
      button('#load', 'コース選択へ', menu)
      return
    }
    if (current !== version) return
  }
  if (index >= 6) audio.preloadBoss(course)
  lockedLeft = undefined
  show(null)
  const travel = !skipTrip && startsArea(index, retry)
  phase = travel ? 'travel' : 'intro'
  round = null
  input = pending = sequence = ''
  display()
  warning = 6
  lastMiss = -Infinity
  late = false
  finale = false
  const q = questions[index],
    boss = index === 9
  scene.question(index, q.text, retry, travel)
  if (document.hidden && !testing) queueMicrotask(pause)
  if (!retry && !demo) {
    if (history.length >= 120) history.shift()
    history.push(q.id)
    save('kt.history', history.slice(-120))
  }
  $('#number').textContent = index + 1 + ' / 10'
  $('#level').textContent = levelName(index)
  $('#kind').textContent = ['人物名', '地名'].includes(q.category) ? q.category : ''
  $('#banner').textContent = ''
  $('#arrival b').textContent = levelName(index)
  $('#arrival').style.opacity = '0'
  for (const [n, dot] of [...document.querySelectorAll('#routeMarks i')].entries())
    dot.classList.toggle('passed', n < q.level)
  $('#life').textContent = lives
  teamIndex = crew.length === 1 ? 0 : crew.length - lives
  $('#pilot').textContent = crew.length > 1 ? crew[teamIndex] : ''
  $('#stage').dataset.course = String(course)
  $('#stage').dataset.boss = String(boss)
  stage.dataset.phase = phase
  audio.music(boss ? null : lives === 1 ? 'danger' : course)
  if (travel) audio.fx('travel')
  else audio.fx(boss ? 'roar' : 'warp')
  since = now()
  if (!testing) tick()
}
function display(origin, instant = false) {
  if (input || pending) reading.update(scene.wordBottom(), now())
  reading.set(input, pending, now(), origin, instant || gentle.checked)
  if (input || pending) $('#banner').textContent = ''
  output.textContent = input + pending
  output.style.fontSize = 'min(' + Math.min(8, 62 / Math.max(1, output.textContent.length)) + 'cqw,9cqh)'
}
function scheduleImpact() {
  const shot = round.shot
  const timer = () => {
    if (phase !== 'play' || round.shot !== shot) return
    if (now() >= shot.impact) resolvePending()
    else setTimeout(timer, Math.ceil(shot.impact - now()))
  }
  timer()
}
function resolvePending() {
  if (phase !== 'play' || !round.shot) return
  const t = now()
  if (t >= round.shot.impact) {
    for (const event of round.advance(t)) outcome(event, t)
    flight(t)
  }
}
// Use one monotonic time base for pointer, Enter and letter events. An event
// queued while a shot was still flying cannot edit the next attempt.
function eventTime(e) {
  if (testing) return now()
  const stamp = e.timeStamp > 1e12 ? e.timeStamp - performance.timeOrigin : e.timeStamp
  return stamp - offset
}
function accepting(at) {
  resolvePending()
  return phase === 'play' && !round.shot && at >= round.acceptFrom && at < round.end
}
function edit(k, e) {
  if (!accepting(eventTime(e))) return
  sequence = ''
  if (k === 'del') {
    if (pending) pending = pending.slice(0, -1)
    else input = input.slice(0, -1)
  } else if (k === '゛' || k === '゜') input = mark(input, k)
  else if (input.length < 16) {
    input += (pending === 'n' ? 'ん' : '') + k
    pending = ''
  }
  display(e.currentTarget instanceof HTMLButtonElement ? e.currentTarget : null)
  audio.fx(k === 'del' ? 'delete' : k === '゛' || k === '゜' ? 'mark' : 'key')
}
function bind(b, fn) {
  b.onpointerdown = (e) => {
    if (e.button === 0) {
      e.preventDefault()
      if (phase === 'play' && !round.shot) {
        b.getAnimations().forEach((a) => a.cancel())
        b.animate(
          [
            { filter: 'brightness(2.1)', transform: 'scale(.94)' },
            { filter: 'brightness(1)', transform: 'none' },
          ],
          { duration: 155 },
        )
      }
      fn(e)
    }
  }
  b.onclick = (e) => {
    if (e.detail === 0) fn(e)
  }
}
for (const c of rows.join('')) {
  if (c === ' ') {
    $('#keys').append(document.createElement('span'))
    continue
  }
  const b = button('#keys', c, null)
  if ('ゃゅょっぁぃぅぇぉ'.includes(c)) b.className = 'small'
  bind(b, (e) => edit(c, e))
}
for (const [id, k] of [
  ['dak', '゛'],
  ['han', '゜'],
  ['del', 'del'],
])
  bind($('#' + id), (e) => edit(k, e))
function clearShot() {
  for (const s of shots) s.node.remove()
  shots = []
  reading.clear()
  output.style.visibility = ''
}
// Project the entire volley into the word's future width. Even a long answer
// fired just after the cast lands together inside the small, distant target.
function pathFor(s, bounds, cell) {
  const { remaining, length, boss, startY } = s.formation
  const { width, height, left, top } = bounds
  const goal = approach(remaining, length, boss, width / height)
  const font = cell?.height ?? Math.min(height * 0.072, width * 0.086, (width * 0.79) / s.n)
  const step = cell?.width ?? font * 1.095
  const center = left + width / 2,
    dx = s.i - (s.n - 1) / 2
  const x = cell ? cell.left + cell.width / 2 : center + dx * step
  const y = top + height * startY
  const projected = (height * length * goal.size) / (1.06342 * goal.distance)
  s.pitch = Math.min(step * 0.52, (projected * 0.88) / s.n)
  s.scale = Math.min(0.48, s.pitch / step)
  s.aim = goal.target
  const nx = center + dx * s.pitch,
    ny = top + height * s.aim
  s.node.style.fontSize = font + 'px'
  s.node.style.setProperty('--trail', Math.atan2(nx - x, y - ny) + 'rad')
  const transform = (x, y, k) =>
    'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%) scale(' + k + ')'
  return [{ transform: transform(x, y, 1) }, { transform: transform(nx, ny, s.scale) }]
}
// Preserve progress, including a paused shot, through orientation changes.
new ResizeObserver(() => {
  if (!shots.length) return
  const bounds = stage.getBoundingClientRect()
  for (const s of shots) if (s.anim) s.anim.effect.setKeyframes(pathFor(s, bounds))
}).observe(stage)
function fire(e) {
  const at = eventTime(e)
  if (!accepting(at)) return
  if (pending === 'n') {
    input += 'ん'
    pending = ''
    display()
  }
  if (pending || !round.fire(at, input)) return
  audio.fx('shoot')
  const bounds = stage.getBoundingClientRect()
  const cells = reading.launch()
  const formation = {
    length: Array.from(questions[index].text).length,
    boss: index === 9,
    remaining: round.end - round.shot.impact,
    startY: (cells[0].top + cells[0].height / 2 - bounds.top) / bounds.height,
  }
  Array.from(input).forEach((c, i) => {
    const node = document.createElement('span')
    node.className = 'shot'
    node.setAttribute('aria-hidden', 'true')
    node.textContent = c
    document.body.append(node)
    const s = { node, at, i, n: input.length, formation }
    // Each glyph uses the same document timeline, independent of WebGL frame time.
    const frames = pathFor(s, bounds, cells[i])
    s.anim = node.animate(frames, { duration: 500, fill: 'both' })
    if (testing) {
      s.anim.pause()
      s.anim.currentTime = 0
    } else s.anim.startTime = at + offset
    shots.push(s)
  })
  output.style.visibility = 'hidden'
  if (phase === 'play' && !testing) {
    // Interrupt the normal render interval on impact to unlock retries.
    scheduleImpact()
  }
}
bind($('#go'), fire)
addEventListener('keydown', (e) => {
  if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'Escape') {
    if (e.repeat) return
    if (phase === 'pause') resume()
    else pause()
    return
  }
  if (!['menu', 'pause', 'ready', 'result'].includes(phase) && e.key === 'Enter') e.preventDefault()
  if (phase !== 'play') return
  if (e.key === 'Enter' || e.key === 'Backspace') e.preventDefault()
  if (!accepting(eventTime(e))) return
  if (e.key === 'Enter') {
    if (!e.repeat) fire(e)
  } else if (e.key === 'Backspace') edit('del', e)
  else if (/^[a-zA-Z']$/.test(e.key) && input.length < 16) {
    if (!sequence) {
      prefix = input
      sequence = pending
    }
    const attempt = sequence + e.key.toLowerCase()
    let [kana, tail] = roman(attempt)
    if (tail.length <= 3 && prefix.length + kana.length <= 16) {
      sequence = attempt
      pending = tail
      input = prefix + kana
      display()
      audio.fx('key')
    }
  }
})
function flight(t) {
  const r = stage.getBoundingClientRect()
  shots = shots.filter((s) => {
    const f = Math.min(1, (t - s.at) / 500),
      bounce = (t - s.at - 500) / 650
    if (f >= 1 && (!s.rejected || bounce >= 1)) {
      s.node.remove()
      return false
    }
    if (f < 1) {
      if (testing) s.anim.currentTime = f * 500
      return true
    }
    if (s.anim) {
      s.anim.cancel()
      s.anim = null
      s.node.classList.add('reflected')
    }
    const b = Math.max(0, bounce),
      dx = s.i - (s.n - 1) / 2
    const x = r.left + r.width / 2 + dx * s.pitch + b * Math.cos(s.i * 5 + 1) * 260
    const y = r.top + r.height * s.aim + b * b * 540 - b * 120
    s.node.style.transform =
      'translate3d(' +
      x +
      'px,' +
      y +
      'px,0) translate(-50%,-50%) scale(' +
      (s.scale + b) +
      ') rotate(' +
      b * (s.i % 2 ? -580 : 430) +
      'deg)'
    return true
  })
}
function pause() {
  if (!['play', 'travel', 'intro', 'hit', 'win'].includes(phase)) return
  paused = now()
  reading.pause(true, gentle.checked)
  for (const s of shots)
    if (s.anim) {
      s.anim.pause()
      s.anim.currentTime = Math.max(0, paused - s.at)
    }
  prior = phase
  phase = 'pause'
  document.body.classList.add('paused')
  audio.pause(true)
  $('#resume').hidden = false
  show('options')
}
function resume() {
  if (phase !== 'pause') return
  offset = testing ? 0 : performance.now() - paused
  paused = null
  document.body.classList.remove('paused')
  phase = prior
  reading.pause(false, gentle.checked)
  if (!testing)
    for (const s of shots)
      if (s.anim) {
        s.anim.play()
        s.anim.startTime = s.at + offset
      }
  if (!testing && phase === 'play' && round.shot) scheduleImpact()
  audio.pause(false)
  show(null)
}
$('#pause').onclick = pause
$('#resume').onclick = resume
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  audio.pause(document.hidden || phase === 'pause')
})
$('#ready').onclick = () => {
  if (phase === 'ready') begin(true)
}
$('#retry').onclick = () => start(course, crew)
function outcome(e, t) {
  audio.fx(e.type)
  journeyLog.log(index, teamIndex, e, round.start)
  if (e.type !== 'wrong') {
    lockedLeft = Math.max(0, round.end - e.at)
    scoreTime += e.type === 'right' ? e.at - round.start - 500 : 16000
  }
  if (e.type === 'wrong') {
    lastMiss = t
    for (const s of shots) s.rejected = true
    input = pending = sequence = ''
    output.style.visibility = ''
    display()
  } else {
    if (e.type === 'right') {
      phase = 'win'
      late = e.late
    } else {
      lives--
      phase = 'hit'
      $('#life').textContent = lives
    }
    reading.clear()
    since = t
  }
}
function tick() {
  if (!['play', 'travel', 'intro', 'win', 'hit'].includes(phase)) return
  const t = now(),
    boss = index === 9
  let age = t - since
  if (phase === 'travel') {
    const f = clamp(age / travelMs(index))
    const badge = $('#arrival')
    badge.style.opacity = String(smooth(0.08, 0.26, f) * (1 - smooth(0.77, 0.95, f)))
    const zoom = gentle.checked
      ? 1
      : 0.58 + 0.44 * smooth(0.05, 0.31, f) + 0.04 * f + 0.25 * smooth(0.78, 1, f)
    badge.style.transform = 'translate(-50%, -50%) scale(' + zoom + ')'
    badge.style.setProperty('--glint', (gentle.checked ? 140 : (f - 0.27) * 380) + '%')
    if (f >= 1) {
      phase = 'intro'
      since = t
      age = 0
      if (boss) audio.fx('roar')
      if (course === 2 && index === 3) audio.fx('thunder')
    }
  }
  if (phase === 'intro' && boss && age >= 2250) audio.music('boss')
  if (phase === 'intro' && age >= entranceMs(boss)) {
    const q = questions[index]
    round = new Round(t, [q.reading, ...q.alternatives])
    phase = 'play'
    since = t
    age = 0
    if (!boss) {
      const i = index
      const prepare = () => {
        if (index === i && phase === 'play') scene.prepare(questions[i + 1].text, questions[i + 1].level)
      }
      if (!testing) {
        if (window.requestIdleCallback) window.requestIdleCallback(prepare)
        else setTimeout(prepare, 200)
      }
    }
  }
  if (phase === 'play') for (const e of round.advance(t)) outcome(e, t)
  age = t - since
  if (phase === 'win' && age >= (boss ? 4500 : 1500)) {
    if (boss) return result(true)
    index++
    return begin(false)
  }
  if (phase === 'hit' && age >= 1200) {
    clearShot()
    if (!lives) return result(false)
    phase = 'ready'
    show('turn')
    $('#turn h2').textContent = crew.length > 1 ? crew[crew.length - lives] + ' の番' : 'もう一度！'
    $('#turn p').textContent = '第' + (index + 1) + '問に再挑戦　♥ × ' + lives
    return
  }
  if (boss && phase === 'win' && age > 800 && !journeyLog.charged) {
    journeyLog.charged = true
    audio.fx('pulse')
  }
  if (boss && phase === 'win' && age >= 2500 && !finale) {
    finale = true
    audio.fx('collapse')
  }
  const left = lockedLeft ?? (round ? Math.max(0, round.end - t) : 16000)
  const n = Math.ceil(left / 1000)
  if (stage.dataset.phase !== phase) stage.dataset.phase = phase
  const urgent = phase === 'play' && n <= 5
  if (stage.classList.contains('alert') !== urgent) stage.classList.toggle('alert', urgent)
  if (phase === 'play' && n > 0 && n < warning) {
    warning = n
    audio.count(n)
  }
  const clockText = (Math.ceil(left / 100) / 10).toFixed(1)
  if ($('#clock strong').textContent !== clockText) $('#clock strong').textContent = clockText
  $('#bar').style.transform = 'scaleX(' + left / 16000 + ')'
  $('#bar').style.filter = left <= 5000 ? 'hue-rotate(185deg)' : ''
  $('#banner').textContent =
    phase === 'hit'
      ? '被弾！'
      : phase === 'win'
        ? boss
          ? 'FINAL BREAK'
          : late
            ? 'ギリギリ突破！'
            : '突破！'
        : t - lastMiss < 400 && !input && !pending
          ? 'もう一度！'
          : ''
  $('#edges').style.boxShadow = gentle.checked
    ? ''
    : phase === 'play' && left <= 4000
      ? 'inset 0 0 ' + (25 + 18 * Math.sin(t * 0.015)) + 'px 7px red'
      : (phase === 'win' || phase === 'hit') && age < 300
        ? 'inset 0 0 110px 20px ' + (phase === 'hit' ? 'orange' : 'white')
        : ''
  $('#distance').textContent =
    course < 2
      ? ''
      : (course === 2 ? '高度 ' : '水深 ') +
        Math.floor((index + 1 - left / 16000) ** 2 * (course === 2 ? 8 : 89)) +
        (course === 2 ? ' km' : ' m')

  target = scene.draw(t, phase, age, left, t - lastMiss)
  if (phase === 'play' && !round.shot && (input || pending)) reading.update(scene.wordBottom(), t)
  if (!gentle.checked)
    effects(t / 1000, phase, age / 1000, boss, target, (t - lastMiss) / 1000, course, index)
  if (shots.length) flight(t)
}
function result(win) {
  phase = 'result'
  show('result')
  audio.music(win ? 'clear' : 'over')
  const finished = complete({
    win,
    course,
    questions,
    index,
    lives,
    crew,
    journeyLog,
    scoreTime,
    records,
    demo,
    names,
  })
  if (!demo) save('kt.records', finished)
}
menu()
if (testing)
  window.kt = {
    start,
    async step(ms) {
      if (phase !== 'pause') virtual += ms
      await tick()
    },
    state() {
      return {
        phase,
        index,
        lives,
        stats: scene?.stats(),
        category: questions?.[index].category,
        left: round ? Math.max(0, round.end - now()) : null,
        word: questions?.[index].text,
        reading: questions?.[index].reading,
        input,
      }
    },
  }
if (/^[0-3]$/.test(params.get('scene'))) start(+params.get('scene'), ['旅人'], true)
else if (params.get('scene') === 'names') start(1, ['旅人'], true)
else if (params.get('scene') === 'kana') start(0, ['旅人'], true)
