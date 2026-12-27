import { overlay } from './effects.js'
import { Round, rows, mark, roman } from './rules.mjs'
import { bank, deck } from './questions.mjs'
import * as audio from './audio.js'
import { view } from './render.js'
const $ = (s) => document.querySelector(s),
  ui = $('dialog'),
  output = $('output'),
  stage = $('#stage')
const effects = overlay(stage)
const names = ['WORLD TOUR', 'TIME WARP', 'SPACE ASCENT', 'DEEP DIVE']
const places = [
  '日本 エジプト ヨーロッパ 天空の古代都市',
  '恐竜時代 戦国時代 近未来都市 時空の狭間',
  '地上 上空 宇宙 ブラックホール',
  'サンゴ礁 沈没船・海底遺跡 深海 海底火山',
].map((s) => s.split(' '))
const params = new URLSearchParams(location.search)
const testing = params.has('test') && ['127.0.0.1', 'localhost'].includes(location.hostname)
let sequence = '',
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
  mistakes,
  wrong,
  right,
  started,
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
const history = get('kt.history', []),
  records = get('kt.records', {})
function show(id) {
  ui.open = !!id
  $("main").inert = !!id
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
function roster() {
  const n = Number($('#mode').value)
  $('#names').replaceChildren()
  for (let i = 0; i < n && n > 1; i++) {
    const field = document.createElement('input')
    field.placeholder = 'プレイヤー' + (i + 1)
    field.maxLength = 10
    if (!i && !profile.loggedOut) field.value = String(profile.name || '').slice(0, 10)
    $('#names').append(field)
  }
}
for (let i = 2; i <= 5; i++) $('#mode').add(new Option('みんなで挑戦　' + i + '人', i))
$('#mode').onchange = roster
const players = () =>
  $('#mode').value === '1'
    ? [profile.name || '旅人']
    : [...document.querySelectorAll('#names input')].map((f) => f.value.trim() || f.placeholder)
function menu() {
  version++
  phase = 'menu'
  clearShot()
  audio.music(null)
  audio.pause(false)
  paused = null
  $('#courses').replaceChildren()
  names.forEach((name, c) => {
    const b = button('#courses', name, () => start(c, players()))
    b.style.setProperty('--art', 'url(./course' + c + '.webp)')
    const sub = document.createElement('span')
    sub.textContent =
      ['世界旅行', '時空旅行', '宇宙上昇', '深海探検'][c] +
      '編' +
      (records[c]?.best ? ' ★ ' + records[c].best + '秒' : '')
    b.append(sub)
  })
  show('menu')
}
$('#random').onclick = () => start(Math.floor(Math.random() * 4), players())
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
  audio.unlock()
  audio.pause(false)
  audio.music(null)
  paused = null
  phase = 'loading'
  show('load')
  clearShot()
  try {
    scene ??= await view($('canvas'))
    scene.quality(+$('#quality').value)
    await scene.load(c)
    if (request !== version) return
    course = c
    crew = people
    lives = crew.length === 1 ? 5 : crew.length
    questions = deck(history)
    index = 0
    mistakes = new Set()
    right = wrong = 0
    if (ref) {
      index = [1, 2, 7, 9][c]
      lives = [5, 5, 3, 2][c]
      questions[index] = bank.flat().find((q) => q.text === ['桜', '火山', '隕石', '逆鱗'][c])
    }
    begin(false)
    started = now()
    if (ref) {
      since -= index === 9 ? 4000 : 2000
      tick()
      round.start -= [8000, 7000, 10000, 9000][c]
      round.end = round.start + 16000
      since = round.start
      input = questions[index].reading
      display()
      tick()
    }
    if (!testing)
      requestAnimationFrame(function loop() {
        if (request !== version || phase === 'result') return
        tick()
        requestAnimationFrame(loop)
      })
  } catch (e) {
    console.error(e)
    $('#load').textContent = '読み込めませんでした。WebGL 2と接続を確認してください。'
    button('#load', '再読み込み', () => location.reload())
  }
}
function begin(retry) {
  show(null)
  phase = 'intro'
  round = null
  input = pending = sequence = ''
  display()
  warning = 6
  lastMiss = -Infinity
  late = false
  finale = false
  const q = questions[index],
    boss = index === 9
  scene.question(index, q.text, retry)
  if (document.hidden && !testing) queueMicrotask(pause)
  if (!retry && !params.has('scene')) {
    history.push(q.id)
    save('kt.history', history.slice(-120))
  }
  $('#number').textContent = index + 1 + ' / 10'
  $('#level').textContent = boss ? 'FINAL' : 'LEVEL ' + (1 + Math.floor(index / 3))
  $('#life').textContent = lives
  $('#pilot').textContent = crew.length > 1 ? crew[crew.length - lives] : ''
  audio.music(boss ? null : lives === 1 ? 'danger' : course)
  audio.fx(boss ? 'roar' : 'warp')
  since = now()
}
function display() {
  output.textContent = input + pending
  output.style.fontSize = 'min(' + Math.min(8, 62 / Math.max(1, output.textContent.length)) + 'cqw,9cqh)'
}
function edit(k) {
  if (phase !== 'play' || round.shot || now() >= round.end) return
  sequence = ''
  if (k === 'del') {
    if (pending) pending = pending.slice(0, -1)
    else input = input.slice(0, -1)
  } else if (k === '゛' || k === '゜') input = mark(input, k)
  else if (input.length < 16) {
    input += (pending === 'n' ? 'ん' : '') + k
    pending = ''
  }
  display()
  audio.fx(k === 'del' ? 'delete' : k === '゛' || k === '゜' ? 'mark' : 'key')
}
function bind(b, fn) {
  b.onpointerdown = (e) => {
    if (e.button === 0) {
      e.preventDefault()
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
  bind(b, () => edit(c))
}
for (const [id, k] of [
  ['dak', '゛'],
  ['han', '゜'],
  ['del', 'del'],
])
  bind($('#' + id), () => edit(k))
function clearShot() {
  for (const s of shots) s.node.remove()
  shots = []
  output.style.visibility = ''
}
function fire(e) {
  if (phase !== 'play' || round.shot) return
  const at = testing ? now() : e.timeStamp - offset
  if (pending === 'n') {
    input += 'ん'
    pending = ''
    display()
  }
  if (pending || !round.fire(at, input)) return
  audio.fx('shoot')
  const range = new Range()
  Array.from(input).forEach((c, i) => {
    range.setStart(output.firstChild, i)
    range.setEnd(output.firstChild, i + 1)
    const r = range.getBoundingClientRect(),
      node = document.createElement('span')
    node.className = 'shot'
    node.textContent = c
    node.style.fontSize = getComputedStyle(output).fontSize
    document.body.append(node)
    shots.push({ node, at, x: r.left + r.width / 2, y: r.top + r.height / 2, i, n: input.length })
  })
  output.style.visibility = 'hidden'
}
bind($('#go'), fire)
addEventListener('keydown', (e) => {
  if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'Escape') {
    if (phase === 'pause') resume()
    else pause()
    return
  }
  if (!['menu', 'pause', 'ready', 'result'].includes(phase) && e.key === 'Enter') e.preventDefault()
  if (phase !== 'play' || (now() >= round.end && e.key !== 'Enter')) return
  if (e.key === 'Enter' || e.key === 'Backspace') e.preventDefault()
  if (round.shot) return
  if (e.key === 'Enter') {
    if (!e.repeat) fire(e)
  } else if (e.key === 'Backspace') edit('del')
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
    const b = Math.max(0, bounce),
      dx = s.i - (s.n - 1) / 2
    const x =
      (1 - f) * s.x +
      f * (r.left + r.width / 2 + dx * Math.min(16, (r.width * 0.5) / s.n)) +
      b * Math.cos(s.i * 5 + 1) * 260
    const y = (1 - f) * s.y + f * (r.top + r.height * target) + b * b * 540 - b * 120
    s.node.style.transform =
      'translate(-50%,-50%) scale(' + (1 - 0.55 * f + b) + ') rotate(' + b * (s.i % 2 ? -580 : 430) + 'deg)'
    s.node.style.left = x + 'px'
    s.node.style.top = y + 'px'
    return true
  })
}
function pause() {
  if (!['play', 'intro', 'hit', 'win'].includes(phase)) return
  paused = now()
  prior = phase
  phase = 'pause'
  audio.pause(true)
  $('#resume').hidden = false
  show('options')
}
function resume() {
  if (phase !== 'pause') return
  offset = testing ? 0 : performance.now() - paused
  paused = null
  phase = prior
  audio.pause(false)
  show(null)
}
$('#pause').onclick = pause
$('#resume').onclick = resume
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
$('#ready').onclick = () => {
  if (phase === 'ready') begin(true)
}
$('#retry').onclick = () => start(course, crew)
function outcome(e, t) {
  audio.fx(e.type)
  if (e.type !== 'right') mistakes.add(index)
  if (e.type === 'wrong') {
    lastMiss = t
    wrong++
    for (const s of shots) s.rejected = true
    input = pending = sequence = ''
    output.style.visibility = ''
    display()
  } else {
    if (e.type === 'right') {
      right++
      phase = 'win'
      late = e.late
    } else {
      lives--
      phase = 'hit'
      $('#life').textContent = lives
    }
    since = t
  }
}
function tick() {
  if (!['play', 'intro', 'win', 'hit'].includes(phase)) return
  const t = now(),
    boss = index === 9
  let age = t - since
  if (phase === 'intro' && age >= (boss ? 4000 : 2000)) {
    const q = questions[index]
    round = new Round(t, [q.reading, ...q.alternatives])
    phase = 'play'
    since = t
    age = 0
    if (boss) audio.music('boss')
    if (!boss) {
      const i = index
      const prepare = () => {
        if (index === i && phase === 'play') scene.prepare(questions[i + 1].text)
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
  if (boss && phase === 'win' && age >= 2500 && !finale) {
    finale = true
    audio.fx('hit')
  }
  const left = round ? Math.max(0, round.end - t) : 16000
  const n = Math.ceil(left / 1000)
  if (phase === 'play' && n > 0 && n < warning) {
    warning = n
    audio.count(n)
  }
  $('#clock strong').textContent = (Math.ceil(left / 100) / 10).toFixed(1)
  $('#bar').style.transform = 'scaleX(' + left / 16000 + ')'
  $('#bar').style.filter = left <= 5000 ? 'hue-rotate(185deg)' : ''
  $('#banner').textContent =
    phase === 'intro'
      ? (boss ? 'FINAL STAGE\n' : '') + places[course][Math.floor(index / 3)]
      : phase === 'hit'
        ? '被弾！'
        : phase === 'win'
          ? boss
            ? 'FINAL BREAK'
            : late
              ? 'ギリギリ突破！'
              : '突破！'
          : t - lastMiss < 400
            ? 'もう一度！'
            : ''
  $('#edges').style.boxShadow =
    phase === 'play' && left <= 4000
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
  $('#beam').style.display = boss && phase === 'win' && age > 1100 && age < 2700 ? 'block' : 'none'
  target = scene.draw(t, phase, age, left, t - lastMiss)
  effects(t / 1000, phase, age / 1000, boss, target, (t - lastMiss) / 1000, course)
  if (shots.length) flight(t)
}
function result(win) {
  phase = 'result'
  show('result')
  audio.music(win ? 'clear' : 'over')
  const seconds = +((now() - started) / 1000).toFixed(2),
    record = { ...records[course] },
    best = win && (!record.best || seconds < record.best)
  if (best) record.best = seconds
  record.reached = Math.max(record.reached || 0, index + 1)
  record.clears = (record.clears || 0) + Number(win)
  if (!params.has('scene')) {
    records[course] = record
    save('kt.records', records)
  }
  $('#result h2').textContent = win ? '完全クリア！' : 'GAME OVER'
  $('#result p').textContent =
    names[course] +
    '　' +
    seconds +
    '秒 ' +
    (best ? '自己ベスト更新！' : '') +
    '\n第' +
    (index + 1) +
    '問　正解 ' +
    right +
    '　不正解 ' +
    wrong +
    '　正答率 ' +
    Math.round((right / Math.max(1, right + wrong + (crew.length === 1 ? 5 : crew.length) - lives)) * 100) +
    '%\n残り ' +
    lives +
    (win && !mistakes.size ? '　ノーミス！' : '') +
    (win && lives === crew.length && crew.length > 1 ? '　全員生存！' : '') +
    (win && crew.length === 1 ? '　単独突破！' : '')
  $('#review').replaceChildren()
  questions.slice(0, index + 1).forEach((q, i) => {
    const row = document.createElement('div')
    row.innerHTML =
      '<b>' +
      (mistakes.has(i) ? '復習　' : '') +
      q.text +
      '</b>　' +
      [q.reading, ...q.alternatives].join(' / ') +
      '<br>' +
      q.meaning
    $('#review').append(row)
  })
}
menu()
if (testing)
  window.kt = {
    start,
    step(ms) {
      if (phase !== 'pause') virtual += ms
      tick()
    },
    state() {
      return {
        phase,
        index,
        lives,
        word: questions?.[index].text,
        reading: questions?.[index].reading,
        input,
      }
    },
  }
if (/^[0-3]$/.test(params.get('scene'))) start(+params.get('scene'), ['旅人'], true)
