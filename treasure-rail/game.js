import { createView } from './view.js'
import { createAudio } from './audio.js'
import { createHud } from './hud.js'
import { bank, choose, warmAnswers } from './quiz.mjs'
import { Journey, zones, lavaPits, tuning } from './ride.mjs'
import { data, save, record, ranks, warning } from './records.js'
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
    if (phase === 'CORRECT') vibrate(35)
    if (phase === 'WRONG' && !lavaPits[journey.stage]) vibrate([40, 35, 66])
    if (phase === 'RESULT') {
      ui.result(record(journey, at))
      if (warning()) $('record').append('　' + warning())
    }
  },
  (stage) => {
    const q = deck[stage]
    data.debutMask = (data.debutMask || 0) | (1 << stage)
    data.recent = [...(data.recent || []), q.id].slice(-70)
    save()
    return q
  },
)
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
  journey.round = journey.q = null
  journey.practice = false
  journey.history = []
  journey.routes = []
  journey.enter('HOME', now())
  warmAnswers(bank[0], data.recent)
  tick(true)
}
function start(stage = 0, practice = false, retry = false) {
  dismiss()
  audio.unlock()
  at = Date.now()
  deck = bank.map((pool, i) => choose(pool, data.debutMask & (1 << i) ? data.recent || [] : []))
  for (const [i, q] of deck.entries()) {
    if (practice && i !== stage) continue
    q.images?.forEach((src) => {
      const img = new Image()
      img.src = src
    })
  }
  journey.start(now(), stage, practice)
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
    best: data.best || 0,
    skip: ['INTRO', 'FINISH'].includes(f.phase),
    reduced: data.reduced,
    comfort: data.comfort,
    blur: data.blur,
  }
}
function tick(force = false) {
  if (clock.paused) return
  journey.tick(now(), !manual)
  const f = current()
  // Do not queue a long vibration across a pause or an abandoned run.
  if (f.phase === 'WRONG' && lavaPits[f.stage] && !f.reduced && !f.comfort) {
    const { launch, contact } = lavaPits[f.stage]
    const from = lastFrame?.phase === 'WRONG' && lastFrame.stage === f.stage ? lastFrame.age : 0
    const crossed = (t) => from < t && f.age >= t && f.age < t + 0.14
    if (crossed(launch)) vibrate(28)
    if (crossed(contact)) vibrate([62, 28, 34])
  }
  if (f.phase === 'RESCUE' && !f.reduced && !f.comfort) {
    const from = lastFrame?.phase === 'RESCUE' ? lastFrame.age : 0
    if (from < tuning.rockHit && f.age >= tuning.rockHit && f.age < tuning.rockHit + 0.14)
      vibrate([55, 24, 27])
  }
  ui.draw(f)
  if (f.phase !== 'RESULT') {
    view.draw(f, force)
    lastFrame = f
  }
  audio.update(f)
}
function state() {
  const f = current()
  return {
    ...f,
    right: journey.q?.right,
    paused: clock.paused,
    until: Math.round(f.remain * 1000),
    stats: view.stats(),
    question: journey.q?.q,
  }
}
async function init() {
  view = await createView($('world'), manual)
  if (data.quality) view.quality(data.qualityMax ? 2.5 : data.quality)
  controls = bindControls({
    start,
    ui,
    room,
    data,
    save,
    view,
    select,
    skip,
    pause,
    home,
    close,
    answering,
    retry: () => start(journey.practice ? journey.stage : 0, journey.practice, true),
    rank: () => ui.ranking(ranks),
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
