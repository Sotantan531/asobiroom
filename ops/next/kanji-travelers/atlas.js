import {
  label,
  choice,
  command,
  metric,
  keymap,
  cap,
  readings,
  keyGroups,
  zones,
  views,
  find,
  plan,
  summary,
  chapter,
  target,
  segment,
  ports,
  sentries,
  itinerary,
  dateLabel,
  jstDay,
} from './voyages.js'
import { postmark } from './postmarks.js'

const sections = ['星渡り航路', '漢字図鑑', '宝物室']
export function atlas(state) {
  const { host, open, tab } = state
  const nav = label(host, 'div', null, 'atlas-tabs')
  const pages = { route, study, gallery }
  Object.keys(pages).forEach((key, i) => {
    const link = command(nav, sections[i], () => open(key))
    if (tab === key) link.setAttribute('aria-current', 'page')
  })
  return pages[tab](state)
}
function route({ host, invite, players, bank, current, launch, context, journal, records }) {
  let day = jstDay(),
    timer
  const body = label(host, 'section')
  const crew = players().length
  const marks = journal.areas(records)
  function draw() {
    body.replaceChildren()
    const shared = context.invite ? invite : null
    const trip = itinerary(bank, shared?.day ?? day)
    const size = shared?.crew ?? crew
    const panel = label(body, 'div', null, 'route-sheet')
    label(panel, 'strong', (shared ? '挑戦状・練習　' : '本日の航路　') + dateLabel(trip.day) + ' JST')
    label(panel, 'h3', '旅のテーマ「' + trip.topic + '」')
    const map = label(panel, 'ol', null, 'route-map')
    trip.path.forEach((c, n) => {
      const port = c * 4 + n
      const card = label(map, 'li')
      postmark(card, port)
      label(card, 'small', zones[n + 1])
      label(card, 'b', chapter[c])
      label(card, 'span', ports[port][0])
      if (marks[port]) label(card, 'em', marks[port] === 2 ? '金' : '印')
    })
    const entries = journal.history()
    const prev = entries.find((row) => row.day === trip.day && row.crew === size)
    const stats = label(panel, 'div', null, 'route-facts')
    metric(stats, '人数', size + '人')
    metric(
      stats,
      shared ? '目標' : '本日の最高',
      shared ? shared.score + '点' : prev?.best ? prev.best + '点' : '未記録',
    )
    metric(
      stats,
      shared ? '記録' : 'クリア / 挑戦',
      shared ? '対象外' : prev ? prev.clears + ' / ' + prev.plays : '未挑戦',
    )
    const play = command(
      panel,
      shared ? '同じ条件で練習する' : '星渡りに出発',
      () => {
        if (!shared && day !== jstDay()) {
          day = jstDay()
          draw()
          clock()
          return
        }
        launch(trip, shared)
      },
      'orange',
    )
    play.id = 'launch-route'
    if (shared)
      label(
        panel,
        'p',
        'リンクに含まれる人数と自己申告の目標点で練習します。通常記録・図鑑・お守りの対象外です。',
      )
    else
      label(
        panel,
        'p',
        '日本時間の午前０時に世界の順番と10問が変化。第１〜３区でテーマの漢字が１問ずつ登場します。最後に待つのは星読みの大鯨。',
      )
    const aside = label(body, 'div', null, 'route-aside')
    if (invite)
      command(aside, shared ? '本日の航路へ' : '届いた挑戦状を開く', () => {
        context.invite = !shared
        draw()
      })
    const info = label(aside, 'details')
    label(info, 'summary', '得点とプレイ人数について')
    label(
      info,
      'p',
      '各問16秒。正解で1,000点、一度も誤答・時間切れのない正解に240点。発射時の残り0.1秒ごとに１点を加算します。10問を突破したときだけ、同じ日の同人数で最高点を比べます。',
    )
    label(
      info,
      'p',
      'ひとりなら残機５。２〜５人なら時間切れで次の旅人に交代します。人数や名前の変更はコース選択から。出発後は日付をまたいでも同じ問題です。再挑戦もできます。',
    )
    const history = label(aside, 'details')
    label(history, 'summary', 'この端末での記録・直近30日')
    const visible = entries.filter((row) => row.day > day - 30 && row.day <= day)
    if (!visible.length) label(history, 'p', '星渡りの結果が出るとここに残ります。')
    for (const row of visible) {
      const line = label(history, 'div', null, 'route-entry')
      label(line, 'small', dateLabel(row.day) + '　' + row.crew + '人')
      label(line, 'b', row.best ? row.best + '点' : '未突破')
      label(line, 'span', row.clears + '回突破 / ' + row.plays + '回')
      if (row.best)
        command(line, '練習', () =>
          launch(itinerary(bank, row.day), { day: row.day, crew: row.crew, score: row.best }),
        )
    }
  }
  function clock() {
    clearTimeout(timer)
    if (!current()) return
    if (day !== jstDay()) {
      day = jstDay()
      draw()
    }
    if (!document.hidden)
      timer = setTimeout(clock, Math.max(100, (day + 1) * 86400000 - 32400000 - Date.now() + 100))
  }
  draw()
  clock()
  document.addEventListener('visibilitychange', clock)
  return {
    dispose() {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', clock)
    },
  }
}

function study({ host, journal, records, history, practice, context }) {
  const rows = journal.shelf(records, history)
  const totals = summary(rows)
  const strip = label(host, 'div', null, 'route-facts book-total')
  metric(strip, '出会った', totals.met + ' / ' + rows.length)
  metric(strip, '自力正解', totals.solved)
  metric(strip, '復習どき', totals.due)
  metric(strip, '４段階達成', totals.mastered)
  const filters = { query: '', level: 0, category: '', status: context.status ?? 'all' }
  const form = label(host, 'div', null, 'word-form')
  const search = label(form, 'input')
  search.type = 'search'
  search.id = 'atlas-query'
  search.autocomplete = 'off'
  search.spellcheck = false
  search.maxLength = 50
  search.placeholder = '漢字、読み、意味で絞り込み'
  search.setAttribute('aria-label', search.placeholder)
  search.oninput = () => {
    filters.query = search.value
    paint()
  }
  const select = (key, name, entries) =>
    choice(form, name, entries, filters[key], (v) => {
      filters[key] = key === 'level' ? Number(v) : v
      paint()
    })
  const status = select('status', '出会い・復習', Object.entries(views))
  const level = select(
    'level',
    '難度',
    zones.map((name, i) => [i, name]),
  )
  const category = select('category', '分類', [
    ['', '全分類'],
    ...[...new Set(rows.map((row) => row.q.category))].map((c) => [c, c]),
  ])
  const tutor = label(host, 'div', null, 'word-tutor')
  const info = label(host, 'details', null, 'word-info')
  label(info, 'summary', '練習と復習のしくみ')
  label(
    info,
    'p',
    '練習は１人で各問１回。いつもの16秒、同じ入力方法で挑戦します。一時停止から意味・最初の音・読み方を確認できます。通常コースの成績と復習リストには影響しません。',
  )
  label(
    info,
    'p',
    'ヒント・誤答・時間切れがあるとすぐに復習できます。一発正解で次は１日後、３日後、７日後、21日後。復習どきまでに繰り返し正解しても段階は進みません。４段階の後も21日ごとに復習できます。',
  )
  label(
    info,
    'p',
    '過去の履歴と通常コースの復習リストは「出会った」に含めます。以前の正解数は不明なので新たに記録します。ヒントを使った回は回数と復習時期にだけ反映し、自力正解と最速記録には含めません。誤答した文字は保存しません。',
  )
  const groups = label(host, 'div', null, 'word-folio')
  const pagers = label(host, 'div', null, 'word-pagers')
  const slice = 12
  function rowUI({ q, w, due, seen }) {
    const node = label(groups, 'section', null, 'word-row')
    node.dataset.id = q.id
    const detail = label(node, 'details')
    const button = label(detail, 'summary')
    label(button, 'small', zones[q.level] + '　' + q.category)
    label(button, 'b', q.text)
    label(button, 'span', due ? '復習どき' : w?.step ? '段階 ' + w.step + '/4' : seen ? '出会った' : '未発見')
    detail.ontoggle = () => {
      if (!detail.open || detail.childElementCount > 1) return
      for (const reading of readings(q)) keymap(detail, keyGroups(reading))
      label(detail, 'p', q.meaning + (q.note ? '。\n' + q.note : ''))
      if (w) {
        label(
          detail,
          'small',
          '答え合わせ ' + w.plays + '回　うち練習 ' + w.lessons + '回　自力正解 ' + w.solved + '回',
        )
        label(
          detail,
          'small',
          '自力最速 ' +
            (w.best != null ? cap(w.best) : '未記録') +
            '　' +
            (due ? '今日の復習へ' : '次の復習 ' + dateLabel(w.due)),
        )
      }
      command(detail, 'この漢字でもう一度', () => practice([q], course))
    }
    const launch = command(node, '練習', () => practice([q], course))
    launch.setAttribute('aria-label', q.text + 'の練習')
  }
  let course = 0
  const games = label(host, 'div', null, 'word-games')
  label(games, 'span', '練習コース')
  choice(
    games,
    '練習コース',
    chapter.map((s, i) => [i, s]),
    course,
    (val) => (course = Number(val)),
  )
  host.insertBefore(games, tutor)
  function paint(page = 0) {
    tutor.replaceChildren()
    const candidates = find(rows, filters)
    const deck = plan(candidates)
    if (deck.length) {
      const today = deck.some((q) => rows.find((item) => item.q === q).due)
      command(tutor, (today ? '復習' : '') + deck.length + '問に挑戦', () => practice(deck, course), 'orange')
      const suggestion = totals.suggestion
      if (suggestion && candidates.some((i) => i.q === suggestion) && !filters.query)
        command(tutor, 'おすすめの１問　' + suggestion.text, () => practice([suggestion], course))
    }
    groups.replaceChildren()
    pagers.replaceChildren()
    if (!candidates.length) {
      label(groups, 'p', 'この条件に合う漢字はありません。')
      command(groups, '条件を解除', () => {
        status.value = filters.status = 'all'
        search.value = filters.query = category.value = filters.category = ''
        level.value = '0'
        filters.level = 0
        paint()
      })
      return
    }
    const start = page * slice
    candidates.slice(start, start + slice).forEach(rowUI)
    const prev = command(pagers, '前の12件', () => turn(page - 1))
    prev.disabled = page === 0
    label(
      pagers,
      'span',
      start + 1 + '〜' + Math.min(start + slice, candidates.length) + ' / ' + candidates.length,
    )
    const next = command(pagers, '次の12件', () => turn(page + 1))
    next.disabled = start + slice >= candidates.length
  }
  function turn(page) {
    paint(page)
    form.scrollIntoView({ block: 'start' })
    search.blur()
  }
  paint()
}

function gallery({ host, records, journal, players, start, current, getView, calm, context, open }) {
  const seals = journal.areas(records)
  let stage = context.stage ?? Math.max(0, seals.findIndex(Boolean))
  let choiceId = seals[stage] ? 'item' : '0'
  const summary = label(host, 'div', null, 'gallery-total')
  label(summary, 'b', 'お守り ' + seals.filter(Boolean).length + ' / 16')
  label(summary, 'span', '金の印 ' + seals.filter((x) => x === 2).length + ' / 16')
  const selectors = label(host, 'div', null, 'gallery-select')
  choice(
    selectors,
    '世界',
    chapter.map((v, i) => [i, v]),
    target(stage),
    (v) => pick(4 * Number(v)),
  )
  const portSelect = label(selectors, 'select')
  portSelect.setAttribute('aria-label', 'エリア')
  portSelect.onchange = () => pick(Number(portSelect.value))
  const figure = label(host, 'div', null, 'specimen')
  const frame = label(figure, 'div', null, 'specimen-frame')
  const viewport = label(frame, 'div', null, 'turntable')
  viewport.tabIndex = 0
  viewport.setAttribute('aria-label', '立体模型。ドラッグか矢印キーで向きを変えます')
  const busy = label(viewport, 'p', '模型を準備中…')
  const name = label(frame, 'h3')
  const actions = label(frame, 'div', null, 'model-actions')
  for (const [id, text] of [
    ['left', '左回転'],
    ['front', '正面'],
    ['right', '右回転'],
    ['pose', '構え'],
    ['animate', '静止'],
  ])
    command(actions, text, null).dataset.rotate = id
  actions.hidden = true
  const page = label(figure, 'div', null, 'specimen-page')
  const list = label(page, 'div', null, 'model-items')
  const details = label(page, 'div', null, 'field-note')
  const legend = label(
    host,
    'p',
    '通常コースか星渡り航路でエリアの全問に正解するとお守りを発見。一度も誤答・時間切れがなければ金の印が付きます。',
    'specimen-tip',
  )
  let table
  function pick(key) {
    stage = key
    choiceId = seals[stage] ? 'item' : '0'
    draw()
  }
  function draw() {
    const c = target(stage),
      part = stage % 4,
      port = ports[stage]
    portSelect.replaceChildren()
    for (let n = 0; n < 4; n++) {
      const id = 4 * c + n
      const tag = seals[id] === 2 ? '金 ' : seals[id] ? '印 ' : ''
      portSelect.add(new Option(tag + zones[n + 1] + ' ' + ports[id][0], id))
    }
    portSelect.value = String(stage)
    list.replaceChildren()
    details.replaceChildren()
    const item = choiceId === 'item',
      star = choiceId === 'star'
    const enemy = 3 * part + Number(choiceId)
    const tabs = (id, text) => {
      const button = command(list, text, () => {
        choiceId = id
        draw()
      })
      button.setAttribute('aria-pressed', String(id === choiceId))
    }
    if (seals[stage]) tabs('item', port[1])
    for (let k = 0; k < (part < 3 ? 3 : 1); k++) tabs(String(k), sentries[c][part * 3 + k])
    if (part === 3) tabs('star', '星読みの大鯨')
    name.textContent = item ? port[1] : star ? '星読みの大鯨' : sentries[c][enemy]
    const worn = journal.charm(records)
    if (item) {
      label(details, 'b', (seals[stage] === 2 ? '金の印　' : '発見　') + port[0])
      label(details, 'p', port[2])
      const active = worn === stage
      command(
        details,
        active ? '装備を外す' : 'お守りを装備',
        () => {
          journal.wear(records, active ? -1 : stage)
          draw()
        },
        'orange',
      )
      label(details, 'small', '装備したお守りは移動中や突破時に機体の左側へ現れます。')
    } else if (star) {
      label(details, 'b', '星渡り航路・最終問題')
      label(
        details,
        'p',
        '背中にある針は、四つの世界を結ぶ時刻を示す。針が輝くと大きな尾が星の海をたたき、眠っていた漢字を呼び覚ます。',
      )
      command(details, '星渡り航路へ', () => open('route'), 'orange')
    } else {
      label(details, 'b', port[0] + '　第' + (enemy + 1) + '問')
      label(
        details,
        'p',
        !seals[stage]
          ? 'お守りは未発見。' + chapter[c] + '編の' + segment(stage) + 'を突破しよう。'
          : 'この場所で見つけたお守りは「' + port[1] + '」。',
      )
      command(details, chapter[c] + '編を始める', () => start(c, players()), 'orange')
    }
    if (worn >= 0) label(details, 'small', '装備中　' + ports[worn][1])
    if (journal.temporary) label(details, 'small', '装備の変更はこのタブでのみ有効です。')
    table?.choose({ course: c, index: enemy, star, token: item ? stage : null })
    legend.hidden = false
  }
  draw()
  Promise.all([getView(), import('./turntable.js')])
    .then(([scene, lib]) => {
      if (!current()) return
      scene.release()
      busy.remove()
      table = lib.turntable(viewport, actions, scene.museum(), calm())
      draw()
      actions.hidden = false
    })
    .catch((e) => {
      if (!current()) return
      console.warn('Could not display model', e)
      table?.dispose()
      table = null
      actions.hidden = true
      viewport.replaceChildren()
      label(viewport, 'p', '模型を表示できません。WebGL 2 と接続を確認してください。')
    })
  return {
    dispose() {
      table?.dispose()
    },
  }
}
