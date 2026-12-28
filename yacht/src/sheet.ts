import { el, esc, button } from './common.ts'
import { type Game, totals, scores } from './rules.ts'
export const roles = [
  'エース',
  'デュース',
  'トレイ',
  'フォー',
  'ファイブ',
  'シックス',
  'チョイス',
  'フォーダイス',
  'フルハウス',
  'S.ストレート',
  'B.ストレート',
  'ヨット',
]
const descriptions = [
  ...Array.from({ length: 6 }, (_, n) => `${n + 1}の目だけを合計します。`),
  '5個の出目の合計。どんな出目でも得点できます。',
  '同じ目が4個以上で、5個の合計点。',
  '3個と2個の組、または同じ目が5個で、5個の合計点。',
  '4個以上の連番で15点。重複があっても成立します。',
  '5個の連番で30点。1〜5か2〜6です。',
  '5個すべて同じ目で50点。',
]
const samples = [
  ...Array.from({ length: 6 }, (_, i) => [i + 1, i + 1, i + 1, ((i + 1) % 6) + 1, ((i + 2) % 6) + 1]),
  [2, 3, 5, 6, 6],
  [6, 6, 6, 6, 4],
  [5, 5, 5, 2, 2],
  [2, 3, 3, 4, 5],
  [2, 3, 4, 5, 6],
  [1, 1, 1, 1, 1],
]
export function icon(n: number) {
  const p = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]][n - 1]
  return `<svg aria-label="${n}" viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="5" fill="#fffcf0" stroke="#ac956b"/>${p.map((v) => `<circle cx="${6 + 6 * (v % 3)}" cy="${6 + 6 * Math.floor(v / 3)}" r="${n === 1 ? 3.75 : 2.08}" fill="${n === 1 ? '#9c231d' : '#182637'}"/>`).join('')}</svg>`
}
export function rule(i: number) {
  const d = samples[i]
  return `<div class="rule"><b>${roles[i]}<span>${d.map(icon).join('')}</span></b><p>${descriptions[i]} この例は${scores(d)[i]}点。</p></div>`
}
// Six ink motifs printed in the left margin of the lower section.
const marks = [
  'M12 2l2.8 6.5 7 .8-5.2 4.9 1.4 7-6-3.6-6 3.6 1.4-7-5.2-4.9 7-.8Z',
  'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  'M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9',
  'M2 20h20M3 20v-6h6V9h6V4h6v16',
  'M2 20h20M3 20v-4h4v-4h5V8h5V3h4v17',
  'M2 17q8 1 20-1l-3 4H6z M13 2v12H4q6-5 9-12ZM16 6v7l5-1Z',
]
const mark = (i: number) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${marks[i - 6]}"/></svg>`
const row = (i: number) => el('cat' + i)
export function initSheet(choose: (i: number) => void, detail: (i: number) => void) {
  el('scores').innerHTML = roles
    .map(
      (r, i) =>
        `<div id="cat${i}" class="row"><button class="info" title="${r}の説明" aria-label="${r}の説明">${i < 6 ? icon(i + 1) : mark(i)}</button><button class="values"><b>${r}</b></button></div>`,
    )
    .join('')
  roles.forEach((_, i) => {
    const target = row(i).lastElementChild as HTMLButtonElement
    let timer = 0,
      skip = false
    ;(row(i).firstElementChild as HTMLElement).onclick = () => detail(i)
    target.onpointerdown = () => {
      skip = false
      timer = window.setTimeout(() => {
        skip = true
        detail(i)
      }, 510)
    }
    target.onpointerup = target.onpointerleave = target.onpointercancel = () => clearTimeout(timer)
    target.oncontextmenu = (e) => e.preventDefault()
    target.onclick = () => {
      if (!skip) choose(i)
      skip = false
    }
  })
}
function write(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text
}
export function drawBonus(t: ReturnType<typeof totals>) {
  const node = el('bonus')
  node.className = t.bonus ? 'won' : ''
  const gauge = `<b>上段 ${t.upper} / 63</b><meter aria-label="上段ボーナス進捗" min="0" max="63" value="${t.upper}"></meter><strong>${t.bonus ? '獲得 +35' : 'あと' + (63 - t.upper) + '点で +35'}</strong><b>下段 ${t.lower}</b>`
  if (node.dataset.key !== gauge) {
    node.innerHTML = gauge
    node.dataset.key = gauge
  }
}
export function draw(g: Game, chosen: number, blocked: boolean, rolling = false) {
  const p = g.players[g.turn],
    ts = g.players.map((m) => totals(m.card)),
    t = ts[g.turn],
    points = g.rolls && !rolling ? scores(g.dice) : null
  const sheet = el('sheet')
  sheet.style.setProperty('--col', [0, 24, 19, 16, 13][g.players.length] + '%')
  sheet.dataset.count = String(g.players.length)
  write(el('playerName'), p.name)
  write(el('points'), t.total + '点')
  el('round').innerHTML = `<b>${g.round}</b>/12 ターン`
  el('left').innerHTML =
    `残り <b>${3 - g.rolls}</b>投 ` +
    [0, 1, 2].map((i) => `<i class="${i >= 3 - g.rolls ? 'empty' : ''}"></i>`).join('')
  el('names').innerHTML =
    '<strong>役</strong>' +
    g.players
      .map(
        (m, i) =>
          `<span class="${i === g.turn ? 'now' : ''}" title="${esc(m.name)}">${g.players.length === 1 ? '得点' : esc(m.name)}</span>`,
      )
      .join('')
  // Keep the ink and the paper as stable nodes, including during rapid keeps.
  roles.forEach((r, i) => {
    const node = row(i),
      b = node.lastElementChild as HTMLButtonElement
    const value = points?.[i],
      used = p.card[i] !== null
    node.className =
      'row ' +
      (used
        ? 'used'
        : i === chosen
          ? 'chosen'
          : value && value >= 20
            ? 'large possible'
            : value
              ? 'possible'
              : '')
    b.disabled = blocked || used || !points
    b.setAttribute('aria-pressed', String(i === chosen))
    b.setAttribute(
      'aria-label',
      r + (used ? ' 記入済 ' + p.card[i] + '点' : points ? ' 候補 ' + value + '点' : ' 未記入'),
    )
    while (b.childElementCount > g.players.length + 1) b.lastElementChild!.remove()
    g.players.forEach((m, j) => {
      const v = m.card[i],
        show = g.turn === j && points && v === null
      const cell = (b.children[j + 1] ?? b.appendChild(document.createElement('span'))) as HTMLElement
      cell.className =
        (j === g.turn ? 'now ' : '') + (show ? (value ? 'active' : 'zero') : v !== null ? 'used' : 'open')
      write(cell, String(show ? value : (v ?? '–')))
    })
  })
  drawBonus(t)
  const amount = chosen >= 0 ? points?.[chosen] : undefined
  const upcoming = amount !== undefined && !t.bonus && chosen < 6 && t.upper + amount >= 63
  const preview = amount !== undefined && !blocked ? t.total + amount + (upcoming ? 35 : 0) : null
  const solo = g.players.length === 1
  el('sums').innerHTML =
    '<strong>合計</strong>' +
    g.players
      .map(
        (m, i) =>
          `<div class="${i === g.turn ? 'now' : ''}" title="${esc(m.name)}　${ts[i].total}点"><small>${esc(m.name)}</small><b id="sum${i}">${ts[i].total}</b>${solo ? '<span>点</span>' : ''}</div>`,
      )
      .join('')
  const c = button('confirm')
  c.disabled = blocked || amount === undefined
  c.className = amount === 0 ? 'danger' : ''
  c.textContent =
    preview !== null
      ? `${roles[chosen]}　${amount}点で確定`
      : rolling
        ? '投球中…'
        : !points
          ? '振ると得点候補が表示されます'
          : blocked
            ? '手番を待っています'
            : '役を選んでください'
  if (preview !== null)
    c.insertAdjacentHTML('beforeend', `<span>${upcoming ? '＋35　' : ''}合計 ${preview}点</span>`)
}
export function summary(g: Game) {
  const ts = g.players.map((m) => totals(m.card))
  const high = Math.max(...ts.map((t) => t.total))
  const tr = (label: string, vs: (string | number)[]) =>
    '<tr><td>' + label + '</td>' + vs.map((v) => '<td>' + v + '</td>').join('') + '</tr>'
  return (
    `<table class="ledger"><tr><th>役</th>${g.players.map((m) => '<th>' + esc(m.name) + '</th>').join('')}</tr>` +
    roles
      .map((r, i) =>
        tr(
          r,
          g.players.map((p) => p.card[i] ?? '–'),
        ),
      )
      .join('') +
    tr(
      '上段合計',
      ts.map((t) => t.upper),
    ) +
    tr(
      'ボーナス',
      ts.map((t) => t.bonus),
    ) +
    tr(
      '下段合計',
      ts.map((t) => t.lower),
    ) +
    tr(
      'ヨット成立',
      g.players.map((p) => p.yachts + '回'),
    ) +
    tr(
      '合計',
      ts.map((t) => t.total),
    ) +
    tr(
      '首位との差',
      ts.map((t) => high - t.total),
    ) +
    '</table>'
  )
}
