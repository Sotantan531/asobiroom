// Names and failed answers are used only in the current results view.
// The persistent journal contains question IDs and aggregate course records.
export function journey(crew) {
  const players = crew.map((name) => ({ name, right: 0, wrong: 0, out: false })),
    log = []
  return {
    players,
    logEntries: log,
    log(index, who, event, start) {
      const player = players[who]
      const q = (log[index] ??= { wrong: [], losses: 0 })
      if (event.type === 'right') {
        q.who = who
        q.time = Math.max(0, event.at - start - 500)
        q.late = event.late
        player.right++
      } else if (event.type === 'wrong') {
        q.wrong.push(event.word)
        player.wrong++
      } else {
        q.losses++
        player.out = true
      }
    },
  }
}

const $ = (s) => document.querySelector(s)
function add(parent, tag, text, className) {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  parent.append(node)
  return node
}
function review(parent, q, info) {
  const row = add(parent, 'div', '')
  add(row, 'b', q.text)
  add(row, 'span', [q.reading, ...q.alternatives].join('・'))
  const kind = ['人物名', '地名'].includes(q.category) ? '【' + q.category + '】' : ''
  add(row, 'small', kind + q.meaning + (q.note ? '　' + q.note : ''))
  if (!info) return
  if (info.wrong.length || info.losses) {
    row.classList.add('miss')
    const errors = []
    if (info.wrong.length) errors.push('誤答 ' + info.wrong.slice(-3).join('・'))
    if (info.losses) errors.push('時間切れ × ' + info.losses)
    add(row, 'em', errors.join('　'))
  }
  if (info.time != null)
    add(row, 'em', (info.late ? 'ギリギリ突破　' : '') + (info.time / 1000).toFixed(2) + '秒', 'cleared')
}

export function showRecords(records, names, bank) {
  const stamps = $('#stamps'),
    missed = $('#missed')
  stamps.replaceChildren()
  names.forEach((name, c) => {
    const r = records[c] || {}
    const card = add(stamps, 'section', '', 'stamp')
    card.style.setProperty('--art', 'url(./course' + c + '.webp)')
    add(card, 'b', name)
    add(
      card,
      'small',
      r.clears ? '★ ' + r.clears + '回クリア' : r.reached ? '最高到達　第' + r.reached + '問' : '未踏',
    )
    add(card, 'span', r.fastest ? '最速 ' + r.fastest + '秒' : r.best ? '旧記録 ' + r.best + '秒' : '')
  })
  missed.replaceChildren()
  const all = new Map(bank.flat().map((q) => [q.id, q]))
  for (const id of records.missed || []) {
    if (all.has(id)) review(missed, all.get(id))
  }
  if (!missed.childElementCount) add(missed, 'p', '復習する漢字はありません。')
}

export function complete({
  win,
  course,
  questions,
  index,
  lives,
  crew,
  journeyLog,
  scoreTime,
  records,
  demo,
  names,
}) {
  const { players, logEntries } = journeyLog
  const solo = crew.length === 1
  const right = players.reduce((total, p) => total + p.right, 0)
  const wrong = players.reduce((total, p) => total + p.wrong, 0)
  const losses = (solo ? 5 : crew.length) - lives
  const seconds = +(scoreTime / 1000).toFixed(2)
  const record = { ...records[course] }
  const best = win && (!record.fastest || seconds < record.fastest)
  const perfect = win && !losses && !wrong
  const missed = new Set(records.missed || [])
  if (!demo) {
    if (best) record.fastest = seconds
    record.reached = Math.max(record.reached || 0, index + 1)
    record.clears = (record.clears || 0) + Number(win)
    record.perfect = (record.perfect || 0) + Number(perfect)
    records[course] = record
    logEntries.forEach((entry, i) => {
      missed.delete(questions[i].id)
      if (entry.wrong.length || entry.losses) missed.add(questions[i].id)
    })
    records.missed = [...missed]
  }
  $('#result').classList.toggle('victory', win)
  $('#result h2').textContent = win ? '完全クリア！' : 'GAME OVER'
  $('#route').textContent = names[course] + '　／　第' + (index + 1) + '問'
  const trophies = $('#trophies')
  trophies.replaceChildren()
  if (demo) add(trophies, 'span', '演出確認・記録対象外')
  else {
    if (best) add(trophies, 'span', '自己ベスト更新')
    if (perfect) add(trophies, 'span', 'ノーミス')
    if (win && players.some((p) => p.right === 10)) add(trophies, 'span', '1人で10問突破')
    if (win && !solo && !losses) add(trophies, 'span', '全員生存')
    if (logEntries.some((q) => q.late)) add(trophies, 'span', '残り1秒の逆転')
  }
  const metrics = $('#metrics')
  metrics.replaceChildren()
  const rate = Math.round((right / Math.max(1, right + wrong)) * 100)
  for (const [key, val] of [
    ['正解', right],
    ['誤答', wrong],
    ['発射正答率', rate + '%'],
    ['時間切れ', losses],
    [solo ? '残機' : '生存', lives],
    ['解答時間', seconds + '秒'],
  ]) {
    const item = add(metrics, 'div', '')
    add(item, 'small', key)
    add(item, 'b', val)
  }
  const team = $('#team')
  team.replaceChildren()
  if (!solo)
    for (const p of players)
      add(team, 'p', p.name + '　' + p.right + '問突破　誤答' + p.wrong + '　' + (p.out ? '脱落' : '生存'))
  const list = $('#review')
  list.replaceChildren()
  logEntries.forEach((info, i) => review(list, questions[i], info))
  return records
}
