import { createView } from './view.js'
import { createAudio } from './audio.js'
import { createHud } from './hud.js'
import { bank, tripleBank, choose, deal, remember, warmAnswers } from './quiz.mjs'
import { Journey, zones, launchTime, contactTime, tuning, startCue, chute } from './ride.mjs'
import { data, save, record, ranks, records, warning } from './records.js'
import { bindControls } from './controls.js'

const room = window.AsobiRoom,
  clock = room.clock
const $ = (id) => document.getElementById(id)
const dialog = $('overlay')
const manual =
  ['localhost', '127.0.0.1'].includes(location.hostname) &&
  new URLSearchParams(location.search).get('test') === '1'
const audio = createAudio(),
  ui = createHud(zones)
let simulated = 0,
  animation,
  view,
  controls,
  waiting = false,
  at,
  deck,
  lastFrame
const now = (e) => (manual ? simulated : e ? clock.stamp(e.timeStamp) : clock.performance.now())
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
data.reduced ??= reduced
data.comfort ??= reduced
data.blur ??= reduced
data.vibration ??= true
function vibrate(n) {
  if (data.vibration && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(n)
}
const journey = new Journey(
  (phase) => {
    if (phase === 'CORRECT' || phase === 'VAULT') vibrate(35)
    if (phase === 'WRONG' && journey.stage === 4) vibrate([40, 35, 66])
    if (phase === 'RESULT') {
      ui.result(record(journey, at))
      if (warning()) $('record').append('　' + warning())
    }
  },
  (stage) => {
    const q = deck[stage]
    const book = records(journey.triple)
    book.recent = remember(book.recent, q.id)
    save()
    return q
  },
)
const pool = () => (journey.triple ? tripleBank : bank)
function setMode(triple) {
  if (journey.phase !== 'HOME' || dialog.open || journey.triple === triple) return
  journey.triple = data.triple = triple
  save()
  warmAnswers(pool()[0], records(triple).recent)
  tick(true)
}
function dismiss() {
  ui.close()
  if (clock.paused) room.resume()
}
function close() {
  if (journey.phase !== 'RESULT') return dismiss()
  if (!$('result').hidden) return home()
  ui.open('result')
}
function home() {
  dismiss()
  journey.stage = 0
  journey.ice = false
  journey.triple = !!data.triple
  journey.round = journey.q = null
  journey.practice = false
  journey.history = []
  journey.routes = []
  if (!room.levels.muted && room.levels.master && room.levels.effects) audio.unlock()
  // After a pause the context may still be resuming on the next frame.
  // Only the initial title needs an autoplay gesture.
  waiting = !lastFrame && audio.needsTap()
  journey.enter('HOME', now())
  warmAnswers(pool()[0], records(journey.triple).recent)
  tick(true)
}
function wake() {
  if (!waiting) return
  audio.unlock()
  // Even a device that fails to unlock must let the player continue.
  waiting = false
  journey.enter('HOME', now())
  tick()
}
function start(stage = 0, practice = false, retry = false, ice = false) {
  dismiss()
  audio.unlock()
  at = Date.now()
  const { recent } = records(journey.triple)
  deck = practice ? { [stage]: choose(pool()[stage], recent) } : deal(recent, Math.random, journey.triple)
  for (const q of Object.values(deck)) {
    new Set(q.images).forEach((src) => {
      const img = new Image()
      img.src = src
    })
  }
  journey.start(now(), stage, practice, practice ? ice : undefined, journey.triple)
  if (!stage && (retry || practice)) journey.next(now())
  tick(true)
}
function skip() {
  if (journey.phase === 'INTRO' || journey.phase === 'FINISH') journey.next(now())
  tick()
}
function pause() {
  if (['HOME', 'RESULT'].includes(journey.phase) || dialog.open) return
  room.pause()
  controls.sync()
  ui.open('break')
}
function answering() {
  return journey.phase === 'ANSWERING' && !clock.paused && !dialog.open
}
function select(side, e) {
  if (!answering() || !journey.select(side, now(e))) return
  vibrate(12)
  // Draw the committed panel and trigger the single lock sound immediately.
  tick()
}
function current() {
  const f = journey.frame(now())
  return {
    ...f,
    waiting,
    best: records(f.triple).best || 0,
    skip: ['INTRO', 'FINISH'].includes(f.phase),
    reduced: data.reduced,
    comfort: data.comfort,
    blur: data.blur,
  }
}
function tick(force = false) {
  if (clock.paused) return
  if (waiting && !audio.needsTap() && !dialog.open) {
    waiting = false
    journey.enter('HOME', now())
  }
  journey.tick(now(), !manual)
  const f = current()
  // Do not queue a long vibration across a pause or an abandoned run.
  if (!f.reduced && !f.comfort) {
    const from = lastFrame?.phase === f.phase && lastFrame.stage === f.stage ? lastFrame.age : 0
    const crossed = (t) => from < t && f.age >= t && f.age < t + 0.14
    if (f.phase === 'INTRO' && (crossed(startCue.snap) || crossed(chute.bottom))) vibrate(25)
    if (f.phase === 'WRONG' && f.stage === 4 && f.ice && crossed(contactTime(4))) vibrate([62, 28, 34])
    if (f.phase === 'PLUNGE' || (f.phase === 'WRONG' && f.stage < 3)) {
      if (crossed(launchTime(f.stage))) vibrate(28)
      if (crossed(contactTime(f.stage))) vibrate([62, 28, 34])
    }
    if (f.phase === 'RESCUE' && (f.ice ? lastFrame?.phase !== 'RESCUE' : crossed(tuning.rockHit)))
      vibrate([82, 26, 39])
  }
  ui.draw(f)
  if (!waiting) audio.update(f)
  if (f.phase !== 'RESULT') {
    view.draw(f, force)
    lastFrame = f
  }
}
function state() {
  const f = current()
  return {
    ...f,
    right: journey.q?.right,
    paused: clock.paused,
    until: f.phase === 'ANSWERING' ? Math.max(0, Math.round(journey.round.end - now())) : 0,
    stats: view.stats(),
    question: journey.q?.q,
  }
}
async function init() {
  const logo = $('title').querySelectorAll('img')[Number(!!data.triple)]
  const decoded = (logo.decode?.() ?? Promise.resolve()).catch(() => {})
  view = await createView($('world'), manual)
  if (data.quality) view.quality(data.qualityMax ? 2.5 : data.quality)
  // Warm the actual entrance while the loading screen is still opaque.
  // Shader compilation and image decoding must not eat the zoom.
  view.draw(current(), true)
  await decoded
  await new Promise(requestAnimationFrame)
  controls = bindControls({
    start,
    setMode,
    triple: () => journey.triple,
    ui,
    room,
    data,
    save,
    view,
    select,
    skip,
    pause,
    home,
    wake,
    isHome: () => journey.phase === 'HOME',
    close,
    answering,
    retry: () => start(journey.practice ? journey.stage : 0, journey.practice, true, journey.ice),
    rank: () => ui.ranking(ranks(journey.triple)),
    unlock: () => {
      if (journey.phase === 'HOME') audio.unlock()
    },
    redraw() {
      requestAnimationFrame(() => {
        if (lastFrame && (manual || clock.paused || journey.phase === 'RESULT')) view.still(lastFrame)
      })
    },
    dispose() {
      clock.cancelAnimationFrame(animation)
      view.dispose()
      audio.dispose()
    },
  })
  home()
  if (manual)
    window.rail = {
      state,
      step(ms = 0) {
        if (!clock.paused) simulated += ms
        tick()
        return state()
      },
    }
  else
    animation = clock.requestAnimationFrame(function loop() {
      if (journey.phase !== 'RESULT') tick()
      animation = clock.requestAnimationFrame(loop)
    })
}
init().catch((error) => {
  console.error(error)
  $('loading').textContent = '3D表示を開始できません。WebGL 2 と通信をご確認ください。'
  const retry = document.createElement('button')
  retry.textContent = '再読み込み'
  retry.onclick = () => location.reload()
  $('loading').append(retry)
})
