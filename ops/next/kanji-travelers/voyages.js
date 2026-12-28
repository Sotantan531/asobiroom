import { $, label, command, metric, keymap, cap } from './interface.js'
import { invitation, itinerary, routeMode, points, ticket, jstDay, dateLabel } from './route.mjs'
import { registry } from './progress.mjs'
import { ports, chapter, chapterIndex } from './ports.mjs'
import { keyGroups, readings } from './study.mjs'

// One entry for the menu and its two optional panels. Keep the pure
// rules in separate source modules without requesting each one at startup.
export { validLegacy } from './progress.mjs'
export { choice } from './interface.js'
export { target, segment, sentries } from './ports.mjs'
export { zones, views, find, plan, summary } from './study.mjs'
export {
  label,
  command,
  metric,
  keymap,
  cap,
  chapter,
  ports,
  readings,
  keyGroups,
  itinerary,
  dateLabel,
  jstDay,
}

export function voyages({
  bank,
  records,
  history,
  getView,
  players,
  menu,
  show,
  start,
  testing,
  blocked,
  calm,
}) {
  const storage = {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, data) => localStorage.setItem(key, data),
  }
  const journal = registry(bank, storage, testing)
  const index = new Map(bank.flat().map((q) => [q.id, q]))
  const access = window.AsobiNext
  const challenge = () => {
    const shared = invitation(access?.challenge(routeMode))
    return shared && shared.day <= jstDay() + 1 ? shared : null
  }
  const state = { bank, records, history, getView, players, start, menu, calm, journal, blocked }
  let view,
    stamp = 0,
    mission = null,
    assisted = false,
    preview = false,
    rewards = new Map(),
    hints = []
  const replay = () => mission?.shared
  const study = () => mission?.kind === 'study'
  const route = () => mission?.kind === 'route'
  const partial = () => journal.temporary || blocked()
  const help = $('#study-help')
  const resume = $('#resume')
  const back = $('#options button.back')
  function arrangePause(training) {
    if (training) help.after(resume)
    else if (resume.nextElementSibling !== back) back.before(resume)
  }
  function close() {
    stamp++
    view?.dispose?.()
    view = null
    help.hidden = true
    arrangePause(false)
    help.replaceChildren()
    $('#atlas-body').replaceChildren()
    $('#letter').replaceChildren()
    $('.atlas-notice').hidden = true
  }
  function escape() {
    if (!$('#letter').hidden) {
      close()
      show('result')
      return true
    }
    if (!$('#atlas').hidden) {
      menu()
      return true
    }
    return false
  }
  function home() {
    const invite = challenge()
    const node = $('#to-invite')
    node.hidden = !invite
    if (invite)
      node.textContent =
        '挑戦状が届いた！　' + invite.crew + '人で ' + invite.score.toLocaleString('ja') + '点に挑む'
    $('#to-gallery small').textContent = 'お守り ' + journal.areas(records).filter(Boolean).length + ' / 16'
    const rows = journal.shelf(records, history)
    const due = rows.filter((row) => row.due).length
    $('#to-study small').textContent = due
      ? '復習どき ' + due + '問'
      : '出会った漢字 ' + rows.filter((r) => r.seen).length + '/' + rows.length
    const day = jstDay()
    const best = journal.history().filter((row) => row.day === day && row.best > 0).length
    $('#to-daily small').textContent = best ? '本日クリア済み' : '毎日変わる４世界'
  }
  function clearResult() {
    $('#retry').textContent = 'もう一度挑戦'
    for (const id of ['accolades', 'review-cmd', 'after-list']) $('#' + id).replaceChildren()
  }
  function depart(plan, ref) {
    mission = plan
    assisted = false
    hints = []
    rewards = new Map()
    preview = ref
    clearResult()
  }
  function options(carry, current) {
    return {
      carry,
      current,
      star: route() && !preview,
      path: mission?.path,
      single: study(),
      charm: preview || replay() ? -1 : journal.charm(records),
    }
  }
  function retry(course, crew) {
    if (route() && !replay() && mission.day !== jstDay()) {
      open('route')
      return
    }
    start(mission?.path?.[0] ?? course, crew, false, mission)
  }
  function practice(queue, course = 0, cursor = 0) {
    if (!queue[cursor] || !queue.every((q) => index.get(q.id) === q)) return
    start(course, ['練習生'], false, { kind: 'study', course, queue, cursor })
  }
  function launch(route, shared) {
    const people = players()
    const crew = shared
      ? Array.from({ length: shared.crew }, (_, i) => people[i] || 'プレイヤー' + (i + 1))
      : people
    start(route.path[0], crew, false, { kind: 'route', ...route, shared })
  }
  async function open(tab, context = {}) {
    close()
    const id = stamp
    const host = $('#atlas-body')
    show('atlas')
    const title = $('#atlas-title')
    title.textContent = { route: '星渡り航路', study: '漢字図鑑', gallery: '宝物室' }[tab]
    label(host, 'p', '開いています…')
    try {
      const { atlas } = await import('./atlas.js')
      if (id !== stamp) return
      host.replaceChildren()
      title.focus({ preventScroll: true })
      view = atlas({
        ...state,
        host,
        tab,
        context,
        open,
        practice,
        launch,
        invite: challenge(),
        current: () => id === stamp,
      })
      if (partial()) {
        const note = $('.atlas-notice')
        note.hidden = false
        note.textContent = '一部の記録はこの画面を閉じるまで有効です。以前の保存内容を保持しています。'
      }
    } catch (e) {
      if (id !== stamp) return
      console.warn('Atlas unavailable', e)
      host.replaceChildren()
      label(host, 'p', '旅の資料を開けませんでした。接続を確認してから再読み込みしてください。')
      command(host, '再読み込み', () => location.reload())
    }
  }
  $('#atlas-back').onclick = menu
  $('#to-daily').onclick = () => open('route')
  $('#to-invite').onclick = () => open('route', { invite: true })
  $('#to-study').onclick = () => open('study')
  $('#to-gallery').onclick = $('#from-book').onclick = () => open('gallery')
  $('#from-missed').onclick = () => open('study', { status: records.missed.length ? 'missed' : 'all' })
  function links(parent, course) {
    for (const row of document.querySelectorAll(parent + ' [data-word]')) {
      const q = index.get(row.dataset.word)
      if (q) command(row, 'この漢字で練習', () => practice([q], course?.(q) ?? 0), 'study-this')
    }
  }
  function book() {
    links('#missed')
  }
  function question(slot) {
    if (slot === 0) access?.activity?.(study() || replay() ? 'cancel' : 'start')
    const stage = $('#stage')
    stage.dataset.voyage = study() ? 'study' : replay() ? 'shared' : route() ? 'route' : ''
    if (study()) {
      $('#pilot').textContent = '一時停止でヒント'
      if (mission.queue.length > 1)
        $('#number').textContent = '練習 ' + (mission.cursor + 1) + '/' + mission.queue.length
    } else if (route()) {
      $('#number').textContent = (replay() ? '練習 ' : '星 ') + (slot + 1) + '/10'
    }
  }
  function hint(visible) {
    help.hidden = !study() || !visible
    arrangePause(!help.hidden)
    help.replaceChildren()
    if (help.hidden) return
    const q = mission.queue[mission.cursor]
    label(help, 'b', q.text + '　練習のヒント')
    label(help, 'small', 'ヒントを使った回は自力正解や最速記録に含めません。')
    const choices = ['意味', '最初の音', '読みとキー順']
    const group = label(help, 'div', null, 'clue-buttons')
    const reveal = label(help, 'div', null, 'clue-text')
    function revealClue(i) {
      if (i === 0) label(reveal, 'p', q.meaning)
      if (i === 1) label(reveal, 'p', '最初の音は「' + q.reading[0] + '」です。')
      if (i === 2) for (const reading of readings(q)) keymap(reveal, keyGroups(reading))
    }
    choices.forEach((text, i) => {
      const button = command(group, text, () => {
        assisted = true
        if (!hints.includes(i)) hints.push(i)
        button.disabled = true
        revealClue(i)
      })
      if (hints.includes(i)) {
        button.disabled = true
        revealClue(i)
      }
    })
  }
  function record(q, course, slot, log) {
    if (preview || replay()) return
    journal.answer(q, log[slot], study(), assisted)
    if (study() || ![2, 5, 8, 9].includes(slot)) return
    const key = chapterIndex(course, slot)
    const old = journal.areas(records)[key]
    if (journal.seal(course, slot, log)) {
      const next = journal.areas(records)[key]
      if (next > old) rewards.set(key, next)
    }
  }
  function studyResult(win, q, entry) {
    const used = assisted ? 'ヒントあり' : 'ヒントなし'
    $('#route').textContent = '漢字図鑑　／　練習　' + (mission.cursor + 1) + ' / ' + mission.queue.length
    $('#result h2').textContent = win ? '読みを突破！' : 'もう一度読もう'
    const metrics = $('#metrics')
    metrics.replaceChildren()
    const latest = journal.shelf(records, history).find((row) => row.q === q)?.w
    metric(metrics, '今回', win ? cap(entry.time) : '時間切れ')
    metric(metrics, '誤答', entry.wrong.length + '回')
    metric(metrics, '自力最速', latest?.best != null ? cap(latest.best) : '未記録')
    const badge = $('#trophies')
    badge.replaceChildren()
    label(badge, 'span', used + '・練習専用')
    const node = $('#accolades')
    label(
      node,
      'p',
      !latest || latest.due <= jstDay()
        ? '次はヒントなしで一発正解を狙おう。'
        : '次の復習は ' + dateLabel(latest.due) + '。練習はいつでもできます。',
    )
    $('#retry').textContent = 'この漢字をもう一度'
    if (mission.cursor + 1 < mission.queue.length)
      command(node, '次の漢字へ', () => practice(mission.queue, mission.course, mission.cursor + 1), 'orange')
    command($('#review-cmd'), '漢字図鑑へ', () =>
      open('study', { status: mission.queue.length > 1 ? 'today' : 'all', focus: q.id }),
    )
    const row = $('#review [data-word]')
    if (row) for (const reading of readings(q)) keymap(row, keyGroups(reading))
  }
  function routeResult(win, crew, score) {
    const { day, shared } = mission
    const count = crew.length
    const badge = $('#trophies')
    badge.replaceChildren()
    $('#route').textContent =
      (shared ? '挑戦状・練習' : '星渡り航路') + '　' + dateLabel(day) + '　' + count + '人'
    $('#result h2').textContent = win ? '星の海を突破！' : '航路を振り返る'
    const prior = journal.history().find((row) => row.day === day && row.crew === count)?.best ?? 0
    if (!shared) journal.finish(day, count, win, score.score)
    label(badge, 'span', '一発正解 ' + score.exact + '問')
    label(badge, 'span', '最高 ' + score.longest + '連続')
    if (!shared && win && score.score > prior)
      label(badge, 'span', prior ? '本日の記録更新' : 'この人数で初クリア')
    const node = $('#accolades')
    label(node, 'b', score.score.toLocaleString('ja') + ' 点' + (win ? '' : '（途中）'), 'route-score')
    label(
      node,
      'small',
      '正解 ' + score.right * 1000 + ' ＋ 一発正解 ' + score.exact * 240 + ' ＋ 速さ ' + score.speed,
    )
    if (shared) {
      const difference = shared.score - score.score
      label(
        node,
        'p',
        '目標 ' +
          shared.score +
          ' 点　' +
          (win && difference <= 0 ? '達成！' : win ? 'あと ' + difference + ' 点' : '全問突破で達成を判定') +
          '　記録対象外',
      )
      return null
    }
    label(
      node,
      'p',
      prior
        ? 'この航路の前回までの最高点は ' + prior + ' 点。'
        : win
          ? 'この航路の最初の自己ベストです。'
          : '全問突破でこの航路の自己ベストを記録します。',
    )
    if (!win) return null
    const card = ticket(mission, count, score)
    if (card && access?.challengeURL(card))
      command($('#review-cmd'), '同じ航路の挑戦状を作る', () => access.share(card))
    return card
  }
  function announce(data) {
    if (testing || !data || !access) return
    const id = stamp
    const token = globalThis.crypto?.randomUUID?.()
    access
      .finish({ ...data, id: token })
      .then((record) => {
        if (id !== stamp || !record || $('#result').hidden) return
        for (const name of record.badges) label($('#trophies'), 'span', name)
      })
      .catch(() => {})
  }
  async function print(data) {
    close()
    const id = stamp
    const host = $('#letter')
    show('letter')
    label(host, 'p', '旅の一枚を準備中…')
    try {
      const { letter } = await import('./letter.js')
      if (id !== stamp) return
      host.replaceChildren()
      view = letter(host, data, escape, () => id === stamp)
    } catch (e) {
      if (id !== stamp) return
      host.replaceChildren()
      label(host, 'p', '画像を準備できませんでした。接続を確認してください。')
      command(host, '結果に戻る', escape)
      console.warn('Postcard unavailable', e)
    }
  }
  function result(info) {
    const { win, course, questions, index: slot, crew, journeyLog, scoreTime, scene } = info
    const log = journeyLog.logEntries,
      score = points(log),
      q = questions[slot]
    const metric = $('#accolades')
    const actions = $('#review-cmd')
    const badge = $('#trophies')
    if (study()) studyResult(win, q, log[slot])
    else {
      if (route()) announce(routeResult(win, crew, score))
      else
        announce({
          mode: 'traveler-' + course + '-' + crew.length,
          label: chapter[course] + ' ' + crew.length + '人',
          score: Math.round(scoreTime),
          unit: 'ms',
          better: 'low',
          won: win,
          historyOnly: !win,
          highlight: win && score.exact === 10,
        })
      if (!replay())
        for (const [key, reward] of rewards)
          label(badge, 'span', (reward === 2 ? '金の印　' : '新発見　') + ports[key][1])
      const reached = log.map((entry, i) => [entry, questions[i]]).filter(Boolean)
      const tough = reached.filter(([x]) => x.losses || x.wrong.length).map((pair) => pair[1])
      if (tough.length && !replay())
        command(actions, 'つまずいた ' + tough.length + '問を練習', () => practice(tough, course))
      if (rewards.size)
        command(actions, '新しいお守りを見る', () => open('gallery', { stage: [...rewards.keys()].at(-1) }))
      if (!replay())
        command(actions, '旅の一枚を作る', () =>
          print({
            course,
            win,
            word: q.text,
            route: route() ? mission : null,
            score,
            time: scoreTime,
            count: crew.length,
            name: crew.length === 1 ? crew[0] : null,
            best: route()
              ? journal.history().find((r) => r.day === mission.day && r.crew === crew.length)?.best
              : records[course]?.fastest,
            capture: (w, h) => scene.portrait(w, h),
          }),
        )
      links('#review', (word) => mission?.path?.[word.level - 1] ?? course)
      command($('#after-list'), '漢字図鑑を開く', () => open('study'))
    }
    if (partial() && !replay())
      label(metric, 'small', 'このタブでのみ有効な記録があります。以前の保存内容は保持しています。')
  }
  return {
    home,
    close,
    book,
    options,
    retry,
    question,
    hint,
    record,
    depart,
    result,
    escape,
    preview: clearResult,
  }
}
