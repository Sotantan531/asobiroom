import { cues, panelTime, tuning } from './ride.mjs'
// All ride choreography uses the game's own clock, including a pause or a dropped frame.
const $ = (id) => document.getElementById(id)
const show = (id, on) => {
  if ($(id).hidden === !!on) $(id).hidden = !on
}
const child = (tag, text) => {
  const element = document.createElement(tag)
  element.textContent = text
  return element
}
const points = (n) => Number(n || 0).toLocaleString('ja-JP') + ' pt'
const unit = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => unit(x) ** 2 * (3 - 2 * unit(x))
const glyphs = (s) => Array.from(s).reduce((n, c) => n + (c.match(/[\x20-\x7e]/) ? 0.67 : 1), 0)
const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter('ja', { granularity: 'word' })
const answerIds = ['left', 'right']

// Provide a soft wrap on narrower displays. Avoid splitting number sequences,
// closing punctuation onto a new line, and leaving an opening quote behind.
function question(text) {
  const line = $('question')
  line.replaceChildren()
  const characters = Array.from(text)
  let split = -1
  let cost = Infinity
  if (glyphs(text) > 12) {
    const boundaries = new Set(segmenter ? Array.from(segmenter.segment(text), (x) => x.index) : [])
    for (let i = 1; i < characters.length; i++) {
      const prev = characters[i - 1],
        next = characters[i]
      if (/[「『（]/.test(prev) || /[」』）。、？！ャュョッーぁぃぅぇぉゃゅょっ]/.test(next)) continue
      if (/^[０-９0-9A-Za-zＡ-Ｚａ-ｚ]{2}$/.test(prev + next)) continue
      const gap = Math.abs(glyphs(characters.slice(0, i)) - glyphs(characters.slice(i)))
      const weight = gap + (/[はのがでともをに、。]/.test(prev) ? 0 : 2) + (boundaries.has(i) ? 0 : 8)
      if (weight < cost) {
        split = i
        cost = weight
      }
    }
  }
  line.className = split < 0 ? '' : 'wrap'
  line.style.setProperty('--length', Math.max(4, glyphs(text)))
  if (split < 0) line.textContent = text
  else {
    const a = characters.slice(0, split).join(''),
      b = characters.slice(split).join('')
    line.style.setProperty('--longer', Math.max(glyphs(a), glyphs(b)))
    line.append(child('span', a), child('span', b))
  }
}

function answers(q) {
  question(q.q)
  for (const [i, id] of answerIds.entries()) {
    const option = q.options[i]
    const button = $(id)
    const label = button.querySelector('b')
    label.textContent = option
    const width = glyphs(option)
    label.className = width <= 3 ? 'short' : width >= 6 ? 'long' : ''
    label.style.setProperty('--length', Math.max(1.5, width))
    const photo = button.querySelector('img')
    photo.hidden = !q.images?.[i]
    // When a download fails leave a full-size readable text choice.
    photo.onerror = () => {
      photo.hidden = true
    }
    if (!photo.hidden) photo.src = q.images[i]
    else photo.removeAttribute('src')
  }
}

function drawBoard(intro, age, reduced) {
  // Use the same cues as the audio, including the exact instant of impact.
  const t = intro ? age : tuning.board
  const chain = smooth((t - cues.chain) / (cues.board - cues.chain))
  const hinged = unit((t - cues.board) / (cues.slam - cues.board))
  const recoil = unit((t - cues.slam) / (cues.text - cues.slam))
  const bounce = Math.sin(recoil * Math.PI) * (1 - recoil)
  const rattle = (1 - chain) * Math.sin(t * 95) + bounce * Math.sin(t * 63)
  const links = $('chains').style
  links.setProperty('--feed', (reduced ? 0 : 100 * (chain - 1)) + '%')
  links.setProperty('--rattle', (reduced ? 0 : 12 * rattle) + '%')
  links.opacity = reduced ? chain : 1
  show('card', t >= cues.board)
  const card = $('card').style
  const angle = 84 * (hinged * hinged - 1) - 14 * bounce
  card.transform = reduced || t >= cues.text ? '' : 'perspective(120dvh) rotateX(' + angle + 'deg)'
  card.opacity = reduced ? hinged : 1
  card.filter = reduced || t < cues.slam || t >= cues.text ? '' : 'brightness(' + (1.55 - recoil * 0.55) + ')'
  show('question', t >= cues.text)
  const pop = 1 - smooth((t - cues.text) / 0.15)
  $('question').style.transform = reduced || !pop ? '' : 'scale(' + (1 + 0.045 * pop) + ')'
}

function drawChoice(phase, side, age, reduced) {
  const intro = phase === 'QUESTION_INTRO'
  const locked = phase === 'ANSWER_LOCKED'
  drawBoard(intro, age, reduced)
  show('controls', !intro || age >= cues.choices)
  // Let both panels settle before the countdown and input become active.
  const arrive = intro ? smooth((age - cues.choices) / (tuning.board - cues.choices - 0.06)) : 1
  const depart = locked ? smooth(age / 0.34) : 0
  const fade = locked ? smooth((age - panelTime(side) + 0.17) / 0.17) : 0
  const depth = reduced ? 0 : 1 - arrive
  $('prompt').style.opacity = 1 - fade

  for (const [i, id] of answerIds.entries()) {
    const picked = locked && side === i * 2 - 1
    const button = $(id)
    const active = String(picked)
    if (button.getAttribute('aria-pressed') !== active) button.setAttribute('aria-pressed', active)
    const disabled = phase !== 'ANSWERING'
    if (button.disabled !== disabled) button.disabled = disabled
    const amount = picked ? 1 - depart : 1 + (reduced ? 0 : depart * 2)
    const sign = i * 2 - 1
    button.style.setProperty('--shift', sign * amount * (1 - depth * 0.825))
    button.style.opacity = arrive * (1 - (picked ? fade : depart))
    // Drop the selected image a little as it grows to clear the lower chain.
    const zoom = 1 - 0.86 * depth + (picked ? 0.027 + depart * 0.11 : 0) - fade * 0.18
    const drop = depth * 14 + (picked ? depart * 8 : 0)
    button.style.transform = reduced
      ? ''
      : `translateY(${drop}%) perspective(120cqh) scale(${zoom}) rotateY(${sign * depth * 36}deg)`
  }
}

function failureLetters(time, reduced) {
  const heading = $('reveal').querySelector('strong')
  if (!heading.firstElementChild) {
    heading.replaceChildren(
      ...Array.from('GAME OVER', (letter) => {
        if (letter === ' ') return letter
        const face = child('i', letter)
        face.dataset.letter = letter
        return face
      }),
    )
  }
  // Keep opacity, position and the final still on the same clock as the fall.
  for (const [i, face] of Array.from(heading.children).entries()) {
    const t = reduced ? 1 : unit((time - i * 0.047) / 0.17)
    const impact = smooth(t / 0.65)
    const scale = 0.46 + 0.66 * impact - 0.12 * smooth((t - 0.65) / 0.35)
    face.style.opacity = smooth(t / 0.4)
    face.style.transform = reduced ? '' : `translateY(${-39 * (1 - impact)}%) scale(${scale})`
  }
}

function drawTime(remain, reduced) {
  const value = Math.min(5, Math.max(1, Math.ceil(remain)))
  const clock = $('timer')
  if (clock.textContent !== String(value)) {
    clock.textContent = value
    clock.style.backgroundPositionY = (value - 1) * 25 + '%'
  }
  // Constrain the pulse to the centre gap, even at the opening tick.
  const hit = reduced ? 0 : 1 - smooth((value - remain) / 0.17)
  const scale = 'scale(' + (1 - 0.13 * hit) + ')'
  if (clock.style.transform !== scale) clock.style.transform = scale
}

export function createHud(zones) {
  const dialog = $('overlay')
  // Keep real text until the embossed five-frame sprite has loaded.
  const digits = new Image()
  digits.onload = () => $('timer').classList.add('gold-digit')
  digits.src = './ui/timer.webp'
  const plates = zones.map((zone, i) => {
    const stageButton = child('button', zone)
    stageButton.dataset.stage = i
    stageButton.prepend(child('b', i + 1))
    $('stages').append(stageButton)
    const plate = child('b', i + 1)
    $('progress').append(plate)
    return plate
  })
  let lastPhase, lastStage, lastBest, lastQuestion

  function open(id) {
    const settings = id === 'settings'
    if (settings || id === 'break') {
      id = 'break'
      $('break').querySelector('h2').textContent = settings ? '設定' : '一時停止'
      $('break').querySelector('[data-close]').textContent = settings ? '戻る' : '続ける'
      $('break').querySelector('[data-home]').hidden = settings
    }
    for (const el of dialog.children) el.hidden = el.id !== id
    dialog.setAttribute('aria-labelledby', id + 'Heading')
    $(id).querySelector('h2').id = id + 'Heading'
    if (!dialog.open) dialog.showModal()
    const first = $(id).querySelector(
      id === 'result' ? '#retry' : id === 'break' ? '[data-close]' : 'button:not([hidden])',
    )
    first?.focus({ preventScroll: true })
    dialog.scrollTop = 0
  }

  function ranking(list) {
    $('ranklist').replaceChildren(
      ...list.map((row, i) => {
        const entry = document.createElement('li')
        entry.append(
          child('b', i + 1),
          child('span', row.name || '探検家'),
          child('strong', points(row.score)),
        )
        return entry
      }),
    )
    open('ranks')
  }

  function result({ name, practice, score, best, clears, record, history }) {
    const count = history.filter((q) => q.ok).length
    const won = !!history.at(-1)?.ok
    $('player').textContent = practice ? '練習' : (name || '探検家') + ' の冒険記録'
    $('result').querySelector('h2').textContent = practice
      ? won
        ? '正解！'
        : 'もう一息！'
      : won
        ? '完全クリア！'
        : history.at(-1)?.side
          ? '冒険終了'
          : '時間切れ'
    show('summary', !practice)
    $('summary').textContent = practice ? '' : count + ' / 5 問正解　' + points(score)
    show('record', !practice)
    $('record').replaceChildren(
      child('span', (record ? '自己ベスト更新！ ' : '自己ベスト ') + points(best)),
      child('span', '完全クリア ' + (clears || 0) + ' 回'),
    )
    $('log').replaceChildren(
      ...history.map((q, i) => {
        const item = document.createElement('article')
        if (!q.ok) item.className = 'miss'
        const correct = child(
          'strong',
          (q.ok ? '○ ' : '× 正解は ') +
            q.correct +
            (q.ok ? '' : q.side ? '　（選択　' + q.wrong + '）' : '　（未選択）'),
        )
        item.append((practice ? '' : i + 1 + '. ') + q.q, correct, child('small', q.note))
        return item
      }),
    )
    show('review', practice)
    $('result').querySelector('[data-ranks]').hidden = practice
    open('result')
    $('log').scrollTop = 0
  }

  function draw({ phase, stage, practice, age, remain, side, q, best, skip, reduced, comfort }) {
    reduced ||= comfort
    const home = phase === 'HOME',
      playing = !home && phase !== 'RESULT'
    const panels = ['QUESTION_INTRO', 'ANSWERING', 'ANSWER_LOCKED'].includes(phase)
    const correct = phase === 'CORRECT'
    const changed = phase !== lastPhase || stage !== lastStage
    if (changed) {
      $('app').dataset.scene = phase
      show('loading', false)
      show('home', home)
      document.querySelector('header').hidden = !home
      show('game', playing)
      show('prompt', panels)
      if (!panels) show('controls', false)
      show('timer', phase === 'ANSWERING')
      show('practiceTag', practice)
      show('reveal', false)
      show('stamp', correct)
      if (playing) {
        const secured = correct || phase === 'TRANSITION' || phase === 'FINISH'
        for (const [i, plate] of plates.entries()) {
          const done = (i < stage && !practice) || (i === stage && secured)
          plate.className = done ? 'done' : i === stage ? 'current' : ''
          if (i === stage) plate.setAttribute('aria-current', 'step')
          else plate.removeAttribute('aria-current')
        }
      }
    }
    if (home && (changed || lastBest !== best)) {
      $('best').textContent = points(best)
      lastBest = best
    }
    show('skip', skip && playing)
    if (panels && q && q !== lastQuestion) {
      answers(q)
      lastQuestion = q
    }
    if (panels && (phase !== 'ANSWERING' || changed)) drawChoice(phase, side, age, reduced)
    if (phase === 'ANSWERING') drawTime(remain, reduced)
    if (
      correct ||
      phase === 'FINISH' ||
      (phase === 'WRONG' && age >= 1.6) ||
      (phase === 'ANSWER_LOCKED' && !side)
    ) {
      const clear = phase === 'FINISH'
      const fail = phase === 'WRONG'
      const time = fail ? age - 1.6 : age
      if ($('reveal').hidden) {
        show('reveal', true)
        $('reveal').querySelector('strong').textContent = correct
          ? ''
          : clear
            ? '完全クリア！'
            : fail
              ? 'GAME OVER'
              : '時間切れ'
        $('reveal').querySelector('span').textContent = fail && !side ? '時間切れ' : ''
      }
      if (fail) failureLetters(time, reduced)
      if (correct) {
        // The ring dissipates before the highlight crosses the embossed type.
        const style = $('reveal').style
        style.setProperty('--shock', reduced ? 1 : smooth(time / 0.43))
        style.setProperty('--reflection', reduced ? 0 : smooth((time - 0.19) / 0.58))
      }
      const fade = correct ? 1 - smooth((time - 0.91) / 0.47) : 1
      const punch = 1 + 0.16 * Math.exp(-8 * time) * Math.sin(24 * time)
      $('reveal').style.opacity = smooth(time / 0.065) * fade
      $('reveal').style.transform =
        reduced || fail ? '' : 'scale(' + punch * (0.64 + 0.36 * smooth(time / 0.11)) + ')'
    }
    lastPhase = phase
    lastStage = stage
  }
  return { open, close: () => dialog.close(), draw, result, ranking }
}
