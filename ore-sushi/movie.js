// Loaded on demand, after the result. Only the game and its Web Audio mix
// enter the file. No screen recording, profile fields or remote requests.
import { encode, formats } from './encode.js'
import { bonusCue, signals, crowdCue, roundCue, soundCue, captureLine } from './highlights.js'
import { epithet, STEP, clamp } from './rules.js'
import { recipeName } from './prizes.js'

const $ = (s) => document.querySelector(s)
const amount = (number) => number.toLocaleString('ja-JP')
const W = 720,
  H = 1280
function format(stream) {
  const audio = stream.getAudioTracks().length
  const types = [
    'video/mp4;codecs=avc1.42E01F' + (audio ? ',mp4a.40.2' : ''),
    'video/mp4',
    'video/webm;codecs=vp8' + (audio ? ',opus' : ''),
    'video/webm',
  ]
  for (const mimeType of types) {
    if (!MediaRecorder.isTypeSupported(mimeType)) continue
    try {
      return new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4600000, audioBitsPerSecond: 128000 })
    } catch {
      // Some devices support the container only for playback.
    }
  }
  throw new Error('Video encoder unavailable')
}

function caption(g, x, y, size, value, tint = '#fff5df', maxWidth = 664) {
  g.font = '900 ' + size + 'px system-ui, sans-serif'
  g.textAlign = 'center'
  g.fillStyle = tint
  g.shadowColor = '#180800b8'
  g.shadowBlur = 6
  g.shadowOffsetY = 3
  g.fillText(value, x, y, maxWidth)
  g.shadowColor = 'transparent'
}
function box(g, x, y, w, h, r, tint = '#210f0adc') {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fillStyle = tint
  g.fill()
}
function decorate(g, run, logo, cinema, bonus, prize) {
  const score = amount(run.score)
  if (cinema >= 3.55) {
    g.fillStyle = '#1f0b05ba'
    g.fillRect(0, 0, W, H)
    g.drawImage(logo, 24, 83, 672, 214)
    box(g, 55, 430, 610, 498, 40)
    caption(g, 360, 489, 30, recipeName(run), '#ffcf8a', 564)
    caption(
      g,
      360,
      539,
      33,
      '享年 ' + run.laps + '周' + (run.bosses ? '　ボス突破 ' + run.bosses + '回' : ''),
    )
    caption(g, 360, 632, 100, score + ' 点', '#fff5df', 560)
    caption(g, 360, 715, 33, '回避 ' + run.avoids + '回　最大 ' + run.maxCombo + 'コンボ', '#fff5df', 556)
    box(g, 120, 772, 480, 90, 16, '#ad2411')
    caption(g, 360, 834, 42, epithet(run), '#fff5df', 455)
    caption(g, 360, 1128, 38, 'あなたは何周逃げ切れる？')
  } else {
    box(g, 24, 30, 310, 92, 26)
    box(g, 24, 44, 8, 64, 4, '#ef441c')
    caption(g, 179, 94, 54, score + ' 点', '#fff5df', 266)
    box(g, 442, 30, 254, 92, 26)
    caption(g, 569, 92, 44, run.laps + 1 + ' 周目', '#ffcf8a', 222)
    const { current: hand, banner, following } = signals(run)
    const msg = run.caught ? captureLine(run.caught, cinema) : banner
    const info = roundCue(run, prize)
    if (info) {
      const victory = info.kind === 'triumph' || info.kind === 'prize'
      const tail = info.beats ? '　残り' + (info.beats - info.cleared) + '回' : ''
      const text = info.lead + '　' + info.text + tail
      const width = Math.min(648, text.length * 33 + 62)
      box(
        g,
        360 - width / 2,
        157,
        width,
        72,
        17,
        victory ? '#f3b34d' : info.kind === 'boss' ? '#682126ef' : '#221209dc',
      )
      caption(g, 360, 205, 33, text, victory ? '#471100' : '#ffdf91', width - 38)
    }
    if (msg) {
      const middle = following ? 252 : 360
      // Leave the antennae, eyes and chopsticks visible during the meal.
      const top = run.caught ? 1028 : 171
      box(
        g,
        middle - 225,
        top,
        450,
        75,
        24,
        (run.caught || hand)?.move === 'alien' ? '#005666f5' : '#b6210bec',
      )
      caption(g, middle, top + 51, 37, msg, '#fff5df', 420)
      if (middle === 252) {
        box(g, 490, 175, 205, 67, 32)
        caption(g, 592, 218, 29, '次 ' + following, '#ffdf9b', 179)
      }
    }
    const line = crowdCue(run, hand)
    if (line) {
      const width = Math.min(580, line.text.length * 30 + 48)
      const x = line.side > 0 ? W - width - 34 : 34
      g.globalAlpha = line.alpha
      box(g, x, 272, width, 60, 26, '#ffebc5')
      caption(g, x + width / 2, 313, 29, line.text, '#4e2005', width - 24)
      g.globalAlpha = 1
    }
    if (!run.caught && bonus) {
      box(g, 76, 1025, 568, 80, 28)
      caption(g, 360, 1080, 39, bonus, '#ffdd93', 524)
    }
  }
  caption(g, 360, 1212, 35, '#俺は回転寿司　#Asobiroom')
}

export async function createClip({ last, prize, highlights, audio, view, canvas, logo, restore }) {
  const dialog = $('#movie'),
    film = $('#film'),
    video = $('#preview')
  const save = $('#download'),
    send = $('#send-clip'),
    close = $('#cancel-clip')
  const note = $('#movie-note'),
    progress = $('#movie-progress')
  save.hidden = send.hidden = video.hidden = true
  progress.hidden = film.hidden = false
  progress.value = 0
  close.textContent = '中止'
  note.textContent = '端末内で作成中… このままお待ちください'
  dialog.showModal()
  const chunks = []
  let writer,
    stream,
    mix,
    url,
    raf,
    lastFrame,
    firstFrame,
    bonus = '',
    expires = 0,
    previous = 0
  let done = false,
    stopped = false,
    active = false
  function release() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(raf)
    mix?.close()
    stream?.getTracks().forEach((t) => t.stop())
    if (active) {
      view.exportFrame()
      restore()
    }
  }
  function abort(reason) {
    done = false
    if (writer?.state === 'recording') writer.stop()
    release()
    progress.hidden = true
    close.textContent = '結果に戻る'
    note.textContent = reason
  }
  function hide() {
    if (document.hidden && !stopped && !done) abort('画面を離れたため、動画の作成を中止しました。')
  }
  function exit() {
    document.removeEventListener('visibilitychange', hide)
    window.removeEventListener('pagehide', exit)
    dialog.onclose = null
    abort('')
    video.pause()
    video.removeAttribute('src')
    video.load()
    save.removeAttribute('href')
    send.onclick = null
    video.onplay = video.onpause = null
    if (url) URL.revokeObjectURL(url)
    if (!document.hidden) audio.start()
  }
  dialog.onclose = exit
  document.addEventListener('visibilitychange', hide)
  window.addEventListener('pagehide', exit)
  const error = () => abort('この端末では動画を作成できませんでした。結果画像を保存できます。')
  function ready(file) {
    release()
    if (!done || !dialog.open) return
    const blob = file || new Blob(chunks, { type: writer.mimeType.split(';')[0] })
    if (!blob.size) return error()
    const name = 'ore-sushi-' + last.score + (blob.type.includes('mp4') ? '.mp4' : '.webm')
    url = URL.createObjectURL(blob)
    film.hidden = progress.hidden = true
    video.src = save.href = url
    video.onplay = () => audio.suspend()
    video.onpause = () => {
      if (!document.hidden) audio.start()
    }
    save.download = name
    video.hidden = save.hidden = false
    note.textContent = '動画ができました。投稿はご自身で行えます。'
    close.textContent = '結果に戻る'
    // File sharing may be blocked by a browser policy even when the methods
    // exist. The saved file and preview must stay available in that case.
    if (navigator.canShare && navigator.share) {
      try {
        const data = { files: [new File([blob], name, { type: blob.type })] }
        if (!navigator.canShare(data)) return
        send.hidden = false
        send.onclick = async () => {
          try {
            await navigator.share(data)
          } catch (e) {
            if (e.name !== 'AbortError' && dialog.open)
              note.textContent = '動画を保存してから共有してください。'
          }
        }
      } catch {
        send.hidden = true
      }
    }
  }
  try {
    const options = await formats(audio.audible())
    if (stopped) return
    const cues = []
    function soundAt(t, name, value) {
      if (options) cues.push([t, name, value])
      else audio.play(name, value)
    }
    const g = film.getContext('2d', { alpha: false })
    const cue = bonusCue()
    const replay = highlights.replay(last, (name, value) => {
      if (name === 'warning' && value.pair && value.side === -1) return
      soundAt(
        (replay.run.ticks - startTick) * STEP,
        soundCue(name, value),
        name === 'lap' ? value : replay.run.combo,
      )
      if (name === 'lap' && value === prize?.lap) soundAt((replay.run.ticks - startTick) * STEP, 'unlock')
      if (['pair', 'perfect', 'close', 'avoid', 'lap'].includes(name)) {
        bonus = name === 'lap' ? value + '周突破！ +500' : cue(replay.run, name, value)
        expires = replay.run.ticks + 102
      }
    })
    const { run, duration } = replay
    const startTick = run.ticks
    const length = duration + 5.35
    function paint(t, step) {
      replay.advance(t)
      const end = Math.max(0, t - duration)
      if (end >= 1.22 && previous < 1.22) soundAt(duration + 1.22, 'table')
      if (end >= 3.55 && previous < 3.55) soundAt(duration + 3.55, 'end')
      if (previous < 3.55) {
        view.draw(run, run.ticks * STEP + end, step, false, Math.min(end, 3.48))
        g.drawImage(canvas, 0, 0, W, H)
        decorate(g, run, logo, end, expires > run.ticks ? bonus : '', prize)
      }
      previous = end
      progress.value = clamp(t / length)
      const percent = Math.floor(progress.value * 100)
      if (percent !== Number(note.dataset.percent) || t === 0) {
        note.dataset.percent = percent
        note.textContent = '端末内で作成中… ' + percent + '%'
      }
    }
    active = true
    view.exportFrame('movie')
    if (options) {
      const file = await encode(
        options,
        film,
        length,
        paint,
        (seconds) => audio.render(seconds, cues),
        () => stopped,
      )
      if (stopped) return
      if (!run.caught || run.ticks !== last.ticks || run.score !== last.score || !file?.size) return error()
      done = true
      return ready(file)
    }
    paint(0, 0.5)
    stream = film.captureStream(30)
    mix = audio.record()
    if (mix?.track) stream.addTrack(mix.track)
    writer = format(stream)
    writer.ondataavailable = ({ data }) => {
      if (data?.size) chunks.push(data)
    }
    writer.onstop = () => ready()
    writer.onerror = error
    // An overloaded captureStream can drop the first frame of an otherwise
    // static result. Keep submitting the finished card without redrawing
    // the WebGL scene, and hold it for 1.8 s after it actually rendered.
    let card, heldSince
    function frame(now) {
      if (stopped) return
      try {
        firstFrame ??= now
        lastFrame ??= now
        const elapsed = (now - firstFrame) / 1000
        if (now - lastFrame >= (card ? 125 : 31) || elapsed === 0) {
          paint(elapsed, (now - lastFrame) / 1000)
          lastFrame = now
          if (card) g.drawImage(card, 0, 0)
          else if (previous >= 3.55) {
            card = document.createElement('canvas')
            card.width = W
            card.height = H
            card.getContext('2d', { alpha: false }).drawImage(film, 0, 0)
            heldSince = performance.now()
          }
        }
        if (card && now - heldSince >= 1800) {
          if (!run.caught || run.ticks !== last.ticks || run.score !== last.score) return error()
          done = true
          writer.stop()
        } else raf = requestAnimationFrame(frame)
      } catch {
        error()
      }
    }
    writer.start()
    raf = requestAnimationFrame(frame)
  } catch {
    error()
  }
}
