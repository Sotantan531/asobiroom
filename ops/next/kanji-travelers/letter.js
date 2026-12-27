// Local-only keepsakes. The scene is recomposed from the attempt, excluding
// names and typed answers. No screenshot, asset URL, score or invitation is
// posted to a service. A user can opt into the native OS share sheet.
import { label, command, cap, dateLabel, chapter } from './voyages.js'

const options = [
  ['正方形', 1080, 1080, 548],
  ['縦長', 1080, 1920, 998],
  ['横長', 1200, 630, 502, 766],
]
const ink = ['#0d2553', '#28185a', '#12123b', '#06293f']
const glint = ['#63deff', '#ffbe6e', '#a498ff', '#6ff3d9']
function inscription(c, text, x, y, max, size, color = '#fff', align = 'left', weight = 900) {
  c.fillStyle = color
  c.font = weight + ' ' + size + 'px system-ui, sans-serif'
  c.textAlign = align
  c.fillText(text, x, y, max)
}
function compose(canvas, src, data, index, nickname, qr, url) {
  const [_, w, h, photo, across = w] = options[index],
    wide = index === 2,
    high = index === 1
  const { course, win, score, route, time, count, best, word } = data
  const color = glint[course]
  const cut = wide ? 128 : high ? 264 : 142
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  c.fillStyle = ink[course]
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 124; i++) {
    c.fillStyle = i % 9 === 0 ? color : '#a4d1fd5d'
    c.fillRect((i * 713 + 47) % w, (i * 619 + 11) % h, (i % 4) + 1, (i % 4) + 1)
  }
  c.drawImage(src, 0, cut, across, photo)
  c.fillStyle = color
  c.fillRect(0, cut - 6, w, 6)
  if (wide) c.fillRect(across, cut, 6, photo)
  else c.fillRect(0, cut + photo, w, 6)
  const base = cut + photo
  const fontWide = wide ? 48 : high ? 84 : 62
  const logoY = wide ? 62 : high ? 126 : 73
  inscription(c, '漢字トラベラーズ', 44, logoY, w * 0.65, fontWide, '#ffe578')
  inscription(c, 'ASOBIROOM', w - 38, logoY - 7, w * 0.24, wide ? 29 : 35, '#fff', 'right')
  const title = route ? '星渡り航路  ' + dateLabel(route.day) : chapter[course] + '編'
  inscription(
    c,
    title + '   /   ' + count + '人',
    47,
    cut - (wide ? 22 : high ? 53 : 19),
    w * 0.58,
    wide ? 28 : high ? 43 : 34,
    color,
  )
  inscription(
    c,
    win ? '全問突破' : '挑戦記録',
    w - 42,
    cut - (wide ? 22 : high ? 53 : 19),
    w * 0.33,
    wide ? 28 : high ? 43 : 34,
    '#fff',
    'right',
  )
  const status = route ? score.score.toLocaleString('ja') + '点' : win ? cap(time) : score.right + '問突破'
  const subtitle = [score.exact + '問を一発正解', score.longest + '連続'].join('  /  ')
  if (wide) {
    const x = across + 36
    inscription(c, status, x, 223, 363, 73, '#ffe578')
    inscription(c, subtitle, x, 278, 363, 27)
    inscription(c, '最後の漢字　' + word, x, 348, 363, 29)
    if (best) inscription(c, '自己最高　' + best + (route ? '点' : '秒'), x, 397, 363, 26, color)
    if (nickname) inscription(c, nickname, x, 447, 363, 26)
    inscription(c, 'ASOBIROOM', x, 545, 205, 24, color)
    inscription(c, qr ? 'ゲームを開く  ›' : '漢字の旅', x, 581, 205, 24)
  } else {
    const start = base + (high ? 154 : 118)
    inscription(c, status, 48, start, w - 96, high ? 124 : 104, '#ffe578')
    inscription(c, subtitle, 50, start + (high ? 97 : 68), w - 100, high ? 52 : 42)
    const line = start + (high ? 195 : 124)
    inscription(c, '最後の漢字　' + word, 51, line, w - 387, high ? 46 : 34)
    if (best)
      inscription(
        c,
        '自己最高　' + best + (route ? '点' : '秒'),
        51,
        line + (high ? 69 : 50),
        w - 387,
        high ? 42 : 32,
        color,
      )
    if (nickname) inscription(c, nickname, 51, line + (high ? 138 : 98), w - 387, high ? 42 : 33)
  }
  const size = wide ? 3 : high ? 6 : 4
  const span = size * 49
  if (qr) qr(c, url, w - span - (wide ? 23 : 44), h - span - (wide ? 21 : 42), size)
}
export function letter(host, data, close, current) {
  const url = location.origin + location.pathname
  command(host, '‹ 結果に戻る', close)
  label(host, 'h2', '旅の一枚')
  const main = label(host, 'div', null, 'press-page')
  const photo = label(main, 'canvas')
  photo.setAttribute('aria-label', '結果画像のプレビュー')
  const commands = label(main, 'section')
  const picker = label(commands, 'div', null, 'press-sizes')
  const size = label(commands, 'small')
  const formats = options.map(([name], n) => command(picker, name, () => render(n)))
  const byline = label(commands, 'label', '', 'name-opt')
  byline.hidden = !data.name
  const name = label(byline, 'input')
  name.type = 'checkbox'
  label(byline, 'span', '自分の名前を画像に含める')
  name.onchange = () => render(selected)
  let file,
    blobURL,
    selected = 0,
    ticket = 0,
    src,
    sourceSize = -1
  const save = command(
    commands,
    '画像を保存',
    () => {
      if (!file || !blobURL) return
      const link = label(commands, 'a')
      link.href = blobURL
      link.download = file.name || 'kanji-travelers.png'
      link.click()
      link.remove()
    },
    'orange',
  )
  const share = command(commands, '共有先を選ぶ', async () => {
    if (!file) return
    try {
      await navigator.share({ files: [file], title: '漢字トラベラーズ' })
    } catch (e) {
      if (e.name !== 'AbortError') notice.textContent = 'この端末では画像を保存してから共有してください。'
    }
  })
  command(commands, 'ゲームのURLをコピー', async () => {
    try {
      await navigator.clipboard.writeText(url)
      notice.textContent = 'ゲームのURLをコピーしました。'
    } catch {
      fallback.hidden = false
      fallback.select()
      notice.textContent = 'URLを選択してコピーしてください。'
    }
  })
  const fallback = label(commands, 'input')
  fallback.readOnly = true
  fallback.value = url
  fallback.hidden = true
  fallback.setAttribute('aria-label', 'ゲームのURL')
  const notice = label(commands, 'p')
  notice.setAttribute('aria-live', 'polite')
  label(
    commands,
    'small',
    '最後の漢字と旅の景色を再描画します。ゲームを開くには開発版へのログインが必要です。',
  )
  function release() {
    file = null
    if (blobURL) URL.revokeObjectURL(blobURL)
    blobURL = null
  }
  async function render(n) {
    const request = ++ticket
    selected = n
    release()
    formats.forEach((button, i) => button.setAttribute('aria-pressed', String(n === i)))
    const [, w, h, crop, across = w] = options[n]
    size.textContent = w + ' × ' + h + ' px'
    notice.textContent = '画像を準備中…'
    save.disabled = true
    share.hidden = true
    try {
      let qr
      const root = window.AsobiNext?.root
      if (root && new TextEncoder().encode(url).length <= 134)
        try {
          qr = (await import(root + 'qr.js')).paintQR
        } catch {}
      if (!current() || request !== ticket) return
      if (!src || sourceSize !== n) {
        src = data.capture(across, crop)
        sourceSize = n
      }
      compose(photo, src, data, n, name.checked ? data.name : null, qr, url)
      const dataBlob = await new Promise((resolve) => photo.toBlob(resolve, 'image/png'))
      if (!current() || request !== ticket) return
      if (!dataBlob) throw Error('No result image')
      file =
        typeof File === 'function'
          ? new File([dataBlob], 'kanji-travelers-' + w + 'x' + h + '.png', { type: 'image/png' })
          : dataBlob
      blobURL = URL.createObjectURL(file)
      save.disabled = false
      notice.textContent = qr ? '' : 'QRを読み込めませんでした。ゲームのURLはコピーできます。'
      if (navigator.share && navigator.canShare) {
        try {
          share.hidden = !navigator.canShare({ files: [file] })
        } catch {}
      }
    } catch (e) {
      if (!current() || request !== ticket) return
      release()
      photo.width = 0
      notice.textContent = 'この大きさの画像を作れませんでした。別のサイズを選んでください。'
    }
  }
  render(0)
  return {
    dispose() {
      ticket++
      release()
      if (src) src.width = src.height = 0
      photo.width = photo.height = 0
    },
  }
}
