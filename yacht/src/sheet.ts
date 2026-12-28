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
const row = (i: number) => el('cat' + i)
export function initSheet(choose: (i: number) => void, detail: (i: number) => void) {
  el('scores').innerHTML = roles
    .map(
      (r, i) =>
        `<div id="cat${i}" class="row"><button class="info" aria-label="${r}の説明">${i < 6 ? icon(i + 1) : '<em>i</em>'}</button><button class="values"></button></div>`,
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
export function draw(g: Game, chosen: number, blocked: boolean) {
  const p = g.players[g.turn],
    t = totals(p.card),
    points = g.rolls ? scores(g.dice) : null
  el('sheet').style.setProperty('--col', [0, 24, 19, 16, 13][g.players.length] + '%')
  el('playerName').textContent = p.name
  el('points').textContent = t.total + '点'
  el('round').innerHTML = `<b>${g.round}</b>/12 ターン`
  el('left').innerHTML =
    `残り <b>${3 - g.rolls}</b>投 ` +
    [0, 1, 2].map((i) => `<i class="${i >= 3 - g.rolls ? 'empty' : ''}"></i>`).join('')
  el('names').innerHTML =
    '<strong>役</strong>' +
    g.players
      .map(
        (m, i) =>
          `<span title="${esc(m.name)}">${i === g.turn ? '▸ ' : ''}${g.players.length === 1 ? '得点' : esc(m.name)}</span>`,
      )
      .join('')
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
    b.innerHTML =
      '<b>' +
      r +
      '</b>' +
      g.players
        .map((m, j) => {
          const v = m.card[i],
            show = g.turn === j && points && v === null
          return `<span class="${j === g.turn ? 'now ' : ''}${show ? (value ? 'active' : 'zero') : v !== null ? 'used' : 'open'}">${show ? value : (v ?? '–')}</span>`
        })
        .join('')
  })
  el('bonus').className = t.bonus ? 'won' : ''
  el('bonus').innerHTML =
    `<b>上段 ${t.upper} / 63</b><meter min="0" max="63" value="${t.upper}"></meter><strong>${t.bonus ? '獲得 +35' : 'あと' + (63 - t.upper) + '点で +35'}</strong>`
  const c = button('confirm')
  c.disabled = blocked || chosen < 0 || !points
  c.className = chosen >= 0 && points?.[chosen] === 0 ? 'danger' : ''
  c.textContent =
    chosen >= 0 && points
      ? `${roles[chosen]}　${points[chosen]}点で確定`
      : !points
        ? '振ると得点候補が表示されます'
        : blocked
          ? '手番を待っています'
          : '役を選んでください'
}
export function summary(g: Game) {
  const ts = g.players.map((m) => totals(m.card))
  const high = Math.max(...ts.map((t) => t.total))
  const tr = (label: string, vs: (string | number)[]) =>
    '<tr><td>' + label + '</td>' + vs.map((v) => '<td>' + v + '</td>').join('') + '</tr>'
  return (
    `<table><tr><th>役</th>${g.players.map((m) => '<th>' + esc(m.name) + '</th>').join('')}</tr>` +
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
