import {
  cues,
  countAt,
  boardTime,
  finalCue,
  panelTime,
  tuning,
  verdictCue,
  gameOverAt,
  titleCue,
  startCue,
} from './ride.mjs'
import { answerLines, tripleLines } from './quiz.mjs'
import { CENTER, chosenLabel, direction, lanes } from './choices.mjs'
import { comparisons } from './comparisons.mjs'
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
const names = { [-1]: 'left', [CENTER]: 'middle', 1: 'right' }

// The vanishing point is in the tunnel, below the centre of the final sign.
// Project the board from there and catch it on a short, damped recoil.
function drawTitle(age, reduced, waiting) {
  const sign = $('title').style
  const menu = $('menu').style
  show('wake', waiting)
  const t = waiting ? 0 : age
  const { appear, hit, settle } = titleCue
  const p = unit((t - appear) / (hit - appear))
  const impact = Math.max(0, t - hit)
  const flight = (0.33 * p) / (1 - 0.67 * p)
  const ring = Math.cos(impact * 35) * Math.exp(-11 * impact)
  const scale = 0.037 + flight * (0.963 + 0.065 * ring)
  const depth = 1 - flight
  const lift = 'calc((55dvh - var(--top) - var(--title-top) - 50%) * ' + depth + ')'
  const pulse = reduced || t < hit ? 0 : 1 - smooth(impact / 0.325)
  sign.opacity = reduced ? smooth((t - hit + 0.22) / 0.22) : smooth(p / 0.16)
  sign.transform =
    reduced || t >= settle
      ? ''
      : 'translateY(' + lift + ') perspective(110dvh) rotateX(' + depth * 13 + 'deg) scale(' + scale + ')'
  sign.setProperty('--strike', pulse)
  sign.setProperty('--rays', pulse ? 'block' : 'none')
  sign.setProperty('--flare', 1 + (1 - pulse) * 0.21)
  const reveal = smooth((t - hit) / 0.24)
  menu.visibility = reveal ? '' : 'hidden'
  menu.opacity = reveal
  menu.transform = reduced || reveal === 1 ? '' : 'translateY(' + (1 - reveal) * 2.4 + 'dvh)'
}

// Provide a soft wrap on narrower displays. Avoid splitting number sequences,
// closing punctuation onto a new line, and leaving an opening quote behind.
function wrap(text, limit) {
  const characters = Array.from(text)
  let split = -1
  let cost = Infinity
  if (glyphs(text) > limit) {
    const boundaries = new Set(segmenter ? Array.from(segmenter.segment(text), (x) => x.index) : [])
    for (let i = 1; i < characters.length; i++) {
      const prev = characters[i - 1],
        next = characters[i]
      if (/[「『（]/.test(prev) || /[」』）。、？！ャュョッーぁぃぅぇぉゃゅょっ]/.test(next)) continue
      if (limit <= 5 && /[〜～・]/.test(next)) continue
      if (/^[０-９0-9A-Za-zＡ-Ｚａ-ｚ]{2}$/.test(prev + next)) continue
      const gap = Math.abs(glyphs(characters.slice(0, i)) - glyphs(characters.slice(i)))
      const weight =
        gap * (limit <= 5 ? 3 : 1) +
        (/[はのがでともをに、。〜～]/.test(prev) ? 0 : 2) +
        (boundaries.has(i) ? 0 : 8)
      if (weight < cost) {
        split = i
        cost = weight
      }
    }
  }
  return split < 0 ? [text] : [characters.slice(0, split).join(''), characters.slice(split).join('')]
}

function question(text) {
  const line = $('question')
  line.replaceChildren()
  const [a, b] = wrap(text, 12)
  line.className = b ? 'wrap' : ''
  line.style.setProperty('--length', Math.max(4, glyphs(text)))
  if (!b) line.textContent = text
  else {
    line.style.setProperty('--longer', Math.max(glyphs(a), glyphs(b)))
    line.append(child('span', a), child('span', b))
  }
}

function answers(q) {
  question(q.q)
  const signs = $('controls')
  signs.dataset.tone = q.tone || ''
  signs.dataset.art = q.art || ''
  const clearPhoto = (photo) => {
    photo.onerror = null
    photo.hidden = true
    photo.removeAttribute('src')
    photo.parentElement.style.removeProperty('--photo')
  }
  // A missing image should never give away which card is correct.
  const fallback = () => signs.querySelectorAll('img').forEach(clearPhoto)
  const triple = q.options.length === 3
  show('middle', triple)
  if (!triple) {
    $('middle').disabled = true
    $('middle').setAttribute('aria-pressed', 'false')
    clearPhoto($('middle').querySelector('img'))
  }
  for (const [i, side] of lanes(triple).entries()) {
    const option = q.options[i]
    const button = $(names[side])
    const label = button.querySelector('b')
    const lines = triple
      ? tripleLines(option)
      : q.images && q.art !== 'caption'
        ? [option]
        : answerLines(option)
    label.replaceChildren(...lines.map((line) => child('span', line)))
    button.setAttribute('aria-label', option)
    const width = Math.max(...lines.map(glyphs))
    label.className = lines.length > 1 && triple ? 'stacked' : width <= 3 ? 'short' : width >= 6 ? 'long' : ''
    label.style.setProperty('--length', Math.max(1.5, width))
    const photo = button.querySelector('img')
    const src = q.images?.[i]
    if (!src) {
      clearPhoto(photo)
      continue
    }
    photo.onerror = () => {
      if (photo.getAttribute('src') === src) fallback()
    }
    photo.hidden = false
    photo.src = src
    if (q.art === 'wide') photo.parentElement.style.setProperty('--photo', 'url(' + src + ')')
    else photo.parentElement.style.removeProperty('--photo')
  }
}

// Only use the already revealed question and its original ordering. If
// one of the pictures failed, the printed labels still identify both sides.
function explain(q) {
  const board = $('explanation')
  const pair = comparisons[q.id]
  board.className = pair ? 'compare' : 'detail'
  board.replaceChildren()
  const order = lanes(q.options.length === 3)
  const choices = pair ? [0, 1] : [order.indexOf(q.right)]
  for (const i of choices) {
    const option = q.options[i]
    const correct = option === q.correct
    const section = child('div', '')
    const label = child('div', '')
    label.className = 'caption'
    const photo = $(names[order[i]]).querySelector('img')
    if (
      q.images &&
      (!pair || q.images[0] !== q.images[1]) &&
      !photo.hidden &&
      photo.complete &&
      photo.naturalWidth &&
      photo.getAttribute('src') === q.images[i]
    ) {
      const copy = photo.cloneNode()
      copy.onerror = () => copy.remove()
      label.append(copy)
    }
    const preset = answerLines(option)
    const lines = order.length === 3 ? tripleLines(option) : preset.length > 1 ? preset : wrap(option, 5)
    const name = child('b', '')
    name.append(...lines.map((part) => child('span', part)))
    name.style.setProperty('--chars', Math.max(...lines.map(glyphs)))
    label.append(name)
    section.append(label)
    if (pair) {
      const value = pair[correct ? 0 : 1]
      const main = child('strong', '')
      const parts = value.match(/^(約)?([0-9.,]+)(.*)$/)
      if (parts) {
        const [, estimate, amount, unit] = parts
        main.append(child('small', estimate || ''), amount, child('small', unit))
      } else main.textContent = value
      main.style.setProperty('--chars', glyphs(value))
      section.append(main)
      if (i === 1 && pair[2]) {
        section.className = 'noted'
        section.style.setProperty('--foot', glyphs(pair[2]))
        section.append(child('em', pair[2]))
      }
    } else {
      const info = child('p', q.note)
      info.style.setProperty('--chars', glyphs(q.note))
      section.append(info)
    }
    board.append(section)
  }
}

function drawVerdict(time, reduced) {
  const { hit, glint, shine } = verdictCue
  const stamp = $('stamp')
  const zoom = reduced ? 1 : unit(time / hit)
  const out = reduced ? 0 : smooth(1 - (tuning.correct - time) / 0.11)
  const scale = 0.09 + 0.91 * zoom + out * 0.25
  // Follow the vanishing point up from 55% to 43% of the frame, then
  // hold the enamel perfectly still until the hard cut to the facts.
  stamp.style.transform = reduced
    ? ''
    : 'translateY(' + (12 * (1 - zoom) + out * 3) + 'cqh) scale(' + scale + ')'
  const sparkle = unit((time - glint) / shine)
  const light = reduced ? 0 : smooth(sparkle / 0.21) * smooth((1 - sparkle) / 0.28)
  const star = stamp.querySelector('.flash')
  star.style.opacity = light
  star.setAttribute('transform', 'rotate(' + (-56 + 224 * sparkle) + ') scale(' + light + ')')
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

function drawChoice(phase, stage, side, age, reduced, triple) {
  const intro = phase === 'QUESTION_INTRO'
  const locked = phase === 'ANSWER_LOCKED'
  drawBoard(intro, age, reduced)
  const last = stage === 4
  const start = last ? finalCue.reveal : cues.choices
  show('controls', !intro || age >= start)
  // Show the small cards early, then leave 60 ms at full size before the first beat.
  const flight = intro ? unit((age - start) / (boardTime(stage) - start - 0.06)) : 1
  const arrive = smooth(flight)
  const visible = reduced ? arrive : smooth(flight / (last ? 0.55 : 0.24))
  const depart = locked ? smooth(age / 0.34) : 0
  const fade = locked ? smooth((age - panelTime(side) + 0.17) / 0.17) : 0
  // Scale each face about its own centre. Only a committed choice moves sideways.
  const scale = 1 - (1 - arrive) * (last ? 0.91 : 0.94) - fade * 0.18
  $('prompt').style.opacity = 1 - fade

  for (const lane of lanes(triple)) {
    const picked = locked && side === lane
    const button = $(names[lane])
    const active = String(picked)
    if (button.getAttribute('aria-pressed') !== active) button.setAttribute('aria-pressed', active)
    const disabled = phase !== 'ANSWERING'
    if (button.disabled !== disabled) button.disabled = disabled
    const amount = picked ? 1 - depart : 1 + (reduced ? 0 : depart * 2)
    button.style.setProperty('--shift', direction(lane) * amount)
    button.style.opacity = visible * (1 - (picked ? fade : depart))
    button.style.transform = reduced || scale === 1 ? '' : `scale(${scale})`
  }
}

function vector(parent, name, attributes) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name)
  for (const [attribute, value] of Object.entries(attributes)) element.setAttribute(attribute, value)
  parent.append(element)
  return element
}

// Project the sides of the casting towards the middle of the screen.
function castLetter(letter, i, gold = false) {
  const face = child('i', letter)
  const svg = vector(face, 'svg', { 'aria-hidden': true, viewBox: '0 0 100 100' })
  const die = '#die-' + letter
  const x = gold ? (3 - i) * 0.61 : 1.5 - (i % 4)
  const y = gold ? 1.55 : i < 4 ? 1.47 : -0.86
  const metal = gold ? 'url(#gold-depth)' : 'url(#steel-depth)'
  face.style.zIndex = Math.abs(x) > 1 ? 2 : 1
  for (let n = 10; n >= 1; n--) {
    const scale = 1 - 0.012 * n
    const transform = `translate(${(x * 1.2 + 0.6) * n} ${(y + 0.6) * n}) scale(${scale})`
    vector(svg, 'use', {
      href: die,
      transform,
      fill: metal,
      stroke: n === 10 ? '#291a24' : metal,
      'stroke-width': 9,
    })
  }
  for (const [fill, stroke, width] of gold
    ? [
        ['#481408', '#381006', 12],
        ['#bf4f03', '#fffdd5', 9],
        ['url(#bullion)', '#9f3600', 4.7],
        ['url(#polish)', '#ffffae', 1.3],
      ]
    : [
        ['#24030f', '#351529', 11],
        ['#8a0316', 'url(#steel-rim)', 8.8],
        ['url(#enamel)', '#780213', 2.6],
        ['url(#polish)', '#ffb9a1', 0.86],
      ])
    vector(svg, 'use', { href: die, fill, stroke, 'stroke-width': width, 'paint-order': 'stroke fill' })
  // Tiny chips on the enamel corners expose the steel below.
  const [cx, cy, size] = [
    [16, 69, 0.44],
    [32, 9, 0.84],
    [86, 88, -0.6],
    [23, 75, 0.44],
    [28, 90, 0.56],
    [69, 88, -0.36],
    [25, 83, 0.72],
    [83, 87, -0.81],
  ][i]
  if (!gold)
    vector(svg, 'use', {
      href: '#chips',
      transform: `translate(${cx} ${cy}) scale(${size} ${Math.abs(size)})`,
    })
  const shine = vector(svg, 'linearGradient', { id: 'sweep-' + i, href: '#sheen' })
  vector(svg, 'use', { href: die, fill: 'url(#sweep-' + i + ')' })
  const star = vector(svg, 'use', { href: '#glint', x: x > 0 ? 19 : 79, y: i === 0 || i === 4 ? 11 : 4 })
  const spray = vector(svg, 'g', {})
  vector(spray, 'use', {
    href: '#sparks',
    transform: `translate(20 96) scale(-1 1) rotate(${i % 2 ? 13 : -9})`,
  })
  vector(spray, 'use', { href: '#sparks', transform: `translate(80 96) rotate(${i % 2 ? -12 : 20})` })
  return { face, shine, star, spray }
}

function createFailure() {
  let letters,
    held = false
  const { letterImpact, letterStep } = tuning
  const slam = letterImpact + letterStep * 7
  return (time, reduced) => {
    const heading = $('reveal').querySelector('strong')
    if (!letters) letters = Array.from('GAMEOVER', castLetter)
    if (heading.firstElementChild !== letters[0].face) {
      const faces = letters.map((item) => item.face)
      faces.splice(4, 0, ' ')
      heading.replaceChildren(...faces)
    }
    // The last still has no changing SVG attributes.
    const sweep = unit((time - slam - 0.265) / 0.67)
    const settled = reduced || sweep === 1
    if (settled && held) return
    held = settled
    for (const [i, { face, shine, star, spray }] of letters.entries()) {
      const t = time - i * letterStep
      const contact = t - letterImpact
      face.style.opacity = reduced ? 1 : smooth(t / 0.055)
      if (!reduced && t < 0) continue
      const descent = unit(t / letterImpact)
      const air = 1 - descent * (0.48 + 0.52 * descent)
      const recoil = unit(contact / 0.19)
      const bounce = Math.sin(Math.PI * recoil)
      const squash = 0.082 * Math.sin(Math.PI * unit(contact / 0.087))
      const tilt = (i % 2 === 0 ? -1 : 1) * (air * 12 - bounce * 2)
      const scale = 1 + air * 0.22
      face.style.transform = settled
        ? ''
        : `translateY(${-air * 140 - bounce * 10}%) perspective(4em) rotateX(${air * 49}deg) rotateZ(${tilt}deg) scale(${scale + squash},${scale - squash})`
      // Hot filings spray from the lower corners on each individual strike.
      const burst = unit(contact / (i === 7 ? 0.36 : 0.27))
      spray.setAttribute('opacity', reduced ? 0 : smooth(burst / 0.08) * (1 - smooth(burst)))
      if (!reduced && burst > 0 && burst < 1) {
        const size = 0.96 + burst * (i === 7 ? 1.18 : 0.69)
        spray.setAttribute(
          'transform',
          `translate(50 ${96 + 8 * burst * burst}) scale(${size}) translate(-50 -96)`,
        )
      }
      // A single reflection crosses both rows after the last letter lands.
      const pos = settled ? -120 : 590 * sweep - (i % 4) * 100 - (i < 4 ? 95 : 138)
      shine.setAttribute('gradientTransform', `translate(${pos} 0)`)
      const flare = smooth(1 - Math.abs(pos + (i % 4 < 2 ? 3 : -60)) / 60)
      star.setAttribute('opacity', flare)
    }
  }
}

// Gold letters fly out from the chest and settle in a single row. Run the
// highlight only once, leaving the treasure visible below it until results.
function createClear() {
  let letters,
    held = false
  return (time, reduced) => {
    const heading = $('reveal').querySelector('strong')
    letters ??= Array.from('CLEARED', (letter, i) => castLetter(letter, i, true))
    if (heading.firstElementChild !== letters[0].face) heading.replaceChildren(...letters.map((l) => l.face))
    const sweep = smooth((time - 0.74) / 0.98)
    const settled = reduced || sweep === 1
    if (held && settled) return
    held = settled
    for (const [i, { face, shine, star, spray }] of letters.entries()) {
      const t = time - i * 0.062
      const flight = 1 - smooth(t / 0.275)
      const contact = Math.max(0, t - 0.275)
      const bounce = Math.sin(contact * 27) * Math.exp(-10 * contact)
      const scale = 1 - 0.84 * flight + 0.21 * bounce
      face.style.opacity = reduced ? 1 : smooth(t / 0.1)
      face.style.transform = settled
        ? ''
        : `translate(${(3 - i) * flight * 91}%,${flight * 157 - bounce * 13}%) perspective(4em) rotateX(${-63 * flight}deg) scale(${scale})`
      const burst = unit(contact / 0.39)
      spray.setAttribute('opacity', reduced ? 0 : smooth(burst / 0.09) * (1 - smooth(burst)))
      if (!settled && burst > 0 && burst < 1)
        spray.setAttribute(
          'transform',
          `translate(50 ${96 + burst * burst * 23}) scale(${0.76 + 1.07 * burst}) translate(-50 -96)`,
        )
      const pos = settled ? -120 : sweep * 906 - i * 100 - 131
      shine.setAttribute('gradientTransform', `translate(${pos} 0)`)
      star.setAttribute('opacity', smooth(1 - Math.abs(pos - (i < 3 ? 1 : 59)) / 50))
    }
  }
}

function drawTime(clock, remain, reduced, leave = 0) {
  const value = countAt(remain)
  if (clock.textContent !== String(value)) {
    clock.textContent = value
    clock.style.backgroundPositionY = (value - 1) * 25 + '%'
  }
  // Come into focus with the two pulses, hold still, then fly through.
  // Leave a clear frame between digits, even at 30 fps.
  const age = value * tuning.beat - remain
  const approach = (1 - unit(age / 0.105)) ** 3
  const exit = unit((age - tuning.beat + 0.22) / 0.18)
  const fly = exit + (1 - exit) * leave
  const scale = 1 - 0.6 * approach + 0.31 * fly
  const opacity = smooth(age / 0.075) * (1 - smooth(fly))
  clock.style.transform = reduced ? '' : 'scale(' + scale + ')'
  clock.style.opacity = reduced ? 1 : opacity
}

export function createHud(zones) {
  const failureLetters = createFailure()
  const clearLetters = createClear()
  const dialog = $('overlay')
  // Keep real text until the embossed five-frame sprite has loaded.
  const digits = new Image()
  digits.onload = () => {
    $('timer').classList.add('enamel-digit')
    $('countExit').classList.add('enamel-digit')
  }
  digits.src = './ui/count.svg'
  // Practice explicitly selects the scenery. Both middle courses share
  // the same two question pools, scoring rules and progress lamps.
  function stageEntry(zone, i, ice = false) {
    const stageButton = child('button', zone)
    stageButton.dataset.stage = i
    if (ice) stageButton.dataset.ice = ''
    stageButton.prepend(child('b', i + 1))
    $('stages').append(stageButton)
  }
  const plates = zones.map((zone, i) => {
    stageEntry(zone, i)
    if (i === 3) {
      stageEntry('氷山 1', 2, true)
      stageEntry('氷山 2', 3, true)
    }
    if (i === 4) stageEntry('氷の城', i, true)
    const plate = child('b', i + 1)
    $('progress').append(plate)
    return plate
  })
  let lastPhase, lastStage, lastPractice, lastBest, lastQuestion, lastExplanation, titleDone, lastMode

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

  function result({ name, stage, practice, score, best, clears, record, history, triple }) {
    const count = history.filter((q) => q.ok).length
    const won = !!history.at(-1)?.ok
    $('player').textContent =
      (triple ? '３択　' : '２択　') + (practice ? '練習' : (name || '探検家') + ' の冒険記録')
    const practiceTitle = stage === 4 ? '練習結果' : '正解！'
    $('result').querySelector('h2').textContent = practice
      ? won
        ? practiceTitle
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
            (q.ok ? '' : q.side ? '　（選択　' + chosenLabel(q) + '）' : '　（未選択）'),
        )
        item.append((practice ? '' : i + 1 + '. ') + q.q, correct, child('small', q.note))
        return item
      }),
    )
    show('review', practice)
    $('result').querySelector('[data-ranks]').hidden = practice
    open('result')
    // On a loss the last explanation is the one the player needs right away.
    $('log').scrollTop = won ? 0 : $('log').scrollHeight
  }

  function draw({
    phase,
    stage,
    triple = false,
    practice,
    age,
    remain,
    lockedRemain = 0,
    side,
    q,
    best,
    skip,
    reduced,
    comfort,
    waiting = false,
  }) {
    reduced ||= comfort
    const home = phase === 'HOME',
      playing = !home && phase !== 'RESULT'
    const panels = ['QUESTION_INTRO', 'ANSWERING', 'ANSWER_LOCKED'].includes(phase)
    const correct = phase === 'CORRECT'
    const changed =
      phase !== lastPhase || stage !== lastStage || practice !== lastPractice || triple !== lastMode
    if (triple !== lastMode) {
      lastMode = triple
      const label = triple ? '３択' : '２択'
      document.title = document.title.replace(/^[23]択/, triple ? '3択' : '2択')
      $('game').classList.toggle('triple', triple)
      $('game').setAttribute('aria-label', label + 'クイズ')
      $('training').querySelector('h2').textContent = label + 'の練習'
      $('ranks').querySelector('h2').textContent = label + 'ランキング'
      for (const el of document.querySelectorAll('[name="mode"]'))
        el.checked = (el.value === 'three') === triple
      $('title')
        .querySelectorAll('img')
        .forEach((el, i) => {
          el.hidden = i !== Number(triple)
        })
    }
    if (changed) {
      $('app').dataset.scene = phase
      show('loading', false)
      show('home', home)
      document.querySelector('header').hidden = !home
      show('game', playing)
      show('prompt', panels)
      if (!panels) show('controls', false)
      const treasure = phase === 'VAULT' || phase === 'FINISH'
      const secured = correct || phase === 'TRANSITION' || treasure
      show('hud', playing && (panels || phase === 'RUNNING' || secured))
      show('goal', !practice && !treasure)
      show('practiceTag', practice)
      show('reveal', false)
      show('stamp', correct)
      show('explanation', phase === 'TRANSITION' && q)
      if (playing) {
        const count = (practice ? 0 : stage) + Number(secured)
        $('progress').setAttribute(
          'aria-label',
          practice ? '練習で' + count + '問正解' : '５問中' + count + '問正解',
        )
        for (const [i, plate] of plates.entries()) {
          const done = (i < stage && !practice) || (i === stage && secured)
          plate.className = done ? 'done' : i === stage ? 'current' : ''
          plate.style.filter = ''
          if (i === stage) plate.setAttribute('aria-current', 'step')
          else plate.removeAttribute('aria-current')
        }
      }
    }
    if (home && (changed || lastBest !== best)) {
      $('best').textContent = points(best)
      lastBest = best
    }
    if (home && (changed || !titleDone || age < titleCue.settle)) {
      drawTitle(age, reduced, waiting)
      titleDone = !waiting && age >= titleCue.settle
    }
    const ready = phase === 'INTRO' && age < startCue.clear
    show('startSign', ready)
    if (ready) {
      const s = $('startSign').style
      const lift = unit((age - startCue.lift) / (startCue.clear - startCue.lift))
      const kick = Math.sin(age * 33) * Math.exp(-11 * age)
      s.transform = reduced
        ? ''
        : 'translateY(' + (1.6 * kick - 65 * lift ** 2) + 'dvh) rotate(' + -1.9 * lift + 'deg)'
      s.opacity = reduced ? 1 - smooth(lift) : 1
    }
    show('skip', skip && playing)
    if (panels && q && q !== lastQuestion) {
      answers(q)
      lastQuestion = q
    }
    if (phase === 'TRANSITION' && q && (changed || q !== lastExplanation)) {
      explain(q)
      lastExplanation = q
    }
    const parcels = phase === 'QUESTION_INTRO' && stage === 4 && age >= cues.choices
    show('parcels', parcels)
    if (panels && (phase !== 'ANSWERING' || changed)) drawChoice(phase, stage, side, age, reduced, triple)
    const counting = phase === 'ANSWERING' && remain > 0
    const exiting = phase === 'ANSWER_LOCKED' && lockedRemain > 0 && !reduced && age < 0.18
    show('timer', counting)
    show('countExit', exiting)
    if (counting) drawTime($('timer'), remain, reduced)
    if (exiting) drawTime($('countExit'), lockedRemain, false, age / 0.18)
    if (correct || phase === 'VAULT') {
      const light = reduced ? 0 : 1 - smooth(age / 0.44)
      plates[stage].style.filter = light ? 'brightness(' + (1 + 1.4 * light) + ')' : ''
    }
    if (
      correct ||
      phase === 'FINISH' ||
      (phase === 'WRONG' && age >= gameOverAt(stage)) ||
      (phase === 'ANSWER_LOCKED' && !side)
    ) {
      const clear = phase === 'FINISH'
      const fail = phase === 'WRONG'
      const time = fail ? age - gameOverAt(stage) : age
      if ($('reveal').hidden) {
        show('reveal', true)
        if (!fail && !clear) $('reveal').querySelector('strong').textContent = correct ? '' : '時間切れ'
        $('reveal').querySelector('span').textContent = fail && !side ? '時間切れ' : ''
      }
      if (fail) failureLetters(time, reduced)
      if (clear) clearLetters(time, reduced)
      if (correct) drawVerdict(time, reduced)
      const style = $('reveal').style
      style.opacity = correct ? 1 : smooth(time / 0.065)
      const timeout = !correct && !clear && !fail && !reduced
      const punch = timeout ? 1 + 0.16 * Math.exp(-8 * time) * Math.sin(24 * time) : 1
      style.transform = timeout ? 'scale(' + punch * (0.64 + 0.36 * smooth(time / 0.11)) + ')' : ''
    }
    lastPhase = phase
    lastStage = stage
    lastPractice = practice
  }
  return { open, close: () => dialog.close(), draw, result, ranking }
}
