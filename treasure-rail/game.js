import { createView } from './view.js'
import { bank } from './quiz.mjs'
import { choose, Round, zones, gems, smooth, clamp, fork } from './ride.mjs'
import { createAudio } from './audio.js'

const $ = (key) => document.getElementById(key)
const room = window.AsobiRoom,
  clock = room.clock
const manual =
  ['localhost', '127.0.0.1'].includes(location.hostname) &&
  new URLSearchParams(location.search).get('test') === '1'
let simulated = 0,
  animation,
  lastFrame
const now = (e) => (manual ? simulated : e ? clock.stamp(e.timeStamp) : clock.performance.now())
const audio = createAudio()
const key = 'asobiroom.dev.treasure-rail.v1'
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k))
  } catch {
    return null
  }
}
const saved = read(key)
const data = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}
if (![0, 1, 1.5, 2].includes(data.quality)) data.quality = 0
if (!Number.isInteger(data.best) || data.best < 0 || data.best > 10000) data.best = 0
const player = window.asobiPlayer?.get?.() || read('asobiroom-player-v1')
const save = () => {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {}
}
const dialog = $('overlay')
let view,
  phase = '',
  since = 0,
  stage = 0,
  practice = false,
  round,
  score = 0,
  history = [],
  lockedD = 0,
  rushTime = 0,
  lastTick = -1,
  fromHome = false
let reduced = data.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches
const show = (id, yes) => {
  $(id).hidden = !yes
}
const set = (id, str) => {
  $(id).textContent = str
}
const fmt = (n) => Number(n || 0).toLocaleString('ja-JP')
const gem = (i, cls) => {
  const el = document.createElement('i')
  el.className = 'gem ' + cls
  el.style.setProperty('--color', gems[i])
  return el
}
function updateHud(collected = false) {
  set('zone', practice ? '練習 ' + (stage + 1) : 'Q ' + (stage + 1) + ' / 5')
  $('progress').replaceChildren(
    ...gems.map((_, i) =>
      gem(i, i === stage ? (collected ? 'on' : 'next') : i < stage && !practice ? 'on' : ''),
    ),
  )
  set('points', practice ? '' : fmt(score))
}
function scene(next, time) {
  phase = next
  since = time
  $('app').dataset.scene = next
  const home = phase === 'home',
    playing = !home && phase !== 'result'
  show('home', home)
  show('back', home)
  show('hud', playing)
  show('pause', playing)
  show('game', playing)
  show('intro', next === 'launch')
  show('prompt', next === 'ask')
  show('controls', next === 'ask')
  show('reveal', ['got', 'fail', 'finish'].includes(next))
  $('wipe').style.opacity = '0'
}
function openPanel(id) {
  for (const el of dialog.children) el.hidden = el.id !== id
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function closePanel() {
  dialog.close()
  if (clock.paused) room.resume()
}
function home() {
  closePanel()
  audio.music('off')
  audio.run(0)
  scene('home', now())
  view.load(0)
  round = null
  stage = 0
  set('best', fmt(data.best) + ' pt')
}
function start(i = 0, training = false) {
  audio.unlock()
  closePanel()
  score = 0
  history = []
  practice = training
  audio.music('ride')
  audio.play('start')
  launch(i, phase === 'home' && i === 0)
}
function launch(i, fly) {
  stage = i
  round = null
  fromHome = fly
  view.load(i)
  updateHud()
  const intro = $('intro')
  intro.firstElementChild.replaceWith(gem(stage, 'on'))
  intro.querySelector('small').textContent = practice
    ? 'れんしゅう'
    : stage === 4
      ? 'FINAL'
      : 'STAGE 0' + (stage + 1)
  intro.lastElementChild.textContent = zones[stage]
  scene('launch', now())
}
function syncChoice(keyboard = false) {
  for (const [index, side] of ['left', 'right'].entries())
    $(side).setAttribute('aria-pressed', String(round.side === index * 2 - 1))
  set('hint', round.side ? (keyboard ? 'Enter で決定' : 'もう一度押して決定') : '左右で進路を選ぼう')
}
function ask() {
  const recent = Array.isArray(data.recent) ? data.recent : []
  const q = choose(bank[stage], recent)
  data.recent = [...recent, q.id].slice(-70)
  save()
  set('category', q.category)
  set('question', q.q)
  for (const [i, id] of ['left', 'right'].entries()) {
    const span = $(id).querySelector('span')
    span.textContent = q.options[i]
    span.style.fontSize = Math.min(1, 5.65 / q.options[i].length) + 'em'
  }
  lastTick = -1
  scene('ask', now())
  round = new Round(q, stage, since, practice)
  syncChoice()
}
function select(side, e, keyboard = false) {
  if (phase !== 'ask' || dialog.open) return
  const time = now(e)
  if (!keyboard && side === round.side) return lock(time)
  if (!round.select(side, time)) return
  audio.play('switch')
  syncChoice(keyboard)
  if (keyboard) $(side === 1 ? 'right' : 'left').focus({ preventScroll: true })
}
function lock(time) {
  if (!round.lock(time)) return
  lockedD = round.distance(round.at)
  rushTime = (fork - lockedD) / 36
  scene('rush', round.at)
  audio.play('rush')
}
function reveal(name, sub) {
  $('reveal').firstElementChild.textContent = name
  $('reveal').lastElementChild.textContent = sub
}
function impact(time) {
  const q = round.question
  history.push({ ...q, ok: round.ok, side: round.side })
  score += round.points
  if (round.ok) {
    scene('got', time)
    updateHud(true)
    reveal('正解！', q.correct + (practice ? '' : '　+' + fmt(round.points) + ' pt'))
  } else {
    scene('fail', time)
    audio.music('off')
    audio.play('break')
    reveal(round.side ? '不正解…' : '時間切れ', '正解は「' + q.correct + '」')
  }
}
function finish() {
  scene('result', now())
  audio.run(0)
  const count = history.filter((x) => x.ok).length
  const win = round.ok
  const record = !practice && score > (data.best || 0)
  if (!practice) {
    if (record) data.best = score
    if (win) data.clears = (data.clears || 0) + 1
    save()
  }
  const name = (!player?.loggedOut && player?.name) || '探検家'
  set('player', practice ? 'れんしゅう　' + zones[stage] : String(name).slice(0, 16) + ' の冒険記録')
  $('result').querySelector('h2').textContent = practice
    ? win
      ? '正解！'
      : 'もう一息！'
    : win
      ? '秘宝ゲット！'
      : '冒険終了！'
  $('won').replaceChildren(
    ...gems.map((_, i) => gem(i, (practice ? i === stage && win : i < count) ? 'on' : '')),
  )
  set(
    'summary',
    practice ? '答え合わせ' : count + ' / 5 問正解　' + fmt(score) + ' pt' + (record ? '　自己ベスト！' : ''),
  )
  $('log').replaceChildren(
    ...history
      .slice()
      .reverse()
      .map((q) => {
        const item = document.createElement('article')
        if (!q.ok) item.className = 'miss'
        const correct = document.createElement('strong'),
          note = document.createElement('small')
        correct.textContent =
          (q.ok ? '○ ' : '× ') +
          q.correct +
          (!q.ok ? '　（' + (q.side ? '選択　' + q.wrong : '未選択') + '）' : '')
        note.textContent = q.note
        item.append(q.q, correct, note)
        return item
      }),
  )
  show('review', practice)
  openPanel('result')
  $('retry').focus({ preventScroll: true })
  $('log').scrollTop = 0
}
function pause() {
  if (['home', 'result'].includes(phase) || dialog.open) return
  room.pause()
  for (const k of ['music', 'effects']) $(k).value = room.levels[k]
  $('motion').checked = reduced
  $('quality').value = data.quality || 0
  openPanel('break')
}
function updateMute() {
  const silent = room.levels.muted
  $('mute')
    .querySelector('use')
    .setAttribute('href', silent ? '#silent' : '#sound')
  $('mute').setAttribute('aria-label', silent ? '音を出す' : '消音')
}
function controls() {
  for (const [i, title] of zones.entries()) {
    const b = document.createElement('button')
    b.append(gem(i, 'on'), title)
    b.onclick = () => start(i, true)
    $('stages').append(b)
  }
  $('start').onclick = () => start()
  $('help').onclick = () => openPanel('guide')
  $('retry').onclick = () => start(practice ? stage : 0, practice)
  $('practice').onclick = $('review').onclick = () => openPanel('training')
  $('pause').onclick = pause
  $('left').onclick = (e) => select(-1, e)
  $('right').onclick = (e) => select(1, e)
  $('mute').onclick = () => {
    room.setVolume('muted', !room.levels.muted)
    if (!room.levels.muted) {
      audio.unlock()
      audio.play('tap')
    }
    updateMute()
  }
  updateMute()
  addEventListener('storage', updateMute)
  for (const k of ['music', 'effects'])
    $(k).oninput = (e) => {
      room.setVolume(k, +e.target.value)
      room.setVolume('muted', false)
      updateMute()
    }
  $('motion').onchange = (e) => {
    data.reduced = reduced = e.target.checked
    save()
  }
  $('quality').onchange = (e) => {
    view.quality((data.quality = +e.target.value))
    save()
  }
  const dismiss = () => (phase === 'result' ? home() : closePanel())
  for (const b of document.querySelectorAll('[data-home]')) b.onclick = home
  for (const b of document.querySelectorAll('[data-close]')) b.onclick = dismiss
  dialog.oncancel = (e) => {
    e.preventDefault()
    dismiss()
  }
  addEventListener('keydown', (e) => {
    if (e.repeat) {
      if (['Enter', 'Space'].includes(e.code)) e.preventDefault()
      return
    }
    if (dialog.open || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') {
      // The default action would cancel the dialog opened by this same key.
      e.preventDefault()
      return pause()
    }
    if (phase !== 'ask') return
    if (['ArrowLeft', 'KeyA'].includes(e.code)) select(-1, e, true)
    else if (['ArrowRight', 'KeyD'].includes(e.code)) select(1, e, true)
    else if (e.key === 'Enter' && e.target !== $('pause') && e.target !== $('mute')) lock(now(e))
    else return
    e.preventDefault()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  addEventListener('blur', pause)
  addEventListener('pagehide', (e) => {
    if (e.persisted) {
      pause()
      return
    }
    clock.cancelAnimationFrame(animation)
    view.dispose()
    audio.dispose()
  })
  $('world').addEventListener('webglcontextlost', pause)
  addEventListener('resize', () => {
    if (!lastFrame || !(clock.paused || phase === 'result')) return
    requestAnimationFrame(() => {
      if (clock.paused || phase === 'result') view.still(lastFrame)
    })
  })
}
function tick(time) {
  if (clock.paused || phase === 'result') return
  let age = Math.max(0, (time - since) / 1000)
  if (phase === 'launch' && age >= 1.65) {
    ask()
    time = since
    age = 0
  }
  if (phase === 'ask' && time >= round.end) lock(time)
  if (phase === 'rush' && time >= since + rushTime * 1000) scene('fork', since + rushTime * 1000)
  if (phase === 'fork') {
    const travel = round.side ? 1300 : 145
    if (time >= since + travel) impact(since + travel)
  }
  age = Math.max(0, (time - since) / 1000)
  const side = round?.side || 0
  const frame = { t: time / 1000, d: 0, speed: 0, mood: 'ride', side, turn: 0, reduced, boost: 0 }
  if (phase === 'home') Object.assign(frame, { home: 1, mood: 'idle' })
  if (phase === 'launch') {
    const k = clamp(age / 1.65)
    frame.d = 6 * k * k
    frame.speed = 7.27 * k
    frame.home = fromHome ? 1 - smooth(k * 1.18) : 0
    if (!fromHome) $('wipe').style.opacity = 1 - smooth(age * 3)
  }
  if (phase === 'ask') {
    frame.d = round.distance(time)
    frame.speed = (48 / (round.duration / 1000)) * (0.78 + (0.44 * age * 1000) / round.duration)
    const remain = Math.max(0, round.end - time)
    const tick = Math.ceil(remain / 1000)
    if (tick <= 3 && tick !== lastTick) audio.play('tick')
    lastTick = tick
    $('timer').querySelector('i').style.transform = 'scaleX(' + clamp(remain / round.duration) + ')'
    $('timer').querySelector('b').textContent = (Math.ceil(remain / 100) / 10).toFixed(1)
    $('prompt').classList.toggle('urgent', tick <= 3)
  }
  if (phase === 'rush') {
    const k = clamp(age / rushTime)
    frame.d = lockedD + (fork - lockedD) * (0.22 * k + 0.78 * smooth(k))
    frame.boost = 0.5 + Math.sin(k * Math.PI) * 0.5
    frame.speed = 8 + 42 * Math.sin(k * Math.PI)
  }
  if (phase === 'fork') {
    frame.turn = side
    frame.d = fork + 12 * age
    frame.speed = 12
    frame.boost = 0.52
  }
  if (phase === 'fail') {
    const fall = Math.max(0, age - (side ? 0.27 : 0))
    Object.assign(frame, {
      d: (side ? 69.6 : 55.74) + 12 * Math.min(age, 0.95),
      turn: side,
      crack: age,
      fall,
      mood: 'fall',
      speed: fall ? 0 : 12,
      boost: clamp(1 - age * 2),
    })
    if (age >= 1.72) return finish()
  }
  if (phase === 'got') {
    const party = Math.max(0, age - 1)
    if (age >= 1 && !round.collected) {
      audio.play('gem')
      round.collected = true
    }
    const slowing = clamp(party / 1.2)
    Object.assign(frame, {
      d: 69.6 + 12 * Math.min(1, age) + 7.2 * slowing * (2 - slowing),
      turn: side,
      success: true,
      celebrate: party,
      mood: party ? 'cheer' : 'ride',
      speed: 12 * (1 - slowing),
    })
    if (practice) {
      if (age >= 2.48) return finish()
    } else if (stage === 4) {
      if (age >= 2.3) {
        scene('finish', time)
        age = 0
        reveal('完全クリア！', '５つの宝石がそろった！')
        audio.music('win')
        audio.play('open')
      }
    } else if (age >= 2.12) {
      if (!round.warped) {
        round.warped = true
        audio.play('warp')
      }
      $('wipe').style.opacity = smooth((age - 2.12) / 0.47)
      frame.boost = clamp((age - 2.12) * 2)
      frame.d += 10 * frame.boost * frame.boost
      frame.speed += 40 * frame.boost
      if (age >= 2.65) {
        launch(stage + 1, false)
        return
      }
    }
  }
  if (phase === 'finish') {
    Object.assign(frame, { d: 88.8, turn: side, success: true, celebrate: age, finish: age, mood: 'cheer' })
    if (age >= 3.15) return finish()
  }
  audio.run(frame.speed)
  $('wind').style.opacity = reduced ? 0 : frame.boost
  lastFrame = frame
  view.draw(frame)
}
try {
  view = createView($('world'), manual)
  if (data.quality) view.quality(data.quality)
  controls()
  home()
  tick(now())
  show('loading', false)
  if (manual)
    window.rail = {
      step(ms) {
        if (!clock.paused) simulated += ms
        tick(simulated)
        return this.state()
      },
      state() {
        return {
          phase,
          stage,
          practice,
          score,
          paused: clock.paused,
          age: simulated - since,
          side: round?.side,
          right: round?.question.right,
          question: round?.question.q,
          until: round?.end - simulated,
          stats: view.stats(),
        }
      },
    }
  else
    animation = clock.requestAnimationFrame(function loop() {
      tick(now())
      animation = clock.requestAnimationFrame(loop)
    })
} catch (err) {
  console.error(err)
  set('loading', '3D表示を開始できませんでした。WebGL 2 を有効にしてください。')
}
